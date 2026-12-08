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
//        [--from=<base, or base@moment>]                 searched from that base only (why a base doesn't reach it)
//   node scripts/dev-test/creatable.js --check            exits 1 if an idea lost its tap path, or a tracker row's tap note is stale
//        [--beam=12] [--depth=7] [--starts=4]            the search's width, depth and how many nearest bases it starts from
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the engine */
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const G = require("../../src/lib/game/game-spec/index.js");
const SCHEMA = require("../../src/lib/game/game-spec/schema.js");
const Cap = require("../../src/lib/game/game-spec/capabilities.js");
const C = require("../../src/lib/game/start-gallery/index.js");
const SG = require("../../src/lib/game/start-gallery/sports.js");
const { pageCtx } = jiti("../../src/lib/game/capability-rows.ts");
const TRACKER = require("../../tests/fixtures/engine-capabilities.json");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONE = opt("id", null);
const JSON_OUT = opt("json", null);
const DEPTH = Number(opt("depth", 7));
const BEAM = Number(opt("beam", 12));
const STARTS = Number(opt("starts", 4));
const FROM = opt("from", null);
const CHECK = args.includes("--check");
/** How many of the season's moments the base's Which moment? row shows (bold-sheet.tsx MomentRow: slice(0, 12)). */
const MOMENT_ROW = 12;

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
          // E1: a question's parts one by one too, so a slot that fixes one part counts as nearer (the full shape still decides).
          const st = q.settle || {};
          add(`q:${q.answer || "?"}:${st.take || st.by || ""}`);
          if (st.moment) add(`q:m:${st.moment}`);
          if (q.wager !== undefined) add(`q:stake`);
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
  walk(same(full), "");
  // How long, as the sheet chooses it (E2's span gap): its kind, not its episode numbers (see spanKind).
  const games = Array.isArray(full && full.stages) ? [] : [full];
  for (const g of games) {
    const k = spanKind(g && g.span);
    if (k) {
      add(`span=${k.kind}`);
      if (k.at) nums.set("span.made", k.at);
    }
  }
  return { out, nums };
}
/** E1: what the engine reads the same, written the same before comparing (each with why):
 *  - a question's id is its key, not its shape: a parlay's legs and a ticket's legs name questions by place (q0, q1...);
 *  - a handicap's who and newTo at the engine's defaults (S.HANDICAP) are what an idea leaves out;
 *  - who can join: null is "recommended", which is open where people can be on several teams (GhostLogic.recommendedJoinMode),
 *    and it's the league's Who can join setting after Start either way. */
function same(full) {
  if (!full || typeof full !== "object") return full;
  const s = JSON.parse(JSON.stringify(full));
  const ids = new Map((Array.isArray(s.ask) ? s.ask : []).map((q, i) => [q && q.id, `q${i}`]));
  const byPlace = (list) => (Array.isArray(list) ? list.map((x) => (ids.has(x) ? ids.get(x) : x)) : list);
  if (s.score && Array.isArray(s.score.parlays)) s.score.parlays = s.score.parlays.map((p) => (p && typeof p === "object" ? { ...p, of: byPlace(p.of) } : p));
  for (const q of Array.isArray(s.ask) ? s.ask : []) if (q && q.settle && Array.isArray(q.settle.of)) q.settle.of = byPlace(q.settle.of);
  const h = s.rank && s.rank.handicap;
  if (h && typeof h === "object") for (const [k, v] of Object.entries(SCHEMA.HANDICAP)) if (h[k] === v) delete h[k];
  const shared = !s.get || s.get.own !== "exclusive";
  if (s.extras && s.extras.join === "open" && shared) s.extras.join = null;
  if (Array.isArray(s.stages)) s.stages = s.stages.map((st) => (st && st.game ? { ...st, game: same(st.game) } : st));
  return s;
}
/**
 * A span's kind as How long offers it (bold-sheet's lengthsOf), counted from the episode the game is made at: `next` (just that
 * episode), `rest` (to the end), `till:<phase>`, `from:<phase>`, `just:<phase>`, or `run` (a run of numbered episodes the sheet doesn't
 * offer). A numbered start past the first (`from: 9`) is the same kind made when that episode is next: its `at` is said as a number
 * (E2 can't make it on a fresh season; E3's marks can).
 */
function spanKind(sp) {
  if (!sp || typeof sp !== "object") return null;
  const ph = (x) => (x && typeof x === "object" && x.phase ? x.phase : null);
  const f = sp.from, t = sp.to;
  if (ph(f) && ph(t)) return { kind: `just:${ph(f)}` };
  if (ph(f)) return { kind: `from:${ph(f)}` };
  if (ph(t)) return { kind: `till:${ph(t)}`, at: typeof f === "number" && f > 1 ? f : null };
  if (typeof f !== "number") return null;
  const at = f > 1 ? f : null;
  if (t === null || t === undefined) return { kind: "rest", at };
  if (t === f) return { kind: "next", at };
  return { kind: `run`, at };
}
/** A moment's points (score.points.<moment>) are set in the Scoring part's editor: a number, not a shape the taps must reach. */
const EDITOR = (f) => /^score\.points\.[A-Za-z0-9]+#$/.test(f);
function diff(a, b) {
  const miss = [], extra = [];
  const nums = [];
  for (const [f, n] of b.out)
    for (let i = a.out.get(f) || 0; i < n; i++) {
      if (EDITOR(f)) nums.push(`${f.slice(0, -1)}: set in Scoring`);
      else miss.push(f);
    }
  for (const [f, n] of a.out)
    for (let i = b.out.get(f) || 0; i < n; i++) {
      if (EDITOR(f)) nums.push(`${f.slice(0, -1)}: off in Scoring`);
      else extra.push(f);
    }
  for (const [p, v] of b.nums) {
    if (p === "span.made") {
      if (a.nums.get(p) !== v) nums.push(`made when Episode ${v} is next (a later mark: E3)`);
      continue;
    }
    if (a.nums.has(p) && a.nums.get(p) !== v) nums.push(`${p}: ${a.nums.get(p)} → ${v}`);
  }
  return { miss, extra, nums, d: miss.length + extra.length + nums.length * 0.01 };
}

// ---------- the moves Start a game offers ----------
// Each move's label is what E2 (e2e-create.js) taps, so it stays machine-readable:
//   +<change> / -<change>                 a change's row turned on or off
//   <change>.<control>=<json>             one of a change's controls set (a segment, a chip, a stepper's number)
//   +<change>><control>=<json>            the change turned on and one of its controls set, as one move (E1)
//   q<i>.<control>=<json>                 a question's slot (what's counted, about whom, when it's asked, the line...)
//   ask+<kind> / ask+<kind>><control>=<json>   Add a question's kind, alone or with one of its slots set (E1)
//   ask-<id>                              a question taken off (the sheet's Remove)
/** The numbers a control may be set to: its options, then (a stepper, or chips with Other) each number the idea has within its range. */
function numbersFor(ctl, wanted) {
  const range = ctl.kind === "stepper" ? ctl.range : ctl.other ? [ctl.other.min, ctl.other.max] : null;
  if (!range || typeof ctl.value !== "number" && ctl.value !== undefined && ctl.value !== null) return [];
  return wanted.filter((v) => v !== ctl.value && v >= range[0] && v <= range[1] && (ctl.kind !== "stepper" || Number.isInteger(v) || ctl.step === 1 || ctl.id === "line"));
}
function controlValues(ctl, wanted) {
  const out = [];
  for (const o of ctl.options || []) if (o[0] !== ctl.value) out.push(o[0]);
  for (const v of numbersFor(ctl, wanted)) if (!out.includes(v)) out.push(v);
  return out;
}
/** A question's controls as its screen draws them (E1: setup.tsx QuestionSetup and bold-sheet's question level), not every control
 *  the engine defines: What's counted, About, The line, Asked as Each or Once (askedOpts), and Worth (a stepper, 0 to 10). Open
 *  until, How many to name, From, Unsure who is in a group and Over the next aren't on the screen (each a gap E1 names). */
const ON_SCREEN = { moment: null, about: null, line: null, asked: ["each", "once"], points: [0, 10] };
function screenControls(q, pg) {
  return C.questionControls(q, pg)
    .filter((k) => k.id in ON_SCREEN)
    .map((k) => {
      const on = ON_SCREEN[k.id];
      if (Array.isArray(on) && typeof on[0] === "string") return { ...k, options: (k.options || []).filter((o) => on.includes(o[0])) };
      if (k.id === "points") return { ...k, kind: "stepper", range: on, options: [] };
      return k;
    });
}
function moves(spec, pg, target, wanted) {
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
      if (!cs.on && !cs.why) {
        tryMove(`+${cs.id}`, () => C.applyChange(spec, cs.id, pg));
        // The change on, then one of its controls (a change that only helps with its control set: E1).
        let on = null;
        try {
          on = C.applyChange(spec, cs.id, pg);
          const after = C.changeStates(on, row.id || row, pg).find((x) => x.id === cs.id);
          for (const ctl of (after && after.controls) || []) {
            if (ctl.on === "start") continue;
            for (const v of controlValues(ctl, wanted)) tryMove(`+${cs.id}>${ctl.id}=${JSON.stringify(v)}`, () => C.setControl(on, cs.id, ctl.id, v, pg));
          }
        } catch {
          /* its controls don't read on this spec */
        }
      }
      if (cs.on) {
        tryMove(`-${cs.id}`, () => C.dropChange(spec, cs.id, pg));
        for (const ctl of cs.controls || []) {
          if (ctl.on === "start") continue;
          for (const v of controlValues(ctl, wanted)) tryMove(`${cs.id}.${ctl.id}=${JSON.stringify(v)}`, () => C.setControl(spec, cs.id, ctl.id, v, pg));
        }
      }
    }
  }
  // How long (bold-sheet's lengthsOf): just the next episode, the rest of the season, till, from or just each stage to come.
  if (!Array.isArray(spec.stages) && spec.span && typeof spec.span.from === "number") {
    const from = spec.span.from;
    const later = ((pg.ctx && pg.ctx.phases) || []).slice(1).map((x) => (x && typeof x === "object" ? x.id : x)).filter(Boolean);
    const lens = [["next", { from, to: from }], ["rest", { from, to: null }]];
    if (later.length) lens.push([`until:${later[0]}`, { from, to: { phase: later[0] } }]);
    later.forEach((id, i) => lens.push(later[i + 1] ? [`just:${id}`, { from: { phase: id }, to: { phase: later[i + 1] } }] : [`from:${id}`, { from: { phase: id }, to: null }]));
    for (const [id, span] of lens) if (JSON.stringify(span) !== JSON.stringify(spec.span)) tryMove(`len=${id}`, () => ({ ...spec, span }));
  }
  // A question's slots (B0: what's counted, about whom, when it's asked, the line...).
  (Array.isArray(spec.ask) ? spec.ask : []).forEach((q, i) => {
    let ctls = [];
    try {
      ctls = screenControls(q, pg);
    } catch {
      ctls = [];
    }
    for (const ctl of ctls) for (const v of controlValues(ctl, wanted)) tryMove(`q${i}.${ctl.id}=${JSON.stringify(v)}`, () => C.setQuestion(spec, i, ctl.id, v, pg));
  });
  if (C.kindOf(spec) === "questions" && Array.isArray(target.ask)) {
    for (const k of C.questionKindsFor(pg)) {
      let r = null;
      try {
        r = C.addQuestion(spec, k.id, pg);
      } catch {
        r = null;
      }
      if (!r || !r.added) continue;
      out.push({ label: `ask+${k.id}`, spec: r.spec });
      // The kind and one of its slots as one move (E1: a kind whose first moment isn't the idea's only helps with its slot set).
      let ctls = [];
      try {
        ctls = screenControls(r.question, pg);
      } catch {
        ctls = [];
      }
      for (const ctl of ctls) for (const v of controlValues(ctl, wanted)) tryMove(`ask+${k.id}>${ctl.id}=${JSON.stringify(v)}`, () => C.setQuestion(r.spec, r.index, ctl.id, v, pg));
    }
    // A question the target doesn't ask comes off (the question level's Take this question off: only with two or more).
    if ((spec.ask || []).length > 1) (spec.ask || []).forEach((q, i) => tryMove(`ask-${q.id || i}`, () => ({ ...spec, ask: spec.ask.filter((_, j) => j !== i) })));
  }
  return out;
}

const keyOf = (s) => JSON.stringify(s);
const valid = (s, pg) => {
  try {
    return G.specProblems(s, pg.ctx).length === 0;
  } catch {
    return false;
  }
};
/** A beam over the moves (E1; E0's was greedy): the BEAM nearest specs at each depth go on, so a move that only pays off with the next
 *  one isn't dropped. Stops at the first exact match (or one only a stepper's numbers from it). */
function search(starts, target, pg) {
  const goal = shape(target);
  const wanted = [...new Set([...goal.nums.values()])];
  const seen = new Set();
  let frontier = starts.map((st) => {
    seen.add(keyOf(st.spec));
    return { spec: st.spec, path: [st.label], ...diff(shape(st.spec), goal) };
  });
  let best = frontier.reduce((a, b) => (!a || b.d < a.d ? b : a), null);
  for (let step = 0; step < DEPTH && best && best.d >= 0.01; step++) {
    const cands = [];
    for (const node of frontier) {
      for (const m of moves(node.spec, pg, target, wanted)) {
        const k = keyOf(m.spec);
        if (seen.has(k)) continue;
        seen.add(k);
        cands.push({ spec: m.spec, path: [...node.path, m.label], ...diff(shape(m.spec), goal) });
      }
    }
    cands.sort((a, b) => a.d - b.d || a.path.length - b.path.length);
    const next = [];
    for (const c of cands) {
      if (next.length >= BEAM) break;
      if (valid(c.spec, pg)) next.push(c);
    }
    if (!next.length) break;
    if (next[0].d < best.d) best = next[0];
    frontier = next;
  }
  return best;
}

function startsFor(row, pg) {
  const span = { from: pg.from || 1, to: null };
  if (row.page && row.page.sport) {
    return SG.sportGallery(pg, { all: true })
      .filter((r) => r.spec)
      .map((r) => ({ label: r.id, spec: r.spec }));
  }
  return C.BASES.filter((b) => !b.coming).flatMap((b) => {
    const sp = b.len === "1 episode" ? { from: span.from, to: span.from } : span;
    // A base that leaves its moment open (Which moment?: the sheet's first twelve) starts on each (E1).
    const ms = b.moment ? (pg.moments || []).slice(0, MOMENT_ROW).map((m) => m.id) : [null];
    return ms.flatMap((m) => {
      const s = C.baseSpec(b, sp, pg, m || undefined);
      return s ? [{ label: m ? `${b.id}@${m}` : b.id, spec: s }] : [];
    });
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
    // The bases closest to start with, searched together (one beam).
    const starts = startsFor(row, pg)
      .map((st) => ({ ...st, d: diff(shape(st.spec), goal).d }))
      .filter((st) => !FROM || st.label === FROM)
      .sort((a, b) => a.d - b.d)
      .slice(0, STARTS);
    const best = starts.length ? search(starts, row.spec, pg) : null;
    const verdict = !best ? "say-only" : best.miss.length + best.extra.length === 0 ? (best.nums.length ? "numbers" : "made") : "say-only";
    if (best) {
      best.miss = best.miss.filter((f) => !/^q:/.test(f));
      best.extra = best.extra.filter((f) => !/^q:/.test(f));
    }
    out.push({ id: row.id, what: row.what, page: row.page.show || row.page.sport, dial: row.dial || row.part, verdict, path: best ? best.path : [], miss: best ? best.miss : [], extra: best ? best.extra : [], nums: best ? best.nums : [] });
  }
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1));
  if (CHECK) return check(out, rows);
  if (ONE) return console.log(JSON.stringify(out[0] || null, null, 2));
  const by = (v) => out.filter((x) => x.verdict === v);
  for (const x of out.filter((x) => x.verdict === "say-only")) {
    console.log(`SAY-ONLY ${x.id.padEnd(34)} ${String(x.what || "").slice(0, 60).padEnd(60)} via ${x.path.join(" ")}\n           missing: ${x.miss.join("; ")}${x.extra.length ? `\n           extra:   ${x.extra.join("; ")}` : ""}`);
  }
  console.log(`\n${out.length} ideas that play now: ${by("made").length} made by taps, ${by("numbers").length} by taps with a stepper's number, ${by("say-only").length} only by Say it (or a path this greedy search missed). ${Math.round((Date.now() - t0) / 1000)} s.`);
}

/** --check (E1): every idea that plays is made by taps, or its tracker row says why not (`tap`: a gap with the screen it belongs
 *  on, Say-it-only on purpose, what it needs on the couch, or the same game written another way). Exits 1 when an idea with no
 *  note has no tap path (a sheet change lost it), or an idea with a note now has one (the note is stale: take it off). */
function check(out, rows) {
  const noted = new Map(rows.filter((r) => r.tap).map((r) => [r.id, r.tap]));
  const lost = out.filter((x) => x.verdict === "say-only" && !noted.has(x.id));
  const stale = out.filter((x) => x.verdict !== "say-only" && noted.has(x.id) && !noted.get(x.id).same);
  for (const x of lost) console.log(`LOST   ${x.id}: no tap path and no tap note (missing ${x.miss.join("; ")}${x.extra.length ? `; extra ${x.extra.join("; ")}` : ""})`);
  for (const x of stale) console.log(`STALE  ${x.id}: made by taps now (${x.path.join(" ")}): take its tap note off the tracker`);
  const by = (k) => out.filter((x) => noted.has(x.id) && noted.get(x.id)[k]).length;
  const made = out.filter((x) => x.verdict !== "say-only").length;
  console.log(`${out.length} ideas that play: ${made} made by taps; of the rest, ${by("gap")} UI gaps, ${by("say")} Say it only on purpose, ${by("needs")} need something on the couch, ${by("same")} the same game written another way. ${lost.length} lost, ${stale.length} stale.`);
  if (lost.length || stale.length) process.exitCode = 1;
}

// A module too (e2e-create.js): a spec's shape and the difference between two, the search, and the rows that play.
module.exports = { shape, diff, same, search, startsFor, screenControls, ON_SCREEN, spanKind };
if (require.main === module) main();
