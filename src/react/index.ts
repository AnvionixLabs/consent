/**
 * `@anvionixlabs/consent/react`: `ConsentProvider` + `useConsent()` over the core controller, an
 * unstyled `ConsentBanner` that renders through the app's own components (slots), the
 * `ConsentDefaults` head script, and `useGeo` for the browser geo store.
 */
export { ConsentProvider, useConsent, type ConsentProviderProps, type UseConsent } from "./provider.js"
export { ConsentBanner, type ConsentBannerProps } from "./banner.js"
export { defaultSlots, type ConsentBannerSlots } from "./slots.js"
export { ConsentDefaults } from "./defaults.js"
export { useGeo } from "./geo.js"
