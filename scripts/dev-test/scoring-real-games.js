// Dev-only, read-only: the Scoring page's read (src/lib/game/scoring-page.ts) on every real game in a production backup that's scored by
// what people do, as each seat and as somebody watching, at every mark: each episode's lines come to each person's number, the people to the
// engine's episode, the episodes to the seat's points in the table, and nothing on the page is past the mark. No database, no server, and it
// prints a game by its place in the backup and its show, never a name or an id (backups hold real people's data).
//
//   node scripts/dev-test/scoring-real-games.js --backup=<dir>          exit 1 on anything that doesn't add up
"use strict";
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const S = jiti("../../src/lib/game/state-logic.js");
const { scoringPage } = jiti("../../src/lib/game/scoring-page.ts");
const { pointGroups } = jiti("../../src/lib/game/formats/rulebook-describe.js");
const { rulebookFor } = jiti("../../src/lib/game/formats/blocks/index.js");
const dir = path.resolve((process.argv.find((a) => a.startsWith("--backup=")) || "").slice(9));
const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, `${f}.json`), "utf8"));
const books = new Map(read("rulebooks").map((r) => [r.id, r]));
const r2 = (n) => S.roundPoints(n);
const sum = (xs) => r2(xs.reduce((t, x) => t + x, 0));
let i = 0, bad = 0, pages = 0;
for (const row of read("leagues")) {
  i++;
  const s = typeof row.state === "string" ? JSON.parse(row.state) : row.state;
  let scores;
  try { scores = S.piecesOf(s).scores; } catch { continue; }
  if (scores !== "moments") continue;
  const wrong = new Set();
  let alone = 0, told = 0;
  const marks = [null, 0, ...s.episodes.filter((e) => S.episodeHasResults(e)).map((e) => e.number)];
  for (const seat of [null, ...s.players.map((p) => p.id)])
    for (const mark of marks) {
      const view = S.spanView(S.GhostLogic.viewFor(s, seat, mark));
      const f = S.formatOf(view);
      const own = books.get(s.settings.rulebook?.id);
      const book = own ? { blocks: own.blocks, aliases: own.aliases } : rulebookFor(f.id, f.data);
      const groups = pointGroups(book.blocks, { compiled: f.data, aliases: book.aliases, points: s.settings.eventPoints, ownership: s.settings.ownershipMode, seen: mark ?? Infinity, names: true });
      const d = scoringPage(view, seat, groups, book);
      pages++;
      if (mark !== null && d.moments.some((m) => m.did.some(([n]) => n > mark))) wrong.add("something past the mark");
      if (seat === null && d.receipts.length) wrong.add("somebody's episodes for a watcher");
      for (const r of d.receipts) {
        const want = S.ActiveRosterLogic.episodeScore(view, view.episodes.find((e) => e.number === r.ep), seat);
        if (sum([...r.people.filter((p) => !p.out).map((p) => p.total), ...r.groups.map((g) => g.total)]) !== r2(want.total)) wrong.add("an episode's people");
        for (const p of r.people) {
          if (p.lines.length) { told++; if (sum(p.lines.map((l) => l.points)) !== p.total) wrong.add("a person's lines"); }
          else if (p.total) alone++;
        }
      }
      if (seat && mark === null && d.receipts.length) {
        const t = S.computeScores(view).find((x) => x.playerId === seat);
        const mine = sum(d.receipts.map((r) => sum([...r.people.filter((p) => !p.out).map((p) => p.total), ...r.groups.map((g) => g.total)])));
        if (t && t.locked !== undefined && mine !== r2(t.locked)) wrong.add(`a season: the episodes and the table's points`);
      }
    }
  if (wrong.size) bad++;
  console.log(`${wrong.size ? "WRONG" : "ok   "} ${String(i).padStart(3)} ${s.settings.showId} ${s.settings.wikiSeason ?? ""}${row.deleted_at ? " (deleted)" : ""}: ${s.players.length} seats, ${marks.length - 2} episodes, ${told} people added up${alone ? `, ${alone} told alone` : ""}${wrong.size ? `  ${[...wrong].join("; ")}` : ""}`);
}
console.log(pages ? `${pages} pages read, ${bad} games wrong` : "FAILED: no game to read");
process.exit(bad || !pages ? 1 : 0);
