// Make a game (src/lib/sports/make-game.ts; docs/PLAN-make-a-game.md step 4): the parts still to start at a moment, each sport's;
// the game a choice makes passing our own check on a sport's real context (a part of the game counting only live stats); the
// sentence; the stat list most likely first; and a player's over/under made before the league existed, graded by their provider id.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const M = jiti("../src/lib/sports/make-game.ts");
const { sportOf, specContextOf, storedGame, partGame, storedFacts } = jiti("../src/lib/sports/index.ts");
const Spec = require("../src/lib/game/game-spec/index.js");

const at = (o) => ({ status: "in", period: 1, half: null, left: 0.5, lastPlay: "p1", moment: Date.parse("2026-11-29T21:00:00Z"), ...o });
const ids = (r) => r.choices.map((c) => c.id);
const check = (league, spec) => Spec.specProblems({ ...spec, span: { from: 1, to: 1 } }, specContextOf(sportOf(league), league));

test("the parts still to start, by the moment: football", () => {
  const pre = M.partChoices("football/nfl", at({ status: "pre", period: 1 }));
  assert.deepEqual(ids(pre), ["whole", "h1", "h2", "p4"]);
  assert.equal(pre.def, "whole", "before kickoff, the whole game");
  const half = M.partChoices("football/nfl", at({ period: 2, left: 0 }));
  assert.deepEqual(ids(half), ["h2", "p3", "p4", "rest"]);
  assert.equal(half.def, "h2", "at halftime, the 2nd half");
  const q3 = M.partChoices("football/nfl", at({ period: 3 }));
  assert.deepEqual(ids(q3), ["p4", "rest"], "in the 3rd: the 2nd half has begun, never offered");
  assert.equal(q3.def, "rest");
  assert.deepEqual(q3.choices.find((c) => c.id === "rest").part.from, { kind: "next-unit", after: "p1" }, "the rest from the next drive");
  const q4 = M.partChoices("football/nfl", at({ period: 4 }));
  assert.deepEqual(ids(q4), ["rest"]);
});

test("the parts still to start: baseball by half innings, basketball and hockey from 2 minutes on", () => {
  const b = M.partChoices("baseball/mlb", at({ period: 6, half: "top" }));
  assert.deepEqual(ids(b), ["h6b", "n7", "rest"]);
  assert.equal(b.choices[0].label, "Bottom 6th");
  assert.equal(b.choices.find((c) => c.id === "n7").label, "Next 3 innings");
  assert.deepEqual(b.choices.find((c) => c.id === "rest").part.from, { kind: "period", period: 6, half: "bottom" });
  const nba = M.partChoices("basketball/nba", at({ period: 3 }));
  const rest = nba.choices.find((c) => c.id === "rest");
  assert.deepEqual(rest.part.from, { kind: "moment", at: Date.parse("2026-11-29T21:02:00Z") }, "2 minutes after your moment");
  const nhl = M.partChoices("hockey/nhl", at({ period: 1 }));
  assert.deepEqual(ids(nhl), ["p2", "p3", "rest"]);
});

test("each kind's game passes our check on the sport's context, a part's only with live stats", () => {
  const half = M.partChoices("football/nfl", at({ period: 2, left: 0 })).choices.find((c) => c.id === "h2");
  const words = { label: half.label, in: half.in, the: half.the, closes: half.closes };
  const asks = [
    { kind: "pool", stat: "td", count: 2, part: half.part, words },
    { kind: "pool", stat: "PEN", count: 1, part: half.part, words },
    { kind: "ou", stat: "score", line: 21.5, part: half.part, words },
    { kind: "ou", stat: "RYDS", line: 37.5, of: "espn:4890973", ofName: "Jeanty", part: half.part, words },
    { kind: "winner", stat: "score", part: half.part, words },
    { kind: "most", stat: "RYDS", part: half.part, words },
  ];
  for (const ask of asks) {
    const m = M.makeSpec("football/nfl", ask);
    if (ask.stat === "PEN") {
      assert.match(m.why, /team's/, "a pool picks players: a flag is a team's");
      continue;
    }
    assert.ok(m.spec, `${ask.kind} ${ask.stat}: ${m.why ?? ""}`);
    assert.deepEqual(check("football/nfl", m.spec), [], `${ask.kind} ${ask.stat} passes`);
  }
  // A fumble isn't all live: refused in a part, fine for the whole game before kickoff.
  const fum = M.makeSpec("football/nfl", { kind: "pool", stat: "fum", count: 1, part: half.part, words });
  assert.ok(check("football/nfl", fum.spec).some((p) => /tracked as it's played/.test(p.problem)));
  const whole = { label: "Whole game", in: "in the game", the: "the game", closes: "at the start" };
  assert.deepEqual(check("football/nfl", M.makeSpec("football/nfl", { kind: "pool", stat: "fum", count: 1, part: null, words: whole }).spec), []);
  // Lines are half points; counts 1 to 5.
  assert.ok(M.makeSpec("football/nfl", { kind: "ou", stat: "score", line: 21, part: null, words: whole }).why);
  assert.ok(M.makeSpec("football/nfl", { kind: "pool", stat: "td", count: 6, part: null, words: whole }).why);
  // Each sport's quick choices make games that pass.
  for (const league of ["baseball/mlb", "basketball/nba", "hockey/nhl"]) {
    for (const c of M.quickOf(league)) {
      const m = M.makeSpec(league, { kind: "pool", stat: c.id, count: 1, part: null, words: whole });
      assert.deepEqual(check(league, m.spec), [], `${league} ${c.id}`);
    }
  }
});

test("one sentence, the sheet's, the push's and the card's", () => {
  const words = { label: "2nd half", in: "in the 2nd half", the: "the 2nd half", closes: "at the 2nd-half kickoff" };
  const w = M.makeWords("football/nfl", { kind: "pool", stat: "td", count: 2, part: null, words });
  assert.equal(w.sentence, "Each of us picks 2 players to score a touchdown in the 2nd half.");
  assert.equal(w.closes, "Picks close at the 2nd-half kickoff");
  assert.equal(M.makeWords("football/nfl", { kind: "ou", stat: "RYDS", line: 37.5, ofName: "Jeanty", part: null, words }).sentence, "Over or under 37.5 rushing yards for Jeanty in the 2nd half?");
  assert.equal(M.makeWords("football/nfl", { kind: "pool", stat: "QBH", count: 1, part: null, words }).sentence, "Each of us picks 1 player: a point for every QB hit in the 2nd half.");
  assert.equal(M.makeWords("baseball/mlb", { kind: "pool", stat: "hr", count: 1, part: null, words: { label: "The rest of the game", in: "from the 7th on", the: "the rest of the game", closes: "when the top of the 7th starts" } }).sentence, "Each of us picks 1 hitter to hit a home run from the 7th on.");
});

test("All stats: most a game first, a pool's players' only, live only mid-game", () => {
  const pool = M.statRows("football/nfl", { for: "pool", live: true });
  assert.ok(pool.length > 20);
  for (let i = 1; i < pool.length; i++) assert.ok(pool[i - 1].perGame >= pool[i].perGame, "most a game first");
  const keys = pool.map((r) => r.key);
  assert.ok(!keys.includes("PEN") && !keys.includes("DSTSACK"), "a team's stat isn't a pool's");
  assert.ok(!keys.includes("FUM"), "a fumble isn't live");
  assert.ok(!keys.includes("RYDS"), "an amount is an over/under's");
  assert.ok(M.statRows("football/nfl", { for: "pool", live: false }).some((r) => r.key === "FUM"));
  assert.ok(M.statRows("football/nfl", { for: "any", live: true }).some((r) => r.key === "PEN"), "an over/under on the game can count flags");
  assert.equal(M.lineOver(74.6, 0.5), 37.5);
});

test("a player's over/under named by their provider id is graded on the league's id for them (facts' aliases)", () => {
  const sport = sportOf("football/nfl");
  const g = storedGame(sport, require("./fixtures/espn/nfl-401873017.json"), { plays: true });
  const pg = partGame(g, { from: { kind: "period", period: 3 }, to: { kind: "end" } });
  const [athlete, line] = Object.entries(pg.game.lines).filter(([, l]) => (l.RYDS ?? 0) > 0).sort((a, b) => b[1].RYDS - a[1].RYDS)[0];
  // The league calls them "c-1"; the question named them as ESPN does.
  const renamed = { ...pg.game, lines: Object.fromEntries(Object.entries(pg.game.lines).map(([id, l]) => [id === athlete ? "c-1" : id, l])) };
  const facts = { ...storedFacts(sport, renamed, "final"), aliases: { "c-1": `espn:${athlete}` } };
  const q = { id: "ou", ask: "?", answer: "overUnder", line: 0.5, points: 1, asked: "each", closes: "start", settle: { by: "stat", stat: "RYDS", take: "value", of: `espn:${athlete}` } };
  const v = Spec.verdictOf(q, 1, { from: 1, to: 1, over: true, episodes: new Map(), names: new Map(), games: new Map([[1, facts]]) });
  assert.equal(v.value, line.RYDS);
});

test("a pool drafted in turns (round 7): nobody shares, a minute a pick; the sentence says drafts", () => {
  const words = { label: "2nd half", in: "in the 2nd half", the: "the 2nd half", closes: "at the 2nd-half kickoff" };
  const half = { from: { kind: "period", period: 3 }, to: { kind: "end" } };
  const m = M.makeSpec("football/nfl", { kind: "pool", stat: "td", count: 2, how: "draft", part: half, words });
  assert.deepEqual(m.spec.get, { by: "draft", each: 2, order: "snake", own: "exclusive" });
  assert.deepEqual(m.spec.extras.draft, { at: null, timer: 60, away: "queue" });
  assert.deepEqual(check("football/nfl", m.spec), []);
  const w = M.makeWords("football/nfl", { kind: "pool", stat: "td", count: 2, how: "draft", part: half, words });
  assert.equal(w.sentence, "Each of us drafts 2 players to score a touchdown in the 2nd half.");
  assert.equal(w.how, "Everyone drafts together · a minute a pick");
  assert.equal(M.makeSpec("football/nfl", { kind: "pool", stat: "td", count: 2, part: half, words }).spec.get.own, "shared", "in private by default");
});

test("a made game's part is kept in the league's settings and read back (settings.gamePart), a pool's and a question's", () => {
  const Settings = require("../src/lib/game/game-spec/settings.js");
  const words = { label: "2nd half", in: "in the 2nd half", the: "the 2nd half", closes: "at the 2nd-half kickoff" };
  const half = { from: { kind: "period", period: 3 }, to: { kind: "end" } };
  for (const ask of [{ kind: "pool", stat: "td", count: 2, part: half, words }, { kind: "ou", stat: "score", line: 21.5, part: half, words }]) {
    const spec = { ...M.makeSpec("football/nfl", ask).spec, span: { from: 1, to: 1 } };
    const fields = Settings.settingsOf(spec);
    assert.deepEqual(fields.gamePart, half, `${ask.kind}: written`);
    assert.deepEqual(Settings.specOf(fields).part, half, `${ask.kind}: read back`);
  }
});

test("a final's plays are kept for a part game by the key its settings are written under (lane 6 part 41)", () => {
  // finals.ts partReads asked for settings.game's part alone, which a game made through Start a game never carries (it writes
  // settings.gamePart): no part's plays were kept, and a "1st half" question went back to unsettled once its game was final.
  const fs = require("fs");
  const Settings = require("../src/lib/game/game-spec/settings.js");
  const src = fs.readFileSync(path.join(__dirname, "..", "src", "lib", "server", "sports", "finals.ts"), "utf8");
  const sql = /export const PART_SQL = "([^"]+)"/.exec(src)?.[1] ?? "";
  assert.match(src, /AND \$\{PART_SQL\}/, "partReads asks PART_SQL");
  const half = { from: { kind: "period", period: 1 }, to: { kind: "period", period: 2 } };
  const words = { label: "1st half", in: "in the 1st half", the: "the 1st half", closes: "at kickoff" };
  const fields = Settings.settingsOf({ ...M.makeSpec("football/nfl", { kind: "winner", stat: "score", part: half, words }).spec, span: { from: 1, to: 1 } });
  const key = Object.keys(fields).find((k) => fields[k] && JSON.stringify(fields[k]) === JSON.stringify(half));
  assert.equal(key, "gamePart", "the part is written as settings.gamePart");
  assert.ok(sql.includes(`l.settings ? '${key}'`), `PART_SQL asks for settings.${key}: ${sql}`);
});

test("a made pool picked in private is revealed when its part begins, never once everyone in it so far has locked in (round 19)", () => {
  // 2026-12-03: its maker, alone in it at first, locked in and it was revealed at once: nobody could join it, nor the maker change
  // the pick the toast said could be changed. The server reveals it once the part's first play is in (blind-draft.ts revealAtClose).
  const StateLogic = require("../src/lib/game/state-logic.js");
  const Settings = require("../src/lib/game/game-spec/settings.js");
  const B = StateLogic.BlindDraftLogic;
  const words = { label: "2nd half", in: "in the 2nd half", the: "the 2nd half", closes: "at the 2nd-half kickoff" };
  const half = { from: { kind: "period", period: 3 }, to: { kind: "end" } };
  const made = (ask) => {
    const s = StateLogic.defaultState();
    Object.assign(s.settings, Settings.settingsOf({ ...M.makeSpec("football/nfl", ask).spec, span: { from: 1, to: 1 } }));
    s.episodes = [{ number: 1 }];
    return s;
  };
  const pool = made({ kind: "pool", stat: "td", count: 1, how: "pick", part: half, words });
  assert.equal(B.on(pool), true, "picked in private: a blind pick");
  assert.equal(B.revealsAtClose(pool), true, "a part of a game: revealed at its close");
  assert.equal(B.dueAtClose(pool, Date.parse("2026-12-03T22:00:00Z")), false, "the part not begun (no lock stamped): not due");
  pool.episodes[0].partLock = "2026-12-03T21:30:00.000Z";
  assert.equal(B.dueAtClose(pool, Date.parse("2026-12-03T21:29:00Z")), false, "before the part's first play: not due");
  assert.equal(B.dueAtClose(pool, Date.parse("2026-12-03T21:31:00Z")), true, "after it: due");
  B.reveal(pool, {});
  assert.equal(B.dueAtClose(pool, Date.parse("2026-12-03T21:31:00Z")), false, "revealed: not due again");
  // A draft in turns isn't a blind pick; a whole game made before kickoff (no part) reveals as any blind draft does.
  assert.equal(B.on(made({ kind: "pool", stat: "td", count: 1, how: "draft", part: half, words })), false);
  assert.equal(B.revealsAtClose(made({ kind: "pool", stat: "td", count: 1, how: "pick", part: null, words: { label: "Whole game", in: "in the game", the: "the game", closes: "at the start" } })), false);
});
