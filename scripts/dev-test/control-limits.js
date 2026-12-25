// Dev-only: every value a control can be put to, in every kind of game, tried on the engine's own check: a value somebody can reach has to be a game that works. No database, no browser.
//
//   node scripts/dev-test/control-limits.js              each control whose reach goes past what the check takes, once, with a case of it
//   node scripts/dev-test/control-limits.js --every      ...and every case
//   node scripts/dev-test/control-limits.js --only=team  one control (a part of "change.control")
//   node scripts/dev-test/control-limits.js --quick      five of you on a season of thirteen, and one NFL league
//
// Reach is what a screen offers: start-gallery's reachOf (with --raw, a control's own range or choices as limitsFor holds them, as Start a game offered them before reachOf). Couches of 1 to 100, casts of 6 to 24,
// 1 to 30 episodes left, a show's kinds and the NFL's. A value the check refuses even after fitToLimits is a control that can be put where nothing works.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const C = require("../../src/lib/game/start-gallery/index.js");
const SP = require("../../src/lib/game/start-gallery/sports.js");
const { pageCtx } = jiti("../../src/lib/game/capability-rows.ts");
const { sportPageContext } = jiti("../../src/lib/sports/page.ts");
const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7);
const EVERY = args.includes("--every");

const show = (couch, pool, left) => C.pageFacts({ ctx: { ...pageCtx({ show: "Survivor", season: 51, rulebook: "survivor" }), couch, pool }, pack: { episodes: { total: left, aired: 0, next: { number: 1 } } } }, { show: "Survivor" });
const nfl = (couch, left) => C.pageFacts({ ...sportPageContext("football/nfl", { part: { singular: "week", plural: "weeks" } }), couch, pool: 344 }, { left });
const CASES = [];
// [couch, cast still in, episodes left]: alone, a pair, a few, a big couch and a crowd; a season's start, its last nights and a long one.
const SIZES = args.includes("--quick") ? [[5, 14, 13]] : [[1, 14, 13], [2, 14, 13], [3, 6, 3], [5, 14, 13], [5, 6, 1], [12, 24, 30], [40, 14, 13], [100, 24, 13]];
for (const [couch, pool, left] of SIZES) CASES.push({ say: `${couch} of you, ${pool} in, ${left} left`, pg: show(couch, pool, left), bases: C.BASES, to: (b, pg) => C.baseSpec(b, { from: 1, to: null }, pg) });
for (const couch of args.includes("--quick") ? [8] : [2, 8]) CASES.push({ say: `NFL, ${couch} of you`, pg: nfl(couch, 17), bases: SP.SPORT_BASES.filter((b) => b.sports.includes("football") && b.on.includes("slate") && !b.coming), to: (b) => SP.sportSpec(b, "football/nfl") });

const ok = (s, pg) => { try { return C.check(s, pg).ok; } catch { return false; } };
const why = (s, pg) => { try { const v = C.check(s, pg); return (v.problems[0] || v.waits[0] || "refused").slice(0, 150); } catch (e) { return `threw: ${String(e.message).slice(0, 120)}`; } };
/** Every value a screen could put this control to: what reachOf says; with --raw, the control's own range as limitsFor holds it. */
const RAW = args.includes("--raw");
function reach(c, s, id, pg) {
  if (c.kind === "switch") return [true, false];
  if (RAW) {
    if (c.kind === "stepper") {
      const lo = Math.max(c.range[0], c.limit?.min ?? -Infinity);
      const hi = Math.min(c.range[1], c.limit?.max ?? Infinity);
      return Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
    }
    return c.kind === "segment" || c.kind === "chips" ? (c.options || []).filter(([, , note]) => note !== "Coming").map(([v]) => v) : [];
  }
  const r = C.reachOf(s, id, c.id, pg);
  if (!r) return [];
  if (c.kind === "stepper") return Array.from({ length: r.max - r.min + 1 }, (_, i) => r.min + i);
  return [...(r.options ?? []).map(([v]) => v), ...(r.other ? [r.other.min, r.other.max] : [])];
}
let tried = 0;
let games = 0;
const t0 = Date.now();
const bad = new Map();
for (const k of CASES)
  for (const b of k.bases) {
    let base;
    try { base = k.to(b, k.pg); } catch { base = null; }
    if (!base) continue;
    base = C.fitToLimits(base, k.pg).spec;
    if (!ok(base, k.pg)) continue; // not offered here at all
    games++;
    // Each question it asks, and one more of every kind that can be added: every control of theirs, to every value.
    if (!RAW && (base.ask ?? []).length) {
      const added = C.questionKindsFor(k.pg).map((q) => C.addQuestion(base, q.id, k.pg)).filter((x) => x.added && x.question && ok(x.spec, k.pg)).map((x) => [x.spec, x.index]);
      for (const [s, i] of [...base.ask.map((_, i) => [base, i]), ...added])
        for (const c of C.questionControls(s.ask[i], k.pg)) {
          const key = `question.${c.id}`;
          if (only && !key.includes(only)) continue;
          const r = C.reachOfQuestion(s, i, c.id, k.pg);
          const vs = c.kind === "stepper" ? (r.max - r.min > 60 ? [r.min, r.max] : Array.from({ length: r.max - r.min + 1 }, (_, j) => r.min + j)) : [...(r.options ?? []).map(([v]) => v), ...(r.other ? [r.other.min, r.other.max] : [])];
          if (vs.length < 2) continue; // nothing to choose: no screen offers it
          for (const v of vs) (tried++, ok(C.setQuestion(s, i, c.id, v, k.pg), k.pg) || note(key, k, b, v, why(C.setQuestion(s, i, c.id, v, k.pg), k.pg)));
        }
    }
    // The game as it's dealt, and with each change it could take turned on: each change's own controls, to every value.
    const states = C.ROWS.flatMap((r) => C.changeStates(base, r.id, k.pg));
    for (const st of states) {
      if (st.coming || (!st.on && st.why) || st.start) continue;
      let s = base;
      if (!st.on) {
        s = C.fitToLimits(C.applyChange(base, st.id, k.pg), k.pg).spec;
        if (!ok(s, k.pg)) { note(`${st.id} (turned on)`, k, b, "on", why(s, k.pg)); continue; }
      }
      const now = C.changeStates(s, C.changeById(st.id).row, k.pg).find((x) => x.id === st.id);
      for (const c of now?.controls ?? []) {
        const key = `${st.id}.${c.id}`;
        if (only && !key.includes(only)) continue;
        for (const v of reach(c, s, st.id, k.pg)) {
          tried++;
          let t;
          try { t = C.fitToLimits(C.setControl(s, st.id, c.id, v, k.pg), k.pg).spec; } catch (e) { note(key, k, b, v, `threw: ${String(e.message).slice(0, 120)}`); continue; }
          if (!ok(t, k.pg)) note(key, k, b, v, why(t, k.pg));
        }
      }
    }
  }
function note(key, k, b, v, said) {
  const at = `${key} = ${JSON.stringify(v)}`;
  if (!bad.has(key)) bad.set(key, { n: 0, by: new Map() });
  const x = bad.get(key);
  x.n++;
  const w = said.replace(/\d+/g, "#");
  if (!x.by.has(w)) x.by.set(w, { n: 0, at, k: k.say, b: b.name, said });
  x.by.get(w).n++;
  if (EVERY) console.log(`${at} · ${b.name} · ${k.say} · ${said}`);
}
console.log(`${games} games, ${tried} values tried in ${Math.round((Date.now() - t0) / 1000)} s`);
if (!bad.size) console.log("every value is a game that works");
for (const [key, x] of [...bad].sort((a, z) => z[1].n - a[1].n)) {
  console.log(`\n${key}: ${x.n}`);
  for (const y of [...x.by.values()].sort((a, z) => z.n - a.n).slice(0, 4)) console.log(`   ${y.n} · ${y.at} · ${y.b} · ${y.k} · ${y.said}`);
}
process.exitCode = bad.size ? 1 : 0;
