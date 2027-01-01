// Dev-only: a ballot's own pages (src/new/show/ballot) with no site behind them: the page that's built, bundled as it is, over the server's own answers (lib/server/ballot.ts) on a throwaway database.
// A tenth of the memory of `next dev` and up in seconds, so they can be looked at while there's no room for a server. Nothing round them is here: no show's page, no settings, no Start a game.
//
//   DB=<its address> node scripts/dev-test/ballot-alone.js --port=3291 --season=<id> --fonts=<folder with archivo.woff2 and archivo-italic.woff2>
// then ballot-pages.js against it, by its usual address: scenes fill, ballot, sheets, friend, night, tell, covered, end, send. Who's looking is the session that script makes. Ctrl+C stops it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=").slice(1).join("=");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DB ?? "")) throw new Error("DB is a local throwaway database");
process.env.AUTH_DATABASE_URL = process.env.DB;
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const B = jiti(path.join(root, "src/lib/server/ballot.ts"));
const { pool } = jiti(path.join(root, "src/lib/server/db.ts"));

const ENTRY = `
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BallotGame } from "@/new/show/ballot/page";
import { ToastHost } from "@/new/ui/toast";
import { OutboxHost } from "@/new/outbox";
import { HOME_KEY } from "@/new/data";
const client = new QueryClient();
// (Everybody has the face their id gives them: nobody here has made one.)
client.setQueryData(HOME_KEY, { user: { id: window.ME }, couches: [], shows: [], couchShows: [], people: [], faces: [] });
const [, , season, , league] = location.pathname.split("/");
createRoot(document.getElementById("app")).render(
  <QueryClientProvider client={client}>
    <BallotGame seasonId={season} leagueId={league} couch={window.COUCH} onBack={() => { document.title = "out"; }} onMenu={() => {}} onInvite={() => {}} />
    <ToastHost />
    <OutboxHost who={window.ME} />
  </QueryClientProvider>
);`;
// What Next gives a page, as much of it as these use: where it is, and going somewhere.
const NEXT = {
  "next/navigation": `
import { useSyncExternalStore } from "react";
const ears = new Set(); const tell = () => ears.forEach((f) => f());
for (const k of ["pushState", "replaceState"]) { const was = history[k].bind(history); history[k] = (...a) => { was(...a); queueMicrotask(tell); }; }
addEventListener("popstate", tell);
const at = (f) => { ears.add(f); return () => ears.delete(f); };
let had = location.search, made = new URLSearchParams(had);
const params = () => { if (location.search !== had) { had = location.search; made = new URLSearchParams(had); } return made; };
export const useSearchParams = () => useSyncExternalStore(at, params, params);
export const usePathname = () => useSyncExternalStore(at, () => location.pathname, () => location.pathname);
export const useRouter = () => ({ push: (u) => history.pushState(null, "", u), replace: (u) => history.replaceState(null, "", u), back: () => history.back(), prefetch() {}, refresh() {} });
export const useParams = () => ({}); export const notFound = () => { throw new Error("not found"); }; export const redirect = notFound;`,
  "next/link": `import { createElement } from "react"; export default function Link({ prefetch, replace, scroll, ...p }) { return createElement("a", p); } export const useLinkStatus = () => ({ pending: false });`,
  "next/image": `import { createElement } from "react"; export default function Image({ priority, fill, unoptimized, ...p }) { return createElement("img", p); }`,
  "next/dynamic": `export default () => () => null;`,
};
async function build() {
  const made = await require("esbuild").build({
    stdin: { contents: ENTRY, resolveDir: root, loader: "tsx" }, bundle: true, write: false, outdir: "x", format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") }, logLevel: "error",
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}", "global": "globalThis" }, loader: { ".woff2": "dataurl", ".svg": "dataurl", ".png": "dataurl" },
    plugins: [{ name: "next", setup(b) { b.onResolve({ filter: /^next\// }, (a) => (NEXT[a.path] ? { path: a.path, namespace: "next" } : { path: a.path, namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "next" }, (a) => ({ contents: NEXT[a.path], resolveDir: root })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "export default {}", resolveDir: root })); } }],
  });
  const js = made.outputFiles.find((f) => f.path.endsWith(".js")).text, own = made.outputFiles.filter((f) => f.path.endsWith(".css")).map((f) => f.text).join("\n");
  const from = path.join(root, "src/app/globals.css");
  const src = fs.readFileSync(from, "utf8").replace('@import "tailwindcss";', '@import "tailwindcss" source(none);\n@source "../new/show/ballot";\n@source "../new/ui";').replace(/@import "\.\.\/new\/sports[^;]+;/, "") + fs.readFileSync(path.join(root, "src/app/(new)/new.css"), "utf8").replace(/^@(import|reference)[^;]+;/gm, "");
  const css = await require("postcss")([require("@tailwindcss/postcss")({ optimize: { minify: true } })]).process(src, { from });
  const face = (f, style) => (arg("fonts") ? `@font-face{font-family:Archivo;font-style:${style};font-weight:400 900;font-stretch:62% 125%;font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(arg("fonts"), f)).toString("base64")}) format("woff2")}` : "");
  return { js, css: `${face("archivo.woff2", "normal")}${face("archivo-italic.woff2", "italic")}:root{--font-archivo:Archivo}\n${css.css}\n${own}\n${fs.readFileSync(path.join(root, "src/new/show/ballot/ballot.css"), "utf8")}` };
}
/** Whoever the session on it is. */
async function who(req) {
  const token = decodeURIComponent(/better-auth\.session_token=([^;]+)/.exec(req.headers.cookie ?? "")?.[1] ?? "").split(".")[0];
  const { rows } = await pool.query(`SELECT u.* FROM session s JOIN "user" u ON u.id = s."userId" WHERE s.token = $1`, [token]);
  return rows[0] ?? null;
}
const text = (req) => new Promise((ok) => { let t = ""; req.on("data", (d) => (t += d)); req.on("end", () => ok(t)); });
(async () => {
  let made = await build();
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://localhost"), say = (code, type, body) => { res.writeHead(code, { "content-type": type }); res.end(body); };
    const json = (code, o) => say(code, "application/json", JSON.stringify(o));
    try {
      if (u.pathname === "/_again") { made = await build(); return say(200, "text/plain", "built"); }
      const api = /^\/api\/seasons\/([^/]+)\/(ballot|ballot\/people|chat)$/.exec(u.pathname);
      if (!api) {
        if (u.pathname.startsWith("/api/")) return json(200, {});
        const league = u.pathname.split("/")[4];
        const { rows } = await pool.query("SELECT c.id, c.name FROM leagues l JOIN couches c ON c.id = l.couch_id WHERE l.id::text = $1", [league]);
        return say(200, "text/html", `<!DOCTYPE html><html lang="en" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${made.css}</style></head><body class="nd"><div id="app"></div><script>window.ME=${JSON.stringify((await who(req))?.id ?? "")};window.COUCH=${JSON.stringify(rows[0] ?? null)}</script><script>${made.js.replace(/<\/script/g, "<\\/script")}</script></body></html>`);
      }
      const user = await who(req);
      if (!user) return json(401, { error: "Sign in" });
      const [, season, what] = api, q = u.searchParams;
      if (what === "chat") { await text(req); return json(200, { message: { id: "1" } }); }
      if (what === "ballot/people") { const o = JSON.parse((await text(req)) || "{}"); return json(200, await (req.method === "DELETE" ? B.dropHere(user, season, o.league, o.seat) : B.addHere(user, season, o.league, o.name))); }
      if (req.method === "GET") return json(200, q.has("more") ? await B.nomineeMore(user, season, q.get("league"), q.get("award"), q.get("more")) : q.has("with") ? await B.ballotBeside(user, season, q.get("league"), q.get("with")) : await B.ballotPage(user, season, q.get("league"), null, q.get("for")));
      const body = JSON.parse((await text(req)) || "{}");
      const does = { pick: B.pickAward, won: B.sayAward, open: B.openAward, deserved: B.sayDeserved }[body.do];
      return json(200, await does(user, season, body));
    } catch (e) {
      if (!e.status) console.error(e);
      json(e.status ?? 500, { error: e.message });
    }
  });
  server.listen(Number(arg("port", "3291")), "127.0.0.1", () => console.log(`up: http://localhost:${arg("port", "3291")} (${(made.js.length / 1e6).toFixed(1)} MB, free ${Math.round(os.freemem() / 1e9)} GB)`));
})().catch((e) => { console.error(e); process.exit(1); });
