/**
 * Google Tag Manager: the data layer, the gtag.js command queue, the Consent Mode defaults script
 * and the container loader. The container id always comes from the app; nothing is hard-coded.
 */
import { consentDefaults } from "./choice.js"
import { CONSENT_REQUIRED_REGIONS } from "./policy.js"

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
 * Privacy Control. It must run before any other script. Built from constants only (never user input).
 */
export function consentDefaultsScript(regions: readonly string[] = CONSENT_REQUIRED_REGIONS): string {
  return (
    "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}" +
    `var d=navigator.globalPrivacyControl===true?${JSON.stringify(consentDefaults(true, regions))}:${JSON.stringify(consentDefaults(false, regions))};` +
    "for(var i=0;i<d.length;i++)gtag('consent','default',d[i]);"
  )
}

const SCRIPT_ID = "gtm-script"

/** Loads the GTM container once (`gtm.js?id=…`). Call only once consent allows tags. */
export function loadTagManager(gtmId: string, doc: Document = document): void {
  if (!gtmId || doc.getElementById(SCRIPT_ID)) return
  dataLayer().push({ "gtm.start": Date.now(), event: "gtm.js" })
  const script = doc.createElement("script")
  script.id = SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`
  doc.head.appendChild(script)
}
