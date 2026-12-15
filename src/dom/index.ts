/**
 * `@anvionixlabs/geo-consent/dom`: the banner without React, for WordPress, Shopify and static
 * sites. Same markup and `geo-consent-*` classes as the React banner's default slots, so
 * `styles.css` styles both. It draws itself from the controller's snapshot and redraws on change.
 */
import type { ConsentChoice } from "../choice.js"
import type { ConsentController } from "../controller.js"
import { categoryMessages, type ConsentMessages } from "../messages/index.js"

export type ConsentPosition = "bottom" | "bottom-left" | "bottom-right" | "top" | "center"
export type ConsentLayout = "bar" | "box"
export type DomPart = "root" | "backdrop" | "logo" | "header" | "title" | "description" | "link" | "body" | "choices" | "toggle" | "actions" | "button"

export type MountOptions = {
  messages: ConsentMessages
  policyHref: string
  /** Default `bottom-right`; `center` is a modal with a backdrop. */
  position?: ConsentPosition
  /** Default `box`. */
  layout?: ConsentLayout
  /** `rtl` for Arabic; omitted, the page's direction applies. */
  dir?: "ltr" | "rtl"
  /** Default true. */
  showSettingsButton?: boolean
  /** A logo image URL, shown before the title. */
  logoUrl?: string
  logoAlt?: string
  /** Added to each part after the package's class. */
  classNames?: Partial<Record<DomPart, string>>
  /** Where the banner goes (default `document.body`). */
  container?: HTMLElement
}

let counter = 0

/** Draws the banner while `controller` says it should show; returns a function that removes it. */
export function mountConsentBanner(controller: ConsentController, options: MountOptions): () => void {
  const doc = document
  const container = options.container ?? doc.body
  const host = doc.createElement("div")
  host.className = "geo-consent-host"
  container.appendChild(host)
  const uid = `geo-consent-${++counter}`
  let key = ""
  let choosing = false
  let draft: ConsentChoice = { analytics: false, ads: false }

  const cls = (part: DomPart, extra?: string) => [`geo-consent-${part}`, options.classNames?.[part], extra].filter(Boolean).join(" ")

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...children: (Node | string | null)[]) {
    const node = doc.createElement(tag)
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value)
    for (const child of children) if (child !== null) node.append(child)
    return node
  }

  function button(kind: "accept" | "reject" | "choose" | "save" | "keep" | "turn-off", label: string, onClick: () => void) {
    const node = el("button", { type: "button", "data-kind": kind, class: cls("button", `geo-consent-button--${kind}`) }, label)
    node.addEventListener("click", onClick)
    return node
  }

  function draw() {
    const snapshot = controller.getSnapshot()
    if (!snapshot?.bannerOpen) {
      host.replaceChildren()
      key = ""
      return
    }
    const nextKey = `${snapshot.reopened}|${JSON.stringify(snapshot.stored)}`
    if (nextKey !== key) {
      key = nextKey
      const initial = snapshot.stored ?? (snapshot.reopened ? snapshot.choice : null)
      choosing = Boolean(initial)
      draft = { analytics: initial?.analytics ?? false, ads: initial?.ads ?? false }
      for (const { id } of controller.categories) draft[id] = initial?.[id] ?? false
    }
    render(snapshot.gpcConflict && !snapshot.reopened)
  }

  /** Global Privacy Control conflicts with an earlier grant: one line, Turn off and Keep on side by side. */
  function renderConflict(root: HTMLElement) {
    const m = options.messages
    root.append(el("div", { class: cls("header") }, el("h2", { id: `${uid}-title`, class: cls("title") }, m.title), el("p", { class: cls("description") }, m.gpcConflict)))
    const actions = el("div", { class: cls("actions") })
    actions.append(
      button("turn-off", m.gpcTurnOff, () => controller.resolveGpcConflict(false)),
      button("keep", m.gpcKeep, () => controller.resolveGpcConflict(true)),
    )
    root.append(el("div", { class: cls("body") }, actions))
  }

  function render(conflict = false) {
    const m = options.messages
    const position = options.position ?? "bottom-right"
    const modal = position === "center"
    const root = el("section", {
      role: modal ? "dialog" : "region",
      "aria-labelledby": `${uid}-title`,
      "data-position": position,
      "data-layout": options.layout ?? "box",
      class: cls("root"),
      ...(modal ? { "aria-modal": "true" } : {}),
      ...(options.dir ? { dir: options.dir } : {}),
    })
    if (conflict) {
      renderConflict(root)
      host.replaceChildren(...(modal ? [el("div", { class: cls("backdrop"), "aria-hidden": "true" })] : []), root)
      return
    }
    const logo = options.logoUrl ? el("div", { class: cls("logo") }, el("img", { src: options.logoUrl, alt: options.logoAlt ?? "" })) : null
    const description = el("p", { class: cls("description") }, `${m.body} `, el("a", { href: options.policyHref, target: "_blank", rel: "noreferrer", class: cls("link") }, m.policy))
    root.append(el("div", { class: cls("header") }, logo, el("h2", { id: `${uid}-title`, class: cls("title") }, m.title), description))

    const body = el("div", { class: cls("body") })
    if (choosing) {
      const choices = el("div", { class: cls("choices") })
      for (const { id } of controller.categories) {
        const text = categoryMessages(m, id)
        const input = el("input", { id: `${uid}-${id}`, type: "checkbox", role: "switch", class: "geo-consent-switch", "aria-label": text.ariaLabel })
        input.checked = draft[id] ?? false
        input.setAttribute("aria-checked", String(input.checked))
        input.addEventListener("change", () => {
          draft = { ...draft, [id]: input.checked }
          input.setAttribute("aria-checked", String(input.checked))
        })
        const description = text.description ? el("p", { class: "geo-consent-toggle__description" }, text.description) : null
        choices.append(el("div", { class: cls("toggle"), "data-category": id }, el("label", { for: `${uid}-${id}`, class: "geo-consent-toggle__label" }, text.label), input, description))
      }
      body.append(choices)
    }
    const actions = el("div", { class: cls("actions") })
    if (choosing) actions.append(button("save", m.save, () => controller.save(draft)))
    else if (options.showSettingsButton ?? true)
      actions.append(
        button("choose", m.choose, () => {
          choosing = true
          render()
        }),
      )
    // Rejecting is exactly as easy and as prominent as accepting: same button, side by side.
    actions.append(button("reject", m.reject, controller.rejectAll), button("accept", m.accept, controller.acceptAll))
    body.append(actions)
    root.append(body)

    host.replaceChildren(...(modal ? [el("div", { class: cls("backdrop"), "aria-hidden": "true" })] : []), root)
  }

  const unsubscribe = controller.subscribe(draw)
  draw()
  return () => {
    unsubscribe()
    host.remove()
  }
}
