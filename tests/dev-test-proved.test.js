// Lane 6 part 64: a long check that compared nothing fails (scripts/dev-test/proved.js), and season-forward.js says which backups still
// have an episode to play. Run with `npm test`.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("node:child_process");
const { nothing, playedIn, backupsLeft, leftWords } = require("../scripts/dev-test/proved");

const S = { SpoilerLogic: { latestWithResults: (s) => s.through } };
const on = { show: "survivor", season: 51 };
const league = (through, o = {}) => ({ state: { settings: { showId: "survivor", wikiSeason: 51, ...o }, episodes: [], through }, deleted_at: null });

function backups(sets) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "rfl-proved-"));
  for (const [name, rows] of Object.entries(sets)) {
    fs.mkdirSync(path.join(root, name));
    if (rows) fs.writeFileSync(path.join(root, name, "leagues.json"), JSON.stringify(rows));
  }
  return root;
}

test("nothing compared isn't a pass, and says why", () => {
  assert.equal(nothing(1, "reads"), null);
  assert.equal(nothing(0, "reads", "the backup is past the finale"), "compared no reads: that proves nothing (the backup is past the finale)");
  assert.match(nothing(undefined, "games"), /proves nothing/);
});

test("the backups with episodes left, the most first; other seasons, deleted leagues and folders with none left out", () => {
  const root = backups({
    late: [league(13), league(12)],
    mid: [JSON.parse(JSON.stringify({ ...league(9), state: JSON.stringify(league(9).state) }))],
    early: [league(6), { ...league(13), deleted_at: "2026-11-01" }],
    other: [league(3, { wikiSeason: 50 })],
    empty: null,
  });
  try {
    assert.equal(playedIn(path.join(root, "late"), on, S), 13);
    assert.equal(playedIn(path.join(root, "other"), on, S), null);
    const left = backupsLeft(path.join(root, "late"), on, 13, S);
    assert.deepEqual(left, [{ name: "early", through: 6 }, { name: "mid", through: 9 }]);
    assert.equal(leftWords(left, 13), "With episodes left before 13: early (Episodes 7 to 13), mid (Episodes 10 to 13)");
    assert.match(leftWords([], 13), /No backup/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("real-leagues-same.js on a backup with no league fails, as one whose leagues can't be read does", () => {
  const root = backups({ none: [] });
  try {
    const r = spawnSync(process.execPath, ["scripts/dev-test/real-leagues-same.js", `--backup=${path.join(root, "none")}`, "--ref=HEAD"], { cwd: path.join(__dirname, ".."), encoding: "utf8" });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /proves nothing/);
    assert.doesNotMatch(r.stdout, /every read the same/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
