// Global Privacy Control against a stored choice: GPC wins over an earlier grant until the visitor confirms (src/choice.ts, controller.ts).
import { beforeEach, expect, test, vi } from "vitest"

import { choiceInForce, consentCookie, cookieNames, createConsentController, dataLayer, gpcConflict, parseConsent, showBanner, type ConsentEnvironment } from "../src/index.js"

const NAMES = cookieNames("xy")
const granted = { analytics: true, ads: true }
const config = { domain: "example.com", cookies: NAMES, gtmId: "" }

/** A browser whose GPC setting can change between page loads, keeping its cookies. */
function fakeBrowser(gpc: boolean, cookie?: string) {
  const jar = new Map<string, string>()
  if (cookie) jar.set(NAMES.consent, cookie)
  const navigator = { globalPrivacyControl: gpc }
  const reload = vi.fn()
  const env = {
    document: {
      get cookie() {
        return [...jar].map(([key, value]) => `${key}=${value}`).join("; ")
      },
      set cookie(assignment: string) {
        const [pair = ""] = assignment.split("; ")
        const eq = pair.indexOf("=")
        if (assignment.includes("Max-Age=0")) jar.delete(pair.slice(0, eq))
        else jar.set(pair.slice(0, eq), pair.slice(eq + 1))
      },
      getElementById: () => null,
      createElement: () => ({}),
      head: { appendChild: () => undefined },
    },
    location: { hostname: "app.example.com", protocol: "https:", reload },
    navigator,
  } as unknown as ConsentEnvironment
  return { env, jar, navigator, reload }
}

const lastUpdate = () =>
  dataLayer()
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter((args) => args[0] === "consent" && args[1] === "update")
    .at(-1)?.[2] as Record<string, string> | undefined

beforeEach(() => {
  dataLayer().length = 0
})

test("the cookie records GPC; a cookie without it reads as made with GPC off", () => {
  const cookie = consentCookie(granted, { name: NAMES.consent, hostname: "localhost", domain: "", secure: false, gpc: true, now: 1 })
  expect(parseConsent(cookie.split("; ")[0]?.slice(`${NAMES.consent}=`.length))).toEqual({ v: 1, ts: 1, gpc: true, choice: granted })
  expect(parseConsent(encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}'))?.gpc).toBe(false)
})

test("grant, then GPC on: advertising off and the banner asks, in any region", () => {
  const stored = { choice: granted, gpc: false }
  expect(gpcConflict(stored, true)).toBe(true)
  expect(choiceInForce(stored, { country: "US", region: "CA" }, true)).toEqual({ analytics: true, ads: false })
  expect(showBanner(stored, { country: "US", region: "CA" }, false, true)).toBe(true)
  expect(showBanner(stored, { country: "DE" }, false, true)).toBe(true)
})

test("GPC on, then grant: the explicit grant is kept", () => {
  const stored = { choice: granted, gpc: true }
  expect(gpcConflict(stored, true)).toBe(false)
  expect(choiceInForce(stored, { country: "US" }, true)).toEqual(granted)
  expect(showBanner(stored, { country: "US" }, false, true)).toBe(false)
})

test("GPC off, or advertising already off: nothing changes", () => {
  expect(choiceInForce({ choice: granted, gpc: false }, { country: "US" }, false)).toEqual(granted)
  expect(showBanner({ choice: granted, gpc: false }, { country: "US" }, false, false)).toBe(false)
  const declined = { choice: { analytics: true, ads: false }, gpc: false }
  expect(gpcConflict(declined, true)).toBe(false)
  expect(showBanner(declined, { country: "US" }, false, true)).toBe(false)
})

test("controller: an old cookie (no gpc) granting ads, with GPC on, denies ad signals and shows the conflict", () => {
  const browser = fakeBrowser(true, encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}'))
  const controller = createConsentController(config, () => browser.env)
  const seen = vi.fn()
  controller.onConsent(seen)
  controller.setGeo({ country: "US", region: "CA" })
  expect(seen).toHaveBeenCalledWith({ analytics: true, ads: false })
  expect(lastUpdate()).toMatchObject({ analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" })
  expect(controller.getSnapshot()).toMatchObject({ gpcConflict: true, bannerOpen: true, stored: granted, choice: { analytics: true, ads: false } })
})

test("controller: Keep on stores the grant with gpc: true and isn't asked again", () => {
  const browser = fakeBrowser(false)
  createConsentController(config, () => browser.env).save(granted)
  browser.navigator.globalPrivacyControl = true
  const controller = createConsentController(config, () => browser.env)
  controller.setGeo({ country: "US" })
  expect(controller.getSnapshot()?.gpcConflict).toBe(true)
  controller.resolveGpcConflict(true)
  expect(parseConsent(browser.jar.get(NAMES.consent))).toMatchObject({ gpc: true, choice: granted })
  expect(lastUpdate()?.ad_storage).toBe("granted")
  expect(controller.getSnapshot()).toMatchObject({ gpcConflict: false, bannerOpen: false, choice: granted })
  expect(browser.reload).not.toHaveBeenCalled()
})

test("controller: a stored choice survives a region change; region defaults are never stored", () => {
  const load = (browser: ReturnType<typeof fakeBrowser>, geo: { country: string; region?: string }) => {
    const controller = createConsentController(config, () => browser.env)
    controller.setGeo(geo)
    return controller
  }
  // Chosen in an ask-first region, then seen from outside it, and back: the choice holds, no banner.
  const traveller = fakeBrowser(false)
  load(traveller, { country: "DE" }).save({ analytics: true, ads: false })
  for (const geo of [{ country: "US" }, { country: "IN" }, { country: "FR" }]) {
    expect(load(traveller, geo).getSnapshot()).toMatchObject({ bannerOpen: false, choice: { analytics: true, ads: false } })
  }
  // Never chose outside the regions (defaults only, nothing stored), then seen from inside one: asked.
  const visitor = fakeBrowser(false)
  expect(load(visitor, { country: "US" }).getSnapshot()).toMatchObject({ bannerOpen: false, choice: granted })
  expect(visitor.jar.has(NAMES.consent)).toBe(false)
  expect(load(visitor, { country: "CA", region: "QC" }).getSnapshot()).toMatchObject({ bannerOpen: true, choice: null })
  // GPC on and no choice: the GPC defaults (ads off) apply but are never stored either.
  const gpcVisitor = fakeBrowser(true)
  expect(load(gpcVisitor, { country: "US" }).getSnapshot()).toMatchObject({ bannerOpen: false, choice: { analytics: true, ads: false } })
  expect(gpcVisitor.jar.has(NAMES.consent)).toBe(false)
  expect(load(gpcVisitor, { country: "DE" }).getSnapshot()).toMatchObject({ bannerOpen: true, choice: null })
  // A GPC conflict follows the cookie, not the region: answered once, quiet everywhere after.
  const gpc = fakeBrowser(true, encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}'))
  load(gpc, { country: "US", region: "CA" }).resolveGpcConflict(true)
  for (const geo of [{ country: "DE" }, { country: "GB" }]) {
    expect(load(gpc, geo).getSnapshot()).toMatchObject({ gpcConflict: false, bannerOpen: false, choice: granted })
  }
})

test("controller: turning GPC off later keeps the answered choice as stored, with no new question", () => {
  for (const keep of [true, false]) {
    const browser = fakeBrowser(true, encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}'))
    const first = createConsentController(config, () => browser.env)
    first.setGeo({ country: "US", region: "CA" })
    first.resolveGpcConflict(keep)
    const stored = browser.jar.get(NAMES.consent)
    browser.navigator.globalPrivacyControl = false
    const later = createConsentController(config, () => browser.env)
    later.setGeo({ country: "US", region: "CA" })
    expect(later.getSnapshot()).toMatchObject({ gpcConflict: false, bannerOpen: false, choice: { analytics: true, ads: keep } })
    expect(browser.jar.get(NAMES.consent)).toBe(stored)
  }
})

test("controller: closing is never a choice: nothing is stored and an unanswered question stays open", () => {
  // First visit in an ask-first region: close() can't dismiss it, nothing is written.
  const first = fakeBrowser(false)
  const asked = createConsentController(config, () => first.env)
  asked.setGeo({ country: "DE" })
  asked.close()
  expect(asked.getSnapshot()).toMatchObject({ bannerOpen: true, choice: null })
  expect(first.jar.has(NAMES.consent)).toBe(false)
  // Reopened from "Cookie preferences": close() hides it and leaves the stored choice exactly as it was.
  const returning = fakeBrowser(false)
  createConsentController(config, () => returning.env).save({ analytics: true, ads: false })
  const before = returning.jar.get(NAMES.consent)
  const reopened = createConsentController(config, () => returning.env)
  reopened.setGeo({ country: "DE" })
  reopened.open()
  reopened.close()
  expect(reopened.getSnapshot()).toMatchObject({ bannerOpen: false, choice: { analytics: true, ads: false } })
  expect(returning.jar.get(NAMES.consent)).toBe(before)
  // Outside the regions, running on defaults: "Cookie preferences" then close() keeps tracking on and stores no grant.
  const outside = fakeBrowser(false)
  const defaults = createConsentController(config, () => outside.env)
  defaults.setGeo({ country: "US" })
  defaults.open()
  expect(defaults.getSnapshot()).toMatchObject({ bannerOpen: true })
  defaults.close()
  expect(defaults.getSnapshot()).toMatchObject({ bannerOpen: false, choice: granted })
  expect(outside.jar.has(NAMES.consent)).toBe(false)
  expect(outside.reload).not.toHaveBeenCalled()
  // An unanswered GPC conflict: close() neither answers it nor rewrites the cookie.
  const old = encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}')
  const conflicted = fakeBrowser(true, old)
  const pending = createConsentController(config, () => conflicted.env)
  pending.setGeo({ country: "US", region: "CA" })
  pending.close()
  expect(pending.getSnapshot()).toMatchObject({ gpcConflict: true, bannerOpen: true, choice: { analytics: true, ads: false } })
  expect(conflicted.jar.get(NAMES.consent)).toBe(old)
})

test("controller: an old cookie's conflict is asked once, then stays gone on later page loads", () => {
  for (const keep of [true, false]) {
    const browser = fakeBrowser(true, encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}'))
    const first = createConsentController(config, () => browser.env)
    first.setGeo({ country: "US", region: "CA" })
    expect(first.getSnapshot()).toMatchObject({ gpcConflict: true, bannerOpen: true })
    first.resolveGpcConflict(keep)
    for (let load = 0; load < 2; load++) {
      const next = createConsentController(config, () => browser.env)
      next.setGeo({ country: "US", region: "CA" })
      expect(next.getSnapshot()).toMatchObject({ gpcConflict: false, bannerOpen: false, choice: { analytics: true, ads: keep } })
    }
  }
})

test("controller: Turn off stores ads off with gpc: true, clears the ad cookies and reloads", () => {
  const browser = fakeBrowser(false)
  createConsentController(config, () => browser.env).save(granted)
  browser.jar.set("_gcl_au", "1")
  browser.navigator.globalPrivacyControl = true
  const controller = createConsentController(config, () => browser.env)
  controller.setGeo({ country: "US" })
  controller.resolveGpcConflict(false)
  expect(parseConsent(browser.jar.get(NAMES.consent))).toMatchObject({ gpc: true, choice: { analytics: true, ads: false } })
  expect(browser.jar.has("_gcl_au")).toBe(false)
  expect(browser.reload).toHaveBeenCalledOnce()
})
