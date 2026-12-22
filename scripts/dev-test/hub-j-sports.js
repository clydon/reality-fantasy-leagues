/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the hub round's sport (round 3, pass B; docs/design-round/hub-j-shape.md): the Patriots' real game and the rest of that NFL
// week, as they stood at a stage's minute, for the hub lab to draw. From ESPN's public schedule and play logs (each fetched once and kept
// in .ui-atlas/hub-j/espn/, never committed); a game already over by now is put back to the play it was on at that minute.
//
//   node scripts/dev-test/hub-j-sports.js            writes .ui-atlas/hub-j/sports.json: { [stage]: { mine, league } }
//
// Reads only. The lab reads the file (src/new/dev/hub-stage/read.ts); without it a stage has no sport.
const fs = require("fs");
const path = require("path");

const DIR = path.join(".ui-atlas", "hub-j");
const NFL = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const NE = "17";
/** Each stage's minute, the day its own game is on, the days its league's week runs over, and the play the live one is told from. */
const STAGES = {
  A3: { at: "2026-11-10T19:30:00-05:00", day: "20261115", days: ["20261112", "20261115", "20261116"], week: 10 },
  B3: { at: "2026-11-11T19:20:00-05:00", day: "20261115", days: ["20261112", "20261115", "20261116"], week: 10 },
  B4: { at: "2026-11-11T19:20:00-05:00", day: "20261115", days: ["20261112", "20261115", "20261116"], week: 10 },
  L3: { at: "2026-11-11T20:25:00-05:00", day: "20261115", days: ["20261112", "20261115", "20261116"], week: 10 },
  W3: { at: "2026-11-12T10:10:00-05:00", day: "20261115", days: ["20261112", "20261115", "20261116"], week: 10 },
  N3: { at: "2026-11-10T19:30:00-05:00", day: "20261115", days: ["20261112", "20261115", "20261116"], week: 10 },
  M3: { at: "2026-10-17T19:30:00-04:00", day: "20261018", days: ["20261015", "20261018", "20261019"], week: 6 },
  O3: { at: "2026-10-18T18:40:00-04:00", day: "20261018", days: ["20261015", "20261018", "20261019"], week: 6 },
  T3: { at: "2026-10-22T19:30:00-04:00", day: "20261022", days: ["20261022", "20261025", "20261026"], week: 7 },
  G3: { at: "2026-10-18T14:26:00-04:00", day: "20261018", days: ["20261015", "20261018", "20261019"], week: 6 },
};

async function get(url, name) {
  const f = path.join(DIR, "espn", `${name}.json`);
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const d = await r.json();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(d));
  return d;
}

const nth = (n) => ["", "1st", "2nd", "3rd", "4th"][n] ?? "OT";
/** Every play of a game, in order, with what the score was after it. */
const plays = (s) => (s.drives?.previous ?? []).flatMap((d) => d.plays ?? []).filter((p) => p.wallclock).sort((a, b) => a.wallclock.localeCompare(b.wallclock));

/** A team's wins and losses before a day, from its own schedule (ESPN's scoreboard gives the record after the game). */
async function recordBefore(id, at) {
  const d = await get(`${NFL}/teams/${id}/schedule?season=2026`, `team-${id}`);
  let w = 0, l = 0;
  for (const e of d.events) {
    if (Date.parse(e.date) + 3.5 * 3600_000 > at) continue;
    const c = e.competitions[0].competitors.find((x) => x.team.id === String(id));
    if (e.competitions[0].status.type.completed) c.winner ? w++ : l++;
  }
  return `${w}-${l}`;
}

async function gameAt(e, at) {
  const c = e.competitions[0];
  const side = (home) => {
    const x = c.competitors.find((y) => (y.homeAway === "home") === home);
    return { id: x.team.id, name: x.team.name, abbr: x.team.abbreviation, color: `#${x.team.color}`, alt: `#${x.team.alternateColor}`, logo: `https://a.espncdn.com/i/teamlogos/nfl/500/${x.team.abbreviation.toLowerCase()}.png`, score: null };
  };
  const g = { id: e.id, at: e.date, network: c.broadcasts?.[0]?.names?.[0] ?? null, place: c.neutralSite ? c.venue?.address?.city ?? null : null, state: "pre", clock: null, away: side(false), home: side(true), then: null };
  if (Date.parse(e.date) > at) return g;
  const ps = plays(await get(`${NFL}/summary?event=${e.id}`, `game-${e.id}`));
  const done = ps.filter((p) => Date.parse(p.wallclock) <= at);
  const last = done[done.length - 1] ?? ps[0];
  const over = done.length === ps.length;
  const set = (p) => ({ away: p.awayScore, home: p.homeScore, clock: p.clock.displayValue === "0:00" ? `End of the ${nth(p.period.number)}` : `${p.clock.displayValue} left · ${nth(p.period.number)}` });
  const s = set(last);
  Object.assign(g, { state: over ? "post" : "in", clock: over ? "Final" : s.clock });
  g.away.score = s.away;
  g.home.score = s.home;
  // The next score after this minute: what the lab plays as it happens.
  g.next = null;
  const next = ps.find((p) => Date.parse(p.wallclock) > at && (p.awayScore !== last.awayScore || p.homeScore !== last.homeScore));
  if (next) g.then = { ...set(next), what: next.scoringType?.displayName ?? "Score", team: next.homeScore !== last.homeScore ? "home" : "away", text: next.text };
  return g;
}

(async () => {
  const out = {};
  for (const [stage, s] of Object.entries(STAGES)) {
    const at = Date.parse(s.at);
    const events = [];
    for (const d of s.days) events.push(...(await get(`${NFL}/scoreboard?dates=${d}`, `day-${d}`)).events);
    const week = events.filter((e) => e.week?.number === s.week);
    const own = week.find((e) => e.competitions[0].competitors.some((c) => c.team.id === NE));
    const mine = await gameAt(own, at);
    for (const x of [mine.away, mine.home]) x.record = await recordBefore(x.id, at);
    const summary = await get(`${NFL}/summary?event=${own.id}`, `game-${own.id}`);
    mine.line = summary.pickcenter?.[0]?.details ?? null;
    const rest = [];
    for (const e of week.filter((e) => e !== own)) rest.push(await gameAt(e, at));
    // Once it's over: the one after it.
    if (mine.state === "post") {
      const after = (await get(`${NFL}/teams/${NE}/schedule?season=2026`, `team-${NE}`)).events.find((e) => Date.parse(e.date) > at);
      const other = after.competitions[0].competitors.find((c) => c.team.id !== NE);
      mine.next = { at: after.date, home: other.homeAway !== "home", name: other.team.name ?? other.team.shortDisplayName ?? other.team.displayName };
    }
    out[stage] = { team: NE, mine, league: { name: "NFL", week: s.week, games: rest.sort((a, b) => a.at.localeCompare(b.at)) } };
    console.log(stage, mine.away.abbr, mine.away.score, mine.away.record, "@", mine.home.abbr, mine.home.score, mine.home.record, mine.at, mine.clock, mine.network, mine.place, mine.line, JSON.stringify(mine.then), "| rest", rest.length, "on", rest.filter((g) => g.state === "in").map((g) => `${g.away.abbr} ${g.away.score} ${g.home.abbr} ${g.home.score} ${g.clock}`).join("; "));
  }
  fs.writeFileSync(path.join(DIR, "sports.json"), JSON.stringify(out, null, 1));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
