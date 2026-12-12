// @vitest-environment happy-dom
// The provider, the unstyled banner and its slots (src/react).
import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, expect, test } from "vitest"

import { cookieNames, createConsentController } from "../src/index.js"
import { getConsentMessages } from "../src/messages/index.js"
import { ConsentBanner, ConsentDefaults, ConsentProvider, type ConsentBannerSlots } from "../src/react/index.js"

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
      <div className="my-card" {...props}>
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
