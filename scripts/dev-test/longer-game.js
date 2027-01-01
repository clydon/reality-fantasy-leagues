// Dev-only: a recorded baseball game gone to extra innings, which none of tests/fixtures/espn/ did: the recording with its 8th inning played again, scoreless, as each
// inning after the 9th, and the 9th's missing bottom with it (a home team that's ahead doesn't bat then), each at the times that follow on. For a check of what says
// how long a game went (check-ending-kept.js, tests/sports-offered.test.js); nothing else about it is a real game's.
//
//   const game = require("./longer-game").extras(require("../../tests/fixtures/espn/mlb-401907924.json"), 11);
//   live.up(pool, { sport: "mlb", summary: game, over: 30 })
const inning = (p) => p.period?.number;
/** (Between them it's "Mid", and after both "End": each with the half before it.) */
const half = (p) => (/^(bot|end)/i.test(p.period?.type ?? "") ? "bottom" : "top");

function extras(summary, innings = 11) {
  const s = structuredClone(summary);
  const plays = [...s.plays];
  const last = plays.at(-1);
  const of = (h) => plays.filter((p) => inning(p) === 8 && half(p) === h);
  let at = Date.parse(last.wallclock);
  let n = 0;
  const again = (to, h) => {
    const from = of(h);
    const t0 = Date.parse(from.find((p) => p.wallclock)?.wallclock);
    const start = at + 2 * 60_000;
    for (const p of from) {
      const t = p.wallclock ? start + Date.parse(p.wallclock) - t0 : at;
      at = Math.max(at, t);
      n++;
      plays.push({ ...structuredClone(p), id: `${last.id}${String(n).padStart(4, "0")}`, sequenceNumber: String(Number(last.sequenceNumber ?? 0) + n), wallclock: new Date(at).toISOString(), ...(p.atBatId ? { atBatId: `${p.atBatId}${to}` } : {}), awayScore: last.awayScore, homeScore: last.homeScore, scoringPlay: false, scoreValue: 0, period: { ...p.period, number: to } });
    }
  };
  if (!plays.some((p) => inning(p) === 9 && half(p) === "bottom")) again(9, "bottom");
  for (let i = 10; i <= innings; i++) for (const h of ["top", "bottom"]) again(i, h);
  s.plays = plays;
  return s;
}

module.exports = { extras };
