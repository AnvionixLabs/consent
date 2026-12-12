// The six-language copy (src/messages).
import { expect, test } from "vitest"

import { CONSENT_LOCALES, consentDir, consentLocale, consentMessages, getConsentMessages } from "../src/messages/index.js"

test("every locale has every English key, none empty", () => {
  const keys = Object.keys(consentMessages.en).sort()
  for (const locale of CONSENT_LOCALES) {
    const messages = consentMessages[locale]
    expect(Object.keys(messages).sort()).toEqual(keys)
    for (const value of Object.values(messages)) expect(value.trim()).not.toBe("")
  }
})

test("regional and unknown locales fall back sensibly; Arabic is right-to-left", () => {
  expect(consentLocale("pt-BR")).toBe("pt")
  expect(consentLocale("zh_Hans")).toBe("zh")
  expect(consentLocale("de")).toBe("en")
  expect(consentLocale(undefined)).toBe("en")
  expect(consentDir("ar")).toBe("rtl")
  expect(consentDir("ar-EG")).toBe("rtl")
  expect(consentDir("fr")).toBe("ltr")
})

test("an app overrides any message", () => {
  const messages = getConsentMessages("es", { body: "Texto propio." })
  expect(messages.body).toBe("Texto propio.")
  expect(messages.accept).toBe("Aceptar todo")
  expect(consentMessages.es.body).not.toBe("Texto propio.")
})
