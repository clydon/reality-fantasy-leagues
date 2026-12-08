// Can Start a game make it? (the user, 2026-12-08: "a list of all kinds of game ideas and capabilities ... see if that can be
// created in the ui rather than just being engine compatible"). For every idea in the engine's capability tracker
// (tests/fixtures/engine-capabilities.json, docs/ENGINE-CAPABILITIES.md) that plays now, search the moves Start a game's sheet
// offers (start-gallery: a base, then its changes turned on or off, their controls' options, Add a question's kinds) for a spec
// the same shape as the idea's. Shapes are compared on the engine's full spec (game-spec fullSpec), so defaults cancel out:
//   made      the same shape and numbers;
//   numbers   the same shape, only numbers differ (a stepper sets them; each is listed so a check can confirm its range);
//   say-only  no tap path found: only Say it (our AI) could make it, its differences listed (what the UI lacks);
// A sport's idea starts from its sport's games (sports.js). The search is greedy (each step takes the move that brings the spec
// closest), so a "say-only" is a lead to look at, not a proof that no path exists.
//
// Needs nothing running. Run:
//   node scripts/dev-test/creatable.js                    a summary and every row that isn't made
//   node scripts/dev-test/creatable.js --json=<file>      every row with its path (base, moves) and differences
//   node scripts/dev-test/creatable.js --id=<row id>      one row in full
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const G = require("../../src/lib/game/game-spec/index.js");
const Cap = require("../../src/lib/game/game-spec/capabilities.js");
const C = require("../../src/lib/game/start-gallery/index.js");
const SG = require("../../src/lib/game/start-gallery/sports.js");
const { pageCtx } = jiti("../../src/lib/game/capability-rows.ts");
const TRACKER = require("../../tests/fixtures/engine-capabilities.json");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONE = opt("id", null);
const JSON_OUT = opt("json", null);
const DEPTH = Number(opt("depth", 6));

// ---------- a spec's shape ----------
const TOP_IGNORE = new Set(["span", "preset", "spec", "name", "pool", "closes"]);
/** A question's shape: what kind of answer, when it's asked, what settles it. */
const askShape = (q) => `ask:${q.answer || "?"}:${q.asked || "once"}:${(q.settle && (q.settle.take || q.settle.by)) || ""}${q.settle && q.settle.moment ? `:${q.settle.moment}` : ""}${q.wager !== undefined ? ":stake" : ""}${q.share ? `:${q.share}` : ""}`;
function shape(spec) {
  const out = new Map(); // feature -> count (questions can repeat)
  const nums = new Map(); // path -> number
  const add = (f) => out.set(f, (out.get(f) || 0) + 1);
  const walk = (v, p) => {
    if (v === null || v === undefined) return;
    if (Array.isArray(v)) {
      if (p === "ask")
        return v.forEach((q) => {
          if (!q || typeof q !== "object") return;
          add(`q:${q.answer || "?"}`);
          add(`q:${q.answer || "?"}:${q.asked || "once"}`);
          add(askShape(q));
        });
      if (v.every((x) => x === null || typeof x !== "object")) return add(`${p}=[${v.map((x) => (typeof x === "number" ? "#" : x)).join(",")}]`);
      return v.forEach((x) => walk(x, `${p}[]`));
    }
    if (typeof v === "object") {
      const ks = Object.keys(v);
      if (!ks.length) add(`${p}={}`);
      for (const k of ks) if (!(p === "" && TOP_IGNORE.has(k))) walk(v[k], p ? `${p}.${k}` : k);
      return;
    }
    if (typeof v === "number") {
      add(`${p}#`);
      if (!nums.has(p)) nums.set(p, v);
      return;
    }
    add(`${p}=${v}`);
  };
  let full;
  try {
    full = G.fullSpec(spec);
  } catch {
    full = spec;
  }
  walk(full, "");
  return { out, nums };
}
/** A moment's points (score.points.<moment>) are set in the Scoring part's editor: a number, not a shape the taps must reach. */
const EDITOR = (f) => /^score\.points\.[A-Za-z0-9]+#$/.test(f);
function diff(a, b) {
  const miss = [], extra = [];
  const nums = [];
  for (const [f, n] of b.out) for (let i = a.out.get(f) || 0; i < n; i++) (EDITOR(f) ? nums.push(`${f.slice(0, -1)}: set in Scoring`) : miss.push(f));
  for (const [f, n] of a.out) for (let i = b.out.get(f) || 0; i < n; i++) (EDITOR(f) ? nums.push(`${f.slice(0, -1)}: off in Scoring`) : extra.push(f));
  for (const [p, v] of b.nums) if (a.nums.has(p) && a.nums.get(p) !== v) nums.push(`${p}: ${a.nums.get(p)} → ${v}`);
  return { miss, extra, nums, d: miss.length + extra.length + nums.length * 0.01 };
}

// ---------- the moves Start a game offers ----------
function moves(spec, pg, target) {
  const out = [];
  const tryMove = (label, f) => {
    try {
      const s = f();
      if (s && s !== spec) out.push({ label, spec: s });
    } catch {
      /* a move that doesn't fit this spec */
    }
  };
  for (const row of C.ROWS) {
    let states = [];
    try {
      states = C.changeStates(spec, row.id || row, pg);
    } catch {
      states = [];
    }
    for (const cs of states) {
      if (cs.coming) continue;
      if (!cs.on && !cs.why) tryMove(`+${cs.id}`, () => C.applyChange(spec, cs.id, pg));
      if (cs.on) {
        tryMove(`-${cs.id}`, () => C.dropChange(spec, cs.id, pg));
        for (const ctl of cs.controls || []) {
          if (ctl.on === "start") continue;
          for (const o of ctl.options || []) if (o[0] !== ctl.value) tryMove(`${cs.id}.${ctl.id}=${JSON.stringify(o[0])}`, () => C.setControl(spec, cs.id, ctl.id, o[0], pg));
        }
      }
    }
  }
  // A stepper (a control with no options) set to each number the idea has: the UI's − and + reach it.
  const wanted = [...new Set([...shape(target).nums.values()])];
  for (const row of C.ROWS) {
    let states = [];
    try {
      states = C.changeStates(spec, row.id || row, pg);
    } catch {
      states = [];
    }
    for (const cs of states) {
      if (!cs.on) continue;
      for (const ctl of cs.controls || []) {
        if (ctl.on === "start" || (ctl.options && ctl.options.length) || typeof ctl.value !== "number") continue;
        for (const v of wanted) if (v !== ctl.value) tryMove(`${cs.id}.${ctl.id}=${v}`, () => C.setControl(spec, cs.id, ctl.id, v, pg));
      }
    }
  }
  // A question's slots (B0: what's counted, about whom, when it's asked, the line...).
  (Array.isArray(spec.ask) ? spec.ask : []).forEach((q, i) => {
    let ctls = [];
    try {
      ctls = C.questionControls(q, pg);
    } catch {
      ctls = [];
    }
    for (const ctl of ctls) for (const o of ctl.options || []) if (o[0] !== ctl.value) tryMove(`q${i}.${ctl.id}=${JSON.stringify(o[0])}`, () => C.setQuestion(spec, i, ctl.id, o[0], pg));
  });
  if (C.kindOf(spec) === "questions" && Array.isArray(target.ask)) {
    for (const k of C.questionKindsFor(pg)) tryMove(`ask+${k.id}`, () => {
      const r = C.addQuestion(spec, k.id, pg);
      return r.added ? r.spec : null;
    });
    // A question the target doesn't ask comes off (the sheet's Remove).
    (spec.ask || []).forEach((q, i) => tryMove(`ask-${q.id || i}`, () => ({ ...spec, ask: spec.ask.filter((_, j) => j !== i) })));
  }
  return out;
}

function search(start, target, pg) {
  const goal = shape(target);
  let cur = { spec: start.spec, path: [start.label], ...diff(shape(start.spec), goal) };
  for (let step = 0; step < DEPTH && cur.d >= 1; step++) {
    let best = null;
    for (const m of moves(cur.spec, pg, target)) {
      let ok = true;
      try {
        ok = G.specProblems(m.spec, pg.ctx).length === 0;
      } catch {
        ok = false;
      }
      if (!ok) continue;
      const d = diff(shape(m.spec), goal);
      if (!best || d.d < best.d) best = { spec: m.spec, path: [...cur.path, m.label], ...d };
    }
    if (!best || best.d >= cur.d) break;
    cur = best;
  }
  return cur;
}

function startsFor(row, pg) {
  const span = { from: pg.from || 1, to: null };
  if (row.page && row.page.sport) {
    return SG.sportGallery(pg, { all: true })
      .filter((r) => r.spec)
      .map((r) => ({ label: r.id, spec: r.spec }));
  }
  return C.BASES.filter((b) => !b.coming).flatMap((b) => {
    const s = C.baseSpec(b, b.len === "1 episode" ? { from: span.from, to: span.from } : span, pg);
    return s ? [{ label: b.id, spec: s }] : [];
  });
}

function main() {
  const rows = Cap.rowsOf(TRACKER).filter((r) => r.spec && (!ONE || r.id === ONE));
  const out = [];
  const t0 = Date.now();
  for (const row of rows) {
    const ctx = pageCtx(row.page);
    if (!ctx) continue;
    const st = Cap.statusOf(row, ctx);
    if (st.state !== "yes") continue;
    const pg = C.pageFacts(ctx);
    const goal = shape(row.spec);
    // The three bases closest to start with, each searched.
    const starts = startsFor(row, pg)
      .map((s) => ({ ...s, d: diff(shape(s.spec), goal).d }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3);
    let best = null;
    for (const s of starts) {
      const r = search(s, row.spec, pg);
      if (!best || r.d < best.d) best = r;
      if (best.d === 0) break;
    }
    const verdict = !best ? "say-only" : best.miss.length + best.extra.length === 0 ? (best.nums.length ? "numbers" : "made") : "say-only";
    if (best) {
      best.miss = best.miss.filter((f) => !/^q:/.test(f));
      best.extra = best.extra.filter((f) => !/^q:/.test(f));
    }
    out.push({ id: row.id, what: row.what, page: row.page.show || row.page.sport, dial: row.dial || row.part, verdict, path: best ? best.path : [], miss: best ? best.miss : [], extra: best ? best.extra : [], nums: best ? best.nums : [] });
  }
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
  if (ONE) return console.log(JSON.stringify(out[0] || null, null, 2));
  const by = (v) => out.filter((x) => x.verdict === v);
  for (const x of out.filter((x) => x.verdict === "say-only")) {
    console.log(`SAY-ONLY ${x.id.padEnd(34)} ${String(x.what || "").slice(0, 60).padEnd(60)} via ${x.path.join(" ")}\n           missing: ${x.miss.join("; ")}${x.extra.length ? `\n           extra:   ${x.extra.join("; ")}` : ""}`);
  }
  console.log(`\n${out.length} ideas that play now: ${by("made").length} made by taps, ${by("numbers").length} by taps with a stepper's number, ${by("say-only").length} only by Say it (or a path this greedy search missed). ${Math.round((Date.now() - t0) / 1000)} s.`);
}

main();
