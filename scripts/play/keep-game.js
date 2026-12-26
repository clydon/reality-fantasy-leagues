// Dev-only: keeps one finished NFL game with the page at gameyourshow.com/play (src/play/kept.ts), read as the page reads one: its plays, who's
// who, the line, and what its players had made a game before it. For when ESPN's away. Reads ESPN, or a folder of answers kept already.
//   node scripts/play/keep-game.js --event=401873137 [--from=<dir with <event>.json>] [--colour=DEN:fc4c02] [--drive=79-84]
//   --colour: a team by its other colour (ESPN's alternate), where the first is too dark to fill a screen: the front page is this game's.
//   --drive: the play the front page asks after, and the one that settles it. scripts/play/pick-drive.js picks a game by its rule and runs this.
// Writes src/play/kept-card.json and kept-game.json (ESPN's own public play-by-play, as tests/fixtures/espn has it).
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { factsOf } = jiti("../../src/play/facts.ts");
const { averagesOf, linesOf, seasonOf } = jiti("../../src/play/espn.ts");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WEB = "https://site.web.api.espn.com/apis/site/v2/sports/football/nfl";
const get = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};
(async () => {
  const event = arg("event");
  const from = arg("from", null);
  const s = from ? JSON.parse(fs.readFileSync(path.join(from, `${event}.json`), "utf8")) : await get(`${WEB}/summary?event=${event}`);
  const facts = factsOf(event, s);
  if (!facts) throw new Error("no plays to keep");
  const [abbr, colour] = arg("colour", "").split(":");
  for (const x of facts.sides) if (x.abbr === abbr) x.color = colour;
  const [asked, settled] = arg("drive", "0-0").split("-").map(Number);
  if (!asked || !settled) throw new Error("--drive=<asked>-<settled>: the front page's question (scripts/play/pick-drive.js finds one)");
  const less = linesOf(facts);
  const averages = (await Promise.all(facts.sides.map(async (x) => averagesOf(await get(`${WEB}/teams/${x.id}/athletes/statistics?season=${seasonOf(s)}&seasontype=2`), x.id, less)))).flat().map((p) => ({ ...p, PYDS: +p.PYDS.toFixed(1), RYDS: +p.RYDS.toFixed(1), RECYDS: +p.RECYDS.toFixed(1) }));
  // Only who's in a play or an average: the rest of two rosters is never drawn.
  const used = new Set([...facts.plays.flatMap((p) => [...p.people, ...Object.keys(p.deltas)]), ...averages.map((p) => p.id)]);
  facts.people = Object.fromEntries(Object.entries(facts.people).filter(([id]) => used.has(id)));
  const put = (f, x) => fs.writeFileSync(path.join(ROOT, "src", "play", f), `${JSON.stringify(x)}\n`);
  put("kept-card.json", { event, starts: facts.starts, teams: facts.sides.map((x) => ({ name: x.short, color: x.color, id: x.id, abbr: x.abbr })), drive: { asked, settled } });
  put("kept-game.json", { facts, averages });
  console.log(`${facts.sides.map((x) => x.short).join(" at ")}: ${facts.plays.length} plays, ${averages.length} averages`);
})();
