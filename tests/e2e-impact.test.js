// E3's faster runs (BACKLOG 459): the change-impact map (scripts/dev-test/e2e-impact.js) classes a change by what it reaches, and a
// checkpoint's restore (scripts/dev-test/run-checkpoint.js) moves a moment's times to now. Pure parts only (no database, no git
// history): a file's class from its path and the declarations its changed lines sit in (state-logic.js's blocks by class, a route's
// GET or POST, the driver's checks or its playing), the screens read from docs/UI-REVIEW-MAP.md's table, and the time shift (ISO
// times and dates in JSON moved, the engine's 1970 sentinel and plain words left). Run with `npm test`.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, as node --test runs it */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const I = require("../scripts/dev-test/e2e-impact.js");
const CP = require("../scripts/dev-test/run-checkpoint.js");
const ROOT = path.join(__dirname, "..");

/** The line just inside a declaration, found from the file as it is (so the test follows the code). */
function lineIn(file, startsWith) {
  const lines = fs.readFileSync(path.join(ROOT, file), "utf8").split(/\r?\n/);
  const i = lines.findIndex((l) => l.startsWith(startsWith));
  assert.ok(i >= 0, `${file} has no line starting ${startsWith}`);
  return i + 2;
}
const one = (file, lines) => I.analyze([{ file, lines: lines ? new Set(lines) : null, deleted: false, text: "" }])[0];

test("words and tests reach no screen", () => {
  assert.equal(one("docs/BACKLOG.md").kind, "docs");
  assert.equal(one("tests/pool-parts.test.js").kind, "tests");
});

test("the engine: a block's class names the bases it plays; an unknown block reaches every base", () => {
  const f = "src/lib/game/state-logic.js";
  const pool = one(f, [lineIn(f, "class PickEmLogic")]);
  assert.equal(pool.kind, "engine");
  assert.deepEqual(pool.decls, ["PickEmLogic"]);
  assert.ok(pool.bases.includes("lives") && !pool.bases.includes("fantasy"));
  const draft = one(f, [lineIn(f, "class BlindDraftLogic")]);
  assert.ok(draft.bases.includes("fantasy"));
  assert.equal(one(f, [lineIn(f, "class GhostLogic")]).bases, "every");
});

test("a route: GET is a read, POST a move's write", () => {
  const f = "src/app/api/couches/[couchId]/games/[leagueId]/route.ts";
  assert.equal(one(f, [lineIn(f, "export const GET")]).kind, "route-read");
  assert.equal(one(f, [lineIn(f, "export const POST")]).kind, "route-write");
});

test("screens come from the review map, each with how the driver reads it", () => {
  const names = I.screens().map((s) => s.screen);
  for (const s of ["The reveal", "Games tab", "Drill sheets", "Watch along (Start watching's live view)"]) assert.ok(names.includes(s), s);
  const strip = one("src/new/show/strip.tsx");
  assert.equal(strip.kind, "screen");
  assert.ok(strip.screens.includes("The strip and Your moves"));
  assert.equal(I.readsOf("The reveal").how, "reveal");
  assert.equal(I.readsOf("Drill sheets").how, "none");
  // A bare name in the map's cell is in the folder of the path that holds it (league-sheets.tsx is the show's, not the engine's).
  const page = I.screens().find((s) => /^Game page \(a show's/.test(s.screen));
  for (const f of page.files.filter((x) => !x.endsWith("/"))) assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is in the map but not on disk`);
});

test("jobs, waivers and the driver", () => {
  assert.equal(one("db/reminders.js").kind, "pushes");
  // Waivers' claims and runs replay; their view and words are reads behind the Waivers screen (a look).
  assert.equal(one("src/lib/server/waivers.js").kind, "waivers");
  assert.equal(one("db/waivers.js").kind, "waivers");
  const view = one("src/lib/game/waiver-view.ts");
  assert.equal(view.kind, "read");
  assert.ok(view.screens.some((s) => /^Waivers/.test(s)));
  const d = "scripts/dev-test/e2e-play.js";
  assert.equal(one(d, [lineIn(d, "async function engineFor")]).kind, "driver-read");
  assert.equal(one(d, [lineIn(d, "async function movesBefore")]).kind, "driver-play");
  assert.equal(one("some/new/place.txt").kind, "other");
  // A job or research that writes as the season plays replays; the serving tool and the packer change nothing in a run.
  assert.equal(one("db/trivia-research.js").kind, "results");
  assert.equal(one("scripts/dev-test/e2e-serve.js").kind, "tooling");
  assert.equal(one("scripts/dev-test/ui-review.js").kind, "review");
});

test("a checkpoint's times move to now: ISO times and dates, never a sentinel or words", () => {
  const h = 3600 * 1000;
  assert.equal(CP.shiftTime("2026-12-10T12:00:00.000Z", 2 * h), "2026-12-10T14:00:00.000Z");
  assert.equal(CP.shiftTime("2026-12-10T12:00:00+00:00", h), "2026-12-10T13:00:00.000Z");
  // Postgres' timestamp without a zone stays without one.
  assert.equal(CP.shiftTime("2026-12-10T12:00:00", h), "2026-12-10T13:00:00.000");
  assert.equal(CP.shiftTime("1970-01-01T00:00:00.000Z", h), "1970-01-01T00:00:00.000Z");
  const st = { airsAt: "2026-12-10T20:00:00.000Z", log: [{ at: "1970-01-01T00:00:00.000Z" }], name: "Ep 1 · 2026", premiere: "2026-12-01", n: 5 };
  const moved = CP.shiftJson(st, 26 * h);
  assert.equal(moved.airsAt, "2026-12-11T22:00:00.000Z");
  assert.equal(moved.log[0].at, "1970-01-01T00:00:00.000Z");
  assert.equal(moved.name, "Ep 1 · 2026");
  assert.equal(moved.premiere, "2026-12-02");
  assert.equal(moved.n, 5);
});

test("a run's roots: its show by slug and every game on it", () => {
  const roots = CP.rootsOf({ showSlug: "zt-e2e-play-x" });
  assert.deepEqual(roots.map((r) => r.table), ["shows", "leagues"]);
  assert.ok(roots.every((r) => r.params[0] === "zt-e2e-play-x"));
});

test("a component the map doesn't name reaches the screens that import it", () => {
  // The watch along's parts are imported by src/new/show/watch-along.tsx, the map's Watch along row: so a change to one is a watch look.
  const t = I.screensThrough("src/new/show/live-view.tsx");
  assert.ok(t.screens.some((s) => /^Watch along/.test(s)), JSON.stringify(t));
  assert.ok(t.via.includes("src/new/show/watch-along.tsx"));
  const row = one("src/new/show/live-cards.tsx");
  assert.equal(row.kind, "screen");
  assert.match(row.why, /Watch along.*through src\/new\/show\/watch-along\.tsx/);
});
