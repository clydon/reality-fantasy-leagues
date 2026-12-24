// Dev-only: the league Games tab's lab (src/new/dev/league-games-lab/) as one still page, with no dev server: the same React and the app's own compiled
// styles, bundled once, for a machine too short of memory to run `next dev` (as scoring-lab-static.js does).
//
//   node scripts/dev-test/league-games-season.js         (once: .ui-atlas/league-games/season.json, the real games)
//   node scripts/dev-test/league-games-static.js         writes .ui-atlas/league-games/lab/{index.html,lab.js,lab.css,season.js}
//   STORY=<its address> node scripts/dev-test/league-games-static.js --try   ...and .ui-atlas/league-games/try/: a page to tap through, its pictures beside it, to publish
//
// Pictures of what's live, all left out where there are none, all in .ui-atlas/league-games/ and all of friend-week-world.js's couch: today's tab for the
// switcher (today.webp), and Home and the Games page cut where the watch along's card goes in (home-top, home-rest, games-top, games-rest .webp, with the
// ground between them in pics.json: { "home": "rgb(...)", "games": "rgb(...)" }).
// Also a module: `const { build, serve } = require("./league-games-static"); const s = await serve(); s.url; s.close()` (league-games-shots.js uses it).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const base = path.join(root, ".ui-atlas", "league-games");
const out = path.join(base, "lab");
const TRY_DIR = path.join(base, "try");

const FONTS = (how) => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=${how}">`;
const MAIN = `import { createRoot } from "react-dom/client"; import { QueryClient, QueryClientProvider } from "@tanstack/react-query"; import { Lab } from "@/new/dev/league-games-lab/lab";
  document.documentElement.classList.add("dark");
  createRoot(document.getElementById("root")).render(<QueryClientProvider client={new QueryClient()}><Lab season={globalThis.__SEASON} today={globalThis.__TODAY} pics={globalThis.__PICS} story={globalThis.__STORY} q={globalThis.__TRY ? {} : Object.fromEntries(new URLSearchParams(location.search))} /></QueryClientProvider>);`;

/** What's there of the pictures of what's live. */
const PICS = ["home-top.webp", "home-rest.webp", "games-top.webp", "games-rest.webp"];
const has = (f) => fs.existsSync(path.join(base, f));
const pics = () => {
  if (![...PICS, "pics.json"].every(has)) return null;
  const ground = JSON.parse(fs.readFileSync(path.join(base, "pics.json"), "utf8"));
  return Object.fromEntries(["home", "games"].map((k) => [k, { over: `${k}-top.webp`, under: `${k}-rest.webp`, ground: ground[k] }]));
};
/** Only what the lab draws: the weeks and nights its couch is on. */
const seasonJs = () => {
  const s = JSON.parse(fs.readFileSync(path.join(base, "season.json"), "utf8"));
  s.nfl.games = s.nfl.games.filter((g) => Number(g.round) <= 16);
  return `globalThis.__SEASON=${JSON.stringify(s)};globalThis.__TODAY=${fs.existsSync(path.join(base, "today.webp")) ? '"today.webp"' : "undefined"};globalThis.__PICS=${JSON.stringify(pics() ?? undefined)};globalThis.__STORY=${JSON.stringify(process.env.STORY || null)};`;
};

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
        contents: `const React = require("react"); const n = () => {}; module.exports = { __esModule: true, default: (p) => React.createElement("a", p), useRouter: () => ({ push: n, replace: n, back: n, prefetch: n }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(), useParams: () => ({}), redirect: n, notFound: n };`,
        resolveDir: root,
      }));
      b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: "nocss" }));
      b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
    },
  };
  const bundle = (outfile, mode) =>
    esbuild.build({
      stdin: { contents: MAIN, loader: "tsx", resolveDir: root },
      bundle: true, outfile, format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
      define: { "process.env.NODE_ENV": `"${mode}"`, "process.env": "{}" }, minify: mode === "production", loader: { ".js": "jsx" }, plugins: [stub], logLevel: "error",
    });
  await bundle(path.join(out, "lab.js"), "development");
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const globals = path.join(root, "src", "app", "globals.css");
  const css = (await postcss([tailwind()]).process(`${read("src/app/globals.css")}\n${read("src/app/(new)/new.css").replace(/^@import .*$/gm, "")}`, { from: globals, to: path.join(out, "lab.css") })).css;
  fs.writeFileSync(path.join(out, "lab.css"), css);
  fs.writeFileSync(path.join(out, "season.js"), seasonJs());
  for (const f of ["today.webp", ...PICS]) if (has(f)) fs.copyFileSync(path.join(base, f), path.join(out, f));
  fs.writeFileSync(
    path.join(out, "index.html"),
    `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Games tab lab</title>
${FONTS("block")}<link rel="stylesheet" href="lab.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="season.js"></script><script src="lab.js"></script></body></html>`
  );
  if (!tryIt) return;

  fs.rmSync(TRY_DIR, { recursive: true, force: true });
  fs.mkdirSync(TRY_DIR, { recursive: true });
  const files = [];
  const put = (at, bytes) => (fs.mkdirSync(path.dirname(path.join(TRY_DIR, at)), { recursive: true }), fs.writeFileSync(path.join(TRY_DIR, at), bytes), files.push(at));
  await bundle(path.join(TRY_DIR, "lab.js"), "production");
  // Everything it draws goes with it, by a path of its own: a published page loads nothing of the app's.
  const js = fs.readFileSync(path.join(TRY_DIR, "lab.js"), "utf8").replaceAll("/art/", "art/");
  put("lab.js", js);
  put("lab.css", css);
  // (Published, the address's own words are the host's, not ours.)
  put("season.js", `${seasonJs()}globalThis.__TRY=true;`);
  const faces = [...new Set([...read("src/new/dev/league-games-lab/couch.ts").matchAll(/face: "([a-z-]+)"/g)].map((m) => m[1])), "penguin", "robot"];
  for (const f of new Set(faces)) put(`art/faces/animals-v1/${f}.svg`, fs.readFileSync(path.join(root, "public", "art", "faces", "animals-v1", `${f}.svg`)));
  for (const f of ["football-night-v1-wide.webp", "event-night-v1-wide.webp"]) put(`art/generated/league/${f}`, fs.readFileSync(path.join(root, "public", "art", "generated", "league", f)));
  for (const f of ["today.webp", ...PICS]) if (has(f)) put(f, fs.readFileSync(path.join(base, f)));
  put(
    "index.html",
    `<!DOCTYPE html>
<html class="dark" lang="en">
<head>
<meta charset="utf-8">
<title>The Games Tab, to Tap Through</title>
<meta name="claude:search" content="A working mock of a sports app's Games tab on a phone, on a made-up group of friends: two menus at the top switch between three ways to make it (and a picture of today's) and between moments such as a Sunday, Thanksgiving, the Super Bowl or hidden scores. A person can open a friend's week, compare picks game by game, pick a week's winners, start a game and go back. Dark, phone width, nothing is saved.">
<meta name="viewport" content="width=device-width, initial-scale=1">
${FONTS("swap")}<link rel="stylesheet" href="lab.css">
<style>:root{--font-archivo:"Archivo";color-scheme:dark}body{margin:0;background:#06080c;color:#f3f6fb}@media (max-width:759px){html:has(.nd){--nd-col:100vw}}</style>
</head>
<body>
<div class="nd" id="root"></div><script src="season.js"></script><script src="lab.js"></script>
</body>
</html>`
  );
  fs.writeFileSync(path.join(TRY_DIR, "files.json"), JSON.stringify(files));
  console.log(`try: ${files.length} files, ${Math.round(files.reduce((n, f) => n + fs.statSync(path.join(TRY_DIR, f)).size, 0) / 1024)} KB`);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
function serve(port = 0, from = out) {
  const server = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    const pub = path.join(root, "public");
    const file = [path.join(from, p === "/" ? "index.html" : p), path.join(pub, p)].find((f) => (f.startsWith(from) || f.startsWith(pub)) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(r);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((d) => (server.closeAllConnections(), server.close(d))) })));
}
module.exports = { build, serve, TRY_DIR };
if (require.main === module)
  build({ tryIt: process.argv.includes("--try") }).then(
    () => console.log(`built ${path.relative(root, out)}`),
    (e) => {
      console.log(e.message);
      process.exit(1);
    }
  );
