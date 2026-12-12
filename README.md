# @anvionixlabs/consent

Cookie consent and Google Consent Mode v2 for Anvionix Labs apps: one implementation of the consent regions, Global
Privacy Control, the consent cookie, Google Tag Manager loading, ad attribution under consent, an unstyled React
banner, its copy in six languages and Cloudflare geo helpers.

The package holds no app names, ids, domains or URLs: every app passes its own (domain, cookie names, GTM container,
policy link, components).

| Entry point | What it holds | Needs |
| --- | --- | --- |
| `@anvionixlabs/consent` | Policy, the stored choice, Consent Mode, GTM, attribution, `createConsentController` | nothing (framework-free) |
| `@anvionixlabs/consent/react` | `ConsentProvider`, `useConsent()`, `ConsentBanner` (unstyled, slots), `ConsentDefaults`, `useGeo` | React 18+ |
| `@anvionixlabs/consent/messages` | The banner's copy: en, es, fr, pt, ar (right-to-left), zh | nothing |
| `@anvionixlabs/consent/geo` | Cloudflare location for Workers and servers, the location cookie, a browser store | nothing |

## Install

```sh
pnpm add @anvionixlabs/consent   # or npm install @anvionixlabs/consent
```

ESM with TypeScript types. React is an optional peer dependency (only `/react` uses it).

## How regions work

Where the law asks for consent first, analytics and advertising are **denied until the visitor chooses**, and no Google
script loads before a choice grants one (Consent Mode "basic"). That is `CONSENT_REQUIRED_REGIONS`: the 30 EEA
countries, the United Kingdom, Switzerland and Quebec (`CA-QC`), in the ISO 3166 form Consent Mode's `region` takes.

Everywhere else analytics and advertising are **on by default**, no banner shows, and "Cookie preferences" (your link
calling `controller.open()`) lets the visitor turn them off.

- A visitor whose location is **unknown** is treated as needing consent.
- A **stored choice always wins**, in every region.
- `CONSENT_REQUIRED_LATER` lists regions whose law is coming; it is empty for now. India (`IN`) goes there, then into
  `CONSENT_REQUIRED_REGIONS`, before the consent duties of the DPDP Act apply.
- An app may pass a longer list (`regions` in the controller config and `ConsentDefaults`), never a shorter one without
  a legal reason.

Two layers apply the regions: `ConsentDefaults` in `<head>` sets Google's defaults by Google's own reading of the
location (`gtag('consent', 'default', …)` with `region`), and the controller decides the banner and tag loading from the
location your app passes (a Worker cookie, your API's reading of the request).

## Global Privacy Control

When the browser sends GPC (`navigator.globalPrivacyControl === true`) advertising is **off by default everywhere**:
the head defaults deny the `ad_*` signals, the defaults outside the consent regions are analytics only, and "Accept all"
grants analytics only. The visitor can still turn advertising on under "Settings". Attribution click ids are never
stored without advertising consent.

## The stored choice

One cookie, shared by the app's site and dashboard: URI-encoded JSON `{"v":1,"analytics":bool,"ads":bool,"ts":<ms>}`,
kept 365 days, `SameSite=Lax`, `Secure` on https, on `.<domain>` when the page is on the app's domain or a subdomain
(host-only elsewhere, e.g. localhost or a white-label domain).

Cookie names come from the app: `cookieNames("xy")` gives `xy_consent` (the choice), `xy_attr` (ad attribution) and
`xy_geo` (the location). An app that already has users keeps its names: `cookieNames("xy", { consent: "old_consent" })`.

Withdrawing a granted category (including turning off a region default) clears Google Analytics, Google Ads and
Microsoft Clarity cookies, the attribution cookie and `extraTrackingCookies`, on the host and on `.<domain>`, calls
your `onWithdraw` hook, and reloads the page so no tag keeps running with the old choice.

## Configuration

```ts
// lib/consent.ts in the app (or its shared UI package)
import { cookieNames, createConsentController } from "@anvionixlabs/consent"

export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? ""
export const COOKIES = cookieNames("xy")

/** One controller per app, at module level. */
export const consent = createConsentController({
  domain: "example.com",      // shared across the site and app.example.com; "" = host-only
  cookies: COOKIES,
  gtmId: GTM_ID,              // "" = no Google script ever loads
  // regions: [...CONSENT_REQUIRED_REGIONS, "IN"],
  // extraTrackingCookies: ["_fbp"],
})

/** "Cookie preferences" in a footer or account menu. */
export const openCookiePreferences = () => consent.open()
```

| Option | Meaning |
| --- | --- |
| `domain` | The app's domain; the choice is shared on it and its subdomains. Empty = host-only. |
| `cookies` | `cookieNames(prefix, overrides?)`. |
| `gtmId` | The GTM container id. Empty = never load Google Tag Manager. |
| `regions` | Where consent comes first. Default `CONSENT_REQUIRED_REGIONS`. |
| `extraTrackingCookies` | More cookie names to delete on withdrawal. |

Controller: `setGeo(geo)`, `open()`, `close()`, `save(choice)`, `acceptAll()`, `rejectAll()`, `onConsent(fn)`,
`onWithdraw(fn)`, and `subscribe` / `getSnapshot` / `getServerSnapshot` for `useSyncExternalStore` or any other
framework.

## Usage in a Next.js app

### Head defaults (both surfaces)

```tsx
// app/[locale]/layout.tsx (a server component)
import { ConsentDefaults } from "@anvionixlabs/consent/react"
import { GTM_ID } from "@/lib/consent"

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>{GTM_ID && <ConsentDefaults />}</head>
      <body>
        {children}
        {GTM_ID && <Consent />}
      </body>
    </html>
  )
}
```

### The banner, in your design system

`ConsentBanner` renders through slots. Leave a slot out and it renders as plain, unstyled HTML; pass your own
components to match your app. Each slot receives what it needs for accessibility (`role`, `aria-labelledby`, `id`,
`dir`); pass those through.

```tsx
"use client"
import { ConsentBanner, type ConsentBannerSlots } from "@anvionixlabs/consent/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"

export const bannerSlots: Partial<ConsentBannerSlots> = {
  Root: ({ children, ...props }) => <Card {...props} className="fixed end-4 bottom-4 z-50 w-80">{children}</Card>,
  Header: CardHeader,
  Title: ({ id, children }) => <CardTitle><h2 id={id}>{children}</h2></CardTitle>,
  Description: CardDescription,
  Link: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="underline">{children}</a>,
  Body: CardContent,
  Toggle: ({ id, label, ariaLabel, checked, onCheckedChange }) => (
    <div className="flex justify-between">
      <label htmlFor={id}>{label}</label>
      <Switch id={id} aria-label={ariaLabel} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  ),
  // Reject and Accept must look the same: rejecting is as easy and as prominent as accepting.
  Button: ({ kind, onClick, children }) => (
    <Button variant={kind === "choose" || kind === "save" ? "outline" : "default"} onClick={onClick}>{children}</Button>
  ),
}
```

`preferences="dialog"` puts the toggles in the `Dialog` slot (`open`, `onOpenChange`, `titleId`, `title`) instead of
inside the banner.

### Marketing site (static, on a Cloudflare Worker)

The Worker sets the location cookie on the pages it serves and answers `/__geo` for the rest (see "Geo" below); the
browser reads it with a geo store.

```tsx
"use client"
import { landingAttribution, attributionCookie, type ConsentChoice } from "@anvionixlabs/consent"
import { createGeoStore } from "@anvionixlabs/consent/geo"
import { consentDir, getConsentMessages } from "@anvionixlabs/consent/messages"
import { ConsentBanner, ConsentProvider, useGeo } from "@anvionixlabs/consent/react"
import { consent, COOKIES } from "@/lib/consent"
import { bannerSlots } from "@/components/consent-slots"

const geoStore = createGeoStore({ cookie: COOKIES.geo, path: "/__geo" })
const landing = typeof window === "undefined" ? null : landingAttribution(new URL(window.location.href))

function storeAttribution(choice: ConsentChoice) {
  if (!landing) return
  const cookie = attributionCookie(landing, choice, {
    name: COOKIES.attribution,
    cookies: document.cookie,
    hostname: location.hostname,
    domain: "example.com",
    secure: location.protocol === "https:",
  })
  if (cookie) document.cookie = cookie
}

export function SiteConsent({ locale }: { locale: string }) {
  const geo = useGeo(geoStore)
  return (
    <ConsentProvider controller={consent} geo={geo} onConsent={storeAttribution}>
      <ConsentBanner
        messages={getConsentMessages(locale)}
        dir={consentDir(locale)}
        policyHref={`/${locale}/legal/cookies/`}
        slots={bannerSlots}
      />
    </ConsentProvider>
  )
}
```

### Dashboard (signed in, location from the API)

```tsx
"use client"
import { useQuery } from "@tanstack/react-query"
import { getConsentMessages } from "@anvionixlabs/consent/messages"
import { ConsentBanner, ConsentProvider } from "@anvionixlabs/consent/react"
import { consent } from "@/lib/consent"
import { bannerSlots } from "@/components/consent-slots"
import { shellQuery } from "@/lib/queries/shell"

export function DashboardConsent({ locale }: { locale: string }) {
  // Your API's reading of the request (Cloudflare's headers, else an IP database); never fetched just for this.
  const shell = useQuery({ ...shellQuery, enabled: false })
  const geo = shell.data ? (shell.data.geo ?? null) : shell.fetchStatus === "fetching" ? undefined : null
  return (
    <ConsentProvider controller={consent} geo={geo}>
      <ConsentBanner messages={getConsentMessages(locale)} policyHref="https://example.com/legal/privacy/" slots={bannerSlots} />
    </ConsentProvider>
  )
}
```

Pass `geo={undefined}` while the location is being found out (nothing happens yet) and `null` when it is unknown (the
banner asks). Server code reads the choice with `readConsent(cookieHeader, COOKIES.consent)`.

## Messages

```ts
import { getConsentMessages, consentDir, consentMessages, CONSENT_LOCALES } from "@anvionixlabs/consent/messages"

getConsentMessages("pt-BR")                                // Portuguese; unknown locales fall back to English
getConsentMessages("fr", { body: "Votre propre texte." })   // override any key
consentDir("ar")                                           // "rtl"
```

Keys: `title`, `body`, `policy`, `analytics`, `analyticsLabel`, `ads`, `adsLabel`, `reject`, `choose`, `save`,
`accept`. The default `body` mentions only language among remembered preferences; override it when your app keeps
more (currency, theme).

## Geo (Workers and servers)

```ts
// A Cloudflare Worker in front of the site
import { geoResponse, withGeo } from "@anvionixlabs/consent/geo"

const GEO = { cookie: "xy_geo" }

export default {
  async fetch(request: Request, env: Env) {
    if (new URL(request.url).pathname === "/__geo") return geoResponse(request, GEO)
    return withGeo(request, await env.ASSETS.fetch(request), GEO)
  },
}
```

- `requestGeo(request)`: `request.cf.country` / `regionCode`, else the `CF-IPCountry` / `CF-Region-Code` headers
  (turn on "Add visitor location headers" for servers behind Cloudflare); `null` for local runs, Tor (`T1`) and `XX`.
- `withGeo`: adds the session cookie (`IN`, `CA-QC`; readable by the page, gone when the browser closes) only when the
  request doesn't already carry it, and marks such responses private so no shared cache mixes locations. Pages should
  vary on `Cookie`.
- `geoResponse`: the location as JSON (`{"country":"CA","region":"QC"}`, `{}` when unknown), `no-store`.
- `createGeoStore({ cookie, path })` (browser) + `useGeo(store)` (React): the cookie, else one call to `path`.

## Development

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

CI (`.github/workflows/ci.yml`) runs the same on every pull request and push to `main`. Dependabot opens one grouped pull
request a week for the package's own dependencies and the workflow actions.

## Publishing

Releases go to npm as `@anvionixlabs/consent` with provenance, from GitHub Actions with npm **trusted publishing**
(OIDC; no `NPM_TOKEN` anywhere).

### First publish (manual, once)

npm only lets you configure a trusted publisher for a package that already exists, so 0.1.0 is published by hand by an
owner of the `@anvionixlabs` npm scope:

```sh
pnpm login
pnpm --dir <repo> install && pnpm --dir <repo> build && pnpm --dir <repo> publish --access public
```

(`prepublishOnly` also runs lint, typecheck and tests. A local publish has no provenance; that's expected for the
first version.) Then on npmjs.com → the package → Settings → **Trusted publishing**: add GitHub Actions with
organization `AnvionixLabs`, repository `consent`, workflow `publish.yml`, no environment. Optionally set "Require
two-factor authentication and disallow tokens".

### Every later release

1. Update `version` in `package.json` and add the version's notes to `CHANGELOG.md` (what changed, for the apps
   that upgrade).
2. Merge to `main`, then tag and push: `git tag v0.2.0 && git push origin v0.2.0`.
3. `.github/workflows/publish.yml` checks that the tag matches `package.json`, runs lint, typecheck, tests and build,
   and publishes with `--provenance`. Create a GitHub release for the tag with the same notes.

Apps pick the new version up through Dependabot (each app allows only this package there, daily).

## License

MIT © Anvionix Labs
