// A show's game has no waivers (StateLogic.AsYouGoLogic; docs/design-round/replacements-build.md, slice 6): somebody's out, you pick someone new. So nothing said of
// one, in Start a game, How it works or its settings, is in a sport's words: waivers, claims, windows, add/drops, free agents. Every game in the gallery, with every
// switch that touches a team, live and at your own pace, on three shows. Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the catalog */
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/lib/game/start-gallery/index.js");
const Spec = require("../src/lib/game/game-spec/index.js");
const T = require("../scripts/engine-capabilities.js");

const SPORTS_WORDS = /waiver|\bclaims?\b|\bwindows?\b|add\/drop|free agen|\bpickups?\b/i;
const ROWS = [...new Set(C.CHANGES.map((c) => c.row))];
const changesOf = (spec, pg) => ROWS.flatMap((row) => C.changeStates(spec, row, pg));
const TEAM = ["replacements", "refill", "waivers", "draft", "keepers", "cap", "market", "auction", "bestball"];
const SHOWS = [{ show: "Survivor", season: 51, rulebook: "survivor" }, { show: "The Traitors (US)", season: 5, rulebook: "traitors" }, { show: "The Challenge", season: 42, rulebook: "challenge" }].map((x) => C.pageFacts(T.ctxOf(x), { show: T.pageName(x) }));

/** Everything said of a game: its sentence, its short line, its rules, and each line of what's set. */
function said(spec, ownPace) {
  const d = Spec.describeSpec(spec, { ownPace });
  assert.ok(d.sentence && d.rules.length && d.details.length);
  return [d.sentence, ...[d.short].flat(), ...d.rules, ...d.details.flatMap((x) => [x.label, x.value])].filter((x) => typeof x === "string");
}

test("no show's game is described in a sport's words, however its people are replaced", () => {
  let games = 0;
  const found = new Set();
  for (const pg of SHOWS)
    for (const base of C.BASES) {
      const plain = C.baseSpec(base, { from: pg.from, to: null }, pg);
      if (!plain || !plain.get) continue;
      const specs = [plain];
      if (plain.get.by === "draft")
        for (const id of TEAM) {
          const on = C.applyChange(plain, id, pg);
          specs.push(on, C.applyChange(on, "waivers", pg), C.applyChange(on, "replacements", pg));
        }
      // Yours alone, and anybody's, with somebody new from anywhere.
      for (const s of [...specs]) if (s.get && s.get.by === "draft") for (const own of ["exclusive", "shared"]) specs.push({ ...s, get: { ...s.get, own }, extras: { ...(s.extras || {}), waivers: { ...Spec.NO_WAIVERS, ...((s.extras || {}).waivers || {}), replace: "always", windows: { schedule: "every", every: 3, swaps: 1 }, ...(own === "exclusive" ? { own: { replace: "shared", swap: "shared" } } : {}) } } });
      for (const s of specs.filter((x) => C.check(x, pg).ok))
        for (const ownPace of [false, true]) {
          games++;
          for (const line of said(s, ownPace)) if (SPORTS_WORDS.test(line)) found.add(`${base.id}: ${line}`);
        }
    }
  assert.ok(games > 200, `${games} games read`);
  assert.deepEqual([...found].slice(0, 12), []);
});

test("nor is anything in Start a game's own rows, on a show", () => {
  const pg = SHOWS[0];
  const seen = new Set();
  for (const base of C.BASES) {
    const plain = C.baseSpec(base, { from: pg.from, to: null }, pg);
    if (!plain || !plain.get) continue;
    // (Its rows as it comes, and with its swaps and replacements on, whose controls only show then.)
    const specs = plain.get.by === "draft" ? [plain, ...["waivers", "replacements", "refill", "market"].map((id) => C.applyChange(plain, id, pg))] : [plain];
    for (const x of specs.flatMap((s) => changesOf(s, pg))) {
      const words = [x.name, x.line, x.why, ...(x.controls || []).flatMap((c) => [c.label, c.line, ...(c.options || []).flatMap((o) => (Array.isArray(o) ? o.slice(1) : [o.label, o.line]))])];
      for (const w of words) if (typeof w === "string" && SPORTS_WORDS.test(w)) seen.add(`${base.id} · ${x.id}: ${w}`);
    }
  }
  assert.deepEqual([...seen].slice(0, 12), []);
});
