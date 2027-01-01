// Dev-only: some of a season's finished games with their plays, kept on this PC, for counting what could be asked during one (calls-how-many.js reads
// football's the same way). Basketball, hockey and baseball, or any sport ESPN types its plays for. No server, no database.
//
//   node scripts/dev-test/sports-season-tape.js --league=basketball/nba --from=2025-10-21 --to=2026-04-12 --n=320 [--out=~/.gys/small/questions-sports/tapes]
//       --n games spread evenly over the days between the two (the regular season's), each one's summary trimmed to what a count needs (its plays, box score, line and
//       sides) and gzipped: <out>/<league>/<event>.json.gz, and <out>/<league>/games.json for when each was. One that's kept is never asked for again.
//
// A good guest: one request at a time, a second and a bit apart, nothing in it that says who's asking, and the first refusal (401, 403, 429) ends it. Nothing of it goes in the repo.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const LEAGUE = arg("league", "basketball/nba");
const N = Number(arg("n", "300"));
const DIR = path.join(arg("out", path.join(os.homedir(), ".gys", "small", "questions-sports", "tapes")), LEAGUE.replace("/", "-"));
const BASE = `https://site.api.espn.com/apis/site/v2/sports/${LEAGUE}`;
const GAMES = path.join(DIR, "games.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DAY = 86_400_000;

let asked = 0;
async function get(url) {
  for (let again = 0; ; again++) {
    await sleep(1_100 + Math.random() * 300);
    asked++;
    const r = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch((e) => ({ status: 0, why: e.message }));
    if (r.ok) return r.json();
    if ([401, 403, 429].includes(r.status)) throw new Error(`refused (${r.status}) after ${asked} requests: stopped there`);
    if (r.status === 404 || again >= 2) return null;
    await sleep(8_000);
  }
}
/** What a count needs of a game, and no more. */
const trim = (s) => ({
  header: s.header,
  plays: s.plays,
  boxscore: s.boxscore,
  format: s.format,
  injuries: s.injuries,
  onIce: undefined,
  pickcenter: (s.pickcenter ?? []).slice(0, 1).map(({ details, overUnder, spread, homeTeamOdds, awayTeamOdds }) => ({ details, overUnder, spread, home: homeTeamOdds?.moneyLine ?? null, away: awayTeamOdds?.moneyLine ?? null })),
});

(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const kept = fs.existsSync(GAMES) ? JSON.parse(fs.readFileSync(GAMES, "utf8")) : { days: {}, games: {} };
  const save = () => fs.writeFileSync(GAMES, JSON.stringify(kept));
  const [from, to] = [Date.parse(arg("from")), Date.parse(arg("to"))];
  // Every third day, each with its share: a season's days aren't alike, and neither are its months.
  const days = [];
  for (let t = from; t <= to; t += 3 * DAY) days.push(new Date(t).toISOString().slice(0, 10).replace(/-/g, ""));
  let have = Object.keys(kept.games).filter((e) => fs.existsSync(path.join(DIR, `${e}.json.gz`))).length;
  for (const [n, d] of days.entries()) {
    if (have >= N) break;
    if (!kept.days[d]) {
      const b = await get(`${BASE}/scoreboard?dates=${d}&limit=100`);
      kept.days[d] = (b?.events ?? []).filter((e) => e.season?.type === 2 && e.status?.type?.completed && !/postponed|canceled/i.test(e.status.type.name)).map((e) => [e.id, e.name, e.date]);
      save();
    }
    // Its share of what's still wanted, from all through the day's, so a late game on the other coast has its turn.
    const all = kept.days[d];
    const k = Math.min(all.length, Math.ceil((N - have) / (days.length - n)));
    const some = Array.from({ length: k }, (_, i) => all[Math.floor((i * all.length) / k)]);
    for (const [id, name, at] of some) {
      const f = path.join(DIR, `${id}.json.gz`);
      if (fs.existsSync(f)) continue;
      const s = await get(`${BASE}/summary?event=${id}`);
      if (!s?.plays?.length) continue;
      fs.writeFileSync(f, zlib.gzipSync(JSON.stringify(trim(s))));
      kept.games[id] = { name, at, day: d };
      have++;
      if (have % 20 === 0) {
        save();
        console.log(`${LEAGUE}: ${have} games, ${asked} requests, at ${d}`);
      }
      if (have >= N) break;
    }
  }
  save();
  console.log(`${LEAGUE}: ${have} games kept in ${DIR} (${asked} requests)`);
})().catch((e) => (console.error(e.message), process.exit(1)));
