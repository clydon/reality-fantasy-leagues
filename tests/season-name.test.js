// What a season is called (src/lib/game/season-name.js): its number, or what its own network calls it where that's something else.
/* eslint-disable @typescript-eslint/no-require-imports */
const test = require("node:test");
const assert = require("node:assert/strict");
const N = require("../src/lib/game/season-name.js");

test("a season's name: its number, its network's number, or a name of its own", () => {
  const all = (s) => [`The Traitors${N.seasonTail(s)}`, N.seasonWord(s), N.seasonShort(s)];
  assert.deepEqual(all({ seasonNumber: 5, seasonCalled: null }), ["The Traitors 5", "Season 5", "S5"]);
  assert.deepEqual(all({ seasonNumber: 6, seasonCalled: "5" }), ["The Traitors 5", "Season 5", "S5"]);
  assert.deepEqual(all({ seasonNumber: 5, seasonCalled: "New Blood" }), ["The Traitors: New Blood", "New Blood", "New Blood"]);
  assert.deepEqual(all({ seasonNumber: 2027, seasonCalled: null }), ["The Traitors 2027", "2027", "2027"], "one numbered by the year");
  assert.deepEqual(all({ seasonNumber: null, seasonCalled: null }), ["The Traitors", "", null], "a sport's league season goes by its show alone");
  assert.deepEqual([{ seasonNumber: 6, seasonCalled: "5" }, { seasonNumber: 5, seasonCalled: "New Blood" }, { seasonNumber: 5, seasonCalled: null }, null].map(N.seasonSaid), [5, null, 5, null]);
  // How a question to an AI says it, after "season"; one with no name of its own is asked about as it always was.
  assert.deepEqual([[6, "5"], [5, "New Blood"], [51, null], [2026, null]].map(([season_number, called]) => `season ${N.askedSeason({ season_number, called })}`), ["season 5", 'season "New Blood"', "season 51", "season 2026"]);
  assert.deepEqual([N.seasonTail(null), N.seasonWord(undefined)], ["", ""]);
});

test("its Reddit thread is found by the number people call it, not the listing's (reddit-place.ts asks with seasonSaid)", () => {
  const jiti = require("jiti")(__filename, { alias: { "@": require("path").join(__dirname, "..", "src") } });
  const { episodeFit } = jiti("../src/lib/server/reddit.ts");
  const fit = (title, s) => episodeFit(title, { n: 1, airAt: 0, show: "The Traitors (US)", country: "US", season: N.seasonSaid(s) }) > 0;
  const january = { seasonNumber: 6, seasonCalled: "5" };
  assert.ok(fit("The Traitors (US) S05E01 Discussion Thread", january));
  assert.ok(!fit("The Traitors (US) S04E01 Discussion Thread", january), "another season's");
  const fall = { seasonNumber: 5, seasonCalled: "New Blood" };
  assert.ok(fit("The Traitors US: New Blood | Episode 1 Discussion", fall) && fit("New Blood S01E01 Discussion", fall));
  assert.ok(!fit("The Traitors (NZ) S01E01 Discussion Thread", fall), "another country's");
});

test("no screen writes a season by its listing's number: seasonTail, seasonWord or seasonShort say it", () => {
  const [fs, path] = [require("fs"), require("path")];
  const root = path.join(__dirname, "..", "src", "new");
  const files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/^dev[\\/]/.test(f));
  // In a template, between two tags, or in a list that's joined.
  const byHand = /\$\{[^}]*seasonNumber[^}]*\}|>\s*\{[^}]*seasonNumber[^}]*\}|seasonNumber\]\s*\.filter/;
  const found = files.flatMap((f) =>
    fs.readFileSync(path.join(root, f), "utf8").split("\n").flatMap((l, i) => (byHand.test(l) && !/season(Tail|Word|Short)\(/.test(l) ? [`${f}:${i + 1}`] : []))
  );
  assert.ok(files.length > 100);
  assert.deepEqual(found, []);
});
