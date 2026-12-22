// The bot's run history as totals (scripts/ai-usage-history.js; docs/AI-USAGE.md): which databases it may read, that a saved file
// holds only the fields it names, and the counted runs the cost report takes from it. No database.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
const test = require("node:test");
const assert = require("node:assert/strict");
const H = require("../scripts/ai-usage-history");

const LOCAL = "postgres://me:local@localhost:5432/dev";
const row = (o) => ({ slug: "zt", name: "ZT Show", season: 1, episode: 1, kind: "quick", runs: 1, failed: 0, unfinished: 0, noAnswer: 0, missing: 0, nothingAsked: 0, seconds: 10, resultChars: 100, messageChars: 20, answers: 1, answerChars: 100, ...o });

test("target: production's compute alone, direct or pooled; a refusal never repeats the string", () => {
  for (const host of [`${H.PRODUCTION}.c-6.us-east-2.aws.neon.tech`, `${H.PRODUCTION}-pooler.c-6.us-east-2.aws.neon.tech`]) {
    const t = H.target(`postgresql://u:hunter2@${host}/neondb?sslmode=require&channel_binding=require`);
    assert.equal(t.source, "production");
    assert.equal(new URL(t.url).hostname, host);
  }
  const refused = [
    "postgres://u:hunter2@ep-other-branch-123.us-east-2.aws.neon.tech/neondb",
    "postgres://u:hunter2@localhost:5432/dev",
    `postgres://u:hunter2@${H.PRODUCTION}.example.com/neondb`,
    `postgres://u:hunter2@${H.PRODUCTION}x.us-east-2.aws.neon.tech/neondb`,
    // pg would read the other host.
    `postgres://u:hunter2@${H.PRODUCTION}.us-east-2.aws.neon.tech/neondb?host=ep-other.neon.tech`,
    "hunter2 isn't a url",
  ];
  for (const url of refused)
    assert.throws(
      () => H.target(url),
      (e) => !/hunter2/.test(e.message)
    );
});

test("target: a local restore only behind the test flag, and marked as a test's", () => {
  assert.throws(() => H.target(LOCAL), /isn't production's compute/);
  const t = H.target(undefined, "restore_zt", LOCAL);
  assert.equal(new URL(t.url).pathname, "/restore_zt");
  assert.equal(t.source, "test:restore_zt");
  assert.throws(() => H.target(undefined, "dev", LOCAL), /restore_/);
  assert.throws(() => H.target(undefined, "", LOCAL), /restore_/);
  assert.throws(() => H.target(undefined, "restore_zt", `postgres://u:p@${H.PRODUCTION}.us-east-2.aws.neon.tech/x`), /local server only/);
});

test("totalsOf: by show-season, episode and kind; a field it doesn't name never gets through", () => {
  const t = H.totalsOf(
    [row({ message: "zt secret", asked_by: "zt secret" }), row({ kind: "full", missing: 1, resultChars: 0 }), row({ episode: 2, seconds: 5 }), row({ season: 2 })],
    [{ slug: "zt", season: 1, episode: 1, chars: 9000 }],
    { rows: 4, bytes: 2048, first: "2026-11-01", last: "2026-11-02" },
    { source: "production", at: "2026-12-21T00:00:00Z" }
  );
  assert.doesNotMatch(JSON.stringify(t), /secret/);
  assert.deepEqual(
    t.seasons.map((s) => [s.season, s.episodes.map((e) => [e.episode, e.researchChars, e.kinds.map((k) => k.kind)])]),
    [
      [1, [[1, 9000, ["quick", "full"]], [2, null, ["quick"]]]],
      [2, [[1, null, ["quick"]]]],
    ]
  );
  const said = H.linesOf(t).join("\n");
  assert.match(said, /ZT Show 1: 3 runs over 2 episodes, 25 s/);
  assert.match(said, /1 full \(1 'missing' kind\), 10 s, 0 characters/);
  assert.match(said, /The 'missing' kind .*: 1 of 4/);
});

test("countedFor: the runs an AI answered, an episode, and their mean stored answer; nothing for a season with none", () => {
  const t = H.totalsOf([
    // Six tries: one never ended, one stored nothing, so four were answered; its answers average 150.
    row({ kind: "quick", runs: 6, failed: 2, unfinished: 1, noAnswer: 1, answers: 4, answerChars: 600 }),
    row({ kind: "full", episode: 2, runs: 3, missing: 1, nothingAsked: 1, answers: 2, answerChars: 400 }),
    row({ kind: "bingo", episode: 2, runs: 1, nothingAsked: 1, resultChars: 30, answers: 0, answerChars: 0 }),
    row({ season: 2, kind: "bingo", nothingAsked: 1 }),
  ]);
  const c = H.countedFor(t, "zt", "1");
  assert.deepEqual(c.perEpisode, { quick: 2, full: 1 }, "over two episodes; a bank left as it was asked nothing");
  assert.deepEqual(c.answers, { quick: 150 }, "a full run stores its counts, not its answer");
  assert.equal(c.runs, 10);
  assert.equal(c.missing, 1);
  assert.equal(H.countedFor(t, "zt", 2), null);
  assert.equal(H.countedFor(t, "other", 1), null);
});
