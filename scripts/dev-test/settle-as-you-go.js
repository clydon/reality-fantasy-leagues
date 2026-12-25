// Dev-only: a proof for the levers round (docs/design-round/replacements-shape.md, 2 and 10), on the app's own engine and with no database: a pick that's yours
// the moment nobody before you could still take it gives everybody the very person today's run gives them, only sooner.
//
//   node scripts/dev-test/settle-as-you-go.js [--weeks=2000] [--seed=7]
//
// Each week is made up: two to eight people, one-of-a-kind teams, one to four of them short (one to three places each), a few people free, and a list each of
// who they'd like. The run (WaiverLogic.process) takes all the lists at once, in order, a place each a round. As you go, the same people pick at random times:
// a pick settles as soon as everybody before it, in that same order, has settled or has nobody left to fill. Both end alike, or it says the first that didn't.
// It also counts how long people wait: how many picks settle the moment they're made.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const S = require("../../src/lib/game/state-logic.js");
const arg = (k, d) => Number((process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d);
let seed = arg("seed", 7);
const rnd = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0), ((seed ^ (seed >>> 14)) >>> 0) / 4294967296);
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const mix = (xs) => xs.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const W = S.WaiverLogic, M = S.MidSeasonLogic;

/** A week with places to fill: a draft one of a kind, the latest episode's results in, its waivers open. */
function week() {
  const people = int(2, 8), each = int(2, 4);
  const names = Array.from({ length: people * each + int(2, 7) }, (_, i) => `c${i}`);
  const players = Array.from({ length: people }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: "#888", active: true, disabled: false }));
  const state = S.migrateLeagueState({
    settings: { leagueTypeId: "classic-draft", showId: "survivor", showFormat: "survivor", ownershipMode: "exclusive", startEpisode: 1, teamSize: each, replaceRule: "always", waiverWindows: { schedule: "manual", every: 3, swaps: 0 }, replenishOrderBy: "rolling", waiverProcessHours: 24 },
    players, draftOrder: players.map((p) => p.id), tribes: [],
    castaways: names.map((n, i) => ({ id: n, name: n, tribeId: null, photoUrl: "", status: "active", placementOrder: null, exitMethod: null, exitEpisodeId: null, ownerIds: i < people * each ? [`p${i % people}`] : [] })),
    episodes: Array.from({ length: 13 }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
  state.draftPicksMade = people * each;
  const short = mix(players.map((p) => p.id)).slice(0, int(1, Math.min(4, people)));
  let place = 1;
  const go = (id) => {
    const c = state.castaways.find((x) => x.id === id);
    Object.assign(c, { status: "eliminated", exitMethod: "Voted Out", exitEpisodeId: "ep1", placementOrder: place++ });
    state.episodes[0].events.push({ id: `e${id}`, type: "elimination", castawayId: id, method: "Voted Out" });
  };
  for (const pid of short) state.castaways.filter((c) => c.ownerIds.includes(pid)).slice(0, int(1, Math.min(3, each - 1))).forEach((c) => go(c.id));
  W.open(state, Date.parse("2026-10-01T12:00:00Z"));
  return state;
}
const teams = (s) => s.castaways.map((c) => `${c.id}:${[...(c.ownerIds ?? [])].sort().join("+")}`).join(" ");
const owed = (s, pid) => W.replacementsOwed(s, pid, W.current(s));

/** What the server would do after a pick: everybody in turn, a place each a round, till one who hasn't picked. */
function settle(s, wants, given) {
  const order = M.order(s, W.movers(s));
  const now = [];
  // The sequence the run goes in: everybody's first place, then everybody's second.
  for (let round = 0; round < 6; round++)
    for (const pid of order) {
      if ((given[pid] ?? 0) > round) continue;
      const left = owed(s, pid);
      if (!left.count) continue;
      if (!wants[pid]) return now; // They go before the rest, and could still take anybody.
      const add = wants[pid].find((x) => M.isAvailableFor(s, x, pid, "replace"));
      if (!add) continue; // Nobody on their list is left: nothing of theirs holds anybody up.
      M.applyPickup(s, pid, add, left.lossIds[0], { via: "waivers", periodId: W.current(s).id, episode: 1, at: "x" });
      given[pid] = (given[pid] ?? 0) + 1;
      now.push(pid);
    }
  return now;
}

let same = 0, picks = 0, atOnce = 0, alone = 0, weeks = 0;
for (let i = 0; i < arg("weeks", 2000); i++) {
  const run = week();
  const go = JSON.parse(JSON.stringify(run));
  const who = W.movers(run).filter((p) => owed(run, p).count);
  if (!who.length) continue;
  weeks++;
  const free = M.availableFor(run, who[0], "replace").map((c) => c.id);
  const lists = Object.fromEntries(who.map((p) => [p, mix(free).slice(0, int(1, free.length))]));
  W.process(run, Object.fromEntries(who.map((p) => [p, { pairs: owed(run, p).outIds.flatMap((d) => lists[p].map((a) => ({ addId: a, dropId: d }))) }])), { now: Date.parse("2026-10-06T12:00:00Z") });
  const wants = {}, given = {};
  for (const p of mix(who)) {
    wants[p] = lists[p];
    picks++;
    if (settle(go, wants, given).includes(p)) atOnce++;
  }
  if (who.length === 1) alone++;
  const [a, b] = [teams(run), teams(go)].map((t) => t.split(" "));
  // Which of their own places somebody stands in isn't who they have: teams are what's compared.
  if (a.join() !== b.join()) {
    console.log(`FAIL  week ${i}: ${a.filter((x, k) => x !== b[k]).join(" ")}  as you go: ${b.filter((x, k) => x !== a[k]).join(" ")}`);
    process.exit(1);
  }
  same++;
}
console.log(`PASS  ${same} of ${weeks} weeks: everybody has the same people either way`);
console.log(`      ${Math.round((100 * atOnce) / picks)}% of ${picks} picks were theirs the moment they made them; the run gives nobody theirs till the day before the next episode`);
