"use client"

import * as React from "react"

import type { ConsentChoice } from "../choice.js"
import type { ConsentMessages } from "../messages/index.js"
import { useConsent } from "./provider.js"
import { defaultSlots, type ConsentBannerSlots } from "./slots.js"

export type ConsentBannerProps = {
  /** The copy (`getConsentMessages(locale, overrides)` from `@anvionixlabs/consent/messages`). */
  messages: ConsentMessages
  /** Where the cookie policy lives. */
  policyHref: string
  /** The app's components; any left out render as plain HTML. */
  slots?: Partial<ConsentBannerSlots>
  /** `inline` (default): "Settings" shows the toggles inside the banner. `dialog`: in the `Dialog` slot. */
  preferences?: "inline" | "dialog"
  /** `rtl` for Arabic (`consentDir(locale)`); omitted, the page's direction applies. */
  dir?: "ltr" | "rtl"
}

/**
 * The cookie banner, unstyled: it shows where consent comes first (or the region is unknown) until
 * the visitor chooses, and anywhere after "Cookie preferences" (`controller.open()`). Reject all,
 * Settings and Accept all side by side; Settings shows the two toggles and Save choices.
 */
export function ConsentBanner(props: ConsentBannerProps) {
  const { snapshot, save, rejectAll, acceptAll } = useConsent()
  if (!snapshot?.bannerOpen) return null
  const initial = snapshot.stored ?? (snapshot.reopened ? snapshot.choice : null)
  return (
    <ConsentPrompt
      key={`${snapshot.reopened}|${JSON.stringify(snapshot.stored)}`}
      {...props}
      initial={initial}
      gpc={snapshot.gpc}
      onSave={save}
      onReject={rejectAll}
      onAccept={acceptAll}
    />
  )
}

type PromptProps = ConsentBannerProps & {
  initial: ConsentChoice | null
  gpc: boolean
  onSave: (choice: ConsentChoice) => void
  onReject: () => void
  onAccept: () => void
}

function ConsentPrompt({ messages: m, policyHref, slots, preferences = "inline", dir, initial, onSave, onReject, onAccept }: PromptProps) {
  const S = { ...defaultSlots, ...slots }
  const [choosing, setChoosing] = React.useState(Boolean(initial))
  const [analytics, setAnalytics] = React.useState(initial?.analytics ?? false)
  const [ads, setAds] = React.useState(initial?.ads ?? false)
  const headingId = React.useId()
  const dialogTitleId = React.useId()
  const analyticsId = React.useId()
  const adsId = React.useId()

  const choices = (
    <S.Choices>
      <S.Toggle id={analyticsId} label={m.analytics} ariaLabel={m.analyticsLabel} checked={analytics} onCheckedChange={setAnalytics} />
      <S.Toggle id={adsId} label={m.ads} ariaLabel={m.adsLabel} checked={ads} onCheckedChange={setAds} />
    </S.Choices>
  )
  const saveButton = (
    <S.Button kind="save" onClick={() => onSave({ analytics, ads })}>
      {m.save}
    </S.Button>
  )
  const inline = preferences === "inline"

  return (
    <S.Root role="region" aria-labelledby={headingId} dir={dir}>
      <S.Header>
        <S.Title id={headingId}>{m.title}</S.Title>
        <S.Description>
          {m.body} <S.Link href={policyHref}>{m.policy}</S.Link>
        </S.Description>
      </S.Header>
      <S.Body>
        {inline && choosing && choices}
        <S.Actions>
          {inline && choosing ? (
            saveButton
          ) : (
            <S.Button kind="choose" onClick={() => setChoosing(true)}>
              {m.choose}
            </S.Button>
          )}
          {/* Rejecting is exactly as easy and as prominent as accepting: same button, side by side. */}
          <S.Button kind="reject" onClick={onReject}>
            {m.reject}
          </S.Button>
          <S.Button kind="accept" onClick={onAccept}>
            {m.accept}
          </S.Button>
        </S.Actions>
      </S.Body>
      {!inline && (
        <S.Dialog open={choosing} onOpenChange={setChoosing} titleId={dialogTitleId} title={m.title}>
          {choices}
          <S.Actions>{saveButton}</S.Actions>
        </S.Dialog>
      )}
    </S.Root>
  )
}
