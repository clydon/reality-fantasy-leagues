// Dev-only check, in a real phone-sized browser: one person's own clock on a game that's on now, walked as they'd walk it, on a recorded
// game replayed as if live (sport-live-fixture.js: the ZT 49ers and Cardinals). Every screen that lists the game is read at each step: Home
// (nobody here follows either team, so its league is the channel, the poster and the line), the Games page and the sheet under it (what else is on), the whole sheet of your games (Home at ?page=break), the league's
// schedule card, the matchup's own page and a Squares game's. The live test of 2026-12-22
// (docs/design-round/live-test-2026-12-22.md on redesign-sports) found each of these on real games. Its parts:
//   behind    alex (shows scores) watches live, then puts his clock back to the 1st quarter: nothing past it on any screen, on a second
//             phone of his that had it up live either; live again, it's all back
//   holder    sam, who holds scores, jumps to live (which shows the score to his account), then puts his clock back: held again everywhere, on
//             his other phone too, left open or opened again. Only what's shown goes back: a pick, a draft, a call of the couch's and one of
//             the app's that live had closed to him stay closed at his earlier moment, and a game at his own pace stays counted as watched;
//             what live hadn't told him yet is still his to answer when he gets there
//   asked     sam asks for the score from a card and then watches from the start: held again. The game seen to its end, going back to a moment
//             of it from the recap hides nothing
//   welcome   alex walks off mid-game with his clock running; the game ends. Opening the watch along again, nothing's told while Welcome
//             back asks: his place stays where he left it, the game isn't counted as shown; Back where you left off goes on from there. By the
//             three ways back: opened again, the app brought back up with it still there, and another phone of his opened straight to it
//   end       sam, who holds scores, is behind and reaches the end, and closes the page as he does: the server has it (the page is read through a slow line, a
//             request still on its way as the page closes), and one answer lost is asked for again
//   held      Home, the Games sheet, the league's Schedule and Games tabs, a team's page, Make a game's sheet and a game's pages, its score held (jordan holds scores; alex is behind on his own clock), say the same
//             words before the final and after it, and look the same: the matchup, the Pick'em, Squares and a drafted Game-night draft; and
//             nothing on them has been counted past where they are
//
//   BASE=http://localhost:3041 node scripts/dev-test/check-gone-behind.js [--part=behind,holder,asked,welcome,end,held] [--sport=nfl|nba|nhl] [--into=95]
//        [--out=<dir>] [--keep]
//
// Needs the app at BASE running this checkout under `next dev` (the stand-in ESPN is read through a header) and a local database. Rows: the
// fixture's (zt_nd people, the zt-live leagues), taken away after unless --keep. Never beside another check on the zt_nd couch.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const http = require("http");
const net = require("net");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const sharp = require("sharp");
const Ways = require("./game-ways");
const Home = require("./home-ways");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const tv = require("./sport-where");
const live = require("./sport-live-fixture");
const listen = require("./listen");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { opened } = jiti("../../src/lib/sports/call-prompt.ts");
const { questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
const { windowOpenedAt } = jiti("../../src/lib/sports/window.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { SEND_MS } = jiti("../../src/lib/sports/late.ts");
const { DRIVE_ENDS } = jiti("../../src/lib/sports/make-game.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PARTS = arg("part", "behind,holder,asked,welcome,end,held").split(",");
const SPORT = arg("sport", "nfl");
const INTO = Number(arg("into", "95"));
const OUT = arg("out", path.join(os.tmpdir(), "check-gone-behind"));
const MIN = 60_000;
fs.mkdirSync(OUT, { recursive: true });

let failed = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail)})` : ""}`);
};
/** Home's Games, both ways in: the page its button opens (your games in a row, over the wall: a show's, so never read); then the whole sheet of your games, a sport's matchups in it, over Home (?page=break). The sheet is left up. */
async function gamesOf(b, settle) {
  const p = b.page;
  const said = async (sel) => (await p.locator(sel).last().innerText({ timeout: 2000 }).catch(() => "")).replace(/\s*\n+\s*/g, " · ");
  const sheet = () => p.locator("[role=dialog]").last().waitFor({ timeout: 15_000 }).catch(() => {});
  await p.getByRole("button", { name: /^Games/ }).first().click();
  await p.locator("[data-games-page]").waitFor({ timeout: 30_000 });
  await settle();
  const yours = await said("[data-games-page] [data-your-games]");
  await p.goto(`${BASE}/home?page=break`, { waitUntil: "load" });
  await sheet();
  await settle();
  return { page: yours, sheet: await said("[role=dialog]") };
}
/** Where two texts part, for a line that says so. */
const apart = (a, b) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return { before: a.slice(Math.max(0, i - 60), i + 160), after: b.slice(Math.max(0, i - 60), i + 160) };
};
/** How many pixels two pictures differ in, by more than an edge's softness (a dot mid-pulse, a photo decoded again); all of them, of two sizes. One
 *  that's the other's a pixel away (two of the phone's own) isn't different: a label on a blurred plate is drawn a pixel lower on a page that's
 *  shorter further down (Home's Start a game, 2026-12-23), and nobody sees that. */
async function differs(a, b) {
  const [x, y] = await Promise.all([a, b].map((f) => sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) return Infinity;
  const [w, h] = [x.info.width, x.info.height];
  const far = (p, i, q, j) => Math.max(Math.abs(p[i] - q[j]), Math.abs(p[i + 1] - q[j + 1]), Math.abs(p[i + 2] - q[j + 2])) > 60;
  const near = (p, q, px, py) => {
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const [u, v] = [px + dx, py + dy];
        if (u >= 0 && v >= 0 && u < w && v < h && !far(p, (py * w + px) * 3, q, (v * w + u) * 3)) return true;
      }
    return false;
  };
  let n = 0;
  for (let i = 0; i < x.data.length; i += 3) {
    if (!far(x.data, i, y.data, i)) continue;
    const [px, py] = [(i / 3) % w, Math.floor(i / 3 / w)];
    if (!near(x.data, y.data, px, py) || !near(y.data, x.data, px, py)) n++;
  }
  return n;
}
/** Where everything on a page is, to a hundredth of a pixel: what a picture that differs is asked about. */
const laid = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll("body *")].map((e) => {
      const r = e.getBoundingClientRect();
      const said = [...e.attributes].find((a) => a.name.startsWith("data-"));
      return [`${e.tagName.toLowerCase()}${said ? `[${said.name}${said.value ? `="${said.value.slice(0, 24)}"` : ""}]` : ""} ${e.childElementCount ? "" : (e.textContent ?? "").slice(0, 24)}`, Math.round((r.top + window.scrollY) * 100) / 100, Math.round(r.height * 100) / 100];
    })
  );
/** What moved or grew between two of those, in the page's order, as far as they hold the same things; then the first that isn't in both. */
const moved = (a, b) => {
  const at = a.findIndex((x, i) => !b[i] || x[0] !== b[i][0]);
  const same = at < 0 ? a : a.slice(0, at);
  return [...same.flatMap((x, i) => (x[1] !== b[i][1] || x[2] !== b[i][2] ? [`${x[0]}: top ${x[1]} to ${b[i][1]}, height ${x[2]} to ${b[i][2]}`] : [])).slice(0, 8), ...(at < 0 ? [] : [`from ${at} of ${a.length} on they differ: ${a[at][0]} / ${b[at]?.[0] ?? "nothing"}`])];
};
const until = async (f, ms = 20_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 250))) if (await f()) return true;
  return false;
};

/** The Game-night draft drafted before the start, each person's turn the best ranked left (its computer players take their own). */
async function drafted(pool, w, d, jordan) {
  const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
  const url = `/api/seasons/${d.seasonId}/draft`;
  const st = await alex.call("POST", url, { leagueId: d.leagueId, action: "start" });
  if (st.status !== 200) throw new Error(`the draft didn't open: ${st.status} ${JSON.stringify(st.body).slice(0, 200)}`);
  const seats = new Map((await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [d.leagueId])).rows.map((x) => [x.player_id, x.username]));
  for (let i = 0; i < 60; i++) {
    const g = ((await alex.call("GET", `${url}?couch=${w.couchId}`)).body.games ?? []).find((x) => x.leagueId === d.leagueId);
    if (!g || g.phase !== "live") return;
    const who = seats.get(g.turns[g.made]);
    const left = g.cast.filter((f) => !(g.owners?.[f.id] ?? []).length).sort((x, y) => (x.rank ?? 999) - (y.rank ?? 999));
    for (const f of who ? left.slice(0, 5) : []) if ((await (who === fixture.username("jordan") ? jordan : alex).call("POST", url, { leagueId: d.leagueId, action: "pick", castawayId: f.id, n: g.made + 1 })).status === 200) break;
    if (!who) await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("the draft never finished");
}

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let world = null;
  const phones = [];
  try {
    const holder = PARTS.includes("holder");
    const held = PARTS.includes("held");
    world = await live.up(pool, {
      into: INTO,
      sport: SPORT,
      also: ["squares", ...(holder ? [{ game: "short", pace: "own" }] : []), ...(held ? [{ game: "short", another: true }] : [])],
      // Sam in the Pick'em and a draft at its own pace (`holder`); Jordan in the Pick'em and a draft drafted before the start (`held`: someone
      // no other part has shown the score to).
      before: !holder && !held ? null : async (w) => {
        const join = async (who, ids) => {
          const x = await api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers });
          for (const id of ids) {
            const code = (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [id])).rows[0].join_code;
            const j = await Ways.join(x, { code });
            if (j.status !== 200) throw new Error(`${who} didn't join: ${j.status} ${JSON.stringify(j.body).slice(0, 200)}`);
          }
          return x;
        };
        if (holder) await join("sam", [w.leagueId, w.also[1].leagueId]);
        if (held) {
          const me = await join("jordan", [w.leagueId, w.also.at(-1).leagueId]);
          await drafted(pool, w, w.also.at(-1), me);
          // A side each in the Pick'em, so the matchup has "Your pick" and its lock.
          const other = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
          const url = `/api/seasons/${w.seasonId}/answers?league=${w.leagueId}`;
          for (const [x, side] of [[me, w.home.id], [other, w.away.id]]) {
            const q = (await x.call("GET", url)).body.questions?.[0];
            const r = await x.call("POST", url, { answers: { [q?.id]: side } });
            if (r.status !== 200) throw new Error(`a pick didn't take: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
          }
        }
      },
    });
    const E = world.event;
    const L = world.league;
    const as = async (who) => api({ user: fixture.username(who), pass: fixture.PASSWORD, headers: world.headers });
    const alex = await as("alex");
    const sam = await as("sam");
    await alex.call("PUT", "/api/me/profile", { hideSportsScores: false, hubCouch: world.couchId });
    await sam.call("PUT", "/api/me/profile", { hideSportsScores: true, hubCouch: world.couchId });
    const idOf = async (who) => (await pool.query('SELECT id FROM "user" WHERE username = $1', [fixture.username(who)])).rows[0].id;
    const alexId = await idOf("alex");
    const placeOf = async (id) => (await pool.query("SELECT place, clock FROM sports_places WHERE user_id = $1 AND game_id = $2", [id, E])).rows[0] ?? null;
    const shownBy = async (id) => (await pool.query("SELECT 1 FROM sports_shown WHERE user_id = $1 AND event_id = $2", [id, E])).rows.length > 0;
    const fresh = async (id) => {
      await pool.query("DELETE FROM sports_places WHERE user_id = $1", [id]);
      await pool.query("DELETE FROM sports_shown WHERE user_id = $1", [id]);
      // A score shown moves its season's mark on, and hiding it again never moves it back: as if none had been.
      await pool.query("UPDATE show_follows SET seen_through = 0 WHERE user_id = $1 AND season_id IN (SELECT season_id FROM season_events WHERE league = $2)", [id, L]);
    };
    const squares = (await alex.call("GET", `/api/seasons/${world.seasonId}/games`)).body.games?.find((g) => g.squares)?.leagueId ?? null;
    const phone = async (who, base = BASE) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, headers: world.headers, motion: "off" });
      b.page.setDefaultNavigationTimeout(120_000); // (the dev server builds a page the first time it is asked for)
      phones.push(b);
      b.base = base;
      return b;
    };
    const watch = (b) => `${b.base ?? BASE}/home?page=live&league=${encodeURIComponent(L)}&event=${E}`;
    const scoreAt = (at) => ((s) => [world.away.id, world.home.id].map((id) => Number(s.score[id] ?? 0)))(world.stateAt(at));
    /** Home, on the game's league. */
    const goHome = async (b) => {
      await b.page.goto(`${BASE}/home`, { waitUntil: "load" });
      await Home.tune(b.page, `league:${L}`, { timeout: 40_000 }).catch(() => {});
    };
    /** What Home says of it: every word and label of the league's channel (the game's band in its picture too), its poster and its line; and "hidden" where
     *  there's a way to ask for the score. */
    const onHome = (b) =>
      b.page.evaluate(
        ([l, e]) => {
          const at = [`[data-channel="league:${l}"]`, `[data-stage] [data-band="${e}"]`, `[data-tile="league:${l}"]`, `[data-league="${l}"]`].flatMap((x) => [...document.querySelectorAll(x)]);
          if (!at.length) return "not on it";
          const of = (x) => [x.textContent, x.getAttribute("aria-label"), ...[...x.querySelectorAll("[aria-label]")].map((y) => y.getAttribute("aria-label"))].filter(Boolean).join(" · ");
          return `${at.map(of).join(" · ")}${at.some((x) => x.querySelector("[data-show-score], [data-league-show]")) ? " · hidden" : ""}`.replace(/\s+/g, " ").trim();
        },
        [L, E]
      );
    /** What each screen that lists the game says of it now. */
    const screens = async (b, name) => {
      const p = b.page;
      const out = {};
      const settle = async () => {
        await b.quiet(900, 20_000);
        await p.waitForTimeout(400);
      };
      await goHome(b);
      await settle();
      out.channel = await onHome(b);
      await p.screenshot({ path: path.join(OUT, `${name}-home.png`) });
      out.home = (await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ");
      const games = await gamesOf(b, settle);
      out["the Games page"] = games.page;
      out.games = games.sheet;
      await p.screenshot({ path: path.join(OUT, `${name}-games.png`) });
      await p.goto(`${BASE}/league/${L}/schedule`, { waitUntil: "load" });
      const card = p.locator(`[data-game-card="${E}"]`).first();
      await card.waitFor({ timeout: 40_000 }).catch(() => {});
      await settle();
      out.card = ((await card.innerText().catch(() => "")) || "not there").replace(/\s*\n+\s*/g, " · ");
      await p.goto(`${BASE}/league/${L}/game/${E}`, { waitUntil: "load" });
      await p.waitForTimeout(1500);
      await settle();
      out.matchup = (await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ").slice(0, 700);
      await p.screenshot({ path: path.join(OUT, `${name}-matchup.png`) });
      if (squares) {
        await p.goto(`${BASE}/show/${world.seasonId}/game/${squares}`, { waitUntil: "load" });
        await p.waitForTimeout(1500);
        await settle();
        out.squares = (await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ").slice(0, 900);
        await p.screenshot({ path: path.join(OUT, `${name}-squares.png`) });
      }
      return out;
    };
    /** Whether a screen's words give this score (both numbers, as a band's spoken words or a card's two columns say them; the 49ers' own
     *  number isn't one, nor the 76ers'). */
    const says = (text, [a, h]) => new RegExp(`(^|[^\\d:.])${a}( to |[^\\d]{1,60}?)${h}([^\\d:.]|$)`).test(text.replace(/49ers/gi, "Niners").replace(/76ers/gi, "Sixers"));
    /** Every score there's been from then till now (and the 40 seconds before, which a page may still show): a page is read over some seconds, and
     *  basketball scores in fewer. */
    const since = (from) => {
      const all = new Map();
      for (let t = from - 40_000; t <= world.replay.at(); t += 2000) all.set(scoreAt(t).join(), scoreAt(t));
      return [...all.values()];
    };
    const saysAny = (text, scores) => scores.some((s) => says(text, s));

    if (PARTS.includes("behind")) {
      await fresh(alexId);
      const b = await phone("alex");
      const p = b.page;
      // Live: scores shown, so the first time in goes straight there. Home first, as anybody would: its live tile is seen.
      const from = world.replay.at();
      const before = await screens(b, "1-live");
      await p.goto(watch(b), { waitUntil: "load" });
      await tv.start(p, "live");
      await p.locator('[data-sport-clock="live"]').waitFor({ timeout: 20_000 });
      await p.waitForTimeout(3000);
      const now = scoreAt(world.replay.at());
      check(now[0] + now[1] > 0 && saysAny(before.channel, since(from)), `live: Home says ${now.join(" to ")}, or what it was as it was read`, before.channel);
      check(saysAny(before.card, since(from)), "live: the schedule's card too", before.card);
      await p.screenshot({ path: path.join(OUT, "1-live-watch.png") });
      const other = await phone("alex");
      await goHome(other);
      await other.quiet(900, 20_000);
      // Behind: the clock on his screen is the 1st quarter's 9:00.
      await tv.set(p, { part: "Q1", clock: "9:00" });
      await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 10_000 });
      check(await until(async () => (await placeOf(alexId))?.place?.mode === "synced"), "behind: his account has the place", await placeOf(alexId));
      const there = scoreAt(Number(await p.locator("[data-sport-live-top]").getAttribute("data-sport-moment")));
      check(there.join() !== now.join(), `behind: at ${there.join(" to ")} on his clock, ${now.join(" to ")} live`);
      const behind = await screens(b, "2-behind");
      const live = () => since(from).filter((s) => s.join() !== there.join());
      for (const [k, t] of Object.entries(behind)) check(!saysAny(t, live()), `behind: ${k} says nothing of the live score`, t.slice(0, 260));
      check(/You.re at Q1|hidden/i.test(behind.channel) || /You're at Q1/.test(behind.card), "behind: it says where he is", [behind.channel, behind.card.slice(0, 120)]);
      // On a phone opened again (a new visit), the same.
      await p.reload({ waitUntil: "load" });
      await b.quiet(900, 20_000);
      check(!saysAny((await p.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ").slice(0, 700), live()), "behind: opened again, still nothing");
      // Another phone of his that had it up live: opened again, it holds too.
      if (other) {
        await other.page.reload({ waitUntil: "load" });
        await Home.tune(other.page, `league:${L}`, { timeout: 40_000 }).catch(() => {});
        await other.quiet(900, 20_000);
        const said = await onHome(other);
        check(!saysAny(said, live()) && said !== "not on it", "behind: his other phone, live till then and opened again, holds it too", said);
        await other.close();
      }
      // Live again: everything's back.
      await p.goto(watch(b), { waitUntil: "load" });
      await p.locator("[data-sport-sync], [data-set]").first().waitFor({ timeout: 40_000 });
      await tv.set(p, "live");
      await p.locator('[data-sport-clock="live"]').waitFor({ timeout: 10_000 });
      await p.waitForTimeout(2500);
      const from2 = world.replay.at();
      const back = await screens(b, "3-live-again");
      const now2 = scoreAt(world.replay.at());
      check(saysAny(back.channel, since(from2)) && saysAny(back.card, since(from2)), `live again: back at once (${now2.join(" to ")})`, [back.channel, back.card.slice(0, 120)]);
      console.log("ZZ2", await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /couch|sports|hub/.test(k)))));
      check(b.errors.length === 0, "behind: no page errors", b.errors.slice(0, 3));
      await b.close();
      // A first time in, straight onto his own clock: he shows scores, but live never told him the game, so nothing's closed to him.
      await fresh(alexId);
      const c = await phone("alex");
      await goHome(c);
      await c.page.goto(watch(c), { waitUntil: "load" });
      // (It's on now, so "I'm watching live" is what's chosen till he says.)
      await c.page.locator('[data-copy="ads"]').click({ timeout: 40_000 });
      await c.page.locator('[data-play="watch-from"]').click();
      await until(async () => (await placeOf(alexId))?.place?.mode === "synced");
      const first = (await placeOf(alexId))?.place;
      check(first?.mode === "synced" && !first.seen, "behind from the start, never live: nothing's closed to him", first);
      await c.close();
    }

    if (holder) {
      const samId = await idOf("sam");
      await fresh(samId);
      const plays = sportOf(L).timeline(world.replay.summary).filter((x) => !x.final && x.at);
      const T = (x) => Date.parse(x.at);
      const couch = world.couchId;
      const own = world.also[1];
      // Alex makes a call on the next drive, live; then that drive's begun, and live's a minute and a half into it.
      const x0 = world.replay.at();
      const after = plays.filter((x) => T(x) <= x0 && x.unit).at(-1);
      const drive = { from: { kind: "next-unit", after: after.id }, to: { kind: "unit" } };
      const team = world.home.short;
      const makeOf = (part) => ({ kind: "call", stat: "", call: "drive", ofName: team, part, words: { label: `${team}' next drive`, in: `on the ${team}' next drive`, the: `the ${team}' next drive`, closes: "at the drive's first snap" } });
      const made = await alex.call("POST", `/api/sports/start?couch=${couch}`, { game: "make", tell: false, league: L, team: world.home.id, games: [E], only: true, make: makeOf(drive) });
      if (made.status !== 200) throw new Error(`alex's call: ${made.status} ${JSON.stringify(made.body).slice(0, 200)}`);
      const code = (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [made.body.leagueId])).rows[0].join_code;
      await Ways.join(sam, { code });
      const began = windowOpenedAt(plays, drive);
      world.replay.set(began + 90_000);
      const call = (at) => sam.call("POST", `/api/seasons/${made.body.seasonId}/answers?league=${made.body.leagueId}`, { episode: made.body.from, answers: { call: DRIVE_ENDS[0] }, ...(at ? { at } : {}) });
      const pick = (side) => sam.call("POST", `/api/sports/call?couch=${couch}`, { league: L, event: E, team: world.home.id, side });
      const locks = async () => (await sam.call("GET", `/api/sports/shown?event=${E}`)).body.games?.length;
      check((await locks()) === 1, "holder: before, the draft at his own pace waits for him to watch", await locks());

      const other = await phone("sam");
      const b = await phone("sam");
      const p = b.page;
      await p.goto(watch(b), { waitUntil: "load" });
      await p.locator('[data-copy="live"]').click({ timeout: 40_000 });
      await p.locator('[data-play="watch-from"]').click();
      // His game at his own pace asks first: showing it counts it as watched there.
      const asks = await p.locator("[data-show-ask-show]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
      check(asks, "holder: jumping to live asks first, for the game at his own pace");
      await p.waitForTimeout(700);
      if (asks) await p.locator("[data-show-ask-show]").click();
      await p.locator('[data-sport-clock="live"]').waitFor({ timeout: 20_000 });
      check(await until(() => shownBy(samId)), "holder: live, and the score's shown to his account");
      check(await until(async () => (await locks()) === 0), "holder: the game at his own pace counts it as watched", await locks());
      const now = scoreAt(world.replay.at());
      await goHome(other);
      check(await until(async () => says(await onHome(other), now)), `holder: his other phone says ${now.join(" to ")} too`, await onHome(other));
      // (A tap's given a little while to get here after the play that closes it has: late.ts SEND_MS.)
      await p.waitForTimeout(SEND_MS + 4_000);
      const closed = await call(null);
      check(closed.status === 409, "holder: live, the couch's call on the drive that's begun is closed to him", [closed.status, closed.body?.error]);

      // Behind: the 1st quarter's 9:00.
      await tv.set(p, { part: "Q1", clock: "9:00" });
      await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 10_000 });
      check(await until(async () => !(await shownBy(samId)) && (await placeOf(samId))?.place?.mode === "synced"), "holder: behind, his account holds the score again", (await placeOf(samId))?.place);
      const turned = (await placeOf(samId)).place;
      check(turned.seen >= began && turned.seen <= world.replay.at(), "holder: and keeps how far live had told him", turned);
      const behind = await screens(b, "7-holder-behind");
      for (const [k, t] of Object.entries(behind)) check(!says(t, now), `holder: behind, ${k} says nothing of the live score`, t.slice(0, 300));
      // His other phone, left open the whole time: brought back up, it holds it; opened again too.
      const bring = () =>
        other.page.evaluate(() => {
          for (const h of [true, false]) {
            Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
            document.dispatchEvent(new Event("visibilitychange"));
          }
        });
      // (Home asks for its games again by itself while it's open, so by now it may be holding it already: either is right, till it's brought back up.)
      console.log(`note  holder: his other phone, left open, ${says(await onHome(other), now) ? "still has it" : "holds it by itself already"}`);
      await other.page.waitForTimeout(61_000);
      await bring();
      check(await until(async () => !says(await onHome(other), now), 15_000), "holder: brought back up, it holds it too", await onHome(other));
      await other.page.reload({ waitUntil: "load" });
      await Home.tune(other.page, `league:${L}`, { timeout: 40_000 });
      await other.quiet(900, 20_000);
      check(!says(await onHome(other), now), "holder: opened again, the same", await onHome(other));

      // Only what's shown goes back: nothing live had closed to him opens again at his earlier moment.
      const early = x0 + 10_000;
      const again = await call(early);
      check(again.status === 409, "holder: the couch's call on that drive, answered from before it: refused", [again.status, again.body?.error]);
      const mine = await sam.call("POST", `/api/sports/start?couch=${couch}`, { game: "make", tell: false, league: L, team: world.home.id, games: [E], only: true, make: makeOf(drive), at: early });
      check(mine.status === 409, "holder: a call of his own on it: refused", [mine.status, mine.body?.error]);
      const side = await pick(world.away.id);
      check(side.status === 409, "holder: his pick of who wins: refused, as from kickoff", [side.status, side.body?.error]);
      const room = (await sam.call("GET", `/api/seasons/${own.seasonId}/draft?couch=${couch}`)).body.games?.find((g) => g.leagueId === own.leagueId);
      const free = (room?.cast ?? []).find((f) => !(room.owners?.[f.id] ?? []).length);
      const drafted = await sam.call("POST", `/api/seasons/${own.seasonId}/draft`, { leagueId: own.leagueId, action: "pick", castawayId: free?.id ?? "x", n: (room?.made ?? 0) + 1 });
      check(drafted.status >= 400, "holder: a draft pick: refused", [drafted.status, drafted.body?.error]);
      check((await locks()) === 0, "holder: the game at his own pace still counts it as watched", await locks());
      if (L.startsWith("football/")) {
        const sides = [world.away, world.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
        const plan = questionsOf({ league: L, plays, sides, total: 47.5, homeBy: 3, projections: [], people: [], injuries: [], calls: [] }).filter((x) => x.odds);
        const answer = (x, moment) => sam.call("POST", `/api/sports/midgame?couch=${couch}`, { v: 2, league: L, event: E, play: x.id, at: x.at, make: x.make, answer: Object.keys(x.odds)[0], moment });
        const upTo = (t) => plays.filter((x) => T(x) <= t);
        const told = plan.filter((x) => opened(upTo(turned.seen), x.make.part)).at(-1);
        const later = plan.find((x) => x.at > turned.seen && x.odds);
        const no = await answer(told, told.at + 9000);
        check(no.status === 409, `holder: one of the app's that live had settled (${told.text}), at the break he's back at: refused`, [no.status, no.body?.error]);
        // The same answer with nothing known of what live had told him goes in: it's that, and nothing else, that refuses it.
        await pool.query("UPDATE sports_places SET place = place - 'seen' WHERE user_id = $1 AND game_id = $2", [samId, E]);
        const without = await answer(told, told.at + 9000);
        await pool.query("UPDATE sports_places SET place = place || jsonb_build_object('seen', $3::numeric) WHERE user_id = $1 AND game_id = $2", [samId, E, turned.seen]);
        await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [couch]);
        check(without.status === 200, "holder: (that's the one thing that refuses it)", [without.status, without.body?.error]);
        // Nor is he asked it; live's gone on by the time he gets to one it hadn't told him, and that one's his.
        world.replay.set(later.at + 12 * MIN);
        const at = async (t) => {
          await p.goto(`${BASE}/offline.html`);
          await p.evaluate(([k, c]) => localStorage.setItem(k, JSON.stringify(c)), [`gys-sport-clock:${L}:${E}`, { mode: "synced", at: t, wall: Date.now(), running: true }]);
          await p.goto(watch(b), { waitUntil: "load" });
          await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 40_000 });
        };
        const PLATE = "[data-mid-plate] [data-mid-ask], [data-mid-row] [data-mid-ask]";
        await at(told.at - 4000);
        const asked = await p.locator(PLATE).first().waitFor({ timeout: 22_000 }).then(() => true, () => false);
        check(!asked, "holder: at that break again, the app doesn't ask it", [told.text, turned.seen, await p.evaluate((e) => localStorage.getItem(`gys-sport-left:${e}`), E), (await placeOf(samId))?.place]);
        await p.screenshot({ path: path.join(OUT, "7-holder-told-break.png") });
        await at(later.at - 4000);
        const asks2 = await p.locator(PLATE).first().waitFor({ timeout: 45_000 }).then(() => true, () => false);
        check(asks2, "holder: at the first break live hadn't told him, it does");
        await p.screenshot({ path: path.join(OUT, "7-holder-next-break.png") });
        const yes = await answer(later, later.at + 9000);
        check(yes.status === 200, "holder: and it's his to answer", [yes.status, yes.body?.error]);
        check(!(await shownBy(samId)), "holder: nothing shown by any of it");
      }
      // Live again: asked, as the first time, and it's all back.
      await p.locator("[data-sport-sync], [data-set]").first().waitFor({ timeout: 40_000 });
      await tv.set(p, "live");
      await p.locator('[data-sport-clock="live"]').waitFor({ timeout: 10_000 });
      check(await until(() => shownBy(samId)), "holder: live again, shown to his account again");
      const back = await screens(b, "8-holder-live-again");
      const now2 = scoreAt(world.replay.at());
      // (Home asks for the day's scores once a minute, so the last it heard can be the one before.)
      await goHome(b);
      const heard = await until(async () => says(await onHome(b), scoreAt(world.replay.at())), 170_000);
      check(heard && says(back.card, now2), `holder: and back on the cards (${now2.join(" to ")})`, [await onHome(b), back.card.slice(0, 120)]);
      check(b.errors.filter((e) => !/409|400/.test(e)).length === 0, "holder: no page errors", b.errors.slice(0, 3));
      await other.close();
      await b.close();
    }

    if (PARTS.includes("asked")) {
      const samId = await idOf("sam");
      // The score asked for from a card, never live; then from the start on his own clock: held again, and what it had told him stays closed.
      await fresh(samId);
      await sam.call("POST", "/api/sports/shown", { league: L, event: E });
      const c = await phone("sam");
      await c.page.goto(watch(c), { waitUntil: "load" });
      // (It's on now, so "I'm watching live" is what's chosen till he says.)
      await c.page.locator('[data-copy="ads"]').click({ timeout: 40_000 });
      await c.page.locator('[data-play="watch-from"]').click();
      check(await until(async () => !(await shownBy(samId)) && (await placeOf(samId))?.place?.mode === "synced"), "asked from a card, then watched from the start: held again", (await placeOf(samId))?.place);
      check((await placeOf(samId))?.place?.seen > Date.now() - 2 * MIN, "asked: all of it so far stays told", (await placeOf(samId))?.place);
      check(await until(() => c.page.evaluate((e) => (JSON.parse(localStorage.getItem(`gys-sport-left:${e}`) ?? "{}").seen ?? 0) > 0, E)), "asked: which his phone knows too");
      await c.close();
      // Going behind, a phone says where it was live and then where it is, one on the other's heels: whichever lands first, he's behind.
      let left = 0;
      for (let i = 0; i < 40; i++) {
        const wall = Date.now();
        const at = (mode, w) => sam.call("POST", "/api/sports/places", { game: "zt-order", league: L, place: { wall: w, moment: 1000 + i, words: "Q1 9:00", mode, running: true }, clock: { mode: "live" }, ...(mode === "synced" ? { behind: "live" } : {}) });
        await Promise.all([at("live", wall), at("synced", wall + 2)]);
        if ((await pool.query("SELECT place->>'mode' AS mode FROM sports_places WHERE user_id = $1 AND game_id = 'zt-order'", [samId])).rows[0]?.mode !== "synced") left++;
        await sam.call("POST", "/api/sports/places", { game: "zt-order", league: L, place: null });
      }
      check(left === 0, "the two sent together, forty times: never left live", `${left} of 40`);
      // Seen to its end, live; back to a moment of it from the recap is seeing it again: nothing's hidden for it.
      await fresh(samId);
      await sam.call("POST", "/api/sports/shown", { league: L, event: E });
      world.replay.set(world.last + 5 * MIN);
      const b = await phone("sam");
      const p = b.page;
      await p.goto(`${BASE}/offline.html`);
      await p.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify(x)), [`gys-sport-clock:${L}:${E}`, { mode: "live" }]);
      await p.goto(watch(b), { waitUntil: "load" });
      const row = p.locator('[data-recap-item="score"]').nth(1);
      await row.waitFor({ state: "attached", timeout: 60_000 });
      await row.evaluate((e) => e.click());
      const from = p.locator("[data-recap-watch]").first();
      await from.waitFor({ state: "attached", timeout: 10_000 });
      await from.evaluate((e) => e.click());
      await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 10_000 });
      check(await until(async () => (await placeOf(samId))?.place?.mode === "synced"), "seen to its end, back at a moment of it", (await placeOf(samId))?.place);
      await p.waitForTimeout(1500);
      check(await shownBy(samId), "seen to its end: that hides nothing");
      check((await placeOf(samId))?.place?.seen > Date.now() - 2 * MIN, "seen to its end: and nothing of it is his to answer again", (await placeOf(samId))?.place);
      await goHome(b);
      await b.quiet(900, 20_000);
      const said = await onHome(b);
      check(said !== "not on it" && !/hidden|You.re at|behind live/i.test(said), "seen to its end: his Home isn't holding it", said);
      check(b.errors.length === 0, "asked: no page errors", b.errors.slice(0, 3));
      await b.close();
    }

    if (PARTS.includes("welcome")) {
      // Left at the 2nd quarter a while ago, his clock running; the game's long over by now. Three ways back: the watch along opened again, the
      // app brought back up with it still there, and another phone of his opened straight to it.
      const at = world.first + 60 * MIN;
      world.replay.set(world.last + 40 * MIN);
      // (While it's asked, their clock's stopped where they left it, on every page and phone of theirs.)
      const kept = (x) => Math.abs((x?.place?.moment ?? 0) - at) < 1000;
      const leave = async (wall) => {
        await fresh(alexId);
        await alex.call("POST", "/api/sports/places", { game: E, league: L, place: { wall, moment: at, words: "Q2 6:10", mode: "synced", running: true }, clock: { mode: "synced", at, wall, running: true } });
      };
      const asking = async (p, how) => {
        const asked = await p.locator("[data-away]").waitFor({ timeout: 40_000 }).then(() => true, () => false);
        check(asked, `welcome, ${how}: all of it's covered, and it asks where he is`);
        await p.waitForTimeout(3500);
        await p.screenshot({ path: path.join(OUT, `4-welcome-${how.replace(/\W+/g, "-")}.png`) });
        const x = await placeOf(alexId);
        check(kept(x), `welcome, ${how}: while it asks, his place stays where he left it`, x?.place ?? "forgotten");
        check(!(await shownBy(alexId)), `welcome, ${how}: and the game isn't counted as shown`);
      };
      const wall = Date.now() - 150 * MIN;
      await leave(wall);
      const b = await phone("alex");
      const p = b.page;
      await p.goto(`${BASE}/home`, { waitUntil: "load" });
      await until(() => p.evaluate((e) => !!localStorage.getItem(`gys-sport-left:${e}`), E));
      await p.goto(watch(b), { waitUntil: "load" });
      await asking(p, "opened again");
      // Left with it still asking: the same.
      await p.goto(`${BASE}/home`, { waitUntil: "load" });
      await b.quiet(900, 20_000);
      check(kept(await placeOf(alexId)) && !(await shownBy(alexId)), "welcome, opened again: left without an answer, the same", (await placeOf(alexId))?.place ?? "forgotten");
      await p.goto(watch(b), { waitUntil: "load" });
      // As a person would, once it's been there a moment: a tap within a third of a second of something being drawn does nothing (kept-reads.tsx onTap). Opened again, it's stopped where he left it.
      await p.locator("[data-watch-along] [data-back-to], [data-watch-along] [data-go]").first().waitFor({ timeout: 40_000 });
      await b.quiet(600, 15_000);
      await p.waitForTimeout(800);
      await p.locator("[data-watch-along] [data-back-to], [data-watch-along] [data-go]").first().click();
      const goesOn = await until(async () => ((x) => !!x && x.place.wall > wall + MIN && Math.abs(x.place.moment - at) < 2 * MIN)(await placeOf(alexId)), 15_000);
      check(goesOn, "welcome: back to where he left off goes on from there", (await placeOf(alexId))?.place ?? "forgotten");
      check(!(await shownBy(alexId)), "welcome: still nothing shown");
      check(b.errors.length === 0, "welcome: no page errors", b.errors.slice(0, 3));
      await b.close();

      // Another phone of his, opened straight to the watch along: his account's place comes in after the page is up.
      await leave(wall);
      const n = await phone("alex");
      await n.page.goto(watch(n), { waitUntil: "load" });
      await asking(n.page, "another phone");
      await n.close();

      // The app put down with the watch along up (the page hidden, its timers stopped), and brought back 40 minutes on. The phone's time is the
      // page's own here: it starts 40 minutes back, and jumps on while it's hidden.
      await fresh(alexId);
      const c = await phone("alex");
      const q = c.page;
      const start = Date.now() - 40 * MIN;
      await q.clock.install({ time: start });
      await q.goto(`${BASE}/offline.html`);
      await q.evaluate(([k, x]) => localStorage.setItem(k, JSON.stringify(x)), [`gys-sport-clock:${L}:${E}`, { mode: "synced", at, wall: start, running: true }]);
      await q.goto(watch(c), { waitUntil: "load" });
      const run = async (ms) => {
        await q.clock.runFor(ms);
        await q.waitForTimeout(450);
      };
      for (const end = Date.now() + 60_000; Date.now() < end && !(await placeOf(alexId))?.place; ) await run(1000);
      const hide = (on) =>
        q.evaluate((h) => {
          Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") });
          Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
          document.dispatchEvent(new Event("visibilitychange"));
        }, on);
      await hide(true);
      await q.waitForTimeout(1500);
      const put = (await placeOf(alexId))?.place;
      check(!!put && put.mode === "synced" && Math.abs(put.moment - at) < 3 * MIN, "welcome, brought back up: put down at the 2nd quarter", put ?? "no place");
      await q.clock.setSystemTime(Date.now());
      await hide(false);
      for (let i = 0; i < 8; i++) await run(1000);
      const up = await q.locator("[data-away]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
      check(up, "welcome, brought back up: covered, and it asks where he is");
      await q.screenshot({ path: path.join(OUT, "4-welcome-brought-back-up.png") });
      const after = (await placeOf(alexId))?.place;
      check(!!after && !!put && Math.abs(after.moment - put.moment) < 2000, "welcome, brought back up: while it asks, his place stays where he left it", after ?? "forgotten");
      check(!(await shownBy(alexId)), "welcome, brought back up: and the game isn't counted as shown");
      await c.close();
    }

    if (PARTS.includes("end")) {
      // A slow line in front of the app: what the phone tells it about a shown score waits 2.5 s here, and is lost if the phone lets go of it first.
      let hold = 2500;
      let lose = 0;
      const told = [];
      const samId = await idOf("sam");
      const line = http.createServer((req, res) => {
        const body = [];
        req.on("data", (d) => body.push(d));
        req.on("end", async () => {
          const shown = /^\/api\/sports\/shown/.test(req.url) && req.method !== "GET";
          let gone = false;
          res.on("close", () => (gone = !res.writableEnded));
          if (shown) {
            if (lose > 0) {
              lose--;
              told.push("lost");
              res.writeHead(502).end("lost");
              return;
            }
            await new Promise((r) => setTimeout(r, hold));
            told.push(gone ? "let go" : "through");
            if (gone) return;
          }
          const out = http.request(BASE + req.url, { method: req.method, headers: { ...req.headers, host: new URL(BASE).host } }, (r) => {
            res.writeHead(r.statusCode, r.headers);
            r.pipe(res);
          });
          out.on("error", () => !res.headersSent && res.writeHead(502).end());
          out.end(Buffer.concat(body));
        });
      });
      // (The dev server's own socket too: the page waits on it before it draws.)
      line.on("upgrade", (req, socket, head) => {
        const up = net.connect(Number(new URL(BASE).port || 80), new URL(BASE).hostname, () => {
          up.write(`${req.method} ${req.url} HTTP/1.1\r\n${Object.entries({ ...req.headers, host: new URL(BASE).host }).map(([k, v]) => `${k}: ${v}`).join("\r\n")}\r\n\r\n`);
          up.write(head);
          socket.pipe(up).pipe(socket);
        });
        for (const [a, b] of [[up, socket], [socket, up]]) a.on("error", () => b.destroy());
      });
      // (By the app's own host: who he's signed in as goes by it, and not by the port.)
      const slow = `http://${new URL(BASE).hostname}:${await listen(line)}`;
      const reach = async (name, close) => {
        await fresh(samId);
        world.replay.set(world.last + 40 * MIN);
        told.length = 0;
        const b = await phone("sam", slow);
        const p = b.page;
        // Twenty-five seconds short of the last play on his own clock (this line's own address: a phone's storage is by address).
        await p.goto(`${slow}/offline.html`).catch(() => {});
        await p.evaluate(([k, c]) => localStorage.setItem(k, JSON.stringify(c)), [`gys-sport-clock:${L}:${E}`, { mode: "synced", at: world.last - 25_000, wall: Date.now(), running: true }]);
        await p.goto(watch(b), { waitUntil: "load" });
        await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 40_000 });
        const reached = await p.waitForFunction(() => !!document.querySelector("[data-ended]"), null, { timeout: 90_000, polling: 50 }).then(() => true, () => false);
        await p.waitForTimeout(700);
        await p.screenshot({ path: path.join(OUT, `5-${name}.png`) }).catch(() => {});
        if (close) await p.close();
        return { reached, b };
      };
      {
        const { reached, b } = await reach("end", true);
        check(reached, "end: he reaches the final on his own clock");
        const has = await until(() => shownBy(samId), 12_000);
        check(has, "end: the page closed as he does, the server still has the score as his", told);
        await b.close();
      }
      {
        lose = 1;
        hold = 0;
        const { reached, b } = await reach("lost", false);
        const has = await until(() => shownBy(samId), 12_000);
        check(reached && has && told[0] === "lost", "end: one answer lost, it's told again", told);
        await b.close();
      }
      line.closeAllConnections?.();
      await new Promise((r) => line.close(r));
    }

    if (PARTS.includes("held")) {
      // Jordan, who holds scores, and Alex, who shows them and is behind on his own clock (paused, so its words stand still); Riley says he's
      // watching. Each page as it reads near the end, then once the game's over and kept as the hourly job keeps it.
      const jordan = await as("jordan");
      await jordan.call("PUT", "/api/me/profile", { hideSportsScores: true, hubCouch: world.couchId });
      await fresh(await idOf("jordan"));
      await fresh(alexId);
      const riley = await as("riley");
      await riley.call("POST", `/api/sports/watching?couch=${world.couchId}`, { league: L, game: E, on: true });
      const at = world.first + 60 * MIN;
      await alex.call("POST", "/api/sports/places", { game: E, league: L, place: { wall: Date.now(), moment: at, words: "Q2 6:10", mode: "synced", running: false }, clock: { mode: "synced", at, wall: Date.now(), running: false } });
      const pages = { matchup: `/league/${L}/game/${E}`, "the Schedule": `/league/${L}/schedule`, "a team's page": `/league/${L}/schedule?team=${world.home.id}`, "the league's Games tab": `/league/${L}/games`, "Make a game": [`/league/${L}/games`, (p) => require("./league-tab").start(p, { event: E, kind: "on-now" })], pickem: `/show/${world.seasonId}/game/${world.leagueId}`, squares: `/show/${world.seasonId}/game/${world.also[0].leagueId}`, draft: `/show/${world.also.at(-1).seasonId}/game/${world.also.at(-1).leagueId}` };
      const looks = { jordan: await phone("jordan"), alex: await phone("alex") };
      const read = async (name) => {
        const out = {};
        for (const [who, b] of Object.entries(looks)) {
          await goHome(b);
          await b.quiet(900, 20_000);
          await b.page.waitForTimeout(600);
          const text = async (sel) => (await b.page.locator(sel).last().innerText().catch(() => "")).replace(/\s*\n+\s*/g, " · ");
          out[`${who}, home`] = { laid: await laid(b.page), words: await text("body"), frame: await b.page.screenshot({ path: path.join(OUT, `6-${name}-${who}-home.png`) }) };
          const games = await gamesOf(b, async () => {
            await b.quiet(900, 20_000);
            await b.page.waitForTimeout(600);
          });
          out[`${who}, the Games page`] = { words: games.page };
          out[`${who}, games`] = { words: games.sheet, frame: await b.page.screenshot({ path: path.join(OUT, `6-${name}-${who}-games.png`) }) };
          for (const [k, at] of Object.entries(pages)) {
            const [u, tap] = [at].flat();
            await b.page.goto(BASE + u, { waitUntil: "load" });
            await b.page.waitForTimeout(1800);
            await b.quiet(900, 20_000);
            if (tap) {
              await tap(b.page).catch(() => {});
              await b.page.waitForTimeout(1200);
              await b.quiet(900, 20_000);
            }
            await b.page.waitForTimeout(600);
            const words = (await b.page.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ");
            out[`${who}, ${k}`] = { words, frame: await b.page.screenshot({ path: path.join(OUT, `6-${name}-${who}-${k}.png`), fullPage: true }) };
          }
        }
        return out;
      };
      world.replay.set(world.last - 6 * MIN);
      // Once each first (their pages loaded). A show's own move is settled by Home only where it reads cards: run the server with CARDS_HOME=on and
      // CARDS_HUB=on, as live has them, or "Replace Ana" comes between the two reads and isn't the game's doing.
      for (const b of Object.values(looks)) {
        await b.page.goto(`${BASE}/home`, { waitUntil: "load" });
        await b.quiet(900, 20_000);
      }
      const on = await read("on");
      // Over, and kept: the day's scoreboard, then its box.
      world.replay.set(world.last + 5 * MIN);
      const { storeEvents } = jiti("../../src/lib/server/sports/matchup.ts");
      const { saveFinals } = jiti("../../src/lib/server/sports/finals.ts");
      const providers = jiti("../../src/lib/server/sports/index.ts").sportsProviders({ base: world.espn.url });
      const ev = world.espn.events.find((e) => e.id === E);
      const end = scoreAt(world.last);
      Object.assign(ev, { state: "post", score: [end[1], end[0]] });
      await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
      const day = new Date(ev.at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
      await storeEvents(providers[0].id, L, (await providers[0].eventsOn(L, day)).filter((e) => e.id === E));
      const kept = await saveFinals({ providers, only: [{ provider: providers[0].id, league: L, event: E }] });
      const { rows: final } = await pool.query("SELECT final, lines IS NOT NULL AS box FROM sports_events WHERE league = $1 AND event_id = $2", [L, E]);
      check(final[0]?.final && final[0]?.box, "held: the game's over, its box kept", [final[0], kept.errors]);
      const over = await read("over");
      // Behind, nothing live had counted since is on any of them: no points so far, no place, no line of a player's.
      const COUNTED = /points so far|(ahead of|behind) (Max|Ada|zt_nd)|\d+ rec yds|\d+ rec TD|\d(st|nd|rd|th) of \d/;
      // Home moves on by itself in what it says of us (who's watching, what was said since), so it's held to what it says of the game: on now still, and
      // nothing of how it ended.
      const ended = (w) => /\bfinal\b|\bit.s over\b|\bended\b|\bwon\b|\bbeat\b/i.test(w) || says(w, end);
      const onNow = (w) => /\d+ games? on now/.test(w);
      const still = (w) => w.replace(/WATCHING NOW · /, "").replace(/\S+ is watching [^·]+ · · (Live|Own pace) · |\S+ is watching [^·]+ · (Live|Own pace) · /g, "").replace(/\b\d+[mh]\b|· now ·/g, "·").replace(/(· )+/g, "· ");
      for (const k of Object.keys(on)) check(!COUNTED.test(on[k].words) && !COUNTED.test(over[k].words), `held: ${k}: nothing counted since`, COUNTED.exec(on[k].words) ?? COUNTED.exec(over[k].words));
      for (const k of Object.keys(on)) {
        if (/, home$/.test(k)) {
          check(onNow(on[k].words) && onNow(over[k].words) && !ended(over[k].words), `held: ${k}: over, it still says the game's on now, and nothing of how it ended`, over[k].words.slice(0, 400));
          continue;
        }
        check(still(on[k].words) === still(over[k].words), `held: ${k}: the same words before the final and after`, apart(still(on[k].words), still(over[k].words)));
        if (!on[k].frame) continue;
        const n = await differs(on[k].frame, over[k].frame);
        // (Thirty-six pairs measured at nothing; "3:42 AM" become "Final" is 382.)
        check(n < 100, `held: ${k}: the same picture`, `${n} pixels apart: see the two frames${on[k].laid ? `; what moved: ${JSON.stringify(moved(on[k].laid, over[k].laid))}` : ""}`);
      }
      // Somebody live, for what the pages say once it's theirs to know: these are the pages that would have told.
      await alex.call("POST", "/api/sports/places", { game: E, league: L, place: null });
      await looks.alex.page.evaluate((k) => localStorage.removeItem(k), `gys-sport-left:${E}`);
      await looks.alex.page.goto(BASE + pages.draft, { waitUntil: "load" });
      await looks.alex.page.waitForTimeout(1800);
      await looks.alex.quiet(900, 20_000);
      const told = (await looks.alex.page.evaluate(() => document.body.innerText)).replace(/\s*\n+\s*/g, " · ");
      check(!/Hidden|score hidden/.test(told) && /Final/i.test(told), "held: live again, Alex's draft says how it ended", told.slice(0, 300));
      for (const b of Object.values(looks)) await b.close();
    }
  } catch (e) {
    for (const [i, b] of phones.entries()) await b.page.screenshot({ path: path.join(OUT, `stopped-${i}.png`) }).catch(() => {});
    throw e;
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    if (!args.includes("--keep")) await live.down(pool, world);
    await pool.end();
  }
  console.log(`${failed ? `${failed} failed` : "all passed"} · shots in ${OUT}`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
