// The lossless rename (docs/PLAN-design-system.md, step 1): a hand-typed text size identical to a named step becomes that step
// (`text-[13px]` -> `text-detail`). The steps are read from src/app/globals.css's @theme (`--text-<name>: <N>px;`), so a step added
// there is picked up here. Exact values only: a size with no step stays hand-typed.
//
// Why it also checks: Tailwind sorts single-property utilities alphabetically, so every hand-typed size comes before every named one,
// and the named ones come badge, body, body-small, detail, row (not by size). Where one element carries two sizes at once (two in one
// class expression, or a component's own size plus a caller's `className`), the rename could change which one wins. So before it
// writes, it reads every class expression in scope (TypeScript's parser: strings, templates, ternaries, `&&`, cn()/arrays, a const or
// an object of classes in the same file, a component's `className` pass-through and its callers) and lists each place where the
// winning size would change. Such a place is left as it is (not renamed) unless --force; fix it by hand, then rename.
// The order is Tailwind's own: the real globals.css is compiled with every size candidate and read back.
//
//   node scripts/design-system/rename-tokens.js [--dir=src/new/show] [--top] [--write] [--hazards] [--verbose] [--json=<file>]
//     (dry run by default: per-file counts of what would change, the hazards, and what stays hand-typed)
//   node scripts/design-system/rename-tokens.js --callers=Btn,ShowArt   every call site passing a size to those components
//   node scripts/design-system/rename-tokens.js --count [--dir=src/new]   hand-typed sizes and named steps in use, by value
//
// Reusable for any folder; touches only .ts/.tsx files under --dir (default src/new), never comments' meaning (a size named in a
// comment is renamed too, which reads the same). No formatter is run.
/* eslint-disable @typescript-eslint/no-require-imports -- a CommonJS tool, like the rest of scripts/ */
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..", "..");
const args = process.argv.slice(2);
const flag = (k) => args.includes(`--${k}`);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DIR = path.resolve(ROOT, arg("dir", "src/new"));
// The check always reads the whole scope (a caller in one folder passes its class to a component in another); --dir only says
// which files are written. --top: only the files directly in --dir, not its folders (src/new's own files after its folders).
const SCOPE = path.resolve(ROOT, arg("scope", "src/new"));
const CSS = path.join(ROOT, "src", "app", "globals.css");

/** The named text steps in globals.css's @theme: { "13": "detail", ... } by pixel value. */
function readSteps(css = fs.readFileSync(CSS, "utf8")) {
  const steps = {};
  for (const m of css.matchAll(/--text-([a-z][a-z0-9-]*):\s*([0-9.]+)px\s*;/g)) if (!m[1].includes("--")) steps[String(Number(m[2]))] = m[1];
  return steps;
}
const STEPS = readSteps();
const NAMES = Object.values(STEPS);
const stepPx = Object.fromEntries(Object.entries(STEPS).map(([px, n]) => [n, Number(px)]));

/** Every .ts/.tsx file under a folder. */
function files(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p));
    else if (/\.(tsx?)$/.test(e.name) && !e.name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

// A font-size token in a class string: an optional variant prefix, an optional `!`, then text-[Npx] or text-<step>.
const NAMED = NAMES.slice().sort((a, b) => b.length - a.length).map((n) => n.replace(/-/g, "\\-")).join("|");
const TOKEN = new RegExp(`(^|\\s)((?:\\S*:)?)(!?)text-(\\[(\\d+(?:\\.\\d+)?)px\\]|${NAMED})(!?)(?=$|[\\s/])`, "g");
/** The size tokens in one literal fragment: [{ key: prefix|important, base: "text-[13px]" | "text-detail", px }]. */
function tokensIn(text) {
  const out = [];
  for (const m of text.matchAll(TOKEN)) {
    const base = `text-${m[4]}`;
    const px = m[5] != null ? Number(m[5]) : stepPx[m[4]];
    out.push({ key: `${m[2]}|${m[3] || m[6] ? "!" : ""}`, base, px });
  }
  return out;
}
/** What a hand-typed base becomes after the rename (itself when no step has its value). */
const renamed = (base) => {
  const m = /^text-\[(\d+(?:\.\d+)?)px\]$/.exec(base);
  return m && STEPS[String(Number(m[1]))] ? `text-${STEPS[String(Number(m[1]))]}` : base;
};

// ---- Tailwind's order: compile the real globals.css with every size candidate and read the emitted order back.
let ORDER = null;
async function loadOrder(bases) {
  const { compile } = require("module").createRequire(path.join(ROOT, "package.json"))("@tailwindcss/node");
  const c = await compile(fs.readFileSync(CSS, "utf8"), { base: path.dirname(CSS), onDependency() {} });
  const all = [...new Set([...bases, ...bases.map(renamed), ...NAMES.map((n) => `text-${n}`)])];
  const out = c.build(all);
  const util = out.slice(out.indexOf("@layer utilities"));
  const sel = (b) => "." + b.replace(/[[\].]/g, (ch) => "\\" + ch) + " {";
  ORDER = Object.fromEntries(all.map((b) => [b, util.indexOf(sel(b))]));
  const missing = all.filter((b) => ORDER[b] < 0);
  if (missing.length) throw new Error(`Tailwind emitted no rule for ${missing.join(", ")}`);
}
/** The winning px among bases on one element (the one Tailwind emits last). */
const winner = (bases) => bases.reduce((w, b, i) => (w == null || ORDER[b] > ORDER[bases[w]] ? i : w), null) ?? null;

// ---- Class expressions: every way the class string of one element can come out, as alternatives (arrays of tokens).
const PASS = "@pass";
const CAP = 256;
function cross(a, b) {
  const out = [];
  for (const x of a) for (const y of b) {
    out.push(x.concat(y));
    if (out.length >= CAP) return out;
  }
  return out;
}
const union = (a, b) => a.concat(b).slice(0, CAP);
const isClassName = (name) => /^(className|class|[a-z][A-Za-z]*ClassName|cls)$/.test(name);

function analyzer(sf) {
  const consts = new Map();
  const funcs = new Map();
  (function index(n) {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      if (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer)) funcs.set(n.name.text, n.initializer);
      else if (!consts.has(n.name.text)) consts.set(n.name.text, n.initializer);
    }
    if (ts.isFunctionDeclaration(n) && n.name) funcs.set(n.name.text, n);
    ts.forEachChild(n, index);
  })(sf);
  const seen = new Set();
  function alts(node, depth = 0) {
    if (!node || depth > 8) return [[]];
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [tokensIn(node.text)];
    if (ts.isTemplateExpression(node)) {
      let acc = [tokensIn(node.head.text)];
      for (const s of node.templateSpans) acc = cross(cross(acc, alts(s.expression, depth + 1)), [tokensIn(s.literal.text)]);
      return acc;
    }
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) return alts(node.expression, depth + 1);
    if (ts.isConditionalExpression(node)) return union(alts(node.whenTrue, depth + 1), alts(node.whenFalse, depth + 1));
    if (ts.isBinaryExpression(node)) {
      const op = node.operatorToken.kind;
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) return union(alts(node.right, depth + 1), [[]]);
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken)
        return union(alts(node.left, depth + 1), alts(node.right, depth + 1));
      if (op === ts.SyntaxKind.PlusToken) return cross(alts(node.left, depth + 1), alts(node.right, depth + 1));
      return [[]];
    }
    if (ts.isArrayLiteralExpression(node)) return node.elements.reduce((acc, e) => cross(acc, alts(e, depth + 1)), [[]]);
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      // [a, b].join(" "), x.filter(Boolean).join(" ")
      if (ts.isPropertyAccessExpression(callee) && ["join", "filter", "trim", "concat"].includes(callee.name.text)) {
        let acc = alts(callee.expression, depth + 1);
        if (callee.name.text === "concat") for (const a of node.arguments) acc = cross(acc, alts(a, depth + 1));
        return acc;
      }
      // a local function returning classes: every return's alternatives
      if (ts.isIdentifier(callee) && funcs.has(callee.text) && !seen.has(callee.text)) {
        seen.add(callee.text);
        const fn = funcs.get(callee.text);
        let acc = [];
        if (fn.body && !ts.isBlock(fn.body)) acc = alts(fn.body, depth + 1);
        else if (fn.body)
          (function rets(n) {
            if (ts.isReturnStatement(n) && n.expression) acc = union(acc, alts(n.expression, depth + 1));
            if (!ts.isFunctionLike(n) || n === fn) ts.forEachChild(n, rets);
          })(fn.body);
        seen.delete(callee.text);
        if (acc.length) return acc;
      }
      // cn(...), clsx(...), any other call: every argument joined
      return node.arguments.reduce((acc, a) => cross(acc, alts(a, depth + 1)), [[]]);
    }
    if (ts.isObjectLiteralExpression(node)) {
      // clsx({ "text-[13px]": cond }): each key optional
      let acc = [[]];
      for (const p of node.properties)
        if (ts.isPropertyAssignment(p) && (ts.isStringLiteral(p.name) || ts.isNoSubstitutionTemplateLiteral(p.name)))
          acc = cross(acc, [tokensIn(p.name.text), []]);
      return acc;
    }
    if (ts.isIdentifier(node)) {
      if (isClassName(node.text) && !consts.has(node.text)) return [[{ key: PASS, base: node.text }]];
      if (consts.has(node.text) && !seen.has(node.text)) {
        seen.add(node.text);
        const r = alts(consts.get(node.text), depth + 1);
        seen.delete(node.text);
        return r;
      }
      return [[]];
    }
    if (ts.isPropertyAccessExpression(node)) {
      if (isClassName(node.name.text) && /props|p$/i.test(node.expression.getText(sf))) return [[{ key: PASS, base: node.name.text }]];
      const obj = ts.isIdentifier(node.expression) ? consts.get(node.expression.text) : null;
      if (obj && ts.isObjectLiteralExpression(obj)) {
        const prop = obj.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf).replace(/["']/g, "") === node.name.text);
        if (prop) return alts(prop.initializer, depth + 1);
      }
      return [[]];
    }
    if (ts.isElementAccessExpression(node)) {
      const obj = ts.isIdentifier(node.expression) ? consts.get(node.expression.text) : null;
      const lit = obj && (ts.isAsExpression(obj) || ts.isSatisfiesExpression?.(obj)) ? obj.expression : obj;
      if (lit && ts.isObjectLiteralExpression(lit))
        return lit.properties.reduce((acc, p) => (ts.isPropertyAssignment(p) ? union(acc, alts(p.initializer, depth + 1)) : acc), []) || [[]];
      if (lit && ts.isArrayLiteralExpression(lit)) return lit.elements.reduce((acc, e) => union(acc, alts(e, depth + 1)), []);
      return [[]];
    }
    return [[]];
  }
  return alts;
}

/** Group one alternative's size tokens by variant and importance. */
function groups(alt) {
  const g = new Map();
  for (const t of alt) if (t.key !== PASS) g.set(t.key, (g.get(t.key) || []).concat(t));
  return g;
}
/** A conflict whose winner changes with the rename: { before px, after px, bases }. */
function flip(toks) {
  const bases = [...new Set(toks.map((t) => t.base))];
  if (bases.length < 2) return null;
  const pxOf = (b) => (/^text-\[/.test(b) ? Number(/\[(\d+(?:\.\d+)?)px/.exec(b)[1]) : stepPx[b.slice(5)]);
  const before = bases[winner(bases)];
  const afterBases = bases.map(renamed);
  const after = afterBases[winner(afterBases)];
  return { bases, before: pxOf(before), after: pxOf(after), changes: pxOf(before) !== pxOf(after) };
}

async function analyse(list) {
  const perFile = [];
  const comps = new Map(); // component name -> [{ file, line, alts with PASS }]
  const calls = []; // { file, line, tag, prop, alts }
  for (const file of list) {
    const text = fs.readFileSync(file, "utf8");
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const alts = analyzer(sf);
    const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    const inside = []; // function components being walked
    const hazards = [];
    // The line a component's own size is written on: the attribute's, or the helper's it calls (btnClass) when the size sits there.
    const ownLine = (attr) => {
      if (/text-\[\d/.test(attr.getText(sf))) return line(attr);
      let found = null;
      (function find(x) {
        if (found) return;
        if (ts.isIdentifier(x) && attr.getText(sf).includes(x.text)) {
          for (const st of sf.statements) {
            const decl = ts.isVariableStatement(st) ? st.declarationList.declarations.find((d) => d.name.getText(sf) === x.text) : null;
            if (decl && /text-\[\d/.test(decl.getText(sf))) {
              const off = decl.getText(sf).search(/text-\[\d/);
              found = sf.getLineAndCharacterOfPosition(decl.getStart(sf) + off).line + 1;
            }
          }
        }
        ts.forEachChild(x, find);
      })(attr);
      return found ?? line(attr);
    };
    (function walk(n) {
      let named = null;
      if (ts.isFunctionDeclaration(n) && n.name && /^[A-Z]/.test(n.name.text)) named = n.name.text;
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && /^[A-Z]/.test(n.name.text) && n.initializer &&
        (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer) || ts.isCallExpression(n.initializer))) named = n.name.text;
      if (named) inside.push(named);
      if (ts.isJsxAttribute(n) && n.initializer && isClassName(n.name.getText(sf))) {
        const expr = ts.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer;
        const a = alts(expr);
        const tag = n.parent.parent.tagName.getText(sf);
        for (const alt of a)
          for (const [key, toks] of groups(alt)) {
            const f = flip(toks);
            if (f) hazards.push({ file, line: line(n), kind: "one element", key, ...f });
          }
        if (a.some((alt) => alt.some((t) => t.key === PASS)) && inside.length)
          comps.set(inside.at(-1), (comps.get(inside.at(-1)) || []).concat({ file, line: line(n), ownLine: ownLine(n), alts: a.filter((alt) => alt.some((t) => t.key === PASS)) }));
        if (/^[A-Z]/.test(tag) && a.some((alt) => alt.some((t) => t.key !== PASS)))
          calls.push({ file, line: line(n), tag: tag.split(".").at(-1), prop: n.name.getText(sf), alts: a });
      }
      ts.forEachChild(n, walk);
      if (named) inside.pop();
    })(sf);
    const sizes = [...text.matchAll(/(?<![\w-])text-\[(\d+(?:\.\d+)?)px\]/g)];
    perFile.push({ file, hazards, sizes: sizes.length, renames: sizes.filter((m) => STEPS[String(Number(m[1]))]).length });
  }
  if (arg("callers"))
    for (const c of calls.filter((x) => arg("callers").split(",").includes(x.tag))) {
      const sz = [...new Set(c.alts.flatMap((alt) => alt.filter((t) => t.key !== PASS).map((t) => t.base)))];
      console.log(`  ${c.tag} ${path.relative(ROOT, c.file)}:${c.line} ${c.prop}: ${sz.join(" | ")}`);
    }
  // A caller's size against the component's own, on the element its className reaches.
  for (const c of calls) {
    const defs = comps.get(c.tag);
    if (!defs) continue;
    for (const d of defs)
      for (const own of d.alts) {
        const passes = own.filter((t) => t.key === PASS).map((t) => t.base);
        const prop = passes.includes(c.prop) ? c.prop : passes.includes("className") && c.prop === "className" ? c.prop : null;
        if (!prop) continue;
        for (const theirs of c.alts)
          for (const [key, toks] of groups(own.concat(theirs))) {
            const f = flip(toks);
            if (f && f.changes) {
              const h = { key, ...f };
              perFile.find((p) => p.file === c.file).hazards.push({ ...h, file: c.file, line: c.line, kind: `passed to ${c.tag} (${path.relative(ROOT, d.file)}:${d.line})` });
              // the component's own size is left too: renaming either side changes the winner
              perFile.find((p) => p.file === d.file)?.hazards.push({ ...h, file: d.file, line: d.ownLine ?? d.line, kind: `${c.tag}'s own size, against ${path.relative(ROOT, c.file)}:${c.line}` });
            }
          }
      }
  }
  return perFile;
}

function rewrite(file, skipLines, dry = false) {
  const text = fs.readFileSync(file, "utf8");
  let n = 0;
  const lines = text.split("\n");
  const out = lines.map((ln, i) =>
    skipLines.has(i + 1)
      ? ln
      : ln.replace(/(?<![\w-])text-\[(\d+(?:\.\d+)?)px\]/g, (m, v) => {
          const s = STEPS[String(Number(v))];
          if (!s) return m;
          n += 1;
          return `text-${s}`;
        }),
  );
  if (n && !dry) fs.writeFileSync(file, out.join("\n"));
  return n;
}

(async () => {
  const inDir = (f) => (flag("top") ? path.dirname(f) === DIR : f.startsWith(DIR + path.sep) || f === DIR);
  const list = files(SCOPE).filter((f) => !flag("count") || inDir(f));
  if (flag("count")) {
    const by = {};
    const named = {};
    for (const f of list) {
      const t = fs.readFileSync(f, "utf8");
      for (const m of t.matchAll(/(?<![\w-])text-\[(\d+(?:\.\d+)?)px\]/g)) by[m[1]] = (by[m[1]] || 0) + 1;
      for (const m of t.matchAll(new RegExp(`(?<![\\w-])text-(${NAMED})(?![\\w-])`, "g"))) named[m[1]] = (named[m[1]] || 0) + 1;
    }
    const total = Object.values(by).reduce((a, b) => a + b, 0);
    console.log(`${path.relative(ROOT, DIR)}: ${total} hand-typed sizes at ${Object.keys(by).length} values; named steps in use:`, named);
    console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([v, c]) => `${v}px ${c}${STEPS[String(Number(v))] ? ` -> ${STEPS[String(Number(v))]}` : ""}`).join(", "));
    return;
  }
  const bases = new Set();
  for (const f of list) for (const m of fs.readFileSync(f, "utf8").matchAll(/(?<![\w-])text-\[(\d+(?:\.\d+)?)px\]/g)) bases.add(`text-[${m[1]}px]`);
  await loadOrder([...bases]);
  const res = await analyse(list);
  // One line per place: the same pair reached through several alternatives or definitions is one hazard.
  for (const r of res) {
    const seen = new Set();
    r.hazards = r.hazards.filter((h) => {
      const k = `${h.line}|${h.kind}|${h.key}|${[...h.bases].sort().join("+")}`;
      return seen.has(k) ? false : seen.add(k);
    });
  }
  const hz = res.filter((x) => inDir(x.file)).flatMap((r) => r.hazards.filter((h) => h.changes));
  const same = res.filter((x) => inDir(x.file)).flatMap((r) => r.hazards.filter((h) => !h.changes));
  let renames = 0;
  for (const r of res.filter((x) => inDir(x.file))) {
    const skip = new Set(flag("force") ? [] : r.hazards.filter((h) => h.changes).map((h) => h.line));
    const n = rewrite(r.file, skip, !flag("write"));
    renames += n;
    if (n && args.includes("--verbose")) console.log(`${String(n).padStart(4)}  ${path.relative(ROOT, r.file)}`);
  }
  const sizes = res.filter((x) => inDir(x.file)).reduce((a, r) => a + r.sizes, 0);
  console.log(`${flag("write") ? "renamed" : "would rename"} ${renames} of ${sizes} hand-typed sizes in ${path.relative(ROOT, DIR)} (steps: ${Object.entries(STEPS).map(([p, n]) => `${n} ${p}`).join(", ")})`);
  console.log(`two sizes on one element: ${same.length + hz.length} (the winner unchanged by the rename: ${same.length}; changed: ${hz.length}${hz.length && !flag("force") ? ", left hand-typed" : ""})`);
  if (flag("hazards") || hz.length)
    for (const h of flag("hazards") ? same.concat(hz) : hz)
      console.log(`  ${h.changes ? "CHANGES" : "same   "} ${path.relative(ROOT, h.file)}:${h.line} ${h.kind} [${h.key}] ${h.bases.join(" + ")}: ${h.before}px -> ${h.after}px`);
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(res.map((r) => ({ ...r, file: path.relative(ROOT, r.file) })), null, 1));
})();
