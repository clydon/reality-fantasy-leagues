// Dev-only: a proof on the app's own engine, with no database: where teams are one of a kind, a pick that's yours the moment nobody before you could still take
// whoever it is (StateLogic.AsYouGoLogic: pick, settle) gives everybody the very person a waiver week's run would (WaiverLogic.process), only sooner.
//
//   node scripts/dev-test/settle-as-you-go.js [--weeks=2000] [--seed=7]
//
// Each week is made up: two to eight people, one-of-a-kind teams, one to four of them short (one to three places each), a few people free, and who each would
// like: somebody for each place, somebody they'd have instead (where there's one place: with two, whoever it is could be tapped for the other), then whoever's
// best. The run takes all of it at once, in order, a place each a round. As you
// go, the same people tap at random times, each seeing who's still there. Both end alike, or it says the first that didn't. It also counts how long people
// wait: how many picks are theirs the moment they're made.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const S = require("../../src/lib/game/state-logic.js");
const { fnvUnit } = require("../../src/lib/game/fnv.js");
const arg = (k, d) => Number((process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d);
let seed = arg("seed", 7);
const rnd = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0), ((seed ^ (seed >>> 14)) >>> 0) / 4294967296);
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const mix = (xs) => xs.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const W = S.WaiverLogic, M = S.MidSeasonLogic, A = S.AsYouGoLogic;

/** A week with places to fill: a draft one of a kind, the first episode's results in. */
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
  return state;
}
const teams = (s) => s.castaways.map((c) => `${c.id}:${[...(c.ownerIds ?? [])].sort().join("+")}`);
const NOW = Date.parse("2026-10-01T12:00:00Z");

/** The clock, as the server runs it: a turn lined up, whoever's turn has come given who they picked. */
function clock(s, asks) {
  for (let i = 0; i < 20; i++) {
    const step = W.due(s, NOW);
    if (!step) return;
    if (step === "line") A.lineUp(s, NOW);
    else if (step === "settle") A.settle(s, 1, asks, { now: NOW });
    else throw new Error(step);
  }
  throw new Error("the clock never settles");
}

let same = 0, picks = 0, atOnce = 0, weeks = 0;
for (let i = 0; i < arg("weeks", 2000); i++) {
  const run = week();
  const go = JSON.parse(JSON.stringify(run));
  const who = W.movers(run).filter((p) => A.open(run, p, 1).count);
  if (!who.length) continue;
  weeks++;
  const free = mix(M.availableFor(run, who[0], "replace").map((c) => c.id));
  // Nobody's scored, so the best one free is the engine's own way of telling level people apart.
  const best = [...free].sort((a, b) => fnvUnit(`ep1${a}`) - fnvUnit(`ep1${b}`));
  const likes = Object.fromEntries(
    who.map((p) => {
      const mine = mix(free), drops = A.open(run, p, 1).lossIds;
      return [p, { drops, wants: drops.map((_, k) => mine[k % mine.length]), instead: drops.length === 1 && mine.length > 1 && rnd() < 0.7 ? mine[1] : null }];
    })
  );
  const listFor = (p, k) => [...new Set([likes[p].wants[k], likes[p].instead, ...best].filter(Boolean))];
  W.open(run, NOW);
  W.process(run, Object.fromEntries(who.map((p) => [p, { pairs: likes[p].drops.flatMap((dropId, k) => listFor(p, k).map((addId) => ({ addId, dropId }))) }])), { now: NOW });
  // As you go: a place each time, whoever's turn it is to tap being anybody's.
  const asks = {};
  clock(go, asks);
  const taps = mix(who.flatMap((p) => likes[p].drops.map(() => p))), done = {};
  for (const p of taps) {
    const k = (done[p] = (done[p] ?? -1) + 1), dropId = likes[p].drops[k];
    if (!A.open(go, p, 1).lossIds.includes(dropId)) continue; // Nobody was left for it.
    const theirs = (asks[p] || []).map((a) => a.adds[0]);
    const there = (id) => !theirs.includes(id) && A.askProblem(go, p, 1, dropId, [id]) === null;
    const add = listFor(p, k).find(there);
    if (!add) continue;
    const ifNot = likes[p].instead && likes[p].instead !== add && there(likes[p].instead) ? likes[p].instead : undefined;
    const r = A.pick(go, p, 1, dropId, add, asks, { ifNot, now: NOW });
    if (r.error) throw new Error(r.error);
    picks++;
    if (r.tx) atOnce++;
    A.setAsks(go, 1, asks, NOW);
    clock(go, asks);
  }
  const [a, b] = [teams(run), teams(go)];
  // Which of their own places somebody stands in isn't who they have: teams are what's compared.
  if (a.join() !== b.join()) {
    console.log(`FAIL  week ${i}: ${a.filter((x, k) => x !== b[k]).join(" ")}  as you go: ${b.filter((x, k) => x !== a[k]).join(" ")}`);
    process.exit(1);
  }
  same++;
}
console.log(`PASS  ${same} of ${weeks} weeks: everybody has the same people either way`);
console.log(`      ${Math.round((100 * atOnce) / picks)}% of ${picks} picks were theirs the moment they made them; the run gives nobody theirs till the day before the next episode`);
