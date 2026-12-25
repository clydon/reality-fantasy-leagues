// Dev-only: the levers round's lab (src/new/dev/levers-lab/: somebody's out, pick someone new; a game's rules and every setting) as one still page, with no dev
// server: the same React and the app's own compiled styles, bundled once, for a machine too short of memory to run `next dev` (as scoring-lab-static.js does).
//
//   node scripts/dev-test/levers-lab-world.js          (once: .ui-atlas/levers/world.json and the show's picture)
//   node scripts/dev-test/levers-lab-static.js         writes .ui-atlas/levers/lab/{index.html,lab.js,lab.css}
//   node scripts/dev-test/levers-lab-static.js --try   ...and .ui-atlas/levers/try/: a page to tap through (try.tsx), its pictures beside it, to publish, with
//                                                      its list of files for publish_files in .ui-atlas/levers/try-files.json
//
// Also a module: `const { build, serve } = require("./levers-lab-static"); const s = await serve(); s.url; s.close()` answers the page, its files and public/ on
// a port of its own (levers-lab-shots.js uses it). Next's navigation is stood in for: the lab goes nowhere.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const base = path.join(root, ".ui-atlas", "levers");
const out = path.join(base, "lab");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

const NAV = `const React = require("react"); const n = () => {}; module.exports = { __esModule: true, default: (p) => { const { prefetch, ...rest } = p; return React.createElement("a", rest); }, useRouter: () => ({ push: n, replace: n, back: n, prefetch: n }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(location.search), useParams: () => ({}), redirect: n, notFound: n };`;

const LAB = `import { createRoot } from "react-dom/client"; import { LeversLab } from "@/new/dev/levers-lab/lab";
  document.documentElement.classList.add("dark");
  fetch("world.json").then((r) => r.json()).then((world) => createRoot(document.getElementById("root")).render(<LeversLab world={world} q={Object.fromEntries(new URLSearchParams(location.search))} />));`;
const TRY = `import { createRoot } from "react-dom/client"; import { TryLevers } from "@/new/dev/levers-lab/try";
  document.documentElement.classList.add("dark");
  fetch("world.json").then((r) => r.json()).then((world) => createRoot(document.getElementById("root")).render(<TryLevers world={world} />));`;
const FONTS = (how) => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=${how}">`;

/** One page's script. `plain`: a sheet leaves the browser's history alone (a published page sits in somebody else's). */
async function bundle(contents, outfile, { plain = false } = {}) {
  const esbuild = require("esbuild");
  const stubs = {
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /^next\/(navigation|link|image|font.*)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: NAV, resolveDir: root }));
      b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: "nocss" }));
      b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
      if (plain) {
        b.onResolve({ filter: /\/sheet-history$/ }, (a) => ({ path: a.path, namespace: "nohistory" }));
        b.onLoad({ filter: /.*/, namespace: "nohistory" }, () => ({ contents: "export const useSheetHistory = () => {}; export const leaveThroughSheets = () => 0; export const navigating = () => {}; export const sheetsAbove = () => 0;" }));
      }
    },
  };
  await esbuild.build({
    stdin: { contents, loader: "tsx", resolveDir: root },
    bundle: true, outfile, format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, minify: true, loader: { ".js": "jsx" }, plugins: [stubs], logLevel: "error",
  });
}

/** The page to tap through, whole in a folder of its own: nothing it needs is anywhere else. */
function exportTry(css) {
  const to = path.join(base, "try");
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  const files = [];
  const put = (at, bytes) => {
    fs.mkdirSync(path.dirname(path.join(to, at)), { recursive: true });
    fs.writeFileSync(path.join(to, at), bytes);
    if (!files.includes(at)) files.push(at);
  };
  return bundle(TRY, path.join(to, "lab.js"), { plain: true }).then(() => {
    const js = fs.readFileSync(path.join(to, "lab.js"), "utf8").replaceAll("/art/faces/", "art/faces/");
    put("lab.js", js);
    put("lab.css", css);
    // Its pictures go with it: the cast's, the players', the show's own and the five friends' faces.
    const world = JSON.parse(fs.readFileSync(path.join(base, "world.json"), "utf8"));
    const local = (u) => {
      const from = u.startsWith("/levers/") ? path.join(base, u.slice(8)) : path.join(root, "public", u);
      const at = u.slice(1);
      put(at, fs.readFileSync(from));
      return at;
    };
    world.art = local(world.art);
    for (const c of world.cast) c.photo = local(c.photo);
    for (const x of world.nfl) x.photo = local(x.photo);
    for (const f of ["fox", "bear", "rabbit", "panda", "owl", "robot"]) if (fs.existsSync(path.join(root, "public", "art", "faces", "animals-v1", `${f}.svg`))) local(`/art/faces/animals-v1/${f}.svg`);
    put("world.json", JSON.stringify(world));
    put(
      "index.html",
      `<!DOCTYPE html>
<html lang="en" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Somebody's out, to tap through</title>
<meta name="claude:search" content="A phone app design to tap through: when somebody on your fantasy team is voted out you pick someone new from faces, and a game's settings page is the game in sentences you can change. A menu at the top chooses whose phone it is. Nothing is saved.">
${FONTS("swap")}<link rel="stylesheet" href="lab.css">
<style>:root{--font-archivo:"Archivo";color-scheme:dark}body{margin:0;background:#06080c;color:#f3f6fb}
/* The bar that says whose phone this is; every screen the app would draw full height starts under it. */
.lv-bar{position:fixed;inset:0 0 auto;z-index:120;display:flex;align-items:center;gap:10px;height:52px;padding:0 12px;background:#1e2534;font:600 14px Archivo,system-ui,sans-serif}
.lv-bar label{flex:none;color:#aab3c6}.lv-bar select{flex:1;min-width:0;height:40px;max-width:420px;border:0;border-radius:3px;background:#0b0e15;color:#f3f6fb;font:inherit;font-size:16px;padding:0 10px}
.fixed.inset-y-0{top:52px}[data-levers-lab]{padding-top:52px}</style></head>
<body><div class="nd" id="root"></div><script src="lab.js"></script></body></html>`
    );
    fs.writeFileSync(path.join(base, "try-files.json"), JSON.stringify(files.map((f) => ({ as: f, path: path.join(to, f) })), null, 1));
    console.log(`try: ${files.length} files, ${(files.reduce((t, f) => t + fs.statSync(path.join(to, f)).size, 0) / 1e6).toFixed(1)} MB`);
  });
}

async function build({ css = true, tryIt = false } = {}) {
  fs.mkdirSync(out, { recursive: true });
  await bundle(LAB, path.join(out, "lab.js"));
  if (css) {
    const postcss = require("postcss");
    const tailwind = require("@tailwindcss/postcss");
    const globals = path.join(root, "src", "app", "globals.css");
    const done = await postcss([tailwind()]).process(`${fs.readFileSync(globals, "utf8")}\n${read("src/app/(new)/new.css").replace(/@import\s+"([^"]+)";?/g, (_, f) => read(path.join("src/app/(new)", f)))}`, { from: globals, to: path.join(out, "lab.css") });
    fs.writeFileSync(path.join(out, "lab.css"), done.css);
  }
  if (tryIt) await exportTry(fs.readFileSync(path.join(out, "lab.css"), "utf8"));
  fs.copyFileSync(path.join(base, "world.json"), path.join(out, "world.json"));
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Levers lab</title>
${FONTS("block")}<link rel="stylesheet" href="lab.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="lab.js"></script></body></html>`
  );
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
/** The lab (or the page to tap through: `from`), public/, and the round's own pictures (/levers/...). */
function serve(port = 0, from = out) {
  const roots = [from, path.join(root, "public")];
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    const at = p.startsWith("/levers/") ? [path.join(base, p.slice(8))] : roots.map((d) => path.join(d, p === "/" ? "index.html" : p));
    const file = at.find((f) => (f.startsWith(base) || f.startsWith(roots[1])) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(r);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((d) => (server.closeAllConnections(), server.close(d))) })));
}
module.exports = { build, serve, TRY_DIR: path.join(base, "try") };
if (require.main === module)
  build({ css: !process.argv.includes("--js"), tryIt: process.argv.includes("--try") }).then(
    () => console.log(`built ${path.relative(root, out)}`),
    (e) => {
      console.log(e.message);
      process.exit(1);
    }
  );
