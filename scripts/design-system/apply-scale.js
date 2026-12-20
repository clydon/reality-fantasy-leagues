// The type scale's decisions applied (BACKLOG 601; the user, 2026-12-20: "take your recommendations on all 12"; the specimen
// https://claude.ai/artifact/Kumqh9wTSP2VmAkBUNtk4y; docs/design-round/named-styles-inventory.md "The scale's decisions"). One-off: it
// moves the hand-typed places onto the scale once; the ESLint ratchet keeps new ones from coming back. Kept as the record of what moved
// and why, and re-runnable (a second run finds nothing). The rules, on a JSX element's className literals (strings, templates,
// ternaries and cn() arguments: every literal of the attribute read together, each changed in place):
//   kicker  condensed caps at 11px (`type-caption` + `text-badge`/`text-[11px]`) -> `type-kicker`, its size and tracking dropped
//   num     `type-num` at 14 to 18px -> `text-num-row` (15), 19 to 24px -> `text-num` (22), 25 to 28px -> `text-num-lead` (26); 12, 13
//           and 30px up are left (a number inside a small line follows the line; 30 up is a hero's score)
//   small   a muted line at 12.5 or 13.5px -> `text-detail` (13); a muted 14px line -> 13 unless it sits right under a title (the element
//           before it carries a title's role or weight), where 14 is the subtitle's size and it stays
//   row     a name at 15.5px, or 16px semibold/bold (<b>, <span>) -> `text-row` (15)
//   body    a <p> at 15px with `leading-snug` -> `type-body` (16, line height 1.45)
// Only lower-case (intrinsic) elements: a component's own size beside a caller's could change which wins (rename-tokens.js's hazard).
//
//   node scripts/design-system/apply-scale.js [--dir=src/new] [--write] [--rule=kicker,num,small,row,body] [--where]
/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS tool, like the rest of scripts/ */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DIR = path.resolve(ROOT, arg("dir", "src/new"));
const WRITE = args.includes("--write");
const RULES = arg("rule", "kicker,num,small,row,body").split(",");

const files = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : /\.tsx$/.test(e.name) ? [p] : [];
  });
/** Every class literal node under an attribute's initializer. */
const literals = (node, acc = []) => {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) acc.push(node);
  ts.forEachChild(node, (c) => literals(c, acc));
  return acc;
};
const SIZE = { badge: 11, detail: 13, "body-small": 14, row: 15, body: 16 };
/** A bare (no variant) size token's pixels, or null. */
const px = (t) => {
  const m = /^text-\[(\d+(?:\.\d+)?)px\]$/.exec(t);
  return m ? Number(m[1]) : t.startsWith("text-") && SIZE[t.slice(5)] ? SIZE[t.slice(5)] : null;
};
const tokens = (s) => s.split(/[\s"'`{}$]+/).filter(Boolean);
const MUTED = /^text-(muted-foreground|foreground\/\d+|plate-muted)$/;
const TITLE = /^(type-head|type-row|type-sheet-title|type-bar-title|type-title|type-section|font-semibold|font-bold|font-extrabold|font-black)$/;
const classOf = (el, sf) => {
  const attrs = (ts.isJsxElement(el) ? el.openingElement : el).attributes;
  const a = attrs.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText(sf) === "className" && p.initializer);
  return a ? literals(a.initializer).map((n) => n.getText(sf)).join(" ") : "";
};
/** The element before this one among its parent's children (JSX elements only). */
const before = (el) => {
  const host = ts.isJsxOpeningElement(el) ? el.parent : el;
  const kids = host.parent && ts.isJsxElement(host.parent) ? host.parent.children.filter((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c)) : [];
  const i = kids.indexOf(host);
  return i > 0 ? kids[i - 1] : null;
};

const counts = Object.fromEntries(RULES.map((r) => [r, 0]));
const where = [];
let filesChanged = 0;
for (const file of files(DIR)) {
  const text = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  (function walk(n) {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === "className" && n.initializer) {
      const el = n.parent.parent;
      const tag = el.tagName.getText(sf);
      if (/^[a-z][a-z0-9]*$/.test(tag)) {
        const nodes = literals(n.initializer);
        const all = nodes.flatMap((x) => tokens(x.getText(sf)));
        const sizes = [...new Set(all.map(px).filter((v) => v != null))];
        const has = (re) => all.some((t) => (typeof re === "string" ? t === re : re.test(t)));
        // One rule an element: the first that applies says what each size token becomes (null: dropped).
        let map = null;
        let extra = null;
        let rule = null;
        if (RULES.includes("kicker") && has("type-caption") && sizes.length === 1 && sizes[0] === 11) {
          rule = "kicker";
          map = () => null;
          extra = (t) => (t === "type-caption" ? "type-kicker" : /^tracking-/.test(t) ? null : t);
        } else if (RULES.includes("num") && has("type-num") && sizes.length) {
          const step = (v) => (v >= 14 && v <= 18 ? "text-num-row" : v >= 19 && v <= 24 ? "text-num" : v >= 25 && v <= 28 ? "text-num-lead" : undefined);
          if (sizes.some((v) => step(v))) {
            rule = "num";
            map = (v) => step(v);
          }
        } else if (RULES.includes("small") && has(MUTED) && sizes.length === 1 && [12.5, 13.5, 14].includes(sizes[0]) && !has(TITLE)) {
          const prev = sizes[0] === 14 ? before(el) : null;
          const underTitle = prev && tokens(classOf(prev, sf)).some((t) => TITLE.test(t));
          if (!underTitle) {
            rule = "small";
            map = () => "text-detail";
          }
        } else if (RULES.includes("row") && ["b", "span"].includes(tag) && sizes.length === 1 && (sizes[0] === 15.5 || (sizes[0] === 16 && has(/^font-(semibold|bold)$/)))) {
          rule = "row";
          map = () => "text-row";
        } else if (RULES.includes("body") && tag === "p" && sizes.length === 1 && sizes[0] === 15 && has("leading-snug") && !has(/^font-(semibold|bold|extrabold|black)$/)) {
          rule = "body";
          map = () => "type-body";
          extra = (t) => (t === "leading-snug" ? null : t);
        }
        if (rule) {
          for (const x of nodes) {
            const raw = x.getText(sf);
            const out = raw.replace(/(^|[\s"'`}])([^\s"'`{}$]+)(?=[\s"'`$]|$)/g, (m, lead, t) => {
              const v = px(t);
              let next = v != null ? map(v) : t;
              if (next === undefined) next = t;
              if (next != null && extra) next = extra(next);
              return next == null ? lead : lead + next;
            });
            const tidy = out.replace(/ {2,}/g, " ");
            if (tidy !== raw) edits.push({ start: x.getStart(sf), end: x.getEnd(), text: tidy });
          }
          counts[rule] += 1;
          where.push(`${rule} ${path.relative(ROOT, file)}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`);
        }
      }
    }
    ts.forEachChild(n, walk);
  })(sf);
  if (edits.length) {
    filesChanged += 1;
    if (WRITE) {
      let out = text;
      for (const e of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
      fs.writeFileSync(file, out);
    }
  }
}
console.log(`${WRITE ? "changed" : "would change"} ${filesChanged} files: ${JSON.stringify(counts)}`);
if (args.includes("--where")) console.log(where.join("\n"));
