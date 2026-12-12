/**
 * Ad attribution from the landing page, for the app to read at sign-up: Google's click ids
 * (`gclid`, `gbraid`, `wbraid`), the five `utm_*` tags, the landing path and the first-touch date,
 * in a first-party cookie (`cookieNames(prefix).attribution`, URI-encoded JSON) on `.<domain>`,
 * kept 90 days.
 *
 * Consent Mode decides what may be kept: a click id is advertising storage (`ad_storage`), the
 * campaign tags and landing path are analytics. Nothing is written without either; the first touch
 * is kept, except that a new click id replaces it. Withdrawing consent deletes the cookie with the
 * other tracking cookies (the controller passes it to `trackingCookieNames`).
 */
import type { ConsentChoice } from "./choice.js"
import { cookieAssignment, readCookie } from "./cookies.js"

export const ATTRIBUTION_MAX_AGE = 90 * 24 * 60 * 60

const CLICK_IDS = ["gclid", "gbraid", "wbraid"] as const
const CAMPAIGN = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const

export type Attribution = Partial<Record<(typeof CLICK_IDS)[number] | (typeof CAMPAIGN)[number], string>> & {
  /** The landing page's path. */
  landing: string
  /** The first touch, an ISO date (YYYY-MM-DD). */
  first: string
}

/** What the landing URL says, before consent trims it. */
export function landingAttribution(url: URL, now = new Date()): Attribution {
  const found: Attribution = { landing: url.pathname, first: now.toISOString().slice(0, 10) }
  for (const key of [...CLICK_IDS, ...CAMPAIGN]) {
    const value = url.searchParams.get(key)?.trim()
    if (value) found[key] = value.slice(0, 200)
  }
  return found
}

export function parseAttribution(raw: string | null | undefined): Attribution | null {
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(decodeURIComponent(raw))
    if (typeof value !== "object" || value === null) return null
    const record = value as Record<string, unknown>
    return typeof record.landing === "string" && typeof record.first === "string" ? (record as Attribution) : null
  } catch {
    return null
  }
}

const hasClickId = (value: Attribution | null) => Boolean(value && CLICK_IDS.some((key) => value[key]))

export type AttributionCookieOptions = {
  /** The attribution cookie's name (`cookieNames(prefix).attribution`). */
  name: string
  /** `document.cookie`, to keep a first touch already stored. */
  cookies: string
  hostname: string
  /** The app's shared domain; empty = host-only. */
  domain: string
  secure: boolean
  maxAge?: number
}

/**
 * The `document.cookie` assignment that stores the landing's attribution under `consent`, or null
 * when nothing may or need be written (no consent; a first touch already kept and no new click id).
 */
export function attributionCookie(
  landing: Attribution,
  consent: ConsentChoice | null,
  { name, cookies, hostname, domain, secure, maxAge = ATTRIBUTION_MAX_AGE }: AttributionCookieOptions,
): string | null {
  if (!consent || (!consent.analytics && !consent.ads)) return null
  const kept: Attribution = { landing: landing.landing, first: landing.first }
  if (consent.ads) for (const key of CLICK_IDS) if (landing[key]) kept[key] = landing[key]
  for (const key of CAMPAIGN) if (landing[key]) kept[key] = landing[key]
  const stored = parseAttribution(readCookie(cookies, name))
  if (stored && !hasClickId(kept)) return null
  return cookieAssignment(name, encodeURIComponent(JSON.stringify(kept)), { hostname, domain, secure, maxAge })
}
