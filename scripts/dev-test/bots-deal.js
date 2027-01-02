// Dev-only: how the computer players' nights end, over every question of many kept games, each result dealt again and again from the odds it was asked at: whether any makes more than its odds, which
// one's the one to beat and which is easy. Beside each is somebody who taps an answer once on every question (call-points.ts usualOf). Required by check-play-alone.js (football, its `odds` part)
// and run by itself for a sport that asks at its breaks:
//
//   node scripts/dev-test/bots-deal.js --league=basketball/nba [--max=60]     needs the kept games: sports-questions.js says where
// Reads no database and nothing from anybody. Fails when one makes points out of nothing, or nobody's a fight.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const path = require("path");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { chipsOf, fits, START, usualOf, winOf } = jiti("../../src/lib/sports/call-points.ts");
const { COMPUTERS, answerOf } = jiti("../../src/play/computers.ts");

/** `nights`: each game's questions, { odds, make }. `ok(cond, what, more)`. */
function deal(nights, ok, { times = 400, players = COMPUTERS } = {}) {
  const rng = ((x) => () => ((x = (x * 1664525 + 1013904223) >>> 0), x / 2 ** 32))(11);
  const banks = Object.fromEntries([...players.map((c) => c.id), "even"].map((id) => [id, []]));
  for (let t = 0; t < times; t++)
    nights.forEach((qs, n) => {
      const bank = Object.fromEntries(Object.keys(banks).map((id) => [id, START]));
      qs.forEach((q, k) => {
        const [[a, pa], [b]] = Object.entries(q.odds);
        const came = rng() * 100 < pa ? a : b;
        const pay = (id, said) => said && (bank[id] += said.answer === came ? winOf(said.bet, q.odds[said.answer]) : -said.bet);
        for (const c of players) pay(c.id, answerOf(c, `${t}:${n}:${k}`, q.odds, bank[c.id], bank[c.id], chipsOf(q.make)));
        pay("even", { answer: rng() < 0.5 ? a : b, bet: fits(usualOf(q.make), bank.even, chipsOf(q.make)) });
      });
      for (const id of Object.keys(banks)) banks[id].push(bank[id]);
    });
  const mean = (xs) => xs.reduce((n, x) => n + x, 0) / xs.length;
  const front = Object.fromEntries(players.map((c) => [c.id, Math.round((100 * banks[c.id].filter((x, i) => x > banks.even[i]).length) / banks.even.length)]));
  for (const c of players) {
    const xs = banks[c.id];
    const m = mean(xs);
    const se = Math.sqrt(mean(xs.map((x) => (x - m) ** 2)) / xs.length);
    ok(Math.abs(m - START) < 4 * se + 1.5, `${c.name} makes no more than its odds`, `${m.toFixed(1)} on average, give or take ${(2 * se).toFixed(1)}`);
    console.log(`  ${c.name}: ${m.toFixed(0)} on average, ahead of someone who taps once on each on ${front[c.id]} nights in 100`);
  }
  const all = Object.values(front);
  ok(front["bot:rex"] === Math.max(...all) && front["bot:rex"] >= 54, "one's a real fight", String(front["bot:rex"]));
  ok(front["bot:joy"] === Math.min(...all) && front["bot:joy"] <= 47, "and one's easy", String(front["bot:joy"]));
  return front;
}
module.exports = { deal };

if (require.main === module) {
  const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
  const league = arg("league", "basketball/nba");
  const { questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
  const games = require("./sports-questions").read(Number(arg("max", "60")));
  const nights = games.map((g) => questionsOf({ league, plays: g.plays, starts: null, sides: g.sides, total: g.total, homeBy: g.homeBy, edge: g.edge, projections: [], people: Object.values(g.people), injuries: [], calls: [], averages: g.avg }).filter((q) => q.odds));
  let failed = 0;
  console.log(`${league}: ${games.length} games, ${(nights.reduce((n, x) => n + x.length, 0) / nights.length).toFixed(1)} questions each`);
  deal(nights, (cond, what, more) => cond || (failed++, console.log(`  WRONG  ${what}: ${more}`)));
  process.exit(failed ? 1 : 0);
}
