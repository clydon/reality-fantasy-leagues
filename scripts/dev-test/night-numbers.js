// Dev-only: is a party's night a good game? The fifteen (night-cast.js) over real games, each night dealt hundreds of times, by the app's own questions
// and its own points: how often there's something to do, how the lead goes, whether late and careful people have a chance, and if it's still a game
// in the fourth quarter. No screen and no room: watch-night.js has those.
//
//   node scripts/dev-test/night-numbers.js [--events=401873137,...] [--nights=400] [--sizes=10,20,40] [--late=1] [--json=<file>]
//
//   --sizes   what somebody may put on one: to see what another choice would do      --late=2   the 4th quarter's questions pay this many times as much
//   --half=40 everyone level or behind gets this many at halftime (0)
// Games are read from ESPN once and kept in .ui-atlas/night/espn. Prints a table a game, and one for how people play.
const fs = require("fs");
const path = require("path");
const { CAST, dice, decide } = require("./night-cast");

const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { factsOf } = jiti("../../src/play/facts.ts");
const { averagesOf, linesOf } = jiti("../../src/play/espn.ts");
const { questionsOf } = jiti("../../src/play/room/questions.ts");
const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
const { ledgerOf } = jiti("../../src/lib/sports/call-points.ts");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const NIGHTS = Number(arg("nights", "400"));
const SIZES = arg("sizes", "10,20,40").split(",").map(Number);
const LATE = Number(arg("late", "1"));
const HALF = Number(arg("half", "0"));

async function espn(url, name) {
  const file = path.join(ROOT, ".ui-atlas/night/espn", name);
  if (!fs.existsSync(file)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`ESPN answered ${r.status} for ${url}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await r.text());
  }
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
const secsOf = (c) => ((m) => (m ? +m[1] * 60 + +m[2] : 0))(/^(\d+):(\d+)/.exec(c ?? ""));
/** The game clock, from the start: 2nd quarter, 10:00 left is 1200. */
const goneAt = (q, clock) => (q - 1) * 900 + 900 - secsOf(clock);

async function gameOf(event) {
  const s = await espn(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${event}`, `summary-${event}.json`);
  const facts = factsOf(event, s);
  const lines = linesOf(facts);
  const averages = [];
  for (const side of facts.sides) averages.push(...averagesOf(await espn(`https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/teams/${side.id}/athletes/statistics?season=2026&seasontype=2`, `team-${side.id}.json`), side.id, lines));
  const when = new Map(facts.plays.map((p) => [p.id, p]));
  const qs = questionsOf(facts, averages).map(({ q }) => {
    const p = when.get(q.id);
    const st = standingOf(q.make, facts.plays, true);
    return { q, gone: goneAt(p.period, p.clock), real: Date.parse(p.at), answer: st.answer, at: st.at ?? Date.parse(facts.plays.at(-1).at) };
  });
  const last = facts.plays.at(-1);
  const name = `${facts.sides[0].short} ${last.score[facts.sides[0].id]}, ${facts.sides[1].short} ${last.score[facts.sides[1].id]}`;
  return { event, name, qs, from: Date.parse(facts.plays[0].at), to: Date.parse(last.at) };
}

/** Whether somebody's there and looking as a question comes, by their own plan. */
function here(p, gone) {
  let on = !p.plan.some((x) => x.do === "arrive");
  let away = -1;
  for (const x of p.plan.filter((x) => x.at[0] === "play").sort((a, b) => goneAt(a.at[1], a.at[2]) - goneAt(b.at[1], b.at[2]))) {
    const at = goneAt(x.at[1], x.at[2]);
    if (at > gone) break;
    if (x.do === "arrive" || x.do === "return") on = true;
    if (x.do === "leave") on = false;
    if (x.do === "away") away = at + x.for * 6 * 0.35;
  }
  return on && gone > away && !(p.id === "rex" && gone > goneAt(2, "6:00"));
}

/** One night: everybody's bank after each question's settled, in the order they were. */
function night(game, people, seed) {
  const roll = new Map(people.map((p) => [p.id, dice(`${game.event}:${seed}:${p.id}`)]));
  const calls = [];
  const left = (id) => ledgerOf(calls, id).left;
  let n = 0;
  for (const x of game.qs) {
    const answers = [];
    const late = x.gone >= 2_700 ? LATE : 1;
    for (const p of people) {
      if (!here(p, x.gone)) continue;
      const have = left(p.id);
      const d = decide(p, { odds: x.q.odds }, { left: have, n, roll: roll.get(p.id) });
      if (!d || d.late) continue;
      const bet = d.bet ? SIZES[[10, 20, 40].indexOf(d.bet)] * late : 0;
      answers.push({ who: p.id, name: p.name, you: false, answer: d.answer, bet: Math.min(bet, have), t: x.real + 10_000 });
    }
    calls.push({ at: x.real, odds: x.q.odds, right: null, off: false, settled: null, answers, x });
    n++;
  }
  // Settled as the game has it: what's known by the time the next is asked is known.
  const known = (upTo) => calls.filter((c) => c.at <= upTo).map((c) => (c.x.at <= upTo ? { ...c, right: [c.x.answer], off: c.x.answer === "off", settled: c.x.at } : c));
  const steps = [...new Set(calls.map((c) => c.x.at))].sort((a, b) => a - b);
  const half = game.qs.find((x) => x.gone >= 1_800)?.real ?? Infinity;
  const table = (at) => {
    const k = known(at);
    const banks = people.filter((p) => k.some((c) => c.answers.some((a) => a.who === p.id))).map((p) => [p.id, ledgerOf(k, p.id).bank]);
    const top = Math.max(...banks.map((b) => b[1]));
    return banks.map(([id, b]) => [id, b + (HALF && at >= half && b < top ? HALF : 0)]).sort((a, b) => b[1] - a[1]);
  };
  return { calls, steps, table };
}

const pct = (n, of) => `${Math.round((100 * n) / Math.max(1, of))}%`;
const mid = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const mean = (xs) => xs.reduce((n, x) => n + x, 0) / Math.max(1, xs.length);

(async () => {
  const events = arg("events", "401873137").split(",");
  const out = [];
  const byPerson = new Map();
  const styles = new Map();
  for (const event of events) {
    const g = await gameOf(event);
    const hours = (g.to - g.from) / 3_600_000;
    const real = [g.from, ...g.qs.map((x) => x.real), g.to];
    const gaps = real.slice(1).map((t, i) => (t - real[i]) / 60_000);
    const waits = g.qs.map((x) => (x.at - x.real) / 60_000);
    const ten = [];
    for (let t = g.from; t + 600_000 <= g.to; t += 60_000) ten.push(g.qs.some((x) => x.real >= t && x.real < t + 600_000));
    const r = { leads: [], settledAt: [], close: [], spread: [], broke: new Map(), late: [], top: [], q4: 0, live: 0, alone: 0, none: 0 };
    for (let k = 0; k < NIGHTS; k++) {
      const { calls, steps, table } = night(g, CAST, k);
      let [leader, changes, since] = [null, 0, 0];
      let before = null;
      const fourth = g.qs.filter((x) => x.gone >= 2_700);
      const lastAsk = g.qs.at(-1)?.real ?? 0;
      for (const at of steps) {
        const t = table(at);
        if (!t.length || t[0][1] === t[1]?.[1]) continue;
        if (at <= lastAsk) before = t;
        if (t[0][0] !== leader) ((leader = t[0][0]), changes++, (since = at));
      }
      const end = table(Infinity);
      r.leads.push(changes);
      r.settledAt.push((since - g.from) / (g.to - g.from));
      if (since >= (fourth[0]?.real ?? Infinity)) r.q4++;
      r.spread.push(end[0][1] - (end.at(-1)?.[1] ?? 0));
      // Before the last question, how many could still have won with it.
      if (before) r.close.push(before.filter((x) => before[0][1] - x[1] <= 2 * Math.max(...SIZES) * LATE).length);
      for (const p of CAST) {
        const i = end.findIndex((x) => x[0] === p.id);
        if (i < 0) continue;
        const x = byPerson.get(p.id) ?? { won: 0, top3: 0, place: [], bank: [], broke: 0, n: 0 };
        x.n++;
        if (!i) x.won++;
        if (i < 3) x.top3++;
        x.place.push(i + 1);
        x.bank.push(end[i][1]);
        if (steps.some((at) => (table(at).find((y) => y[0] === p.id)?.[1] ?? 200) < 10)) x.broke++;
        byPerson.set(p.id, x);
      }
      for (const c of calls) {
        const had = c.answers.filter((a) => a.answer === c.x.answer).length;
        if (had === 1) r.alone++;
        if (!had) r.none++;
      }
    }
    // The same game with nobody but styles in it: how you play, and what it comes to.
    const kinds = ["likely", "long", "gut"].flatMap((pick) => ["small", "leave", "big"].map((stake) => ({ id: `${pick}/${stake}`, name: pick, pick, stake, think: [1, 2], first: 1, slips: {}, plan: [] })));
    for (let k = 0; k < NIGHTS; k++) {
      const end = night(g, kinds, `s${k}`).table(Infinity);
      end.forEach(([id, bank], i) => ((x) => (x.bank.push(bank), i || x.won++, x.n++, styles.set(id, x)))(styles.get(id) ?? { bank: [], won: 0, n: 0 }));
    }
    const line = {
      game: g.name,
      questions: g.qs.length,
      "an hour": (g.qs.length / hours).toFixed(1),
      "longest quiet": `${Math.round(Math.max(...gaps))} min`,
      "ten minutes with one": pct(ten.filter(Boolean).length, ten.length),
      "known after": `${mid(waits).toFixed(0)} min`,
      "in the 4th": g.qs.filter((x) => x.gone >= 2_700).length,
      "lead changes": mean(r.leads).toFixed(1),
      "won for good at": pct(mean(r.settledAt), 1),
      "won in the 4th": pct(r.q4, NIGHTS),
      "could still win at the last": mean(r.close).toFixed(1),
      "first to last": Math.round(mean(r.spread)),
      "one alone had it": pct(r.alone, NIGHTS * g.qs.length),
      "nobody had it": pct(r.none, NIGHTS * g.qs.length),
    };
    out.push(line);
    if (args.includes("--list")) for (const x of g.qs) console.log(`  ${String(Math.floor(x.gone / 900) + 1)}Q ${Math.round((x.real - g.from) / 60_000)} min  ${x.q.text}  ${JSON.stringify(x.q.odds)}  ${x.answer}, ${Math.round((x.at - x.real) / 60_000)} min later`);
  }
  console.log("");
  for (const k of Object.keys(out[0])) console.log(`${k.padEnd(28)}${out.map((x) => String(x[k]).padStart(26)).join("")}`);
  console.log("\nwho, over all of them     won   in the first three   middle place   middle points   ran out");
  const people = [...byPerson].sort((a, b) => b[1].won / b[1].n - a[1].won / a[1].n);
  for (const [id, x] of people) console.log(`${id.padEnd(22)}${pct(x.won, x.n).padStart(7)}${pct(x.top3, x.n).padStart(15)}${String(mid(x.place)).padStart(17)}${String(mid(x.bank)).padStart(16)}${pct(x.broke, x.n).padStart(13)}`);
  console.log("\nhow you play (pick / stake)   won   mean points");
  for (const [id, x] of [...styles].sort((a, b) => b[1].won - a[1].won)) console.log(`${id.padEnd(26)}${pct(x.won, x.n).padStart(7)}${String(Math.round(mean(x.bank))).padStart(14)}`);
  if (arg("json", "")) fs.writeFileSync(arg("json", ""), JSON.stringify({ games: out, people: Object.fromEntries([...byPerson].map(([k, x]) => [k, { won: x.won / x.n, top3: x.top3 / x.n, place: mid(x.place), bank: mid(x.bank), broke: x.broke / x.n }])), styles: Object.fromEntries([...styles].map(([k, x]) => [k, { won: x.won / x.n, bank: mean(x.bank) }])) }, null, 1));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
