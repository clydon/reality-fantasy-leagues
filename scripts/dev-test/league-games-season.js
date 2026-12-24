// Dev-only: the real games behind the league Games tab's lab (src/new/dev/league-games-lab/): an NFL season's weeks, a few NBA nights and a World Series, each game with
// its teams, its final and the line it closed at, from ESPN's public scoreboard. Written to .ui-atlas/league-games/season.json, which git ignores (real
// schedules stay on this machine); the people and their picks are made up in the lab.
//   node scripts/dev-test/league-games-season.js [--season=2026] [--weeks=17] [--nights=20261221,20261222,20261223,20261225] [--series=20261023,...]
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const OUT = path.join(__dirname, "..", "..", ".ui-atlas", "league-games", "season.json");
const API = "https://site.api.espn.com/apis/site/v2/sports";

const get = async (url) => {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (r?.ok) return r.json();
    await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
  }
  throw new Error(`no answer: ${url}`);
};
/** "SF -9.5" as who was favored and by how many; null for even or none. */
const favOf = (line, away, home) => {
  const m = /^(\S+) -(\d+(?:\.\d+)?)$/.exec(line?.details ?? "");
  const t = m && [away, home].find((x) => x.team.abbreviation === m[1]);
  return t ? { team: String(t.team.id), by: Number(m[2]) } : null;
};

async function read(sport, league, asks, lines) {
  const teams = {};
  const games = [];
  for (const [round, query] of asks) {
    for (const e of (await get(`${API}/${sport}/${league}/scoreboard?${query}`)).events ?? []) {
      const c = e.competitions[0];
      const [away, home] = ["away", "home"].map((k) => c.competitors.find((x) => x.homeAway === k));
      for (const t of [away, home]) teams[t.team.id] = { id: String(t.team.id), abbr: t.team.abbreviation, short: t.team.shortDisplayName ?? t.team.name, color: t.team.color ?? null };
      const over = !!c.status.type.completed;
      let line = (c.odds ?? [])[0] ?? null;
      if (!line && lines) line = ((await get(`${API}/${sport}/${league}/summary?event=${e.id}`)).pickcenter ?? [])[0] ?? null;
      games.push({ id: String(e.id), round, at: new Date(e.date).toISOString(), away: String(away.team.id), home: String(home.team.id), score: over ? [Number(away.score), Number(home.score)] : null, fav: favOf(line, away, home), net: (c.broadcasts ?? []).flatMap((b) => b.names)[0] ?? null });
    }
    console.log(`${league} ${round}: ${games.filter((g) => g.round === round).length} games`);
  }
  return { teams, games };
}

(async () => {
  const weeks = Array.from({ length: Number(arg("weeks", "17")) }, (_, i) => [String(i + 1), `seasontype=2&week=${i + 1}&dates=${arg("season", "2026")}`]);
  const nights = arg("nights", "20261221,20261222,20261223,20261225").split(",").map((d) => [d, `dates=${d}`]);
  const series = arg("series", "20261023,20261024,20261026,20261027,20261028").split(",").map((d) => [d, `dates=${d}`]);
  const out = { mlb: await read("baseball", "mlb", series, false), nfl: await read("football", "nfl", weeks, true), nba: await read("basketball", "nba", nights, false) };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(OUT);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
