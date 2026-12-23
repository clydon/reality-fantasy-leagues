// Picks the game and the question gameyourshow.com's front page opens on (docs/PLAN-front-door.md, "When Sunday's old"), by the rule below and
// never by hand, and keeps it (src/play/kept-game.json, kept-card.json: the game /play keeps for itself too). Then build, and the link's picture.
//
//   node scripts/play/pick-drive.js                      the last three weeks' finished games, from ESPN: what fits, the best first
//   node scripts/play/pick-drive.js --keep[=401873137]   keeps the best of them, or that one
//        --from=<folder of <event>.json>   recorded games instead of ESPN      --weeks=3      --all: the ones that don't fit, and why      --now=2026-12-24: as of then
//
// The rule. A finished NFL game, over for three days or more, where
//   1. the app itself asks "A touchdown before halftime?" at the two-minute warning (call-prompt.ts, over the plays till then), near even:
//      neither answer likelier than two in three;
//   2. one comes, in three to seven plays that aren't stoppages, with 90 seconds left at most: whoever said no was nearly right;
//   3. it changes who's ahead or levels it, or leaves it within a score;
//   4. the rest is worth playing on: never more than two scores apart going into the 4th, or at the end;
//   5. no player was hurt on the drive's last play, and nobody was thrown out of the half.
// Of those, one where the lead changes before one where it doesn't, then the latest in the half, then the closest at the end. A team whose first colour is too dark to fill a screen
// wears its other one.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { factsOf, inputOf } = jiti("../../src/play/facts.ts");
const { promptsOf } = jiti("../../src/lib/sports/call-prompt.ts");
const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => process.argv.slice(2).some((a) => a === `--${k}` || a.startsWith(`--${k}=`));
const API = "https://site.web.api.espn.com/apis/site/v2/sports/football/nfl";
const DAY = 86_400_000;
const NOW = arg("now", null) ? Date.parse(arg("now")) : Date.now();
const get = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
};
const secs = (clock) => ((m) => (m ? Number(m[1]) * 60 + Number(m[2]) : NaN))(/^(\d+):(\d+)$/.exec(clock ?? ""));
const STOPPED = /timeout|warning|^end/;

/** A game against the rule: { ok, why, drive: { asked, settled }, left, ... }. */
function drives(event, summary) {
  const f = factsOf(event, summary);
  if (!f) return { ok: false, why: "no plays" };
  const name = f.sides.map((s) => s.short).join(" at ");
  const no = (why) => ({ ok: false, event, name, why });
  if (NOW - f.starts < 3 * DAY) return no("not three days old yet");
  const at = f.plays.findIndex((p) => p.period === 2 && p.kind === "two-minute-warning") + 1;
  if (!at) return no("no two-minute warning before the half");
  const q = promptsOf(inputOf(f, f.plays.slice(0, at), [], [])).at(-1);
  if (!q || q.id !== f.plays[at - 1].id || q.text !== "A touchdown before halftime?") return no("the app asks something else there");
  if (Math.max(...Object.values(q.odds)) > 66) return no(`not near even (${Object.values(q.odds).join(" to ")})`);
  let settled = 0;
  for (let n = at + 1; n <= f.plays.length && !settled && f.plays[n - 1].period === 2; n++) if (standingOf(q.make, f.plays.slice(0, n), false).answer === "yes") settled = n;
  if (!settled) return no("no touchdown came");
  const run = f.plays.slice(at, settled);
  const moving = run.filter((p) => !STOPPED.test(p.kind)).length;
  if (moving < 3 || moving > 7) return no(`it took ${moving} plays`);
  const left = secs(f.plays[settled - 1].clock);
  if (left > 90) return no(`${left} seconds left when it came`);
  const by = (p) => ((s) => s[f.sides[0].id] - s[f.sides[1].id])(p.score);
  const [was, now] = [Math.sign(by(f.plays[at - 1])), Math.sign(by(f.plays[settled - 1]))];
  if (was === now && Math.abs(by(f.plays[settled - 1])) > 8) return no("nobody's nearer for it");
  const third = f.plays.filter((p) => p.period <= 3).at(-1);
  const end = f.plays.at(-1);
  if (Math.abs(by(end)) > 16 || Math.abs(by(third)) > 16) return no("not close after it");
  if (/injured|ejected|disqualified/i.test(f.plays[settled - 1].text)) return no("somebody was hurt");
  return { ok: true, event, name, why: `${q.odds.yes} to ${q.odds.no}, ${moving} plays, ${left} seconds left`, drive: { asked: at, settled }, turns: was !== now, left, close: Math.abs(by(end)), summary, sides: f.sides };
}

/** A colour that can fill half a screen: neither near black nor grey. */
const bright = (hex) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(r, g, b) > 120 && Math.max(r, g, b) - Math.min(r, g, b) > 60;
};
/** The one team that wears its other colour: the first that's too dark, if its other isn't. One's enough: two would be neither's game. */
function other(summary, sides) {
  if (sides.some((s) => bright(s.color ?? "000000"))) return null;
  for (const s of sides) {
    const alt = summary.header.competitions[0].competitors.find((c) => String(c.team.id) === s.id)?.team.alternateColor;
    if (alt && bright(alt)) return `${s.abbr}:${alt}`;
  }
  return null;
}

(async () => {
  const from = arg("from", null);
  const games = [];
  if (from) for (const f of fs.readdirSync(from).filter((x) => /^\d+\.json$/.test(x))) games.push([f.slice(0, -5), async () => JSON.parse(fs.readFileSync(path.join(from, f), "utf8"))]);
  else {
    const day = (ms) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, "");
    const seen = new Set();
    for (let ms = NOW - 3 * DAY; ms > NOW - Number(arg("weeks", "3")) * 7 * DAY; ms -= DAY)
      for (const e of (await get(`${API}/scoreboard?dates=${day(ms)}`)).events ?? [])
        if (e.competitions?.[0]?.status?.type?.completed && !seen.has(e.id)) seen.add(e.id), games.push([String(e.id), () => get(`${API}/summary?event=${e.id}`)]);
  }
  const all = [];
  for (const [event, read] of games) all.push(drives(event, await read()));
  const fit = all.filter((x) => x.ok).sort((a, b) => Number(b.turns) - Number(a.turns) || a.left - b.left || a.close - b.close);
  for (const x of fit) console.log(`${x.event}  ${x.name}: ${x.why}`);
  if (has("all")) for (const x of all.filter((y) => !y.ok)) console.log(`   not ${x.event ?? ""} ${x.name ?? ""}: ${x.why}`);
  console.log(`${fit.length} of ${all.length} fit`);
  if (!has("keep")) return;
  const pick = arg("keep", null) ? fit.find((x) => x.event === arg("keep")) : fit[0];
  if (!pick) throw new Error("nothing to keep");
  const colour = other(pick.summary, pick.sides);
  execFileSync(process.execPath, [path.join(__dirname, "keep-game.js"), `--event=${pick.event}`, `--drive=${pick.drive.asked}-${pick.drive.settled}`, ...(from ? [`--from=${from}`] : []), ...(colour ? [`--colour=${colour}`] : [])], { stdio: "inherit" });
})().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
