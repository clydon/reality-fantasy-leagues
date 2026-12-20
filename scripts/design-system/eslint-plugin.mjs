// The style ratchet's rule (docs/PLAN-design-system.md, step 3): a hand-typed text size (`text-[13px]`) in src/new is flagged with the
// named step or role to use instead. Every string and template in a file is read (class names live in both), comments aren't.
//
// The ratchet: today's count per file is the baseline (scripts/design-system/style-baseline.json, ESLint's own suppressions file,
// read by `npm run lint`). A file may only go down; a new file starts at zero; the lint fails when a file's count rises. When a change
// takes sizes out, the baseline must come down with it (ESLint fails on suppressions left over until then):
//   npm run lint:styles-prune          (lowers the baseline to what's left; commit the file with the change)
// A truly one-off size (a chart's geometry, a decorative glyph) stays with a reason:
//   // eslint-disable-next-line design-system/no-hand-typed-size -- the ring's numeral is drawn to the ring's 88px
// The named steps are read from src/app/globals.css's @theme (`--text-<name>: <N>px`), so a step added there is suggested here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(here, "..", "..", "src", "app", "globals.css"), "utf8");
const steps = [...css.matchAll(/--text-([a-z][a-z0-9-]*):\s*([0-9.]+)px\s*;/g)].filter((m) => !m[1].includes("--")).map((m) => ({ name: m[1], px: Number(m[2]) }));
const SIZE = /(?<![\w-])text-\[(\d+(?:\.\d+)?)px\]/g;

/** What to write instead of a hand-typed px value. */
function instead(px) {
  const same = steps.find((s) => s.px === px);
  if (same) return `use text-${same.name} (the ${px}px step)`;
  const near = steps.slice().sort((a, b) => Math.abs(a.px - px) - Math.abs(b.px - px))[0];
  return `no step is ${px}px yet (nearest: text-${near.name}, ${near.px}px); use a type role (type-sub, type-row, type-small, type-head: DESIGN.md, Typography) or a step, or keep it with a reason`;
}

const noHandTypedSize = {
  meta: {
    type: "suggestion",
    docs: { description: "Text sizes come from the named steps and type roles (globals.css), never typed by hand" },
    schema: [],
    messages: { size: "text-[{{px}}px] is typed by hand: {{instead}}." },
  },
  create(context) {
    const check = (node, text) => {
      for (const m of text.matchAll(SIZE)) context.report({ node, messageId: "size", data: { px: m[1], instead: instead(Number(m[1])) } });
    };
    return {
      Literal(node) {
        if (typeof node.value === "string") check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.raw);
      },
    };
  },
};

const designSystem = { meta: { name: "design-system" }, rules: { "no-hand-typed-size": noHandTypedSize } };
export default designSystem;
