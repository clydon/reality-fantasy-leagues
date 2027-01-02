// Dev-only: playing alone at gameyourshow.com/play (docs/PLAN-guests.md, slice 1), on the built files and never the dev server: node
// scripts/play/build.js first. A phone whose clock and ESPN are ours (play-stage.js) plays recorded games at speed, and what it did is held
// against the app's own code over the same plays, worked out here apart from the page.
//
//   node scripts/dev-test/check-play-alone.js [parts, by comma: back,live,reload,tabs,signal,ends,overtime,tie,off,down,nothing,quick,door,week,odds]
//        [--games=401873136,401873137] (back's) [--dir=.play] [--shots=<dir>]
//        live --league=basketball/nba [--event=401810157]     that part, on another sport's kept game (play-stage.js says where they are)
//        tape --tape=<record-espn-live.js's folder> --league=hockey/nhl --event=401893042     a game recorded while it was on
//
//   back      a game played back whole: some answered, some let go, put down twice. Every question is the one questionsOf (or, walking in,
//             firstAt) has at that play and nothing later; every result standingOf's, never before its play; the bank ledgerOf's; the score,
//             the plays and the page's words never ahead of where you are; and about 20 minutes. Everything asked for is the page's own or ESPN's
//   live      a game that's on, from the 1st quarter to the final as ESPN would answer it: the same, by the game's own clock
//   tape      a game that's on with every answer of ESPN's at the moment it was really given, a minute or three after each play and some of them put right later: every answer's told how it came out, once, and
//             never over a question that could still be answered; the points are what the plays say in the end. Says how late each was
//   reload · tabs · signal · ends (over while you're away) · overtime · tie · off (called off) · down (ESPN's away) · nothing (nothing on)
//   quick     how long a phone that's never been here takes to its first question, on a slow line
//   door      nothing on the door tells a score: a live one or a finished one's, in its words or its page
//   week      a little after midnight on Wednesday, with the scoreboard already on the week to come: last weekend's games, newest first, and the
//             longest pair of names there is whole on its card, on phones from 320 wide
//   odds      no computer beats its odds over many games, and which are easier and harder to finish in front of
// Reads and writes no database. Its recordings: play-stage.js. Prints what it checked, and fails with what was wrong.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { stage, recorded, every } = require("./play-stage");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const { opened } = jiti("../../src/lib/sports/call-prompt.ts");
const { askedAt, firstAt, questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
const { changesAt } = jiti("../../src/lib/sports/call-fair.ts");
const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
const { ledgerOf, winOf, START } = jiti("../../src/lib/sports/call-points.ts");
const { factsOf, inputOf } = jiti("../../src/play/facts.ts");
const { averagesOf, linesOf } = jiti("../../src/play/espn.ts");
const { COMPUTERS, answerOf } = jiti("../../src/play/computers.ts");
const { deal } = require("./bots-deal");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PARTS = (args.find((a) => !a.startsWith("--")) ?? "back,live,reload,tabs,signal,ends,overtime,tie,off,down,nothing,quick,door,week,odds").split(",");
const DIR = path.resolve(arg("dir", path.join(ROOT, ".play")));
const SHOTS = arg("shots", null);
const LEAGUE = arg("league", "football/nfl");
const FOOTBALL = LEAGUE === "football/nfl";
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  WRONG  ${what}${more ? `: ${more}` : ""}`);
  return !!cond;
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const min = 60_000;
const timeOf = (p) => Date.parse(p.at);

// ---- the phone ----

const look = (p) =>
  p.evaluate(() => {
    const g = document.querySelector("[data-play]");
    const d = (e) => (e ? { ...e.dataset } : null);
    const rows = [...document.querySelectorAll("[data-sport-play],[data-play-line]")].map((x) => x.dataset.sportPlay ?? x.dataset.playLine);
    return {
      at: document.querySelector("[data-end]") ? "end" : g ? "game" : document.querySelector("[data-door]") ? "door" : document.querySelector("[data-missing]") ? "missing" : "none",
      ...(d(g) ?? {}),
      ask: d(document.querySelector("[data-ask]")),
      came: d(document.querySelector("[data-came]")),
      cameSays: document.querySelector("[data-came]")?.innerText ?? null,
      question: document.querySelector("[data-ask] b")?.textContent ?? null,
      bank: document.querySelector("[data-bank]")?.dataset.bank ?? null,
      score: document.querySelector("[data-score]")?.dataset.score ?? null,
      signal: document.querySelector("[data-signal]")?.dataset.signal ?? null,
      note: document.querySelector("[data-note]")?.textContent ?? null,
      noteOf: document.querySelector("[data-note]")?.dataset.note ?? null,
      rows,
    };
  });
const keptIn = (p, event, mode) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), `gys-play:game:${event}:${mode}`);
const shot = async (s, name) => SHOTS && (await s.draw(500), await s.page.screenshot({ path: path.join(SHOTS, `${name}.png`) }));
const tap = (p, sel, n = 0) => p.locator(sel).nth(n).evaluate((e) => e.click());
/** The door, then the game. */
async function enter(s, event, name = "Theo") {
  await s.run(1500);
  if (await s.page.locator("[data-name]").count()) await s.page.locator("[data-name]").first().fill(name);
  if (await s.page.locator(`[data-lead="${event}"]`).count()) await tap(s.page, '[data-bar="play"]');
  else await tap(s.page, `[data-game="${event}"]`);
  await s.run(1500);
}
const strangers = (s) => [...new Set(s.asked.filter((a) => !/^(localhost:\d+|site\.api\.espn\.com|site\.web\.api\.espn\.com|a\.espncdn\.com)$/.test(a.host) || (/^localhost/.test(a.host) && !/^\/play(\/|$)/.test(a.path))).map((a) => a.host + a.path))];

// ---- the same game, worked out here ----

/** The page's own facts for a recorded game, and the picker's input as it had it. */
function truth(g, s) {
  // The page's own game comes with what it was read as (scripts/play/keep-game.js).
  const own = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-game.json"), "utf8"));
  if (own.facts.event === g.event && g.state !== "live") return { ...own, input: (plays, first, men = own.averages) => inputOf(own.facts, plays, men, first ? [first] : []) };
  const league = g.league ?? "football/nfl";
  const facts = factsOf(g.event, g.summary, league);
  const page = (id) => s.teamPage(id, league);
  const less = linesOf(facts);
  const averages = facts.sides.flatMap((x) => averagesOf(page(x.id), x.id, g.state === "live" ? null : less, league));
  return { facts, averages, input: (plays, first, men = averages) => inputOf(facts, plays, men, first ? [first] : []) };
}

/** Everything the phone kept of a game, held against the app's code. `end`: the plays it got to. */
function audit(t, saved, bank, { name, live = false, moments = {}, end = t.facts.plays.length, over = true, off = false }) {
  const plays = t.facts.plays.slice(0, end);
  const first = saved.first;
  let [app, walked] = [0, 0];
  for (const a of saved.asked) {
    const q = a.q;
    if (first && q.at === first.at) {
      walked++;
      // The one you walk in on: with the players' averages, or from before they'd come (nobody's kept waiting for them).
      const best = [undefined, []].map((men) => firstAt(t.input(plays.filter((p) => timeOf(p) <= q.at), null, men), q.at));
      ok(best.some((b) => b?.text === q.text && same(b.odds, q.odds)), `${name}: the question walked in on is the app's first at that moment`, `"${q.text}", and not ${best.map((b) => `"${b?.text}"`).join(" or ")}`);
      continue;
    }
    app++;
    // (The one from before the kickoff comes up with it, played back.)
    // (And one up before the players' averages had come is the one there is without them.)
    const at = (men) => questionsOf(t.input(plays.slice(0, Math.max(0, askedAt(q, plays)) + 1), first, men)).find((x) => x.id === q.id);
    const bare = q.at < saved.joined + 15_000 ? at([]) : null;
    const then = bare?.text === q.text ? bare : at();
    // (A flag's play is put half a minute on till the next one says when it was over, football.ts: the same question, pinned to the same play, up to a minute apart.)
    const pinned = (k, v) => (k === "from" && v.at ? { ...v, at: 0 } : v);
    const apart = then && ["text", "odds", "make"].filter((k) => JSON.stringify(then[k], pinned) !== JSON.stringify(q[k], pinned)).concat(Math.abs(then.at - q.at) > min ? ["at"] : []);
    ok(then && !apart.length, `${name}: "${q.text}" is what the app asks at that play`, then ? apart.map((k) => `${k}: ${JSON.stringify(q[k])} and the app ${JSON.stringify(then[k])}`).join("; ") : "the app asks nothing there");
    // (The one from before the kickoff comes up on it, played back: till somebody's scored.)
    const begun = (seen) => (q.make.part.from.kind === "start" ? changesAt(q, seen) != null : opened(seen, q.make.part));
    if (a.mine && moments[q.id]) ok(!begun(plays.slice(0, moments[q.id])), `${name}: "${q.text}" was answered before its own plays began`);
  }
  // None of the app's left out: every one from when you came in was asked, or went by while you were away.
  const all = questionsOf(t.input(plays, first)).filter((q) => q.at > saved.joined && !saved.asked.some((a) => a.q.id === q.id));
  ok(all.length === 0, `${name}: none of the app's questions is missing`, all.map((q) => q.text).join(" / "));
  // The points: your answers on the app's results.
  const calls = saved.asked.map((a) => {
    const st = standingOf(a.q.make, plays, over);
    const answer = off && !st.answer ? "off" : st.answer;
    return { at: a.q.at, odds: a.q.odds, right: answer ? [answer] : null, off: answer === "off", settled: st.at, answers: a.mine ? [{ who: "you", name: "You", you: true, ...a.mine }] : [] };
  });
  const mine = ledgerOf(calls, "you");
  let sum = START;
  calls.forEach((c) => c.answers.forEach((a) => (sum += c.off || !c.right ? 0 : c.right.includes(a.answer) ? winOf(a.bet, c.odds[a.answer]) : -a.bet)));
  ok(mine.bank === sum, `${name}: every bet stood as it was made`, `${mine.bank} and ${sum}`);
  ok(Number(bank) === mine.bank, `${name}: the points add up`, `the page says ${bank}, the app's code ${mine.bank}`);
  return { app, walked, answered: saved.asked.filter((a) => a.mine).length };
}

/** Nothing the page shows is ahead of the plays reached. */
function early(t, x, plays, name) {
  const [away, home] = t.facts.sides;
  const of = (p) => `${p?.score?.[away.id] ?? 0}-${p?.score?.[home.id] ?? 0}`;
  // A touchdown's points come with the ball, so the score before the last play is right too; and with a play every few seconds, whatever it's been since
  // the phone last asked.
  const since = FOOTBALL ? 1 : Math.max(1, plays.filter((p) => timeOf(p) > timeOf(plays.at(-1)) - 30_000).length);
  const may = new Set(plays.slice(-since - 1).map(of));
  if (x.score && !may.has(x.score)) ok(false, `${name}: the score's never ahead`, `${x.score} with ${[...may].join(" or ")} after ${plays.length} plays`);
  const have = new Set(plays.map((p) => p.id));
  const ahead = x.rows.filter((id) => !have.has(id));
  if (ahead.length) ok(false, `${name}: no play's shown before it's reached`, ahead.join());
}

// ---- the parts ----

const RUN = {};

RUN.back = async () => {
  for (const event of arg("games", "401873136,401873137").split(",")) {
    const g = { ...recorded(event), state: "post" };
    const s = await stage({ games: [g], dir: DIR, pictures: false });
    const t = truth(g, s);
    const name = t.facts.sides.map((x) => x.short).join(" at ");
    await enter(s, event);
    const began = s.now();
    let x = await look(s.page);
    let [last, asks, away, results] = ["", 0, 0, 0];
    const moments = {};
    const told = new Set();
    for (let i = 0; i < 6000 && x.at !== "end"; i++) {
      const reached = Number(x.reached);
      early(t, x, t.facts.plays.slice(0, reached), name);
      const key = `${x.play}:${x.ask?.ask ?? x.came?.cameOf ?? ""}`;
      if (key !== last && x.play === "ask") {
        asks++;
        // Answer two of three: the likelier, the longer, then let one go.
        if (asks % 3) {
          await tap(s.page, "[data-mid-answer]", asks % 2);
          if (asks % 5 === 0) await tap(s.page, '[data-mid-size="20"]').catch(() => {});
          moments[x.ask.ask] = reached;
        } else if (asks % 2) await tap(s.page, '[data-act="Skip this one"]');
      }
      if (key !== last && x.play === "result") {
        const saved = await keptIn(s.page, event, "back");
        // Two that one play settled are told on one card, by what they come to.
        const ids = x.came.cameOf.split(" ");
        results += ids.length;
        let [sum, counts] = [0, 0];
        for (const id of ids) {
          const a = saved.asked.find((y) => y.q.id === id);
          const now = standingOf(a.q.make, t.facts.plays.slice(0, reached), reached === t.facts.plays.length);
          ok(now.answer, `${name}: a result comes once it's known`, x.cameSays);
          ok(!told.has(id), `${name}: a result's told once`);
          told.add(id);
          if (now.answer !== "off") counts++, (sum += ids.length < 2 ? (now.answer === a.mine.answer ? 1 : -1) : now.answer === a.mine.answer ? winOf(a.mine.bet, a.q.odds[a.mine.answer]) : -a.mine.bet);
        }
        ok(x.came.came === (!counts ? "off" : sum > 0 ? "won" : "lost"), `${name}: ${ids.map((id) => `"${saved.asked.find((y) => y.q.id === id).q.text}"`).join(" and ")} went the way the app says`, `${x.came.came}, ${sum}`);
      }
      last = key;
      // Put down twice, once with a question up: it waits.
      if ((asks === 2 && away === 0 && x.play === "watch") || (asks === 4 && away === 1 && x.play === "ask")) {
        away++;
        // The tap just made, drawn.
        await s.run(100);
        const before = await look(s.page);
        await s.look(false);
        await s.run(12 * min, { step: 30_000 });
        await s.look(true);
        const after = await look(s.page);
        ok(before.reached === after.reached && before.play === after.play, `${name}: it waits while the phone's down`, `${before.reached} ${before.play}, then ${after.reached} ${after.play}`);
      }
      await s.run(500, { step: 500 });
      x = await look(s.page);
    }
    ok(x.at === "end", `${name}: it gets to the end`);
    const saved = await keptIn(s.page, event, "back");
    const bank = await s.page.evaluate(() => document.querySelector('[data-end] [data-row="You"] b:last-child').textContent);
    const n = audit(t, saved, bank, { name, moments });
    ok(told.size === saved.asked.filter((a) => a.mine).length && results === told.size, `${name}: every answer's told, once`, `${told.size} told of ${saved.asked.filter((a) => a.mine).length}`);
    const long = (s.now() - began - away * 12 * min) / min;
    ok(long > 14 && long < 25, `${name}: about 20 minutes`, `${long.toFixed(1)}`);
    ok(!strangers(s).length, `${name}: everything asked for is the page's own or ESPN's`, strangers(s).join(" "));
    ok(!s.errors.length, `${name}: no errors`, s.errors.slice(0, 3).join(" | "));
    await shot(s, `back-${event}-end`);
    console.log(`  ${name}: ${t.facts.plays.length} plays in ${long.toFixed(1)} minutes, ${n.app + n.walked} questions, ${n.answered} answered, ${s.asked.length} requests`);
    await s.close();
  }
};

/** A live game from a moment of it, to `to` or the end; `each` is told of every look. */
async function watchLive(s, { until = null, each = async () => {}, answer = (n) => n % 3 !== 0, step = 4000 } = {}) {
  let x = await look(s.page);
  let [last, asks] = ["", 0];
  for (let i = 0; i < 9000 && x.at === "game"; i++) {
    const key = `${x.play}:${x.ask?.ask ?? x.came?.cameOf ?? ""}`;
    if (key !== last && x.play === "ask" && answer(++asks)) await tap(s.page, "[data-mid-answer]", asks % 2);
    last = key;
    if ((await each(x, i, asks)) === "stop" || (until && s.now() >= until)) return look(s.page);
    await s.run(step, { step });
    x = await look(s.page);
  }
  return x;
}
/** A recorded game on now, joined at the first play of a quarter (or any moment). */
async function liveStage(event, { quarter = 1, after = 0, more = [], league = "football/nfl", ...o } = {}) {
  const g = { ...recorded(event, league), state: "live" };
  const f = factsOf(event, g.summary, league);
  g.from = timeOf(f.plays.find((p) => p.period === quarter)) + after;
  const s = await stage({ games: [g, ...more], now: g.from, dir: DIR, pictures: false, ...o });
  return { s, g, t: truth(g, s) };
}

RUN.live = async () => {
  const event = FOOTBALL ? "401873136" : arg("event", LEAGUE === "hockey/nhl" ? "401803462" : "401810157");
  const { s, g, t } = await liveStage(event, { after: 4 * min, more: [recorded("401873137")], league: LEAGUE });
  const name = FOOTBALL ? "live" : `live, ${LEAGUE}`;
  await enter(s, event);
  await s.run(2500);
  const first = await look(s.page);
  ok(first.play === "ask", `${name}: a question's up as you walk in`, first.play);
  let put = 0;
  const end = await watchLive(s, {
    each: async (x) => {
      early(t, x, s.playsNow(g), name);
      // Down for a quarter of an hour in the 3rd quarter.
      if (!put && x.play === "watch" && t.facts.plays.filter((p) => timeOf(p) <= s.now()).at(-1).period === 3) {
        put = 1;
        await s.look(false);
        const asked = s.asked.length;
        await s.run(16 * min, { step: 10_000 });
        ok(s.asked.length === asked, `${name}: a phone that's down asks for nothing`, `${s.asked.length - asked} requests`);
        await s.look(true);
        await s.run(4000);
        const back = await look(s.page);
        const missed = (await keptIn(s.page, event, "live")).asked.filter((a) => !a.seen && a.q.at > s.now() - 17 * min).length;
        ok(/You’re back/.test(back.note ?? "") || back.play === "ask" || !missed, `${name}: it says you're back, and that it cost nothing`, `${missed} went by: ${back.note}`);
        console.log(`  back after a quarter of an hour: "${back.note}"`);
        await shot(s, "live-back");
      }
    },
  });
  ok(end.at === "end", `${name}: it gets to the end`, end.at);
  const saved = await keptIn(s.page, event, "live");
  const bank = await s.page.evaluate(() => document.querySelector('[data-end] [data-row="You"] b:last-child').textContent);
  const n = audit(t, saved, bank, { name, live: true });
  const hosts = s.asked.filter((a) => /espn\.com$/.test(a.host));
  const boards = hosts.filter((a) => /scoreboard/.test(a.path)).length;
  const pages = hosts.filter((a) => /summary/.test(a.path)).length;
  ok(!strangers(s).length, `${name}: everything asked for is the page's own or ESPN's`, strangers(s).join(" "));
  ok(!s.errors.length, `${name}: no errors`, s.errors.slice(0, 3).join(" | "));
  await shot(s, "live-end");
  console.log(`  a whole game live: ${n.app + n.walked} questions, ${n.answered} answered; ${boards} reads of the scores, ${pages} of the game: about ${((boards * 13 + pages * 48) / 1024).toFixed(0)} MB`);
  await s.close();
};

RUN.tape = async () => {
  const tape = require("./espn-tape").tapeOf(arg("tape", ""));
  const event = arg("event", String(tape.last().header.id));
  const g = { event, league: LEAGUE, summary: tape.last(), tape: tape.at, state: "live", from: tape.from + 1_000 };
  const s = await stage({ games: [g, recorded("401873137")], now: g.from, dir: DIR, pictures: false });
  await enter(s, event);
  await s.run(2500);
  const told = new Map();
  let [asks, last, since, asking] = [0, "", 0, null];
  const end = await watchLive(s, {
    step: 2000,
    until: tape.to + 3 * min,
    answer: () => true,
    each: async (x) => {
      const key = `${x.play}:${x.ask?.ask ?? x.came?.cameOf ?? ""}`;
      if (key === last) return;
      if (x.play === "ask") (asks++, (since = s.now()), (asking = x.ask?.ask));
      if (x.play === "result") {
        const saved = await keptIn(s.page, event, "live");
        for (const id of x.came.cameOf.split(" ")) {
          const a = saved.asked.find((y) => y.q.id === id);
          const st = standingOf(a.q.make, factsOf(event, tape.at(s.now()), LEAGUE).plays, false);
          ok(!told.has(id), "tape: a result's told once", a.q.text);
          told.set(id, (told.get(id) ?? 0) + 1);
          console.log(`  ${a.q.text}  ${x.came.came}${st.at ? `, told ${Math.round((s.now() - st.at) / 1000)} s after the play` : ""}`);
        }
        // (Answered, it's three seconds his to change, and then there's nothing of it to cover.)
        ok(!(last.startsWith("ask:") && s.now() - since < 58_000), "tape: a result never comes up over a question", `${x.cameSays} over ${asking}`);
      }
      last = key;
    },
  });
  const saved = await keptIn(s.page, event, "live");
  const plays = factsOf(event, tape.last(), LEAGUE).plays;
  const over = end.at === "end";
  const calls = saved.asked.map((a) => ((st) => ({ at: a.q.at, odds: a.q.odds, right: st.answer ? [st.answer] : null, off: st.answer === "off", settled: st.at, answers: a.mine && !a.late ? [{ who: "you", name: "You", you: true, ...a.mine }] : [] }))(standingOf(a.q.make, plays, over)));
  const bank = over ? await s.page.evaluate(() => document.querySelector('[data-end] [data-row="You"] b:last-child').textContent) : (await look(s.page)).bank;
  const open = saved.asked.filter((a) => a.mine && !a.late && !a.told);
  const gone = saved.asked.filter((a) => a.late).length;
  ok(asks > 0 && saved.asked.filter((a) => a.mine && !a.late && a.told).every((a) => told.has(a.q.id)), "tape: every answer that's settled was told", saved.asked.filter((a) => a.mine && a.told && !told.has(a.q.id)).map((a) => a.q.text).join(" / "));
  ok(Number(bank) === ledgerOf(calls, "you").bank, "tape: the points are what the plays say", `the page has ${bank}, the plays ${ledgerOf(calls, "you").bank}`);
  ok(!s.errors.length, "tape: no errors", s.errors.slice(0, 3).join(" | "));
  await shot(s, "tape-end");
  console.log(`  a recorded game alone, ${over ? "to the end" : "as far as it goes"}: ${asks} questions, ${told.size} told, ${open.length} still open, ${gone} given back; ${bank} points`);
  await s.close();
};

RUN.reload = async () => {
  const g = recorded("401873136");
  const s = await stage({ games: [g], dir: DIR, pictures: false });
  await enter(s, g.event);
  await s.run(2500);
  await tap(s.page, "[data-mid-answer]");
  await s.run(200);
  // In the three seconds it's still yours to change.
  const before = await look(s.page);
  await s.page.reload();
  await s.run(2500);
  let after = await look(s.page);
  const saved = await keptIn(s.page, g.event, "back");
  ok(before.play === "mine" && saved.asked[0].mine && after.reached === before.reached && after.play === "watch", "reload: an answer just given is kept, and you're where you were", JSON.stringify([before.play, before.reached, after.play, after.reached]));
  // With the next one up and nothing said.
  for (let i = 0; i < 600 && after.play !== "ask"; i++) {
    if (after.play === "watch" && i === 20) await tap(s.page, '[data-act="Skip to the next one"]').catch(() => {});
    await s.run(1000);
    after = await look(s.page);
  }
  await s.page.reload();
  await s.run(4500);
  const again = await look(s.page);
  ok(again.play === "ask" && again.ask?.ask === after.ask?.ask, "reload: a question that was up is still up", `${again.play} ${again.ask?.ask}`);
  // Back is the door, and the door has it first.
  await s.page.goBack();
  await s.run(1500);
  const door = await s.page.evaluate(() => [document.querySelector("[data-door]") !== null, document.querySelector("[data-lead]")?.dataset.lead, document.querySelector('[data-bar="play"]')?.textContent]);
  ok(door[0] && door[1] === g.event && /Carry on/.test(door[2]), "Back is the door, and the door carries on with it", JSON.stringify(door));
  ok(!s.errors.length, "reload: no errors", s.errors.join(" | "));
  await s.close();
};

RUN.tabs = async () => {
  const g = recorded("401873137");
  const s = await stage({ games: [g], dir: DIR, pictures: false });
  await enter(s, g.event);
  await s.run(2500);
  await s.look(false);
  const two = await s.phone(`#${g.event}`);
  await s.run(2500);
  await tap(two, "[data-mid-answer]", 1);
  await s.run(60_000);
  const b = await look(two);
  await s.look(false, two);
  await s.look(true);
  await s.run(300);
  const a = await look(s.page);
  const saved = await keptIn(s.page, g.event, "back");
  ok(Number(a.reached) >= Number(b.reached) && a.play !== "ask", "two tabs: the first is where the second got to", `${a.reached} ${a.play}, ${b.reached}`);
  ok(saved.asked.filter((x) => x.mine).length === 1 && new Set(saved.asked.map((x) => x.q.id)).size === saved.asked.length, "two tabs: each question once, and one answer", JSON.stringify(saved.asked.map((x) => [x.q.id, x.q.text, x.q.at, !!x.mine])));
  await s.run(120_000);
  ok(!s.errors.length, "two tabs: no errors", s.errors.join(" | "));
  await s.close();
};

RUN.signal = async () => {
  const { s, g, t } = await liveStage("401873137", { quarter: 2 });
  await enter(s, g.event);
  await s.run(2500);
  await tap(s.page, "[data-mid-answer]");
  await s.run(20_000);
  await s.signal(false);
  await s.run(1000);
  const gone = await look(s.page);
  ok(gone.signal === "signal" && /No signal/.test(gone.note), "no signal: it says so", `${gone.signal} ${gone.note}`);
  await shot(s, "signal");
  await s.run(60_000);
  await s.signal(true);
  await s.run(12_000);
  const back = await look(s.page);
  const last = t.facts.plays.filter((p) => timeOf(p) <= s.espn.at(g)).at(-1);
  ok(back.signal === "live" && Math.abs(Number(back.reached) - t.facts.plays.indexOf(last) - 1) <= 1, "no signal: it catches up", `${back.signal}, ${back.reached} plays of ${t.facts.plays.indexOf(last) + 1}`);
  // ESPN's away while the signal's good.
  s.espn.down = true;
  await s.run(5 * min, { step: 5000 });
  const down = await look(s.page);
  ok(down.signal === "plays", "ESPN away in a game: it says the plays aren't coming", String(down.signal));
  s.espn.down = false;
  await s.run(6 * min, { step: 5000 });
  ok((await look(s.page)).signal === "live", "ESPN back in a game: it carries on");
  ok(!s.errors.length, "signal: no errors", s.errors.join(" | "));
  await s.close();
};

RUN.ends = async () => {
  const { s, g, t } = await liveStage("401873137", { quarter: 4 });
  await enter(s, g.event);
  await s.run(2500);
  await tap(s.page, "[data-mid-answer]");
  await s.run(20_000);
  await s.look(false);
  await s.run(timeOf(t.facts.plays.at(-1)) - s.now() + 10 * min, { step: 60_000 });
  await s.look(true);
  await s.run(20_000);
  const x = await look(s.page);
  ok(x.at === "end", "over while you're away: how you did", x.at);
  const saved = await keptIn(s.page, g.event, "live");
  audit(t, saved, await s.page.evaluate(() => document.querySelector('[data-end] [data-row="You"] b:last-child').textContent), { name: "over while you're away", live: true });
  // And a phone that was closed: opened again by its address.
  await s.page.reload();
  await s.run(15_000);
  ok((await look(s.page)).at === "end", "opened again after it's over: how you did");
  ok(!s.errors.length, "ends: no errors", s.errors.join(" | "));
  await s.close();
};

/** The recorded game that went to overtime. */
const OT = "401873128";
RUN.overtime = async () => {
  const { s, g, t } = await liveStage(OT, { quarter: 4 });
  await enter(s, g.event);
  await s.run(2500);
  let said = null;
  const end = await watchLive(s, { each: async (x) => void (t.facts.plays.filter((p) => timeOf(p) <= s.now()).at(-1).period > 4 && !said && (said = await s.page.evaluate(() => document.querySelector("[data-foot]").textContent))) });
  const saved = await keptIn(s.page, g.event, "live");
  ok(end.at === "end" && /No more questions/.test(said ?? ""), "overtime: no more questions, said so, and it ends at the final", said ?? end.at);
  ok(saved.asked.every((a) => t.facts.plays.find((p) => p.id === a.q.id)?.period !== 5), "overtime: none's asked in it");
  audit(t, saved, await s.page.evaluate(() => document.querySelector('[data-end] [data-row="You"] b:last-child').textContent), { name: "overtime", live: true });
  await s.close();
};

RUN.tie = async () => {
  const g = recorded(OT);
  const f = factsOf(OT, g.summary);
  const score = Object.values(f.plays.at(-1).score);
  ok(score[0] === score[1], "a tie: the recording ends level", score.join());
  const s = await stage({ games: [g], dir: DIR, pictures: false });
  await enter(s, g.event);
  let x = await look(s.page);
  for (let i = 0; i < 4000 && x.at === "game"; i++) {
    if (x.play === "ask") await tap(s.page, "[data-mid-answer]", i % 2);
    else if (x.play === "watch" && (await s.page.locator("[data-act]").count())) await tap(s.page, "[data-act]");
    await s.run(1000, { step: 500 });
    x = await look(s.page);
  }
  ok(x.at === "end", "a tie: it gets to the end", x.at);
  audit(truth(g, s), await keptIn(s.page, OT, "back"), await s.page.evaluate(() => document.querySelector('[data-end] [data-row="You"] b:last-child').textContent), { name: "a tie" });
  ok(!s.errors.length, "a tie: no errors", s.errors.join(" | "));
  await s.close();
};

RUN.off = async () => {
  const { s, g, t } = await liveStage("401873136", { quarter: 2 });
  await enter(s, g.event);
  await s.run(2500);
  await tap(s.page, "[data-mid-answer]");
  await s.run(60_000);
  g.offAt = s.espn.at(g);
  g.state = "off";
  await s.run(3 * min, { step: 5000 });
  const x = await look(s.page);
  ok(x.at === "end", "called off: it ends there", x.at);
  const saved = await keptIn(s.page, g.event, "live");
  const bank = await s.page.evaluate(() => document.querySelector('[data-end] [data-row="You"] b:last-child').textContent);
  const known = t.facts.plays.filter((p) => timeOf(p) <= g.offAt).length;
  audit(t, saved, bank, { name: "called off", live: true, end: known, over: false, off: true });
  await shot(s, "off");
  await s.close();
};

RUN.down = async () => {
  for (const how of ["down", "refuses"]) {
    const s = await stage({ games: [recorded("401873136")], dir: DIR, pictures: false, before: (e) => (e[how] = true) });
    await s.run(4000);
    const lead = await s.page.evaluate(() => document.querySelector("[data-lead]")?.dataset.lead);
    await tap(s.page, '[data-bar="play"]');
    await s.run(4000);
    const x = await look(s.page);
    ok(x.at === "game" && x.play === "ask", `ESPN ${how === "down" ? "away" : "refusing"}: the page's own game plays`, `${lead} ${x.at} ${x.play}`);
    await tap(s.page, "[data-mid-answer]");
    await s.run(90_000);
    ok(Number((await look(s.page)).reached) > 8, "its plays go on");
    ok(!s.errors.length, `ESPN ${how}: no errors`, s.errors.join(" | "));
    // Somebody's link to another game.
    const two = await s.phone("#401873136");
    await s.run(12_000);
    ok((await look(two)).at === "missing", "a link to a game that can't be had says so, with one that can");
    await tap(two, '[data-bar="own"]');
    await s.run(4000);
    ok((await look(two)).at === "game", "and plays that one");
    await s.close();
  }
};

RUN.nothing = async () => {
  const s = await stage({ games: [{ ...recorded("401873136"), state: "pre", starts: Date.parse("2026-12-25T01:15:00Z") }], dir: DIR, pictures: false });
  await s.run(4000);
  const door = await s.page.evaluate(() => [document.querySelector("[data-lead]").dataset.lead, document.querySelector("[data-next]")?.innerText, document.querySelector("main").innerText]);
  const own = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-card.json"), "utf8")).event;
  ok(door[0] === own && /Thursday|Tomorrow|Today/.test(door[1] ?? ""), "nothing on and nothing finished: the page's own leads, and the next live one's said", JSON.stringify(door.slice(0, 2)));
  ok(!/soon/i.test(door[2]), "and nothing's promised");
  await shot(s, "nothing");
  await s.close();
};

RUN.quick = async () => {
  // A phone nobody's used here, on a slow 4G line (Lighthouse's: 1.6 Mbit/s, 150 ms), its processor a quarter of this PC's: real time, no clock of ours.
  const { open } = require("./browser");
  const { serve } = require("../play/serve");
  const site = await serve({ port: 0, dir: DIR });
  const g = recorded("401873136");
  const s = await stage({ games: [g], dir: DIR, pictures: false });
  const t = await open({});
  const page = t.page;
  await s.answerFor(page.context());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const t0 = Date.now();
  await page.goto(site.url, { waitUntil: "commit" });
  await page.waitForSelector("h1");
  const paint = Date.now() - t0;
  await page.waitForSelector('[data-bar="play"]:not([disabled])');
  const ready = Date.now() - t0;
  await page.locator('[data-bar="play"]').click();
  await page.waitForSelector("[data-mid-answer]");
  await page.waitForFunction(() => document.querySelector("[data-landing]").dataset.landing === "gone");
  const asked = Date.now() - t0;
  await page.locator("[data-mid-answer]").first().click();
  const answered = Date.now() - t0;
  ok(answered < 15_000, "from the address to an answer in under 15 seconds, on a slow line and a slow phone", `${answered} ms`);
  console.log(`  on slow 4G and a quarter of this processor: painted ${(paint / 1000).toFixed(1)} s, Play ${(ready / 1000).toFixed(1)} s, a question ${(asked / 1000).toFixed(1)} s, answered ${(answered / 1000).toFixed(1)} s (Theirs to add: reading it, and the taps)`);
  await t.close();
  await s.close();
  await site.close();
};

RUN.door = async () => {
  const live = { ...recorded("401873136"), state: "live" };
  const f = factsOf(live.event, live.summary);
  live.from = timeOf(f.plays.find((p) => p.period === 3 && p.score[f.sides[0].id] >= 13));
  const s = await stage({ games: [live, recorded("401873138"), recorded("401873137"), recorded("401873131")], now: live.from, dir: DIR, pictures: false });
  await s.run(5000);
  const page = await s.page.content();
  const words = await s.page.evaluate(() => document.querySelector("main").innerText);
  const files = fs.readFileSync(path.join(DIR, "index.html"), "utf8");
  const game = s.espn.games.map((g) => ({ g, sides: factsOf(g.event, g.summary) }));
  for (const { g, sides } of game) {
    const plays = g.state === "live" ? sides.plays.filter((p) => timeOf(p) <= s.now()) : sides.plays;
    const [a, h] = sides.sides.map((x) => plays.at(-1).score[x.id] ?? 0);
    const told = [`${a}-${h}`, `${h}-${a}`, `${a} - ${h}`, `${a}–${h}`, `${a}, `, ` ${h} `].filter((x) => words.includes(x) && !/^\s?\d\s?$/.test(x));
    ok(!told.length, `door-tells-nothing: ${sides.sides.map((x) => x.short).join(" at ")}`, told.join(" | "));
    for (const p of Object.values(sides.people)) if (page.includes(p.name)) ok(false, "door-tells-nothing: no player's named on it", p.name);
  }
  // No number on it but the clock's, a day's and what it promises.
  const numbers = words.replace(/\b(1st|2nd|3rd|4th) quarter\b/g, "").replace(/\d{1,2}(:\d\d)? [AP]M/g, "").replace(/20 minutes|December \d+|Dec \d+/g, "").replace(/20 minutes/, "").match(/\d+/g) ?? [];
  ok(!numbers.length, "door-tells-nothing: no other number's on it", numbers.join());
  ok(!/\b(close|comeback|overtime|thriller|upset|won|beat|lead(s|ing)?|down to)\b/i.test(words), "door-tells-nothing: nor a word that hints", words);
  ok(!/\b\d{1,2}\s?[-–]\s?\d{1,2}\b/.test(files.replace(/<style>[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, "")), "door-tells-nothing: nor in the page's file");
  await shot(s, "door-live");
  await s.close();
};

RUN.week = async () => {
  const now = Date.parse("2026-12-23T05:30:00Z");
  const week = (value, from) => ({ value, startDate: from, endDate: new Date(Date.parse(from) + 7 * 24 * 60 * min - min).toISOString() });
  const calendar = [{ value: "2", entries: [week("14", "2026-12-09T08:00Z"), week("15", "2026-12-16T08:00Z"), week("16", "2026-12-23T08:00Z")] }];
  const game = (id, date, names, state = "post") => ({
    id,
    date,
    competitions: [{ status: { period: 4, clock: 0, type: { name: state === "post" ? "STATUS_FINAL" : "STATUS_SCHEDULED", state, completed: state === "post" } }, broadcasts: [], competitors: names.map((name, i) => ({ homeAway: i ? "home" : "away", score: String(20 + i), linescores: [{ value: 7 }, { value: 3 }, { value: 7 }], team: { name, color: i ? "5a1414" : "a71930" } })) }],
  });
  const weeks = {
    14: [game("400000141", "2026-12-13T18:00Z", ["Texans", "Commanders"]), game("400000142", "2026-12-13T21:25Z", ["Buccaneers", "Ravens"])],
    15: [game("400000151", "2026-12-20T18:00Z", ["Buccaneers", "Commanders"]), game("400000152", "2026-12-18T01:15Z", ["Buccaneers", "Ravens"]), game("400000153", "2026-12-22T01:15Z", ["Patriots", "Chiefs"]), game("400000154", "2026-12-20T21:25Z", ["Commanders", "Buccaneers"])],
    16: [game("400000161", "2026-12-25T01:15Z", ["Lions", "Vikings"], "pre")],
  };
  const board = (few) => (q) => {
    const n = q.get("week") ?? "16";
    return { season: { type: 2, year: 2026 }, week: { number: Number(n) }, leagues: [{ season: { year: 2026 }, calendar }], events: few && n === "15" ? weeks[15].slice(1, 2) : (weeks[n] ?? []) };
  };
  for (const width of [390, 360, 320])
    for (const few of [false, true]) {
      const s = await stage({ now, width, dir: DIR, pictures: false, board: board(few) });
      // ESPN's answers take real time, the page's patience the made clock's: they're in before it runs on.
      for (let i = 0; i < 40 && !(await s.page.locator("[data-game]").count()); i++) await s.run(20);
      await s.run(3000);
      const at = await s.page.evaluate(() => ({
        ids: [document.querySelector("[data-lead]").dataset.lead, ...[...document.querySelectorAll("[data-game]")].map((x) => x.dataset.game)],
        words: document.querySelector("main").innerText,
        cut: [...document.querySelectorAll("[data-game]")].filter((x) => {
          const [box, name, line] = [x, x.querySelector("b"), x.querySelector("b + span")].map((e) => e.getBoundingClientRect());
          const b = x.querySelector("b");
          return name.top < box.top + 6 || line.bottom > box.bottom - 6 || b.scrollHeight > b.clientHeight + 2 || b.scrollWidth > b.clientWidth + 1 || line.height > 20;
        }).map((x) => [x.innerText, ...[x, x.querySelector("b"), x.querySelector("b + span")].map((e) => Math.round(e.getBoundingClientRect().height)), x.querySelector("b").scrollWidth - x.querySelector("b").clientWidth].join(" ")),
      }));
      const want = few ? ["400000152", "400000142", "400000141"] : ["400000153", "400000154", "400000151"];
      ok(same(at.ids.slice(0, 3), want), `${width}: ${few ? "one game last weekend, so the week before fills in" : "last weekend's, newest first"}`, at.ids.join());
      ok(few || !/Dec 13/.test(at.words), `${width}: none from the week before when last weekend has enough`, at.words);
      ok(!at.cut.length, `${width}: every small card's names and day are whole`, at.cut.join(" | "));
      await shot(s, `week-${width}${few ? "-few" : ""}`);
      await s.close();
    }
};

RUN.odds = async () => {
  // Each computer over every recorded game's own questions, every result dealt again from the odds it was asked at (bots-deal.js, which has the other sports' too).
  const s = await stage({ games: [recorded("401873136")], dir: DIR, pictures: false });
  const nights = every().map((e) => {
    const g = recorded(e);
    const t = truth(g, s);
    return questionsOf(t.input(t.facts.plays, null)).filter((q) => q.odds);
  });
  await s.close();
  deal(nights, ok);
  // They're handed the question, its odds and their own points: the same answer whatever comes after.
  ok(COMPUTERS.every((c) => same(answerOf(c, "x:1", { yes: 60, no: 40 }, 200, 200), answerOf(c, "x:1", { yes: 60, no: 40 }, 200, 200))), "the same question gets the same answer");
};

(async () => {
  if (!fs.existsSync(path.join(DIR, "index.html"))) throw new Error(`nothing built in ${DIR}: node scripts/play/build.js`);
  for (const part of PARTS) {
    if (!RUN[part]) throw new Error(`no part called ${part}`);
    const [p, f, t] = [passed, failed, Date.now()];
    console.log(`${part}:`);
    await RUN[part]();
    console.log(`  ${passed - p} right${failed - f ? `, ${failed - f} WRONG` : ""} (${Math.round((Date.now() - t) / 1000)} s)`);
  }
  console.log(failed ? `\n${failed} WRONG of ${passed + failed}` : `\nall ${passed} right`);
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
