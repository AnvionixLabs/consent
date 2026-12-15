/**
 * Consent categories: what the visitor turns on or off, each mapped to Google Consent Mode
 * signals. The defaults are analytics (`analytics_storage`) and advertising (`ad_storage`,
 * `ad_user_data`, `ad_personalization`); an app may add its own, e.g. functional cookies:
 *
 *   [...DEFAULT_CATEGORIES, { id: "functional", signals: ["functionality_storage", "personalization_storage"] }]
 *
 * Labels and descriptions come from the messages (`categories.<id>`).
 */

/** Google Consent Mode v2 storage and data signals. */
export type ConsentSignal =
  | "ad_storage"
  | "ad_user_data"
  | "ad_personalization"
  | "analytics_storage"
  | "functionality_storage"
  | "personalization_storage"
  | "security_storage"

export type ConsentCategory = {
  /** The key in the stored choice (`a-z`, digits, `_`; not `v`, `ts` or `gpc`). */
  id: string
  /** The Consent Mode signals this category grants. */
  signals: readonly ConsentSignal[]
  /** Global Privacy Control declines it by default (true for advertising). */
  gpc?: boolean
}

export const DEFAULT_CATEGORIES: readonly ConsentCategory[] = [
  { id: "analytics", signals: ["analytics_storage"] },
  { id: "ads", signals: ["ad_storage", "ad_user_data", "ad_personalization"], gpc: true },
]

/** The four signals every update and default carries (denied when no category owns them). */
export const CORE_SIGNALS = ["ad_storage", "ad_user_data", "ad_personalization", "analytics_storage"] as const

/** Throws on an id the stored choice can't hold. */
export function checkCategories(categories: readonly ConsentCategory[]): readonly ConsentCategory[] {
  const seen = new Set<string>()
  for (const { id } of categories) {
    if (!/^[a-z][a-z0-9_]*$/.test(id) || id === "v" || id === "ts" || id === "gpc" || seen.has(id)) throw new Error(`Invalid consent category: ${id}`)
    seen.add(id)
  }
  return categories
}
