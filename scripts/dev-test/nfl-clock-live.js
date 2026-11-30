// How close the live view's estimated NFL clock (src/lib/sports/nfl-clock.ts) gets during a game, as the view runs it: ESPN's
// summary asked every --every seconds (2 by default, faster than the app's 5 s, to see ESPN's clock move), the estimate made
// from the last answer (ESPN's clock then, when it last changed, the last play) and checked each time ESPN's clock changes: the
// jump a viewer would see. Prints each jump as it comes (with the last play's words) and a tally every 5 minutes and at the end.
// What nfl-clock-eval.js can't measure: ESPN's clock changing between plays, as the view runs from it. No app server, no database.
//
//   node scripts/dev-test/nfl-clock-live.js --event=401873086 [--minutes=60] [--every=2] [--log=<file.jsonl>]
//   --sport=nba (or wnba)  the NBA's clock (nba-clock.ts) instead
//   --raw=<file.jsonl>     every read kept (when, ESPN's clock and quarter, the last play) to replay offline: nfl-clock-replay.js
//   --event=now     the NFL game on now
const fs = require("fs");
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { estimateNflClock, nflSeconds } = jiti("../../src/lib/sports/nfl-clock.ts");
const { estimateNbaClock, nbaSeconds } = jiti("../../src/lib/sports/nba-clock.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const SPORT = arg("sport", "nfl");
const ESPN = `https://site.api.espn.com/apis/site/v2/sports/${SPORT === "nfl" ? "football/nfl" : `basketball/${SPORT}`}`;
const [estimate, seconds] = SPORT === "nfl" ? [estimateNflClock, nflSeconds] : [estimateNbaClock, nbaSeconds];
const UA = { "User-Agent": "GameYourShow/1.0" };
const EVERY = Number(arg("every", "2")) * 1000;
const END = Date.now() + Number(arg("minutes", "60")) * 60_000;
const LOG = arg("log", null);
const RAW = arg("raw", null);

const read = async (event) => {
  const j = await fetch(`${ESPN}/summary?event=${event}`, { headers: UA }).then((r) => r.json());
  const st = j.header?.competitions?.[0]?.status ?? {};
  const plays = SPORT === "nfl" ? [...(j.drives?.previous ?? []), ...(j.drives?.current ? [j.drives.current] : [])].flatMap((d) => d.plays ?? []) : (j.plays ?? []);
  const p = plays[plays.length - 1];
  return {
    state: st.type?.state,
    quarter: st.period,
    clock: seconds(st.displayClock),
    shown: st.displayClock,
    play: p ? { text: p.text ?? "", clock: seconds(p.clock?.displayValue), at: Date.parse(p.wallclock) } : null,
  };
};

(async () => {
  let event = arg("event", "now");
  if (event === "now") {
    const board = await fetch(`${ESPN}/scoreboard`, { headers: UA }).then((r) => r.json());
    event = (board.events ?? []).find((e) => e.status?.type?.state === "in")?.id;
    if (!event) return console.log("No NFL game on now.");
  }
  console.log(`Event ${event}: asking every ${EVERY / 1000} s`);
  let anchor = null; // the view's: ESPN's clock at its answer, when it last changed, the last play
  const jumps = [];
  const tally = (label) => {
    if (!jumps.length) return console.log(`${label}: no clock changes yet`);
    const line = (name, key) => {
      const e = jumps.map((j) => Math.abs(j[key])).sort((a, b) => a - b);
      const within = (s) => Math.round((100 * e.filter((x) => x <= s).length) / e.length);
      return `${name} within 2 s ${within(2)}%, 5 s ${within(5)}%, 10 s ${within(10)}% · p50 ${e[Math.floor((e.length - 1) * 0.5)].toFixed(1)} s, p90 ${e[Math.floor((e.length - 1) * 0.9)].toFixed(1)} s`;
    };
    console.log(`${label}: ${jumps.length} changes
  estimated: ${line("", "err")}
  ESPN's, standing still: ${line("", "still")}`);
  };
  let nextTally = Date.now() + 5 * 60_000;
  while (Date.now() < END) {
    const now = Date.now();
    const r = await read(event).catch(() => null);
    if (r?.state === "post") break;
    if (RAW && r) fs.appendFileSync(RAW, JSON.stringify({ t: now, state: r.state, quarter: r.quarter, clock: r.clock, play: r.play }) + "\n");
    if (r && r.state === "in" && r.clock != null && r.quarter) {
      const play = r.play && r.play.clock != null && Number.isFinite(r.play.at) ? r.play : null;
      if (anchor && anchor.quarter === r.quarter && r.clock !== anchor.clock) {
        const est = estimate(anchor, now);
        // The baseline: ESPN's clock as it was, standing still (what the view showed before the estimate).
        const j = { at: new Date(now).toISOString(), quarter: r.quarter, espn: r.clock, est: Math.round(est), err: est - r.clock, still: anchor.clock - r.clock, last: anchor.play?.text?.slice(0, 70) ?? "" };
        jumps.push(j);
        console.log(`Q${r.quarter} ESPN ${r.shown} · ours ${est < 60 && SPORT !== "nfl" ? est.toFixed(1) : `${Math.floor(est / 60)}:${String(Math.round(est) % 60).padStart(2, "0")}`} (${j.err >= 0 ? "+" : ""}${j.err.toFixed(0)} s) · after: ${j.last}`);
        if (LOG) fs.appendFileSync(LOG, JSON.stringify(j) + "\n");
      }
      const changed = !anchor || anchor.clock !== r.clock || anchor.quarter !== r.quarter;
      // As the view: from when ESPN's clock last changed.
      anchor = { clock: r.clock, at: changed ? now : anchor.at, quarter: r.quarter, play };
    }
    if (Date.now() > nextTally) {
      tally("So far");
      nextTally = Date.now() + 5 * 60_000;
    }
    await new Promise((res) => setTimeout(res, Math.max(0, EVERY - (Date.now() - now))));
  }
  tally("In all");
})();
