// Dev-only: a check that compared nothing proves nothing, so it fails (lane 6 part 64: season-forward.js said "every invariant holds ...
// 0 reads, every one the same" and exited 0 on a backup past Survivor 51's finale, with no episode left to play). The long checks
// (golden.js, blind.js, season-forward.js, real-leagues-same.js, compare-totals.js, scoring-shapes.js --diff, cards-proof.js,
// cards-clock.js) each end by asking `nothing` what they came to. Pure but for reading backups. tests/dev-test-proved.test.js.
"use strict";
const fs = require("fs");
const path = require("path");

/** Why a check that ended with `n` of something compared isn't a pass, or null when it compared any. `of`: what it counts ("reads");
 *  `why`: what left it with none. */
const nothing = (n, of, why = "") => (n > 0 ? null : `compared no ${of}: that proves nothing${why ? ` (${why})` : ""}`);

/** The last episode with results in a backup's games on a season (leagues.json, deleted ones aside), by the engine `S`; null with none. */
function playedIn(dir, { show, season }, S) {
  const file = path.join(dir, "leagues.json");
  if (!fs.existsSync(file)) return null;
  const on = JSON.parse(fs.readFileSync(file, "utf8"))
    .filter((r) => !r.deleted_at)
    .map((r) => (typeof r.state === "string" ? JSON.parse(r.state) : r.state))
    .filter((s) => s && s.settings && s.settings.showId === show && Number(s.settings.wikiSeason) === season && Array.isArray(s.episodes));
  return on.length ? Math.max(0, ...on.map((s) => S.SpoilerLogic.latestWithResults(s))) : null;
}

/** The backups beside `dir` with episodes of the season left before `finale`: [{ name, through }], the one with the fewest left last. */
function backupsLeft(dir, on, finale, S) {
  const root = path.dirname(path.resolve(dir));
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => ({ name: d.name, through: playedIn(path.join(root, d.name), on, S) }))
    .filter((b) => b.through !== null && b.through < finale)
    .sort((a, b) => a.through - b.through || a.name.localeCompare(b.name));
}

/** Said when a backup has no episode left to play: which ones do. */
const leftWords = (left, finale) =>
  left.length ? `With episodes left before ${finale}: ${left.map((b) => `${b.name} (${b.through + 1 === finale ? `Episode ${finale}` : `Episodes ${b.through + 1} to ${finale}`})`).join(", ")}` : `No backup beside it has one before Episode ${finale}`;

module.exports = { nothing, playedIn, backupsLeft, leftWords };
