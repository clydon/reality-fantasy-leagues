// Every kind of game played over a season, in a process of its own at the lowest priority (docs/PLAN-play.md, "Where it runs"): never
// inside a request, where a five-second game would stop the whole site for five seconds. src/lib/server/play-wall.ts starts it for the
// admins' wall; what's kept after an episode (slice 4) is this same process with somewhere else to put each run.
//
// The job comes in on stdin, so nothing of it is ever in a file or an argument: { dir, season, seasonId, label, people, users, seed,
// now?, kinds? }, `season` as play-wall.ts reads it for whoever asked (nothing past their mark is in it), `users` each seat's account. It
// reads no database and no settings. It writes to `dir`:
//   <kind>.json   the run, whole (what-if.cjs play), as the page's card takes it
//   index.json    { seasonId, label, through, startedAt, beat, doneAt, of, games: [{ id, ok, why, picture, ms }] }, after every kind
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

/** One kind, said on stdout in one line: { row, run } (src/lib/server/what-ifs.ts, which keeps it in its table). */
function one(job) {
  const W = require('./what-if.cjs');
  let out = null;
  W.playAll(job.season, { people: job.people, seed: job.seed, kinds: job.kinds, userOf: (id) => job.users[id] ?? id }, (row, g) => {
    out = { row, run: g ? { key: `${job.seasonId}-${row.id}`, label: job.label, seasonId: job.seasonId, ...g } : null };
  });
  // The most memory it took, for the server's log (docs/HOSTING.md): resourceUsage says kilobytes.
  process.stdout.write(JSON.stringify(out && { ...out, mb: Math.round(process.resourceUsage().maxRSS / 1024) }));
}

function run(job) {
  const W = require('./what-if.cjs');
  const G = require('../../../src/lib/game/start-gallery/index.js');
  fs.mkdirSync(job.dir, { recursive: true });
  // Whole or not at all: the page may be reading.
  const put = (name, data) => {
    const to = path.join(job.dir, name);
    const tmp = `${to}.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, to);
  };
  const ahead = job.now ? job.now - Date.now() : 0;
  const now = () => new Date(Date.now() + ahead).toISOString();
  const index = { seasonId: job.seasonId, label: job.label, through: job.season.mark, startedAt: now(), beat: now(), doneAt: null, of: job.kinds?.length || G.BASES.length, games: [] };
  put('index.json', index);
  W.playAll(job.season, { people: job.people, seed: job.seed, kinds: job.kinds, userOf: (id) => job.users[id] ?? id }, (row, g) => {
    if (g) put(`${row.id}.json`, { key: `${job.seasonId}-${row.id}`, label: job.label, seasonId: job.seasonId, ...g });
    index.games.push(row);
    index.beat = now();
    put('index.json', index);
  });
  index.doneAt = now();
  put('index.json', index);
  return index;
}

if (require.main === module) {
  try {
    os.setPriority(os.constants.priority.PRIORITY_LOW);
  } catch {
    // Not allowed here: it still has a process of its own.
  }
  let said = '';
  process.stdin
    .setEncoding('utf8')
    .on('data', (x) => (said += x))
    .on('end', () => (process.argv.includes('--stdout') ? one : run)(JSON.parse(said)));
}
module.exports = { run };
