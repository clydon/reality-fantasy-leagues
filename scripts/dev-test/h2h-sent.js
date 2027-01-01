/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: what a phone is really sent about a head to head league before a lineup locks (docs/design-round/h2h-spec.md): nothing that tells who anybody else
// has started. Needs the league `h2h-world.js up` makes and a server on that database:
//
//   BASE=http://localhost:<port> node scripts/dev-test/h2h-sent.js --db=restore_<name> [--behind=3] [--list] [--pages=tonight,games,game] [--quick]
//
// It opens the league's pages as somebody up to date and as somebody behind, writes down every address they ask for (--list prints them), and asks for each one again
// with two different lineups saved for everybody else, in every episode that person hasn't watched. Whatever differs between the two was told to that phone: it fails and says where.
// --quick: without the browser, only the addresses it names itself. (Each is read twice with the first lineup, so a clock or a count that moves by itself isn't taken for one.) The league, the marks and the session it makes are put back.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { Client } = require("pg");
const { open, BASE } = require("./browser");
const { marksOf } = require("./h2h-marks");
const StateLogic = require("../../src/lib/game/state-logic.js");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname) || !/^restore_\w+$/.test(arg("db"))) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${arg("db")}`;
const w = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", ".ui-atlas", "h2h-lab", "world.json"), "utf8"));
const BEHIND = Number(arg("behind", "3"));

/** The couch's points for taking part count that somebody moved, never who they moved: these two lineups aren't the same number of moves. */
const COUNTS = [[/^\/api\/couches\/[^/]+\/hub/, /^\.(rankings|you)\b/], [/^\/api\/(me\/home|screen)/, /\brankings\b/]];
/** Every place two reads differ, as its path. */
function differs(a, b, at = "", out = new Set()) {
  if (a === b) return out;
  if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differs(a[k], b[k], `${at}.${k}`, out);
    return out;
  }
  return out.add(at || "(all of it)");
}
/** A page's own words come with its data in them: who of the cast and the league is named in it, in order. */
const read = (text) => { try { return JSON.parse(text); } catch { return { ids: text.match(/\b[pc]_[a-z0-9]{5,}/g) ?? [] }; } };

(async () => {
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  const q = async (sql, p) => (await db.query(sql, p)).rows;
  let was = (await q("SELECT state FROM leagues WHERE id = $1", [w.league]))[0].state;
  const { members, set: mark } = await marksOf(q, w);
  const other = members.find((m) => m.id !== w.user);
  const token = crypto.randomBytes(24).toString("hex"), session = crypto.randomUUID();
  const save = (state) => q("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [w.league, state]);
  /** Everybody else's lineups in every episode `me` hasn't watched, whether or not they have: `k`'s choice of who they have and is still in, the first few or the last: as
   *  many either way, so neither's short of anybody (whether somebody's set is theirs to be told, as "Lineup not set yet"; who isn't). */
  const captains = StateLogic.ActiveRosterLogic.captainTimes(StateLogic.migrateLeagueState(structuredClone(was))) > 0;
  const chosen = (me, k) => {
    const s = structuredClone(was);
    let moved = 0;
    const seen = me.id === other.id ? BEHIND : me.seen;
    const then = StateLogic.GhostLogic.viewFor(was, me.seat, seen).castaways;
    for (const e of s.episodes)
      for (const p of s.players) {
        if (p.id === me.seat) continue;
        if (e.number <= seen) continue;
        const l = e.lineups?.[p.id];
        if (!l?.length) continue;
        const held = then.filter((c) => c.status === "active" && c.ownerIds?.includes(p.id)).map((c) => c.id);
        const next = k ? [...held].reverse().slice(0, l.length) : held.slice(0, l.length);
        if (JSON.stringify(next) !== JSON.stringify(l) || !k) { e.lineups[p.id] = next; moved++; }
        // (Their captain's as much a secret: somebody the other lineup hasn't got.)
        if (captains) (e.captains ??= {})[p.id] = next[next.length - 1];
      }
    return { s, moved };
  };
  const ask = async (cookie, u) => {
    const r = await fetch(`${BASE}${u}`, { headers: { cookie, accept: u.startsWith("/api/") ? "application/json" : "text/html" }, redirect: "manual" });
    return { status: r.status, body: read(await r.text()) };
  };
  let bad = 0;
  const quick = process.argv.includes("--quick");
  const browser = quick ? null : await open({ width: 412, height: 760 });
  try {
    await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [session, token, other.id]);
    const theirs = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    const show = `/show/${w.seasonId}`, game = `${show}/game/${w.league}`;
    const walks = { tonight: [`${show}/tonight`], games: [`${show}/games`], game: [game, `${game}?tab=matchup`, `${game}?tab=mine`, `${game}?tab=standings`], home: ["/"], chat: [`${show}/chat`] };
    const pages = (arg("pages") ? arg("pages").split(",") : Object.keys(walks)).flatMap((k) => walks[k]);
    for (const [who, me, cookie] of [["up to date", members.find((m) => m.id === w.user), w.cookie], [`behind, at Episode ${BEHIND}`, other, theirs]]) {
      if (me.id === other.id) {
        await mark(other.id, BEHIND);
        was = (await q("SELECT state FROM leagues WHERE id = $1", [w.league]))[0].state;
      }
      const asked = new Set(quick ? [] : pages);
      // What nothing on these pages asks for, and a phone still could.
      const season = `/api/seasons/${w.seasonId}`;
      const at = me.id === other.id ? BEHIND : me.seen;
      for (const n of [at + 1, at + 2]) asked.add(`${season}/matchups?game=${w.league}&ep=${n}&couch=${w.couch}`);
      for (const u of [`watch/${at + 1}?couch=${w.couch}&at=0&rv=-`, `watch/${at + 1}/locks?couch=${w.couch}`]) asked.add(`${season}/${u}`);
      for (const u of ["games", `games?only=${w.league}`, `games?only=${w.league}&ahead=blind`, "backstage", `backstage/rules?league=${w.league}`, "changes", "fill", "replacements", "episodes", "roster", "archive", "counts", "notifications"]) asked.add(`${season}/${u}${u.includes("?") ? "&" : "?"}couch=${w.couch}`);
      for (const u of [`couches/${w.couch}/games`, `couches/${w.couch}/games/${w.league}`, `couches/${w.couch}/hub`, `couches/${w.couch}/now`, `couches/${w.couch}/chat`, "me", "me/home", "kept-app"]) asked.add(`/api/${u}`);
      if (browser) {
      const ctx = browser.page.context();
      await ctx.clearCookies();
      await ctx.addCookies([{ name: cookie.slice(0, cookie.indexOf("=")), value: cookie.slice(cookie.indexOf("=") + 1), url: BASE }, { name: "gys_tour", value: "off", url: BASE }]);
      const on = (r) => { const u = new URL(r.url()); if (r.method() === "GET" && u.origin === new URL(BASE).origin && u.pathname.startsWith("/api/") && !/stream|\/auth\//.test(u.pathname)) asked.add(u.pathname + u.search); };
      browser.page.on("request", on);
      for (const p of pages) {
        await browser.page.goto(`${BASE}${p}`, { waitUntil: "load", timeout: 180000 });
        await browser.quiet(900, 40000);
      }
      browser.page.off("request", on);
      }
      const [a, b] = [chosen(me, 0), chosen(me, 1)];
      const far = JSON.stringify(a.s) !== JSON.stringify(b.s);
      if (!far) { console.log(`${who}: the two lineups are the same, so this proves nothing`); bad++; }
      const reads = [];
      for (const s of [a.s, a.s, b.s]) { await save(s); const m = new Map(); for (const u of asked) m.set(u, await ask(cookie, u)); reads.push(m); }
      let told = 0;
      for (const u of asked) {
        const [x, again, y] = reads.map((m) => m.get(u));
        const own = differs(x.body, again.body);
        const at = [...differs(x.body, y.body)].filter((p) => !own.has(p) && !COUNTS.some(([url, place]) => url.test(u) && place.test(p)));
        if (process.argv.includes("--list")) console.log(`  ${x.status} ${u}`);
        if (at.length || x.status !== y.status) { told++; console.log(`  TOLD ${u}\n    ${at.slice(0, 8).join("\n    ")}`); }
      }
      bad += told;
      const ok = [...reads[0].values()].filter((r) => r.status === 200).length;
      console.log(`${who}: ${asked.size} addresses, ${ok} answered; ${b.moved} lineups changed${captains ? ", their captains too" : ""}; ${told ? `${told} told` : "nothing told"}`);
    }
  } finally {
    await save(was);
    await mark(other.id, other.seen);
    await q("DELETE FROM session WHERE id = $1", [session]);
    await db.end();
    await browser?.close();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
