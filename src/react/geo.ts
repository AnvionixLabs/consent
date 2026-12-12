"use client"

import * as React from "react"

import type { createGeoStore } from "../geo/index.js"
import type { Geo } from "../policy.js"

/** The visitor's location from a `createGeoStore(…)` store: `undefined` while finding out, `null` when unknown. */
export function useGeo(store: ReturnType<typeof createGeoStore>): Geo | null | undefined {
  return React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)
}
