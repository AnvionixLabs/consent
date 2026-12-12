// src/version.ts is generated from package.json (scripts/write-version.mjs); it must never drift.
import { readFileSync } from "node:fs"

import { expect, test } from "vitest"

import { version } from "../src/version.js"

test("the version matches package.json", () => {
  expect(version).toBe(JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version)
})
