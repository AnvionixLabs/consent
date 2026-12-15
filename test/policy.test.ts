// The configurable policy: regions, unknown locations, categories (src/policy.ts, categories.ts, choice.ts, storage.ts).
import { expect, test } from "vitest"

import {
  acceptAll,
  checkCategories,
  choiceInForce,
  consentCookie,
  consentDefaults,
  consentRequired,
  consentSignals,
  CONSENT_REQUIRED_REGIONS,
  DEFAULT_CATEGORIES,
  isRevoke,
  readConsent,
  rejectAll,
  resolvePolicy,
  showBanner,
  type ConsentCategory,
} from "../src/index.js"

const FUNCTIONAL: ConsentCategory = { id: "functional", signals: ["functionality_storage", "personalization_storage"] }
const WITH_FUNCTIONAL = { categories: [...DEFAULT_CATEGORIES, FUNCTIONAL] }

test("regions replace or extend the default list", () => {
  expect(resolvePolicy({ regions: ["US-CA"] }).regions).toEqual(["US-CA"])
  expect(resolvePolicy({ extraRegions: ["IN"] }).regions).toEqual([...CONSENT_REQUIRED_REGIONS, "IN"])
  expect(consentRequired({ country: "IN" }, { extraRegions: ["IN"] })).toBe(true)
  expect(consentRequired({ country: "DE" }, { regions: ["US-CA"] })).toBe(false)
  expect(consentRequired({ country: "US", region: "CA" }, { regions: ["US-CA"] })).toBe(true)
  // The 0.1 shorthand: a plain list of regions.
  expect(consentRequired({ country: "IN" }, ["IN"])).toBe(true)
})

test("an unknown location asks by default; requireConsentWhenUnknown: false applies the defaults", () => {
  expect(consentRequired(null)).toBe(true)
  expect(consentRequired(null, { requireConsentWhenUnknown: false })).toBe(false)
  expect(showBanner(null, null, false, false, { requireConsentWhenUnknown: false })).toBe(false)
  expect(choiceInForce(null, null, false, { requireConsentWhenUnknown: false })).toEqual({ analytics: true, ads: true })
})

test("an added category takes part in every choice and maps to its signals", () => {
  expect(acceptAll(false, WITH_FUNCTIONAL)).toEqual({ analytics: true, ads: true, functional: true })
  expect(acceptAll(true, WITH_FUNCTIONAL)).toEqual({ analytics: true, ads: false, functional: true })
  expect(rejectAll(WITH_FUNCTIONAL)).toEqual({ analytics: false, ads: false, functional: false })
  const signals = consentSignals({ analytics: false, ads: false, functional: true }, WITH_FUNCTIONAL)
  expect(signals.functionality_storage).toBe("granted")
  expect(signals.personalization_storage).toBe("granted")
  expect(signals.analytics_storage).toBe("denied")
  expect(isRevoke({ analytics: false, ads: false, functional: true }, { analytics: false, ads: false, functional: false })).toBe(true)
})

test("defaults deny an owned functionality signal in the consent regions only", () => {
  const [everywhere, regions] = consentDefaults(false, WITH_FUNCTIONAL)
  expect(everywhere.functionality_storage).toBe("granted")
  expect(regions.functionality_storage).toBe("denied")
  expect(regions.personalization_storage).toBe("denied")
  expect(regions.security_storage).toBe("granted")
  // Without the category, functionality storage stays granted everywhere.
  expect(consentDefaults(false)[1].functionality_storage).toBe("granted")
})

test("dropping advertising leaves its signals denied", () => {
  const analyticsOnly = { categories: [DEFAULT_CATEGORIES[0]!] }
  expect(acceptAll(false, analyticsOnly)).toEqual({ analytics: true, ads: false })
  expect(consentSignals({ analytics: true, ads: true }, analyticsOnly).ad_storage).toBe("denied")
  expect(consentDefaults(false, analyticsOnly)[0].ad_storage).toBe("denied")
})

test("extra categories are stored in the same cookie and read back", () => {
  const cookie = consentCookie({ analytics: true, ads: false, functional: true }, { name: "xy_consent", hostname: "localhost", domain: "", secure: false, now: 1 })
  const value = cookie.split("; ")[0] ?? ""
  expect(decodeURIComponent(value.slice("xy_consent=".length))).toBe('{"v":1,"analytics":true,"ads":false,"functional":true,"gpc":false,"ts":1}')
  expect(readConsent(value, "xy_consent")?.choice).toEqual({ analytics: true, ads: false, functional: true })
})

test("category ids must fit the cookie", () => {
  expect(() => checkCategories([{ id: "Bad id", signals: [] }])).toThrow()
  expect(() => checkCategories([{ id: "ts", signals: [] }])).toThrow()
  expect(() => checkCategories([{ id: "gpc", signals: [] }])).toThrow()
  expect(() => checkCategories([...DEFAULT_CATEGORIES, { id: "ads", signals: [] }])).toThrow()
  expect(checkCategories(WITH_FUNCTIONAL.categories)).toHaveLength(3)
})
