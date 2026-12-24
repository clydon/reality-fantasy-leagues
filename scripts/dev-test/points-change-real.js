// Dev-only, read-only: what changing points does, and doesn't, on every real game scored by what people do (docs/design-round/
// scoring-spec.md, "Release 2"). In memory, over a production backup: nothing's written, anywhere. For each game, as each seat and somebody
// watching, at every mark (nothing seen, each episode with results, everything):
//   untouched   the game as release 2 reads it gives everybody the table it had
//   the show    every number the show gives moved by 1, as if the desk had changed them all: a game that's been scored keeps its own
//               (scoring-sets.ts holdPoints), and everybody's table is what it was
//   a change    for each set (the show's, no negative points, one counted after Clear all): what the preview says is what the game's own
//               table then says, and putting the settings back gives the game back byte for byte
//
//   node scripts/dev-test/points-change-real.js --backup=<dir>
//
// Prints a game by its place in the backup and its show, never a name or an id. Exit 1 on any difference.
"use strict";
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db") } });
const S = jiti("../../src/lib/game/state-logic.js");
const { applyPoints, holdPoints, effectOf, standingsOf } = jiti("../../src/lib/game/scoring-sets.ts");
const { receiptsOf } = jiti("../../src/lib/game/scoring-page.ts");
const dir = path.resolve((process.argv.find((a) => a.startsWith("--backup=")) || "").slice(9) || "");
const copy = (x) => JSON.parse(JSON.stringify(x));
const seen = (s, seat, mark) => S.spanView(S.GhostLogic.viewFor(s, seat, mark));
const table = (s, seat, mark) => JSON.stringify([...standingsOf(seen(s, seat, mark))]);
const bump = (d) => (d && typeof d === "object" ? Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v + 1])) : (typeof d === "number" ? d : 0) + 1);

let i = 0, bad = 0, pages = 0, games = 0;
for (const row of JSON.parse(fs.readFileSync(path.join(dir, "leagues.json"), "utf8"))) {
  i++;
  const raw = typeof row.state === "string" ? JSON.parse(row.state) : row.state;
  let scores;
  try { scores = S.piecesOf(raw).scores; } catch { continue; }
  if (scores !== "moments") continue;
  games++;
  const kept = JSON.stringify(raw);
  const wrong = [];
  const at = [null, ...raw.players.map((p) => p.id)].flatMap((seat) => [null, 0, ...new Set(raw.episodes.filter((e) => S.episodeHasResults(e)).map((e) => e.number))].map((mark) => [seat, mark]));
  const now = at.map(([seat, mark]) => table(raw, seat, mark));
  const same = (what, s) => at.forEach(([seat, mark], k) => { pages++; if (table(s, seat, mark) !== now[k]) wrong.push(`${what} seat ${seat === null ? "none" : raw.players.findIndex((p) => p.id === seat)} mark ${mark}`); });

  // Nothing changed by anybody: what the page reads, and a save of nothing.
  same("untouched", raw);
  const nothing = copy(raw);
  if (applyPoints(nothing, { set: null, points: {} }, null)) wrong.push("a save of nothing was refused");
  same("a save of nothing", nothing);

  // The show's every number moved.
  const desk = copy(raw);
  const was = S.defaultEventPoints(desk);
  const data = desk.settings.rulebook?.data ?? desk.settings.leagueRulesetData ?? copy(S.formatOf(desk).data);
  const moved = copy(data);
  for (const e of moved.events ?? []) e.defaultPoints = bump(e.defaultPoints);
  if (desk.settings.rulebook) desk.settings.rulebook = { ...desk.settings.rulebook, data: moved };
  else desk.settings.leagueRulesetData = moved;
  const show = S.defaultEventPoints(desk);
  const went = Object.keys(show).filter((id) => show[id] !== was[id]).length;
  const scored = desk.episodes.some((e) => S.episodeHasResults(e));
  const without = table(desk, null, null) !== now[0];
  holdPoints(desk, was);
  if (scored) same("the show's numbers moved", desk);

  // A change: the preview against the table after it, and back.
  const best = Object.entries(S.defaultEventPoints(raw)).sort((a, b) => b[1] - a[1])[0][0];
  let refusedAs = null;
  for (const draft of [{ set: "show", points: {} }, { set: "nominus", points: {} }, { set: "clear", points: { [best]: 2 } }]) {
    const next = copy(raw);
    const before = { eventPoints: copy(raw.settings.eventPoints ?? null), pointsSet: raw.settings.pointsSet ?? null };
    const refused = applyPoints(next, draft, null);
    if (refused) { refusedAs = refused; continue; }
    for (const [seat, mark] of at) {
      const [a, b] = [seen(raw, seat, mark), seen(next, seat, mark)];
      const receipts = seat ? { before: receiptsOf(a, seat, null), after: receiptsOf(b, seat, null) } : { before: [], after: [] };
      const e = effectOf(a, b, seat, receipts);
      const [x, y] = [standingsOf(a), standingsOf(b)];
      pages++;
      if (e.rows.some((r) => r.place !== y.get(r.playerId).place || r.total !== y.get(r.playerId).total || r.from !== x.get(r.playerId).place)) wrong.push(`${draft.set}: the preview isn't the table`);
    }
    for (const [k, v] of Object.entries(before)) if (v === null) delete next.settings[k]; else next.settings[k] = v;
    S.syncGame(next);
    if (JSON.stringify(next) !== kept) {
      // Its keys can come back in another order: the same thing said, which is what the database compares.
      const sort = (v) => (Array.isArray(v) ? v.map(sort) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v);
      if (JSON.stringify(sort(next)) !== JSON.stringify(sort(raw))) wrong.push(`${draft.set}: not what it was once it's undone`);
    }
  }
  if (JSON.stringify(raw) !== kept) wrong.push("reading it changed it");
  if (wrong.length) bad++;
  console.log(`${wrong.length ? "WRONG" : "same "} ${String(i).padStart(3)} ${raw.settings.showId} ${raw.settings.wikiSeason ?? ""} · ${raw.players.length} seats${scored ? "" : ", nothing scored yet"} · the show moved ${went} numbers${scored ? (without ? ", which would have moved the table" : "") : ""}${refusedAs ? ` · refused: ${refusedAs}` : ""}${wrong.length ? `\n      ${[...new Set(wrong)].slice(0, 6).join("; ")}` : ""}`);
}
console.log(`${games} games, ${pages} readings, ${bad} wrong`);
process.exit(bad ? 1 : 0);
