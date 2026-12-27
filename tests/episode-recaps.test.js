// Fill in what happened (src/lib/server/episode-recaps.ts, db/migrations/0143): the prompt asks about each missing episode in the
// show's own words (a sport's score and who won), and an answer's recaps are read from its JSON, fenced or not, only for episodes
// that were asked about, trimmed. Saving and the spoiler guard are checked against the database by
// scripts/dev-test/check-show-words.js. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
// "@db": the module reaches db/ through research-asks.ts (results looked up alongside, 0152).
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "src"), "@db": path.join(__dirname, "..", "db") } });
const { askedBeforeRecaps, readHeadlines, readRecaps, recapPrompt, recapsWanted } = jiti("../src/lib/server/episode-recaps.ts");
const { HEADLINE_MAX } = jiti("../src/lib/game/recap-text.ts");
const { showWords } = jiti("../src/lib/game/show-words.ts");

const plan = (kind, episode) => ({
  show: "World Series",
  seasonLabel: "season 2026",
  kind,
  words: showWords({ castaway: "Player", episode }),
  missing: [
    { number: 1, airAt: "2026-10-24T00:08:00.000Z", title: "Game 1: Rays at Brewers" },
    { number: 2, airAt: null, title: null },
  ],
});

test("the prompt: the show's words, a sport's score, each missing one with when and its title", () => {
  const p = recapPrompt(plan("sport", "Game"));
  assert.match(p, /these games of World Series \(season 2026\)/);
  assert.match(p, /the final score and who won/);
  assert.match(p, /- Game 1, aired Fri, Oct 23, 2026: "Game 1: Rays at Brewers"/);
  assert.match(p, /- Game 2\n?$/m);
  assert.match(recapPrompt(plan("competition", "Episode")), /in the past tense: the main things that happened in that episode, and who left or won anything/);
  assert.match(recapPrompt(plan("competition", "Episode")), /no links, sources or citations/);
});

test("an answer's recaps: fenced JSON, only what was asked, trimmed", () => {
  const answer = 'Here you go:\n```json\n{"episodes": [{"number": 1, "summary": "  Rays 5,   Brewers 3. "}, {"number": 9, "summary": "not asked"}, {"number": 2, "summary": ""}]}\n```';
  const got = readRecaps(answer, [1, 2]);
  assert.deepEqual([...got.entries()], [[1, "Rays 5, Brewers 3."]]);
  assert.equal(readRecaps("no JSON here", [1]).size, 0);
  assert.equal(readRecaps('{"episodes": "nope"}', [1]).size, 0);
  assert.equal(readRecaps(`{"episodes":[{"number":1,"summary":"${"x".repeat(1500)}"}]}`, [1]).get(1).length, 1000);
});

test("headlines: one stated limit, 45 characters, asked for and enforced alike", () => {
  assert.equal(HEADLINE_MAX, 45);
  for (const kind of ["competition", "sport"]) assert.match(recapPrompt(plan(kind, "Episode")), new RegExp(`Each headline is one line of ${HEADLINE_MAX} characters or fewer`));
  const migration = require("fs").readFileSync(require("path").join(__dirname, "..", "db", "migrations", "0456_episode_headlines.sql"), "utf8");
  assert.ok(migration.includes(`CHECK (length(headline) <= ${HEADLINE_MAX})`), "the database refuses longer");
  const prod = require("./fixtures/headlines-2026-11-21.json").headlines;
  assert.deepEqual(prod.filter((h) => h.headline.length > HEADLINE_MAX), [], "the one-time answer fits");
  assert.equal(readHeadlines(JSON.stringify({ episodes: [{ number: 1, headline: "y".repeat(HEADLINE_MAX + 1), summary: "s" }] }), [1]).size, 0, "longer is dropped");
});

test("headlines: asked for with each recap, one clean line each, dropped when too long, never cut", () => {
  assert.match(recapPrompt(plan("competition", "Episode")), /"headline": "\.\.\.", "summary"/);
  assert.match(recapPrompt(plan("competition", "Episode")), /Each headline is one line of 45 characters or fewer, in the past tense, the way a TV recap would title it: who left and how/);
  assert.ok(recapPrompt(plan("competition", "Episode")).includes("Name everyone who left. No vote counts. No semicolons: join two facts with a comma."));
  assert.ok(recapPrompt(plan("competition", "Episode")).includes('leave out vote counts and tallies (no "6–5")'), "a show's summary: no tallies");
  assert.ok(!recapPrompt(plan("sport", "Game")).includes("No vote counts"), "a sport keeps its score");
  assert.match(recapPrompt(plan("sport", "Game")), /Each headline is one line of 45 characters or fewer: the final score with who won/);
  const json = { episodes: [{ number: 1, headline: "Patt blindsided 6–5.", summary: "Patt went home." }, { number: 2, headline: "x".repeat(90), summary: "Nobody left." }, { number: 3, headline: "Not asked", summary: "Never asked." }] };
  const answer = "```json\n" + JSON.stringify(json) + "\n```";
  const got = readHeadlines(answer, [1, 2]);
  assert.deepEqual([...got], [[1, "Patt blindsided 6–5"]]);
  assert.equal(readRecaps(answer, [1, 2]).size, 2, "a recap without a usable headline is still a recap");
});

test("the clock's write-up asks: two hours after an episode ends, then a wait before asking again", () => {
  const { recapsDueAt, RECAP_WINDOW } = jiti("../src/lib/server/episode-recaps.ts");
  const H = 3600_000;
  assert.equal(RECAP_WINDOW, 10);
  assert.equal(recapsDueAt([], null), null, "nothing missing: never due");
  assert.equal(recapsDueAt([10 * H], null), 12 * H, "never asked: two hours after it ended");
  assert.equal(recapsDueAt([10 * H, 4 * H], null), 6 * H, "the earliest missing one");
  assert.equal(recapsDueAt([0], { at: 3 * H, filled: 2 }), 9 * H, "asked, some found: 6 hours after that ask");
  assert.equal(recapsDueAt([0], { at: 3 * H, filled: 0 }), 27 * H, "asked, none found: a day after");
  assert.equal(recapsDueAt([0], { at: 3 * H, filled: null }), 27 * H, "a failed ask: a day after");
  assert.equal(recapsDueAt([0, 100 * H], { at: 3 * H, filled: 0 }), 27 * H, "the old one's wait");
  assert.equal(recapsDueAt([100 * H], { at: 3 * H, filled: 0 }), 102 * H, "a new episode never waits on an old ask");
});

test("an answer with a cut-off copy before the whole one is still read (the bot, 2026-11-23)", () => {
  const ep = (n) => ({ number: n, headline: `Someone left ${n}-3`, summary: `What happened in episode ${n}, and someone left ${n}-3.` });
  const whole = JSON.stringify({ episodes: [ep(1), ep(2), ep(3)] });
  const cut = whole.slice(0, whole.indexOf("},") + 1);
  const answer = `${cut}\n\n\n${whole}`;
  assert.equal(readRecaps(answer, [1, 2, 3]).size, 3);
  assert.equal(readHeadlines(answer, [1, 2, 3]).size, 3);
  const broken = `Here: {"episodes":[${JSON.stringify(ep(1))}, ${JSON.stringify(ep(2))}, {"number": 3, "summary": "cut off`;
  assert.deepEqual([...readRecaps(broken, [1, 2, 3]).keys()], [1, 2], "none whole: each episode that parses is kept");
});

// The research clock's last job (api/cron/bot-research): the write-ups get a call that asked nothing else. The catch-up answers
// the seasons it ran, so an empty list is "ran nothing"; read as truthy, it held back every write-up for two weeks (2026-12-06).
test("the clock's write-ups: their turn when the call ran no research, Getting it ready job or catch-up step", () => {
  assert.equal(askedBeforeRecaps({ job: null, fill: null, catchup: [] }), false);
  assert.equal(askedBeforeRecaps({ job: null, fill: null, catchup: null }), false);
  assert.equal(askedBeforeRecaps({ job: undefined, fill: null, catchup: [] }), false);
  assert.equal(askedBeforeRecaps({ job: null, fill: null, catchup: ["s51"] }), true);
  assert.equal(askedBeforeRecaps({ job: null, fill: "s51", catchup: null }), true);
  assert.equal(askedBeforeRecaps({ job: { seasonId: "s51", episode: 11 }, fill: null, catchup: null }), true);
});

test("which episodes are asked for: around where people are, then the newest; a finished season's first ones included", () => {
  const eps = Array.from({ length: 12 }, (_, i) => i + 1);
  const want = (o) => recapsWanted({ ended: 12, episodes: eps, have: new Set(), marks: [], sport: false, ...o });
  // The Traitors Australia 3 (2026-12-15): all 12 out, the couch on Episode 1, 3 to 12 written up: 1 and 2 were never asked for.
  assert.deepEqual(want({ marks: [1, 0], have: new Set([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) }), [1, 2]);
  assert.deepEqual(want({ marks: [1] }).slice(0, 3), [1, 2, 3], "what they just saw comes first");
  assert.deepEqual(want({ marks: [6] }).slice(0, 4), [6, 5, 7, 8]);
  // Nobody behind: the newest ten, as before.
  assert.deepEqual(want({ marks: [12] }), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  // A weekly show caught up, its new episode out.
  assert.deepEqual(recapsWanted({ ended: 12, episodes: [...eps, 13], have: new Set(eps.slice(0, 11)), marks: [11, 12], sport: false }), [12]);
  // A sport stays its newest.
  assert.deepEqual(want({ marks: [1], sport: true }), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test("a cliffhanger: asked for as one last sentence that names them all, and nothing where there wasn't one; the length and the headline's rules hold with it", () => {
  const p = recapPrompt(plan("competition", "Episode"));
  assert.match(p, /end its summary with one more sentence .*naming all of them: "It ended with A, B and C up for murder\."/);
  assert.match(p, /If it didn't end that way, say nothing about it\./);
  assert.ok(p.includes("Each summary is two or three plain sentences") && p.includes(`one line of ${HEADLINE_MAX} characters or fewer`));
  assert.doesNotMatch(recapPrompt(plan("sport", "Game")), /It ended with/);
  // The longest there's been is 534 characters, of 1,000: that one with six long names after it is kept whole.
  const last = "It ended with Bartholomew Featherstonehaugh, Maximiliana Vandersluis, Christopher Montgomery-Smythe, Alexandria Papadopoulos, Wilhelmina Oberhausen and Theodore Kowalczyk up for banishment.";
  const e = { number: 1, headline: "Patt blindsided, four left waiting", summary: `${"Somebody did something at length that evening. ".repeat(12).trim()} ${last}` };
  assert.ok(e.summary.length > 700);
  assert.ok(readRecaps(JSON.stringify({ episodes: [e] }), [1]).get(1).endsWith(last));
  assert.equal(readHeadlines(JSON.stringify({ episodes: [e] }), [1]).get(1), e.headline);
});
