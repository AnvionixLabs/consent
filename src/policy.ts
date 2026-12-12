/**
 * Where consent comes first, and the browser's own privacy signal.
 *
 * Consent by region: where the law asks for consent before analytics or advertising
 * (`CONSENT_REQUIRED_REGIONS`: the EEA, the UK, Switzerland and Quebec), both are denied until the
 * visitor chooses, and no Google script loads before a choice grants one (Consent Mode "basic").
 * Elsewhere they are on by default and "Cookie preferences" turns them off. A visitor whose region
 * is unknown is treated as needing consent. A stored choice always wins. The browser's Global
 * Privacy Control signal turns advertising off by default everywhere.
 */

/** The 30 EEA countries (the EU 27, Iceland, Liechtenstein, Norway). */
export const EEA: readonly string[] = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO",
]

/**
 * Where analytics and advertising wait for consent: ISO 3166-1 countries and ISO 3166-2
 * subdivisions (`CA-QC`, Quebec), in the form Consent Mode's `region` takes.
 */
export const CONSENT_REQUIRED_REGIONS: readonly string[] = [...EEA, "GB", "CH", "CA-QC"]

/**
 * Regions to add to CONSENT_REQUIRED_REGIONS when their law starts to apply; empty for now. India
 * (`IN`) goes here, and then into the list above, before the consent duties of the DPDP Act apply.
 */
export const CONSENT_REQUIRED_LATER: readonly string[] = []

/** Where a visitor is: ISO country and, when known, the ISO subdivision code without the country (`QC`). */
export type Geo = { country: string; region?: string }

/** The browser's Global Privacy Control signal (`navigator.globalPrivacyControl`): an opt-out of advertising. */
export function globalPrivacyControl(nav: unknown = typeof navigator === "undefined" ? undefined : navigator): boolean {
  return (nav as { globalPrivacyControl?: boolean } | undefined)?.globalPrivacyControl === true
}

/**
 * Whether the visitor must choose before analytics or advertising: in a listed region, or unknown.
 * `regions` defaults to CONSENT_REQUIRED_REGIONS; an app may pass a longer list, never a shorter one
 * without a legal reason.
 */
export function consentRequired(geo: Geo | null, regions: readonly string[] = CONSENT_REQUIRED_REGIONS): boolean {
  if (!geo || !/^[A-Z]{2}$/.test(geo.country) || geo.country === "XX") return true
  return regions.includes(geo.country) || Boolean(geo.region && regions.includes(`${geo.country}-${geo.region}`))
}
