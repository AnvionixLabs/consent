// @vitest-environment happy-dom
// The provider, the unstyled banner and its slots (src/react).
import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, expect, test } from "vitest"

import { cookieNames, createConsentController, DEFAULT_CATEGORIES } from "../src/index.js"
import { getConsentMessages } from "../src/messages/index.js"
import { ConsentBanner, ConsentDefaults, ConsentProvider, useConsent, type ConsentBannerSlots } from "../src/react/index.js"

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const config = { domain: "", cookies: cookieNames("xy"), gtmId: "" }
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  for (const name of ["xy_consent", "xy_attr"]) document.cookie = `${name}=; Max-Age=0; Path=/`
  container = document.createElement("div")
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function render(ui: React.ReactNode) {
  act(() => root.render(ui))
}

const buttons = () => [...container.querySelectorAll("button")].map((button) => button.textContent)

test("shows in a consent region, labelled, with Reject and Accept side by side", () => {
  const controller = createConsentController(config)
  render(
    <ConsentProvider controller={controller} geo={{ country: "DE" }}>
      <ConsentBanner messages={getConsentMessages("en")} policyHref="/privacy" />
    </ConsentProvider>,
  )
  const region = container.querySelector("[role=region]")
  expect(region?.getAttribute("aria-labelledby")).toBe(container.querySelector("h2")?.id)
  expect(buttons()).toEqual(["Settings", "Reject all", "Accept all"])
  expect(container.querySelector("a")?.getAttribute("href")).toBe("/privacy")
})

test("hidden outside the consent regions until reopened", () => {
  const controller = createConsentController(config)
  render(
    <ConsentProvider controller={controller} geo={{ country: "US" }}>
      <ConsentBanner messages={getConsentMessages("en")} policyHref="/privacy" />
    </ConsentProvider>,
  )
  expect(container.innerHTML).toBe("")
  act(() => controller.open())
  // Reopened: the toggles show with the choice in force (the region's defaults).
  const switches = [...container.querySelectorAll<HTMLInputElement>("[role=switch]")]
  expect(switches.map((input) => input.checked)).toEqual([true, true])
  expect(buttons()).toEqual(["Save choices", "Reject all", "Accept all"])
})

test("renders through the app's slots, right-to-left", () => {
  const controller = createConsentController(config)
  const slots: Partial<ConsentBannerSlots> = {
    Root: ({ children, ...props }) => (
      <div {...props} className="my-card">
        {children}
      </div>
    ),
    Button: ({ kind, onClick, children }) => (
      <button type="button" className={`my-button ${kind}`} onClick={onClick}>
        {children}
      </button>
    ),
  }
  render(
    <ConsentProvider controller={controller} geo={null}>
      <ConsentBanner messages={getConsentMessages("ar")} policyHref="/privacy" slots={slots} dir="rtl" />
    </ConsentProvider>,
  )
  expect(container.querySelector(".my-card")?.getAttribute("dir")).toBe("rtl")
  expect(container.querySelectorAll(".my-button")).toHaveLength(3)
  expect(buttons()).toContain("قبول الكل")
})

test("saving from Settings stores the choice and closes the banner", () => {
  const controller = createConsentController(config)
  const seen: unknown[] = []
  render(
    <ConsentProvider controller={controller} geo={{ country: "FR" }} onConsent={(choice) => seen.push(choice)}>
      <ConsentBanner messages={getConsentMessages("fr")} policyHref="/privacy" />
    </ConsentProvider>,
  )
  act(() => container.querySelector<HTMLButtonElement>("[data-kind=choose]")?.click())
  act(() => container.querySelector<HTMLInputElement>("[role=switch]")?.click())
  act(() => container.querySelector<HTMLButtonElement>("[data-kind=save]")?.click())
  expect(seen).toEqual([{ analytics: true, ads: false }])
  expect(container.innerHTML).toBe("")
  expect(controller.getSnapshot()?.stored).toEqual({ analytics: true, ads: false })
})

test("dialog preferences open in the Dialog slot", () => {
  const controller = createConsentController(config)
  render(
    <ConsentProvider controller={controller} geo={{ country: "GB" }}>
      <ConsentBanner messages={getConsentMessages("en")} policyHref="/privacy" preferences="dialog" />
    </ConsentProvider>,
  )
  expect(container.querySelector("[role=dialog]")).toBeNull()
  act(() => container.querySelector<HTMLButtonElement>("[data-kind=choose]")?.click())
  const dialog = container.querySelector("[role=dialog]")
  expect(dialog?.getAttribute("aria-modal")).toBe("true")
  expect(dialog?.querySelectorAll("[role=switch]")).toHaveLength(2)
})

test("nothing renders on the server; the defaults script does", () => {
  const controller = createConsentController(config, () => null)
  const html = renderToString(
    <ConsentProvider controller={controller} geo={{ country: "DE" }}>
      <ConsentBanner messages={getConsentMessages("en")} policyHref="/privacy" />
    </ConsentProvider>,
  )
  expect(html).toBe("")
  expect(renderToString(<ConsentDefaults />)).toContain("gtag('consent','default',d[i])")
})

test("position, layout, classNames, logo and no Settings button", () => {
  const controller = createConsentController(config)
  render(
    <ConsentProvider controller={controller} geo={{ country: "DE" }}>
      <ConsentBanner
        messages={getConsentMessages("en")}
        policyHref="/privacy"
        position="center"
        layout="bar"
        className="mine"
        classNames={{ title: "brand-title", button: "brand-button" }}
        logo={<img src="/logo.svg" alt="Brand" />}
        showSettingsButton={false}
      />
    </ConsentProvider>,
  )
  const root = container.querySelector(".geo-consent-root")
  expect(root?.getAttribute("role")).toBe("dialog")
  expect(root?.getAttribute("aria-modal")).toBe("true")
  expect(root?.getAttribute("data-position")).toBe("center")
  expect(root?.getAttribute("data-layout")).toBe("bar")
  expect(root?.classList.contains("mine")).toBe(true)
  expect(container.querySelector(".geo-consent-backdrop")).not.toBeNull()
  expect(container.querySelector("h2")?.className).toBe("geo-consent-title brand-title")
  expect(container.querySelector(".geo-consent-logo img")?.getAttribute("alt")).toBe("Brand")
  expect(buttons()).toEqual(["Reject all", "Accept all"])
  expect(container.querySelectorAll(".brand-button")).toHaveLength(2)
})

test("an added category gets a toggle with its own label and description", () => {
  const controller = createConsentController({ ...config, categories: [...DEFAULT_CATEGORIES, { id: "functional", signals: ["functionality_storage"] }] })
  const messages = getConsentMessages("en", { categories: { functional: { label: "Functional", description: "Chat and maps." } } })
  render(
    <ConsentProvider controller={controller} geo={{ country: "DE" }}>
      <ConsentBanner messages={messages} policyHref="/privacy" />
    </ConsentProvider>,
  )
  act(() => container.querySelector<HTMLButtonElement>("[data-kind=choose]")?.click())
  const toggle = container.querySelector("[data-category=functional]")
  expect(toggle?.querySelector("label")?.textContent).toBe("Functional")
  expect(toggle?.textContent).toContain("Chat and maps.")
  act(() => toggle?.querySelector<HTMLInputElement>("[role=switch]")?.click())
  act(() => container.querySelector<HTMLButtonElement>("[data-kind=save]")?.click())
  expect(controller.getSnapshot()?.stored).toEqual({ analytics: false, ads: false, functional: true })
})

test("renderPrompt draws the whole banner; the package still decides when and saves", () => {
  const controller = createConsentController(config)
  render(
    <ConsentProvider controller={controller} geo={{ country: "DE" }}>
      <ConsentBanner
        messages={getConsentMessages("en")}
        policyHref="/privacy"
        renderPrompt={({ messages, acceptAll }) => (
          <div className="custom">
            <button type="button" onClick={acceptAll}>{messages.accept}</button>
          </div>
        )}
      />
    </ConsentProvider>,
  )
  expect(container.querySelector(".geo-consent-root")).toBeNull()
  act(() => container.querySelector<HTMLButtonElement>(".custom button")?.click())
  expect(container.innerHTML).toBe("")
  expect(controller.getSnapshot()?.stored).toEqual({ analytics: true, ads: true })
})

test("headless: useConsent gives the state and the actions", () => {
  const controller = createConsentController(config)
  function Mine() {
    const { snapshot, categories, rejectAll } = useConsent()
    if (!snapshot?.bannerOpen) return <p>closed</p>
    return (
      <button type="button" onClick={rejectAll}>
        {categories.map((category) => category.id).join(",")}
      </button>
    )
  }
  render(
    <ConsentProvider controller={controller} geo={{ country: "FR" }}>
      <Mine />
    </ConsentProvider>,
  )
  expect(buttons()).toEqual(["analytics,ads"])
  act(() => container.querySelector("button")?.click())
  expect(container.textContent).toBe("closed")
})

test("GPC conflict: the banner asks Keep on / Turn off and useConsent exposes it", () => {
  document.cookie = `xy_consent=${encodeURIComponent('{"v":1,"analytics":true,"ads":true,"ts":1}')}; Path=/`
  Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true })
  try {
    const controller = createConsentController(config)
    let conflict: boolean | undefined
    function Probe() {
      conflict = useConsent().snapshot?.gpcConflict
      return null
    }
    render(
      <ConsentProvider controller={controller} geo={{ country: "US" }}>
        <Probe />
        <ConsentBanner messages={getConsentMessages("es")} policyHref="/cookies" />
      </ConsentProvider>,
    )
    expect(conflict).toBe(true)
    expect(container.querySelector(".geo-consent-description")?.textContent).toBe(getConsentMessages("es").gpcConflict)
    expect(buttons()).toEqual(["Desactivar", "Mantener"])
    act(() => container.querySelector<HTMLButtonElement>("[data-kind=keep]")?.click())
    expect(conflict).toBe(false)
    expect(container.querySelector(".geo-consent-root")).toBeNull()
  } finally {
    Reflect.deleteProperty(navigator, "globalPrivacyControl")
  }
})
