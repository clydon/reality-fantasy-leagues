import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import designSystem from "./scripts/design-system/eslint-plugin.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Standalone Node CLI scripts (plain CommonJS, run directly via `node db/...`), not part of
    // the Next.js app bundle -- same category as the above, not this app's TS/ESM code.
    "db/**",
  ]),
  // The style ratchet (docs/PLAN-design-system.md, step 3): no new hand-typed text size in src/new. Today's count per file is the
  // baseline in scripts/design-system/style-baseline.json (`npm run lint` reads it); a file's count may only go down.
  {
    files: ["src/new/**/*.{ts,tsx}"],
    plugins: { "design-system": designSystem },
    // The busy ratchet (docs/design-round/busy-buttons-shape.md): a write from a tap goes through Btn action / useAction; today's
    // count per file is in the same baseline.
    rules: { "design-system/no-hand-typed-size": "error", "design-system/waited-write": "error" },
  },
]);

export default eslintConfig;
