/**
 * Google Tag Manager: the data layer, the gtag.js command queue, the Consent Mode defaults script
 * and the container loader. The container id always comes from the app; nothing is hard-coded.
 */
import { consentDefaults } from "./choice.js"
import type { PolicyInput } from "./policy.js"

type DataLayerEntry = Record<string, unknown> | IArguments
type AnalyticsWindow = { dataLayer?: DataLayerEntry[] }

/** `window.dataLayer`, created when missing. */
export function dataLayer(): DataLayerEntry[] {
  const target = globalThis as unknown as AnalyticsWindow
  target.dataLayer ??= []
  return target.dataLayer
}

/** The gtag.js command queue (`gtag('consent', 'update', …)`); GTM reads `arguments` objects. */
export const gtag: (...args: unknown[]) => void = function () {
  // eslint-disable-next-line prefer-rest-params
  dataLayer().push(arguments)
}

/**
 * The inline `<head>` script with the two `gtag('consent', 'default', …)` calls: granted, then
 * denied in the consent regions, with advertising denied everywhere when the browser sends Global
 * Privacy Control. It must run before any other script. Built from the app's policy (its regions and
 * categories, never user input); pass the same policy as the controller.
 */
export function consentDefaultsScript(policy?: PolicyInput): string {
  return (
    "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}" +
    `var d=navigator.globalPrivacyControl===true?${JSON.stringify(consentDefaults(true, policy))}:${JSON.stringify(consentDefaults(false, policy))};` +
    "for(var i=0;i<d.length;i++)gtag('consent','default',d[i]);"
  )
}

const SCRIPT_ID = "gtm-script"

/** Loads the GTM container once (`gtm.js?id=…`). Call after the Consent Mode defaults (`consentDefaultsScript`). */
export function loadTagManager(gtmId: string, doc: Document = document): void {
  if (!gtmId || doc.getElementById(SCRIPT_ID)) return
  dataLayer().push({ "gtm.start": Date.now(), event: "gtm.js" })
  const script = doc.createElement("script")
  script.id = SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`
  doc.head.appendChild(script)
}
