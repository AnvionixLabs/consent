import { consentDefaultsScript } from "../gtm.js"
import type { PolicyInput } from "../policy.js"

/**
 * Google Consent Mode v2 defaults, inline in `<head>` so they run before any other script: granted,
 * then denied in the consent regions, with advertising denied everywhere when the browser sends
 * Global Privacy Control. A server component (no hooks); render it only with a GTM container, and
 * pass the same policy (regions, categories) as the controller.
 */
export function ConsentDefaults({ policy, nonce }: { policy?: PolicyInput; nonce?: string }) {
  // Built from the app's policy, never user input.
  return <script id="consent-defaults" nonce={nonce} dangerouslySetInnerHTML={{ __html: consentDefaultsScript(policy) }} />
}
