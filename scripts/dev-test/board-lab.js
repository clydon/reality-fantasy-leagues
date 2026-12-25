// Dev-only: the board round's pictures (docs/design-round/game-board-shape.md): a game's settings seen at a glance, whatever the game, and the night's game picker; drawn from
// src/new/dev/board-lab with the app's own faces, type and styles. A game's settings are the app's own drawings (src/new/manage/board), on games nobody's made and a couch that isn't.
// No Next, no database, no app server: bundled once, handed out by a small server of its own, shot, closed.
//
//   node scripts/dev-test/board-lab.js check                          each frame drawn once without a browser: what breaks, said
//   node scripts/dev-test/board-lab.js shots [--only=a,b (each with its own: row-out brings row-out-short)] [--w=412 --h=844] [--whole] [--out=.ui-atlas/board/shots]     pictures, and what's cut off or runs together
//   node scripts/dev-test/board-lab.js try                            .ui-atlas/board/try/: the same screens to tap through, whole in one folder to publish (try-files.json lists it)
//   node scripts/dev-test/board-lab.js up [--port=3192]               left up, to look at: /?f=set-league
//
// Needs .ui-atlas/board/world.json (the season's cast; levers-lab-world.js writes it) and the two teams' squares beside it. A browser goes through .session-loop/turn.sh.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { faults } = require("./look-faults");
const HERE = path.join(__dirname, "..", "..");
const OWN = path.join(HERE, ".ui-atlas", "board");
const [cmd = "check", ...args] = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);

const NEXT = {
  "next/navigation": `
    const router = { push() {}, replace() {}, back() {}, forward() {}, refresh() {}, prefetch() {} };
    export const useRouter = () => router; export const usePathname = () => "/"; export const useSearchParams = () => new URLSearchParams(typeof location === "undefined" ? "" : location.search);
    export const useParams = () => ({}); export const useSelectedLayoutSegment = () => null; export const redirect = () => {}; export const notFound = () => { throw new Error("not found"); };`,
  "next/link": `export default function Link({ href, replace, prefetch, scroll, ...p }) { return <a href={href} {...p} />; }`,
  "next/dynamic": `import { lazy, Suspense } from "react"; export default function dynamic(load) { const L = lazy(async () => { const m = await load(); return { default: m.default ?? m }; }); return (p) => <Suspense fallback={null}><L {...p} /></Suspense>; }`,
  "next/image": `export default function Image({ src, alt, ...p }) { return <img src={typeof src === "string" ? src : src.src} alt={alt} {...p} />; }`,
};
const next = {
  name: "next",
  setup(b) {
    b.onResolve({ filter: /^next\/(navigation|link|dynamic|image)$/ }, (a) => ({ path: a.path, namespace: "next" }));
    b.onLoad({ filter: /.*/, namespace: "next" }, (a) => ({ contents: NEXT[a.path], loader: "jsx", resolveDir: HERE }));
    const own = { react: "react", "react/jsx-runtime": "react/jsx-runtime", "react/jsx-dev-runtime": "react/jsx-dev-runtime", "react-dom": "react-dom", "react-dom/client": "react-dom/client", "react-dom/server": "react-dom/server.node", scheduler: "scheduler" };
    b.onResolve({ filter: /^(react|react-dom|scheduler)(\/.*)?$/ }, (a) => (own[a.path] ? { path: require.resolve(`next/dist/compiled/${own[a.path]}`, { paths: [HERE] }) } : null));
    b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: "nocss" }));
    b.onLoad({ filter: /.*/, namespace: "nocss" }, () => ({ contents: "" }));
  },
};
const COMMON = `
  import { useState } from "react";
  import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
  import { MotionConfig } from "motion/react";
  import { SessionProvider } from "@/new/session";
  import { BoardLab, FRAMES } from "@/new/dev/board-lab/lab";
  const me = { id: "z:me", name: "Sam", isSuperAdmin: false, viewingAs: null, impersonating: false, impersonatingUntil: null, face: null, hub: null };
  export function App({ night, f }) {
    const [qc] = useState(() => new QueryClient());
    return <QueryClientProvider client={qc}><MotionConfig reducedMotion="always"><SessionProvider me={me}><BoardLab world={night} f={f} /></SessionProvider></MotionConfig></QueryClientProvider>;
  }`;

const bundle = (contents, more) =>
  require("esbuild").build({
    stdin: { contents, loader: "tsx", resolveDir: HERE }, bundle: true, write: false, jsx: "automatic", logLevel: "error",
    alias: { "@": path.join(HERE, "src"), "@db": path.join(HERE, "db") }, define: { "process.env.NODE_ENV": '"production"' }, loader: { ".js": "jsx", ".json": "json" }, plugins: [next], ...more,
  });

/** Drawn once in node: a name that isn't there, a part missing what it needs. */
async function check() {
  const out = await bundle(`${COMMON}\nimport { renderToString } from "react-dom/server";\nexport const draw = (night, f) => renderToString(<App night={night} f={f} />);\nexport const names = Object.keys(FRAMES);`, { platform: "node", format: "cjs" });
  const file = path.join(OWN, "check.cjs");
  fs.writeFileSync(file, out.outputFiles[0].text);
  const { draw, names } = require(file);
  const night = JSON.parse(fs.readFileSync(path.join(OWN, "world.json"), "utf8"));
  let bad = 0;
  for (const f of names) try { const n = draw(night, f).length; console.log(`${f}: ${n}`); } catch (e) { bad++; console.log(`${f}: BROKE ${String(e.stack ?? e).split("\n").slice(0, 4).join(" | ").slice(0, 500)}`); }
  process.exitCode = bad ? 1 : 0;
  return names;
}

async function build() {
  const js = bundle(`${COMMON}\nimport { createRoot } from "react-dom/client";\nwindow.__frames = Object.keys(FRAMES);\nfetch("/world.json").then((r) => r.json()).then((night) => createRoot(document.getElementById("root")).render(<App night={night} f={new URLSearchParams(location.search).get("f") ?? "set-league"} />));`, { platform: "browser", format: "iife", define: { "process.env.NODE_ENV": '"production"', "process.env": "{}", global: "globalThis" } });
  const read = (f) => fs.readFileSync(f, "utf8").replace(/^@import "(\..*\.css)";\s*$/gm, (_, f2) => read(path.join(path.dirname(f), f2)));
  const from = path.join(HERE, "src", "app", "globals.css");
  const all = [from, path.join(HERE, "src/app/(new)/new.css"), path.join(HERE, "src/new/dev/guests-lab/guests.css"), ...["src/new/sports/midgame/midgame.css", "src/new/sports/field-plays.css"].map((f) => path.join(HERE, f)).filter((f) => fs.existsSync(f))];
  const css = await require("postcss")([require("@tailwindcss/postcss")({ base: HERE })]).process(all.map(read).join("\n"), { from });
  return { js: (await js).outputFiles[0].text, css: `:root{--font-archivo:"Archivo";--font-plex-mono:monospace}\n${css.css}` };
}

const TYPES = { ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".json": "application/json", ".woff2": "font/woff2" };
const FONTS = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block">`;
/** `port`: that one, or (0) whichever's free: two people's labs are often up at once. */
async function serve(asked) {
  const made = await build();
  const server = http.createServer((q, r) => {
    const at = new URL(q.url, "http://127.0.0.1");
    if (at.pathname === "/page.js") return r.writeHead(200, { "content-type": "text/javascript" }).end(made.js);
    if (at.pathname === "/page.css") return r.writeHead(200, { "content-type": "text/css" }).end(made.css);
    if (path.extname(at.pathname)) {
      const name = decodeURIComponent(at.pathname);
      const f = [path.join(OWN, name.replace("/one-room/", "/")), path.join(HERE, "public", name)].find((x) => fs.existsSync(x));
      return f ? (r.writeHead(200, { "content-type": TYPES[path.extname(f)] ?? "application/octet-stream" }), void fs.createReadStream(f).pipe(r)) : r.writeHead(404).end();
    }
    if (at.pathname.startsWith("/api/")) return r.writeHead(404).end("{}");
    r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><html lang="en" class="dark h-full antialiased"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${FONTS}<link rel="stylesheet" href="/page.css"></head><body class="min-h-full"><div id="root" class="nd"></div><script src="/page.js"></script></body></html>`);
  });
  const port = asked || (await require("./listen")(server));
  if (asked) await new Promise((ok, no) => server.once("error", no).listen(port, "127.0.0.1", ok));
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise((ok) => (server.closeAllConnections(), server.close(ok))) };
}

async function shots() {
  const [w, h] = [Number(arg("w", "412")), Number(arg("h", "844"))];
  const only = arg("only", "").split(",").filter(Boolean);
  let names = only.length ? only : await check();
  const whole = args.includes("--whole");
  const out = path.resolve(arg("out", path.join(OWN, "shots")));
  fs.mkdirSync(out, { recursive: true });
  const s = await serve(Number(arg("port", "0")));
  process.env.BASE = s.url;
  const { open } = require("./browser");
  const { page, close } = await open({ width: w, height: h });
  page.on("pageerror", (e) => console.log("  page:", String(e.message ?? e).slice(0, 200)));
  try {
    // (With one come its own others: row-out brings row-out-short.)
    if (only.length) {
      await page.goto(`${s.url}/?f=${only[0]}`, { waitUntil: "load" });
      const all = await page.evaluate(() => window.__frames ?? []);
      names = [...new Set(only.flatMap((o) => [o, ...all.filter((f) => f.startsWith(`${o}-`))]))];
    }
    for (const f of names) {
      await page.goto(`${s.url}/?f=${f}`, { waitUntil: "load" });
      await page.waitForSelector(`[data-ready="${f}"]`, { timeout: 15000 }).catch(() => console.log(`${f}: never came up`));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1300);
      const bad = await page.evaluate(faults);
      await page.screenshot({ path: path.join(out, `${f}.png`), fullPage: whole });
      console.log(`${f}${bad.length ? `: ${bad.slice(0, 6).join(" | ")}` : ""}`);
    }
  } finally {
    await close();
    await s.close();
  }
}

/** The screens to tap through, whole in a folder of their own: nothing they need is anywhere else. */
async function exportTry() {
  const to = path.join(OWN, "try");
  fs.rmSync(to, { recursive: true, force: true });
  const files = [];
  const put = (at, bytes) => (fs.mkdirSync(path.dirname(path.join(to, at)), { recursive: true }), fs.writeFileSync(path.join(to, at), bytes), files.push(at));
  const { css } = await build();
  const js = await bundle(`${COMMON.replace('import { BoardLab, FRAMES } from "@/new/dev/board-lab/lab";', 'import { TryBoard } from "@/new/dev/board-lab/try";').replace("<BoardLab world={night} f={f} />", "<TryBoard world={night} />")}\nimport { createRoot } from "react-dom/client";\nglobalThis.BOARD_TRY = true;\nfetch("world.json").then((r) => r.json()).then((night) => createRoot(document.getElementById("root")).render(<App night={night} f="" />));`, { platform: "browser", format: "iife", define: { "process.env.NODE_ENV": '"production"', "process.env": "{}", global: "globalThis" }, minify: true });
  put("lab.js", js.outputFiles[0].text.replaceAll("/art/faces/", "art/faces/"));
  put("lab.css", css);
  const world = JSON.parse(fs.readFileSync(path.join(OWN, "world.json"), "utf8"));
  const local = (u) => (put(u.slice(1), fs.readFileSync([path.join(OWN, u), path.join(HERE, "public", u)].find((x) => fs.existsSync(x)))), u.slice(1));
  world.art = local(world.art);
  for (const c of world.cast) c.photo = local(c.photo);
  put("world.json", JSON.stringify({ art: world.art, cast: world.cast.map(({ id, name, call, photo, out }) => ({ id, name, call, photo, out })), top: world.top, things: world.things }));
  for (const t of ["min", "det"]) put(`one-room/${t}.png`, fs.readFileSync(path.join(OWN, `${t}.png`)));
  for (const a of ["fox", "bear", "rabbit", "panda", "owl", "robot"]) put(`art/faces/animals-v1/${a}.svg`, fs.readFileSync(path.join(HERE, "public/art/faces/animals-v1", `${a}.svg`)));
  for (const id of [...fs.readFileSync(path.join(HERE, "src/new/dev/board-lab/kit.tsx"), "utf8").matchAll(/\{ id: "(\d+)", last:/g)].map((m) => m[1])) {
    const r = await fetch(`https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/${id}.png&w=420&h=306&cb=1`);
    if (r.ok) put(`nfl/${id}.png`, Buffer.from(await r.arrayBuffer()));
    else console.log(`no picture of ${id}`);
  }
  put("index.html", `<!DOCTYPE html>
<html lang="en" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Start a game and its settings, to tap through</title>
<meta name="claude:search" content="A phone app design to tap through. Start a game: every kind there is as a picture, for a TV show or for football, how long it runs, then the one you tap with its settings as pictures and a Start button; its settings page after that is the same block. A second part is any of 48 games' settings on their own, a third the same wall of pictures at a watch party. Nothing is saved.">
${FONTS.replace("display=block", "display=swap")}<link rel="stylesheet" href="lab.css">
<style>:root{--font-archivo:"Archivo";color-scheme:dark}html,body{height:100%}body{margin:0;background:#06080c;color:#f3f6fb}#root{max-width:460px;margin:0 auto;height:100%;position:relative}</style></head>
<body><div class="nd" id="root"></div><script src="lab.js"></script></body></html>`);
  fs.writeFileSync(path.join(OWN, "try-files.json"), JSON.stringify(files.map((f) => ({ as: f, path: path.join(to, f) }))));
  console.log(`try: ${files.length} files, ${(files.reduce((t, f) => t + fs.statSync(path.join(to, f)).size, 0) / 1e6).toFixed(1)} MB`);
}

(cmd === "try" ? exportTry() : cmd === "check" ? check() : cmd === "shots" ? shots() : serve(Number(arg("port", "3192"))).then((s) => console.log(`up: ${s.url}`))).catch((e) => (console.error(e), process.exit(1)));
