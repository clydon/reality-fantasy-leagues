// Dev-only: a game's Scoring page (src/new/show/scoring-page.tsx), the real component on the engine's real sums, looked at with no server:
// for a machine too short of memory to run one. Bundled once with the app's own compiled styles, as scoring-lab-static.js does the drawing.
//
//   node scripts/dev-test/scoring-page-static.js <outDir> [--widths=390,320] [--source=restore_joined] [--only=player,why]
//
// Each case is a league made in memory (never written to any database): a real season's rulebook, cast and accepted results from a local
// copy, through --through (7), and a made-up couch playing it (you, Maya, Dev, and Alex, who runs it); then the server's own way to the
// page (GhostLogic.viewFor, pointGroups, scoring-page.ts scoringPage; gameView for the game beside it). PNGs of the first view and the
// whole page per case and width, in outDir. Changing the points works there too: what a draft would do is worked out by the same functions
// the server uses (scoring-sets.ts), asked over the page's own address; nothing's saved. What it can't show: navigation, the real routes, signing in (check-scoring-page.js does).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const http = require("http");
const path = require("path");
const { Pool } = require("pg");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
const { gameView } = jiti("../../src/lib/game/game-view.ts");
const { scoringPage } = jiti("../../src/lib/game/scoring-page.ts");
const { applyPoints, effectOf, pointChanges, standingsOf } = jiti("../../src/lib/game/scoring-sets.ts");
const { pointGroups } = jiti("../../src/lib/game/formats/rulebook-describe.js");
const S = jiti("../../src/lib/game/state-logic.js");
const { launch } = require("./browser");

const args = process.argv.slice(2);
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const out = args.find((a) => !a.startsWith("--"));
const THROUGH = Number(opt("through", "7"));
const PEOPLE = ["You", "Maya", "Dev", "Alex"];
/** A season as a league: `start` how many start of a team of `each`. */
async function league(pool, { show, n, through = THROUGH, each = 5, start = 3, first = 1 }) {
  const season = (await pool.query("SELECT ss.id, sh.name, sh.backdrop_url, sh.art_url, ss.episode_count FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number = $2", [show, n])).rows[0];
  if (!season) throw new Error(`${show} ${n} isn't in this copy`);
  const book = (await pool.query("SELECT id, version, reader, blocks, compiled, aliases FROM rulebooks WHERE season_id = $1 AND status = 'in_force' LIMIT 1", [season.id])).rows[0];
  const cast = (await pool.query("SELECT name, photo_url, goes_by FROM season_cast WHERE season_id = $1 ORDER BY sort_order, name", [season.id])).rows;
  const rows = (await pool.query("SELECT kind, episode_number e, castaway_name who, event_type t, method, units FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination') AND episode_number <= $2 ORDER BY episode_number, created_at, id", [season.id, through])).rows;
  const gone = rows.filter((r) => r.kind === "elimination");
  const order = [...gone.map((r) => r.who), ...cast.map((c) => c.name).filter((x) => !gone.some((r) => r.who === x))];
  const total = Math.max(season.episode_count ?? 13, through + 3);
  const data = {
    id: "zt", showId: "survivor", showName: season.name, seasonName: `${season.name} ${n}`, episodeCount: total,
    players: PEOPLE.map((name, i) => ({ key: `p${i}`, name, color: "#888" })),
    castaways: cast.map((c, i) => {
      const x = gone.find((r) => r.who === c.name);
      return { key: `k${i}`, name: c.name, placement: order.indexOf(c.name) + 1, photoUrl: c.photo_url, exitEpisode: x?.e ?? total, exitMethod: x?.method || "Winner" };
    }),
  };
  const s = S.migrateLeagueState(JSON.parse(JSON.stringify(buildDemoState(data, "active-roster", through))));
  s.settings.rulebook = { id: book.id, version: book.version, data: book.compiled, reader: book.reader };
  s.settings.eventPoints = {};
  // One team each while there are enough to go round (what a person is worth can differ where teams share them).
  s.settings.ownershipMode = 4 * each <= cast.length ? "exclusive" : "shared";
  s.settings.activeSlots = start;
  s.settings.benchSlots = each - start;
  delete s.settings.game;
  const id = new Map(s.castaways.map((c) => [c.name, c.id]));
  for (const c of cast) if (c.goes_by) s.castaways.find((x) => x.name === c.name).goesBy = c.goes_by;
  for (const e of s.episodes) {
    e.bets = [];
    e.scoringEvents = rows.filter((r) => r.kind === "event" && r.e === e.number && id.has(r.who)).map((r, i) => ({ id: `e${e.number}_${i}`, type: r.t, castawayId: id.get(r.who), ...(Number(r.units) > 1 ? { units: Number(r.units) } : {}) }));
  }
  // A snake, best first, each other team's order turned by one: nobody's best are always their starters.
  const A = S.ActiveRosterLogic;
  const worth = new Map(s.castaways.map((c) => [c.id, 0]));
  for (const e of s.episodes) for (const ev of A.episodeEvents(s, e)) worth.set(ev.castawayId, worth.get(ev.castawayId) + A.eventPoints(s, ev, e.number));
  const best = [...s.castaways].sort((a, b) => worth.get(b.id) - worth.get(a.id) || a.name.localeCompare(b.name));
  const teams = PEOPLE.map(() => []);
  for (let i = 0; i < 4 * each; i++) teams[((Math.floor(i / 4) % 2 ? 3 - (i % 4) : i % 4) + first) % 4].push(best[i % best.length].id);
  for (const c of s.castaways) c.ownerIds = s.players.filter((_, k) => teams[k].includes(c.id)).map((p) => p.id);
  const outAt = (cid) => { const c = s.castaways.find((x) => x.id === cid); return c.status === "eliminated" ? s.episodes.find((e) => e.id === c.exitEpisodeId)?.number ?? 99 : 99; };
  for (const e of s.episodes) e.lineups = Object.fromEntries(s.players.map((p, k) => [p.id, teams[k].slice(k % 2).concat(teams[k].slice(0, k % 2)).filter((x) => outAt(x) >= e.number).slice(0, start)]));
  s.midSeason = { ...(s.midSeason ?? {}), log: [] };
  return { s, book, name: season.name, n, art: season.backdrop_url ?? season.art_url };
}

/** What the points route says of a draft, or of the sets to pick from, for a case (server/game-points.ts, with no database). */
function answer(c, body) {
  const { l, seat, mark } = c.made;
  const at = (s) => {
    const view = S.spanView(S.GhostLogic.viewFor(s, seat, mark));
    const f = S.formatOf(view);
    const groups = pointGroups(l.book.blocks, { compiled: f.data, aliases: l.book.aliases, points: view.settings.eventPoints, ownership: view.settings.ownershipMode, seen: mark ?? Infinity, names: true });
    return { view, read: scoringPage(view, seat, groups, l.book) };
  };
  const drafted = (draft, saved) => {
    const s = JSON.parse(JSON.stringify(c.made.s));
    const wrong = applyPoints(s, draft, saved);
    if (wrong) throw new Error(wrong);
    return at(s);
  };
  const saved = (key) => c.saved?.find((x) => `saved:${x.id}` === key) ?? null;
  if (body) {
    const [was, now] = [at(c.made.s), drafted(body, saved(body.set))];
    return { effect: effectOf(was.view, now.view, seat, { before: was.read.receipts, after: now.read.receipts }) };
  }
  const say = (key) => {
    const { view, read } = key === "own" ? at(c.made.s) : drafted({ set: key, points: {} }, saved(key));
    const mine = seat && read.through ? standingsOf(view).get(seat) : null;
    return { key, counts: read.moments.filter((m) => m.points !== 0).length, ...(mine ?? {}) };
  };
  return { sets: ["own", "show", "nominus", ...(c.saved ?? []).map((x) => `saved:${x.id}`)].map(say), saved: c.saved ?? [] };
}

/** What the page is handed: as the points route and the games read make them, for a seat (null: watching) at a mark. */
function handed(l, { seat = 0, mark = null, role = "member", change = null, name = "Fantasy league", starts = null, saved = null, changed = null } = {}) {
  const s = JSON.parse(JSON.stringify(l.s));
  change?.(s);
  const me = seat === null ? null : s.players[seat].id;
  const view = S.spanView(S.GhostLogic.viewFor(s, me, mark));
  const f = S.formatOf(view);
  const groups = pointGroups(l.book.blocks, { compiled: f.data, aliases: l.book.aliases, points: s.settings.eventPoints, ownership: s.settings.ownershipMode, seen: mark ?? Infinity, names: true });
  const ref = { leagueId: "zt", name, gameType: "active-roster", gameName: "Fantasy league", couchId: "c", solo: null, archived: false, yourRole: seat === null ? null : role, ownPace: false, runnerIds: [s.players[3].id], stageOf: null };
  const g = gameView(ref, s, me, mark, (p) => p, undefined, seat === null ? { marks: new Map(), watcher: true } : undefined);
  const through = view.episodes.filter((e) => S.episodeHasResults(e)).length;
  const show = {
    header: { seasonId: "s", seasonNumber: l.n, show: { name: l.name, artUrl: l.art, kind: "competition" }, episodeCount: s.episodes.length, sportsLeague: null },
    words: { episode: "Episode", episodes: "Episodes", ep: "Ep", names: null, people: "Castaways", peopleTab: "Castaways" }, couch: { id: "c", name: "The couch", members: [] },
    upNext: starts ? { number: g.from, airAt: starts, live: false } : { number: through + 1, airAt: null, live: false }, seenThrough: through,
  };
  return { g, show, art: l.art, scoring: { ...scoringPage(view, me, groups, l.book), ...(changed ? { changed: changed(s, view, me) } : {}) }, saved, made: { l, s, seat: me, mark } };
}

async function build(to) {
  const esbuild = require("esbuild");
  const postcss = require("postcss");
  const tailwind = require("@tailwindcss/postcss");
  fs.mkdirSync(to, { recursive: true });
  const stub = {
    name: "stubs",
    setup(b) {
      b.onResolve({ filter: /^next\/(navigation|link|image|dynamic|font.*)$/ }, (a) => ({ path: a.path, namespace: "stub" }));
      b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({
        contents: `const React = require("react"); const n = () => {}; const none = () => null; module.exports = { __esModule: true, default: ${a.path.endsWith("dynamic") ? "() => none" : `(p) => { const { prefetch, scroll, replace, ...q } = p; return React.createElement("a", q); }`}, useRouter: () => ({ push: n, replace: n, back: n, prefetch: n }), usePathname: () => "/", useSearchParams: () => new URLSearchParams(location.search), useParams: () => ({}), redirect: n, notFound: n };`,
        resolveDir: root,
      }));
      b.onLoad({ filter: /\.css$/ }, () => ({ contents: "", loader: "js" }));
    },
  };
  await esbuild.build({
    stdin: {
      contents: `import { createRoot } from "react-dom/client"; import { QueryClient, QueryClientProvider } from "@tanstack/react-query"; import { ScoringPage } from "@/new/show/scoring-page"; import { ToastHost } from "@/new/ui/toast";
        // Everybody's own face, as the home read has them.
        const faces = (g) => { const q = new QueryClient(); q.setQueryData(["new-design", "home"], { user: { id: "none", name: "" }, couches: [{ id: "c", name: "The couch", members: g.table.map((r) => ({ userId: r.userId ?? r.playerId, name: r.name })) }], games: [], shows: [] }); return q; };
        const q = new URLSearchParams(location.search); const real = window.fetch;
        real("/case/" + q.get("case") + ".json").then((r) => r.json()).then((c) => {
          window.fetch = (u, o) => String(u.url ?? u).includes("/points") && (o?.method === "POST" || String(u.url ?? u).includes("sets=1")) ? real("/case/" + q.get("case") + "/points", { method: "POST", body: o?.body ?? "" }) : String(u.url ?? u).includes("/points") ? (q.get("wait") ? new Promise(() => {}) : q.get("fail") ? Promise.resolve(new Response("{}", { status: 500 })) : Promise.resolve(new Response(JSON.stringify({ scoring: c.scoring }), { headers: { "content-type": "application/json" } }))) : real(u, o);
          createRoot(document.getElementById("root")).render(<QueryClientProvider client={faces(c.g)}><ScoringPage show={c.show} games={[c.g]} art={c.art} /><ToastHost /></QueryClientProvider>);
        });`,
      loader: "tsx", resolveDir: root,
    },
    bundle: true, outfile: path.join(to, "page.js"), format: "iife", jsx: "automatic", alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") },
    define: { "process.env.NODE_ENV": '"development"', "process.env": "{}" }, loader: { ".js": "jsx" }, plugins: [stub], logLevel: "error",
  });
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const globals = path.join(root, "src", "app", "globals.css");
  const css = await postcss([tailwind()]).process(`${read("src/app/globals.css")}\n${read("src/app/(new)/new.css").replace(/^@import .*$/gm, "")}\n${read("src/new/show/scoring-page.css")}`, { from: globals, to: path.join(to, "page.css") });
  fs.writeFileSync(path.join(to, "page.css"), css.css);
  fs.writeFileSync(path.join(to, "index.html"), `<!doctype html><html class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Scoring</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900&display=block"><link rel="stylesheet" href="/page.css"><style>:root{--font-archivo:"Archivo"}</style></head><body><div class="nd" id="root"></div><script src="/page.js"></script></body></html>`);
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp" };
function serve(from, cases = {}) {
  const server = http.createServer(async (q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    if (q.method === "POST") {
      let body = "";
      for await (const x of q) body += x;
      try {
        return r.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(answer(cases[p.split("/")[2]][0], body ? JSON.parse(body) : null)));
      } catch (e) {
        return r.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ error: e.message }));
      }
    }
    const file = [path.join(from, p === "/" ? "index.html" : p), path.join(root, "public", p)].find((f) => (f.startsWith(from) || f.startsWith(path.join(root, "public"))) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(r);
  });
  return new Promise((ok) => server.listen(20000 + Math.floor(Math.random() * 20000), "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((d) => (server.closeAllConnections(), server.close(d))) })));
}

async function main() {
  if (!out) throw new Error("usage: scoring-page-static.js <outDir> [--widths=390,320] [--source=...] [--only=...]");
  const base = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(base)) throw new Error("a local database only");
  const u = new URL(base);
  u.pathname = `/${opt("source", "restore_joined")}`;
  const pool = new Pool({ connectionString: u.toString() });
  const s51 = await league(pool, { show: "survivor", n: 51 });
  const s51ten = await league(pool, { show: "survivor", n: 51, through: 2, each: 10, start: 10 });
  const bd = await league(pool, { show: "below-deck", n: 13, each: 3, start: 2, first: 0 });
  const tr = await league(pool, { show: "the-traitors", n: 5, first: 0 });
  await pool.end();
  const cases = {
    player: [handed(s51), ""],
    why: [handed(s51), "&ep=7"],
    open: [handed(s51), "", "rewardWin"],
    runner: [handed(s51, { role: "commissioner", change: (s) => (s.settings.eventPoints = { idolFound: 4, votedWithMajority: 0 }) }), ""],
    ten: [handed(s51ten, { name: "Big teams" }), "&ep=1"],
    belowdeck: [handed(bd), ""],
    watching: [handed(s51, { seat: null }), ""],
    behind: [handed(s51, { mark: 3 }), "&ep=3"],
    soon: [handed(s51, { mark: 0, starts: "2027-01-08T01:00:00Z" }), ""],
    traitors: [handed(tr), "&ep=7"],
    waiting: [handed(s51), "&wait=1"],
    failed: [handed(s51), "&fail=1"],
    long: [((c) => ((c.show.header.show.name = "The Great International Baking Championship of the World"), c))(handed(s51, { name: "Thursday Night Couch Champions League" })), ""],
  };
  // Changing them (release 2): what somebody taps to get there, one after another.
  const runs = { role: "commissioner" };
  const own = (s) => (s.settings.eventPoints = { idolFound: 4, votedWithMajority: 0 });
  const mom = { id: "00000000-0000-4000-8000-000000000001", name: "Mom rules", base: "nominus", by: "You", mine: true, points: { rewardWin: 1.5, idolFound: 5 } };
  const alex = { id: "00000000-0000-4000-8000-000000000002", name: "Idols only", base: "clear", by: "Alex", mine: false, points: { idolFound: 4 } };
  const plus = '[data-points-step="0.5"]', minus = '[data-points-step="-0.5"]';
  // Alex changed two of them from the show's: what it did is worked out, as the server would (game-points.ts lastChange).
  const was = (s, view, me) => {
    const before = JSON.parse(JSON.stringify(s));
    applyPoints(before, { set: "show", points: {} }, null);
    const old = S.spanView(S.GhostLogic.viewFor(before, me, null));
    return { who: "Alex", at: new Date(Date.now() - 60e3).toISOString(), things: pointChanges(old, view), total: { was: standingsOf(old).get(me).total, now: standingsOf(view).get(me).total } };
  };
  Object.assign(cases, {
    "run-open": [handed(s51, runs), "", "rewardWin"],
    "run-change": [handed(s51, runs), "", "rewardWin", [plus, plus]],
    "run-changed": [handed(s51, runs), "", "rewardWin", [plus, plus, '[data-moment="rewardWin"]']],
    "run-own": [handed(s51, { ...runs, change: own }), ""],
    "run-reset": [handed(s51, { ...runs, change: own }), "", null, ["[data-points-reset]"]],
    "run-sets": [handed(s51, { ...runs, change: own, saved: [mom, alex] }), "", null, ["[data-pick-set]"]],
    "run-nominus": [handed(s51, runs), "", null, ["[data-pick-set]", '[data-set="nominus"]']],
    "run-clear": [handed(s51, runs), "", null, ["[data-pick-set]", "[data-points-clear]"]],
    "run-clear-some": [handed(s51, runs), "", null, ["[data-pick-set]", "[data-points-clear]", "[data-count] >> nth=0", '[data-count="idolFound"]']],
    "run-name": [handed(s51, runs), "", "rewardWin", [plus, "[data-points-name]"]],
    "run-mom": [handed(s51, { ...runs, saved: [mom, alex] }), "", null, ["[data-pick-set]", '[data-saved="Mom rules"] [data-set]']],
    "run-soon": [handed(s51, { ...runs, mark: 0, starts: "2027-01-08T01:00:00Z" }), "", "rewardWin", [plus]],
    // One recaps often leave out, where somebody's given it points ("run-clear" has it in the list of what could score).
    "run-rare": [handed(s51, { ...runs, change: (x) => (x.settings.eventPoints = { learnedOfAdvantage: 2 }) }), "", "learnedOfAdvantage"],
    "run-behind": [handed(s51, { ...runs, mark: 3 }), "", "rewardWin", [plus]],
    "told": [handed(s51, { change: own, changed: was }), "", null, ["[data-points-changed] button"]],
  });
  void minus;
  const lab = path.join(root, ".ui-atlas", "scoring", "page");
  await build(lab);
  fs.mkdirSync(path.join(lab, "case"), { recursive: true });
  fs.mkdirSync(out, { recursive: true });
  for (const [k, [c]] of Object.entries(cases)) fs.writeFileSync(path.join(lab, "case", `${k}.json`), JSON.stringify({ ...c, made: undefined }));
  const srv = await serve(lab, cases);
  const browser = await launch();
  const only = opt("only", "").split(",").filter(Boolean);
  let bad = 0;
  try {
    for (const width of opt("widths", "390").split(",").map(Number)) {
      for (const [k, [, q, open, taps = []]] of Object.entries(cases)) {
        if (only.length && !only.includes(k)) continue;
        const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        const p = await ctx.newPage();
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text().slice(0, 300)));
        await p.goto(`${srv.url}?case=${k}&page=scoring&game=zt${q}`);
        await p.locator(k === "failed" ? "text=Try again" : k === "waiting" ? "[aria-busy]" : "[data-moment]").first().waitFor({ timeout: 20000 });
        if (open) await p.locator(`[data-moment="${open}"]`).click();
        for (const t of taps) await p.locator(t).first().click({ timeout: 8000 });
        await p.evaluate(() => document.fonts.ready);
        await p.waitForLoadState("networkidle").catch(() => undefined);
        await p.waitForTimeout(taps.length ? 1400 : 600);
        await p.screenshot({ path: path.join(out, `${width}-${k}.png`) });
        const tall = await p.evaluate(() => document.querySelector("[role=dialog]").scrollHeight);
        const wide = await p.evaluate(() => { const d = document.querySelector("[role=dialog]"); return d.scrollWidth - d.clientWidth; });
        await p.setViewportSize({ width, height: Math.max(844, tall) });
        await p.waitForTimeout(250);
        await p.screenshot({ path: path.join(out, `${width}-${k}-whole.png`) });
        const wrong = [...errors, ...(wide > 0 ? [`${wide}px too wide`] : [])];
        if (wrong.length) bad++;
        console.log(`${wrong.length ? "FAIL" : "ok  "} ${width} ${k}: ${(tall / 844).toFixed(1)} screens${wrong.length ? `  ${wrong.join(" | ")}` : ""}`);
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
    await srv.close();
  }
  process.exit(bad ? 1 : 0);
}
module.exports = { build, serve, league, handed, answer };
if (require.main === module)
  main().catch((e) => {
    console.log(e.stack || e);
    process.exit(1);
  });
