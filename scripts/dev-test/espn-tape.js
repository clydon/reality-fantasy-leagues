// Dev-only: a game as ESPN told it while it was on (record-espn-live.js's folder): every answer at the moment it was really given, minutes late and several plays at a time as they come.
// (espn-replay.js cuts a finished game at a moment, and knows a play the second it's run.)
//
//   const { tapeOf } = require("./espn-tape");
//   const tape = tapeOf(<folder>);     tape.times (ms, each answer), tape.from, tape.to, tape.at(ms) (the last there'd been by then), tape.last()
// Used by room-game.js (rooms, and alone), check-sport-questions.js (a couch's page) and asks-recorded.js (the questions, with no page). Nothing's asked of anybody.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function tapeOf(dir) {
  const times = fs.readdirSync(dir).flatMap((f) => /^(\d{13})\.json\.gz$/.exec(f)?.[1] ?? []).map(Number).sort((a, b) => a - b);
  if (!times.length) throw new Error(`no answers of ESPN's in ${dir}: record-espn-live.js writes them`);
  // (The one it's at is kept, not every one there's been: a night is a thousand of them.)
  let held = [null, null];
  const read = (t) => {
    if (held[0] !== t) held = [t, JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, `${t}.json.gz`))))];
    return held[1];
  };
  return { times, from: times[0], to: times.at(-1), last: () => read(times.at(-1)), at: (t) => read(times.findLast((x) => x <= t) ?? times[0]) };
}

module.exports = { tapeOf };
