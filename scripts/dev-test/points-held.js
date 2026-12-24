// Dev-only, read-only: what each game in a production backup holds of its points, against what its show gives now: how many numbers it
// holds, how many part from the show's, and whether anybody ever changed them (Recent changes). What the Scoring page's "2 changed" and
// Reset stand on (docs/design-round/scoring-spec.md, "To settle in 2, before any code"). Prints a game by its place in the backup and its
// show, never a name or an id (backups hold real people's data).
//
//   node scripts/dev-test/points-held.js --backup=<dir> [--detail]
"use strict";
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const dir = path.resolve(arg("backup") || "");
const S = require("../../src/lib/game/state-logic.js");
const read = (f) => { const p = path.join(dir, `${f}.json`); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : []; };
const changes = read("league_changes");
let i = 0;
for (const row of read("leagues")) {
  i++;
  const s = typeof row.state === "string" ? JSON.parse(row.state) : row.state;
  let scores;
  try { scores = S.piecesOf(s).scores; } catch { continue; }
  if (scores !== "moments") continue;
  const held = s.settings.eventPoints || null;
  const known = new Map(S.formatOf(s).events.map((e) => [e.id, S.RuleChangeLogic.suggestedPoints(s, e)]));
  const ids = held ? Object.keys(held) : [];
  const apart = ids.filter((id) => known.has(id) && held[id] !== known.get(id));
  const said = changes.filter((c) => c.league_id === row.id && /points/.test(`${c.kind} ${c.text}`)).map((c) => c.kind);
  console.log(`${String(i).padStart(3)} ${s.settings.showId} ${s.settings.wikiSeason ?? ""} · ${s.settings.leagueTypeId}${s.settings.game ? " spec" : ""} · ${row.deleted_at ? "deleted · " : ""}${known.size} moments, holds ${held ? ids.length : "none"}, ${apart.length} part from the show's, ${ids.filter((id) => !known.has(id)).length} it doesn't have · changed by somebody: ${said.length ? said.join(", ") : "no"}`);
  if (process.argv.includes("--detail") && apart.length) console.log(`      ${apart.map((id) => `${id} ${held[id]} (show ${known.get(id)})`).join("; ")}`);
}
