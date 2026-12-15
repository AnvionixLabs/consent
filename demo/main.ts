// The live demo: the real controller and /dom banner from source, with a simulated location, a
// simulated Global Privacy Control signal, an in-memory cookie jar and a local data layer (no GTM).
import {
  CONSENT_REQUIRED_REGIONS,
  allowsTags,
  consentDefaults,
  cookieNames,
  createConsentController,
  dataLayer,
  gtag,
  type ConsentController,
  type ConsentEnvironment,
  type Geo,
} from "../src/index.js"
import { mountConsentBanner, type ConsentLayout, type ConsentPosition } from "../src/dom/index.js"
import { consentDir, getConsentMessages } from "../src/messages/index.js"
import "../src/styles.css"
import "./demo.css"

const PLACES: Record<string, Geo | null> = {
  de: { country: "DE" },
  gb: { country: "GB" },
  "ca-qc": { country: "CA", region: "QC" },
  "us-ca": { country: "US", region: "CA" },
  in: { country: "IN" },
  unknown: null,
}

const PRESETS: Record<string, Record<string, string>> = {
  default: {},
  warm: {
    "--consent-bg": "#fffaf3", "--consent-fg": "#1f1300", "--consent-muted": "#f6ead8", "--consent-accent": "#c2410c",
    "--consent-accent-fg": "#ffffff", "--consent-border": "#ead7bb", "--consent-radius": "16px",
  },
  ocean: {
    "--consent-bg": "#f4f9ff", "--consent-fg": "#0b2540", "--consent-muted": "#e3eefb", "--consent-accent": "#0369a1",
    "--consent-accent-fg": "#ffffff", "--consent-border": "#c9dcf2", "--consent-radius": "8px",
  },
  midnight: {
    "--consent-bg": "#111827", "--consent-fg": "#f9fafb", "--consent-muted": "#1f2937", "--consent-accent": "#a78bfa",
    "--consent-accent-fg": "#111827", "--consent-border": "#374151", "--consent-radius": "14px",
  },
}
const THEME_VARS = [...new Set(Object.values(PRESETS).flatMap((preset) => Object.keys(preset)))]

const COOKIES = cookieNames("demo")
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const field = (id: string) => $<HTMLInputElement | HTMLSelectElement>(id)
const checked = (id: string) => $<HTMLInputElement>(id).checked

// An in-memory cookie jar, so the demo never touches real cookies and resets cleanly.
const jar = new Map<string, string>()
const fakeDocument = {
  get cookie() {
    return [...jar].map(([name, value]) => `${name}=${value}`).join("; ")
  },
  set cookie(assignment: string) {
    const [pair = "", ...attributes] = assignment.split(";")
    const at = pair.indexOf("=")
    const name = pair.slice(0, at).trim()
    if (attributes.some((attribute) => /^\s*max-age=0\s*$/i.test(attribute))) jar.delete(name)
    else jar.set(name, pair.slice(at + 1))
  },
  getElementById: (id: string) => document.getElementById(id),
  createElement: (tag: string) => document.createElement(tag),
  head: document.head,
}

let controller: ConsentController | null = null
let teardown: (() => void)[] = []
let events: string[] = []

const policy = () => ({ extraRegions: checked("india") ? ["IN"] : [] })
const geo = () => PLACES[field("place").value] ?? null

function environment(): ConsentEnvironment {
  return {
    document: fakeDocument as unknown as ConsentEnvironment["document"],
    location: {
      hostname: location.hostname,
      protocol: location.protocol,
      // A withdrawal reloads the page in a real app; here the demo starts over with the stored choice.
      reload: () => queueMicrotask(() => start("Page reloaded after a withdrawal (tags must not keep the old choice).")),
    },
    navigator: { globalPrivacyControl: checked("gpc") },
  }
}

/** A fresh page load: new data layer with the head defaults, a new controller and banner. */
function start(event?: string) {
  teardown.forEach((off) => off())
  teardown = []
  events = event ? [event] : []
  ;(globalThis as { dataLayer?: unknown[] }).dataLayer = []
  for (const defaults of consentDefaults(checked("gpc"), policy())) gtag("consent", "default", defaults)

  controller = createConsentController({ domain: "", cookies: COOKIES, gtmId: "", ...policy() }, environment)
  teardown.push(controller.subscribe(render))
  teardown.push(
    controller.onConsent((choice) => {
      events.push(allowsTags(choice) ? "Choice applied: GTM would load now." : "Choice applied: no Google script loads.")
      render()
    }),
  )
  mount()
  controller.setGeo(geo())
  render()
}

function mount() {
  if (!controller) return
  const lang = field("lang").value
  const off = mountConsentBanner(controller, {
    messages: getConsentMessages(lang),
    dir: consentDir(lang),
    policyHref: "https://github.com/AnvionixLabs/geo-consent#how-regions-work",
    position: field("position").value as ConsentPosition,
    layout: field("layout").value as ConsentLayout,
  })
  teardown.push(off)
  return off
}

/** Language, position and layout redraw the banner without a new page load. */
function remount() {
  teardown.at(-1)?.()
  teardown.pop()
  mount()
}

function applyLook() {
  const root = document.documentElement
  const mode = field("mode").value
  if (mode === "system") root.removeAttribute("data-theme")
  else root.setAttribute("data-theme", mode)
  for (const name of THEME_VARS) root.style.removeProperty(name)
  for (const [name, value] of Object.entries(PRESETS[field("preset").value] ?? {})) root.style.setProperty(name, value)
  if (checked("useAccent")) {
    root.style.setProperty("--consent-accent", field("accent").value)
    root.style.setProperty("--consent-accent-fg", "#ffffff")
  }
}

/** What Google would apply: the matching region default over the general one, then each update in order. */
function googleState(): Record<string, string> {
  const where = geo()
  const codes = where ? [where.country, where.region ? `${where.country}-${where.region}` : ""] : []
  const calls = dataLayer().map((entry) => Array.from(entry as ArrayLike<unknown>))
  const consent = calls.filter((args) => args[0] === "consent") as [string, string, Record<string, unknown>][]
  const state: Record<string, string> = {}
  const assign = (params: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(params)) if (key !== "region" && key !== "wait_for_update") state[key] = String(value)
  }
  for (const [, command, params] of consent) if (command === "default" && !params.region) assign(params)
  for (const [, command, params] of consent) {
    if (command === "default" && Array.isArray(params.region) && params.region.some((code) => codes.includes(code))) assign(params)
  }
  for (const [, command, params] of consent) if (command === "update") assign(params)
  return state
}

function render() {
  const snapshot = controller?.getSnapshot()
  if (!snapshot) return
  const where = geo()
  const regions = [...CONSENT_REQUIRED_REGIONS, ...policy().extraRegions]
  const asksFirst = where ? regions.includes(where.country) || regions.includes(`${where.country}-${where.region ?? ""}`) : true
  const summary = [
    where ? `Consent region: ${asksFirst ? "yes, analytics and ads wait for a choice" : "no, on by default"}.` : "Location unknown: treated as a consent region.",
    snapshot.gpc ? "GPC: advertising off by default." : "",
    snapshot.gpcConflict ? "GPC conflicts with your earlier advertising choice: advertising is off until you answer." : "",
    `Banner: ${snapshot.bannerOpen ? "showing" : "hidden"}.`,
    `Tags: ${snapshot.choice && allowsTags(snapshot.choice) ? "GTM may load" : "no Google script loads"}.`,
    ...events,
  ]
  $("summary").textContent = summary.filter(Boolean).join(" ")

  const state = googleState()
  $("signals").replaceChildren(
    ...Object.entries(state).map(([signal, value]) => {
      const row = document.createElement("tr")
      const name = document.createElement("td")
      name.innerHTML = `<code>${signal}</code>`
      const cell = document.createElement("td")
      cell.textContent = value
      cell.className = value === "granted" ? "granted" : "denied"
      row.append(name, cell)
      return row
    }),
  )

  $("calls").textContent = dataLayer()
    .map((entry) => {
      const [first, ...rest] = Array.from(entry as ArrayLike<unknown>)
      return `gtag(${[JSON.stringify(first), ...rest.map((arg) => JSON.stringify(arg, null, 2))].join(", ")})`
    })
    .join("\n")
  $("cookie").textContent = jar.get(COOKIES.consent) ? `${COOKIES.consent}=${decodeURIComponent(jar.get(COOKIES.consent) ?? "")}` : "(none yet)"

  const geoCode = where ? JSON.stringify(where).replace(/"(\w+)":/g, "$1: ") : "null"
  const extra = policy().extraRegions.length ? `\n  extraRegions: ["IN"],` : ""
  $("code").textContent = [
    `import { cookieNames, createConsentController } from "@anvionixlabs/geo-consent"`,
    `import { mountConsentBanner } from "@anvionixlabs/geo-consent/dom"`,
    `import { consentDir, getConsentMessages } from "@anvionixlabs/geo-consent/messages"`,
    `import "@anvionixlabs/geo-consent/styles.css"`,
    ``,
    `const consent = createConsentController({`,
    `  domain: "example.com",`,
    `  cookies: cookieNames("demo"),`,
    `  gtmId: "GTM-XXXX",${extra}`,
    `})`,
    `mountConsentBanner(consent, {`,
    `  messages: getConsentMessages("${field("lang").value}"),`,
    `  dir: consentDir("${field("lang").value}"),`,
    `  policyHref: "/cookies",`,
    `  position: "${field("position").value}",`,
    `  layout: "${field("layout").value}",`,
    `})`,
    `consent.setGeo(${geoCode})`,
  ].join("\n")
}

function forget() {
  jar.clear()
  start("Choice forgotten: a first visit again.")
}

for (const id of ["place", "india"]) field(id).addEventListener("change", forget)
// GPC keeps the stored choice, as a browser setting would: grant advertising, then turn GPC on to see the conflict.
field("gpc").addEventListener("change", () => start(checked("gpc") ? "Page reloaded with GPC on." : "Page reloaded with GPC off."))
for (const id of ["lang", "position", "layout"]) {
  field(id).addEventListener("change", () => {
    remount()
    render()
  })
}
for (const id of ["mode", "preset", "accent", "useAccent"]) field(id).addEventListener("input", applyLook)
$("prefs").addEventListener("click", () => controller?.open())
$("reset").addEventListener("click", forget)
$("controls").addEventListener("submit", (event) => event.preventDefault())

applyLook()
start()
