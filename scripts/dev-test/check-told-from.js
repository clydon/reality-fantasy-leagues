// Dev-only check: what a show springs on everybody partway through a season is told only to somebody who's seen the episode it was from
// (docs/SHOW-GAPS.md row 26; formats/told.js, season-file.ts LaterRules), through the app's own routes, on a database of its own that's made for
// it and dropped after. The season is made up (library-fixture.js's ZT Big House), and from Episode 4 it has a way back in, a place to wait for
// it, a stage of its own and a vote that sends two home, all with names nothing else has. Two people on a couch play every short game on it, live
// and at their own pace, some started by each: Ann has seen all six episodes, Bob two.
//   1. The file: a season's later changes go in with it, and one the rules tell from the start is refused.
//   2. Every answer Bob's phone can ask for (every GET route a season, its games and his Home have) is the same, to the byte but for times, whether
//      the change is there or not; and none has a word of it. So is what he'd be offered in Start a game, and what a game he runs says to him.
//   3. Ann is told: How it works, Scoring, the points it brings in a game started before it. Whoever runs a game and the desk see who isn't told.
//   4. Bob gets to Episode 4, and is told then, with what it means for his games.
//
//   node scripts/dev-test/check-told-from.js [--keep] [--prop] [--show=<route>]
//
// --prop: the door propped open (the compiled rules without what they were before): the second part must fail, and it exits 0 only if it does.
// --show: prints both answers of one route. Needs AUTH_DATABASE_URL on this machine, only for its server: it makes and drops zt_told_from there.
// Nothing outside this machine is asked. Prints PASS/FAIL; exit 1 on a failure.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("check-told-from runs on a local server only");
const dbAt = (db) => Object.assign(new URL(url.toString()), { pathname: `/${db}` }).toString();
const NAME = "zt_told_from";
process.env.AUTH_DATABASE_URL = dbAt(NAME);
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "TMDB_READ_TOKEN", "RESEND_API_KEY", "KLIPY_API_KEY", "REDDIT_CLIENT_ID"]) process.env[k] = "";
const { app: inProcess } = require("./in-process");
globalThis.fetch = () => Promise.reject(new Error("nothing outside this machine"));
const PROP = process.argv.includes("--prop");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));

let failures = 0;
function check(ok, what, detail = "") {
  log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 900)})` : ""}`);
  if (!ok) failures++;
  return ok;
}

const { day, CAST, fileOf } = require("./library-fixture");
const OUT = "Evicted by House Vote";
const FROM = 4;
/** What the show sprang: nothing else in the season has these words. */
const LATER = {
  from: FROM,
  says: "The Zebra Door opens: whoever's been evicted can win a way back in",
  blocks: {
    twists: [{ id: "zebraDoor", name: "The Zebra Door", summary: "Whoever's been evicted waits in the Attic and one of them wins a way back in.", type: "comeback", who: "peopleWhoLeft", how: "winHeadToHead", place: "the Attic" }],
    customMoments: [{ id: "zebraBell", label: "Rang the zebra bell", question: "Did they ring the zebra bell?", counted: "yesNo", answeredBy: "research", reliability: "reliable" }],
    points: { zebraBell: 3 },
    season: { phases: [{ id: "zebraWeeks", name: "Zebra Weeks", starts: { type: "announced" }, changes: [], summary: "Whoever is in the Attic fights for a way back." }] },
  },
};
const WORDS = /zebra|attic|came ?back|come back into|sprang|\btold\b"/i;

async function main() {
  const admin = new Pool({ connectionString: dbAt("postgres") });
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${NAME}`);
  const own = new Pool({ connectionString: dbAt(NAME) });
  const { getMigrations } = await import("better-auth/db/migration");
  const { username, admin: roles } = await import("better-auth/plugins");
  await (await getMigrations({ database: own, plugins: [username(), roles()] })).runMigrations();
  await require("../../db/migrate.js").migrate(own);
  const q = async (s, p) => (await own.query(s, p)).rows;
  const app = inProcess({ whole: true });
  const lib = (p) => app.load(`src/lib/${p}`);

  // ---- 1. the file ----
  const air = [-41, -34, -27, -20, -13, -6];
  const fileWith = (later) => {
    const file = fileOf({ episodes: [] });
    file.season.tv = { ...file.season.tv, episodeOrder: 9, premiereDate: day(air[0]), endDate: day(15) };
    file.season.episodes = [...air, 1, 8, 15].map((d, i) => ({ id: 9900100 + i, season: 3, number: i + 1, type: "regular", name: `Night ${i + 1}`, airdate: day(d), airstamp: `${day(d)}T01:00:00Z`, runtime: 60 }));
    if (later) file.season.rules = { phaseStarts: { zebraWeeks: FROM }, later };
    return file;
  };
  const { importSeason } = lib("server/library/import.ts");
  const { fileProblems } = lib("game/season-file.ts");
  const wrong = [
    ["from the first episode", [{ ...LATER, from: 1 }]],
    ["an episode there isn't", [{ ...LATER, from: 40 }]],
    ["nothing said of it", [{ ...LATER, says: " " }]],
    ["no rules in it", [{ ...LATER, blocks: {} }]],
    ["out of order", [LATER, { ...LATER, from: 3 }]],
  ];
  check(wrong.every(([, l]) => fileProblems(fileWith(l)).length > 0) && !fileProblems(fileWith([LATER])).length, "a file's later changes are read over: each from an episode there is, in order, saying what changed", wrong.filter(([, l]) => !fileProblems(fileWith(l)).length).map(([w]) => w));
  const twice = fileWith([LATER]);
  twice.rules.answer = { ...twice.rules.answer, twists: [...(twice.rules.answer.twists ?? []), LATER.blocks.twists[0]] };
  twice.season.rules.later = [{ ...LATER, blocks: { twists: LATER.blocks.twists } }];
  const no = await importSeason(twice, { go: false });
  check(no.problems.some((p) => /gives it away/.test(p)), "a change the rules tell from the start is refused", no.problems);
  const put = await importSeason(fileWith([LATER]), { go: true });
  if (!check(put.kept, "a season with something sprung from Episode 4 goes in whole", put.problems)) throw new Error("nothing to check");
  const sid = put.seasonId;
  const Rulebooks = require("../../db/rulebooks.js");
  const bookId = (await q("SELECT rulebook_id AS id FROM show_seasons WHERE id = $1", [sid]))[0].id;
  const edits = await Rulebooks.inForceEdits(own, bookId);
  check(edits.length === 1 && edits[0].fromEpisode === FROM && edits[0].summary === LATER.says, "as a change from its episode", edits.map((e) => [e.fromEpisode, e.summary]));

  // ---- two people, every short game, some started by each before it's told ----
  const PASS = "zt-pass-12345";
  const hash = await (await import("better-auth/crypto")).hashPassword(PASS);
  const people = [];
  for (const name of ["Ann", "Bob"]) {
    const id = `zt_told_${name.toLowerCase()}`;
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, $2, $1 || '@example.com', true, $1, $1, true, now() - interval '60 days', now())`, [id, name]);
    await q(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1 || '-a', $1, 'credential', $1, $2, now(), now())`, [id, hash]);
    people.push({ id, name, username: id });
  }
  const [ann, bob] = people;
  const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Porch', $1) RETURNING id", [ann.id]);
  for (const p of people) await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch.id, p.id]);
  await q("UPDATE season_episodes SET air_at = now() + make_interval(days => number * 7 - 48) WHERE season_id = $1", [sid]);

  const { startGame, startOptions } = lib("server/start-game.ts");
  const S = require("../../src/lib/game/state-logic.js");
  const { withLeagueLock } = lib("server/db.ts");
  const games = [];
  const seat = async (id, who, mark) =>
    withLeagueLock(id, async (s, client) => {
      const p = S.addPlayer(s, who.name).id;
      await client.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, 'member', $4)", [id, who.id, p, mark]);
      if (S.gameOf(s).get.by !== "draft") return;
      s.castaways.forEach((c) => {
        const at = CAST.indexOf(c.name);
        if (at < 6) Object.assign(c, { ownerIds: [s.players[at % 2].id], acquiredVia: "draft" });
      });
      s.draftPicksMade = 6;
      s.draftForceStarted = true;
    });
  const kinds = (await startOptions(ann, sid, couch.id, null)).games.filter((g) => g.fits && !g.soon && g.type).map((g) => g.key);
  for (const [by, other] of [[ann, bob], [bob, ann]])
    for (const pace of ["live", "own"])
      for (const game of kinds) {
        const g = await startGame(by, sid, couch.id, { game, tell: false, ...(pace === "own" ? { pace: "own" } : {}) }).catch((e) => (log(`      (no ${pace} ${game} by ${by.name}: ${e.message})`), null));
        if (!g) continue;
        games.push({ id: g.leagueId, name: `${by.name}'s ${pace} ${game}`, by });
        await seat(g.leagueId, other, 0);
      }
  // And one still to start, whose questions, points and stages can be changed: Bob's.
  const sheet = await startGame(bob, sid, couch.id, { game: "questions", tell: false, from: 9 }).catch((e) => (log(`      (no later questions: ${e.message})`), null));
  if (sheet) {
    games.push({ id: sheet.leagueId, name: "Bob's later questions", by: bob });
    await seat(sheet.leagueId, ann, 0);
  }
  check(games.length >= 8, `${games.length} games on it: ${games.map((g) => g.name).join(", ")}`);
  for (const p of people) await q("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true) ON CONFLICT DO NOTHING", [p.id, sid]);

  // What happened, the same whichever way the rules are: somebody goes most nights, somebody wins something, and on 4 one's back.
  const { syncSeasonLeagues } = lib("server/season-decisions.ts");
  await q("UPDATE show_seasons SET results_by = 'admin' WHERE id = $1", [sid]);
  const RESULTS = [[1, "elimination", 9, OUT, ""], [2, "elimination", 8, OUT, ""], [3, "elimination", 7, OUT, ""], [4, "elimination", 6, OUT, ""], [5, "elimination", 5, OUT, ""], ...[1, 2, 3, 4, 5, 6].map((n) => [n, "event", n % 3, "", "headOfHouseholdCompetitionWon"])];
  for (const [n, kind, who, method, type] of [...RESULTS, [FROM, "event", 9, "", "zebraDoorCameBack"]])
    await q(
      `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, confidence, from_research, status, decided_at, created_at)
       VALUES ($1, $2, false, $3, $4, $5, $6, 'high', false, 'accepted', now() - interval '1 day', now() - interval '1 day')`,
      [sid, n, kind, CAST[who], method, type]
    );
  await syncSeasonLeagues(sid, null);
  const mark = async (p, n) => {
    await q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [p.id, sid, n]);
    await q("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [p.id, n]);
    for (const g of games)
      await withLeagueLock(g.id, async (s, client) => {
        const { rows } = await client.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [g.id, p.id]);
        const at = s.players.find((x) => x.id === rows[0].player_id);
        if (S.GhostLogic.ownPace(s)) at.lateJoin = { ...(at.lateJoin ?? { startEpisode: 1 }), catchingUp: n < 6, seenThrough: n };
      });
  };
  await mark(ann, 6);
  await mark(bob, 2);
  /** The change there or not, in the rulebook and every game on it. */
  const { pushRulebook } = lib("server/desk-rulebooks.ts");
  const sprung = async (on) => {
    await q("UPDATE rulebook_edits SET status = $2 WHERE rulebook_id = $1", [bookId, on ? "in_force" : "withdrawn"]);
    const saved = await Rulebooks.saveChain(own, bookId, {});
    if (!saved || saved.refused) throw new Error(JSON.stringify(saved));
    if (on && PROP) await q("UPDATE rulebooks SET compiled = compiled - 'told' WHERE id = $1", [bookId]);
    await pushRulebook(bookId);
  };

  // ---- 2. everything Bob's phone can ask for ----
  const asBob = await app.signIn(bob.username, PASS);
  const asAnn = await app.signIn(ann.username, PASS);
  const urls = everyRoute({ sid, couch: couch.id, games });
  const askAll = async (ask, list = urls) => {
    const got = {};
    for (const u of list) {
      const r = await ask("GET", u).catch((e) => ({ status: 0, text: String(e.message) }));
      got[u] = { status: r.status, text: plain(r.text) };
    }
    return got;
  };
  await sprung(false);
  const without = await askAll(asBob);
  const again = await askAll(asBob);
  await sprung(true);
  const withIt = await askAll(asBob);
  const short = (u) => games.reduce((x, g) => x.replaceAll(g.id, `<${g.name}>`), u.replaceAll(sid, "<season>").replaceAll(couch.id, "<couch>"));
  const read = Object.entries(without).filter(([, r]) => r.status === 200);
  log(`      ${urls.length} addresses, ${read.length} with something to read; not read: ${[...new Set(Object.entries(without).filter(([, r]) => r.status !== 200).map(([u, r]) => `${short(u).split("?")[0].replace(/<[^<]*'s [^>]*>/, "<game>")} ${r.status}`))].join(", ")}`);
  check(read.length > 60, "most of them have something to read", read.length);
  const loose = read.filter(([u, r]) => again[u].text !== r.text).map(([u]) => u);
  if (loose.length) log(`NOTE  not the same twice running, so only held to having no word of it: ${[...new Set(loose.map((u) => short(u).split("?")[0]))].join(", ")}`);
  const moved = Object.keys(without).filter((u) => !loose.includes(u) && (without[u].status !== withIt[u].status || without[u].text !== withIt[u].text));
  const said = Object.keys(withIt).filter((u) => WORDS.test(withIt[u].text) && !WORDS.test(without[u].text));
  const show = arg("show", "");
  if (show) for (const u of Object.keys(without).filter((x) => x.includes(show))) log(`---- ${short(u)}\n${without[u].text.slice(0, 6000)}\n---- with it\n${withIt[u].text.slice(0, 6000)}`);
  const told2 = failures;
  check(!moved.length, `Bob, on 2, can't tell from any answer that anything's to come`, moved.slice(0, 30).map((u) => `${short(u)}: ${parts(without[u].text, withIt[u].text)}`).join("\n        "));
  check(!said.length, "nor is there a word of it in one", said.slice(0, 20).map((u) => `${short(u)}: ${near(withIt[u].text)}`).join("\n        "));
  if (PROP) {
    log(failures > told2 ? "PROPPED OPEN, and it fails: the check sees what gets out" : "FAIL  propped open, and the check never saw it");
    await end(admin, own, app);
    process.exit(failures > told2 ? 0 : 1);
  }

  // ---- 3. Ann, who's seen it ----
  const c = `couch=${couch.id}`;
  const how = await asAnn("GET", `/api/seasons/${sid}/how-it-works?${c}`);
  check(/Zebra Door/.test(how.text) && /the Attic/.test(how.text), "Ann, who's seen it, has it on How it works");
  const line = how.json.how.updates.shown.find((u) => u.episode === FROM);
  check(line && line.detail.includes("Zebra Door opens") && !!line.note, "as news from Episode 4, with what it means for the game", line);
  const lineup = games.find((g) => g.name === "Ann's live weeklyLineup");
  const points = await asAnn("GET", `/api/leagues/${lineup.id}/points`);
  check(/Came back/i.test(points.text), "and on Scoring, in a game started before it was told", points.json?.scoring?.moments?.map((m) => m.label) ?? points.text.slice(0, 300));
  const state = (await q("SELECT state FROM leagues WHERE id = $1", [lineup.id]))[0].state;
  const { castStats } = lib("game/cast-stats.ts");
  void castStats;
  check(S.formatOf(state).events.some((e) => e.id === "zebraDoorCameBack") && state.episodes.find((e) => e.number === FROM).returns?.length === 1, "the game itself has it all along: somebody's back in from Episode 4");

  const wizard = await asAnn("GET", `/api/seasons/${sid}/start?${c}&wizard=1`);
  check(/zebraDoorCameBack/.test(wizard.text) && /zebraBell/.test(wizard.text), "and in Start a game, by the rules as she knows them");
  // She changes what it's worth, in a game of hers: everybody's Recent changes and everybody's bell, and Bob hasn't got there.
  const change = async (points) => {
    const r = await asAnn("POST", `/api/leagues/${lineup.id}/points`, { points });
    return r.status === 200 ? r : check(false, "Ann changes the points", `${r.status} ${r.text.slice(0, 200)}`);
  };
  await change({ zebraBell: 7 });
  await change({ zebraBell: 8, headOfHouseholdCompetitionWon: 4 });
  await app.settled(11_000);
  const seen2 = await askAll(asBob, urls.filter((u) => /changes|notifications|points|me\/|\/hub|backstage\?/.test(u)));
  check(!Object.values(seen2).some((r) => WORDS.test(r.text)), "she changes what it scores: nothing Bob reads has a word of it", Object.keys(seen2).filter((u) => WORDS.test(seen2[u].text)).map((u) => `${short(u)}: ${near(seen2[u].text)}`));
  const bell = await q("SELECT user_id, title, body FROM notifications WHERE user_id = $1", [bob.id]);
  check(bell.some((b) => /changed the points/.test(b.title)) && !bell.some((b) => WORDS.test(`${b.title} ${b.body}`) || /2 things/.test(b.body)), "his bell says only what he may know", bell);
  const lines = (await q("SELECT text, episode FROM league_changes WHERE league_id = $1 AND kind = 'rules.points' ORDER BY created_at", [lineup.id])).map((x) => [x.episode, x.text]);
  check(lines.length === 2 && lines[0][0] === FROM && lines[1][0] === null && /1 thing /.test(lines[1][1]), "the line for it alone is Episode 4's, and it isn't counted in the other", lines);
  check(!/1 thing/.test(seen2[`/api/seasons/${sid}/changes?${c}`].text) || (seen2[`/api/seasons/${sid}/changes?${c}`].text.match(/what 1 thing/g) ?? []).length === 1, "and Bob's Recent changes has the other alone", seen2[`/api/seasons/${sid}/changes?${c}`].text.slice(0, 600));

  // ---- the couch's own copy of the rules (Make it ours) ----
  await q("UPDATE couches SET created_by = created_by");
  const ours = await asAnn("POST", `/api/seasons/${sid}/backstage/rules?${c}`, { action: "ours" });
  if (check(ours.status === 200, "Ann makes the rules the couch's own", `${ours.status} ${ours.text.slice(0, 300)}`)) {
    const mine = await askAll(asBob);
    check(!Object.values(mine).some((r) => WORDS.test(r.text)), "a copy keeps it to itself the same way", Object.keys(mine).filter((u) => WORDS.test(mine[u].text)).map((u) => `${short(u)}: ${near(mine[u].text)}`).slice(0, 8));
    const hers = await asAnn("GET", `/api/seasons/${sid}/how-it-works?${c}`);
    check(/Zebra Door/.test(hers.text), "and Ann still has it there");
  }

  // ---- 4. Bob gets there ----
  await mark(bob, 3);
  const three = await askAll(asBob, [...urls, ...urls.filter((u) => /\/(watch|calls|bingo|talk)\/3/.test(u)).map((u) => u.replace("/3", "/4"))]);
  check(!Object.values(three).some((r) => WORDS.test(r.text)), "Bob, on 3, is told nothing, watching Episode 4 with the couch too", Object.keys(three).filter((u) => WORDS.test(three[u].text)).map((u) => `${short(u)}: ${near(three[u].text)}`).slice(0, 8));
  await mark(bob, 4);
  const there = await asBob("GET", `/api/seasons/${sid}/how-it-works?${c}`);
  check(/Zebra Door/.test(there.text) && /the Attic/.test(there.text), "on 4, How it works tells him");
  const night = await asBob("POST", `/api/seasons/${sid}/reveal`, { episode: FROM, couch: couch.id, replay: true });
  const news = night.json?.night?.sprung;
  check(news?.says === LATER.says && news.means.length > 0, "and the night's own reveal does, with what it means for his games", news ?? night.text.slice(0, 300));
  for (const m of news?.means ?? []) log(`      ${m.game}: ${m.line}`);
  const before = await asBob("POST", `/api/seasons/${sid}/reveal`, { episode: 3, couch: couch.id, replay: true });
  check(before.status === 200 && !before.json.night?.sprung && !WORDS.test(before.text), "Episode 3's doesn't", before.text.slice(0, 200));

  await end(admin, own, app);
  log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exit(failures ? 1 : 0);
}

async function end(admin, own, app) {
  await app.settled(600);
  await app.close();
  await own.end();
  if (!process.argv.includes("--keep")) await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.end();
}

/** Every address a phone can GET about a season, its games and its couch, from the app's own route files, with the ways each is asked. */
function everyRoute({ sid, couch, games }) {
  const API = path.join(__dirname, "..", "..", "src", "app", "api");
  const out = [];
  const walk = (dir, parts) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) walk(path.join(dir, f.name), [...parts, f.name]);
      else if (f.name === "route.ts" && /export (const|async function) GET\b/.test(fs.readFileSync(path.join(dir, f.name), "utf8"))) out.push(parts);
    }
  };
  walk(API, []);
  const c = `couch=${couch}`;
  const EXTRA = {
    "seasons/[seasonId]/start": [`?${c}`, `?${c}&wizard=1`, `?${c}&wizard=1&start=here`, `?${c}&late=1`, ...games.map((g) => `?${c}&wizard=1&again=${g.id}`)],
    "seasons/[seasonId]/games": [`?${c}`, `?${c}&others=1`, `?${c}&only=1`, `?${c}&over=1`],
    "seasons/[seasonId]/answers": games.map((g) => `?league=${g.id}`),
    "seasons/[seasonId]/backstage": [`?${c}`, `?${c}&episode=2`, `?${c}&show=1`],
    "seasons/[seasonId]/stats": [`?${c}`, `?${c}&from=1&to=2`],
    "seasons/[seasonId]/what-ifs": [`?${c}`],
    "leagues/[leagueId]/points": [""],
  };
  const urls = [];
  for (const parts of out) {
    const at = parts.join("/");
    if (!/^(seasons\/\[seasonId\]|leagues\/\[leagueId\]|couches\/\[couchId\]|night\/\[seasonId\]|me\b|screen|catalog)/.test(at)) continue;
    if (/athlete|player-log|prompt|\[resultId\]|\[epId\]|join-in|team-pictures|league-art|\/picture/.test(at)) continue;
    const spread = (list, key, values) => (at.includes(`[${key}]`) ? list.flatMap((u) => values.map((v) => u.replace(`[${key}]`, v))) : list);
    let list = [at];
    list = spread(list, "seasonId", [sid]);
    list = spread(list, "couchId", [couch]);
    list = spread(list, "leagueId", games.map((g) => g.id));
    list = spread(list, "n", ["2", "3"]);
    list = spread(list, "episode", ["2", "3"]);
    if (list.some((u) => u.includes("["))) continue;
    for (const u of list) for (const how of EXTRA[at] ?? [`?${c}`]) urls.push(`/api/${u}${how}`);
  }
  return urls;
}

/** What moves by itself between two reads: times, versions, ids made afresh. */
function plain(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    return text;
  }
  return JSON.stringify(json, (k, v) => (/^(at|updatedAt|version|ticket|v|rv|sv|asOf|now|hash|decidedAt|createdAt|token|ms)$/.test(k) ? undefined : v)).replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "(when)");
}
/** The first places two answers part. */
function parts(x, y) {
  const at = [];
  const walk = (a, b, p) => {
    if (at.length >= 4 || JSON.stringify(a) === JSON.stringify(b)) return;
    if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}.${k}`);
    else at.push(`${p.slice(1)}: ${JSON.stringify(a ?? null).slice(0, 110)} / ${JSON.stringify(b ?? null).slice(0, 110)}`);
  };
  try {
    walk(JSON.parse(x), JSON.parse(y), "");
  } catch {
    return `${x.slice(0, 120)} / ${y.slice(0, 120)}`;
  }
  return at.join("; ");
}
const near = (text) => {
  const m = WORDS.exec(text);
  return m ? `…${text.slice(Math.max(0, m.index - 80), m.index + 80)}…` : "";
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
