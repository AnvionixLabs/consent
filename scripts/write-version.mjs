// Writes src/version.ts from package.json before every build, so the script build's `version`
// always matches the published one (test/version.test.ts fails if the committed file drifts).
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
writeFileSync(
  join(root, "src", "version.ts"),
  `// Generated from package.json by scripts/write-version.mjs (runs before every build); do not edit.\nexport const version = ${JSON.stringify(version)}\n`,
)
