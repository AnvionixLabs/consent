import type * as React from "react"

/**
 * The banner's parts. Each app passes its own design system's components (Card, Button, Switch,
 * Dialog …); any part left out renders as plain, unstyled HTML.
 */
export type ConsentBannerSlots = {
  /** The banner itself, a landmark: pass `role`, `aria-labelledby` and `dir` through. */
  Root: React.ComponentType<{ role: "region"; "aria-labelledby": string; dir?: "ltr" | "rtl"; children: React.ReactNode }>
  /** Groups the title and the description (a card header). */
  Header: React.ComponentType<{ children: React.ReactNode }>
  /** The heading; render an element with this `id` (the landmark's label). */
  Title: React.ComponentType<{ id: string; children: React.ReactNode }>
  Description: React.ComponentType<{ children: React.ReactNode }>
  /** The cookie policy link (opens in a new tab). */
  Link: React.ComponentType<{ href: string; children: React.ReactNode }>
  /** Groups the choices and the buttons (a card body). */
  Body: React.ComponentType<{ children: React.ReactNode }>
  /** Wraps the two toggles. */
  Choices: React.ComponentType<{ children: React.ReactNode }>
  /** One category: a label for `id` and a switch with that `id`. */
  Toggle: React.ComponentType<{
    id: string
    label: string
    ariaLabel: string
    checked: boolean
    onCheckedChange: (checked: boolean) => void
  }>
  /** The row of buttons. */
  Actions: React.ComponentType<{ children: React.ReactNode }>
  /**
   * A button. `reject` and `accept` must look the same (rejecting is exactly as easy and as
   * prominent as accepting); `choose` and `save` are the secondary ones.
   */
  Button: React.ComponentType<{ kind: "accept" | "reject" | "choose" | "save"; onClick: () => void; children: React.ReactNode }>
  /** The preferences dialog (`preferences="dialog"`): modal, labelled by `titleId`, closed with Escape. */
  Dialog: React.ComponentType<{
    open: boolean
    onOpenChange: (open: boolean) => void
    titleId: string
    title: React.ReactNode
    children: React.ReactNode
  }>
}

export const defaultSlots: ConsentBannerSlots = {
  Root: ({ children, ...props }) => (
    <section {...props} data-consent-banner="">
      {children}
    </section>
  ),
  Header: ({ children }) => <div data-consent-header="">{children}</div>,
  Title: ({ id, children }) => <h2 id={id}>{children}</h2>,
  Description: ({ children }) => <p>{children}</p>,
  Link: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  Body: ({ children }) => <div data-consent-body="">{children}</div>,
  Choices: ({ children }) => <div data-consent-choices="">{children}</div>,
  Toggle: ({ id, label, ariaLabel, checked, onCheckedChange }) => (
    <div data-consent-toggle="">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-label={ariaLabel}
        aria-checked={checked}
        checked={checked}
        onChange={(event) => onCheckedChange(event.currentTarget.checked)}
      />
    </div>
  ),
  Actions: ({ children }) => <div data-consent-actions="">{children}</div>,
  Button: ({ kind, onClick, children }) => (
    <button type="button" data-kind={kind} onClick={onClick}>
      {children}
    </button>
  ),
  Dialog: ({ open, onOpenChange, titleId, title, children }) =>
    open ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-consent-dialog=""
        onKeyDown={(event) => {
          if (event.key === "Escape") onOpenChange(false)
        }}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    ) : null,
}
