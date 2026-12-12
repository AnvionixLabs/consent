import { consentDefaultsScript } from "../gtm.js"
import { CONSENT_REQUIRED_REGIONS } from "../policy.js"

/**
 * Google Consent Mode v2 defaults, inline in `<head>` so they run before any other script: granted,
 * then denied in the consent regions, with advertising denied everywhere when the browser sends
 * Global Privacy Control. A server component (no hooks); render it only with a GTM container.
 */
export function ConsentDefaults({ regions = CONSENT_REQUIRED_REGIONS, nonce }: { regions?: readonly string[]; nonce?: string }) {
  // Constants built here, never user input.
  return <script id="consent-defaults" nonce={nonce} dangerouslySetInnerHTML={{ __html: consentDefaultsScript(regions) }} />
}
