// The reads a phone keeps (src/lib/kept-pages.ts), and the shape of each one's answer: what stops a read's answer changing under what
// phones kept of it with its number left where it was (lane 6 part 65: twelve weeks of a branch merged over them at once).
//
// Each read's answer is the type its query asks for (`get<Home>`), followed through every type it's made of. tests/kept-shapes.test.js
// compares them with tests/fixtures/kept-shapes.json, and fails with the read's name when one has changed.
//
//   node scripts/kept-shapes.js                        what's changed since the fixture was written
//   node scripts/kept-shapes.js --diff --ref=<commit>  the fields that changed since a commit, read by read
//   node scripts/kept-shapes.js --write                keep them as they are now
//
// A changed read's number in kept-pages.ts goes up by one, unless all that changed is a field the screens treat as optional; either way
// --write after. It reads types, not values: a field that means something else under the same name and type still has to be remembered.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");
const ts = require("typescript");

const ROOT = path.join(__dirname, "..");
const FIXTURE = path.join(ROOT, "tests/fixtures/kept-shapes.json");

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out);
    else if (/\.tsx?$/.test(e.name)) out.push(f);
  }
  return out;
};

/** The numbers kept-pages.ts gives, by read. */
function numbers(root) {
  const src = fs.readFileSync(path.join(root, "src/lib/kept-pages.ts"), "utf8");
  const of = (name) => Object.fromEntries([...src.split(`export const ${name}`)[1].split("};")[0].matchAll(/^\s+"?([\w-]+)"?: (\d+),/gm)].map((m) => [m[1], Number(m[2])]));
  return { ...of("PAGE_READS"), ...of("HOME_READS") };
}

/** Every kept read's answer under `root`: { [read]: its types, a line for each field }. */
function shapesOf(root) {
  const names = new Set(Object.keys(numbers(root)));
  const program = ts.createProgram(
    walk(path.join(root, "src/new")).filter((f) => /queryKey/.test(fs.readFileSync(f, "utf8"))),
    {
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      jsx: ts.JsxEmit.ReactJSX,
      strict: true,
      noEmit: true,
      skipLibCheck: true,
      allowJs: true,
      resolveJsonModule: true,
      esModuleInterop: true,
      types: [],
      paths: { "@/*": [path.join(root, "src/*")], "@db/*": [path.join(root, "db/*")] },
    }
  );
  const checker = program.getTypeChecker();
  const out = {};

  /** The parts of a query's key, behind a const or a small function of its own (whose last argument is the rest: `...rest`). */
  const keyParts = (node, depth = 0) => {
    if (!node || depth > 4) return null;
    if (ts.isArrayLiteralExpression(node)) return [...node.elements];
    if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) return keyParts(node.expression, depth + 1);
    if (ts.isConditionalExpression(node)) return keyParts(node.whenTrue, depth + 1);
    const call = ts.isCallExpression(node) && ts.isIdentifier(node.expression);
    const id = ts.isIdentifier(node) ? node : call ? node.expression : null;
    const d = id && checker.getSymbolAtLocation(id)?.valueDeclaration;
    const init = d && ts.isVariableDeclaration(d) ? d.initializer : null;
    if (!call) return keyParts(init, depth + 1);
    if (!init || !ts.isArrowFunction(init)) return null;
    const own = init.parameters.filter((p) => !p.dotDotDotToken).length;
    return keyParts(init.body, depth + 1)?.flatMap((e) => (ts.isSpreadElement(e) ? node.arguments.slice(own) : [e])) ?? null;
  };
  const text = (n) => (n && ts.isStringLiteralLike(n) ? n.text : null);

  /** A type and everything it's made of: a line for each field of each object type, the named ones once. */
  const lines = (type) => {
    const said = new Map();
    const nameOf = (t) => {
      const s = t.aliasSymbol ?? t.symbol;
      return s && !/^__/.test(s.name) ? s.name : null;
    };
    // Those being shown, so an unnamed type that holds itself ends.
    const on = [];
    const show = (t) => {
      if (on.includes(t)) return `^${on.length - on.indexOf(t)}`;
      on.push(t);
      try {
        return shown(t);
      } finally {
        on.pop();
      }
    };
    const shown = (t) => {
      if (t.flags & ts.TypeFlags.TypeParameter) return "T";
      if (t.isUnion()) return [...new Set(t.types.map((x) => show(x)))].sort().join(" | ").replace("false | true", "boolean");
      if (t.isIntersection()) return t.types.map((x) => show(x)).sort().join(" & ");
      if (!(t.flags & ts.TypeFlags.Object)) return checker.typeToString(t);
      if (checker.isArrayType(t)) return `(${show(checker.getTypeArguments(t)[0])})[]`;
      if (checker.isTupleType(t)) return `[${checker.getTypeArguments(t).map((x) => show(x)).join(", ")}]`;
      if (t.getCallSignatures().length) return "fn";
      const n = t.aliasSymbol?.name === "Record" ? null : nameOf(t);
      const args = [...(t.aliasTypeArguments ?? (t.objectFlags & ts.ObjectFlags.Reference ? checker.getTypeArguments(t) : []))].filter((x) => !(x.flags & ts.TypeFlags.TypeParameter));
      const key = n && (args.length ? `${n}<${args.map((x) => show(x)).join(", ")}>` : n);
      if (key && said.has(key)) return key;
      if (key) said.set(key, []);
      const body = checker
        .getPropertiesOfType(t)
        .map((p) => `${p.name}${p.flags & ts.SymbolFlags.Optional ? "?" : ""}: ${show(checker.getTypeOfSymbol(p))}`)
        .sort();
      for (const i of checker.getIndexInfosOfType(t)) body.push(`[${show(i.keyType)}]: ${show(i.type)}`);
      if (!key) return `{ ${body.join("; ")} }`;
      said.set(key, body);
      return key;
    };
    const top = show(type);
    return [`= ${top}`, ...[...said].sort(([a], [b]) => (a < b ? -1 : 1)).flatMap(([k, body]) => body.map((l) => `${k}.${l}`))];
  };

  const visit = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const prop = (n) => node.properties.find((p) => p.name && ts.isIdentifier(p.name) && p.name.text === n);
      const [k, f] = [prop("queryKey"), prop("queryFn")];
      const key = k && keyParts(ts.isPropertyAssignment(k) ? k.initializer : (checker.getShorthandAssignmentValueSymbol(k)?.valueDeclaration?.initializer ?? null));
      if (key && f && text(key[0]) === "new-design") {
        const second = text(key[1]);
        // As kept-pages.ts pageRead names them: a couch's games, and Castaways' Stats under the stats' own key.
        const read = second === "couch" && text(key[3]) === "games" ? "couch-games" : second === "stats" && text(key[4]) === "every" ? "every-stat" : second;
        if (names.has(read)) {
          const sig = checker.getTypeAtLocation(ts.isPropertyAssignment(f) ? f.initializer : f.name).getCallSignatures()[0];
          const answer = sig && (checker.getAwaitedType(sig.getReturnType()) ?? sig.getReturnType());
          if (answer) out[read] = [...new Set([...(out[read] ?? []), ...lines(answer)])];
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  for (const f of program.getSourceFiles()) if (!f.isDeclarationFile && f.fileName.includes("/src/new/")) visit(f);
  return out;
}

const print = (ls) => crypto.createHash("sha1").update(ls.join("\n")).digest("hex").slice(0, 12);

/** What the fixture says against the source now: the reads whose answer (or number) has changed, and any whose query can't be found. */
function check(root = ROOT) {
  const kept = JSON.parse(fs.readFileSync(FIXTURE, "utf8"));
  const now = shapesOf(root);
  const n = numbers(root);
  return {
    changed: Object.keys(n).filter((r) => now[r] && (kept[r]?.shape !== print(now[r]) || kept[r]?.n !== n[r])),
    missing: Object.keys(n).filter((r) => !now[r]),
  };
}

module.exports = { shapesOf, numbers, check };

if (require.main === module) {
  const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").split("=")[1];
  if (process.argv.includes("--diff")) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kept-shapes-"));
    try {
      execFileSync("git", ["archive", "-o", path.join(dir, "a.zip"), arg("ref") || "HEAD", "src"], { cwd: ROOT });
      execFileSync(process.platform === "win32" ? "C:/Windows/System32/tar.exe" : "unzip", [process.platform === "win32" ? "-xf" : "-q", "a.zip"], { cwd: dir });
      const [was, now] = [shapesOf(dir), shapesOf(ROOT)];
      for (const r of Object.keys(numbers(ROOT))) {
        const [a, b] = [new Set(was[r] ?? []), new Set(now[r] ?? [])];
        const [gone, added] = [[...a].filter((x) => !b.has(x)), [...b].filter((x) => !a.has(x))];
        console.log(`${r}: ${!was[r] || !now[r] ? "not found" : gone.length + added.length ? "changed" : "the same"}`);
        for (const x of gone) console.log(`  - ${x.slice(0, 220)}`);
        for (const x of added) console.log(`  + ${x.slice(0, 220)}`);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } else if (process.argv.includes("--write")) {
    const now = shapesOf(ROOT);
    const n = numbers(ROOT);
    fs.writeFileSync(FIXTURE, `${JSON.stringify(Object.fromEntries(Object.keys(n).map((r) => [r, { n: n[r], shape: print(now[r] ?? []) }])), null, 2)}\n`);
    console.log(`${Object.keys(n).length} reads kept`);
  } else {
    const { changed, missing } = check();
    console.log(changed.length || missing.length ? `changed: ${changed.join(", ") || "none"}\nnot found: ${missing.join(", ") || "none"}` : "every read's answer as it was");
    process.exitCode = changed.length || missing.length ? 1 : 0;
  }
}
