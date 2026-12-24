// Dev-only: the Scoring round's lab (src/new/dev/scoring-lab/) as one still page, with no dev server: the same React and the app's own
// compiled styles, bundled once, for a machine too short of memory to run `next dev` (2026-12-23).
//
//   node scripts/dev-test/scoring-lab-world.js          (once: .ui-atlas/scoring/world.json)
//   node scripts/dev-test/scoring-lab-static.js         writes .ui-atlas/scoring/lab/{index.html,lab.js,lab.css}
//   node scripts/dev-test/scoring-lab-static.js --try   ...and .ui-atlas/scoring/try/: the same as a page of its own to tap through (a
//                                                       switch for the way, the game and who's looking), its pictures beside it, to publish
//
// Also a module: `const { serve } = require("./scoring-lab-static"); const s = await serve(); s.url; s.close()` answers the page, its
// files and public/ on a port of its own (scoring-lab-shots.js uses it). Next's navigation is stood in for: the lab goes nowhere.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const out = path.join(root, ".ui-atlas", "scoring", "lab");

/** The page to tap through: the lab under a bar that says which way, which game and who's looking. */
const TRY = `import { useState } from "react"; import { createRoot } from "react-dom/client"; import { QueryClient, QueryClientProvider } from "@tanstack/react-query"; import { ScoringLab } from "@/new/dev/scoring-lab/lab";
  const WAYS = [["worth", "By worth"], ["episode", "Your episode"], ["board", "Big numbers"]];
  const GAMES = [["survivor", "Survivor, partway"], ["challenge", "The Challenge, partway"], ["nfl", "An NFL game"], ["dragrace", "Not started yet"], ["pool", "A survival pool"], ["betting", "Betting"], ["last", "Last one standing"]];
  function Try({ worlds }) {
    const [d, setD] = useState("worth"); const [w, setW] = useState("survivor"); const [as, setAs] = useState("runner");
    return <><div className="try-bar"><div role="radiogroup" aria-label="Which way">{WAYS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={d === k} onClick={() => (setD(k), scrollTo(0, 0))}>{l}</button>)}</div>
      <div><select aria-label="Which game" value={w} onChange={(e) => (setW(e.target.value), scrollTo(0, 0))}>{GAMES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <select aria-label="Who's looking" value={as} onChange={(e) => setAs(e.target.value)}><option value="runner">You run it</option><option value="player">You just play</option></select></div></div>
      <ScoringLab key={d + w + as} worlds={worlds} q={{ d, w, as: w === "dragrace" ? "start" : as }} /></>;
  }
  document.documentElement.classList.add("dark");
  fetch("world.json").then((r) => r.json()).then((worlds) => createRoot(document.getElementById("root")).render(<QueryClientProvider client={new QueryClient()}><Try worlds={worlds} /></QueryClientProvider>));`;

async function build({ tryIt = false } = {}) {
  const esbuild = require("esbuild");
  const postcss = require("postcss");
  const tailwind = require("@tailwindcss/postcss");
  fs.mkdirSync(out, { recursive: true });
  const stub = {
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /^next\/(navigation|link|image|font.*)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({
        contents: `const React = require("react"); const n = () => {}; module.exports = { __esModule: true, default: (p) => React.createElement("a", p), useRouter: () => ({ push: n, replace: n, back: n, prefetch: n }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(location.search), useParams: () => ({}), redirect: n, notFound: n };`,
        resolveDir: root,
      }));
      b.onResolve({ filter: /scoring\.css$/ }, (a) => ({ path: a.path, namespace: "nocss" }));
      b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
    },
  };
  const bundle = (contents, outfile) => esbuild.build({
    stdin: { contents, loader: "tsx", resolveDir: root },
    bundle: true, outfile, format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, minify: true, loader: { ".js": "jsx" }, plugins: [stub], logLevel: "error",
  });
  await esbuild.build({
    stdin: {
      contents: `import { createRoot } from "react-dom/client"; import { QueryClient, QueryClientProvider } from "@tanstack/react-query"; import { ScoringLab } from "@/new/dev/scoring-lab/lab";
        fetch("world.json").then((r) => r.json()).then((worlds) => createRoot(document.getElementById("root")).render(<QueryClientProvider client={new QueryClient()}><ScoringLab worlds={worlds} q={Object.fromEntries(new URLSearchParams(location.search))} /></QueryClientProvider>));`,
      loader: "tsx",
      resolveDir: root,
    },
    bundle: true, outfile: path.join(out, "lab.js"), format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
    define: { "process.env.NODE_ENV": '"development"', "process.env": "{}" }, loader: { ".js": "jsx" }, plugins: [stub], logLevel: "error",
  });
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const globals = path.join(root, "src", "app", "globals.css");
  const css = await postcss([tailwind()]).process(`${fs.readFileSync(globals, "utf8")}\n${read("src/app/(new)/new.css")}\n${read("src/new/dev/scoring-lab/scoring.css")}`, { from: globals, to: path.join(out, "lab.css") });
  fs.writeFileSync(path.join(out, "lab.css"), css.css);
  fs.copyFileSync(path.join(root, ".ui-atlas", "scoring", "world.json"), path.join(out, "world.json"));
  if (tryIt) await exportTry(bundle, css.css);
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Scoring lab</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block"><link rel="stylesheet" href="lab.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="lab.js"></script></body></html>`
  );
}

const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=swap">';
async function exportTry(bundle, css) {
  const to = path.join(root, ".ui-atlas", "scoring", "try");
  fs.rmSync(to, { recursive: true, force: true });
  fs.mkdirSync(to, { recursive: true });
  const files = ["lab.js", "lab.css", "world.json"];
  await bundle(TRY, path.join(to, "lab.js"));
  fs.writeFileSync(path.join(to, "lab.js"), fs.readFileSync(path.join(to, "lab.js"), "utf8").replaceAll("/art/faces/", "art/faces/"));
  fs.writeFileSync(path.join(to, "lab.css"), css);
  // Its pictures go with it: the repo's own beside it, and the league's headshots brought down (a published page loads nothing from outside).
  const worlds = JSON.parse(fs.readFileSync(path.join(root, ".ui-atlas", "scoring", "world.json"), "utf8"));
  const keep = (at, bytes) => {
    fs.mkdirSync(path.dirname(path.join(to, at)), { recursive: true });
    fs.writeFileSync(path.join(to, at), bytes);
    if (!files.includes(at)) files.push(at);
    return at;
  };
  const local = (u) => keep(u.slice(1), fs.readFileSync(path.join(root, "public", u)));
  for (const w of Object.values(worlds)) {
    if (w.art) w.art = local(w.art);
    for (const p of w.people) local(`/art/faces/animals-v1/${p.face}.svg`);
    for (const c of w.cast) {
      if (!c.photo) continue;
      if (c.photo.startsWith("/")) c.photo = local(c.photo);
      else {
        const r = w.drafted?.includes(c.id) || w.moments.some((m) => m.did.some((d) => d.who === c.id)) ? await fetch(c.photo).catch(() => null) : null;
        c.photo = r?.ok ? keep(`nfl/${c.id}.png`, Buffer.from(await r.arrayBuffer())) : null;
      }
    }
  }
  fs.writeFileSync(path.join(to, "world.json"), JSON.stringify(worlds));
  fs.writeFileSync(path.join(to, "index.html"), `<title>Scoring, to Tap Through</title>
${FONTS}<link rel="stylesheet" href="lab.css">
<style>:root{--font-archivo:"Archivo";color-scheme:dark}body{background:#06080c;color:#f3f6fb}
.try-bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:40;display:grid;gap:6px;padding:8px 10px;background:#080a10;border-bottom:1px solid #212839;font:700 13px Archivo,system-ui,sans-serif}
.try-bar>div{display:flex;gap:6px}.try-bar button,.try-bar select{flex:1;min-width:0;height:38px;border-radius:3px;background:#131824;color:#9aa4b8;font:inherit;border:0;padding:0 6px}
.try-bar button[aria-checked=true]{background:#2f3440;color:#f3f6fb;box-shadow:inset 0 2px 0 #f3f6fb}</style>
<div class="nd" id="root"></div><script src="lab.js"></script>`);
  fs.writeFileSync(path.join(to, "files.json"), JSON.stringify(files));
  console.log(`try: ${files.length} files`);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png" };
function serve(port = 0, from = out) {
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    const file = [path.join(from, p === "/" ? "index.html" : p), path.join(root, "public", p)].find((f) => (f.startsWith(from) || f.startsWith(path.join(root, "public"))) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(r);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((d) => (server.closeAllConnections(), server.close(d))) })));
}
module.exports = { build, serve };
if (require.main === module)
  build({ tryIt: process.argv.includes("--try") }).then(
    () => console.log(`built ${path.relative(root, out)}`),
    (e) => {
      console.log(e.message);
      process.exit(1);
    }
  );
