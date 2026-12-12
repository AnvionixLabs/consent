/**
 * The visitor's choice and what follows from it: the choice in force, the banner, "Accept all",
 * withdrawal, and the Google Consent Mode v2 signals.
 */
import { CONSENT_REQUIRED_REGIONS, consentRequired, type Geo } from "./policy.js"

/** What the visitor allows: analytics (`analytics_storage`) and advertising (`ad_*`). */
export type ConsentChoice = { analytics: boolean; ads: boolean }

type ConsentState = "granted" | "denied"
export type ConsentSignals = {
  ad_storage: ConsentState
  ad_user_data: ConsentState
  ad_personalization: ConsentState
  analytics_storage: ConsentState
}

/**
 * The choice in force: the stored one; else, where consent isn't required, analytics on and
 * advertising on unless Global Privacy Control says no; else none (wait for the banner).
 */
export function choiceInForce(
  stored: ConsentChoice | null,
  geo: Geo | null,
  globalPrivacyControl: boolean,
  regions: readonly string[] = CONSENT_REQUIRED_REGIONS,
): ConsentChoice | null {
  if (stored) return { analytics: stored.analytics, ads: stored.ads }
  return consentRequired(geo, regions) ? null : { analytics: true, ads: !globalPrivacyControl }
}

/** Whether to show the banner: reopened from "Cookie preferences", or no choice yet where consent is required. */
export function showBanner(
  stored: ConsentChoice | null,
  geo: Geo | null,
  reopened: boolean,
  regions: readonly string[] = CONSENT_REQUIRED_REGIONS,
): boolean {
  return reopened || (!stored && consentRequired(geo, regions))
}

/**
 * "Accept all" and the starting toggles. Global Privacy Control (`navigator.globalPrivacyControl`)
 * counts as advertising declined unless the person turns it on under "Settings".
 */
export function acceptAll(globalPrivacyControl: boolean): ConsentChoice {
  return { analytics: true, ads: !globalPrivacyControl }
}

/** "Reject all": exactly as easy as accepting. */
export function rejectAll(): ConsentChoice {
  return { analytics: false, ads: false }
}

/** A category that was granted is now denied: its cookies must go. */
export function isRevoke(previous: ConsentChoice | null, next: ConsentChoice): boolean {
  return Boolean(previous && ((previous.analytics && !next.analytics) || (previous.ads && !next.ads)))
}

/** `gtag('consent', 'update', …)` for a choice. */
export function consentSignals(choice: ConsentChoice): ConsentSignals {
  const ads: ConsentState = choice.ads ? "granted" : "denied"
  return {
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
    analytics_storage: choice.analytics ? "granted" : "denied",
  }
}

/** Tags may load only once something is granted ("basic" consent mode). */
export function allowsTags(choice: ConsentChoice | null): boolean {
  return Boolean(choice && (choice.analytics || choice.ads))
}

export type ConsentDefault = ConsentSignals & {
  functionality_storage: ConsentState
  security_storage: ConsentState
  wait_for_update: number
}

/**
 * The two `gtag('consent', 'default', …)` calls, before anything else on every page: everything
 * granted, then everything denied in the consent regions (Google applies `region` by its own
 * reading of the visitor's location). With Global Privacy Control, advertising is denied everywhere.
 */
export function consentDefaults(
  globalPrivacyControl: boolean,
  regions: readonly string[] = CONSENT_REQUIRED_REGIONS,
): [ConsentDefault, ConsentDefault & { region: string[] }] {
  const ads: ConsentState = globalPrivacyControl ? "denied" : "granted"
  const common = { functionality_storage: "granted", security_storage: "granted", wait_for_update: 500 } as const
  return [
    { ad_storage: ads, ad_user_data: ads, ad_personalization: ads, analytics_storage: "granted", ...common },
    {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
      ...common,
      region: [...regions],
    },
  ]
}
