import type * as React from "react"

/** The banner's parts, for `classNames` and the `geo-consent-*` classes styles.css targets. */
export type ConsentPart =
  | "root"
  | "backdrop"
  | "logo"
  | "header"
  | "title"
  | "description"
  | "link"
  | "body"
  | "choices"
  | "toggle"
  | "actions"
  | "button"
  | "dialog"

export type ConsentPosition = "bottom" | "bottom-left" | "bottom-right" | "top" | "center"
export type ConsentLayout = "bar" | "box"

type Children = { children: React.ReactNode; className?: string }

/**
 * The banner's parts. Each app passes its own design system's components (Card, Button, Switch,
 * Dialog …); any part left out renders as plain HTML with the `geo-consent-*` classes that
 * `@anvionixlabs/geo-consent/styles.css` styles. Every part gets `className` (the package's class
 * plus `classNames[part]`); a slot may use or ignore it.
 */
export type ConsentBannerSlots = {
  /** The banner itself: a landmark (`region`), or a modal `dialog` when `position="center"`. Pass the props through. */
  Root: React.ComponentType<
    Children & {
      role: "region" | "dialog"
      "aria-labelledby": string
      "aria-modal"?: true
      dir?: "ltr" | "rtl"
      "data-position": ConsentPosition
      "data-layout": ConsentLayout
    }
  >
  /** Behind a centred (modal) banner. */
  Backdrop: React.ComponentType<{ className?: string }>
  /** The app's logo (`logo` prop), before the title. */
  Logo: React.ComponentType<Children>
  /** Groups the title and the description (a card header). */
  Header: React.ComponentType<Children>
  /** The heading; render an element with this `id` (the landmark's label). */
  Title: React.ComponentType<Children & { id: string }>
  Description: React.ComponentType<Children>
  /** The cookie policy link (opens in a new tab). */
  Link: React.ComponentType<Children & { href: string }>
  /** Groups the choices and the buttons (a card body). */
  Body: React.ComponentType<Children>
  /** Wraps the toggles. */
  Choices: React.ComponentType<Children>
  /** One category: a label for `id` and a switch with that `id`; `description` when the messages give one. */
  Toggle: React.ComponentType<{
    id: string
    category: string
    label: string
    ariaLabel: string
    description?: string
    checked: boolean
    onCheckedChange: (checked: boolean) => void
    className?: string
  }>
  /** The row of buttons. */
  Actions: React.ComponentType<Children>
  /**
   * A button. `reject` and `accept` must look the same (rejecting is exactly as easy and as
   * prominent as accepting), as must `keep` and `turn-off` (the GPC conflict's answers); `choose`
   * and `save` are the secondary ones.
   */
  Button: React.ComponentType<Children & { kind: "accept" | "reject" | "choose" | "save" | "keep" | "turn-off"; onClick: () => void }>
  /** The preferences dialog (`preferences="dialog"`): modal, labelled by `titleId`, closed with Escape. */
  Dialog: React.ComponentType<
    Children & {
      open: boolean
      onOpenChange: (open: boolean) => void
      titleId: string
      title: React.ReactNode
    }
  >
}

export const defaultSlots: ConsentBannerSlots = {
  Root: ({ children, ...props }) => <section {...props}>{children}</section>,
  Backdrop: ({ className }) => <div className={className} aria-hidden="true" />,
  Logo: ({ children, className }) => <div className={className}>{children}</div>,
  Header: ({ children, className }) => <div className={className}>{children}</div>,
  Title: ({ id, children, className }) => (
    <h2 id={id} className={className}>
      {children}
    </h2>
  ),
  Description: ({ children, className }) => <p className={className}>{children}</p>,
  Link: ({ href, children, className }) => (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  ),
  Body: ({ children, className }) => <div className={className}>{children}</div>,
  Choices: ({ children, className }) => <div className={className}>{children}</div>,
  Toggle: ({ id, category, label, ariaLabel, description, checked, onCheckedChange, className }) => (
    <div className={className} data-category={category}>
      <label htmlFor={id} className="geo-consent-toggle__label">
        {label}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className="geo-consent-switch"
        aria-label={ariaLabel}
        aria-checked={checked}
        checked={checked}
        onChange={(event) => onCheckedChange(event.currentTarget.checked)}
      />
      {description ? <p className="geo-consent-toggle__description">{description}</p> : null}
    </div>
  ),
  Actions: ({ children, className }) => <div className={className}>{children}</div>,
  Button: ({ kind, onClick, children, className }) => (
    <button type="button" data-kind={kind} className={`${className ?? ""} geo-consent-button--${kind}`.trim()} onClick={onClick}>
      {children}
    </button>
  ),
  Dialog: ({ open, onOpenChange, titleId, title, children, className }) =>
    open ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={className}
        onKeyDown={(event) => {
          if (event.key === "Escape") onOpenChange(false)
        }}
      >
        <h2 id={titleId} className="geo-consent-title">
          {title}
        </h2>
        {children}
      </div>
    ) : null,
}
