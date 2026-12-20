// The type census (docs/PLAN-design-system.md; docs/design-round/named-styles-inventory.md): every JSX element in a folder whose
// className sets text, read as one signature (its tag, size, weight, case and width, line height, tracking, italic, muted), counted,
// so a role's settings come from what the screens use rather than from memory. Static strings only (each attribute's literal text,
// every branch of a ternary together), so a signature is "what this element can carry", not a rendered fact.
//
//   node scripts/design-system/type-census.js [--dir=src/new] [--top=60] [--role=type-head] [--size=17] [--where]
//     --role / --size: only elements carrying that class or size; --where: list each one's file:line
//
// Reads only. Reusable after the rename: named steps (text-detail ...) and the type-* roles are read as sizes too.
/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS tool, like the rest of scripts/ */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DIR = path.resolve(ROOT, arg("dir", "src/new"));
const css = fs.readFileSync(path.join(ROOT, "src", "app", "globals.css"), "utf8");
const steps = Object.fromEntries([...css.matchAll(/--text-([a-z][a-z0-9-]*):\s*([0-9.]+)px\s*;/g)].filter((m) => !m[1].includes("--")).map((m) => [m[1], m[2]]));
// The roles: every @utility type-* with the declarations it carries.
const roles = Object.fromEntries([...css.matchAll(/@utility (type-[a-z-]+)\s*\{([^}]*)\}/g)].map((m) => [m[1], m[2]]));

function files(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p));
    else if (/\.tsx$/.test(e.name)) out.push(p);
  }
  return out;
}
const lits = (node, sf, acc = []) => {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) acc.push(node.text);
  else if (ts.isTemplateExpression(node)) {
    acc.push(node.head.text);
    for (const s of node.templateSpans) {
      lits(s.expression, sf, acc);
      acc.push(s.literal.text);
    }
  } else ts.forEachChild(node, (c) => lits(c, sf, acc));
  return acc;
};
/** One element's type signature from its class text. */
function signature(tag, text) {
  const cls = text.split(/\s+/).filter(Boolean).map((c) => c.replace(/^!|!$/g, "")).filter((c) => !c.includes(":"));
  const role = cls.filter((c) => roles[c] && /font-size|font-stretch|text-transform/.test(roles[c]));
  const sizes = cls.map((c) => (/^text-\[(\d+(?:\.\d+)?)px\]$/.exec(c) || [])[1] || steps[c.slice(5)]).filter(Boolean);
  if (!sizes.length && !role.length) return null;
  const has = (re) => cls.find((c) => re.test(c));
  return {
    tag,
    role: role.join("+"),
    size: [...new Set(sizes)].join("|"),
    weight: (has(/^font-(thin|light|normal|medium|semibold|bold|extrabold|black)$/) || "").replace("font-", ""),
    caps: has(/^uppercase$/) ? "caps" : "",
    italic: has(/^italic$/) ? "italic" : "",
    leading: (has(/^leading-/) || "").replace("leading-", "lh "),
    tracking: (has(/^tracking-/) || "").replace("tracking-", "tr "),
    muted: has(/^text-(muted-foreground|foreground\/\d+|plate-muted)$/) ? "muted" : "",
  };
}

const rows = new Map();
const onlyRole = arg("role");
const onlySize = arg("size");
for (const file of files(DIR)) {
  const text = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  (function walk(n) {
    if (ts.isJsxAttribute(n) && n.name.getText(sf) === "className" && n.initializer) {
      const el = n.parent.parent;
      const tag = el.tagName.getText(sf);
      const s = signature(tag, lits(n.initializer, sf).join(" "));
      if (s && (!onlyRole || s.role.split("+").includes(onlyRole)) && (!onlySize || s.size.split("|").includes(onlySize))) {
        const key = [s.role, s.size && `${s.size}px`, s.weight, s.caps, s.italic, s.leading, s.tracking, s.muted, `<${s.tag}>`].filter(Boolean).join(" ");
        const r = rows.get(key) || { n: 0, where: [] };
        r.n += 1;
        r.where.push(`${path.relative(ROOT, file)}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`);
        rows.set(key, r);
      }
    }
    ts.forEachChild(n, walk);
  })(sf);
}
const sorted = [...rows].sort((a, b) => b[1].n - a[1].n);
const total = sorted.reduce((a, [, r]) => a + r.n, 0);
console.log(`${total} elements set type in ${path.relative(ROOT, DIR)} (${sorted.length} signatures)`);
for (const [k, r] of sorted.slice(0, Number(arg("top", 60)))) {
  console.log(`${String(r.n).padStart(5)}  ${k}`);
  if (args.includes("--where")) console.log(`         ${r.where.slice(0, 12).join("  ")}${r.where.length > 12 ? " …" : ""}`);
}
