// Dev-only check of the couch's word on a season game's own question (docs/PLAN-create-a-game.md B0; db/migrations/0472_couch_words;
// src/lib/server/couch-words.ts; the rule src/lib/game/couch-word.js, the couch's own moments' rule: whoever runs the game settles it
// alone, otherwise the answer two or more give stands, one answer waits) against the local database, at the module level (no dev
// server, no screens: its Say move is B2's).
//   up    a zt- league of 3 playing a game of questions with your own questions settled by the couch: an over/under in minutes and a
//         yes or no, asked each episode, Episodes 1 to 3 with results through 2; nobody runs it (no memberships), so agreeing settles
//   then  Episode 1: one says 47 minutes (waits), a second says 40 (still nothing agreed), a third says 40 (40 stands, graded under
//         45.5); Episode 2: one says yes, one no (waits); refused: Episode 3 before its results, someone who's seen only Episode 1
//         on 2, an answer a yes or no doesn't take, a question the couch doesn't settle
//   down  the league and its words go (ON DELETE CASCADE)
//
//   node scripts/dev-test/check-couch-words.js [--keep]
//
// Needs the local database migrated (npm run migrate). Touches zt- rows only; refuses a non-local database. Reusable: the league is
// made in place from the engine (state-logic setGame), so any own-question shape can be tried by editing ASK. Whoever runs the game
// settling it alone is tests/create-own-question.test.js's (it needs a membership, so an account).
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const G = require("../../src/lib/game/game-spec/index.js");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-couch-words runs against a local database only");
const keep = process.argv.includes("--keep");
let failures = 0;
const check = (ok, label, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `\n      ${detail}` : ""}`);
};
const H = 3600 * 1000;
const ASK = [
  { id: "own-ou", ask: "The endurance challenge lasts?", own: true, answer: "overUnder", line: 45.5, unit: "minutes", points: 2, asked: "each", settle: { by: "couch" } },
  { id: "own-yn", ask: "Does someone cry?", own: true, answer: "yesNo", points: 1, asked: "each", settle: { by: "couch" } },
];

/** A league of three on a game of your own questions, Episodes 1 to 3, results through `through`. */
function stateOf(through) {
  const s = S.defaultState();
  S.updateSettings(s, "showId", "survivor");
  for (let i = 0; i < 6; i++) S.addCastaway(s, `C${i}`);
  s.players = ["ann", "bo", "cy"].map((id) => ({ id, name: id, color: "#000" }));
  S.updateSettings(s, "setupComplete", true);
  const problems = S.setGame(s, { get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, span: { from: 1, to: 3 }, ask: ASK }, { ctx: { moments: [], results: true, winner: true, votes: true } });
  if (problems.length) throw new Error(JSON.stringify(problems));
  for (let n = 1; n <= 3; n++) S.ensureEpisodeNumber(s, n, false);
  for (let n = 1; n <= through; n++) S.addElimination(s, s.episodes.find((e) => e.number === n).id, s.castaways[n].id, "Voted Out");
  return s;
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const W = jiti("../../src/lib/server/couch-words.ts");
  const id = crypto.randomUUID();
  const T0 = Date.parse("2026-12-10T03:00:00Z");
  try {
    let state = stateOf(2);
    await pool.query("INSERT INTO leagues (id, name, slug, join_code, state) VALUES ($1, $2, $3, $4, $5)", [id, "zt-couch-words", `zt-couch-words-${id.slice(0, 8)}`, `ZT${id.slice(0, 6)}`, JSON.stringify(state)]);
    const say = (who, question, episode, answer, at, mark = null) => W.sayWord(id, state, { userId: who, mark, question, episode, answer }, new Date(at));
    const grade = async (question, episode, view = state) => {
      const facts = { ...S.AnswerLogic.facts(view), couch: await W.couchWordsFor(id, state, view) };
      return G.verdictOf(G.fullQuestion(ASK.find((q) => q.id === question)), episode, facts);
    };

    // Episode 1: one answer waits; two different, still nothing; a second 40 settles it.
    let r = await say("zt-a", "own-ou", 1, 47, T0);
    check(r.word.state === "waiting", "one answer waits for a second", JSON.stringify(r.word));
    check((await grade("own-ou", 1)).state === "waiting", "not graded while it waits");
    r = await say("zt-b", "own-ou", 1, 40, T0 + H);
    check(r.word.state === "waiting", "47 and 40: nothing agreed", JSON.stringify(r.word));
    r = await say("zt-c", "own-ou", 1, 40, T0 + 2 * H);
    check(r.word.state === "final" && r.word.answer === 40 && r.word.by === "agreed", "a second 40: 40 stands", JSON.stringify(r.word));
    check((await grade("own-ou", 1)).value === 40, "graded at 40 (under 45.5)");
    r = await say("zt-a", "own-ou", 1, 40, T0 + 3 * H);
    check(r.word.answer === 40, "changing your answer to agree keeps it");
    // Episode 2: yes and no, nothing agreed: waiting.
    await say("zt-a", "own-yn", 2, "yes", T0 + 30 * H);
    await say("zt-b", "own-yn", 2, "no", T0 + 31 * H);
    check((await grade("own-yn", 2)).state === "waiting", "yes against no: waiting");

    // Refused.
    const refused = async (fn, status, label) => {
      try {
        await fn();
        check(false, label, "it was taken");
      } catch (e) {
        check(e.status === status, label, `${e.status}: ${e.message}`);
      }
    };
    state = stateOf(2);
    await refused(() => say("zt-a", "own-yn", 3, "yes", T0), 409, "Episode 3 before its results: 409");
    await refused(() => say("zt-c", "own-yn", 2, "yes", T0, 1), 403, "a seat that's seen only Episode 1 says nothing about 2: 403");
    await refused(() => say("zt-a", "own-yn", 1, "maybe", T0), 400, "an answer a yes or no doesn't take: 400");
    await refused(() => say("zt-a", "nope", 1, "yes", T0), 404, "a question the couch doesn't settle: 404");
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
  } finally {
    if (!keep) await pool.query("DELETE FROM leagues WHERE id = $1 AND name LIKE 'zt-%'", [id]);
    await pool.end();
    console.log(failures ? `${failures} FAILED` : "ALL PASS");
    process.exitCode = failures ? 1 : 0;
  }
})();
