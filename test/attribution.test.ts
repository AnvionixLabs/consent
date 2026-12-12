// Ad attribution under consent (src/attribution.ts).
import { expect, test } from "vitest"

import { ATTRIBUTION_MAX_AGE, attributionCookie, landingAttribution, parseAttribution } from "../src/index.js"

const DOMAIN = "example.com"
const NAME = "xy_attr"
const DAY = new Date("2026-12-12T10:00:00Z")
const ADS = { analytics: true, ads: true }
const ANALYTICS_ONLY = { analytics: true, ads: false }

const landing = (query: string) => landingAttribution(new URL(`https://example.com/pricing/?${query}`), DAY)
const value = (cookie: string | null) => parseAttribution(cookie?.split("; ")[0]?.split("=").slice(1).join("=") ?? null)
const options = (cookies = "", hostname = DOMAIN, secure = true) => ({ name: NAME, cookies, hostname, domain: DOMAIN, secure })

test("reads click ids, campaign tags, the landing path and the day", () => {
  expect(landing("gclid=abc&utm_source=google&utm_campaign=diwali&x=1")).toEqual({
    landing: "/pricing/",
    first: "2026-12-12",
    gclid: "abc",
    utm_source: "google",
    utm_campaign: "diwali",
  })
})

test("stores everything with advertising consent, on the shared domain, for 90 days", () => {
  const cookie = attributionCookie(landing("gclid=abc&utm_source=google"), ADS, options())
  expect(cookie).toMatch(/^xy_attr=/)
  expect(cookie).toMatch(/; Domain=\.example\.com; SameSite=Lax; Secure$/)
  expect(cookie).toMatch(new RegExp(`; Max-Age=${ATTRIBUTION_MAX_AGE};`))
  expect(value(cookie)).toEqual({ landing: "/pricing/", first: "2026-12-12", gclid: "abc", utm_source: "google" })
})

test("drops click ids with analytics consent only", () => {
  const cookie = attributionCookie(landing("gclid=abc&utm_source=google"), ANALYTICS_ONLY, options())
  expect(value(cookie)).toEqual({ landing: "/pricing/", first: "2026-12-12", utm_source: "google" })
})

test("stores nothing without consent", () => {
  expect(attributionCookie(landing("gclid=abc"), null, options())).toBeNull()
  expect(attributionCookie(landing("gclid=abc"), { analytics: false, ads: false }, options())).toBeNull()
})

test("keeps the first touch unless a new click id arrives", () => {
  const first = attributionCookie(landing("utm_source=newsletter"), ADS, options())
  const stored = first?.split("; ")[0] ?? ""
  expect(attributionCookie(landing("utm_source=twitter"), ADS, options(stored))).toBeNull()
  expect(value(attributionCookie(landing("gbraid=xyz"), ADS, options(stored)))?.gbraid).toBe("xyz")
})

test("is host-only away from the app's domain", () => {
  expect(attributionCookie(landing("gclid=abc"), ADS, options("", "localhost", false))?.includes("Domain=")).toBe(false)
})
