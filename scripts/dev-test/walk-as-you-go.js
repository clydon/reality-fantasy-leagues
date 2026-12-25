// Dev-only: the explorer's random walk and its checks (tools/gameplay-bench/campaign) over nothing but games that replace as you go (StateLogic.AsYouGoLogic;
// docs/design-round/replacements-build.md, slice 2). The campaign deals such a game only now and then; here every draft the case has is made shared, replacing
// each time or only when short, with none to three swaps, live or at everybody's own pace, whatever else it was dealt (a captain, a cap, a bounty, a second
// game beside it). After each step the campaign's own checks run: one seat's team changes, one for one, no week opens, and no point already played moves
// ('as-you-go-honored'), a played lineup is never rewritten, nobody's shown past where they've watched, and the whole walk replays to the same hash.
//
//   node scripts/dev-test/walk-as-you-go.js [--cases=60] [--seed=900] [--depth=40] [--say]
//
// Needs nothing: no server, browser or database. Several seconds a case. Prints what it covered and what failed (--say: each one's message), and exits 1 on
// a failure of its own check. Failures the walk has over the same definitions without any of this are the campaign's (BACKLOG 992), so they're only counted.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const Gen = require("../../tools/gameplay-bench/campaign/generator.cjs");
const Case = require("../../tools/gameplay-bench/campaign/case.cjs");
const S = require("../../src/lib/game/state-logic.js");
const Spec = require("../../src/lib/game/game-spec/index.js");

const [cases, seed, depth] = [Number(arg("cases", 60)), Number(arg("seed", 900)), Number(arg("depth", 40))];
const SAY = process.argv.includes("--say");

// Each case as the campaign deals it, its drafts made shared and replacing as you go where that's a game the engine plays.
const dealt = Gen.definition;
Gen.definition = (manifest, i) => {
  const d = dealt(manifest, i);
  const r = Gen.rng([seed, i, "as-you-go"]);
  for (const g of d.games) {
    if (g.spec?.get?.by !== "draft" || g.stageOf !== undefined || g.spec.stages) continue;
    const get = { ...g.spec.get, own: "shared", order: "blind" };
    // (An auction's money is spent in the bidding; keepers come from another season's one-of-a-kind teams.)
    if (g.spec.get.order === "auction") delete get.budget;
    delete get.keep;
    const waivers = { ...Spec.NO_WAIVERS, replace: r.pick(["always", "always", "whenShort"]), windows: { schedule: r.pick(["every", "everyEpisode", "manual"]), every: 3, swaps: r.pick([0, 0, 1, 2, 3]) } };
    const spec = { ...g.spec, get, extras: { ...(g.spec.extras || {}), waivers } };
    if (Spec.specProblems(spec).length) continue;
    g.spec = spec;
    g.timing = r.chance(0.5) ? "own-pace" : "live-only";
  }
  return d;
};

const seen = { cases: 0, passed: 0, failed: {}, skipped: {}, games: { "own pace": 0, live: 0 }, kinds: {}, picks: { taken: 0, "taken back": 0, "for a friend": 0, refused: {} }, moves: {} };
const add = (o, k) => (o[k] = (o[k] || 0) + 1);
let ours = 0;
const t0 = Date.now();
for (let i = 0; i < cases; i++) {
  const r = Case.runCase({ id: "as-you-go", seed, cases, limits: { depth }, generator: Gen.VERSION }, i, { keep: true });
  seen.cases++;
  if (r.outcome !== "pass") {
    add(r.outcome === "generator-defect" ? seen.skipped : seen.failed, `${r.signature}${SAY || r.signature === "as-you-go-honored" ? `: ${r.message} (case ${i})` : ""}`);
    if (r.signature === "as-you-go-honored") ours++;
    continue;
  }
  seen.passed++;
  const snap = r.session.snapshot();
  for (const g of r.doc.games) {
    const st = snap.games[g.id].state;
    if (!S.AsYouGoLogic.on(st)) continue;
    add(seen.games, S.GhostLogic.ownPace(st) ? "own pace" : "live");
    add(seen.kinds, `${g.spec.count?.start ? "a lineup" : g.spec.count?.best ? "best ball" : "the whole team"}${S.MarketLogic.on(st) ? ", a market" : S.BudgetLogic.priced(st) ? ", a cap" : ""}`);
    for (const tx of st.midSeason?.log ?? []) add(seen.moves, `${tx.via}${tx.type === "trade" ? " (a swap)" : ""}`);
  }
  for (const s of r.session.export().trace.filter((x) => x.action.type === "replace")) {
    if (s.status !== "accepted") add(seen.picks.refused, (s.message || "").replace(/^.*(is out|can’t come in|is on this team already)$/, "somebody $1").replace(/\d+/g, "N").slice(0, 60));
    else {
      seen.picks.taken++;
      if (!s.action.addId) seen.picks["taken back"]++;
      if (s.action.forId) seen.picks["for a friend"]++;
    }
  }
  r.session.dispose();
}
console.log(JSON.stringify(seen, null, 1));
console.log(`${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(ours ? 1 : 0);
