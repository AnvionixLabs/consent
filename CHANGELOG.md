# Changelog

All notable changes to `@anvionixlabs/geo-consent`. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

From 0.1.1 on, each version's notes are its [GitHub Release](https://github.com/AnvionixLabs/geo-consent/releases),
drafted by Release Drafter from the merged pull requests.

## Unreleased

- **`tagManager` option** (`"always" | "after-consent"`, default `"always"`): Google Tag Manager now loads on every
  page, right after the Consent Mode defaults (and a stored choice's update), so tags that need no consent run for
  every visitor; consent-needing tags are gated inside GTM. `"after-consent"` keeps the 0.1.0 behaviour (GTM only once
  something is granted). The consent update and the cookie cleanup on withdrawal are unchanged.

## 0.1.0 (2026-12-12)

First release, extracted from Festtide's consent code so every Anvionix Labs app shares one implementation, and open to
anyone who wants region-aware consent.

- **Core** (`@anvionixlabs/geo-consent`): consent regions (EEA, UK, Switzerland, Quebec; India listed as the next one,
  waiting for the DPDP Act's consent duties), Global Privacy Control, a configurable policy (`regions` /
  `extraRegions`, `requireConsentWhenUnknown`, `categories` mapped to Consent Mode signals, e.g. a `functional`
  category), the consent cookie with app-chosen names (`cookieNames(prefix)`), Consent Mode v2 defaults by region and
  update signals, `choiceInForce` / `acceptAll` / `rejectAll` / `isRevoke`, the Google Tag Manager loader (container
  id passed in), ad attribution under consent, and `createConsentController` (apply, save, withdraw with a hook, clear
  tracking cookies).
- **React** (`/react`): `ConsentProvider`, headless `useConsent()`, `ConsentBanner` (slots for your components,
  `position`, `layout`, `className` / `classNames`, `showSettingsButton`, `logo`, inline or dialog preferences,
  `renderPrompt`), the `ConsentDefaults` head script, `useGeo`.
- **Styles** (`/styles.css`): an optional plain-CSS look driven by `--consent-*` custom properties; light and dark
  (system or `data-theme`), right-to-left, reduced motion, equal-weight Accept and Reject.
- **Without React**: `/dom` (`mountConsentBanner`) and the `<script>` build `dist/geo-consent.global.js`
  (`AnvionixGeoConsent.init({...})`), for WordPress, Shopify and static sites.
- **Messages** (`/messages`): banner copy in English, Spanish, French, Portuguese, Arabic (right-to-left) and Chinese;
  every string overridable per locale, new locales through a catalogue, category labels and descriptions.
- **Geo** (`/geo`): Cloudflare location from `request.cf` or the `CF-IPCountry` / `CF-Region-Code` headers, the
  location cookie and JSON route for Workers, and a browser store.
