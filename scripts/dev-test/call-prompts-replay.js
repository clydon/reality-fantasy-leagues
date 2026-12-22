// Dev-only: what the calls that come up by themselves (src/lib/sports/call-prompt.ts) would have asked in real NFL games, and how each
// came out: every call with its moment, its odds and its answer, graded by the app's own window (window.ts windowCall); how many a game,
// the real minutes between them, and how often yes came out, by kind. Also whether nextDrive named the right side at every play, and
// whether every call was the same for someone behind (asked again from the plays up to each break alone). Reads ESPN and Sleeper from
// this PC, read only; no server, no database. Nothing's written but --keep's folder.
//
//   node scripts/dev-test/call-prompts-replay.js --events=401873136,401873138 --week=2026-15 [--keep=<dir: answers saved and reused>]
//        [--to=<ms or ISO: only the plays up to then>] [--quiet: only the totals]
//        [--button=<minutes>]: what the game button would deal every so many minutes, ten seconds after a play, instead of the calls
//   With --keep and no --events, every game kept there.
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { sportOf } = jiti("../../src/lib/sports/index.ts");
const { promptsOf, bestCalls } = jiti("../../src/lib/sports/call-prompt.ts");
const { viewOf } = jiti("../../src/lib/sports/call-view.ts");
const { nextDrive } = jiti("../../src/lib/sports/make-game.ts");
const { keptPlays } = jiti("../../src/lib/sports/final.ts");
const { windowCall, windowOpenedAt } = jiti("../../src/lib/sports/window.ts");
const { playersOf } = jiti("../../src/lib/sports/projections.ts");
const { readInjuries } = jiti("../../src/lib/sports/live-status.ts");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const BUTTON = Number(arg("button", "0"));
const QUIET = process.argv.includes("--quiet");
const KEEP = arg("keep", null);
const EVENTS = arg("events", KEEP && fs.existsSync(KEEP) ? fs.readdirSync(KEEP).filter((f) => /^\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).join(",") : "401873136").split(",");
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
  let [asked, games, named, right, unsaid, behind] = [0, 0, 0, 0, 0, 0];
  // By kind: how many, how many came out yes (or the first side, or the first of a pair), and how likely that was said to be.
  const byKind = {};
  const [waits, counts, opens] = [[], [], []];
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
    const title = `\n${sides[0].short} at ${sides[1].short} (${e})`;
    if (BUTTON) {
      console.log(title);
      let at = 0;
      for (let i = 1; i < plays.length; i++) {
        const t = Date.parse(plays[i].at) + 10_000;
        if (plays[i].final || !(t - at >= BUTTON * 60_000)) continue;
        at = t;
        const best = bestCalls({ ...input, plays: plays.slice(0, i + 1) }, t, []);
        console.log(`  Q${plays[i].period} ${plays[i].clock} ${plays[i].kind}${best.length ? "" : ": no card"}`);
        for (const x of best) console.log(`      ${pad(x.text, 92)}${said(x)}`);
      }
      continue;
    }
    const prompts = promptsOf(input);
    counts.push(prompts.length);
    prompts.forEach((p, i) => i && waits.push((p.at - prompts[i - 1].at) / 60_000));
    const kept = keptPlays(plays);
    const over = plays.some((x) => x.final);
    if (!QUIET) console.log(title);
    for (const p of prompts) {
      asked++;
      const i = plays.findIndex((x) => x.id === p.id);
      // Someone who's only got this far is asked the very same.
      const then = promptsOf({ ...input, plays: plays.slice(0, i + 1) }).at(-1);
      if (JSON.stringify(then) === JSON.stringify(p)) behind++;
      const came = windowCall(kept, p.make.part, over, { kicks: "FGA", punts: "PUNT" });
      const first = Object.keys(p.odds)[0];
      const kind = p.kind === "player" || p.kind === "pair" ? `${p.kind} ${p.make.part.asks.stat}` : p.kind;
      const k = (byKind[kind] ??= { n: 0, known: 0, first: 0, said: 0, yes: first === "yes" });
      k.n++;
      if (came != null && came !== "draw") {
        k.known++;
        k.said += p.odds[first];
        if (came === first) k.first++;
      }
      const at = windowOpenedAt(kept, p.make.part);
      if (at) opens.push((at - p.at) / 1000);
      const v = viewOf(p.make, p.at, plays, sides, box.people);
      if (!QUIET) console.log(`  ${pad(`Q${plays[i].period} ${plays[i].clock}`, 9)}${pad(plays[i].kind, 20)}${pad(`${v.lead}. ${v.ask}`, 88)}${pad(said(p), 32)}${pad(came === "draw" ? "counts for nobody" : (sides.find((x) => x.id === came)?.short ?? came ?? (over ? "counts for nobody" : "still to come")), 20)}${at ? `closes ${Math.round((at - p.at) / 1000)} s after` : ""}`);
    }
    // Whose drive comes next, against whose it was: every snap whose next drive the game has.
    for (let i = 0; i < plays.length; i++) {
      const p = plays[i];
      if (p.final || !p.unit) continue;
      const rest = plays.slice(i + 1).filter((x) => !x.final && x.unit && x.unit !== p.unit);
      if (!rest.length) continue;
      const unit = rest.filter((x) => x.unit === rest[0].unit && x.kind !== "kickoff" && x.team);
      if (!unit.length) continue;
      const whose = nextDrive(plays.slice(0, i + 1), sides);
      if (!whose) {
        unsaid++;
        continue;
      }
      named++;
      if (whose.id === unit[0].team) right++;
    }
  }
  if (BUTTON) return;
  console.log(`\n${asked} calls in ${games} games; the same from the plays up to each alone: ${behind} of ${asked}`);
  const sorted = (xs) => [...xs].sort((x, y) => x - y);
  if (waits.length) {
    const w = sorted(waits);
    const q = (f) => w[Math.floor(f * (w.length - 1))].toFixed(1);
    console.log(`a game: ${Math.min(...counts)} to ${Math.max(...counts)}, ${(asked / games).toFixed(1)} on average; real minutes between two: least ${q(0)}, one in ten under ${q(0.1)}, middle ${q(0.5)}, most ${q(1)}`);
  }
  if (opens.length) console.log(`closed, seconds after the break: least ${Math.round(sorted(opens)[0])}, one in ten under ${Math.round(sorted(opens)[Math.floor(opens.length / 10)])}, middle ${Math.round(sorted(opens)[Math.floor(opens.length / 2)])}`);
  const all = { n: 0, known: 0, first: 0, said: 0 };
  for (const [kind, k] of Object.entries(byKind).sort((x, y) => y[1].n - x[1].n)) {
    if (k.yes) for (const x of Object.keys(all)) all[x] += k[x];
    console.log(`  ${pad(kind, 14)}${pad(k.n, 5)}${k.yes ? "yes" : "the first"} ${k.first} of ${k.known}, said ${Math.round(k.said / Math.max(1, k.known))}%`);
  }
  console.log(`  every yes or no: yes ${all.first} of ${all.known} (${Math.round((100 * all.first) / Math.max(1, all.known))}%), said ${Math.round(all.said / Math.max(1, all.known))}%`);
  console.log(`whose drive comes next: right ${right} of ${named}, not said ${unsaid}`);
})();
