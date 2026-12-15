"use client"

import * as React from "react"

import type { ConsentCategory } from "../categories.js"
import type { ConsentChoice } from "../choice.js"
import type { ConsentSnapshot } from "../controller.js"
import { categoryMessages, type ConsentMessages } from "../messages/index.js"
import { useConsent } from "./provider.js"
import { defaultSlots, type ConsentBannerSlots, type ConsentLayout, type ConsentPart, type ConsentPosition } from "./slots.js"

/** What `renderPrompt` gets: everything to draw your own banner. */
export type ConsentPromptApi = {
  messages: ConsentMessages
  categories: readonly ConsentCategory[]
  snapshot: ConsentSnapshot
  /** The toggles' current values. */
  draft: ConsentChoice
  setCategory: (id: string, granted: boolean) => void
  /** "Settings" is open. */
  choosing: boolean
  setChoosing: (choosing: boolean) => void
  /** Save the toggles. */
  save: () => void
  acceptAll: () => void
  rejectAll: () => void
  /** Global Privacy Control conflicts with an earlier grant: ask only "Keep advertising cookies on?". */
  gpcConflict: boolean
  /** The conflict's answer: `true` keeps advertising on, `false` turns it off. */
  resolveGpcConflict: (keep: boolean) => void
}

export type ConsentBannerProps = {
  /** The copy (`getConsentMessages(locale, overrides)` from `@anvionixlabs/geo-consent/messages`). */
  messages: ConsentMessages
  /** Where the cookie policy lives. */
  policyHref: string
  /** The app's components; any left out render as plain HTML (styled by styles.css when imported). */
  slots?: Partial<ConsentBannerSlots>
  /** `inline` (default): "Settings" shows the toggles inside the banner. `dialog`: in the `Dialog` slot. */
  preferences?: "inline" | "dialog"
  /** `rtl` for Arabic (`consentDir(locale)`); omitted, the page's direction applies. */
  dir?: "ltr" | "rtl"
  /** Where it sits (default `bottom-right`); `center` is a modal with a backdrop. */
  position?: ConsentPosition
  /** `box` (default): a card. `bar`: full width along the edge. */
  layout?: ConsentLayout
  /** Added to the root. */
  className?: string
  /** Added to each part, after the package's `geo-consent-<part>` class. */
  classNames?: Partial<Record<ConsentPart, string>>
  /** Show "Settings" (default true); without it the toggles show only when "Cookie preferences" reopens the banner. */
  showSettingsButton?: boolean
  /** The app's logo, before the title (an `<img>` or an icon). */
  logo?: React.ReactNode
  /** Draw the whole banner yourself; the package still decides when it shows and what saving does. */
  renderPrompt?: (prompt: ConsentPromptApi) => React.ReactNode
}

/**
 * The cookie banner, unstyled unless styles.css is imported: it shows where consent comes first
 * (or the region is unknown) until the visitor chooses, and anywhere after "Cookie preferences"
 * (`controller.open()`). Reject all, Settings and Accept all side by side; Settings shows one
 * toggle per category and Save choices.
 */
export function ConsentBanner(props: ConsentBannerProps) {
  const { snapshot, categories, save, rejectAll, acceptAll, resolveGpcConflict } = useConsent()
  if (!snapshot?.bannerOpen) return null
  const initial = snapshot.stored ?? (snapshot.reopened ? snapshot.choice : null)
  return (
    <ConsentPrompt
      key={`${snapshot.reopened}|${JSON.stringify(snapshot.stored)}`}
      {...props}
      snapshot={snapshot}
      categories={categories}
      initial={initial}
      onSave={save}
      onReject={rejectAll}
      onAccept={acceptAll}
      onResolveGpcConflict={resolveGpcConflict}
    />
  )
}

type PromptProps = ConsentBannerProps & {
  snapshot: ConsentSnapshot
  categories: readonly ConsentCategory[]
  initial: ConsentChoice | null
  onSave: (choice: ConsentChoice) => void
  onReject: () => void
  onAccept: () => void
  onResolveGpcConflict: (keep: boolean) => void
}

function draftOf(categories: readonly ConsentCategory[], initial: ConsentChoice | null): ConsentChoice {
  const draft: ConsentChoice = { analytics: initial?.analytics ?? false, ads: initial?.ads ?? false }
  for (const { id } of categories) draft[id] = initial?.[id] ?? false
  return draft
}

function ConsentPrompt(props: PromptProps) {
  const { messages: m, policyHref, slots, preferences = "inline", dir, position = "bottom-right", layout = "box", className, classNames = {} } = props
  const { showSettingsButton = true, logo, renderPrompt, snapshot, categories, initial, onSave, onReject, onAccept, onResolveGpcConflict } = props
  const S = { ...defaultSlots, ...slots }
  const cls = (part: ConsentPart, extra?: string) => [`geo-consent-${part}`, classNames[part], extra].filter(Boolean).join(" ")
  const [choosing, setChoosing] = React.useState(Boolean(initial))
  const [draft, setDraft] = React.useState(() => draftOf(categories, initial))
  const headingId = React.useId()
  const dialogTitleId = React.useId()
  const toggleId = React.useId()
  const setCategory = (id: string, granted: boolean) => setDraft((current) => ({ ...current, [id]: granted }))
  const saveDraft = () => onSave(draft)
  const conflict = snapshot.gpcConflict && !snapshot.reopened

  if (renderPrompt) {
    return renderPrompt({
      messages: m,
      categories,
      snapshot,
      draft,
      setCategory,
      choosing,
      setChoosing,
      save: saveDraft,
      acceptAll: onAccept,
      rejectAll: onReject,
      gpcConflict: conflict,
      resolveGpcConflict: onResolveGpcConflict,
    })
  }

  const choices = (
    <S.Choices className={cls("choices")}>
      {categories.map(({ id }) => {
        const text = categoryMessages(m, id)
        return (
          <S.Toggle
            key={id}
            id={`${toggleId}-${id}`}
            category={id}
            label={text.label}
            ariaLabel={text.ariaLabel}
            description={text.description}
            checked={draft[id] ?? false}
            onCheckedChange={(granted) => setCategory(id, granted)}
            className={cls("toggle")}
          />
        )
      })}
    </S.Choices>
  )
  const saveButton = (
    <S.Button kind="save" onClick={saveDraft} className={cls("button")}>
      {m.save}
    </S.Button>
  )
  const inline = preferences === "inline"
  const modal = position === "center"

  return (
    <>
      {modal && <S.Backdrop className={cls("backdrop")} />}
      <S.Root
        role={modal ? "dialog" : "region"}
        aria-labelledby={headingId}
        aria-modal={modal ? true : undefined}
        dir={dir}
        data-position={position}
        data-layout={layout}
        className={cls("root", className)}
      >
        <S.Header className={cls("header")}>
          {logo ? <S.Logo className={cls("logo")}>{logo}</S.Logo> : null}
          <S.Title id={headingId} className={cls("title")}>
            {m.title}
          </S.Title>
          <S.Description className={cls("description")}>
            {conflict ? (
              m.gpcConflict
            ) : (
              <>
                {m.body}{" "}
                <S.Link href={policyHref} className={cls("link")}>
                  {m.policy}
                </S.Link>
              </>
            )}
          </S.Description>
        </S.Header>
        {conflict ? (
          <S.Body className={cls("body")}>
            {/* Turning advertising off is exactly as easy and as prominent as keeping it. */}
            <S.Actions className={cls("actions")}>
              <S.Button kind="turn-off" onClick={() => onResolveGpcConflict(false)} className={cls("button")}>
                {m.gpcTurnOff}
              </S.Button>
              <S.Button kind="keep" onClick={() => onResolveGpcConflict(true)} className={cls("button")}>
                {m.gpcKeep}
              </S.Button>
            </S.Actions>
          </S.Body>
        ) : (
          <S.Body className={cls("body")}>
            {inline && choosing && choices}
            <S.Actions className={cls("actions")}>
              {inline && choosing
                ? saveButton
                : showSettingsButton && (
                    <S.Button kind="choose" onClick={() => setChoosing(true)} className={cls("button")}>
                      {m.choose}
                    </S.Button>
                  )}
              {/* Rejecting is exactly as easy and as prominent as accepting: same button, side by side. */}
              <S.Button kind="reject" onClick={onReject} className={cls("button")}>
                {m.reject}
              </S.Button>
              <S.Button kind="accept" onClick={onAccept} className={cls("button")}>
                {m.accept}
              </S.Button>
            </S.Actions>
          </S.Body>
        )}
        {!inline && !conflict && (
          <S.Dialog open={choosing} onOpenChange={setChoosing} titleId={dialogTitleId} title={m.preferencesTitle} className={cls("dialog")}>
            {choices}
            <S.Actions className={cls("actions")}>{saveButton}</S.Actions>
          </S.Dialog>
        )}
      </S.Root>
    </>
  )
}
