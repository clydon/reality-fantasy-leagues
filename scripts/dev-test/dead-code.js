// What nothing uses: one import graph of the whole repo, from everything that really starts a piece of code, so a clean-up deletes
// only what it can prove (docs/DEAD-CODE.md is the first one's list). Reads the code, never runs it: no server, no database, no
// type check, about 40 seconds and under 1 GB. Run it again at every clean-up, before and after.
//
//   node scripts/dev-test/dead-code.js                      who reaches each file, and every file only tests, only scripts or nobody reach
//   node scripts/dev-test/dead-code.js --exports [--min=40] top-level code inside living files that nothing reaches (a function, a table)
//   node scripts/dev-test/dead-code.js --members [--min=15] methods and inner functions whose name nobody else says, and an object's
//                                                            methods that nothing calls (api.addEpisode)
//   node scripts/dev-test/dead-code.js --routes             every API route no code calls, and who calls the others with --all
//   node scripts/dev-test/dead-code.js --packages           package.json's packages and who imports each
//   node scripts/dev-test/dead-code.js --public             files under public/ whose name nothing says
//   node scripts/dev-test/dead-code.js --css                class names and custom properties in the stylesheets nothing says
//   node scripts/dev-test/dead-code.js --why=<file>         the shortest way to a file from something that starts
//   node scripts/dev-test/dead-code.js --who=<file>[#name]  every file that refers to it, and how
//     --rev=<commit>   that commit instead of the folder (nothing is checked out)
//     --without=<file or folder>,...   as if those were deleted already: what falls with them (@<file>: a list, one a line)
//     --json=<file>    what the report found, for another script
//     --dump=<file>    keeps the graph itself, and --from=<file> asks it again without reading the code (seconds, not a minute)
//
// Who starts code, in this order (a file counts for the first that reaches it):
//   app      what a release runs: every page, layout, route... under src/app, src/proxy|middleware|instrumentation, next.config.ts and
//            what it requires, public/sw.js, and what the app loads from disk at run time (createRequire and spawn, which no bundler
//            sees: tools/gameplay-bench for a preview and the wall). Those are found by reading the paths themselves.
//   play     the pages built apart from Next (gameyourshow.com/play, the signed-out front page): scripts/play/build.js and each page's
//            main.tsx and server.tsx (src/play, src/front), and the front page that's live (src/front2, put together by name: scripts/front/live.js)
//   server   what the server, the release and GitHub's jobs run: scripts/server, db/migrate.js, package.json's build, .github
//   labs     pages that are a 404 in production (NODE_ENV): a design being tried, not dead by itself, not the app either
//   tests    tests/*.test.js
//   scripts  everything else in scripts/, and db/'s own commands, each run by hand
//
// What it follows: import, export ... from, import(), import types, require, jiti(), createRequire()(...), a path put together with
// path.join/resolve and __dirname, any text that is a file's path from the root, from src/, from public/ or from the file's own folder,
// CSS @import and url(), and a .js file's own .d.ts. A folder read whole (readdir) isn't followed: those are listed, for a person.
//
// What to doubt. It proves use generously (a name said anywhere counts, a shadowed name counts), so what it lists as unused is worth
// believing, and what it misses is code that looks used and isn't. A page is "used" because it's a page: whether anybody opens it is
// production's logs' to say. A name built from parts ("season-" + kind) is a string it can't see: read who builds names like it first.
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "../..");
const args = process.argv.slice(2);
const has = (k) => args.includes(`--${k}`);
const arg = (k, d = null) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
// A kept graph remembers the commit it was made of, so its files are that commit's, not the folder's.
const KEPT = arg("from") ? JSON.parse(fs.readFileSync(arg("from"), "utf8")) : null;
const REV = arg("rev") ? execFileSync("git", ["rev-parse", "--verify", `${arg("rev")}^{commit}`], { cwd: ROOT }).toString().trim() : KEPT?.rev || null;
const WITHOUT = (arg("without", "") || "").split(",").flatMap((w) => (w[0] === "@" ? fs.readFileSync(w.slice(1), "utf8").split(/\r?\n/) : [w])).filter(Boolean);

const CODE = /\.(tsx?|jsx?|cjs|mjs)$/;
const TEXT = /\.(css|html|sh|ps1|py|ya?ml|service|json|md)$|Caddyfile$/;
const EXTS = ["", ".ts", ".tsx", ".js", ".jsx", ".cjs", ".mjs", ".json", ".css", ".d.ts", "/index.ts", "/index.tsx", "/index.js", "/index.cjs"];

// ---- the files --------------------------------------------------------------------------------------------------------------------

/** The repo's files (what git holds), and how to read one: the folder's, or a commit's. */
function tree() {
  const git = (a, o = {}) => execFileSync("git", a, { cwd: ROOT, maxBuffer: 1 << 29, ...o });
  const names = git(REV ? ["ls-tree", "-r", "-z", "--name-only", REV] : ["ls-files", "-z"]).toString("utf8").split("\0").filter(Boolean);
  const gone = (f) => WITHOUT.some((w) => f === w || f.startsWith(w.replace(/\/?$/, "/")));
  const files = names.filter((f) => !gone(f) && (REV || fs.existsSync(path.join(ROOT, f))));
  if (!REV) return { files, read: (f) => fs.readFileSync(path.join(ROOT, f), "utf8") };
  // A commit's files in one go (git cat-file --batch), the code and text only.
  const want = files.filter((f) => CODE.test(f) || TEXT.test(f));
  const r = spawnSync("git", ["cat-file", "--batch"], { cwd: ROOT, input: want.map((f) => `${REV}:${f}`).join("\n") + "\n", maxBuffer: 1 << 30 });
  const kept = new Map();
  let at = 0;
  for (const f of want) {
    const nl = r.stdout.indexOf(10, at);
    const size = Number(r.stdout.toString("utf8", at, nl).split(" ")[2]);
    kept.set(f, r.stdout.toString("utf8", nl + 1, nl + 1 + size));
    at = nl + 1 + size + 1;
  }
  return { files, read: (f) => kept.get(f) ?? "" };
}

const T = tree();
const FILES = new Set(T.files);
const DIRS = new Set();
for (const f of T.files) for (let d = path.posix.dirname(f); d !== "."; d = path.posix.dirname(d)) DIRS.add(d);
const texts = new Map();
const read = (f) => { if (!texts.has(f)) texts.set(f, T.read(f)); return texts.get(f); };
const linesOf = (f) => read(f).split("\n").length;

// ---- paths ------------------------------------------------------------------------------------------------------------------------

const norm = (p) => { const n = path.posix.normalize(p.replace(/\\/g, "/")); return n.startsWith("../") || n === ".." ? null : n.replace(/^\.\//, ""); };
const tryFile = (base) => { if (base == null) return null; for (const e of EXTS) if (FILES.has(base + e)) return base + e; return null; };
/** The file an import's specifier names from `from` (the tsconfig's aliases: @/ is src/, @db/ is db/), or null (a package). */
function resolveSpec(from, spec) {
  const s = spec.replace(/[?#].*$/, "");
  if (s.startsWith("@/")) return tryFile(norm("src/" + s.slice(2)));
  if (s.startsWith("@db/")) return tryFile(norm("db/" + s.slice(4)));
  if (s.startsWith(".")) return tryFile(norm(path.posix.join(path.posix.dirname(from), s)));
  return null;
}
/** The file any piece of text names: from the root, from the file's folder, from src/ or public/. */
function resolveText(from, s) {
  if (!s || s.length > 200 || /[\s*{}<>|]/.test(s)) return null;
  const clean = s.replace(/[?#].*$/, "");
  if (!/\.[a-z0-9]{1,5}$/i.test(clean)) return null;
  const hit = (b) => { const n = norm(b); return n != null && FILES.has(n) ? n : null; };
  if (clean.startsWith("@/")) return hit("src/" + clean.slice(2));
  if (clean.startsWith("@db/")) return hit("db/" + clean.slice(4));
  if (clean.startsWith("/")) return hit("public" + clean) || hit(clean.slice(1));
  return hit(path.posix.join(path.posix.dirname(from), clean)) || hit(clean) || hit("src/" + clean) || hit("public/" + clean);
}

// ---- one file's facts -------------------------------------------------------------------------------------------------------------

const K = ts.SyntaxKind;
const kindOf = (f) => (/\.tsx$/.test(f) ? ts.ScriptKind.TSX : /\.ts$/.test(f) ? ts.ScriptKind.TS : ts.ScriptKind.JSX);
const bump = (map, id, prop) => { const had = map.get(id); if (prop == null) map.set(id, "*"); else if (had !== "*") { if (had) had.add(prop); else map.set(id, new Set([prop])); } };

/** A path worked out from its pieces where they're all plain: text, __dirname, process.cwd(), path.join/resolve/dirname, a const. */
function evalPath(node, scope, from, deep = 0) {
  if (!node || deep > 12) return null;
  const ev = (n) => evalPath(n, scope, from, deep + 1);
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) return ev(node.expression);
  if (ts.isIdentifier(node)) {
    if (node.text === "__dirname") return "/ROOT/" + path.posix.dirname(from);
    if (node.text === "__filename") return "/ROOT/" + from;
    return scope.has(node.text) ? ev(scope.get(node.text)) : null;
  }
  if (ts.isTemplateExpression(node)) {
    let s = node.head.text;
    for (const sp of node.templateSpans) { const v = ev(sp.expression); if (v == null) return null; s += v + sp.literal.text; }
    return s;
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === K.PlusToken) { const a = ev(node.left), b = ev(node.right); return a == null || b == null ? null : a + b; }
  if (ts.isCallExpression(node)) {
    const c = node.expression, name = ts.isPropertyAccessExpression(c) ? c.name.text : ts.isIdentifier(c) ? c.text : "";
    if (name === "cwd") return "/ROOT";
    if (name === "fileURLToPath") return ev(node.arguments[0]) ?? "/ROOT/" + from;
    if (name === "dirname") { const v = ev(node.arguments[0]); return v == null ? null : path.posix.dirname(v); }
    if (name === "join" || name === "resolve") {
      const parts = node.arguments.map(ev);
      // A piece it can't work out (a function's root): the plain ones after it, from the root.
      const last = parts.lastIndexOf(null);
      const known = parts.slice(last + 1);
      if (!known.length) return null;
      if (last >= 0) return "/ROOT/" + path.posix.join(...known);
      let at = "";
      for (const p of known) at = name === "resolve" && p.startsWith("/") ? p : at ? path.posix.join(at, p) : p;
      return at;
    }
  }
  if (ts.isPropertyAccessExpression(node) && node.name.text === "url") return "/ROOT/" + from; // import.meta.url
  if (ts.isNewExpression(node) && node.arguments?.length === 2) { const a = ev(node.arguments[0]), b = ev(node.arguments[1]); return a != null && b != null && b.startsWith("/ROOT/") ? path.posix.join(path.posix.dirname(b), a) : null; }
  return null;
}

/**
 * What a code file is made of: its imports (which name of which file each local name is), its top-level pieces (each with the names it
 * says), what runs as it loads, what it exports, the files its text names, the folders it names, and every name it says at all.
 */
function facts(f) {
  const text = read(f);
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, false, kindOf(f));
  const lineAt = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const o = { f, lines: text.split("\n").length, imports: new Map(), decls: [], byName: new Map(), side: new Map(), cli: new Map(), sideFiles: [], exports: new Map(), stars: [], opaque: false, dirs: new Set(), pkgs: new Set(), said: new Map(), strings: new Set(), members: [], es: false };
  const scope = new Map();
  for (const s of sf.statements) if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) scope.set(d.name.text, d.initializer);

  const addImport = (local, to, name) => { const l = o.imports.get(local) || []; l.push({ to, name }); o.imports.set(local, l); };
  const pkgOf = (s) => (s.startsWith("@") ? s.split("/").slice(0, 2).join("/") : s.split("/")[0]);
  /** A specifier's file (kept as an edge) or its package. */
  const target = (spec) => { const to = resolveSpec(f, spec); if (!to && !spec.startsWith(".") && !spec.startsWith("@/") && !spec.startsWith("@db/")) o.pkgs.add(pkgOf(spec)); return to; };
  const files = new Map(); // file -> how it's referred to
  const edge = (to, how) => { if (!to || to === f) return; const h = files.get(to); if (!h || (h === "path" && how !== "path")) files.set(to, how); };
  o.files = files;
  const say = (n) => o.said.set(n, (o.said.get(n) || 0) + 1);
  // The addresses each piece says ("/api/..."), its made-up parts as \u0001: for --routes, which asks who really calls one.
  let texts = (o.sideTexts = []);
  const address = (t) => { if (t.includes("/") && t.length < 400) texts.push(t); };

  /** A loader call's file: require(x), jiti(x), import(x), createRequire(...)(x), lib(x). */
  const loaded = (call) => {
    if (!ts.isCallExpression(call) || !call.arguments.length) return null;
    const c = call.expression;
    const isImport = c.kind === K.ImportKeyword;
    const name = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? `.${c.name.text}` : ts.isCallExpression(c) ? "()" : "";
    if (!isImport && !/^(require|req|jiti|load|lib|use|from|mod|src|app|ts|R|J|\(\)|\.(resolve|import|app|lib|load|jiti))$/.test(name)) return null;
    const v = evalPath(call.arguments[0], scope, f);
    if (v == null) return null;
    const rooted = v.startsWith("/ROOT") ? v.slice(6) : null;
    if (rooted != null) return { to: tryFile(norm(rooted)), how: isImport ? "import()" : "require" };
    const to = resolveSpec(f, v) || (v.startsWith(".") ? tryFile(norm(v)) : tryFile(norm("src/" + v)) || (/\//.test(v) ? tryFile(norm(v)) : null));
    if (!to && !v.startsWith(".") && (isImport || name === "require")) { if (!v.startsWith("node:")) o.pkgs.add(pkgOf(v)); return null; }
    return to ? { to, how: isImport ? "import()" : "require" } : null;
  };

  /** The names `node` says, each with the properties read off it ("*": it's used some other way). */
  const refs = (node, into = new Map()) => {
    const up = [];
    const visit = (n) => {
      const parent = up[up.length - 1] || null;
      if (ts.isImportDeclaration(n) || ts.isImportEqualsDeclaration(n)) return;
      if (ts.isImportTypeNode(n)) {
        const s = ts.isLiteralTypeNode(n.argument) && ts.isStringLiteral(n.argument.literal) ? n.argument.literal.text : null;
        const to = s && target(s);
        if (to) { edge(to, "type"); const q = n.qualifier; let id = q; while (id && ts.isQualifiedName(id)) id = id.left; const l = ` ${to}#${id ? id.text : "*"}`; addImport(l, to, id ? id.text : "*"); bump(into, l, null); }
        up.push(n); n.typeArguments?.forEach(visit); up.pop();
        return;
      }
      const l = ts.isCallExpression(n) ? loaded(n) : null;
      if (l && l.to) {
        edge(l.to, l.how);
        // Which of its names: `require(x).a`, `const { a } = ...`, `.then((m) => m.a)`; else all of them.
        for (const nm of namesTaken(n, up, node)) { const id = ` ${l.to}#${nm}`; addImport(id, l.to, nm); bump(into, id, null); }
        up.push(n); n.arguments.forEach(visit); up.pop();
        return;
      }
      if (ts.isIdentifier(n)) { say(n.text); if (!isKey(n, parent)) { const p = parent && ts.isPropertyAccessExpression(parent) && parent.expression === n ? parent.name.text : parent && ts.isQualifiedName(parent) && parent.left === n ? parent.right.text : null; bump(into, n.text, p); } return; }
      if (ts.isStringLiteralLike(n)) { if (n.text.length < 400) { o.strings.add(n.text); fileText(n.text); address(n.text); } return; }
      if (ts.isJsxText(n)) return;
      if (ts.isTemplateExpression(n)) address(n.head.text + n.templateSpans.map((s) => "\u0001" + s.literal.text).join(""));
      if (ts.isCallExpression(n) || ts.isTemplateExpression(n) || ts.isNewExpression(n)) {
        const v = evalPath(n, scope, f);
        if (v && v.startsWith("/ROOT")) { const r = norm(v.slice(6) || "."); if (r && FILES.has(r)) edge(r, "path"); else if (r && DIRS.has(r)) o.dirs.add(r); else if (r && tryFile(r) && /^(src|db|tools|scripts|tests)\//.test(r)) edge(tryFile(r), "path"); }
      }
      member(n, parent);
      up.push(n); ts.forEachChild(n, (c) => { visit(c); }); up.pop();
    };
    visit(node);
    return into;
  };
  const fileText = (s) => {
    const to = resolveText(f, s);
    if (to) edge(to, "path");
    else if (/^[\w.@/()[\]-]+$/.test(s) && s.includes("/")) { const n = norm(s.replace(/^\//, "public/")); if (n && DIRS.has(n)) o.dirs.add(n); }
  };
  /** An identifier that's a name of something's part (a key, a property read, an attribute), never a use of this file's own name. */
  const isKey = (n, p) => {
    if (!p) return false;
    if (ts.isPropertyAccessExpression(p)) return p.name === n;
    if (ts.isQualifiedName(p)) return p.right === n;
    if (ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isPropertySignature(p) || ts.isMethodSignature(p) || ts.isEnumMember(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isJsxAttribute(p)) return p.name === n;
    if (ts.isBindingElement(p)) return p.propertyName === n;
    if (ts.isJsxOpeningElement?.(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxClosingElement(p)) return p.tagName === n && /^[a-z]/.test(n.text);
    return false;
  };
  /** Which names a loader call's caller takes: `require(x).a`, `const { a } = await import(x)`, `import(x).then((m) => m.a)`, or a
   *  const read only by its properties; anything else takes all of them ("*"). */
  const readOff = (name, inside) => {
    const got = new Set();
    let whole = false;
    const look = (n, p) => {
      if (ts.isIdentifier(n) && n.text === name && !isKey(n, p) && !(ts.isParameter(p) || (ts.isVariableDeclaration(p) && p.name === n))) { if (ts.isPropertyAccessExpression(p) && p.expression === n) got.add(p.name.text); else whole = true; }
      ts.forEachChild(n, (c) => look(c, n));
    };
    look(inside, inside);
    return whole || !got.size ? ["*"] : [...got];
  };
  const picked = (name, inside) => (ts.isObjectBindingPattern(name) ? (name.elements.some((e) => e.dotDotDotToken) ? ["*"] : name.elements.map((e) => (e.propertyName || e.name).text ?? "*")) : ts.isIdentifier(name) ? readOff(name.text, inside) : ["*"]);
  const namesTaken = (call, up, top) => {
    let me = call, i = up.length - 1;
    while (i >= 0 && (ts.isAwaitExpression(up[i]) || ts.isParenthesizedExpression(up[i]) || ts.isAsExpression(up[i]))) me = up[i--];
    const p = up[i];
    if (!p) return ["*"];
    if (ts.isPropertyAccessExpression(p) && p.expression === me) {
      if (p.name.text !== "then") return [p.name.text];
      const then = up[i - 1], fn = then && ts.isCallExpression(then) ? then.arguments[0] : null;
      return fn && ts.isArrowFunction(fn) && fn.parameters.length ? picked(fn.parameters[0].name, fn.body) : ["*"];
    }
    return ts.isVariableDeclaration(p) && p.initializer === me ? picked(p.name, top) : ["*"];
  };
  /** A method, or a function inside another: by name, for --members. */
  const member = (n, p) => {
    const nm = (ts.isMethodDeclaration(n) || ts.isPropertyDeclaration(n)) && n.name && ts.isIdentifier(n.name) ? n.name.text
      : ts.isPropertyAssignment(n) && ts.isIdentifier(n.name) && (ts.isFunctionExpression(n.initializer) || ts.isArrowFunction(n.initializer)) ? n.name.text
      : ts.isFunctionDeclaration(n) && n.name && p && !ts.isSourceFile(p) ? n.name.text
      : ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isFunctionExpression(n.initializer) || ts.isArrowFunction(n.initializer)) ? n.name.text : null;
    if (nm) o.members.push({ name: nm, line: lineAt(n.getStart(sf)), lines: lineAt(n.end) - lineAt(n.getStart(sf)) + 1 });
  };

  /** An object's own functions (api.me, moves.pick), each with the addresses it says and which of its brothers it calls: who calls which
   *  is uncalled()'s to work out. */
  const methodsOf = (obj, own) => obj.properties.filter((p) => p.name && ts.isIdentifier(p.name) && (ts.isMethodDeclaration(p) || (ts.isPropertyAssignment(p) && (ts.isArrowFunction(p.initializer) || ts.isFunctionExpression(p.initializer))))).map((p) => {
    const was = texts, start = lineAt(p.getStart(sf));
    const m = { name: p.name.text, line: start, lines: lineAt(p.end) - start + 1, texts: (texts = []), calls: [] };
    const look = (n) => { if (ts.isPropertyAccessExpression(n) && (n.expression.kind === K.ThisKeyword || (ts.isIdentifier(n.expression) && n.expression.text === own))) m.calls.push(n.name.text); if (ts.isStringLiteralLike(n)) address(n.text); else if (ts.isTemplateExpression(n)) address(n.head.text + n.templateSpans.map((x) => "\u0001" + x.literal.text).join("")); ts.forEachChild(n, look); };
    look(p);
    texts = was;
    return m;
  });

  const mods = (n, k) => !!n.modifiers?.some((m) => m.kind === k);
  const decl = (names, node, whole = node) => {
    const start = lineAt(whole.getStart(sf)), end = lineAt(whole.end);
    const was = texts;
    const d = { names, kind: K[node.kind], line: start, lines: end - start + 1, texts: (texts = []), refs: refs(node) };
    texts = was;
    // The comment over it goes with it.
    const lead = ts.getLeadingCommentRanges(text, whole.pos) || [];
    d.over = lead.length ? start - lineAt(lead[0].pos) : 0;
    const i = o.decls.push(d) - 1;
    for (const n of names) if (!o.byName.has(n)) o.byName.set(n, [i]); else o.byName.get(n).push(i);
    return i;
  };
  const bound = (name) => (ts.isIdentifier(name) ? [name.text] : name.elements.flatMap((e) => (ts.isOmittedExpression(e) ? [] : bound(e.name))));

  /** module.exports = ... */
  const cjs = (rhs) => {
    if (ts.isObjectLiteralExpression(rhs)) {
      for (const p of rhs.properties) {
        if (ts.isShorthandPropertyAssignment(p)) { say(p.name.text); o.exports.set(p.name.text, { local: p.name.text }); }
        else if (ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
          if (ts.isIdentifier(p.initializer)) { say(p.initializer.text); o.exports.set(p.name.text, { local: p.initializer.text }); }
          else o.exports.set(p.name.text, { piece: decl([], p) });
        } else if (ts.isMethodDeclaration(p) && ts.isIdentifier(p.name)) o.exports.set(p.name.text, { piece: decl([], p) });
        else if (ts.isSpreadAssignment(p)) { const l = loaded(p.expression); if (l?.to) { edge(l.to, l.how); o.stars.push(l.to); } else refs(p, o.side); }
        else refs(p, o.side);
      }
      return true;
    }
    if (ts.isIdentifier(rhs)) { say(rhs.text); o.exports.set("default", { local: rhs.text }); o.whole = rhs.text; return true; }
    const l = ts.isCallExpression(rhs) ? loaded(rhs) : null;
    if (l?.to) { edge(l.to, l.how); o.stars.push(l.to); return true; }
    return false;
  };

  for (const s of sf.statements) {
    if (ts.isImportDeclaration(s) && ts.isStringLiteral(s.moduleSpecifier)) {
      o.es = true;
      const to = target(s.moduleSpecifier.text), c = s.importClause;
      const typeOnly = !!c?.isTypeOnly;
      if (to) edge(to, typeOnly ? "type" : "import");
      if (!c) { if (to) o.sideFiles.push(to); continue; }
      if (!to) continue;
      if (c.name) addImport(c.name.text, to, "default");
      const nb = c.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) addImport(nb.name.text, to, "*");
      else if (nb) for (const e of nb.elements) addImport(e.name.text, to, (e.propertyName || e.name).text);
      continue;
    }
    if (ts.isImportEqualsDeclaration(s)) { const e = s.moduleReference.expression; if (e && ts.isStringLiteral(e)) { const to = target(e.text); if (to) { edge(to, "require"); addImport(s.name.text, to, "*"); } } continue; }
    if (ts.isExportDeclaration(s)) {
      o.es = true;
      const to = s.moduleSpecifier ? target(s.moduleSpecifier.text) : null;
      if (to) edge(to, s.isTypeOnly ? "type" : "import");
      if (!s.exportClause) { if (to) o.stars.push(to); continue; }
      if (ts.isNamespaceExport(s.exportClause)) { if (to) o.exports.set(s.exportClause.name.text, { to, name: "*" }); continue; }
      for (const e of s.exportClause.elements) { const from = (e.propertyName || e.name).text; if (to) o.exports.set(e.name.text, { to, name: from }); else if (!s.moduleSpecifier) o.exports.set(e.name.text, { local: from }); }
      continue;
    }
    if (ts.isExportAssignment(s)) { o.es = true; if (ts.isIdentifier(s.expression)) { say(s.expression.text); o.exports.set("default", { local: s.expression.text }); o.whole = s.expression.text; } else o.exports.set("default", { piece: decl(["default"], s) }); continue; }
    if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s) || ts.isEnumDeclaration(s) || ts.isModuleDeclaration(s))) {
      const name = s.name?.text || "default";
      const i = decl([name], s);
      if (mods(s, K.ExportKeyword)) { o.es = true; o.exports.set(mods(s, K.DefaultKeyword) ? "default" : name, { piece: i }); }
      if (ts.isModuleDeclaration(s)) refs(s, o.side);
      continue;
    }
    if (ts.isVariableStatement(s)) {
      const out = mods(s, K.ExportKeyword);
      if (out) o.es = true;
      for (const d of s.declarationList.declarations) {
        // const X = require("./x"), const { a } = jiti("./x"): an import by another name.
        let init = d.initializer; while (init && (ts.isParenthesizedExpression(init) || ts.isAsExpression(init) || ts.isAwaitExpression(init))) init = init.expression;
        const l = init && ts.isCallExpression(init) ? loaded(init) : null;
        if (init && ts.isCallExpression(init)) { const c = init.expression, a = init.arguments[0]; if (!l && ts.isIdentifier(c) && c.text === "require" && a && ts.isStringLiteral(a) && !a.text.startsWith(".") && !a.text.startsWith("node:")) o.pkgs.add(pkgOf(a.text)); }
        if (l?.to && !out) {
          edge(l.to, l.how);
          init.arguments.forEach((a) => { if (!ts.isStringLiteralLike(a)) refs(a, o.side); }); // require(path.join(root, ...)): what the path is made of
          if (ts.isIdentifier(d.name)) addImport(d.name.text, l.to, "*");
          else if (ts.isObjectBindingPattern(d.name)) for (const e of d.name.elements) { if (ts.isIdentifier(e.name)) addImport(e.name.text, l.to, e.propertyName && ts.isIdentifier(e.propertyName) ? e.propertyName.text : e.name.text); if (e.initializer) refs(e.initializer, o.side); }
          continue;
        }
        const names = bound(d.name);
        const i = decl(names, d, s.declarationList.declarations.length === 1 ? s : d);
        if (init && ts.isObjectLiteralExpression(init)) o.decls[i].methods = methodsOf(init, names[0]);
        if (out) for (const n of names) o.exports.set(n, { piece: i });
      }
      continue;
    }
    if (ts.isExpressionStatement(s) && ts.isBinaryExpression(s.expression) && s.expression.operatorToken.kind === K.EqualsToken && ts.isPropertyAccessExpression(s.expression.left)) {
      const left = s.expression.left, who = left.expression;
      const isModule = ts.isIdentifier(who) && who.text === "module" && left.name.text === "exports";
      const isPart = (ts.isIdentifier(who) && who.text === "exports") || (ts.isPropertyAccessExpression(who) && ts.isIdentifier(who.expression) && who.expression.text === "module" && who.name.text === "exports");
      if (isModule && cjs(s.expression.right)) continue;
      if (isModule) { refs(s.expression.right, o.side); o.opaque = true; continue; }
      if (isPart) { const r = s.expression.right; if (ts.isIdentifier(r)) { say(r.text); o.exports.set(left.name.text, { local: r.text }); } else o.exports.set(left.name.text, { piece: decl([], s) }); continue; }
    }
    // What a file does when it's run by itself (`if (require.main === module)`) counts only where it is: a job or a script, not an import.
    if (ts.isIfStatement(s) && /require\.main\s*===?\s*module/.test(text.slice(s.expression.pos, s.expression.end))) { refs(s, o.cli); continue; }
    // Anything else runs as the file loads.
    refs(s, o.side);
    if (/module\.exports\s*=/.test(text.slice(s.pos, s.end))) o.opaque = true;
  }
  return o;
}

/** The files a stylesheet, a page, a shell script or a workflow names, and the pictures and data a JSON file does (a JSON file that lists
 *  source files, the style baseline, runs none of them). */
function textFacts(f) {
  const text = read(f), files = new Map(), dirs = new Set();
  const edge = (to, how) => { if (to && to !== f && !files.has(to)) files.set(to, how); };
  if (/\.css$/.test(f)) for (const m of text.matchAll(/@import\s+(?:url\()?["']([^"']+)["']|url\(\s*["']?([^"')]+)["']?\s*\)/g)) { const s = m[1] || m[2]; edge(resolveSpec(f, s.startsWith(".") ? s : "./" + s) || resolveText(f, s), "css"); }
  if (/\.(html|sh|ps1|py|ya?ml|service|json)$|Caddyfile$/.test(f)) for (const m of text.matchAll(/[\w@.()[\]/-]+\.[a-z0-9]{2,5}\b/gi)) {
    const to = resolveText(f, m[0]);
    if (to && !(/\.json$/.test(f) && CODE.test(to))) edge(to, "path");
  }
  return { f, lines: text.split("\n").length, imports: new Map(), decls: [], byName: new Map(), side: new Map(), cli: new Map(), sideFiles: [...files.keys()], exports: new Map(), stars: [], opaque: true, files, dirs, pkgs: new Set(), said: new Map(), strings: new Set(), sideTexts: [], members: [], es: false };
}

/** The graph, read from the code (or from one kept with --dump). What --without takes away isn't there, and nothing leads to it. */
const G = new Map();
if (KEPT) {
  for (const [f, g] of Object.entries(KEPT.graph)) if (FILES.has(f)) G.set(f, thaw(g));
} else {
  for (const f of T.files) {
    if (CODE.test(f)) G.set(f, facts(f));
    else if (TEXT.test(f) && !/\.md$/.test(f) && !/package-lock\.json$/.test(f)) G.set(f, textFacts(f));
  }
  // A .js file's types beside it, and the other way round: one goes with the other.
  for (const f of T.files) if (/\.d\.ts$/.test(f)) { const js = f.replace(/\.d\.ts$/, ".js"); if (G.has(js)) { G.get(js).files.set(f, "types"); G.get(js).types = f; G.get(f).files.set(js, "types"); } }
}
for (const g of G.values()) for (const to of [...g.files.keys()]) if (!FILES.has(to)) g.files.delete(to);
if (arg("dump")) fs.writeFileSync(arg("dump"), JSON.stringify({ rev: REV, graph: Object.fromEntries([...G].map(([f, g]) => [f, freeze(g)])) }));

function freeze(g) {
  const m = (x) => [...x].map(([k, v]) => [k, v instanceof Set ? [...v] : v]);
  return { ...g, imports: m(g.imports), byName: m(g.byName), side: m(g.side), cli: m(g.cli), exports: m(g.exports), files: m(g.files), said: m(g.said), dirs: [...g.dirs], pkgs: [...g.pkgs], strings: [...g.strings], decls: g.decls.map((d) => ({ ...d, refs: m(d.refs) })) };
}
function thaw(g) {
  const m = (x) => new Map(x), refs = (x) => new Map(x.map(([k, v]) => [k, Array.isArray(v) ? new Set(v) : v]));
  return { ...g, imports: m(g.imports), byName: m(g.byName), side: refs(g.side), cli: refs(g.cli), exports: m(g.exports), files: m(g.files), said: m(g.said), dirs: new Set(g.dirs), pkgs: new Set(g.pkgs), strings: new Set(g.strings), decls: g.decls.map((d) => ({ ...d, refs: refs(d.refs) })) };
}

// ---- who starts code --------------------------------------------------------------------------------------------------------------

/** A page or route that answers 404 in production, whoever asks (the preview service's own pages aren't: PREVIEW_SERVICE). */
const isLab = (f) => CODE.test(f) && !/^src\/app\/api\//.test(f) && /NODE_ENV\s*(!==\s*"development"|===\s*"production")(?![^;\n]*PREVIEW_SERVICE)[^;\n]*(notFound\(\)|404)/.test(read(f));
const NEXT = /^src\/app\/(.*\/)?(page|layout|route|loading|error|global-error|template|not-found|default|opengraph-image|twitter-image|icon\d*|apple-icon\d*|favicon|manifest|robots|sitemap)\.(tsx?|jsx?|png|ico|svg|jpg)$/;
/** A page built apart from Next: a folder of its own beside the app's (src/play, src/front). */
const APART = /^src\/(?!(app|new|lib|components)\/)[^/]+\//;
const BUILDER = "scripts/play/build.js";
const ENTRIES = {
  app: T.files.filter((f) => (NEXT.test(f) && !isLab(f)) || /^src\/(proxy|middleware|instrumentation|instrumentation-client)\.(ts|js)$/.test(f) || /^(next\.config\.ts|postcss\.config\.mjs|public\/sw\.js)$/.test(f)),
  play: T.files.filter((f) => f === BUILDER || f === "scripts/front/live.js" || /^src\/front2\/(yours|kit)\//.test(f) || (APART.test(f) && /^src\/[^/]+\/(main|server)\.tsx?$/.test(f))),
  labs: T.files.filter((f) => NEXT.test(f) && isLab(f)),
  server: T.files.filter((f) => /^scripts\/server\//.test(f) || /^\.github\//.test(f) || /^db\/(migrate|fetch-embedding-model)\.js$/.test(f)),
  tests: T.files.filter((f) => /^tests\/[^/]+\.test\.js$/.test(f)),
  scripts: T.files.filter((f) => /^scripts\//.test(f) && !/^scripts\/server\//.test(f) && f !== BUILDER && (CODE.test(f) || /\.(sh|py|ps1)$/.test(f)) || (/^db\/[^/]+\.js$/.test(f) && /require\.main === module|process\.argv/.test(read(f)))),
  config: T.files.filter((f) => /^(eslint\.config\.mjs|components\.json|\.mcp\.json|package\.json|tsconfig\.json)$/.test(f)),
};
const ORDER = ["app", "play", "server", "labs", "tests", "scripts", "config"];

/** Whether naming a file runs or reads it. A TypeScript file said by its path only (a catalog of screens, a check's own words, the card
 *  hash's list) is text about it: only an import, or jiti, runs one; but the builder bundles the ones of its own pages it names. */
const runs = (to, how, from) => how !== "path" || !/\.(tsx?|jsx)$/.test(to) || (from === BUILDER && APART.test(to));

/** Every file each starter reaches, and through which file (for --why). */
function reach(starts) {
  const from = new Map(starts.map((f) => [f, null]));
  const todo = [...starts];
  while (todo.length) {
    const f = todo.shift(), g = G.get(f);
    if (!g) continue;
    for (const [to, how] of g.files) if (!from.has(to) && runs(to, how, f)) { from.set(to, f); todo.push(to); }
  }
  return from;
}
const REACH = Object.fromEntries(ORDER.map((k) => [k, reach(ENTRIES[k])]));
const whoReaches = (f) => ORDER.filter((k) => REACH[k].has(f));

// ---- pieces inside files ----------------------------------------------------------------------------------------------------------

/** Every top-level piece a starter's files reach, name by name, the way a bundler shakes a tree. Entry files are whole. */
function reachPieces(starts) {
  const seen = new Set(), loadedFiles = new Set(), todo = [];
  const want = (f, name) => { const k = `${f}#${name}`; if (!seen.has(k)) { seen.add(k); todo.push([f, name]); } };
  const takeRefs = (g, m) => {
    for (const [id, props] of m) {
      if (g.byName.has(id)) for (const i of g.byName.get(id)) want(g.f, `@${i}`);
      for (const imp of g.imports.get(id) || []) {
        const t = G.get(imp.to);
        if (!t) { loadedFiles.add(imp.to); continue; }
        if (imp.name === "*" || (imp.name === "default" && !t.exports.has("default")) || (imp.name === "default" && t.whole)) {
          if (props === "*" || t.opaque) want(imp.to, "*"); else for (const p of props) want(imp.to, p);
          if (imp.name === "default" && t.exports.has("default")) want(imp.to, "default");
        } else want(imp.to, imp.name);
      }
    }
  };
  const load = (f) => {
    if (loadedFiles.has(f)) return;
    loadedFiles.add(f);
    const g = G.get(f);
    if (!g) return;
    takeRefs(g, g.side);
    if (starts.includes(f)) takeRefs(g, g.cli);
    for (const s of g.sideFiles) want(s, "*");
    // A file named by its path is run or read whole.
    for (const [to, how] of g.files) if ((how === "path" && runs(to, how, f)) || how === "css") want(to, "*");
    if (g.opaque) { g.decls.forEach((_, i) => want(f, `@${i}`)); for (const s of g.stars) want(s, "*"); }
  };
  for (const f of starts) want(f, "*");
  while (todo.length) {
    const [f, name] = todo.pop(), g = G.get(f);
    load(f);
    if (!g) continue;
    if (name[0] === "@") { takeRefs(g, g.decls[Number(name.slice(1))].refs); continue; }
    // A .js file's own types: the same name's, or its default for the whole of it.
    if (g.types && G.has(g.types)) want(g.types, name === "*" ? "default" : name);
    if (name === "*") { for (const n of g.exports.keys()) want(f, n); for (const s of g.stars) want(s, "*"); if (starts.includes(f)) g.decls.forEach((_, i) => want(f, `@${i}`)); continue; }
    const e = g.exports.get(name);
    if (!e) {
      if (g.stars.length) for (const s of g.stars) want(s, name);
      else if (g.whole && g.byName.has(g.whole)) for (const i of g.byName.get(g.whole)) want(f, `@${i}`);
      else if (g.byName.has(name) && /\.d\.ts$/.test(f)) for (const i of g.byName.get(name)) want(f, `@${i}`);
      continue;
    }
    if (e.piece != null) want(f, `@${e.piece}`);
    else if (e.to) want(e.to, e.name);
    else if (g.byName.has(e.local)) for (const i of g.byName.get(e.local)) want(f, `@${i}`);
    else for (const imp of g.imports.get(e.local) || []) want(imp.to, imp.name);
  }
  return { has: (f, i) => seen.has(`${f}#@${i}`) };
}

/** The methods of a top-level object (`api.addEpisode`) that no piece the app reaches calls by name: file#piece -> its idle methods. An
 *  object handed on whole, indexed, taken apart or read through a namespace counts as all of it used. */
function uncalled(live) {
  const used = new Map();
  const take = (key, props) => { if (props === "*") used.set(key, "*"); else if (used.get(key) !== "*") { const had = used.get(key) || new Set(); for (const p of props) had.add(p); used.set(key, had); } };
  const at = (f, name, props, deep = 0) => {
    const g = G.get(f), e = g?.exports.get(name);
    if (!g || deep > 6) return;
    if (!e) { for (const s of g.stars) at(s, name, props, deep + 1); return; }
    if (e.piece != null) take(`${f}#${e.piece}`, props);
    else if (e.to) at(e.to, e.name, props, deep + 1);
    else if (g.byName.has(e.local)) for (const i of g.byName.get(e.local)) take(`${f}#${i}`, props);
    else for (const imp of g.imports.get(e.local) || []) at(imp.to, imp.name, props, deep + 1);
  };
  for (const g of G.values()) {
    if (!living(g.f)) continue;
    const from = (m, self) => {
      for (const [id, props] of m) {
        for (const i of g.byName.get(id) || []) if (i !== self) take(`${g.f}#${i}`, props); // (a piece says its own name as it's made)
        for (const imp of g.imports.get(id) || []) {
          if (imp.name !== "*") at(imp.to, imp.name, props);
          else for (const n of props === "*" ? G.get(imp.to)?.exports.keys() || [] : props) at(imp.to, n, "*");
        }
      }
    };
    from(g.side); from(g.cli);
    g.decls.forEach((d, i) => { if (live.has(g.f, i)) from(d.refs, i); });
  }
  const idle = new Map(), starts = new Set([...ENTRIES.app, ...ENTRIES.play, ...ENTRIES.server]); // (a starter's own object is its framework's to call)
  for (const g of G.values()) if (living(g.f) && !starts.has(g.f)) g.decls.forEach((d, i) => {
    const key = `${g.f}#${i}`, by = used.get(key);
    if (!d.methods?.length || !live.has(g.f, i) || by === "*") return;
    const no = d.methods.filter((m) => !by?.has(m.name) && !d.methods.some((x) => x !== m && x.calls.includes(m.name)));
    if (no.length) idle.set(key, no);
  });
  return idle;
}

// ---- reports ----------------------------------------------------------------------------------------------------------------------

const out = {};
const pad = (n, w = 6) => String(n).padStart(w);
const living = (f) => ["app", "play", "server"].some((k) => REACH[k].has(f));
const sum = (l, by) => l.reduce((t, x) => t + by(x), 0);

if (arg("why")) {
  const f = arg("why");
  if (!FILES.has(f)) throw new Error(`no file ${f}`);
  for (const k of ORDER) {
    if (!REACH[k].has(f)) continue;
    const way = [f]; for (let at = REACH[k].get(f); at; at = REACH[k].get(at)) way.push(at);
    console.log(`${k}: ${way.reverse().join("\n   -> ")}`);
  }
  if (!whoReaches(f).length) console.log("nobody reaches it");
} else if (arg("who")) {
  const [f, name] = arg("who").split("#");
  for (const g of G.values()) {
    const how = g.files.get(f);
    if (!how) continue;
    const names = [...g.imports.values()].flat().filter((i) => i.to === f).map((i) => i.name);
    if (name && !names.includes(name) && !names.includes("*") && !names.includes("default")) continue;
    console.log(`${(whoReaches(g.f)[0] || "nobody").padEnd(8)} ${how.padEnd(9)} ${g.f}${names.length ? "  { " + [...new Set(names)].join(", ") + " }" : ""}`);
  }
} else if (has("exports")) {
  const min = Number(arg("min", "40"));
  const live = reachPieces([...ENTRIES.app, ...ENTRIES.play, ...ENTRIES.server]);
  const labs = reachPieces(ENTRIES.labs), tests = reachPieces(ENTRIES.tests), scripts = reachPieces([...ENTRIES.scripts, ...ENTRIES.config]);
  const rows = [], whole = [];
  for (const g of G.values()) {
    if (!CODE.test(g.f) || !living(g.f)) continue;
    const dead = [];
    g.decls.forEach((d, i) => { if (!live.has(g.f, i)) dead.push({ f: g.f, line: d.line, lines: d.lines + d.over, name: d.names.join(", ") || "(unnamed)", kind: d.kind, by: [labs.has(g.f, i) && "labs", tests.has(g.f, i) && "tests", scripts.has(g.f, i) && "scripts"].filter(Boolean).join("+") || "nobody" }); });
    // Imported, and nothing of it used (a file that only does something as it loads isn't one).
    if (dead.length && dead.length === g.decls.length && !g.side.size) whole.push({ f: g.f, lines: g.lines, by: [...new Set(dead.map((d) => d.by))].join(", ") });
    rows.push(...dead);
  }
  rows.sort((a, b) => b.lines - a.lines);
  out.exports = rows;
  out.whole = whole;
  for (const r of rows.filter((x) => x.lines >= min)) console.log(`${pad(r.lines)}  ${r.by.padEnd(18)} ${r.f}:${r.line}  ${r.name}  (${r.kind})`);
  if (whole.length) console.log(`\nImported, but nothing in them is used:`);
  for (const w of whole.sort((a, b) => b.lines - a.lines)) console.log(`${pad(w.lines)}  ${w.f}  (${w.by})`);
  console.log(`\n${rows.length} pieces, ${sum(rows, (r) => r.lines)} lines, in living files that the app never reaches (${rows.filter((r) => r.by === "nobody").length} pieces, ${sum(rows.filter((r) => r.by === "nobody"), (r) => r.lines)} lines, nobody at all)`);
} else if (has("members")) {
  const min = Number(arg("min", "15"));
  const alive = [...G.values()].filter((g) => living(g.f));
  const said = new Map();
  const count = (g, into) => { for (const [n, c] of g.said) into.set(n, (into.get(n) || 0) + c); };
  for (const g of alive) count(g, said);
  const words = new Set(alive.flatMap((g) => [...g.strings]));
  const others = new Map(); for (const g of G.values()) if (!living(g.f)) count(g, others);
  const rows = [];
  for (const g of alive) for (const m of g.members) {
    // Said once: its own definition, and nowhere else in the app.
    if (m.lines >= min && !words.has(m.name) && (said.get(m.name) || 0) <= 1) rows.push({ f: g.f, ...m, by: others.get(m.name) ? "tests or scripts say it" : "nobody" });
  }
  rows.sort((a, b) => b.lines - a.lines);
  out.members = rows;
  for (const r of rows) console.log(`${pad(r.lines)}  ${r.f}:${r.line}  ${r.name}  ${r.by}`);
  const idle = [...uncalled(reachPieces([...ENTRIES.app, ...ENTRIES.play, ...ENTRIES.server]))].flatMap(([key, l]) => { const [f, i] = key.split("#"); return l.map((m) => ({ f, on: G.get(f).decls[Number(i)].names[0], name: m.name, line: m.line, lines: m.lines, says: m.texts })); });
  out.idle = idle;
  if (idle.length) console.log(`\nMethods of an object the app uses, that nothing in it calls:`);
  for (const r of idle) console.log(`${pad(r.lines)}  ${r.f}:${r.line}  ${r.on}.${r.name}${r.says.length ? `  ${r.says[0].replace(/\u0001/g, "~")}` : ""}`);
} else if (has("routes")) {
  const routes = T.files.filter((f) => /^src\/app\/.*route\.ts$/.test(f)).map((f) => ({ f, url: "/" + f.replace(/^src\/app\//, "").replace(/\/?route\.ts$/, "").split("/").filter((s) => !/^\(.*\)$/.test(s)).join("/") }));
  const re = (url) => new RegExp("^" + url.split("/").map((s) => (/^\[\[\.\.\./.test(s) ? ".*" : /^\[\.\.\./.test(s) ? ".+" : /^\[/.test(s) ? "[^/]+" : s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("/").replace(/\/\.\*$/, "(/.*)?") + "$");
  for (const r of routes) r.re = re(r.url);
  const callers = new Map(routes.map((r) => [r.f, []]));
  // Every piece of text that reads as an address, its made-up parts ("~") standing for one segment (or part of one). An address put
  // together from a base and an end (`${at}/runs/next`, call("backstage/ask")) counts by its end: at least one fixed word of the route's.
  const fits = (v, w) => v === w || /^\[/.test(w) || (v.includes("~") && v !== "~" && new RegExp("^" + v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/~/g, ".*") + "$").test(w));
  const seenText = (by, s) => {
    for (const m of s.replace(/\u0001/g, "~").matchAll(/(https?:\/\/[^/\s"'`]+)?([\w.~%-]*(?:\/[\w.~%-]+)+)/g)) {
      const segs = m[2].split("/"), whole = segs[0] === "";
      for (const r of routes) {
        const want = r.url.split("/"), all = whole && r.re.test(m[2]);
        let how = all ? "calls" : null;
        if (!how) {
          const tail = segs.filter(Boolean), end = want.slice(-tail.length);
          // The base is a made-up part, or the text starts mid-address (a helper adds the rest).
          const based = !whole || segs[1]?.startsWith("~") || want.length - 1 > tail.length;
          const word = tail.some((v, i) => v === end[i] && v !== "api") && tail.length < want.length;
          if (based && word && tail.every((v, i) => fits(v, end[i]))) how = tail.length === want.length - 1 ? "calls" : "tail";
          // A made-up part where the route has a word of its own (`${base}/question`, `/api/desk/${kind}/${id}`): it could be this one.
          else if (word && tail.every((v, i) => v === "~" || fits(v, end[i]))) how = "maybe";
        }
        if (how) callers.get(r.f).push({ by, how });
      }
    }
  };
  // Who says it: a piece the app reaches (its file), or one nothing reaches, said so: a call from a screen nobody can open keeps no route.
  const live = reachPieces([...ENTRIES.app, ...ENTRIES.play, ...ENTRIES.server]);
  const idle = uncalled(live);
  for (const g of G.values()) {
    if (!CODE.test(g.f)) { if (!/\.json$/.test(g.f)) seenText(g.f, read(g.f)); continue; }
    const by = (i) => (!living(g.f) || live.has(g.f, i) ? g.f : `${g.f} (${g.decls[i].names[0]}, which nothing reaches)`);
    for (const s of g.sideTexts) seenText(g.f, s);
    g.decls.forEach((d, i) => {
      const left = [...d.texts];
      for (const m of idle.get(`${g.f}#${i}`) || []) for (const s of m.texts) { left.splice(left.indexOf(s), 1); seenText(`${g.f} (${d.names[0]}.${m.name}, which nothing calls)`, s); }
      for (const s of left) seenText(by(i), s);
    });
  }
  const rows = routes.map((r) => { const c = callers.get(r.f).filter((x) => x.by !== r.f); const by = (k) => [...new Set(c.filter((x) => x.how === k).map((x) => x.by))]; const calls = by("calls"); const tail = by("tail").filter((x) => !calls.includes(x)); return { f: r.f, url: r.url, lines: linesOf(r.f), calls, tail, maybe: by("maybe").filter((x) => !calls.includes(x) && !tail.includes(x)) }; });
  out.routes = rows;
  const some = (l) => l.slice(0, 6).join(", ") + (l.length > 6 ? ` and ${l.length - 6} more` : "");
  let ends = 0;
  for (const r of rows) {
    const app = r.calls.filter(living), tail = r.tail.filter(living), rest = [...r.calls, ...r.tail].filter((x) => !living(x));
    if (!app.length && tail.length) ends++;
    if ((app.length || tail.length) && !has("all")) continue;
    console.log(`${r.url}  (${r.lines} lines)${app.length ? `\n     app: ${some(app)}` : ""}${tail.length ? `\n     by its end: ${some(tail)}` : ""}${r.maybe.filter(living).length ? `\n     could be, read it: ${some(r.maybe.filter(living))}` : ""}${rest.length ? `\n     outside the app: ${some(rest)}` : ""}`);
  }
  console.log(`\n${ends} more routes are matched only by the end of an address put together from a base ("by its end" under --all): read the ones whose callers look like chance.`);
} else if (has("packages")) {
  const pkg = JSON.parse(read("package.json"));
  const all = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  const rows = all.map((p) => {
    const by = [...G.values()].filter((g) => g.pkgs.has(p) || (/\.css$/.test(g.f) && read(g.f).includes(p)) || [...g.strings].some((s) => s === p || s.startsWith(p + "/") || s.includes(`node_modules/${p}`))).map((g) => g.f);
    return { p, dev: !!pkg.devDependencies?.[p], by, app: by.filter(living).length };
  });
  out.packages = rows;
  for (const r of rows.sort((a, b) => a.by.length - b.by.length)) console.log(`${r.p}${r.dev ? " (dev)" : ""}: ${r.by.length} files, ${r.app} in the app${r.by.length && r.by.length < 6 ? "  " + r.by.join(", ") : ""}`);
} else if (has("public")) {
  const all = [...G.values()].map((g) => read(g.f)).join("\n");
  const rows = T.files.filter((f) => f.startsWith("public/")).map((f) => {
    const url = f.slice(6), base = path.posix.basename(f), stem = base.replace(/\.[^.]+$/, "");
    return { f, how: all.includes(url) ? "by its address" : all.includes(base) ? "by its name" : all.includes(stem) ? "by its name without an ending" : "nobody" };
  });
  out.public = rows;
  const by = {}; for (const r of rows) { const k = `${r.f.split("/").slice(0, 3).join("/")} | ${r.how}`; (by[k] ||= []).push(r.f); }
  for (const [k, l] of Object.entries(by).sort()) console.log(`${pad(l.length)}  ${k}${l.length <= 3 ? "  " + l.join(", ") : ""}`);
} else if (has("css")) {
  const sheets = T.files.filter((f) => /^src\/.*\.css$/.test(f));
  const code = T.files.filter((f) => CODE.test(f) && (/^src\//.test(f) || /^tools\//.test(f) || /^scripts\/(play|dev-test)\//.test(f)));
  const src = code.filter((f) => f.startsWith("src/")).map(read).join("\n"), rest = code.filter((f) => !f.startsWith("src/")).map(read).join("\n");
  const css = sheets.map(read).join("\n");
  const word = (hay, w) => new RegExp(`(^|[^\\w-])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`).test(hay);
  out.css = [];
  for (const f of sheets) {
    const text = read(f).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
    const names = new Map();
    text.split("\n").forEach((l, i) => {
      for (const m of l.replace(/:[^;{]*;/g, ";").matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)) if (!names.has("." + m[1])) names.set("." + m[1], i + 1);
      for (const m of l.matchAll(/@utility\s+([\w-]+)/g)) names.set("." + m[1], i + 1);
      for (const m of l.matchAll(/@keyframes\s+([\w-]+)/g)) names.set("@" + m[1], i + 1);
      for (const m of l.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g)) if (!names.has(m[1])) names.set(m[1], i + 1);
    });
    for (const [n, line] of names) {
      let used;
      if (n[0] === ".") used = word(src, n.slice(1)) ? "src" : word(rest, n.slice(1)) ? "scripts" : null;
      else if (n[0] === "@") used = new RegExp(`(animation(-name)?:[^;]*|[\\s"'\`,_:[(])${n.slice(1)}(?![a-zA-Z0-9-])`).test(css.replace(new RegExp(`@keyframes\\s+${n.slice(1)}`, "g"), "") + src) ? "src" : null;
      else {
        // --color-x is Tailwind's bg-x, text-x...; any token can be read by var().
        const tail = n.replace(/^--(color|text|font|radius|shadow|spacing|ease|animate|breakpoint|container|leading|tracking)-/, "");
        const via = new RegExp(`var\\(\\s*${n}(?![\\w-])`);
        used = via.test(css) || via.test(src) || word(src, n) || (tail !== n && new RegExp(`-${tail}(?![\\w-])`).test(src + css)) ? "src" : null;
      }
      if (used !== "src") out.css.push({ f, line, name: n, by: used || "nobody" });
    }
  }
  for (const r of out.css) console.log(`${r.f}:${r.line}  ${r.name}  ${r.by}`);
} else {
  const group = (f) => whoReaches(f)[0] || "nobody";
  const rows = T.files.filter((f) => G.has(f)).map((f) => ({ f, lines: G.get(f).lines, by: whoReaches(f) }));
  const counts = {};
  for (const r of rows.filter((x) => CODE.test(x.f) || /\.css$/.test(x.f))) { const k = r.by[0] || "nobody"; (counts[k] ||= { files: 0, lines: 0 }).files++; counts[k].lines += r.lines; }
  for (const k of [...ORDER, "nobody"]) if (counts[k]) console.log(`${k.padEnd(8)} ${pad(counts[k].files)} files ${pad(counts[k].lines, 8)} lines`);
  const show = (title, l) => { console.log(`\n${title}: ${l.length} files, ${sum(l, (r) => r.lines)} lines`); for (const r of l.sort((a, b) => b.lines - a.lines)) console.log(`${pad(r.lines)}  ${r.f}`); };
  const code = rows.filter((r) => CODE.test(r.f) || /\.(css|html|json)$/.test(r.f));
  show("Nobody reaches", code.filter((r) => !r.by.length && !/^(docs|public)\//.test(r.f)));
  show("Only tests reach, outside tests/", code.filter((r) => r.by.length === 1 && r.by[0] === "tests" && !/^tests\//.test(r.f)));
  show("Only scripts (and tests) reach, outside scripts/ and tests/", code.filter((r) => r.by.includes("scripts") && !living(r.f) && !/^(scripts|tests|docs)\//.test(r.f)));
  const app = [...G.values()].filter((g) => g.dirs.size && living(g.f));
  console.log("\nFolders the app names (read whole? a person looks):");
  for (const g of app) console.log(`  ${g.f}: ${[...g.dirs].join(", ")}`);
  out.files = rows.map((r) => ({ ...r, group: group(r.f) }));
}
if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(out));
