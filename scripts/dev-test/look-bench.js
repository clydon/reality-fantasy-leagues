/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: this folder's screens as they are on disk, on a built package's data, in about two seconds and 300 MB (the looks pass, 2026-12-24: a dozen
// sessions on one PC, where a build waits an hour for its turn). For looking while a screen is being made; what's shown to anybody is the built app's.
//
//   bash scripts/server/try-release.sh up <package> 3152                 the app this stands on: its session, its writes, its pictures and fonts
//   node scripts/dev-test/look-bench.js [--at=3162] [--app=3152] [--here=notifications,hub]
//
// It bundles the signed-in app's own client code (src/new) with esbuild, Next's router stood in for by the browser's history, its styles by the same
// PostCSS as the build, and serves it at http://127.0.0.1:<at>. A page asked for after a file changed is bundled again. `--here`: reads answered by this
// folder's own route files instead of the package's (HERE, below), on the same local database; every write goes to the package. Sign in there or here:
// a cookie is the machine's, whatever the port (drive.js: BASE=http://127.0.0.1:<at>).
//
// Not the app: no server rendering, no streaming, no service worker, a sport's season not sent on to its league. A local database only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const http = require("http");
const path = require("path");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const AT = Number(arg("at", "3162"));
const APP = Number(arg("app", "3152"));
const ROOT = path.join(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("a local database only");

/** Reads this folder can answer itself: [name, the address, its route file, what's in its brackets]. */
const HERE = [
  ["notifications", /^\/api\/me\/notifications$/, "me/notifications/route.ts", []],
  ["home", /^\/api\/me\/home$/, "me/home/route.ts", []],
  ["hub", /^\/api\/couches\/([^/]+)\/hub$/, "couches/[couchId]/hub/route.ts", ["couchId"]],
  ["plans", /^\/api\/seasons\/([^/]+)\/plans$/, "seasons/[seasonId]/plans/route.ts", ["seasonId"]],
  ["backstage", /^\/api\/seasons\/([^/]+)\/backstage$/, "seasons/[seasonId]/backstage/route.ts", ["seasonId"]],
  ["settings", /^\/api\/seasons\/([^/]+)\/backstage\/settings$/, "seasons/[seasonId]/backstage/settings/route.ts", ["seasonId"]],
  ["board", /^\/api\/seasons\/([^/]+)\/backstage\/game$/, "seasons/[seasonId]/backstage/game/route.ts", ["seasonId"]],
  ["waivers", /^\/api\/seasons\/([^/]+)\/backstage\/waivers$/, "seasons/[seasonId]/backstage/waivers/route.ts", ["seasonId"]],
  ["changes", /^\/api\/seasons\/([^/]+)\/changes$/, "seasons/[seasonId]/changes/route.ts", ["seasonId"]],
  ["pool", /^\/api\/seasons\/([^/]+)\/pool$/, "seasons/[seasonId]/pool/route.ts", ["seasonId"]],
];
const here = HERE.filter(([k]) => arg("here", "").split(",").includes(k));

const ENTRY = `
import { Suspense } from "react";
import { createRoot } from "react-dom/client";
import { usePathname } from "next/navigation";
import { QueryProvider } from "@/new/app/query-provider";
import { MotionProvider } from "@/new/ui/motion";
import { NewShell } from "@/new/shell";
import { SessionProvider } from "@/new/session";
import { CouchSheets } from "@/new/couch/couch-sheets";
import { StartGameSheets } from "@/new/couch/start-game";
import { PlanSheets } from "@/new/couch/watch-plans";
import { BingoSheets } from "@/new/show/bingo";
import { CallSheets } from "@/new/show/calls";
import { QuestionSheets } from "@/new/show/questions";
import { PollSheets } from "@/new/show/polls";
import { EpisodeGifSheets } from "@/new/show/react";
import { TriviaSheets } from "@/new/show/trivia";
import { ShowOptionsHost } from "@/new/settings/show-options";
import { WatchingSheets } from "@/new/watching/sheets";
import { SportsSheets } from "@/new/sports/sheets";
import { HomeScreen } from "@/new/screens/home";
import { YouScreen } from "@/new/settings/you";
import { GamesPage } from "@/new/play/games-page";
import { SpaceFrame, TabScreen } from "@/new/screens/show-space";
import { BackstageScreen } from "@/new/screens/show-pages";
import { GamePageScreen } from "@/new/show/game-page";
import { ScoringScreen } from "@/new/show/scoring";
import { WaiversScreen } from "@/new/show/waivers";
import { SHOW_TABS, isBackstagePage } from "@/new/routes";
import "../../src/app/globals.css";
import "../../src/app/(new)/new.css";

function Page() {
  const [, top, id, tab, more] = usePathname().split("/");
  if (top === "settings") return <YouScreen />;
  if (top === "games") return <GamesPage />;
  if (top === "show" && id) {
    if (SHOW_TABS.includes(tab)) return <SpaceFrame seasonId={id}><TabScreen seasonId={id} tab={tab} /></SpaceFrame>;
    if (tab === "backstage") return <BackstageScreen seasonId={id} page={more && isBackstagePage(more) ? more : undefined} />;
    if (tab === "game") return <GamePageScreen seasonId={id} leagueId={more} />;
    if (tab === "scoring") return <ScoringScreen seasonId={id} />;
    if (tab === "waivers") return <WaiversScreen seasonId={id} />;
  }
  return <HomeScreen />;
}
createRoot(document.getElementById("app")).render(
  <QueryProvider>
    <MotionProvider>
      <NewShell>
        <SessionProvider me={window.__ME__}>
          <Suspense fallback={null}><Page /></Suspense>
          <CouchSheets /><WatchingSheets /><ShowOptionsHost /><SportsSheets /><StartGameSheets /><PlanSheets /><EpisodeGifSheets /><CallSheets /><QuestionSheets /><PollSheets /><BingoSheets /><TriviaSheets />
        </SessionProvider>
      </NewShell>
    </MotionProvider>
  </QueryProvider>
);
`;
/** Next's router, by the browser's own history. */
const NEXT = {
  "next/navigation": `
import { useMemo, useSyncExternalStore } from "react";
const subs = new Set();
const tell = () => subs.forEach((f) => f());
for (const k of ["pushState", "replaceState"]) { const was = history[k]; history[k] = function (...a) { const r = was.apply(this, a); queueMicrotask(tell); return r; }; }
addEventListener("popstate", tell);
const sub = (f) => (subs.add(f), () => subs.delete(f));
export const usePathname = () => useSyncExternalStore(sub, () => location.pathname);
export const useSearchParams = () => { const s = useSyncExternalStore(sub, () => location.search); return useMemo(() => new URLSearchParams(s), [s]); };
export const useParams = () => ({});
export const router = {
  push(to, o) { history.pushState({}, "", to); if (o?.scroll !== false) scrollTo(0, 0); },
  replace(to, o) { history.replaceState(history.state, "", to); if (o?.scroll !== false) scrollTo(0, 0); },
  back: () => history.back(), forward: () => history.forward(), refresh() {}, prefetch() {},
};
export const useRouter = () => router;
export const redirect = (to) => { location.href = to; };
export const notFound = () => { throw new Error("not found"); };`,
  "next/link": `
import { router } from "next/navigation";
export default function Link({ href, replace, scroll, prefetch, onClick, ...p }) {
  return <a {...p} href={href} onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || p.target) return; e.preventDefault(); router[replace ? "replace" : "push"](href, { scroll }); }} />;
}`,
  "next/dynamic": `
import { lazy, Suspense } from "react";
export default function dynamic(load, o = {}) {
  const Part = lazy(() => load().then((m) => ("default" in m ? m : { default: m })));
  const Wait = o.loading;
  return (p) => <Suspense fallback={Wait ? <Wait /> : null}><Part {...p} /></Suspense>;
}`,
};

const compiled = (p) => path.join(ROOT, "node_modules", "next", "dist", "compiled", p);
const plugin = {
  name: "look-bench",
  setup(b) {
    b.onResolve({ filter: /^next\// }, (a) => (NEXT[a.path] ? { path: a.path, namespace: "next" } : null));
    b.onLoad({ filter: /.*/, namespace: "next" }, (a) => ({ contents: NEXT[a.path], loader: "jsx", resolveDir: ROOT }));
    // The app runs on the React that comes with Next (view transitions), not the one in node_modules.
    for (const [at, to] of [["react", "react/index.js"], ["react/jsx-runtime", "react/jsx-runtime.js"], ["react/jsx-dev-runtime", "react/jsx-dev-runtime.js"], ["react-dom", "react-dom/index.js"], ["react-dom/client", "react-dom/client.js"], ["scheduler", "scheduler/index.js"]])
      b.onResolve({ filter: new RegExp(`^${at.replace("/", "\\/")}$`) }, () => ({ path: compiled(to) }));
    b.onResolve({ filter: /^next\/dist\/compiled\// }, (a) => ({ path: require.resolve(a.path, { paths: [ROOT] }) }));
    const postcss = require("postcss");
    const tailwind = require("@tailwindcss/postcss");
    b.onLoad({ filter: /\.css$/ }, async (a) => {
      const css = await fs.promises.readFile(a.path, "utf8");
      const out = await postcss([tailwind({ base: ROOT, optimize: false })]).process(css, { from: a.path, map: false });
      return { contents: out.css, loader: "css", resolveDir: path.dirname(a.path) };
    });
    b.onResolve({ filter: /^(\/|https?:|data:)/ }, (a) => (a.kind === "url-token" ? { path: a.path, external: true } : null));
  },
};

let ctx = null;
let built = { at: 0, js: "", css: "", ms: 0 };
const newest = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((t, e) => Math.max(t, e.isDirectory() ? newest(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).mtimeMs), 0);
let line = Promise.resolve();
/** The bundle as the files are now. */
const bundle = () =>
  (line = line.then(async () => {
    const at = newest(SRC);
    if (built.at === at) return built;
    const from = Date.now();
    ctx ??= await require("esbuild").context({
      stdin: { contents: ENTRY, resolveDir: path.join(ROOT, "scripts", "dev-test"), loader: "tsx", sourcefile: "look-bench-entry.tsx" },
      bundle: true, write: false, outdir: "/look", format: "iife", jsx: "automatic", target: "chrome120", logLevel: "silent", legalComments: "none",
      alias: { "@": SRC }, define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY": '""', "process.env": "{}" }, plugins: [plugin], loader: { ".png": "dataurl", ".svg": "dataurl", ".woff2": "dataurl" },
    });
    const r = await ctx.rebuild();
    const file = (ext) => r.outputFiles.find((f) => f.path.endsWith(ext))?.text ?? "";
    built = { at, js: file(".js"), css: file(".css"), ms: Date.now() - from };
    console.log(`[look-bench] bundled in ${built.ms} ms, ${(built.js.length / 1e6).toFixed(1)} MB`);
    return built;
  }));

/** A read by this folder's own route file; its modules loaded once, and again when a file under src changes. */
let own = { at: 0, jiti: null };
async function answer(req, res, url, [, at, file, names]) {
  const now = newest(path.join(SRC, "lib"));
  if (own.at !== now) own = { at: now, jiti: require("jiti")(__filename, { alias: { "@": SRC, "@db": path.join(ROOT, "db") }, moduleCache: false, fsCache: true }), mods: new Map() };
  if (!own.mods.has(file)) own.mods.set(file, own.jiti(path.join(SRC, "app", "api", file)));
  const mod = own.mods.get(file);
  const got = at.exec(url.pathname).slice(1).map(decodeURIComponent);
  const r = await mod.GET(new Request(url, { headers: { cookie: req.headers.cookie ?? "", host: `127.0.0.1:${APP}` } }), { params: Promise.resolve(Object.fromEntries(names.map((n, i) => [n, got[i]]))) });
  res.writeHead(r.status, { "content-type": "application/json", "x-look": "here" }).end(await r.text());
}
function proxy(req, res) {
  const out = http.request({ host: "127.0.0.1", port: APP, path: req.url, method: req.method, headers: { ...req.headers, host: `127.0.0.1:${APP}`, ...(req.headers.origin ? { origin: `http://127.0.0.1:${APP}` } : {}) } }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  out.on("error", (e) => res.writeHead(502).end(e.message));
  req.pipe(out);
}
/** Who's signed in, as the app's own layout works it out (src/app/(new)/(in)/layout.tsx). */
async function whoIs(cookie) {
  const jiti = require("jiti")(__filename, { alias: { "@": SRC, "@db": path.join(ROOT, "db") } });
  const { auth } = jiti(path.join(SRC, "lib", "auth.ts"));
  const s = await auth.api.getSession({ headers: new Headers({ cookie: cookie ?? "" }) });
  if (!s) return null;
  const face = await jiti(path.join(SRC, "lib", "server", "own-face.ts")).readOwnFace(s.user.id);
  return { id: s.user.id, name: s.user.name || s.user.username || "", isSuperAdmin: s.user.role === "admin", viewingAs: null, impersonating: false, face, hub: face?.hub ?? null };
}
/** The package's own fonts: its @font-face rules, and the names they go by. */
let fonts = null;
async function fontsOf(cookie) {
  if (fonts) return fonts;
  const html = await (await fetch(`http://127.0.0.1:${APP}/settings`, { headers: { cookie: cookie ?? "" } })).text();
  const sheets = [...new Set(html.match(/\/_next\/static\/[\w./-]*\.css/g) ?? [])];
  const css = (await Promise.all(sheets.map((s) => fetch(`http://127.0.0.1:${APP}${s}`).then((r) => r.text()).then((t) => t.replace(/url\((?!["']?(?:\/|data:|https?:))["']?([^"')]+)["']?\)/g, (_, f) => `url(${new URL(f, `http://x${s}`).pathname})`))))).join("\n");
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
  const vars = css.match(/\.[\w-]+__variable\s*\{[^}]*\}|\.__variable_[\w]+\s*\{[^}]*\}/g) ?? [];
  const named = Object.fromEntries((css.match(/--font-(?:archivo|plex-mono):[^;}]+/g) ?? []).map((x) => x.split(/:(.*)/).slice(0, 2)));
  fonts = { css: `${faces.join("\n")}\n:root{${Object.entries(named).map(([k, v]) => `${k}:${v}`).join(";")}}`, n: faces.length + vars.length };
  return fonts;
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${APP}`);
    try {
      if (url.pathname === "/look/app.js") return res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" }).end((await bundle()).js);
      if (url.pathname === "/look/app.css") return res.writeHead(200, { "content-type": "text/css", "cache-control": "no-store" }).end((await bundle()).css);
      // Reads a screen starts together go as one call (src/new/data.ts sendTogether), which would reach the package whole: each on its own here.
      if (here.length && url.pathname === "/api/screen") return res.writeHead(200, { "content-type": "application/json" }).end('{"parts":[],"off":true}');
      const mine = req.method === "GET" && here.find(([, at]) => at.test(url.pathname));
      if (mine) return await answer(req, res, url, mine);
      if (req.method === "GET" && /^\/(home|show|settings|games)(\/|$)/.test(url.pathname) && !/\.\w+$/.test(url.pathname)) {
        const me = await whoIs(req.headers.cookie);
        if (!me) return res.writeHead(302, { location: "/signin" }).end();
        const f = await fontsOf(req.headers.cookie);
        await bundle();
        return res.writeHead(200, { "content-type": "text/html", "cache-control": "no-store" }).end(`<!doctype html><html lang="en" class="dark h-full antialiased"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>look</title><style>${f.css}</style><link rel="stylesheet" href="/look/app.css"></head><body class="min-h-full flex flex-col bg-background"><div id="app"></div><script>window.__ME__=${JSON.stringify(me).replace(/</g, "\\u003c")}</script><script src="/look/app.js"></script></body></html>`);
      }
      proxy(req, res);
    } catch (e) {
      console.error(e);
      const said = [e.message, ...(e.errors ?? []).slice(0, 6).map((x) => `${x.location?.file}:${x.location?.line} ${x.text}`)].join("\n");
      if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain" });
      res.end(said);
    }
  })
  .listen(AT, "127.0.0.1", () => console.log(`[look-bench] http://127.0.0.1:${AT} on the package at ${APP}${here.length ? `, answering ${here.map(([k]) => k).join(", ")} itself` : ""}`));
