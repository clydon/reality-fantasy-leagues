// Dev-only check of your own moments at Start (docs/PLAN-create-a-game.md B0, the plan's E8; BACKLOG 431; src/lib/server/own-moments.ts,
// start-spec.ts startFromSpec's `own`; the user, 2026-12-07: "the couch's copy, worth 0") against the local database, at the module
// level (no dev server, no screens: Start a game's "Add your own moment" is B2's), on new-fixture.js's couch (ZT Survivor 51, alex runs
// its three games, none on a copy of the rules).
//   - alex starts a draft scored by what people do (the catalog's Fantasy league on the page Start a game reads) with one moment of
//     their own, "Cries at Tribal", 3 points: the couch gets its copy (Make it ours, for alex's games), the moment is on it worth 0,
//     answered by the couch, and the new game scores it 3; the couch's other games on the copy score it 0.
//   - A second start adds another: the same copy, no second one made.
//   - Refused before anything's made: a game of questions (a moment about the game is your own question), a start with no couch,
//     six moments at once, a moment in one word.
//
//   node scripts/dev-test/check-own-moments.js [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares
// new-fixture's zt_nd_ couch with other checks: never run two at once. Prints PASS/FAIL, then ALL PASS or how many failed.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");
const fixture = require("./new-fixture");
const S = require("../../src/lib/game/state-logic.js");
const C = require("../../src/lib/game/start-gallery/index.js");
const jiti = require("jiti")(__filename, {
  alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") },
});

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-own-moments runs against a local database only");
const keep = process.argv.includes("--keep");
let failures = 0;
const check = (ok, label, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `\n      ${detail}` : ""}`);
};

(async () => {
  const pool = new Pool({ connectionString: DB });
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const couch = fx.couchId;
    const alex = { id: fx.users.alex, name: "zt_nd_alex", username: "zt_nd_alex", email: "zt_nd_alex@example.invalid", role: "user" };
    const { wizardOptions, startFromSpec } = jiti("../../src/lib/server/start-spec.ts");
    const { copyOf, gamesOn } = jiti("../../src/lib/server/ours.ts");
    const { ownMoments } = jiti("../../src/lib/server/ours.ts");
    const { leagueStates } = jiti("../../src/lib/server/league-states.ts");
    const wz = await wizardOptions(alex, sid, couch);
    const pg = C.pageFacts(wz.wizard.page);
    const draft = C.baseSpec(C.baseById("fantasy"), { from: pg.from, to: null }, pg);
    const before = await copyOf(Object.values(fx.leagues || {}).filter(Boolean));
    check(!before, "the couch starts with no copy of the rules");

    const r = await startFromSpec(alex, sid, couch, { spec: draft, name: "ZT own moments", tell: false, own: [{ label: "Cries at Tribal", counted: "yesNo", points: 3 }] });
    const states = await leagueStates([r.leagueId]);
    const game = S.gameOf(states.get(r.leagueId));
    const points = game.score.points || {};
    const id = Object.keys(points).find((k) => /cries/i.test(k));
    check(!!id && points[id] === 3, "the new game scores its own moment 3", JSON.stringify(points));
    const copy = await copyOf([r.leagueId]);
    check(!!copy, "the couch has its copy now");
    const mine = copy ? ownMoments(copy.blocks) : [];
    const m = mine.find((x) => x.id === id);
    check(!!m && m.answeredBy === "league", "the moment is on the copy, answered by the couch", JSON.stringify(mine));
    check(copy && copy.blocks.points && copy.blocks.points[id] === 0, "worth 0 on the copy", JSON.stringify(copy && copy.blocks.points));
    const on = copy ? (await gamesOn(copy.id)).map((g) => g.id) : [];
    check(on.includes(r.leagueId), "the new game plays by the copy");
    const others = on.filter((x) => x !== r.leagueId);
    const otherStates = await leagueStates(others);
    const zero = others.every((o) => S.ActiveRosterLogic.pointsFor(otherStates.get(o), id, 6) === 0);
    check(others.length > 0 && zero, `the couch's other ${others.length} games on the copy score it 0`);

    const r2 = await startFromSpec(alex, sid, couch, { spec: draft, name: "ZT own moments 2", tell: false, own: [{ label: "Hugs a rival", counted: "eachTime", points: -1 }] });
    const copy2 = await copyOf([r2.leagueId]);
    check(copy2 && copy && copy2.id === copy.id, "a second start uses the same copy");
    check(ownMoments(copy2.blocks).length === 2, "with both moments on it");

    const refused = async (body, status, label, user = alex, c = couch) => {
      try {
        await startFromSpec(user, sid, c, body);
        check(false, label, "it was started");
      } catch (e) {
        check(e.status === status, label, `${e.status}: ${e.message}`);
      }
    };
    const questions = C.baseSpec(C.baseById("overunder"), { from: pg.from, to: null }, pg);
    await refused({ spec: questions, tell: false, own: [{ label: "Cries at Tribal", points: 1 }] }, 409, "a game of questions takes none (a moment about the game is your own question)");
    await refused({ spec: draft, tell: false, own: Array.from({ length: 6 }, (_, i) => ({ label: `Moment ${i}`, points: 1 })) }, 400, "six at once: up to five");
    await refused({ spec: draft, tell: false, own: [{ label: "Hi", points: 1 }] }, 400, "a moment in a word or two");
    await refused({ spec: draft, tell: false, own: [{ label: "Cries at Tribal", points: 30 }] }, 400, "points past 20");
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
  } finally {
    if (!keep) await fixture.down(pool).catch((e) => console.log(`down: ${e.message}`));
    await pool.end();
    console.log(failures ? `${failures} FAILED` : "ALL PASS");
    process.exitCode = failures ? 1 : 0;
  }
})();
