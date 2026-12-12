/**
 * The consent controller: one per app (a module-level singleton), framework-free. It applies the
 * choice in force once the visitor's region is known (a stored choice, else the region's defaults:
 * on outside the consent regions, so the tags load), says when the banner shows (only where consent
 * comes first or the region is unknown, or after "Cookie preferences" reopens it anywhere), stores a
 * new choice, updates Consent Mode, loads Google Tag Manager once something is granted, and on a
 * withdrawal clears the tracking cookies and reloads the page.
 *
 * `subscribe` / `getSnapshot` / `getServerSnapshot` fit React's `useSyncExternalStore`
 * (`@anvionixlabs/consent/react` wraps them); any other framework can use them directly.
 */
import { acceptAll, allowsTags, choiceInForce, consentSignals, isRevoke, rejectAll, showBanner, type ConsentChoice } from "./choice.js"
import { expireCookie, readCookie, trackingCookieNames } from "./cookies.js"
import { gtag, loadTagManager } from "./gtm.js"
import { CONSENT_REQUIRED_REGIONS, globalPrivacyControl, type Geo } from "./policy.js"
import { consentCookie, parseConsent, type CookieNames } from "./storage.js"

export type ConsentConfig = {
  /** The app's shared domain (`example.com`): the choice is shared across it and its subdomains. Empty = host-only. */
  domain: string
  /** The app's cookie names (`cookieNames(prefix)`). */
  cookies: CookieNames
  /** The GTM container (`GTM-XXXX`). Empty = no Google script ever loads. */
  gtmId?: string
  /** Where consent comes first; defaults to CONSENT_REQUIRED_REGIONS. */
  regions?: readonly string[]
  /** More cookies to delete on withdrawal, besides Google's, Clarity's and the attribution cookie. */
  extraTrackingCookies?: readonly string[]
}

/** What the page needs to know; `geo` is `undefined` until the app says where the visitor is. */
export type ConsentSnapshot = {
  geo: Geo | null | undefined
  /** The stored choice, or null. */
  stored: ConsentChoice | null
  /** The choice in force (stored, else the region's defaults), or null while waiting for one. */
  choice: ConsentChoice | null
  /** "Cookie preferences" reopened the banner. */
  reopened: boolean
  /** Whether the banner shows now. */
  bannerOpen: boolean
  /** The browser sends Global Privacy Control. */
  gpc: boolean
}

/** The browser objects the controller touches; tests pass fakes. */
export type ConsentEnvironment = {
  document: Pick<Document, "cookie" | "getElementById" | "createElement" | "head">
  location: Pick<Location, "hostname" | "protocol" | "reload">
  navigator?: unknown
}

type Listener = () => void
type ChoiceListener = (choice: ConsentChoice) => void
type WithdrawListener = (previous: ConsentChoice, next: ConsentChoice) => void

export type ConsentController = {
  readonly config: Readonly<ConsentConfig>
  subscribe(listener: Listener): () => void
  getSnapshot(): ConsentSnapshot | null
  getServerSnapshot(): null
  /** Where the visitor is (`null` = unknown). The choice in force is applied once per page, when there first is one. */
  setGeo(geo: Geo | null | undefined): void
  /** "Cookie preferences": reopen the banner. */
  open(): void
  /** Close a reopened banner without changing the choice. */
  close(): void
  /** Store a choice and act on it. */
  save(choice: ConsentChoice): void
  acceptAll(): void
  rejectAll(): void
  /** Called with the choice when it is applied on load and whenever it is saved (e.g. ad attribution). */
  onConsent(listener: ChoiceListener): () => void
  /** Called when a granted category is withdrawn, before the cookies are cleared and the page reloads. */
  onWithdraw(listener: WithdrawListener): () => void
}

function browser(): ConsentEnvironment | null {
  if (typeof document === "undefined" || typeof location === "undefined") return null
  return { document, location, navigator: typeof navigator === "undefined" ? undefined : navigator }
}

function cookiesOf(env: ConsentEnvironment | null): string {
  try {
    return env?.document.cookie ?? ""
  } catch {
    return ""
  }
}

export function createConsentController(config: ConsentConfig, environment?: () => ConsentEnvironment | null): ConsentController {
  const env = environment ?? browser
  const regions = config.regions ?? CONSENT_REQUIRED_REGIONS
  const listeners = new Set<Listener>()
  const choiceListeners = new Set<ChoiceListener>()
  const withdrawListeners = new Set<WithdrawListener>()
  let geo: Geo | null | undefined
  let reopened = false
  let applied = false
  let cached: { key: string; snapshot: ConsentSnapshot } | null = null

  const notify = () => listeners.forEach((listener) => listener())
  const gpc = () => globalPrivacyControl(env()?.navigator)
  const storedChoice = (): ConsentChoice | null => {
    const stored = parseConsent(readCookie(cookiesOf(env()), config.cookies.consent))
    return stored ? { analytics: stored.analytics, ads: stored.ads } : null
  }
  const emit = (choice: ConsentChoice) => choiceListeners.forEach((listener) => listener(choice))
  const loadTags = (choice: ConsentChoice) => {
    const current = env()
    if (current && config.gtmId && allowsTags(choice)) loadTagManager(config.gtmId, current.document as Document)
  }

  function apply() {
    if (applied || geo === undefined || !env()) return
    const stored = storedChoice()
    const choice = choiceInForce(stored, geo, gpc(), regions)
    // No choice yet (consent first, or the region unknown): the banner asks; a later location may still apply defaults.
    if (!choice) return
    applied = true
    if (stored) gtag("consent", "update", consentSignals(stored))
    emit(choice)
    loadTags(choice)
  }

  function save(choice: ConsentChoice) {
    const current = env()
    if (!current) return
    const { document: doc, location: loc } = current
    // Outside the consent regions the defaults were already on: turning them off is a withdrawal too.
    const previous = choiceInForce(storedChoice(), geo ?? null, gpc(), regions)
    doc.cookie = consentCookie(choice, {
      name: config.cookies.consent,
      hostname: loc.hostname,
      domain: config.domain,
      secure: loc.protocol === "https:",
    })
    gtag("consent", "update", consentSignals(choice))
    reopened = false
    if (previous && isRevoke(previous, choice)) {
      withdrawListeners.forEach((listener) => listener(previous, choice))
      // Tags already ran with the old choice: clear what they stored and start a clean page.
      const extra = [config.cookies.attribution, ...(config.extraTrackingCookies ?? [])]
      for (const name of trackingCookieNames(cookiesOf(current), extra)) {
        for (const expired of expireCookie(name, loc.hostname, config.domain)) doc.cookie = expired
      }
      loc.reload()
      return
    }
    emit(choice)
    loadTags(choice)
    notify()
  }

  return {
    config,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot() {
      if (!env()) return null
      const raw = readCookie(cookiesOf(env()), config.cookies.consent) ?? ""
      const privacy = gpc()
      const key = `${reopened}|${geo === undefined ? "?" : JSON.stringify(geo)}|${privacy}|${raw}`
      if (cached?.key === key) return cached.snapshot
      const stored = storedChoice()
      const known = geo === undefined ? null : geo
      const snapshot: ConsentSnapshot = {
        geo,
        stored,
        choice: geo === undefined ? stored : choiceInForce(stored, known, privacy, regions),
        reopened,
        bannerOpen: geo !== undefined && showBanner(stored, known, reopened, regions),
        gpc: privacy,
      }
      cached = { key, snapshot }
      return snapshot
    },
    getServerSnapshot: () => null,
    setGeo(next) {
      if (next === undefined) return
      geo = next
      apply()
      notify()
    },
    open() {
      reopened = true
      notify()
    },
    close() {
      reopened = false
      notify()
    },
    save,
    acceptAll: () => save(acceptAll(gpc())),
    rejectAll: () => save(rejectAll()),
    onConsent(listener) {
      choiceListeners.add(listener)
      return () => choiceListeners.delete(listener)
    },
    onWithdraw(listener) {
      withdrawListeners.add(listener)
      return () => withdrawListeners.delete(listener)
    },
  }
}
