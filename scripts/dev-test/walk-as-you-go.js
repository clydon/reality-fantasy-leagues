// Dev-only: the explorer's random walk and its checks (tools/gameplay-bench/campaign) over nothing but games that replace as you go (StateLogic.AsYouGoLogic;
// docs/design-round/replacements-build.md). The campaign deals such a game only now and then; here every draft the case has replaces each time or only when
// short, with none to three swaps, one in three waiting for the merge (--no-merge: none), its teams shared or one of a kind (--own=one: only those), live or at everybody's own pace, whatever else it was dealt (a
// captain, a cap, a bounty, a second game beside it). After each step the campaign's own checks run: one seat's team changes, one for one, but for whoever's
// pick was waiting its turn; nobody's on two one-of-a-kind teams; what's waiting is as the league says; no week opens, and no point already played moves
// ('as-you-go-honored'); a played lineup is never rewritten, nobody's shown past where they've watched, and the whole walk replays to the same hash.
//
//   node scripts/dev-test/walk-as-you-go.js [--cases=60] [--seed=900] [--depth=40] [--own=shared|one|both] [--no-merge] [--only=1,14] [--say]
//
// Needs nothing: no server, browser or database. Several seconds a case. Prints what it covered and what failed (--say: each one's message; --only: those cases again), and exits 1 on
// a failure of its own check. Failures the walk has over the same definitions without any of this are the campaign's (BACKLOG 992), so they're only counted.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const Gen = require("../../tools/gameplay-bench/campaign/generator.cjs");
const Case = require("../../tools/gameplay-bench/campaign/case.cjs");
const S = require("../../src/lib/game/state-logic.js");
const Spec = require("../../src/lib/game/game-spec/index.js");

const [cases, seed, depth] = [Number(arg("cases", 60)), Number(arg("seed", 900)), Number(arg("depth", 40))];
const OWN = { shared: ["shared"], one: ["exclusive"], both: ["shared", "exclusive"] }[arg("own", "both")];
const MERGE = !process.argv.includes("--no-merge");
const SAY = process.argv.includes("--say");
const ONLY = arg("only", "").split(",").filter(Boolean).map(Number);

// Each case as the campaign deals it, its drafts replacing as you go where that's a game the engine plays.
const dealt = Gen.definition;
Gen.definition = (manifest, i) => {
  const d = dealt(manifest, i);
  const r = Gen.rng([seed, i, "as-you-go"]);
  for (const g of d.games) {
    if (g.spec?.get?.by !== "draft" || g.stageOf !== undefined || g.spec.stages) continue;
    const own = r.pick(OWN);
    const get = { ...g.spec.get, own, order: own === "shared" ? "blind" : "snake" };
    // (An auction's money is spent in the bidding; keepers come from another season's one-of-a-kind teams. One of a kind, three each leaves some free.)
    if (g.spec.get.order === "auction") delete get.budget;
    delete get.keep;
    if (own === "exclusive") get.each = Math.min(get.each, 3);
    const waivers = { ...Spec.NO_WAIVERS, replace: r.pick(["always", "always", "whenShort"]), windows: { schedule: r.pick(["every", "everyEpisode", "manual"]), every: 3, swaps: r.pick([0, 0, 1, 2, 3]) }, order: r.pick(["leastPoints", "rolling", "mostPoints"]) };
    // One in three waits for the merge, then everybody fills their team up.
    const ctx = d.world.contexts.find((c) => c.id === g.contextId);
    const merge = MERGE && ctx?.kind === "show" && r.chance(0.35);
    if (merge) Object.assign(waivers, { from: { phase: "merged" }, replace: r.pick(["never", "never", "always", "whenShort"]) });
    const spec = { ...g.spec, get, extras: { ...(g.spec.extras || {}), waivers } };
    if (Spec.specProblems(spec).length) continue;
    if (merge) ctx.phaseStarts = { ...(ctx.phaseStarts ?? {}), merged: ctx.phaseStarts?.merged ?? r.int(2, 4) };
    g.spec = spec;
    g.timing = r.chance(0.5) ? "own-pace" : "live-only";
  }
  return d;
};

const seen = { cases: 0, passed: 0, failed: {}, skipped: {}, games: {}, kinds: {}, picks: { taken: 0, "taken back": 0, "for a friend": 0, "waited, and settled": 0, "settled on somebody else": 0, refused: {} }, moves: {} };
const add = (o, k) => (o[k] = (o[k] || 0) + 1);
let ours = 0;
const t0 = Date.now();
for (let i = 0; i < cases; i++) {
  if (ONLY.length && !ONLY.includes(i)) continue;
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
    add(seen.games, `${st.settings.ownershipMode === "exclusive" ? "one of a kind, " : ""}${S.GhostLogic.ownPace(st) ? "own pace" : "live"}${S.AsYouGoLogic.fills(st) !== null ? ", from the merge" : ""}`);
    add(seen.kinds, `${g.spec.count?.start ? "a lineup" : g.spec.count?.best ? "best ball" : "the whole team"}${S.MarketLogic.on(st) ? ", a market" : S.BudgetLogic.priced(st) ? ", a cap" : ""}`);
    for (const tx of st.midSeason?.log ?? []) {
      add(seen.moves, `${tx.via}${tx.type === "trade" ? " (a swap)" : ""}`);
      if (tx.waited) seen.picks["waited, and settled"]++;
      if (tx.passed) seen.picks["settled on somebody else"]++;
    }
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
