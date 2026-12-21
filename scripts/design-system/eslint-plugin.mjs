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

// The busy ratchet (docs/design-round/busy-buttons-shape.md; the user, 2026-12-20: every action button shows it was pressed and blocks
// more taps until it settles). A write started from a tap without the shared control is flagged: an onClick whose own body awaits,
// fetches, chains .then or fires `void someWrite(…)`, and a busy flag made by hand (`const [saving, setSaving] = useState`). The way:
// `<Btn action={…}>` for a waited write, or useAction()/BusyBits for a raw <button> (src/new/ui/busy.tsx). A one-tap pick that's
// optimistic with Undo is allowed with its reason:
//   // eslint-disable-next-line design-system/waited-write -- a one-tap pick: shown at once, Undo in the toast
// Today's count per file is in the same baseline as the sizes (style-baseline.json); a file's count may only go down.
const BUSY_NAME = /^(busy|saving|pending|sending|working|posting|submitting|joining|placing|claiming|starting|revealing|locking|creating|deleting|removing|making)$/i;
// The control's own runner, and navigation (not a write).
const CONTROLLED = /^(run|push|replace|prefetch|back|forward|refresh|go)$/;
const calleeName = (c) => (c.type === "Identifier" ? c.name : c.type === "MemberExpression" && !c.computed ? c.property.name : "");
const writes = (node, seen = new Set()) => {
  if (!node || typeof node !== "object" || seen.has(node)) return false;
  seen.add(node);
  if (node.type === "AwaitExpression") return true;
  if (node.type === "UnaryExpression" && node.operator === "void" && node.argument?.type === "CallExpression" && !CONTROLLED.test(calleeName(node.argument.callee))) return true;
  if (node.type === "CallExpression") {
    const c = node.callee;
    if (c.type === "Identifier" && c.name === "fetch") return true;
    if (c.type === "MemberExpression" && !c.computed && c.property.name === "then") return true;
  }
  // A function defined inside the handler isn't the tap's own write.
  for (const k of Object.keys(node)) {
    if (k === "parent" || k === "loc" || k === "range") continue;
    const v = node[k];
    if (Array.isArray(v) ? v.some((x) => writes(x, seen)) : v && typeof v.type === "string" && writes(v, seen)) return true;
  }
  return false;
};
const waitedWrite = {
  meta: {
    type: "suggestion",
    docs: { description: "A write from a tap goes through the busy control (Btn action, useAction)" },
    schema: [],
    messages: {
      tap: "This tap writes without the busy control: use <Btn action={…}> (or useAction/BusyBits on a raw button) so it shows it was pressed and holds the page until it settles.",
      flag: "A busy flag made by hand ({{name}}): Btn action / useAction carries it (pressed at once, the band, the page held, failure said).",
    },
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name?.name !== "onClick" || node.value?.type !== "JSXExpressionContainer") return;
        const fn = node.value.expression;
        if (fn.type !== "ArrowFunctionExpression" && fn.type !== "FunctionExpression") return;
        if (writes(fn.body)) context.report({ node, messageId: "tap" });
      },
      VariableDeclarator(node) {
        const first = node.id?.type === "ArrayPattern" ? node.id.elements[0] : null;
        const init = node.init;
        const isState = init?.type === "CallExpression" && ((init.callee.type === "Identifier" && init.callee.name === "useState") || (init.callee.type === "MemberExpression" && init.callee.property.name === "useState"));
        if (first?.type === "Identifier" && isState && BUSY_NAME.test(first.name)) context.report({ node, messageId: "flag", data: { name: first.name } });
      },
    };
  },
};

const designSystem = { meta: { name: "design-system" }, rules: { "no-hand-typed-size": noHandTypedSize, "waited-write": waitedWrite } };
export default designSystem;
