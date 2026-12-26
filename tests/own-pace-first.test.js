// A game at your own pace opened before anything in it has been done: a team or a draft first, in the words of how the teams come; and a show whose people
// are teams already (The Amazing Race) never says "a team of five teams". (The strip and the plate over a real game: show-us.test.js. The pages themselves:
// scripts/dev-test/own-pace-first.js.) Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src") } });
const W = jiti("../src/new/show/card-words.ts");
const P = jiti("../src/lib/game/page-parts.ts");
const M = jiti("../src/new/couch/gallery-bold/model.ts");
const { showWords, yourTeam } = jiti("../src/lib/game/show-words.ts");
const { compileGame } = jiti("../src/lib/game/game-page/compile.ts");
const { BASES } = require("../src/lib/game/start-gallery/index.js");

const pace = (p, over = {}) => ({ archived: false, yourRole: "player", catchUp: { week: 1, latest: 8 }, pace: { others: [], last: 13, team: null, draft: null, gather: null, ...p }, ...over });
const move = (g, o = {}) => W.paceMove(g, (n) => `Episode ${n}`, { draftHref: "/draft", waiversHref: "/waivers", ...o });
const runs = { yourRole: "commissioner" };

test("before the first move: the teams, said as they come (in turns, out of a hat, by bids)", () => {
  assert.equal(move(pace({ draft: "waiting", by: "turns" }, runs)).title, "Draft together");
  const hat = move(pace({ draft: "waiting", by: "hat" }, runs));
  assert.deepEqual([hat.title, hat.due, hat.go], ["Draw the teams", true, { start: "draft" }]);
  assert.doesNotMatch(hat.line, /turns/, "nobody picks anybody out of a hat");
  assert.deepEqual([move(pace({ draft: "waiting", by: "hat" })).title, move(pace({ draft: "waiting", by: "hat" })).due], ["The teams aren't drawn yet", false], "somebody else's to draw");
  assert.deepEqual([move(pace({ draft: "waiting", by: "bids" }, runs)).title, move(pace({ draft: "waiting", by: "bids" })).title], ["Open the bidding", "The bidding isn't open yet"], "nobody's asked for bids they can't place yet");
  const bids = move(pace({ draft: "live", by: "bids", yours: false }));
  assert.deepEqual([bids.title, bids.action, bids.due], ["Place your bids", "Bid", true]);
  const mine = move(pace({ draft: "live", by: "bids", yours: true }));
  assert.deepEqual([mine.title, mine.due], ["Your bids are in", false], "in: the rest is everybody else's");
  assert.equal(move(pace({ draft: "live" })).title, "The draft's on", "an older read, that didn't say how");
});

test("a show whose people are teams: yours are your teams, and never a team of teams", () => {
  const race = showWords({ castaway: "Team" });
  assert.deepEqual([yourTeam(race), yourTeam(showWords(null)), yourTeam(showWords({ castaway: "Player" }))], ["teams", "team", "team"]);
  assert.equal(move(pace({ team: { need: 5, pool: [] } }), { own: "teams" }).title, "Pick your teams");
  assert.equal(move(pace({ team: { need: 5, pool: [] } })).title, "Pick your team");
  const line = (each, people) => P.headLine({ page: compileGame({ get: { by: "draft", each }, score: { by: "place" }, rank: { by: "total" } }) }, "Episode", null, { people, group: "group" });
  assert.equal(line(3, "teams"), "3 teams each · the longer they last, the better");
  assert.equal(line(3, "players"), "A team of 3 · the longer they last, the better");
  assert.equal(line(1, "castaways"), "One each · the longer they last, the better");
  const nouns = M.nounsOf({ person: "team", people: "teams" });
  assert.equal(M.say(BASES.find((b) => b.id === "fantasy").about, nouns), "Everyone picks five teams.");
  for (const b of BASES) for (const said of [M.say(b.about ?? "", nouns), M.say(b.line ?? "", nouns, true)]) assert.doesNotMatch(said, /\bteams? of (?:\w+ )?teams\b/i, `${b.id}: ${said}`);
  assert.equal(M.say("Everyone picks a team of five castaways.", M.nounsOf({ person: "player", people: "players" })), "Everyone picks a team of five players.", "any other show as it was");
});
