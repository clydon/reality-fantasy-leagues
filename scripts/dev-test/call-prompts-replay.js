// Dev-only: what the calls that come up by themselves (src/lib/sports/call-prompt.ts) would have asked in real NFL games, and how each
// came out: every prompt with its moment, its line and its answer, graded by the app's own window and lines (final.ts partGame). Also
// how often a line went over, and whether nextDrive named the right side at every play. Reads ESPN and Sleeper from this PC, read
// only; no server, no database. Nothing's written but --keep's folder.
//
//   node scripts/dev-test/call-prompts-replay.js --events=401873136,401873138 --week=2026-15 [--keep=<dir: answers saved and reused>]
//        [--to=<ms or ISO: only the plays up to then>] [--quiet: only the totals]
//        [--button=<minutes>]: what the game button would deal every so many minutes, ten seconds after a play, instead of the prompts
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { promptsOf, bestCalls } = jiti("../../src/lib/sports/call-prompt.ts");
const { nextDrive } = jiti("../../src/lib/sports/make-game.ts");
const { storedGame, partGame, keptPlays } = jiti("../../src/lib/sports/final.ts");
const { playersOf } = jiti("../../src/lib/sports/projections.ts");
const { readInjuries } = jiti("../../src/lib/sports/live-status.ts");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const BUTTON = Number(arg("button", "0"));
const QUIET = process.argv.includes("--quiet");
const KEEP = arg("keep", null);
const EVENTS = arg("events", "401873136").split(",");
const [SEASON, WEEK] = arg("week", "2026-15").split("-");
const TO = arg("to", null);
const to = TO ? (/^\d+$/.test(TO) ? Number(TO) : Date.parse(TO)) : Infinity;

async function read(name, url) {
  const file = KEEP ? path.join(KEEP, `${name}.json`) : null;
  if (file && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const out = await res.json();
  if (file) fs.writeFileSync(file, JSON.stringify(out));
  return out;
}

const pad = (s, n) => String(s).padEnd(n);
(async () => {
  const sport = sportOf("football/nfl");
  const pos = ["QB", "RB", "WR", "TE"].map((p) => `position[]=${p}`).join("&");
  const rows = await read(`sleeper-${SEASON}-${WEEK}`, `https://api.sleeper.app/projections/nfl/${SEASON}/${WEEK}?season_type=regular&${pos}`);
  let [over, under, asked, games, named, right, unsaid] = [0, 0, 0, 0, 0, 0, 0];
  const byKind = {};
  const drift = {};
  // Real minutes from one call to the next, and how many each game had.
  const waits = [];
  const counts = [];
  for (const e of EVENTS) {
    const s = await read(e, `https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${e}`);
    const plays = sport.timeline(s).filter((p) => p.final || !p.at || Date.parse(p.at) <= to);
    const box = sport.readBox(s);
    const sides = s.header.competitions[0].competitors
      .map((c) => ({ id: String(c.team.id), short: c.team.displayName.split(" ").pop(), abbr: c.team.abbreviation, home: c.homeAway === "home" }))
      .sort((a, b) => Number(a.home) - Number(b.home));
    if (!box || !plays.length) {
      console.log(`${e}: no plays yet`);
      continue;
    }
    games++;
    const input = {
      league: "football/nfl",
      plays,
      sides,
      total: s.pickcenter?.[0]?.overUnder ?? null,
      homeBy: s.pickcenter?.[0]?.spread != null ? -s.pickcenter[0].spread : null,
      projections: playersOf(rows, sides.map((x) => ({ id: x.id, abbreviation: x.abbr }))),
      people: Object.values(box.people),
      injuries: readInjuries(s),
      calls: [],
    };
    const said = (x) => (x.odds ? Object.entries(x.odds).map(([k, n]) => `${sides.find((q) => q.id === k)?.short ?? k} ${n}%`).join(", ") : "");
    if (BUTTON) {
      console.log(`
${sides[0].short} at ${sides[1].short} (${e})`);
      let at = 0;
      for (let i = 1; i < plays.length; i++) {
        const t = Date.parse(plays[i].at) + 10_000;
        if (plays[i].final || !(t - at >= BUTTON * 60_000)) continue;
        at = t;
        const best = bestCalls({ ...input, plays: plays.slice(0, i + 1) }, t, []);
        console.log(`  Q${plays[i].period} ${plays[i].clock} ${plays[i].kind}${best.length ? "" : ": no card"}`);
        for (const x of best) console.log(`      ${pad(x.text, 70)}${[x.note, said(x)].filter(Boolean).join(" | ")}`);
      }
      games++;
      continue;
    }
    const prompts = promptsOf(input);
    counts.push(prompts.length);
    prompts.forEach((p, i) => i && waits.push((p.at - prompts[i - 1].at) / 60_000));
    const stored = storedGame(sport, s);
    const g = { ...stored, plays: keptPlays(plays) };
    if (!QUIET) console.log(`\n${sides[0].short} at ${sides[1].short} (${e})`);
    for (const p of prompts) {
      asked++;
      byKind[p.kind] = (byKind[p.kind] ?? 0) + 1;
      const from = plays.find((x) => x.id === p.id);
      const w = partGame(g, p.make.part);
      let out = "still to come";
      if (w?.decided) {
        if (p.kind === "drive") out = w.game.call ?? "doesn't count";
        else if (p.kind === "winner") {
          const [a, b] = w.game.sides;
          out = a.score === b.score ? `level ${a.score}-${b.score}` : `${sides.find((x) => x.id === (a.score > b.score ? a : b).id).short} ${Math.max(a.score, b.score)}-${Math.min(a.score, b.score)}`;
        } else {
          const v = p.kind === "points" ? w.game.sides.reduce((n, x) => n + x.score, 0) : (w.game.lines[p.person]?.[p.make.stat] ?? 0);
          const k = p.kind === "points" ? "points" : p.make.stat;
          drift[k] ??= { n: 0, over: 0, line: 0, got: 0 };
          drift[k].n++;
          drift[k].line += p.make.line;
          drift[k].got += v;
          if (v > p.make.line) (over++, drift[k].over++);
          else under++;
          out = `${v}: ${v > p.make.line ? "over" : "under"}`;
        }
      }
      const opens = w?.opensAt ? Math.round((w.opensAt - p.at) / 1000) : null;
      if (!QUIET) console.log(`  ${pad(`Q${from.period} ${from.clock}`, 9)}${pad(from.kind, 14)}${pad(p.text, 66)}${pad(p.make.line ?? "", 7)}${pad(out, 18)}${opens != null ? `closes ${opens} s after` : ""}`);
      if (!QUIET && p.note) console.log(`${" ".repeat(25)}${[p.note, said(p)].filter(Boolean).join(" | ")}`);
    }
    // Whose drive comes next, against whose it was: every snap whose next drive the game has.
    for (let i = 0; i < plays.length; i++) {
      const p = plays[i];
      if (p.final || !p.unit) continue;
      const rest = plays.slice(i + 1).filter((x) => !x.final && x.unit && x.unit !== p.unit);
      if (!rest.length) continue;
      const unit = rest.filter((x) => x.unit === rest[0].unit && x.kind !== "kickoff" && x.team);
      if (!unit.length) continue;
      const said = nextDrive(plays.slice(0, i + 1), sides);
      if (!said) {
        unsaid++;
        continue;
      }
      named++;
      if (said.id === unit[0].team) right++;
      else if (!QUIET) console.log(`  whose drive: said ${said.short} at Q${p.period} ${p.clock} (${p.kind}: ${p.text.slice(0, 80)})`);
    }
  }
  console.log(`\n${asked} prompts in ${games} games (${Object.entries(byKind).map(([k, n]) => `${k} ${n}`).join(", ")})`);
  if (waits.length) {
    const w = [...waits].sort((x, y) => x - y);
    const q = (f) => w[Math.floor(f * (w.length - 1))].toFixed(1);
    console.log(`a game: ${Math.min(...counts)} to ${Math.max(...counts)}, ${(asked / games).toFixed(1)} on average; real minutes between two: least ${q(0)}, one in ten under ${q(0.1)}, middle ${q(0.5)}, most ${q(1)}`);
  }
  console.log(`lines: ${over} over, ${under} under`);
  for (const [k, d] of Object.entries(drift)) console.log(`  ${pad(k, 8)}${d.over} of ${d.n} over; line ${(d.line / d.n).toFixed(1)}, came to ${(d.got / d.n).toFixed(1)}`);
  console.log(`whose drive comes next: right ${right} of ${named}, not said ${unsaid}`);
})();
