// Dev-only, the release's proof on the couch's own games: does every league in a production backup read the same by a git ref's engine
// and by this tree's, episode by episode? compare-totals.js asks it of the totals as they stand; this asks it of every seat's table at
// every mark (nothing seen, each episode with results, everything), as nobody and as each seat, with golden.js's own read: the game it
// plays, its span, every score, this week's episode, the finale's points and the questions. Read-only: it writes nothing, anywhere.
//
//   node scripts/dev-test/real-leagues-same.js --backup=<dir> [--ref=origin/master] [--detail]
//
// --backup  a backup made by scripts/backup-leagues.js (its leagues.json). --ref: the engine to compare against (default origin/master,
//           what's live). --detail: each difference's place in the read (a name never shown).
// Prints each show season's leagues and reads, never a league's or a person's name or id (backups hold real people's data).
// Exit 1 on any difference. No database, no server.
"use strict";
const fs = require("fs");
const path = require("path");
const args = process.argv.slice(2);
const arg = (k, d = null) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
process.argv = process.argv.slice(0, 2); // compare-totals.js and golden.js read argv as they load
const { engineAt } = require("./compare-totals");
const { read } = require("./golden");
const { nothing } = require("./proved");

const file = path.join(path.resolve(arg("backup") || ""), "leagues.json");
if (!arg("backup") || !fs.existsSync(file)) throw new Error("--backup=<dir> with a leagues.json (scripts/backup-leagues.js)");
const before = engineAt(arg("ref", "origin/master"));
const SA = require("../../src/lib/game/state-logic.js");
const copy = (x) => JSON.parse(JSON.stringify(x));

const paths = (x, y, at = "", out = new Set()) => {
  if (out.size >= 8 || JSON.stringify(x) === JSON.stringify(y)) return out;
  if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) paths(x[k], y[k], `${at}.${/^\d+$/.test(k) ? "[]" : k}`, out);
  else out.add(at.slice(1));
  return out;
};

let bad = 0;
const by = new Map();
try {
  for (const row of JSON.parse(fs.readFileSync(file, "utf8"))) {
    const raw = typeof row.state === "string" ? JSON.parse(row.state) : row.state;
    const st = SA.migrateLeagueState(copy(raw));
    const old = before.S.migrateLeagueState(copy(raw));
    const key = `${st.settings?.showId ?? "no show"} ${st.settings?.wikiSeason ?? ""}`.trim();
    const t = by.get(key) ?? { leagues: 0, reads: 0, differ: 0, at: new Set() };
    by.set(key, t);
    t.leagues++;
    const marks = [null, 0, ...new Set((st.episodes || []).filter((e) => SA.EpisodeLogic.resultsStage(e)).map((e) => e.number))];
    for (const seat of [null, ...(st.players || []).map((p) => p.id)])
      for (const mark of marks) {
        const one = (S, s) => { try { return read(S, S.GhostLogic.viewFor(copy(s), seat, mark)); } catch (e) { return JSON.stringify({ threw: e.message }); } };
        const a = one(before.S, old);
        const b = one(SA, st);
        t.reads++;
        if (a !== b) { t.differ++; bad++; for (const p of paths(JSON.parse(a), JSON.parse(b))) t.at.add(p); }
        else if (a.startsWith('{"threw"')) t.threw = (t.threw || 0) + 1;
      }
  }
} finally {
  before.done();
}
for (const [k, t] of [...by].sort()) console.log(`${t.differ ? "DIFFER" : "same  "}  ${k}: ${t.leagues} leagues, ${t.reads} reads${t.differ ? `, ${t.differ} differ${args.includes("--detail") ? ` · ${[...t.at].join(", ")}` : ""}` : ""}${t.threw ? ` (${t.threw} throw in both)` : ""}`);
// A league neither engine could read says nothing of whether they agree.
const none = nothing([...by.values()].reduce((n, t) => n + t.reads - (t.threw || 0), 0), "reads", by.size ? "every one threw in both engines" : "no league in the backup");
console.log(none ? `\nFAILED: ${none}` : bad ? `\n${bad} reads differ` : "\nevery read the same");
process.exit(bad || none ? 1 : 0);
