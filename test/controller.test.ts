// The controller: apply once the region is known, save, withdraw (src/controller.ts).
import { beforeEach, expect, test, vi } from "vitest"

import { cookieNames, createConsentController, dataLayer, type ConsentEnvironment } from "../src/index.js"

/** A browser with a cookie jar that only keeps `name=value` (as `document.cookie` reads back). */
function fakeBrowser(hostname = "app.example.com", gpc = false) {
  const jar = new Map<string, string>()
  const scripts: { id: string; src: string }[] = []
  const reload = vi.fn()
  const document = {
    get cookie() {
      return [...jar].map(([key, value]) => `${key}=${value}`).join("; ")
    },
    set cookie(assignment: string) {
      const [pair = ""] = assignment.split("; ")
      const eq = pair.indexOf("=")
      const name = pair.slice(0, eq)
      const value = pair.slice(eq + 1)
      if (assignment.includes("Max-Age=0")) jar.delete(name)
      else jar.set(name, value)
    },
    getElementById: (id: string) => scripts.find((script) => script.id === id) ?? null,
    createElement: () => ({ id: "", src: "", async: false }),
    head: { appendChild: (script: { id: string; src: string }) => scripts.push(script) },
  }
  const env = {
    document,
    location: { hostname, protocol: "https:", reload },
    navigator: { globalPrivacyControl: gpc },
  } as unknown as ConsentEnvironment
  return { env, jar, scripts, reload }
}

const config = { domain: "example.com", cookies: cookieNames("xy"), gtmId: "GTM-TEST" }

beforeEach(() => {
  dataLayer().length = 0
})

test("outside the consent regions: defaults apply on load, tags load, no banner", () => {
  const browser = fakeBrowser()
  const controller = createConsentController(config, () => browser.env)
  const seen = vi.fn()
  controller.onConsent(seen)
  expect(controller.getSnapshot()?.bannerOpen).toBe(false)
  controller.setGeo({ country: "IN" })
  expect(seen).toHaveBeenCalledWith({ analytics: true, ads: true })
  expect(browser.scripts[0]?.src).toBe("https://www.googletagmanager.com/gtm.js?id=GTM-TEST")
  expect(controller.getSnapshot()).toMatchObject({ bannerOpen: false, choice: { analytics: true, ads: true } })
})

test("in a consent region: nothing loads until the visitor chooses", () => {
  const browser = fakeBrowser()
  const controller = createConsentController(config, () => browser.env)
  controller.setGeo({ country: "DE" })
  expect(browser.scripts).toHaveLength(0)
  expect(controller.getSnapshot()?.bannerOpen).toBe(true)
  controller.acceptAll()
  expect(browser.jar.get("xy_consent")).toContain("%22analytics%22%3Atrue")
  expect(browser.scripts).toHaveLength(1)
  expect(controller.getSnapshot()?.bannerOpen).toBe(false)
})

test("the snapshot is stable between changes (useSyncExternalStore)", () => {
  const browser = fakeBrowser()
  const controller = createConsentController(config, () => browser.env)
  controller.setGeo({ country: "DE" })
  expect(controller.getSnapshot()).toBe(controller.getSnapshot())
  expect(controller.getServerSnapshot()).toBeNull()
})

test("Global Privacy Control: Accept all leaves advertising off", () => {
  const browser = fakeBrowser("app.example.com", true)
  const controller = createConsentController(config, () => browser.env)
  controller.setGeo({ country: "FR" })
  controller.acceptAll()
  expect(controller.getSnapshot()?.stored).toEqual({ analytics: true, ads: false })
})

test("withdrawing clears the tracking and attribution cookies and reloads", () => {
  const browser = fakeBrowser()
  const controller = createConsentController(config, () => browser.env)
  const withdrawn = vi.fn()
  controller.onWithdraw(withdrawn)
  controller.setGeo({ country: "US" })
  browser.jar.set("_ga", "1")
  browser.jar.set("xy_attr", "x")
  browser.jar.set("session", "keep")
  controller.open()
  expect(controller.getSnapshot()?.bannerOpen).toBe(true)
  controller.rejectAll()
  expect(withdrawn).toHaveBeenCalledWith({ analytics: true, ads: true }, { analytics: false, ads: false })
  expect(browser.jar.has("_ga")).toBe(false)
  expect(browser.jar.has("xy_attr")).toBe(false)
  expect(browser.jar.get("session")).toBe("keep")
  expect(browser.reload).toHaveBeenCalledOnce()
})

test("an unknown region asks; a later known region outside the list applies the defaults", () => {
  const browser = fakeBrowser()
  const controller = createConsentController(config, () => browser.env)
  controller.setGeo(null)
  expect(controller.getSnapshot()?.bannerOpen).toBe(true)
  expect(browser.scripts).toHaveLength(0)
  controller.setGeo({ country: "US" })
  expect(controller.getSnapshot()?.bannerOpen).toBe(false)
  expect(browser.scripts).toHaveLength(1)
})

test("without a container nothing ever loads", () => {
  const browser = fakeBrowser()
  const controller = createConsentController({ ...config, gtmId: "" }, () => browser.env)
  controller.setGeo({ country: "US" })
  expect(browser.scripts).toHaveLength(0)
})

test("on the server there is no snapshot", () => {
  const controller = createConsentController(config, () => null)
  expect(controller.getSnapshot()).toBeNull()
  controller.setGeo({ country: "DE" })
  controller.acceptAll()
})
