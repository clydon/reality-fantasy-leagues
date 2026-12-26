/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the couch line's server half (docs/PLAN-guests.md, "The couch line"; src/lib/server/party-games.ts), on a recorded NFL game that's on now
// (sport-live-fixture.js) with two games of the couch's on it: a Game-night draft, drafted before it began, and a Pick'em with a side each.
//
//   yours    Alex has both, by the couch's name; Riley, on the couch and in neither, has none; Jordan has Jordan's
//   clock    asked as of each quarter: the draft's points are never more than a later one's, nor anything of a play that hadn't happened; the pick says who and no place
//   over     the game over for everybody else: a phone still in the 2nd quarter reads what it read there, to the letter; at its own end, the places
//
//   node scripts/dev-test/check-couch-line.js      about two minutes; no server and no browser. The zt_nd couch, up and down. Exit 1 on a failure
//
// Also a module: { up } for check-nights-pages.js: up(pool, { signedIn, into }) is that world with everything drafted and picked.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const Ways = require("./game-ways");
const { bounds } = require("./espn-replay");
const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "..", "src") } });
const { football } = jiti("../../src/play/sports.ts");

/** `signedIn({ user, pass, headers })` as browser.js's api answers. `into`: minutes past the first play. */
async function up(pool, { signedIn, into = 70, ...more } = {}) {
  const as = (who, headers) => signedIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers });
  // The recording as if it were on now: its plays' own times are what a phone's place in it is told by.
  const raw = require("../../tests/fixtures/espn/nfl-401872958.json");
  const b = bounds(raw, football);
  const by = Date.now() - (more.over != null ? b.end - b.first + more.over * 60_000 : into * 60_000) - b.first;
  const summary = JSON.parse(JSON.stringify(raw).replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z)"/g, (_, t) => `"${new Date(Date.parse(t) + by).toISOString()}"`));
  return live.up(pool, {
    signedIn,
    into,
    summary,
    also: [{ game: "short", another: true }],
    ...more,
    before: async (w) => {
      await pool.query(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
      const draft = w.also[0];
      const [alex, jordan] = [await as("alex", w.headers), await as("jordan", w.headers)];
      for (const id of [w.leagueId, draft.leagueId]) {
        const code = (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [id])).rows[0].join_code;
        const j = await Ways.join(jordan, { code });
        if (j.status !== 200) throw new Error(`Jordan didn't join: ${j.status} ${JSON.stringify(j.body).slice(0, 200)}`);
      }
      const url = `/api/seasons/${draft.seasonId}/draft`;
      const st = await alex.call("POST", url, { leagueId: draft.leagueId, action: "start" });
      if (st.status !== 200) throw new Error(`the draft didn't open: ${st.status} ${JSON.stringify(st.body).slice(0, 200)}`);
      const seats = new Map((await pool.query(`SELECT m.player_id, u.username FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1`, [draft.leagueId])).rows.map((x) => [x.player_id, x.username]));
      for (let i = 0; ; i++) {
        if (i > 80) throw new Error("the draft never finished");
        const g = ((await alex.call("GET", `${url}?couch=${w.couchId}`)).body.games ?? []).find((x) => x.leagueId === draft.leagueId);
        if (!g || g.phase !== "live") break;
        const who = seats.get(g.turns[g.made]);
        const left = g.cast.filter((f) => !(g.owners?.[f.id] ?? []).length).sort((x, y) => (x.rank ?? 999) - (y.rank ?? 999));
        for (const f of who ? left.slice(0, 5) : []) if ((await (who === fixture.username("jordan") ? jordan : alex).call("POST", url, { leagueId: draft.leagueId, action: "pick", castawayId: f.id, n: g.made + 1 })).status === 200) break;
        if (!who) await new Promise((r) => setTimeout(r, 300));
      }
      const answers = `/api/seasons/${w.seasonId}/answers?league=${w.leagueId}`;
      for (const [x, side] of [[alex, w.home.id], [jordan, w.away.id]]) {
        const q = (await x.call("GET", answers)).body.questions?.[0];
        const r = await x.call("POST", answers, { answers: { [q?.id]: side } });
        if (r.status !== 200) throw new Error(`a pick didn't take: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
      }
    },
  });
}
/** The final and its box kept, as the job keeps them (sports/finals.ts), with no word of the real ESPN. */
async function keepFinal(app, w) {
  const { sportsProviders } = app.load("src/lib/server/sports/index.ts");
  const { storeEvents } = app.load("src/lib/server/sports/matchup.ts");
  const { saveFinals } = app.load("src/lib/server/sports/finals.ts");
  const [espn] = sportsProviders({ base: w.espn.url });
  const day = new Date(w.espn.events.find((e) => e.id === w.event).at).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  await storeEvents(espn.id, w.league, (await espn.eventsOn(w.league, day)).filter((e) => e.id === w.event));
  const kept = await saveFinals({ providers: [espn], only: [{ provider: espn.id, league: w.league, event: w.event }] });
  if (!kept.saved) throw new Error(`the final wasn't kept: ${JSON.stringify(kept)}`);
}
module.exports = { up, keepFinal };

if (require.main === module)
  (async () => {
    const { Pool } = require("pg");
    const { app: appOf } = require("./in-process");
    const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
    const app = appOf({ whole: true });
    let failed = 0;
    const check = (ok, what, got) => {
      console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 900)})`}`);
      if (!ok) failed++;
    };
    const signedIn = async ({ user, pass, headers }) => {
      const as = await app.signIn(user, pass);
      return { call: async (method, url, body) => ((r) => ({ status: r.status, body: r.json ?? r.text }))(await as(method, url, body, headers)) };
    };
    let w = null;
    const OVER = process.argv.includes("--over");
    try {
      w = await up(pool, OVER ? { signedIn, over: 30 } : { signedIn, into: 200 });
      if (OVER) await keepFinal(app, w);
      const ids = Object.fromEntries((await pool.query(`SELECT id, replace(username, 'zt_nd_', '') AS who FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`)).rows.map((r) => [r.who, r.id]));
      const phones = {};
      for (const who of ["alex", "jordan", "riley"]) phones[who] = await app.signIn(fixture.username(who), fixture.PASSWORD);
      /** As of `m` minutes past the first play. */
      const ask = async (who, m, over = false) => {
        const r = await phones[who]("GET", `/api/party/games?league=${w.league}&event=${w.event}&at=${Math.floor(w.first + m * 60_000)}${over ? "&over=1" : ""}`, undefined, { ...w.headers, "x-gys-as": ids[who] });
        if (r.status !== 200) throw new Error(`${r.status} ${r.text}`);
        return r.json.games;
      };
      const sum = (g) => Math.round(g.people.reduce((n, p) => n + (Number(p.points ?? 0) || 0), 0) * 10) / 10;
      const draftOf = (gs) => gs.find((g) => g.people.length);
      const pickOf = (gs) => gs.find((g) => g.pick);
      const steps = [];
      const end = (w.last - w.first) / 60_000 + 1;
      for (const m of [-1, 5, 45, 90, 140, OVER ? end : 199]) steps.push({ m, g: draftOf(await ask("alex", m, m === end)) });
      const totals = steps.map((s) => (s.g ? sum(s.g) : null));
      console.log(`      points by then: ${totals.join(", ")}`);
      check(steps.every((s) => !!s.g), "asked as of six moments, the draft's there at each", steps);
      check(totals[0] === 0 && steps[0].g.place === null && !steps[0].g.table.length, "before the first play there's nothing in it", steps[0].g);
      check(totals.every((n, i) => !i || n >= totals[i - 1] - 3) && totals[2] < totals.at(-1), "and it grows as the plays come", totals);
      const early = await ask("alex", 45);
      if (!OVER) {
        const mine = await ask("alex", 200);
        check(mine.length === 2 && !!draftOf(mine) && !!pickOf(mine), "Alex has both of his on it", mine);
        check(mine.every((g) => g.couch === "ZT Survivor 51"), "by the couch they're on", mine.map((g) => g.couch));
        check((await ask("riley", 200)).length === 0, "Riley, on that couch and in neither, has none");
        const hers = draftOf(await ask("jordan", 200));
        check(hers && !hers.people.some((p) => draftOf(mine).people.some((x) => x.name === p.name)), "Jordan's players are Jordan's", hers);
        check(pickOf(early).pick === w.home.name, "the pick says who", pickOf(early));
        const d = draftOf(mine);
        check(d.people.every((p) => /^\d+$/.test(p.athlete ?? "")), "each player's found by ESPN's id, for their picture", d.people);
        const bots = d.table.filter((r) => r.face === "robot").length;
        check(d.table.every((r) => r.face && r.colour) && bots === 2 && new Set(d.table.filter((r) => r.face !== "robot").map((r) => r.face)).size === 2, "everybody in the table has their face and their colour, and a computer's is a robot's", d.table);
        check(!/userId|"seat"|zt_nd_\w+@/.test(JSON.stringify(mine)) && !Object.values(ids).some((id) => JSON.stringify(mine).includes(id)), "and nobody's account is in it", mine);
      } else {
        const done = await ask("alex", end, true);
        check(sum(draftOf(early)) < sum(draftOf(done)), "over live, a phone still in the 1st half has what there was then", [draftOf(early), draftOf(done)]);
        const p = pickOf(early);
        check(!!p && !p.place && !p.points && !p.table.length, "and the pick no place: it could only be the end's", p);
        const d = pickOf(done);
        check(!!d?.place && d.table.length >= 2, "at its own end, where everybody came", d);
        const told = JSON.stringify(early);
        check(!/\bwon\b|final|\bwin\b/i.test(told), "nothing in it says how it ended", told);
      }
    } catch (e) {
      check(false, `it stopped: ${e.stack}`);
    } finally {
      await live.down(pool, w).catch((e) => console.error(e.message));
      await app.close();
      await pool.end();
    }
    // The other half in a process of its own: the world's connections end with it.
    if (!OVER) {
      console.log("\n-- the game over, for everybody but this phone --");
      failed += require("child_process").spawnSync(process.execPath, [__filename, "--over"], { stdio: "inherit" }).status ? 1 : 0;
    }
    console.log(failed ? "\nwrong" : "\nall right");
    process.exit(failed ? 1 : 0);
  })();
