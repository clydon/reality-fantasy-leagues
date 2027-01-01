// Dev-only: is a party's night a good game? The fifteen (night-cast.js) over real games, each night dealt hundreds of times, by the app's own questions
// and its own points: how often there's something to do, how the lead goes, whether late and careful people have a chance, and if it's still a game
// in the fourth quarter. No screen and no room: watch-night.js has those.
//
//   node scripts/dev-test/night-numbers.js [--events=401873137,...] [--nights=400] [--sizes=10,20,40] [--late=1] [--json=<file>]
//
//   --sizes   what somebody may put on one, out of 200: to see what another choice would do (starting with 300 instead is 7,13,27)
//   --late=2  the 4th quarter's are for this many times as much
//   --most=40,80  chips add up: to this much on one, and to this much in the 4th quarter (the first alone: the same all night)
//   --half=40 everyone level or behind gets this many at halftime (0)
//   --pace=18 football's questions more often (BACKLOG 1126): the drawing's picker (src/new/dev/questions-lab/picker.ts) in place of the app's own
//   --queue=2,12,100  the people in it ask: how long each waits for theirs and how many get one, with that many there (see `queue` below)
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
const MOST = arg("most", "").split(",").filter(Boolean).map(Number);
const HALF = Number(arg("half", "0"));
const PACE = arg("pace", "");

const lab = PACE && jiti("../../src/new/dev/questions-lab/picker.ts");
const { inputOf } = jiti("../../src/play/facts.ts");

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
  const input = inputOf(facts, facts.plays, averages, []);
  const quick = (q) => {
    const [p, c] = [facts.plays[q.i], lab.cameOf(q, facts.plays, true)];
    return { q, gone: q.kind === "opens" ? 0 : goneAt(p.period, /^end/.test(p.kind) ? "0:00" : p.clock), real: q.at, answer: c.answer, at: Math.max(c.at, q.at + 60_000) };
  };
  const qs = PACE ? lab.questionsAt(input, lab.PACES[PACE]).map(quick) : questionsOf(facts, averages).map(({ q }) => {
    const p = when.get(q.id);
    const st = standingOf(q.make, facts.plays, true);
    return { q, gone: goneAt(p.period, p.clock), real: Date.parse(p.at), answer: st.answer, at: st.at ?? Date.parse(facts.plays.at(-1).at) };
  });
  const last = facts.plays.at(-1);
  const name = `${facts.sides[0].short} ${last.score[facts.sides[0].id]}, ${facts.sides[1].short} ${last.score[facts.sides[1].id]}`;
  return { event, name, qs, input, from: Date.parse(facts.plays[0].at), to: Date.parse(last.at) };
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
  // Settled as the game has it: what's known by the time the next is asked is known, and its points are theirs to bet again.
  const known = (upTo) => calls.filter((c) => c.at <= upTo).map((c) => (c.x.at <= upTo ? { ...c, right: [c.x.answer], off: c.x.answer === "off", settled: c.x.at } : c));
  let n = 0;
  for (const x of game.qs) {
    const answers = [];
    const sofar = known(x.real);
    const late = x.gone >= 2_700 ? LATE : 1;
    for (const p of people) {
      if (!here(p, x.gone)) continue;
      const have = ledgerOf(sofar, p.id).left;
      const d = decide(p, { odds: x.q.odds }, { left: have, n, roll: roll.get(p.id), sizes: SIZES.map((s) => s * late), most: MOST.length ? (x.gone >= 2_700 ? (MOST[1] ?? MOST[0]) : MOST[0]) : null });
      if (!d || d.late) continue;
      answers.push({ who: p.id, name: p.name, you: false, answer: d.answer, bet: Math.min(d.bet, have), t: x.real + 10_000, have });
    }
    calls.push({ at: x.real, odds: x.q.odds, right: null, off: false, settled: null, answers, x });
    n++;
  }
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

/** The breaks a person's can come up at, and which of theirs fit each. */
const turnsOf = (game) => (game.turns ??= game.qs.filter(({ q }) => q.quick && !["opens", "before", "touchdown", "next"].includes(q.kind)).map((x) => ({ ...x, fits: lab.toAsk(game.input, x.q.i) })));
/**
 * The people in it ask. A turn is a drive's quick question (the long ones, the opener, the half's and the two-minute warning's stay the app's). One waiting each; whoever's gone longest
 * without one goes next; everybody waiting with the same one is in on it. `want`: the share who'd ask, and how long after theirs they'd ask again (minutes).
 */
function line(game, n, { share, again, join }, seed) {
  const roll = dice(`${game.event}:${seed}:${n}:q`);
  const turns = turnsOf(game);
  const sides = game.input.sides.map((s) => s.id);
  const people = Array.from({ length: n }, () => ({ wants: roll() < share, next: game.from + roll() * again * 60_000, last: -Infinity, mine: null, got: 0, waits: [], swaps: 0 }));
  if (share < 1 && !people.some((p) => p.wants)) people[0].wants = true;
  let [asked, joined, passed] = [0, 0, 0];
  const key = (q) => (q.kind === "catch" ? `catch:${q.team}` : q.kind);
  for (const x of turns) {
    for (const p of people) if (p.wants && !p.mine && p.next < x.real - 20_000) p.mine = { q: { kind: roll.of(lab.THEIR_KINDS), team: roll.of(sides) }, at: p.next };
    const fits = x.fits;
    const waiting = people.filter((p) => p.mine).sort((a, b) => a.last - b.last || a.mine.at - b.mine.at);
    if (!waiting.length || !fits.length) continue;
    // A man's own waits while his side hasn't the ball, and keeps its place.
    const his = (p) => p.mine.q.kind !== "catch" || fits.some((f) => f.team === p.mine.q.team) || (p.mine.missed = (p.mine.missed ?? 0) + 1) > 3;
    const can = waiting.filter(his);
    passed += waiting.length && !can.length ? 1 : 0;
    const head = can[0];
    if (!head) continue;
    const same = fits.find((f) => key(f) === key(head.mine.q));
    const q = same ?? lab.NEAREST[head.mine.q.kind].map((k) => fits.find((f) => f.kind === k)).find(Boolean) ?? fits[0];
    if (!same) head.swaps++;
    const on = join ? can.filter((p) => p === head || key(p.mine.q) === key(q)) : [head];
    asked++;
    joined += on.length;
    for (const p of on) ((p.got += 1), p.waits.push((x.real - p.mine.at) / 60_000), (p.last = x.real), (p.mine = null), (p.next = x.at + roll() * again * 60_000));
  }
  const who = people.filter((p) => p.wants);
  return { turns: turns.length, asked, joined, passed, want: who.length, had: who.filter((p) => p.got).length, waits: who.flatMap((p) => p.waits), swaps: who.reduce((k, p) => k + p.swaps, 0), still: who.filter((p) => p.mine).length, got: who.map((p) => p.got) };
}

const pct = (n, of) => `${Math.round((100 * n) / Math.max(1, of))}%`;
const mid = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const mean = (xs) => xs.reduce((n, x) => n + x, 0) / Math.max(1, xs.length);

(async () => {
  const events = arg("events", "401873137").split(",");
  const out = [];
  const byPerson = new Map();
  const styles = new Map();
  if (arg("queue", "")) {
    const games = [];
    for (const event of events) games.push(await gameOf(event));
    console.log("there   who'd ask              each other's        turns  asked  a turn's for   had one   wait (middle, 1 in 10 over)   swapped");
    for (const n of arg("queue", "").split(",").map(Number))
      for (const [said, w] of [["3 in 10, now and then", { share: 0.3, again: 40 }], ["everybody, always", { share: 1, again: 1 }]])
        for (const join of [false, true]) {
          const rs = games.flatMap((g) => Array.from({ length: Math.min(NIGHTS, 40) }, (_, k) => line(g, n, { ...w, join }, k)));
          const waits = rs.flatMap((r) => r.waits).sort((a, b) => a - b);
          const sum = (k) => rs.reduce((t, r) => t + r[k], 0);
          console.log(`${String(n).padStart(5)}   ${said.padEnd(22)} ${(join ? "in on it together" : "one at a time").padEnd(18)} ${(sum("turns") / rs.length).toFixed(1).padStart(5)} ${(sum("asked") / rs.length).toFixed(1).padStart(6)} ${(sum("joined") / Math.max(1, sum("asked"))).toFixed(1).padStart(11)} ${pct(sum("had"), sum("want")).padStart(11)} ${`${Math.round(mid(waits))}, ${Math.round(waits[Math.floor(0.9 * (waits.length - 1))] ?? 0)} min`.padStart(22)} ${pct(sum("swaps"), sum("asked")).padStart(14)}`);
        }
    const fit = {};
    let n = 0;
    for (const g of games) for (const x of turnsOf(g)) (n++, new Set(x.fits.map((q) => q.kind)).forEach((k) => (fit[k] = (fit[k] ?? 0) + 1)));
    console.log("\nwhat fits at a turn:", Object.entries(fit).map(([k, v]) => `${k} ${pct(v, n)}`).join(", "));
    return;
  }
  for (const event of events) {
    const g = await gameOf(event);
    const hours = (g.to - g.from) / 3_600_000;
    const real = [g.from, ...g.qs.map((x) => x.real), g.to];
    const gaps = real.slice(1).map((t, i) => (t - real[i]) / 60_000);
    const waits = g.qs.map((x) => (x.at - x.real) / 60_000);
    const ten = [];
    for (let t = g.from; t + 600_000 <= g.to; t += 60_000) ten.push(g.qs.some((x) => x.real >= t && x.real < t + 600_000));
    const r = { leads: [], settledAt: [], close: [], spread: [], broke: new Map(), late: [], top: [], q4: 0, live: 0, alone: 0, none: 0, out: [0, 0, 0], behind: 0, who: 0 };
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
        // Out of points by the half, and by the 4th: nothing left that isn't on one already.
        r.who++;
        for (const [n, upTo] of [1_800, 2_700, 9_999].entries()) if (calls.some((c) => c.x.gone < upTo && c.answers.some((a) => a.who === p.id && a.have < Math.min(...SIZES)))) r.out[n]++;
        if (calls.some((c) => c.answers.some((a) => a.who === p.id && a.have < SIZES[1]))) r.behind++;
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
      "out of points by the half": `${((100 * r.out[0]) / r.who).toFixed(1)}%`,
      "out of points by the 4th": `${((100 * r.out[1]) / r.who).toFixed(1)}%`,
      "out of points by the end": `${((100 * r.out[2]) / r.who).toFixed(1)}%`,
      "ever short of a usual one": `${((100 * r.behind) / r.who).toFixed(1)}%`,
      "first to last": Math.round(mean(r.spread)),
      "one alone had it": pct(r.alone, NIGHTS * g.qs.length),
      "nobody had it": pct(r.none, NIGHTS * g.qs.length),
    };
    out.push(line);
    if (args.includes("--list")) for (const x of g.qs) console.log(`  ${String(Math.floor(x.gone / 900) + 1)}Q ${Math.round((x.real - g.from) / 60_000)} min  ${x.q.text}  ${JSON.stringify(x.q.odds)}  ${x.answer}, ${Math.round((x.at - x.real) / 60_000)} min later`);
  }
  console.log("");
  if (out.length < 6) for (const k of Object.keys(out[0])) console.log(`${k.padEnd(28)}${out.map((x) => String(x[k]).padStart(26)).join("")}`);
  // Many: the middle one of them, and a tenth from either end.
  else for (const k of Object.keys(out[0]).slice(1)) console.log(`${k.padEnd(30)}${((xs) => [0.5, 0.1, 0.9].map((f) => String([...xs].sort((a, b) => a - b)[Math.floor(f * (xs.length - 1))]).padStart(9)).join(""))(out.map((x) => parseFloat(x[k])))}`);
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
