/**
 * `@anvionixlabs/consent`: cookie consent and Google Consent Mode, framework-free. Policy (regions,
 * Global Privacy Control), the stored choice, Consent Mode defaults and signals, Google Tag Manager,
 * ad attribution under consent, and the controller that ties them together. The React banner is in
 * `@anvionixlabs/consent/react`, the copy in `/messages`, Cloudflare geo helpers in `/geo`.
 */
export { CONSENT_REQUIRED_LATER, CONSENT_REQUIRED_REGIONS, EEA, consentRequired, globalPrivacyControl, type Geo } from "./policy.js"
export {
  acceptAll,
  allowsTags,
  choiceInForce,
  consentDefaults,
  consentSignals,
  isRevoke,
  rejectAll,
  showBanner,
  type ConsentChoice,
  type ConsentDefault,
  type ConsentSignals,
} from "./choice.js"
export { cookieAssignment, cookieDomain, expireCookie, isTrackingCookie, readCookie, trackingCookieNames, type CookieWrite } from "./cookies.js"
export {
  CONSENT_MAX_AGE,
  consentCookie,
  cookieNames,
  parseConsent,
  readConsent,
  type Consent,
  type ConsentCookieOptions,
  type CookieNames,
} from "./storage.js"
export { consentDefaultsScript, dataLayer, gtag, loadTagManager } from "./gtm.js"
export {
  ATTRIBUTION_MAX_AGE,
  attributionCookie,
  landingAttribution,
  parseAttribution,
  type Attribution,
  type AttributionCookieOptions,
} from "./attribution.js"
export {
  createConsentController,
  type ConsentConfig,
  type ConsentController,
  type ConsentEnvironment,
  type ConsentSnapshot,
} from "./controller.js"
