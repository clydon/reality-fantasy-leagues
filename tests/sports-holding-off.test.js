// Lane 6 part 59: holding off waits for nothing (the user, 2026-12-20: holding off shows everything, finals too). A sport's game at its
// own pace for its three viewers: someone who shows scores keeps up with the week as it's played (GhostLogic.showLive: the table live,
// the final by itself, no Show); someone holding stays at their own mark; someone watching behind live has the week held (heldAt). Who
// is which is the server's (sport-pace.ts seatsShowing, asked here of a stand-in database).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const S = require("../src/lib/game/state-logic.js");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(__dirname, "..", "db"), "@": path.join(__dirname, "..", "src") } });
const { defaultsFor, paceBegun, specContextOf, sportOf } = jiti("../src/lib/sports/index.ts");
const { liveAt } = jiti("../src/lib/server/season-games.ts");
const { seatsShowing } = jiti("../src/lib/server/sport-pace.ts");
const Gh = S.GhostLogic;

/** The Game-night draft at its own pace on one game (Episode 1), ann, bo and cy with a player each, drafted, the game begun. */
function night({ bot = false } = {}) {
  const s = S.defaultState();
  for (let i = 0; i < 9; i++) S.addCastaway(s, `P${i}`);
  s.players = ["ann", "bo", "cy"].map((id) => ({ id, name: id, color: "#000", active: true, disabled: false }));
  if (bot) s.players[2].automated = true;
  S.updateSettings(s, "setupComplete", true);
  assert.deepEqual(S.setGame(s, { ...defaultsFor("football").specs.short.spec, span: { from: 1, to: 1 } }, { ctx: specContextOf(sportOf("football/nfl")) }), []);
  S.ensureEpisodeNumber(s, 1, false);
  s.settings.ownPace = true;
  s.settings.startedTogether = true;
  s.castaways.slice(0, 3).forEach((c, i) => (c.ownerIds = [s.players[i].id]));
  s.paceBegun = 1;
  return s;
}
const mark = (s, id) => s.players.find((p) => p.id === id).lateJoin ?? null;
/** The game's final in, as the stamp has it. */
const final = (s) => {
  const [x, y, z] = s.castaways.map((c) => c.id);
  S.StatsLogic.stamp(s, { lines: { 1: { [x]: { RUYDS: 100 }, [y]: { RUYDS: 40 }, [z]: { RUYDS: 10 } } }, finals: [1] });
  return s;
};

test("the week being played: the latest episode with a game begun", () => {
  const T = Date.parse("2026-12-21T19:00:00Z");
  const at = (h) => new Date(T + h * 3600_000).toISOString();
  assert.equal(paceBegun([{ episode: 11, at: at(-170) }, { episode: 12, at: at(-1) }, { episode: 12, at: at(3) }, { episode: 13, at: at(160) }], T), 12);
  assert.equal(paceBegun([{ episode: 1, at: at(1) }, { episode: 1, at: null }], T), null, "nothing begun");
});

test("someone who shows scores: caught up from the start of the game, and still caught up at its final", () => {
  const s = night();
  assert.deepEqual(Gh.shownShort(s), ["ann", "bo", "cy"]);
  assert.deepEqual(Gh.showLive(s, ["ann"]), ["ann"]);
  assert.deepEqual(mark(s, "ann"), { startEpisode: 1, catchingUp: false, seenThrough: 1 });
  assert.equal(liveAt(s, "ann", null), true, "its games being played count for her");
  final(s);
  Gh.settlePace(s);
  assert.equal(Gh.isCatchingUp(s, "ann"), false, "the final opens by itself: nothing to show");
  assert.equal(S.SpoilerLogic.latestWithResults(Gh.viewFor(s, "ann", null)), 1);
  assert.deepEqual(Gh.showLive(s, ["ann"]), [], "a second run moves nothing");
});

test("someone holding stays at their own mark, and has the final to show", () => {
  const s = night();
  Gh.showLive(s, ["ann"]);
  final(s);
  Gh.settlePace(s);
  assert.equal(Gh.isCatchingUp(s, "bo"), true);
  assert.equal(S.SpoilerLogic.latestWithResults(Gh.viewFor(s, "bo", 0)), 0, "no result in his copy");
  assert.equal(liveAt(s, "bo", 0), false);
});

test("someone watching behind live: their week held again, whatever their seat had counted; everyone else's unmoved", () => {
  const s = night();
  Gh.showLive(s, ["ann"]);
  assert.deepEqual(mark(Gh.heldAt(s, "ann", 0), "ann"), { startEpisode: 1, catchingUp: false, seenThrough: 0 }, "mid-game: nothing to show yet");
  final(s);
  Gh.settlePace(s);
  const held = Gh.heldAt(s, "ann", 0);
  assert.equal(Gh.isCatchingUp(held, "ann"), true, "the final waits for her");
  assert.equal(S.SpoilerLogic.latestWithResults(Gh.viewFor(held, "ann", 0)), 0);
  assert.equal(Gh.isCatchingUp(s, "ann"), false, "the game itself isn't written");
});

test("only a sport's game at its own pace, within its span, never a computer player's seat or one still to start", () => {
  const s = night({ bot: true });
  s.paceBegun = 4;
  assert.equal(Gh.shownTarget(s), 1, "never past the game's last");
  s.players[1].lateJoin = { startEpisode: null, catchingUp: true };
  assert.deepEqual(Gh.shownShort(s), ["ann"]);
  s.settings.ownPace = false;
  assert.equal(Gh.shownTarget(s), null, "live: nothing of its own to move");
  assert.ok(S.StatsLogic.stampedKeys().includes("paceBegun"), "stamped, never saved");
});

/** A stand-in database: who shows sports scores, who's on their own clock on the game (synced, `behind` ms back), who's shown it. */
const db = ({ people, shows = [], clocks = {}, taped = [], shown = [], begun = ["g1"] }) => ({
  async query(sql, args) {
    if (/FROM league_memberships m/.test(sql)) return { rows: people.filter(([seat]) => args[1].includes(seat)).map(([seat, user]) => ({ player_id: seat, user_id: user, season_id: "season" })) };
    // (Whether each game's score waits for them by their switches: sports/score-switch.ts scoresFor, held to a real database in score-switch.test.js.)
    if (/ AS waits/.test(sql)) return { rows: args[2].map((event) => ({ event, waits: !shows.includes(args[0]), shown: shown.includes(args[0]) })) };
    if (/FROM season_events/.test(sql)) return { rows: begun.map((event_id) => ({ league: "football/nfl", event_id })) };
    if (/FROM sports_places/.test(sql)) {
      const b = clocks[args[0]];
      if (b == null) return { rows: [] };
      const now = Date.now();
      return { rows: [{ game_id: "g1", place: { wall: now, moment: now - b, words: null, mode: "synced", running: true }, clock: { mode: "synced", at: now - b, wall: now, running: true }, final_at: null }] };
    }
    if (/FROM sports_recordings/.test(sql)) return { rows: taped.includes(args[0]) ? [{ game_id: "g1" }] : [] };
    if (/FROM sports_shown/.test(sql)) return { rows: shown.includes(args[0]) ? [{ event_id: "g1" }] : [] };
    throw new Error(`unexpected query: ${sql}`);
  },
});

test("who keeps up: shows scores and watches none of it behind live; a seat two people share, only when both do", async () => {
  const people = [["ann", "u-ann"], ["bo", "u-bo"], ["cy", "u-cy"]];
  const ask = (o) => seatsShowing(db({ people, ...o }), "L", night());
  assert.deepEqual(await ask({ shows: ["u-ann"] }), ["ann"], "bo and cy hold");
  assert.deepEqual(await ask({ shows: ["u-ann", "u-bo"], clocks: { "u-bo": 20 * 60_000 } }), ["ann"], "bo is 20 minutes behind live");
  assert.deepEqual(await ask({ shows: ["u-ann", "u-bo"], taped: ["u-bo"] }), ["ann"], "bo watches it as if live");
  assert.deepEqual(await ask({ shows: ["u-bo"], clocks: { "u-bo": 20 * 60_000 }, shown: ["u-bo"] }), ["bo"], "behind, but he's shown the score");
  const shared = [["ann", "u-ann"], ["ann", "u-dee"]];
  assert.deepEqual(await ask({ people: shared, shows: ["u-ann"] }), []);
  assert.deepEqual(await ask({ people: shared, shows: ["u-ann", "u-dee"] }), ["ann"]);
  // By their switches alone: a score they hold and have had shown moves their seat by the reveal that showed it, never from here.
  assert.deepEqual(await ask({ shows: ["u-ann"], shown: ["u-bo"] }), ["ann"], "bo holds, and has shown it");
  assert.deepEqual(await ask({ shows: ["u-ann", "u-bo", "u-cy"], begun: [] }), [], "no game of the week begun: nobody's moved");
});
