# Changelog

All notable changes to `@anvionixlabs/consent`. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## 0.1.0 (2026-12-12)

First release, extracted from Festtide's consent code so every Anvionix Labs app shares one implementation.

- **Core** (`@anvionixlabs/consent`): consent regions (EEA, UK, Switzerland, Quebec; India listed as the next one,
  waiting for the DPDP Act's consent duties), Global Privacy Control, the consent cookie with app-chosen names
  (`cookieNames(prefix)`), Consent Mode v2 defaults by region and update signals, `choiceInForce` / `acceptAll` /
  `rejectAll` / `isRevoke`, Google Tag Manager loader (container id passed in), ad attribution under consent, and
  `createConsentController` (apply, save, withdraw with a hook, clear tracking cookies).
- **React** (`/react`): `ConsentProvider`, `useConsent()`, an unstyled `ConsentBanner` with inline or dialog
  preferences rendered through the app's components (slots), `ConsentDefaults` head script, `useGeo`.
- **Messages** (`/messages`): banner copy in English, Spanish, French, Portuguese, Arabic (right-to-left) and Chinese,
  overridable per key.
- **Geo** (`/geo`): Cloudflare location from `request.cf` or the `CF-IPCountry` / `CF-Region-Code` headers, the
  location cookie and JSON route for Workers, and a browser store.
