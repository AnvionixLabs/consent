"use client"

import * as React from "react"

import type { ConsentCategory } from "../categories.js"
import type { ConsentChoice } from "../choice.js"
import type { ConsentController, ConsentSnapshot } from "../controller.js"
import type { Geo } from "../policy.js"

const ConsentContext = React.createContext<ConsentController | null>(null)

export type ConsentProviderProps = {
  /** The app's controller (`createConsentController`, one per app at module level). */
  controller: ConsentController
  /**
   * Where the visitor is (a Worker cookie, the API's reading of the request): `undefined` while it
   * is being found out (nothing happens yet), `null` when unknown (treated as needing consent).
   */
  geo: Geo | null | undefined
  /** Called with the choice when it is applied on load and whenever it is saved (e.g. ad attribution). */
  onConsent?: (choice: ConsentChoice) => void
  /** Called when a granted category is withdrawn, before the cookies are cleared and the page reloads. */
  onWithdraw?: (previous: ConsentChoice, next: ConsentChoice) => void
  children?: React.ReactNode
}

/**
 * Hands the controller to `useConsent()` and the banner, and tells it where the visitor is. Mount
 * it once per page, only when the app has a GTM container (no container, no banner).
 */
export function ConsentProvider({ controller, geo, onConsent, onWithdraw, children }: ConsentProviderProps) {
  // Latest callbacks without re-subscribing; registered before the geo effect below applies the choice.
  const consentRef = React.useRef(onConsent)
  const withdrawRef = React.useRef(onWithdraw)
  React.useEffect(() => {
    consentRef.current = onConsent
    withdrawRef.current = onWithdraw
  })
  React.useEffect(() => {
    const offConsent = controller.onConsent((choice) => consentRef.current?.(choice))
    const offWithdraw = controller.onWithdraw((previous, next) => withdrawRef.current?.(previous, next))
    return () => {
      offConsent()
      offWithdraw()
    }
  }, [controller])
  React.useEffect(() => controller.setGeo(geo), [controller, geo])
  return <ConsentContext.Provider value={controller}>{children}</ConsentContext.Provider>
}

/**
 * Headless: the state and actions to build your own UI (or use `ConsentBanner`'s `renderPrompt`).
 * `snapshot.bannerOpen` says when to ask; `save` stores a choice with one boolean per category;
 * `snapshot.gpcConflict` says to ask only "Keep advertising cookies on?" and answer with `resolveGpcConflict`.
 */
export type UseConsent = {
  /** Null on the server and before the browser is ready. */
  snapshot: ConsentSnapshot | null
  /** The categories to offer, in order. */
  categories: readonly ConsentCategory[]
  open(): void
  close(): void
  save(choice: ConsentChoice): void
  /** Forget the stored choice; the banner asks again. */
  clear(): void
  acceptAll(): void
  rejectAll(): void
  /** Answer the GPC conflict (`snapshot.gpcConflict`): `true` keeps advertising on, `false` turns it off. */
  resolveGpcConflict(keep: boolean): void
}

/** The consent state and actions, inside `<ConsentProvider>`. */
export function useConsent(): UseConsent {
  const controller = React.useContext(ConsentContext)
  if (!controller) throw new Error("useConsent() needs a <ConsentProvider>")
  const snapshot = React.useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getServerSnapshot)
  return {
    snapshot,
    categories: controller.categories,
    open: controller.open,
    close: controller.close,
    save: controller.save,
    clear: controller.clear,
    acceptAll: controller.acceptAll,
    rejectAll: controller.rejectAll,
    resolveGpcConflict: controller.resolveGpcConflict,
  }
}
