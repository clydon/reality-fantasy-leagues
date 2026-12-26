// The numbers behind a game at gameyourshow.com/play (docs/PLAN-guests.md, "Numbers"): one small file a game, made ahead of it from every final of the
// season, so a tap on the chart asks nobody anything. What each player's made (their last five with whom against, home and away, indoors, each half), how
// each team's drives go and how often it stops one, and how hard each is to score on from each position. By the app's own scoring and its own reading of
// ESPN's plays; a number there aren't enough games for isn't there.
//
//   node scripts/play/numbers.js [--days=8] [--out=.play/_] [--kept=~/.gys/nfl-finals] [--season=2026] [--event=<one, over or not>]
//
// Writes <out>/n-<event>.js (a script, beside the page's own: it may ask our site for nothing else) for each game in the next --days. Reads ESPN: each final once (kept, a few KB each, in --kept), so the first run is some 260
// pages and a week's after that 16.
const fs = require("fs");
const os = require("os");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const { football } = jiti("../../src/play/sports.ts");
const { fantasyOf } = jiti("../../src/play/room/along.ts");
const { linesOf } = jiti("../../src/play/espn.ts");
/** What a question asks a player's number of (src/play/room/numbers.ts `behindOf`). */
const EACH = ["PYDS", "RYDS", "RECYDS", "REC", "CMP", "RATT"];
const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const now = Date.now();
const SEASON = Number(arg("season", String(new Date(now).getUTCFullYear() - (new Date(now).getUTCMonth() < 7 ? 1 : 0))));
const KEPT = path.join(arg("kept", path.join(os.homedir(), ".gys", "nfl-finals")), `${SEASON}-2`);
const OUT = path.resolve(arg("out", path.join(ROOT, ".play", "_")));
const POS = { QB: "QB", RB: "RB", FB: "RB", HB: "RB", WR: "WR", TE: "TE" };
/** A split of fewer than this many games isn't one. */
const FEW = 2;

const ask = async (u) => {
  for (let i = 0; ; i++) {
    const r = await fetch(u, { signal: AbortSignal.timeout(25_000) }).catch(() => null);
    if (r?.ok) return r.json();
    if (i === 3) throw new Error(`ESPN didn't answer ${u}: ${r?.status ?? "no answer"}`);
    await new Promise((y) => setTimeout(y, 1_500 * (i + 1)));
  }
};
const pair = (x) => /^(\d+)[-/](\d+)$/.exec(x ?? "")?.slice(1).map(Number) ?? null;
const secs = (x) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : null))(/^(\d+):(\d\d)$/.exec(x ?? ""));
/** One final, as little of it as the numbers need. */
function read(s) {
  const c = s.header.competitions[0];
  const plays = football.timeline(s).filter((p) => !p.final);
  const people = football.readBox(s).people;
  const of = (ps) => fantasyOf({ plays: ps });
  const lines = linesOf({ plays });
  const [all, first] = [of(plays), of(plays.filter((p) => p.period <= 2))];
  const drives = (s.drives?.previous ?? []).filter((d) => d.team?.id && !/end of (half|game)|kneel/i.test(d.displayResult ?? d.result ?? ""));
  return {
    at: Date.parse(c.date),
    teams: c.competitors.map((t) => {
      const box = Object.fromEntries((s.boxscore?.teams?.find((x) => String(x.team.id) === String(t.team.id))?.statistics ?? []).map((x) => [x.name, x.displayValue]));
      const mine = drives.filter((d) => String(d.team.id) === String(t.team.id));
      return { id: String(t.team.id), abbr: t.team.abbreviation, home: t.homeAway === "home", pts: Number(t.score) || 0, drives: mine.length, scored: mine.filter((d) => d.isScore).length, yards: Number(box.totalYards) || 0, downs: Number(box.firstDowns) || 0, third: pair(box.thirdDownEff), red: pair(box.redZoneAttempts), lost: Number(box.turnovers) || 0, had: secs(box.possessionTime) };
    }),
    men: Object.fromEntries(Object.entries(all).flatMap(([id, n]) => ((p) => (p ? [[id, { t: String(p.team), n, h: first[id] ?? 0, e: EACH.map((k) => lines[id]?.[k] ?? 0) }]] : []))(people[id]))),
  };
}
const round = (n) => Math.round(n * 10) / 10;
const mean = (xs) => (xs.length >= FEW ? round(xs.reduce((a, x) => a + x, 0) / xs.length) : null);
const rate = (gs, a, b) => ((n, of) => (of ? Math.round((n / of) * 100) : null))(gs.reduce((x, g) => x + a(g), 0), gs.reduce((x, g) => x + b(g), 0));

(async () => {
  fs.mkdirSync(KEPT, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });
  // Every week of the season so far, and the one to come.
  const events = new Map();
  for (const [type, weeks] of [[2, 18], [3, 5]])
    for (let w = 1; w <= weeks; w++) {
      const b = await ask(`${SITE}/scoreboard?dates=${SEASON}&seasontype=${type}&week=${w}`);
      for (const e of b.events ?? []) events.set(e.id, { at: Date.parse(e.date), over: e.status?.type?.completed === true, live: e.status?.type?.state, indoor: e.competitions[0].venue?.indoor === true, teams: e.competitions[0].competitors.map((t) => String(t.team.id)) });
      if ((b.events ?? []).length && (b.events ?? []).every((e) => Date.parse(e.date) > now + 9 * 86_400_000)) break;
    }
  const finals = [];
  for (const [id, e] of events) {
    if (!e.over) continue;
    const f = path.join(KEPT, `${id}.json`);
    if (!fs.existsSync(f)) {
      const got = read(await ask(`${SITE}/summary?event=${id}`));
      if (!got.teams.every((t) => t.drives)) continue;
      fs.writeFileSync(f, JSON.stringify(got));
    }
    // (A game's own page doesn't say it was under a roof; the week's does.)
    finals.push({ ...JSON.parse(fs.readFileSync(f, "utf8")), indoor: e.indoor });
  }
  finals.sort((a, b) => a.at - b.at);
  // Where each of them plays, from the teams' own pages: a final doesn't say. Somebody no team has now isn't in any of tonight's games, and counts
  // against nobody's position.
  const pos = new Map();
  for (const t of new Set(finals.flatMap((g) => g.teams.map((x) => x.id)))) for (const g of (await ask(`${SITE}/teams/${t}/roster`)).athletes ?? []) for (const a of g.items ?? []) if (POS[a.position?.abbreviation]) pos.set(String(a.id), POS[a.position.abbreviation]);
  for (const g of finals) g.men = Object.fromEntries(Object.entries(g.men).flatMap(([id, m]) => (pos.has(id) ? [[id, { ...m, pos: pos.get(id) }]] : [])));
  // How hard each team is to score on from each position: what it's given up a game, the least first.
  const ranks = {};
  for (const at of ["QB", "RB", "WR", "TE"]) {
    const by = new Map();
    for (const g of finals) for (const t of g.teams) (by.get(t.id) ?? by.set(t.id, []).get(t.id)).push(Object.values(g.men).filter((m) => m.pos === at && m.t !== t.id).reduce((n, m) => n + m.n, 0));
    [...by].map(([id, xs]) => [id, xs.reduce((a, x) => a + x, 0) / xs.length]).sort((a, b) => a[1] - b[1]).forEach(([id], i) => ((ranks[id] ??= {})[at] = i + 1));
  }
  /** Each team's own next one, and no later: by the one after it these would be a game behind, and there's another release before then. */
  const next = (id, e) => ![...events].some(([k, x]) => k !== id && !x.over && x.at < e.at && x.teams.some((t) => e.teams.includes(t)));
  // One that's over, by its number, is as it would have been before it: to look at (check-lobbies.js).
  const at = events.get(arg("event", ""));
  if (at) finals.splice(0, finals.length, ...finals.filter((g) => g.at < at.at));
  let made = 0;
  for (const [id, e] of events) {
    if ((e.over && !arg("event", "")) || (arg("event", "") ? id !== arg("event") : !(e.at > now - 6 * 3_600_000 && e.at < now + Number(arg("days", "8")) * 86_400_000)) || e.teams.some((t) => !ranks[t]) || (!arg("event", "") && !next(id, e))) continue;
    const teams = Object.fromEntries(
      e.teams.map((t) => {
        const gs = finals.flatMap((g) => ((us) => (us ? [{ ...us, them: g.teams.find((x) => x !== us) }] : []))(g.teams.find((x) => x.id === t)));
        const five = gs.slice(-5);
        const a = (k) => mean(gs.map((g) => g[k]).filter((x) => x != null));
        return [t, { games: gs.length, score: [rate(gs, (g) => g.scored, (g) => g.drives), rate(five, (g) => g.scored, (g) => g.drives)], stop: [rate(gs, (g) => g.them.drives - g.them.scored, (g) => g.them.drives), rate(five, (g) => g.them.drives - g.them.scored, (g) => g.them.drives)], pts: [mean(gs.map((g) => g.pts)), mean(five.map((g) => g.pts))], vs: ranks[t], season: { yards: a("yards"), downs: a("downs"), third: rate(gs.filter((g) => g.third), (g) => g.third[0], (g) => g.third[1]), red: rate(gs.filter((g) => g.red), (g) => g.red[0], (g) => g.red[1]), lost: a("lost"), had: ((n) => n && Math.round(n))(a("had")) } }];
      })
    );
    const men = {};
    const last = new Map();
    for (const g of finals) for (const [who, m] of Object.entries(g.men)) if (e.teams.includes(m.t)) last.set(who, m.t);
    for (const [who, t] of last) {
      const gs = finals.flatMap((g) => ((m) => (m ? [{ ...m, home: g.teams.find((x) => x.id === m.t)?.home, indoor: g.indoor, opp: g.teams.find((x) => x.id !== m.t) }] : []))(g.men[who]));
      const other = e.teams.find((x) => x !== t);
      const on = (f) => mean(gs.filter(f).map((g) => g.n));
      men[who] = { t, pos: gs.at(-1).pos, games: gs.length, avg: mean(gs.map((g) => g.n)), five: gs.slice(-5).map((g) => [g.n, g.opp.abbr]), each: Object.fromEntries(EACH.flatMap((k, i) => ((s, l) => (s != null && s >= 1 ? [[k, [s, l]]] : []))(mean(gs.map((g) => g.e[i])), mean(gs.slice(-5).map((g) => g.e[i]))))), home: on((g) => g.home), away: on((g) => !g.home), in: on((g) => g.indoor), vs: ((x) => (x.length ? round(x.reduce((n, g) => n + g.n, 0) / x.length) : null))(gs.filter((g) => g.opp.id === other)), first: mean(gs.map((g) => g.h)), second: mean(gs.map((g) => g.n - g.h)) };
    }
    fs.writeFileSync(path.join(OUT, `n-${id}.js`), `export default ${JSON.stringify({ v: 2, made: new Date(now).toISOString(), through: finals.at(-1).at, event: id, teams, men })};\n`);
    made++;
  }
  // A page asks this first, and never for one that isn't there.
  fs.writeFileSync(path.join(OUT, "n-all.js"), `export default ${JSON.stringify(fs.readdirSync(OUT).flatMap((f) => /^n-(\d+)\.js$/.exec(f)?.[1] ?? []))};\n`);
  console.log(`${finals.length} finals read; ${made} games' numbers in ${OUT}, ${made ? Math.round(fs.readdirSync(OUT).filter((f) => f.startsWith("n-")).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0) / made / 1024) : 0} KB each`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
