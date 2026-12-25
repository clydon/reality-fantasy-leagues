// Home for somebody here for one game whose league has nothing on (src/lib/hub/sports.ts oneGameChannel; docs/PLAN-hub.md, "The first page"): called by the game,
// my side lit, what I said and how it went, and the way in. A held one never says how it stands, only that it's over, by the clock.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
process.env.TZ = "America/New_York";
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const { matchOf, oneGameChannel } = jiti("../src/lib/hub/sports.ts");
const { oneGame } = jiti("../src/lib/hub/channels.ts");

const NOW = Date.parse("2026-12-25T12:00:00-05:00");
const HOUR = 3600_000;
/** Yankees at Red Sox, `h` hours from now. */
const game = (h, { open = false, score = null } = {}) =>
  matchOf(
    {
      id: "g1", league: "baseball/mlb", at: new Date(NOW + h * HOUR).toISOString(), state: h > 0 ? "pre" : score ? "post" : "in", final: !!score, network: null, line: null, called: null, clock: null,
      sides: [["2", "Red Sox", "BOS", true], ["10", "Yankees", "NYY", false]].map(([id, short, abbreviation, home], i) => ({ id, short, abbreviation, color: "bd3039", home, score: score ? String(score[i]) : null, record: null })),
    },
    { open, waiting: false, place: null, now: NOW, key: (l, id) => `${l}|${id}` }
  );
const page = (match, o = {}) => oneGameChannel({ league: "baseball/mlb", name: "MLB", match, mine: "2", said: null, move: null, game: "Call it", href: "/g", who: [], now: NOW, ...o });
const says = (c) => [c.title, c.head, c.under, c.act.title, c.act.line, c.tag];

test("before it starts: what I said and when, and till when it can change", () => {
  const c = page(game(18));
  assert.deepEqual(says(c), ["Yankees at Red Sox", "You said Red Sox tomorrow", null, "See your pick", "Change it until 6 AM", "Tomorrow"]);
  assert.equal(c.games[0].yours, "2");
  assert.deepEqual([c.held, c.live, c.act.due], [[], false, false]);
  assert.equal(page(game(18), { mine: null }).head, "Tomorrow at 6 AM", "nothing said of it yet");
});

test("over and held: that it's over, what I said, and the way to ask; never who won", () => {
  const c = page(game(-30, { score: [5, 3] }));
  assert.deepEqual(says(c), ["Yankees at Red Sox", "It’s over", "You said Red Sox", "See your pick", "Who took who", "Final"]);
  assert.deepEqual(c.held, ["g1"]);
  assert.equal(c.games[0].home.score, null);
});

test("over and told: who won, against what I said", () => {
  const told = (score, o) => says(page(game(-30, { open: true, score }), o)).slice(1, 5);
  assert.deepEqual(told([5, 3]), ["Red Sox won, as you said", null, "See how it ended", "Who called it, and who didn’t"]);
  assert.deepEqual(told([3, 5])[0], "Yankees won. You said Red Sox");
  assert.deepEqual(told([4, 4])[0], "It ended level");
  assert.deepEqual(told([5, 3], { mine: null })[0], "Red Sox won");
});

test("on now, held: what I said, and no more", () => {
  const c = page(game(-1));
  assert.deepEqual([c.head, c.under, c.tag, c.held], ["You said Red Sox", null, "On now", ["g1"]]);
});

test("something said that isn't a side, in its own words; a move that's due is the bar", () => {
  const c = page(game(18), { mine: null, said: "Your pick: Over 8.5" });
  assert.deepEqual([c.under, c.act.title, c.act.line, c.games[0].yours], ["Your pick: Over 8.5", "See your game", "Call it", null]);
  const move = { kind: "move", due: true, at: null, soon: false, title: "Who wins?", line: "By 6 AM", href: "/m" };
  assert.equal(page(game(18), { mine: null, move }).act, move);
});

test("who's in it with me, by name; nobody, and it says nothing", () => {
  assert.equal(page(game(18)).pickers, null);
  assert.equal(page(game(18), { who: [{ id: "a", name: "Ana", you: false }] }).pickers.all, 2);
});

test("whose page it is: on no couch, every game somebody else's, and nothing of their own beside it", () => {
  const g = { yourRole: "member", guest: true, archived: false };
  const sport = (...games) => ({ show: { kind: "sport" }, games });
  const show = (...games) => ({ show: { kind: "competition" }, games });
  const is = (couches, shows) => oneGame({ couches, shows });
  assert.equal(is([], [sport(g)]), true);
  assert.equal(is([], [show(g)]), true, "a game on a show too");
  assert.equal(is([{}], [sport(g)]), false, "on a couch");
  assert.equal(is([], [sport({ ...g, guest: false })]), false, "one of their own");
  assert.equal(is([], [sport(g), show()]), false, "a show of their own beside it");
  assert.equal(is([], [sport({ ...g, archived: true })]), false, "one that's put away");
  assert.equal(is([], []), false);
});
