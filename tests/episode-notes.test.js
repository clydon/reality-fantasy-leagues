/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other tests */
// A note left for a friend at an episode (docs/PLAN-hub.md, slice 5; src/lib/game/episode-notes.ts): who may read its words, and when. And that
// nothing but its own module ever reads the table: the whole reason it has one. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { interopDefault: true, alias: { "@": path.join(__dirname, "..", "src") } });
const { notesFor, mayLeave, cleanNote } = jiti("../src/lib/game/episode-notes.ts");

const WORDS = "zqx wait till you see this one";
const row = (o = {}) => ({ id: "n1", season_id: "s", from_user: "riley", to_user: "alex", episode: 9, text: WORDS, created_at: "2026-11-10T18:00:00Z", opened_at: null, from_open: true, to_open: true, ...o });
const as = (who, mark, rows = [row()]) => notesFor(rows, who, () => mark);
const said = (x) => JSON.stringify(x).includes("zqx");

test("whoever it's for: before the episode, that there's one, from whom and where; not a word of it", () => {
  for (const mark of [0, 4, 8]) {
    const got = as("alex", mark);
    assert.deepEqual(got, { waiting: [{ userId: "riley", seasonId: "s", episode: 9, n: 1 }], found: [], left: [] });
    assert.equal(said(got), false);
  }
});

test("at the episode and past it, the words", () => {
  for (const mark of [9, 12, Infinity]) assert.deepEqual(as("alex", mark), { waiting: [], found: [{ id: "n1", userId: "riley", seasonId: "s", episode: 9, text: WORDS, at: "2026-11-10T18:00:00.000Z", opened: null }], left: [] });
  assert.equal(as("alex", 9, [row({ opened_at: "2026-11-11T02:00:00Z" })]).found[0].opened, "2026-11-11T02:00:00.000Z");
});

test("a mark moved back closes it again, opened or not", () => {
  assert.equal(said(as("alex", 8, [row({ opened_at: "2026-11-11T02:00:00Z" })])), false);
});

test("whoever wrote it reads it wherever they are, and hears it was opened only from someone who shares where they are", () => {
  const opened = row({ opened_at: "2026-11-11T02:00:00Z" });
  assert.deepEqual(as("riley", 0).left.map((x) => [x.userId, x.text, x.opened]), [["alex", WORDS, false]]);
  assert.equal(as("riley", 0, [opened]).left[0].opened, true);
  assert.equal(as("riley", 0, [{ ...opened, to_open: false }]).left[0].opened, false);
  assert.deepEqual([as("riley", 12).waiting, as("riley", 12).found], [[], []], "theirs is never a note to them");
});

test("nobody else is told there is one", () => {
  for (const mark of [0, 9, Infinity]) assert.deepEqual(as("casey", mark), { waiting: [], found: [], left: [] });
});

test("someone who hides where they are now is at no episode: nothing of theirs waits; what's reached is still what they wrote", () => {
  assert.deepEqual(as("alex", 8, [row({ from_open: false })]).waiting, []);
  assert.equal(as("alex", 9, [row({ from_open: false })]).found.length, 1);
});

test("two at one episode are one thing waiting, two of them", () => {
  assert.deepEqual(as("alex", 2, [row(), row({ id: "n2", opened_at: "2026-11-11T02:00:00Z" }), row({ id: "n3", episode: 5 })]).waiting.map((x) => [x.episode, x.n]), [[5, 1], [9, 2]]);
});

test("where one may be left: past where they are, no further than I've seen, and only between two who both show where they are", () => {
  const ok = { episode: 9, mine: 9, theirs: 4, iShare: true, theyShare: true, out: 9 };
  assert.equal(mayLeave(ok), null);
  for (const [o, why] of [[{ episode: 10 }, /seen/], [{ episode: 4 }, /already/], [{ episode: 0 }, /Which/], [{ episode: 2.5 }, /Which/], [{ theyShare: false }, /aren’t/], [{ iShare: false }, /share/], [{ theirs: Infinity }, /already/], [{ mine: Infinity, episode: 10 }, /seen/]])
    assert.match(mayLeave({ ...ok, ...o }), why, JSON.stringify(o));
  assert.equal(mayLeave({ ...ok, mine: Infinity }), null, "someone who sees everything as it comes has seen what's out");
});

test("the words: trimmed, never empty, no longer than a note", () => {
  assert.equal(cleanNote("  hi \n there "), "hi \n there");
  for (const bad of ["", "   ", null, 5, {}, "x".repeat(501)]) assert.equal(cleanNote(bad), null);
  assert.equal(cleanNote("x".repeat(500)).length, 500);
});

test("nothing but its own module reads the table", () => {
  const found = [];
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      if (f.name === "node_modules" || f.name.startsWith(".")) continue;
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(ts|tsx|js|mjs|cjs|sql)$/.test(f.name) && fs.readFileSync(p, "utf8").includes("episode_notes")) found.push(path.relative(path.join(__dirname, ".."), p).replace(/\\/g, "/"));
    }
  };
  for (const d of ["src", "db", "scripts"]) walk(path.join(__dirname, "..", d));
  assert.deepEqual(found.sort(), ["db/migrations/0501_episode_notes.sql", "scripts/backup-common.js", "scripts/backup-leagues.js", "scripts/dev-test/backup-fixture.js", "scripts/dev-test/check-account-gone.js", "scripts/dev-test/check-episode-notes.js", "scripts/dev-test/check-hub-channels.js", "src/lib/server/episode-notes.ts"]);
});
