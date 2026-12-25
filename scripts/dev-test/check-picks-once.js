// Dev-only check: who wins, picked once (src/lib/server/sports/week-picks.ts; docs/design-round/league-games-spec.md, 6): a week's picks are always there with
// nobody starting them, everybody's on one sheet, and nobody's asked twice. No browser and no server: the app's own routes, in this process.
//
//   nobody's made one   a first pick makes the week's sheet and puts you in it; two first picks at the same instant make one; the friend's joins it
//   one's been made     a week's Pick'em somebody started is that week's sheet, and nothing beside it is made
//   no fuss             nobody's phone hears that somebody's on the sheet, and the Schedule's card goes by it
//   the others          every other game of yours that asks the same has it, whichever page you picked on; one ranked by how sure, and a friend's, don't
//   all at once         more picks in one second than the pool has connections: none waits for another's
//   a night             a league with a game most nights: Christmas Day's five, never that week's forty-five
//   closed              a game that's begun takes nothing, and says why; the rest of what was sent is kept
//
//   GYS_CLOCK_FILE=.ui-atlas/league-games/picks-clock.json GYS_ESPN_KEPT=.ui-atlas/league/espn \
//     node --require ./scripts/dev-test/fake-clock.cjs --require ./scripts/dev-test/espn-kept.cjs scripts/dev-test/check-picks-once.js --db=<a copy of friend-week-world.js's>
//
// It leaves its games behind: give it a database of its own (CREATE DATABASE ... TEMPLATE ...). zt_ people only, a database on this machine only.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
if (!arg("db")) throw new Error("--db: a database of its own");
process.env.AUTH_DATABASE_URL = (process.env.AUTH_DATABASE_URL || "").replace(/\/[^/?]+(\?|$)/, `/${arg("db")}$1`);
const app = require("./in-process").app({ whole: true });
const NFL = "football/nfl";

let bad = 0;
const ok = (yes, what, more) => {
  if (!yes) bad++;
  console.log(`${yes ? "ok  " : "FAIL"} ${what}${yes || more === undefined ? "" : `\n       ${JSON.stringify(more).slice(0, 700)}`}`);
};

(async () => {
  const { pool } = app.load("src/lib/server/pool.ts");
  const rows = async (sql, values) => (await pool.query(sql, values)).rows;
  const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/league/friend-week.json"), "utf8"));
  const sports = { "x-gys-sports": "" };
  const phone = async (who) => {
    const ask = await app.signIn(`zt_nd_${who}`, "zt-pass-12345");
    // (The kept answers stand in for ESPN here, so no stand-in is named.)
    return async (method, url, body) => {
      const r = await ask(method, url, body, sports);
      return { status: r.status, body: r.json };
    };
  };
  const [alex, riley] = [await phone("alex"), await phone("riley")];
  const id = Object.fromEntries((await rows(`SELECT id, replace(username, 'zt_nd_', '') AS who FROM "user" WHERE username LIKE 'zt_nd_%'`)).map((u) => [u.who, u.id]));
  const at = `/api/sports/couch/picks?couch=${W.couch}`;
  const table = async (as) => (await as("GET", `${at}&league=${NFL}`)).body;
  const pick = (as, picks) => as("POST", at, { league: NFL, picks });
  /** This week's real games, in the order they start. */
  const week = await rows("SELECT e.event_id AS id, e.starts_at AS at, e.season_id, e.episode, e.teams FROM season_events e JOIN sports_slates s ON s.season_id = e.season_id WHERE s.league = $1 AND e.starts_at BETWEEN $2 AND $2::timestamptz + interval '6 days' ORDER BY 2, 1", [NFL, new Date()]);
  const [home, away] = [0, 1].map((n) => (g) => String(g.teams[n].id));
  const sheets = () => rows("SELECT id, name, settings->>'startEpisode' AS ep FROM leagues WHERE couch_id = $1 AND deleted_at IS NULL AND settings->>'startEpisode' = $2 AND settings->>'endEpisode' = $2 AND COALESCE(settings->'game'->'ask', settings->'questions')->0->>'each' = 'game'", [W.couch, String(week[0].episode)]);
  const said = async (leagueId, who) => (await rows("SELECT a.question, a.episode, a.answer FROM game_answers a JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id WHERE a.league_id = $1 AND m.user_id = $2", [leagueId, id[who]])).map((r) => r.answer);
  console.log(`     ${week.length} games this week, the first ${week[0].at.toISOString()}; now ${new Date().toISOString()}`);

  // Picked one at a time before there was a sheet for everybody (the matchup's old Who wins): it comes along to the sheet.
  await riley("POST", `/api/sports/call?couch=${W.couch}`, { league: NFL, event: week[11].id, team: home(week[11]), side: home(week[11]) });

  // ---- nobody's made one ----
  ok(!(await sheets()).length && (await table(alex)).due.sheet === null && (await table(alex)).due.left === week.length, "nobody's started this week's, and all of it is there to pick", (await table(alex)).due);
  const both = await Promise.all([pick(alex, { [week[0].id]: home(week[0]) }), pick(riley, { [week[0].id]: away(week[0]) })]);
  const made = await sheets();
  ok(both.every((r) => r.status === 200 && !r.body.refused.length) && made.length === 1, "two first picks at the same instant make one sheet", { both, made });
  const sheet = made[0].id;
  ok(both.every((r) => r.body.sheet.leagueId === sheet) && (await said(sheet, "alex"))[0][week[0].id] === home(week[0]) && (await said(sheet, "riley"))[0][week[0].id] === away(week[0]), "and each of them is on it");
  ok((await said(sheet, "riley"))[0][week[11].id] === home(week[11]), "with what she'd picked before there was one", (await said(sheet, "riley"))[0]);
  const quick = await Promise.all(week.slice(1, 5).map((g) => pick(alex, { [g.id]: away(g) })));
  ok(quick.every((r) => r.status === 200) && Object.keys((await said(sheet, "alex"))[0]).length === 5, "four quick picks are all kept", (await said(sheet, "alex"))[0]);
  const t = await table(alex);
  ok(t.due.left === week.length - 5 && t.due.sheet.leagueId === sheet && t.due.sheet.mine && t.justPicks.includes(sheet), "the tab counts what's left, and knows whose sheet it is", t.due);
  await pick(alex, { [week[1].id]: null });
  ok(!(week[1].id in (await said(sheet, "alex"))[0]), "one taken back is taken back");
  const open = await alex("POST", at, { league: NFL, open: week[2].id });
  ok(open.body.sheet.leagueId === sheet && (await sheets()).length === 1, "asked for, it's the same sheet");

  // ---- the others ----
  const season = week[0].season_id;
  const spec = (over, each) => ({ spec: 1, pool: { of: "cast", where: null }, get: { by: "none" }, count: null, score: { by: "answers" }, rank: { by: over.rank ?? "total" }, closes: "start", span: over.span, ask: [{ id: "winner", ask: "Who wins?", answer: "side", ...(each ? { each: "game" } : {}), ...(over.ask ?? {}), asked: "each", points: 1, settle: { by: "final", take: "winner" }, closes: "start" }] });
  const start = async (as, name, over, on = season, each = true) => {
    const r = await as("POST", `/api/seasons/${on}/start?couch=${W.couch}`, { spec: spec(over, each), name, tell: false, another: true });
    if (r.status !== 200) throw new Error(`${name}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body.leagueId;
  };
  const ep = week[0].episode;
  const faceoff = await start(alex, "Head-to-head picks", { rank: "matchups", span: { from: ep, to: ep + 1 } });
  const sure = await start(alex, "Confidence pool", { ask: { confidence: true }, span: { from: ep, to: ep } });
  await pick(alex, { [week[5].id]: home(week[5]) });
  ok((await said(faceoff, "alex"))[0]?.[week[5].id] === home(week[5]), "another game of mine that asks the same has it", await said(faceoff, "alex"));
  ok(!(await said(sure, "alex")).length, "one ranked by how sure doesn't: a pick there is a rank as well");
  // Picked on that game's own page, it's on the sheet too.
  const own = await alex("POST", `/api/seasons/${season}/answers?league=${faceoff}`, { episode: ep, answers: { winner: { ...(await said(faceoff, "alex"))[0], [week[6].id]: away(week[6]) } } });
  ok(own.status === 200 && (await said(sheet, "alex"))[0][week[6].id] === away(week[6]), "and one picked on another game's own page is on the sheet", await said(sheet, "alex"));
  ok(!(week[6].id in (await said(sheet, "riley"))[0]), "a friend's is theirs alone");
  // One at a time: a game on one real game alone.
  const one = await alex("POST", `/api/sports/call?couch=${W.couch}`, { league: NFL, event: week[7].id, team: home(week[7]), side: home(week[7]) });
  await pick(alex, { [week[7].id]: away(week[7]) });
  ok((await said(one.body.game.leagueId, "alex"))[0] === away(week[7]), "a game on that one alone follows a change of mind", await said(one.body.game.leagueId, "alex"));

  // On both, a game's card on the Schedule is the week's sheet's, whichever of the two was there first.
  const card = async (as, g) => (await as("GET", "/api/sports/mine")).body.games.find((x) => x.event === g.id);
  const [older, newer] = [await card(riley, week[11]), await card(alex, week[7])];
  ok([older, newer].every((c) => c?.leagueId === sheet && c.pick), "the Schedule goes by the week's sheet, with a game on that one alone started before it or after", { sheet, older, newer });

  // A game started or joined after comes with what's been picked: nothing asked again.
  const later = await start(alex, "Another head-to-head", { rank: "matchups", span: { from: ep, to: ep } });
  const has = (await said(later, "alex"))[0] ?? {};
  const onSheet = (await said(sheet, "alex"))[0];
  ok(JSON.stringify(Object.entries(has).sort()) === JSON.stringify(Object.entries(onSheet).sort()) && Object.keys(has).length > 5, "a game started after has every pick already made", { has, onSheet });
  await riley("POST", `/api/couches/${W.couch}/games/${later}`, { action: "join" });
  ok((await said(later, "riley"))[0]?.[week[0].id] === away(week[0]), "and so has whoever joins it, their own", await said(later, "riley"));

  // On the sheet by picking, nobody's phone is told of it; one joined by its button tells whoever's in it, as ever.
  const told = async (g) => (await rows("SELECT 1 FROM notifications WHERE key LIKE $1", [`joined:${g}:%`])).length;
  for (let i = 0; i < 20 && !(await told(later)); i++) await new Promise((r) => setTimeout(r, 500));
  ok((await told(later)) > 0 && !(await told(sheet)), "somebody else picking is no news to anybody's phone", { later: await told(later), sheet: await told(sheet) });

  // Fourteen turns at once: more of them than the pool has connections, so none may hold one and wait for another's.
  const from = Date.now();
  const lot = await Promise.race([Promise.all(week.slice(8, 15).flatMap((g) => [pick(alex, { [g.id]: home(g) }), pick(riley, { [g.id]: away(g) })])), new Promise((r) => setTimeout(() => r(null), 60_000))]);
  const [hers, mine] = [(await said(sheet, "riley"))[0], (await said(sheet, "alex"))[0]];
  ok(lot?.every((r) => r.status === 200) && week.slice(8, 15).every((g) => mine[g.id] === home(g) && hers[g.id] === away(g)), "fourteen picks in the same second are all kept", { lot: lot?.map((r) => r.status) ?? "still waiting after a minute", mine, hers });
  console.log(`     in ${Date.now() - from} ms`);

  // ---- closed: the first game's under way ----
  const before = (await said(sheet, "alex"))[0];
  fs.writeFileSync(process.env.GYS_CLOCK_FILE, JSON.stringify({ at: new Date(week[0].at.getTime() + 20 * 60_000).toISOString(), set: performance.timeOrigin + performance.now() }));
  await new Promise((r) => setTimeout(r, 1600));
  const late = await pick(alex, { [week[0].id]: away(week[0]), [week[9].id]: away(week[9]), [week[10].id]: "999" });
  const now = (await said(sheet, "alex"))[0];
  ok(now[week[0].id] === before[week[0].id] && now[week[9].id] === away(week[9]) && now[week[10].id] === before[week[10].id], "a game that's begun takes nothing, nor is somebody who isn't playing a pick; the rest is kept", { late, now });
  ok(late.body.refused.map((r) => r.why).sort().join() === "Pick one of its two teams,Picks closed at kickoff", "and each of the two says why", late.body);
  const casey = await phone("casey");
  const joined = await pick(casey, { [week[9].id]: away(week[9]) });
  ok(joined.body.sheet?.leagueId === sheet && (await said(sheet, "casey"))[0][week[9].id] === away(week[9]), "somebody who starts on Sunday walks into the same sheet", joined);
  // One tap on one game isn't a promise of the rest; two are.
  const asks = async (as) => (await as("GET", "/api/me/home")).body.moves.filter((m) => m.leagueId === sheet).map((m) => m.text);
  const [one1] = [await asks(casey)];
  await pick(casey, { [week[10].id]: away(week[10]) });
  ok(!one1.length && (await asks(casey)).length === 1, "one pick puts nothing on Home; two put the rest of the week there", { one1, two: await asks(casey) });
  // But somebody who came for the week's picks, by their link or their button, is asked for the rest from their first; and one taken back, they're still on it.
  const sam = await phone("sam");
  const came = await sam("POST", `/api/couches/${W.couch}/games/${sheet}`, { action: "join" });
  await pick(sam, { [week[9].id]: away(week[9]) });
  const rest = await asks(sam);
  await pick(sam, { [week[9].id]: null });
  ok(came.status === 200 && rest.length === 1 && (await rows("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [sheet, id.sam])).length === 1, "whoever came for the week's picks is asked for the rest from their first, and is still on it with none", { came, rest });
  const member = async (who) => (await rows("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [sheet, id[who]])).length;
  await pick(casey, { [week[9].id]: null });
  const still = await member("casey");
  await pick(casey, { [week[10].id]: null });
  ok(still === 1 && (await member("casey")) === 0 && (await member("riley")) === 1, "the last of theirs taken back, they're off it again, and nobody else is", { still });
  ok((await alex("POST", at.replace(W.couch, "00000000-0000-4000-8000-000000000000"), { league: NFL, picks: { [week[9].id]: home(week[9]) } })).status >= 400, "nor on a couch I'm not on");
  // ---- a league with a game most nights: Christmas Day's own, never the forty-five of that week ----
  const NBA = "basketball/nba";
  const five = (await alex("GET", `/api/sports/week?from=2026-12-25&also=${NBA}&only=1&to=2026-12-25`)).body.days.flatMap((d) => d.games).filter((g) => g.league === NBA);
  // (With that whole week's there already, somebody's, and one of the five picked on it: Christmas is a sheet of its own all the same, and that pick's on both.)
  const byWeek = await app.load("src/lib/server/sports/find.ts").addSlate(id.alex, { league: NBA, slate: {} }, {});
  const wk = (await rows("SELECT episode FROM season_events WHERE season_id = $1 AND event_id = $2", [byWeek.seasonId, five[2].id]))[0].episode;
  const long = await start(alex, "Pick'em", { span: { from: wk, to: wk } }, byWeek.seasonId);
  const early = await alex("POST", `/api/seasons/${byWeek.seasonId}/answers?league=${long}`, { episode: wk, answers: { winner: { [five[2].id]: five[2].sides[1].id } } });
  const first = await alex("POST", at, { league: NBA, picks: { [five[0].id]: five[0].sides[0].id } });
  const his = [(await said(first.body.sheet.leagueId, "alex"))[0], (await said(long, "alex"))[0]];
  ok(early.status === 200 && first.body.sheet.leagueId !== long && his.every((x) => x?.[five[0].id] === five[0].sides[0].id && x[five[2].id] === five[2].sides[1].id), "Christmas has its own sheet where there's one for its whole week, and what's picked on either is on both", { early: early.body, his });
  const second = await riley("POST", at, { league: NBA, picks: { [five[1].id]: five[1].sides[1].id } });
  const night = (await alex("GET", `${at}&league=${NBA}`)).body;
  const its = await rows("SELECT count(DISTINCT e.event_id)::int AS n FROM leagues l JOIN season_events e ON e.season_id = $2 AND e.episode = (l.settings->>'startEpisode')::int WHERE l.id = $1", [first.body.sheet.leagueId, first.body.sheet.seasonId]);
  ok(five.length === 5 && first.body.sheet.leagueId === second.body.sheet.leagueId && its[0].n === 5, "a night's picks are one sheet of that night's games", { five: five.length, first: first.body, second: second.body, its });
  ok(night.unit === "night" && night.due?.round.key === "2026-12-25" && night.due.games === 5 && night.due.left === 3, "and the table counts them by the night", night.due);

  console.log(bad ? `\n${bad} wrong` : "\nall right");
  await app.close();
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
