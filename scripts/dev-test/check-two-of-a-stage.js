// Dev-only: a stage that happens twice in one episode, on the season tapes' real finales (BACKLOG 569; the user, 2026-12-19: "the
// finale of survivor had two separate immunity challenges, the app before did not let me state the two separate winners"). For each
// taped season of a show whose last taped episode research gave two people one moment (Survivor's finales: two individual immunity
// winners), it plays the night through the rules the screens and the server use (src/lib/game/live-results.ts, score-stages.ts):
//   1. research's winners are offered one a time at Score it by stage's Immunity (the 1st, then the 2nd once the 1st is said),
//      never more times than research has winners;
//   2. the couch saying them as Immunity 1 and Immunity 2 is two answers, not a split;
//   3. the draft standings score each winner, as research's own facts do (one fact a person: each counts once);
//   4. one person winning both (made up from the first winner) counts twice in the draft; a fix at the same time is a split.
// It reads the tapes only (~\rfl-tapes, TAPES_DIR to move it: scripts/dev-test/tapes.js), writes nothing, needs no database or
// server, and prints seasons and counts; the cast's names stay on this machine (nothing here is committed with them).
//
//   node scripts/dev-test/check-two-of-a-stage.js [--show=survivor]
const fs = require("fs");
const os = require("os");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const L = jiti("../../src/lib/game/live-results.ts");
const StateLogic = require("../../src/lib/game/state-logic.js");

const show = (process.argv.find((a) => a.startsWith("--show=")) || "--show=survivor").slice(7);
const root = path.join(process.env.TAPES_DIR || path.join(os.homedir(), "rfl-tapes"), show);
if (!fs.existsSync(root)) {
  console.log(`No tapes for ${show} at ${root}: nothing to check.`);
  process.exit(0);
}
const MIN = 60_000;
let pass = 0;
let fail = 0;
const ok = (cond, what) => {
  if (cond) pass++;
  else fail++;
  console.log(`  ${cond ? "ok  " : "FAIL"} ${what}`);
};

// Research's finale as the app stages it: Survivor's checklist answer (a castaway's wonIndividualImmunity) as its facts.
function finaleOf(dir) {
  const files = fs.readdirSync(dir).filter((f) => /^e\d+-full\.json$/.test(f)).sort();
  if (!files.length) return null;
  const j = JSON.parse(fs.readFileSync(path.join(dir, files[files.length - 1]), "utf8"));
  const parsed = j.parsed?.castaways ? j.parsed : j.parsed?.parsed;
  const cast = parsed?.castaways || [];
  return { episode: Number(files[files.length - 1].slice(1, 3)), winners: cast.filter((c) => c.wonIndividualImmunity === "yes").map((c) => c.name), cast: cast.map((c) => c.name) };
}

const IMM = { entry: "immunityChallenge", kind: "event", moment: "individualImmunity", method: null, byVote: false, per: 1 };
const tap = (userId, at, n = 0) => ({ userId, at, mode: "stream", confirmedAt: 1_700_000_000_000 + n });
const won = (id, who, nth, at, by = "me") => ({ id, entry: "immunityChallenge", kind: "event", moment: "individualImmunity", method: null, people: [who], segment: "immunityChallenge", slot: L.momentSlot("immunityChallenge", "immunityChallengeWon", nth), units: null, taps: [tap(by, at, at)] });
const viewer = (at, revealed = []) => ({ userId: "me", at, together: null, revealed: new Set(revealed), hidden: new Set() });

for (const season of fs.readdirSync(root).filter((d) => fs.statSync(path.join(root, d)).isDirectory()).sort()) {
  const f = finaleOf(path.join(root, season));
  if (!f || f.winners.length < 2) {
    console.log(`${show} ${season}: ${f ? `episode ${f.episode} has ${f.winners.length} immunity winner(s)` : "no full answers taped"}: skipped`);
    continue;
  }
  console.log(`${show} ${season}, episode ${f.episode}: research has ${f.winners.length} immunity winners`);
  const research = f.winners.map((name) => ({ kind: "event", castawayName: name, eventType: "individualImmunity" }));
  const read = (results, v) => L.stageKnown({ outcome: IMM, results, viewer: v, research, answered: new Set(["individualImmunity"]), researchId: (k) => `rs:${k}`, timeOf: () => null });
  // 1. One a time: the 1st (held to see), said; then the 2nd; never a 3rd.
  const said = [];
  for (let k = 1; k <= f.winners.length; k++) {
    const covered = read(said, viewer(30 * MIN));
    const id = covered.next?.id;
    const shown = id ? read(said, viewer(30 * MIN, [id])) : null;
    ok(covered.vote === k && shown?.next?.result?.people?.length === 1, `Immunity ${k}: research's winner offered alone, as the ${k === 1 ? "1st" : "2nd"}`);
    if (shown?.next?.result) said.push(won(`w${k}`, shown.next.result.people[0], k, (20 + 10 * k) * MIN));
  }
  ok(read(said, viewer(60 * MIN)).next === null, `never an Immunity ${f.winners.length + 1}`);
  ok(new Set(said.map((r) => r.people[0])).size === f.winners.length, "each winner offered once");
  // 2. Two answers, not a split; both count.
  ok(L.splits(said).size === 0 && L.counting(said).size === said.length, "two answers, both counting");
  // 3. The draft scores each, as research's facts do: a league owning the finalists, everyone starting.
  const ids = f.cast.map((_, i) => `c${i}`);
  const state = StateLogic.migrateLeagueState({
    settings: { leagueTypeId: "active-roster", activeSlots: ids.length, benchSlots: 0, showFormat: "survivor", startEpisode: f.episode },
    players: [{ id: "p1", name: "Ann", color: "#111" }],
    castaways: f.cast.map((name, i) => ({ id: ids[i], name, ownerIds: ["p1"], status: "active" })),
    episodes: [{ id: "fin", number: f.episode, events: [], lineups: { p1: ids }, scoringEvents: [] }],
  });
  const per = StateLogic.ActiveRosterLogic.pointsFor(state, "individualImmunity");
  const total = (rows) => rows.find((r) => r.playerId === "p1").total;
  const base = total(StateLogic.computeScores(state));
  const draft = total(L.draftStandings(state, f.episode, said).rows);
  ok(per > 0 && draft === base + f.winners.length * per, `the draft scores each winner (${f.winners.length} × ${per})`);
  const asResearch = structuredClone(state);
  for (const name of f.winners) StateLogic.ActiveRosterLogic.addEvent(asResearch, "fin", "individualImmunity", ids[f.cast.indexOf(name)]);
  ok(total(StateLogic.computeScores(asResearch)) === draft, "the same as research's own facts score it");
  // 4. One person winning both counts twice; a fix at the same time is a split, the latest counting.
  const twice = [won("a", f.winners[0], 1, 30 * MIN), won("b", f.winners[0], 2, 40 * MIN)];
  ok(total(L.draftStandings(state, f.episode, twice).rows) === base + 2 * per, "one person winning both: counted twice");
  const fix = [won("a", f.winners[0], 1, 30 * MIN, "riley"), won("c", f.winners[1], 1, 31 * MIN)];
  ok(L.splits(fix).size === 1 && [...L.counting(fix)][0] === "c", "a fix at the same time: a split, yours (the latest) counting");
}
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
