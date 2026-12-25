// Dev-only check: nobody leaves a season twice (docs/PLAN-returns.md; community-results.ts exitsInTurn). Answers come in for one episode and then an
// earlier one, as they do when a season's looked up out of order, through the app's own writes, on a database of its own that's made for it and
// dropped after. Two made-up seasons (library-fixture.js's ZT Big House): one whose rules bring nobody back, one whose rules do.
//   1. Of two exits the earlier stands, whichever came in first; the later waits and the desk's told. Every game on it stands the same.
//   2. The one that stands goes, the other goes in. One somebody decided stands over one nobody did, and its Undo puts it back.
//   3. Where people come back, both stand once there's a return between, in whatever order the three came in.
//   4. A season that has had two all along isn't gone over: nothing on it moves till something's said of one of them.
//
//   node scripts/dev-test/check-exit-turns.js [--keep]
//
// Needs AUTH_DATABASE_URL on this machine, only for its server: it makes and drops the database zt_exit_turns there. Never the real bot, and
// nothing outside this machine. Prints PASS/FAIL; exit 1 on a failure.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");

const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("check-exit-turns runs on a local server only");
const dbAt = (db) => Object.assign(new URL(url.toString()), { pathname: `/${db}` }).toString();
const NAME = "zt_exit_turns";
process.env.AUTH_DATABASE_URL = dbAt(NAME);
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "TMDB_READ_TOKEN", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
globalThis.fetch = () => Promise.reject(new Error("nothing outside this machine"));
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));

let failures = 0;
function check(ok, what, detail = "") {
  log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 900)})` : ""}`);
  if (!ok) failures++;
}

const { day, CAST, fileOf } = require("./library-fixture");
const OUT = "Evicted by House Vote";
const BACK = "wayBackCameBack";
const FIELD = "headOfHouseholdCompetitionWon";
const [ada, bea, cal, dot, eli, fay, gus] = CAST;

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
  const { importSeason } = lib("lib/server/library/import.ts");
  const C = lib("lib/server/community-results.ts");
  const F = lib("lib/server/desk-facts.ts");
  const { returnDoubts } = lib("lib/server/return-doubts.ts");
  const { deskEpisode, acceptAll } = lib("lib/server/desk-episode.ts");
  const { inbox } = lib("lib/server/desk-inbox.ts");
  const { startGame, startOptions } = lib("lib/server/start-game.ts");

  await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, role, "createdAt", "updatedAt") VALUES ('zt_turn', 'Ann', 'zt_turn@example.com', true, 'zt_turn', 'zt_turn', true, 'admin', now() - interval '60 days', now())`);
  const ann = { id: "zt_turn", name: "Ann", username: "zt_turn", role: "admin" };
  const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Porch', $1) RETURNING id", [ann.id]);
  await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch.id, ann.id]);

  /** A season with six nights out, its rules bringing people back or not, and a game of each short kind on it. */
  const air = [-41, -34, -27, -20, -13, -6];
  const seasonOf = async (k, comes) => {
    const file = fileOf({ episodes: [] });
    file.show.tv = { ...file.show.tv, id: 9900001 + k * 10, name: `ZT Big House ${k}` };
    file.show.tmdb = 990001 + k * 10;
    file.rules.answer.show = file.show.tv.name;
    file.season.tv = { ...file.season.tv, id: 9900003 + k * 10, episodeOrder: 6, premiereDate: day(air[0]), endDate: day(air[5]) };
    file.season.episodes = air.map((d, i) => ({ id: 9900100 + k * 10 + i, season: 3, number: i + 1, type: "regular", name: `Night ${i + 1}`, airdate: day(d), airstamp: `${day(d)}T01:00:00Z`, runtime: 60 }));
    if (comes) file.rules.answer.twists = [...(file.rules.answer.twists ?? []), { id: "wayBack", name: "The way back", summary: "Viewers vote somebody who left back in.", type: "comeback", who: "peopleWhoLeft", how: "viewersVote" }];
    const put = await importSeason(file, { go: true });
    if (!put.kept) throw new Error(`the season didn't go in: ${put.problems.join("; ")}`);
    const id = put.seasonId;
    const games = [];
    for (const g of (await startOptions(ann, id, couch.id, null)).games.filter((x) => x.fits && !x.soon && x.type).slice(0, 6)) {
      const got = await startGame(ann, id, couch.id, { game: g.key, tell: false }).catch(() => null);
      if (got) games.push(got.leagueId);
    }
    return { id, games };
  };
  /** An answer for one episode, everything it says: who went, who's back, and something somebody did. */
  const answer = (s, n, outs, backs = [], source = "bot") =>
    C.sendResults(
      {
        seasonId: s.id,
        episode: n,
        source,
        userId: null,
        couchId: null,
        covers: { people: CAST, kinds: null },
        facts: [
          ...outs.map((castawayName) => ({ kind: "elimination", castawayName, method: OUT, confidence: "high" })),
          ...backs.map((castawayName) => ({ kind: "event", castawayName, eventType: BACK, confidence: "high" })),
          { kind: "event", castawayName: gus, eventType: FIELD, confidence: "high" },
        ],
      },
      { kind: "results", text: () => "" }
    );
  const exits = async (s, name) => (await q("SELECT episode_number AS n, status FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND castaway_name = $2 ORDER BY 1", [s.id, name])).map((r) => `${r.n} ${r.status}`).join(", ");
  const factOf = async (s, n, name) => (await q("SELECT id FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND castaway_name = $2 AND episode_number = $3", [s.id, name, n]))[0].id;
  /** The night every game on it has them out in, by game: one value when they agree. */
  const inGames = async (s, name) => {
    const got = new Set();
    for (const id of s.games) {
      const [{ state }] = await q("SELECT state FROM leagues WHERE id = $1", [id]);
      const c = state.castaways.find((x) => x.name === name);
      got.add(c.status === "eliminated" ? state.episodes.find((e) => e.id === c.exitEpisodeId).number : "in");
      const twice = state.episodes.filter((e) => (e.events ?? []).some((x) => x.castawayId === c.id)).length;
      if (twice > 1 && !c.stints) got.add("twice");
    }
    return [...got].join(" and ");
  };
  const stands = async (s, name, want, night, what) => {
    const got = [await exits(s, name), await inGames(s, name)];
    check(got[0] === want && got[1] === String(night), what, got);
  };

  // ---- a show nobody comes back on ----
  const one = await seasonOf(1, false);
  check(one.games.length >= 3, `${one.games.length} games on it`);
  await answer(one, 1, [cal]);
  await answer(one, 3, [ada]);
  await stands(one, ada, "3 accepted", 3, "Episode 3's answer comes in first: Ada's out in 3");
  await answer(one, 2, [ada]);
  await stands(one, ada, "2 accepted, 3 pending", 2, "then Episode 2's says she left in it: 2 stands, 3 waits, and every game has her out in 2");
  const doubts = async (s) => ((await returnDoubts(s.id))[0]?.doubts ?? []).map((d) => `${d.episode} ${d.name}${d.held ? ` for ${d.held}` : ""}`).join(", ");
  check((await doubts(one)) === `3 ${ada} for 2`, "the desk has it as a doubt, on Episode 3", await doubts(one));
  const page = await deskEpisode(ann, one.id, 3);
  const it = page.facts.find((f) => f.name === ada);
  check(it.state === "wait" && it.twice === 2 && /Episode 2/.test(it.why) && page.returnsCheck.length === 1 && !page.comesBack, "its page says why it waits", [it.state, it.why, page.returnsCheck]);
  const items = (await inbox()).items.filter((i) => JSON.stringify(i).includes(one.id));
  check(items.length > 0 && !/Ada/.test(JSON.stringify(items)), "its Inbox says something waits, and never who", items);
  await acceptAll(ann, one.id, 3, page.facts.map((f) => f.id)).then(
    () => check(false, "Accept all leaves it for a decision of its own", "it took it"),
    (e) => check(e.status === 409, "Accept all leaves it for a decision of its own", e.message)
  );
  await answer(one, 3, [ada], [], "tiebreak");
  await answer(one, 3, [ada], [], "autopilot");
  await stands(one, ada, "2 accepted, 3 pending", 2, "two more answers that say 3 don't move it");

  await answer(one, 4, [bea]);
  const five = await answer(one, 5, [bea]);
  await stands(one, bea, "4 accepted, 5 pending", 4, "in order, it's the same: Bea's out in 4, and 5 waits");
  const [{ id: four }] = await q("SELECT er.id FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number WHERE ss.id = $1 AND er.episode_number = 4 AND er.source = 'bot'", [one.id]);
  await C.withdrawResults(four, null, ann.id);
  await stands(one, bea, "4 rejected, 5 accepted", 5, "Episode 4's answer is taken back: the one that waited goes in");
  await C.settleNow(one.id, 4, async (client) => void (await client.query("UPDATE episode_research SET withdrawn_at = NULL WHERE id = $1", [four])));
  await lib("lib/server/season-decisions.ts").syncSeasonLeagues(one.id, null);
  await stands(one, bea, "4 accepted, 5 pending", 4, "and put back, 4 stands again");
  void five;

  // Somebody's own word.
  const late = await factOf(one, 3, ada);
  const before = (await q("SELECT status, fact_status, locked_at, locked_by, applied, decided_at, decided_by FROM season_decisions WHERE id = $1", [late]))[0];
  await F.decideFact(ann, late, { decide: "yes" });
  await stands(one, ada, "2 pending, 3 accepted", 3, "somebody decides it was 3: 3 stands, and 2 waits");
  check((await doubts(one)).startsWith(`2 ${ada} for 3`), "the doubt is on 2 now", await doubts(one));
  await F.restoreFact(late, before, ann.id);
  await stands(one, ada, "2 accepted, 3 pending", 2, "undone, it's as it was");
  await F.decideFact(ann, await factOf(one, 2, ada), { decide: "no" });
  await stands(one, ada, "2 rejected, 3 accepted", 3, "somebody takes 2 out instead: 3 goes in by its own answers");

  // ---- one that's had two all along ----
  await q("UPDATE season_decisions SET status = 'accepted', fact_status = 'confirmed' WHERE id = $1", [await factOf(one, 5, bea)]);
  const held = async () => JSON.stringify(await q("SELECT episode_number, status, decided_at FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND castaway_name = $2 ORDER BY 1", [one.id, bea]));
  const was = await held();
  await answer(one, 5, [bea, dot], [], "autopilot");
  await answer(one, 4, [bea], [], "autopilot");
  check((await held()) === was, "a season that has had two all along isn't gone over by an answer that moves neither", [was, await held()]);
  check((await doubts(one)).includes(`5 ${bea}`), "the desk is told of it, though", await doubts(one));

  // ---- a show people come back on: the three in every order ----
  const said = [[2, [eli], []], [4, [], [eli]], [5, [eli], []]];
  const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const ends = [];
  for (const [i, order] of orders.entries()) {
    const s = await seasonOf(i + 2, true);
    const path = [];
    for (const at of order) {
      await answer(s, said[at][0], said[at][1], said[at][2]);
      path.push(`${await exits(s, eli)} (${await inGames(s, eli)})`);
    }
    ends.push([order.map((x) => said[x][0]).join(), path]);
    if (i === 1) check(path[1] === "2 accepted, 5 pending (2)", "where people come back, a second exit waits while nothing says they did", path);
    check((await doubts(s)) === "", `answers for ${order.map((x) => said[x][0]).join(", ")}: nothing left for the desk`, await doubts(s));
  }
  check(ends.every(([, p]) => p[2] === "2 accepted, 5 accepted (5)"), "out, back and out again, in any order: both exits stand, and every game has the last", ends);
  void fay;

  while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
  await lib("lib/server/pool.ts").pool.end();
  await own.end();
  if (!process.argv.includes("--keep")) await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.end();
  log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
