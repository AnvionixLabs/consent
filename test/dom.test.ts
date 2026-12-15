// @vitest-environment happy-dom
// The framework-free banner and the script build's init (src/dom, src/global.ts).
import { afterEach, beforeEach, expect, test } from "vitest"

import { cookieNames, createConsentController } from "../src/index.js"
import { mountConsentBanner } from "../src/dom/index.js"
import { init } from "../src/global.js"
import { getConsentMessages } from "../src/messages/index.js"

const clear = () => {
  for (const name of ["xy_consent", "xy_geo", "xy_attr"]) document.cookie = `${name}=; Max-Age=0; Path=/`
}
const buttons = () => [...document.querySelectorAll(".geo-consent-root button")].map((button) => button.textContent)

beforeEach(clear)
afterEach(() => {
  document.body.replaceChildren()
  clear()
})

test("draws in a consent region, with the same classes as the React banner, and saves", () => {
  const controller = createConsentController({ domain: "", cookies: cookieNames("xy") })
  const unmount = mountConsentBanner(controller, { messages: getConsentMessages("en"), policyHref: "/cookies", position: "bottom", layout: "bar" })
  expect(document.querySelector(".geo-consent-root")).toBeNull()
  controller.setGeo({ country: "DE" })
  const root = document.querySelector(".geo-consent-root")
  expect(root?.getAttribute("role")).toBe("region")
  expect(root?.getAttribute("data-layout")).toBe("bar")
  expect(buttons()).toEqual(["Settings", "Reject all", "Accept all"])
  document.querySelector<HTMLButtonElement>("[data-kind=choose]")?.click()
  expect(document.querySelectorAll(".geo-consent-switch")).toHaveLength(2)
  document.querySelector<HTMLInputElement>("[data-category=analytics] input")?.click()
  document.querySelector<HTMLButtonElement>("[data-kind=save]")?.click()
  expect(controller.getSnapshot()?.stored).toEqual({ analytics: true, ads: false })
  expect(document.querySelector(".geo-consent-root")).toBeNull()
  unmount()
  expect(document.querySelector(".geo-consent-host")).toBeNull()
})

test("init: reads the location cookie, speaks the page's language right-to-left, reopens", () => {
  document.cookie = "xy_geo=US; Path=/"
  document.documentElement.lang = "ar"
  const consent = init({ cookiePrefix: "xy", policyHref: "/cookies", position: "center", logoUrl: "/logo.svg" })
  // Outside the consent regions: no banner until "Cookie preferences".
  expect(document.querySelector(".geo-consent-root")).toBeNull()
  consent.open()
  const root = document.querySelector(".geo-consent-root")
  expect(root?.getAttribute("dir")).toBe("rtl")
  expect(root?.getAttribute("aria-modal")).toBe("true")
  expect(document.querySelector(".geo-consent-backdrop")).not.toBeNull()
  expect(document.querySelector(".geo-consent-logo img")?.getAttribute("src")).toBe("/logo.svg")
  expect(buttons()).toContain("قبول الكل")
  consent.destroy()
  document.documentElement.lang = ""
})

test("init: a passed location and message overrides win", () => {
  const consent = init({ cookiePrefix: "xy", policyHref: "/cookies", geo: { country: "FR" }, locale: "fr", messages: { accept: "OK" } })
  expect(buttons()).toEqual(["Paramètres", "Tout refuser", "OK"])
  consent.destroy()
})

test("GPC on after an earlier grant: one line, Turn off / Keep on, then not asked again", () => {
  document.cookie = `xy_consent=${encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}')}; Path=/`
  Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true })
  try {
    const consent = init({ cookiePrefix: "xy", policyHref: "/cookies", geo: { country: "US", region: "CA" }, locale: "en" })
    expect(document.querySelector(".geo-consent-description")?.textContent).toBe(getConsentMessages("en").gpcConflict)
    expect(buttons()).toEqual(["Turn off", "Keep on"])
    document.querySelector<HTMLButtonElement>("[data-kind=keep]")?.click()
    expect(consent.controller.getSnapshot()).toMatchObject({ gpcConflict: false, bannerOpen: false, choice: { analytics: true, ads: true } })
    expect(document.querySelector(".geo-consent-root")).toBeNull()
    consent.destroy()
  } finally {
    Reflect.deleteProperty(navigator, "globalPrivacyControl")
  }
})
