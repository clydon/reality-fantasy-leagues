// Dev-only check for Start a game (docs/design-round/game-board-shape.md; src/new/start/; the catalog src/lib/game/start-gallery; the server's src/lib/server/start-spec.ts), against the dev server, on
// new-fixture.js's couch (alex, riley, jordan, sam on ZT Survivor 51's three linked games; results through Episode 5; Episode 6
// three days out) with the stand-in bot (fake-bot.js, by the x-gys-bot header): no real bot is asked.
//   API:
//   - the page (GET /start?wizard=1): the ctx and pack the sheet checks on, the couch's 4, the cast as alex has seen it (no exit
//     past alex's mark), asks left, who Start tells (the three who play there);
//   - Start from a spec: a catalog game (Fantasy League with a captain, built by the catalog's own change) checked again and made,
//     alex its Commissioner, linked into the couch's group, its spec as built, a line in Recent changes; the couch told only after
//     the 10-second hold; Undo inside the hold takes it back (deleted, restorable) and nobody hears; Undo too late, or someone
//     else's, is refused; a game in stages (the redraft) made with a league for each stage; refusals (a start the listing doesn't
//     have, a spec our check refuses, someone not on the couch); a game in stages with a computer player seated in each stage (E1e); computer
//     players answering a Prediction sheet (at once Together; at your own pace, each week as alex reveals the one before, never past
//     the game: E1b), answering a boot order and staking the Bank game's (E1b), playing Bingo and Weekly Calls (E1c);
//   - Play it again's page: `again` gives the old game's rules (`againSpec`, its dates left out);
//   - a moment added for research from our AI's offer (added-moments: what Describe's "Add it for research" calls), read back
//     on the page and scored by a game built with it.
//   In a real browser at --width (390 by default), as jordan (src/new/start/): a face tapped is the pick and the start, and Undo takes it back; one set up first, with a name and a bot, left on
//   the wall to pick up again, and started; saved and taken off; words made into a game by the stand-in, left and come back to, and what's said when there's none; your own question; Make it a
//   game chained. No page errors. (check-start-wall.js looks at the wall itself.)
//
//   npm run dev  (or node scripts/lane.js dev; in another terminal)
//   node scripts/dev-test/check-start-a-game.js <outDir> [--width=390] [--keep] [--api | --browser]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt rows only; refuses a non-local database. Shares
// new-fixture's zt_nd_ couch with other checks: never run two at once. Screenshots go to <outDir>. Prints PASS/FAIL.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn, BASE } = require("./browser");
const Start = require("./start-page");
const fixture = require("./new-fixture");
const fakeBot = require("./fake-bot");
const B = require("../../tests/fixtures/game-words/bank.js");
const GM = require("../../src/lib/game/start-gallery/index.js");
const G = require("../../src/lib/game/game-spec/index.js");
// What Start a game holds back until it plays (flags.ts, TypeScript: read through jiti, as the other dev checks read .ts).
const FLAGS = require("jiti")(__filename)(path.join(__dirname, "..", "..", "src", "new", "couch", "gallery-bold", "flags.ts"));

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-start-a-game runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-start-a-game.js <outDir> [--width=390] [--keep] [--api | --browser]");
fs.mkdirSync(out, { recursive: true });
const WIDTH = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const KEEP = args.includes("--keep");
const ONLY = args.includes("--api") ? "api" : args.includes("--browser") ? "browser" : null;

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail ? `\n      ${detail}` : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The stand-in's answers: the bank's g01 for its words; a typed change, three new moments; their ratings, one ask.
const g01 = () => B.cases().find((c) => c.id === "g01");
const CREATIVE = ["Cried at camp", "Caught a fish", "Blindsided by a vote flip"];
function answers(prompt, kind) {
  if (kind === "momentsAsk")
    return JSON.stringify(
      CREATIVE.map((label, i) => ({ reliable: i === 1 ? "low" : "medium", why: `Recaps ${i === 1 ? "rarely" : "usually"} say who ${label.toLowerCase()}.`, about: "person", question: `This episode, who ${label.toLowerCase()}?`, label, nearest: [] }))
    );
  if (kind === "momentAsk") return JSON.stringify({ reliable: "medium", why: "Recaps usually say.", about: "person", question: "This episode, who cried?", label: "Cried", nearest: [] });
  if (kind === "gameChange") {
    const spec = JSON.parse((prompt.split("THE GAME SO FAR (a spec):\n")[1] || "{}").split("\n")[0]);
    return JSON.stringify({ game: spec, said: [], assumed: [], ask: [], cantYet: CREATIVE.map((what) => ({ what, why: "The show's research doesn't answer it yet", nearest: null, newMoment: what })), summary: "Three new moments" });
  }
  const at = prompt.indexOf("THEIR WORDS");
  const m = at >= 0 ? prompt.slice(at).match(/"""\n([\s\S]*?)\n"""/) : null;
  const words = m ? m[1] : "";
  // E1d: the same words asking for computer players: the recorded answer with them beside the game.
  const plain = words.endsWith(BOTS_WORDS) ? words.slice(0, -BOTS_WORDS.length) : words;
  const c = B.cases().find((x) => x.words === plain);
  // (The recorded answer is the bot's words around its JSON: the field goes in the JSON as it's written.)
  if (c && plain !== words) return B.answerOf(c).replace('{"draft":1,', '{"draft":1,"bots":{"n":2,"level":"sharp"},');
  return c ? B.answerOf(c) : '{"game":null,"said":[],"assumed":[],"ask":[],"cantYet":[],"summary":"nothing"}';
}
const BOTS_WORDS = " with two computer players";

/** A catalog base's game on the page, from the next episode to the season's end (as the sheet opens it). */
function baseGame(o, id, span) {
  const pg = GM.pageFacts(o.wizard.page, { show: o.label });
  const sp = span || { from: o.from, to: null };
  const spec = GM.baseSpec(GM.baseById(id), sp, pg);
  return { pg, spec: spec ? { ...spec, span: Array.isArray(spec.stages) ? undefined : sp } : null };
}

async function apiHalf(pool, fx, bot) {
  const headers = { "x-gys-bot": bot.url };
  const alex = await signIn({ user: "zt_nd_alex", pass: fixture.PASSWORD, headers });
  const couch = fx.couchId;
  const sid = fx.seasonId;
  const url = `/api/seasons/${sid}/start?couch=${couch}`;

  const r0 = await alex.call("GET", `${url}&wizard=1`);
  const o = r0.body;
  check(r0.status === 200 && o.wizard && o.wizard.page.ctx && o.wizard.page.pack, "the page: the ctx and pack the sheet checks on", JSON.stringify(r0.body).slice(0, 300));
  const pack = o.wizard.page.pack;
  check(pack.couch && pack.couch.people === 4, `...the couch's 4 (${pack.couch && pack.couch.people})`);
  check(pack.cast.length > 0 && pack.cast.every((c) => !c.out || c.out.episode <= 5), "...the cast as alex has seen it (no exit past Episode 5)");
  check(o.wizard.asksLeft === 10 && o.wizard.tells === 3 && o.from === 6 && o.againSpec === null, `...asks left ${o.wizard.asksLeft}, Start tells ${o.wizard.tells}, from Episode ${o.from}, no Play it again`);

  // A catalog game, changed by the catalog's own change.
  const { pg, spec: fantasy } = baseGame(o, "fantasy");
  const v0 = GM.check(fantasy, pg);
  check(v0.ok, `Fantasy League plays here: ${v0.short && v0.short.line}`, JSON.stringify(v0.problems));
  const captained = GM.applyChange(fantasy, "captain", pg);
  const v1 = GM.check(captained, pg);
  check(v1.ok && captained.score && captained.score.captain, `...with a captain: ${v1.short && v1.short.line}`, JSON.stringify(v1.problems));

  // Start from a spec.
  const before = Date.now();
  const st = await alex.call("POST", url, { spec: captained, name: "Fantasy League", tell: true, pace: "live", made: { how: "base", base: "fantasy" } });
  check(st.status === 200 && st.body.leagueId && st.body.holdMs === 10000 && st.body.told === 3, "Start: made, the couch told after a 10-second hold", JSON.stringify(st.body).slice(0, 300));
  const lid = st.body.leagueId;
  const { rows: made } = await pool.query("SELECT l.name, l.group_id, l.state, m.role FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 WHERE l.id = $1", [lid, fx.users.alex]);
  check(made[0] && made[0].role === "commissioner" && made[0].group_id, "...alex its Commissioner, linked into the couch's group");
  const kept = made[0] ? G.specOf(made[0].state.settings) : null;
  check(kept && kept.score && kept.score.captain && kept.get.each === captained.get.each, "...its spec as built (the team's size, the captain)", JSON.stringify(kept && { get: kept.get, score: kept.score }).slice(0, 300));
  const { rows: ch } = await pool.query("SELECT text, detail FROM league_changes WHERE league_id = $1 AND kind = 'game.start'", [lid]).catch(() => ({ rows: [] }));
  check(ch.length === 1 && /zt_nd_alex started/.test(ch[0].text) && ch[0].detail && ch[0].detail.made && ch[0].detail.made.base === "fantasy", `...a line in Recent changes, with the base it came from: "${ch[0] && ch[0].text}"`);
  const told = async (leagueId) => (await pool.query("SELECT count(*)::int AS n FROM notifications WHERE key = $1", [`started:${leagueId}`])).rows[0].n;
  check((await told(lid)) === 0, "...nobody's told inside the hold");

  // Undo inside the hold, on a second game (tonight's Prediction sheet).
  const { spec: sheet } = baseGame(o, "sheet", { from: o.from, to: o.from });
  const st2 = await alex.call("POST", url, { spec: sheet, name: "Prediction sheet", tell: true });
  check(st2.status === 200, "a second game (tonight's)", JSON.stringify(st2.body).slice(0, 200));
  const riley = await signIn({ user: "zt_nd_riley", pass: fixture.PASSWORD, headers });
  const theirs = await riley.call("POST", url, { undo: st2.body.leagueId });
  check(theirs.status === 404, `someone else can't take it back (${theirs.status})`);
  const undo = await alex.call("POST", url, { undo: st2.body.leagueId });
  const { rows: gone } = await pool.query("SELECT deleted_at FROM leagues WHERE id = $1", [st2.body.leagueId]);
  check(undo.status === 200 && gone[0] && gone[0].deleted_at, "Undo inside the hold takes it back (deleted, restorable)", JSON.stringify(undo.body));
  await sleep(Math.max(0, before + 12000 - Date.now()));
  check((await told(lid)) === 3, `after the hold, the three who play there hear (${await told(lid)})`);
  check((await told(st2.body.leagueId)) === 0, "...and nobody hears about the one taken back");
  await pool.query("UPDATE leagues SET created_at = now() - interval '2 minutes' WHERE id = $1", [lid]);
  const late = await alex.call("POST", url, { undo: lid });
  check(late.status === 409, `Undo too late is refused (${late.status}: ${late.body && late.body.error})`);

  // A game in stages: its game and a league for each stage it starts with.
  const { spec: staged } = baseGame(o, "redraft");
  if (staged && GM.check(staged, pg).ok) {
    const st3 = await alex.call("POST", url, { spec: staged, name: "Redraft", tell: false, pace: "live" });
    const { rows: stages } = st3.status === 200 ? await pool.query("SELECT stage_key FROM leagues WHERE stage_of = $1 AND deleted_at IS NULL", [st3.body.leagueId]) : { rows: [] };
    check(st3.status === 200 && stages.length >= 1, `a game in stages is made, with its stage leagues (${st3.status}: ${stages.map((s) => s.stage_key).join(", ") || (st3.body && st3.body.error)})`);
  } else check(false, "the redraft plays on the fixture's season", JSON.stringify(staged && GM.check(staged, pg).problems));

  // Refusals.
  const aired = await alex.call("POST", url, { spec: { ...captained, span: { from: 99, to: null } }, tell: false });
  check(aired.status === 409 || aired.status === 400, `a start the listing doesn't have (${aired.status}: ${aired.body && aired.body.error})`);
  const bad = await alex.call("POST", url, { spec: { ...captained, get: { by: "draft", each: 99, own: "exclusive" } }, tell: false });
  check(bad.status === 409, `a spec our check refuses (${bad.status}: ${bad.body && bad.body.error})`);
  // E1b: computer players answer a Prediction sheet's questions, written as soon as it starts; a Bingo card they don't play yet.
  const bots = await alex.call("POST", url, { spec: sheet, tell: false, bots: 2, level: "sharp" });
  const { rows: botAnswers } = bots.status === 200 ? await pool.query("SELECT player_id, question, episode, answer FROM game_answers WHERE league_id = $1", [bots.body.leagueId]) : { rows: [] };
  const asks = (sheet.ask || []).length;
  check(bots.status === 200 && botAnswers.length === 2 * asks, `computer players on a Prediction sheet: started, their ${2 * asks} answers in at once (${botAnswers.length}: ${botAnswers.map((a) => `${a.question}=${JSON.stringify(a.answer)}`).slice(0, 3).join(", ")})`, JSON.stringify(bots.body).slice(0, 200));
  const { spec: bingo } = baseGame(o, "bingo", { from: o.from, to: o.from });
  // E1c: Bingo and Weekly Calls take computer players (cards dealt by seat and ticked from what's settled; calls guessed), and the
  // season's games read lists them as computer players with a count of their own.
  const bingoBots = await alex.call("POST", url, { spec: bingo, tell: false, bots: 1, pace: "live" });
  check(bingoBots.status === 200, `computer players on a Bingo card: started (${bingoBots.status}: ${bingoBots.body && (bingoBots.body.error || bingoBots.body.name)})`);
  const callsBots = await alex.call("POST", url, { spec: { preset: "weekly-calls", span: { from: o.from, to: null } }, name: "Weekly Calls", tell: false, bots: 2, pace: "live" });
  check(callsBots.status === 200, `computer players in Weekly Calls: started (${callsBots.status}: ${callsBots.body && (callsBots.body.error || callsBots.body.name)})`);
  const read = (await alex.call("GET", `/api/seasons/${sid}/games?couch=${couch}`)).body;
  const rowsOf = (id) => (((read.games || []).find((g) => g.leagueId === id) || {}).table || []);
  const botRows = [...rowsOf(bingoBots.body && bingoBots.body.leagueId), ...rowsOf(callsBots.body && callsBots.body.leagueId)].filter((r) => r.bot);
  check(botRows.length === 3 && botRows.every((r) => !r.userId), `...the games read lists their 3 computer players as such (${botRows.map((r) => r.name).join(", ")})`);
  // E1b's second slice: an order, confidence, chips, pairs and a split they answer, and stakes.
  const orderBots = await alex.call("POST", url, { spec: { ...sheet, ask: [...(sheet.ask || []), { id: "ord", ask: "The order they go", answer: "order", points: 2, asked: "once", pick: 5, within: 2, settle: { by: "results", take: "order" } }] }, name: "Order with a bot", tell: false, bots: 1, pace: "live" });
  const { rows: ordered } = orderBots.status === 200 ? await pool.query("SELECT answer FROM game_answers WHERE league_id = $1 AND question = 'ord'", [orderBots.body.leagueId]) : { rows: [] };
  check(orderBots.status === 200 && ordered.length === 1 && Array.isArray(ordered[0].answer) && ordered[0].answer.length === 5, `computer players on a boot order: started, its five in order at once (${orderBots.status}: ${(orderBots.body && orderBots.body.error) || JSON.stringify(ordered.map((r) => r.answer))})`);
  // E1b's second slice: the Bank game's stakes (each a share of what's left of the bank as it stands) and a ticket of its own answers.
  const { spec: bankSpec } = baseGame(o, "bank");
  const bankBots = bankSpec ? await alex.call("POST", url, { spec: bankSpec, name: "Bank with a bot", tell: false, bots: 1, pace: "live" }) : { status: 0, body: { error: "no Bank game here" } };
  const { rows: banked } = bankBots.status === 200 ? await pool.query("SELECT question, answer FROM game_answers WHERE league_id = $1", [bankBots.body.leagueId]) : { rows: [] };
  const stakes = banked.map((r) => r.answer && r.answer.stake);
  const ticket = (banked.find((r) => r.question === "ticket") || {}).answer;
  check(
    bankBots.status === 200 && banked.length === (bankSpec.ask || []).length && stakes.every((n) => Number.isInteger(n) && n >= 0) && stakes.reduce((a, b) => a + b, 0) <= 500 && ticket && ticket.legs.every((id) => banked.some((r) => r.question === id)),
    `computer players on the Bank game: started, every answer staked within the bank (${stakes.join(" + ")} of 500), the ticket on its own answers (${ticket ? ticket.legs.join(", ") : "none"})`,
    bankBots.body && bankBots.body.error
  );
  // E1e: a game in stages with a computer player: started, and each stage's league seats it as the game's (stages.ts seatStage).
  // (Two each: three each of the thirteen left is one too many for five of you.)
  const stagedFive = staged && { ...staged, stages: staged.stages.map((st) => ({ ...st, game: { ...st.game, get: { ...st.game.get, each: 2 } } })) };
  const stagedBots = staged ? await alex.call("POST", url, { spec: stagedFive, name: "Redraft with a computer player", tell: false, bots: 1, level: "sharp", pace: "live" }) : { status: 0, body: {} };
  const { rows: stageSeats } = stagedBots.status === 200 ? await pool.query("SELECT stage_key, state FROM leagues WHERE stage_of = $1 AND deleted_at IS NULL", [stagedBots.body.leagueId]) : { rows: [] };
  const seatedIn = stageSeats.filter((r) => (r.state.players || []).some((p) => p.automated && p.botLevel === "sharp"));
  check(stagedBots.status === 200 && stageSeats.length >= 1 && seatedIn.length === stageSeats.length, `computer players on a game in stages: started, seated in each stage at the level chosen, sharp (${seatedIn.length} of ${stageSeats.length}: ${stageSeats.map((r) => r.stage_key).join(", ")})`, stagedBots.body && stagedBots.body.error);
  // E1b's second slice: at your own pace too. Each catches up with whoever reveals first, answering each week (and the week after's,
  // so it's in before anyone opens it) on its own copy before it: Episode 1's at the start, Episode 2's on revealing Episode 1, and
  // nothing past the game's last.
  const ownBots = await alex.call("POST", url, { spec: { ...sheet, span: { from: 1, to: 3 } }, name: "Own pace with a bot", tell: false, bots: 1, pace: "own" });
  const ownRows = async () => (ownBots.status === 200 ? (await pool.query("SELECT question, episode FROM game_answers WHERE league_id = $1 ORDER BY episode, question", [ownBots.body.leagueId])).rows : []);
  const weeks = (rows) => [...new Set(rows.map((r) => r.episode))].join(",");
  const asked = (sheet.ask || []).length;
  const own0 = await ownRows();
  check(ownBots.status === 200 && own0.length === asked && weeks(own0) === "1", `computer players on a Prediction sheet at your own pace: started, Episode 1's ${asked} answers in (${ownBots.status}: ${ownBots.body && ownBots.body.error || `${own0.length} for ${weeks(own0)}`})`);
  const reveals = [];
  for (let i = 0; i < 3 && ownBots.status === 200; i++) {
    const r = await alex.call("POST", `/api/seasons/${sid}/catchup`, { leagueId: ownBots.body.leagueId, couch });
    reveals.push(r.status === 200 ? weeks(await ownRows()) : `${r.status} ${r.body && r.body.error}`);
  }
  const own3 = await ownRows();
  check(reveals.join(" | ") === "1,2 | 1,2,3 | 1,2,3" && own3.length === 3 * asked, `...revealing Episodes 1-3: Episode 2's, then 3's, then nothing past the game (${reveals.join(" | ")}; ${own3.length} answers)`);
  const casey = await signIn({ user: "zt_nd_casey", pass: fixture.PASSWORD, headers });
  const off = await casey.call("POST", url, { spec: captained, tell: false });
  check(off.status === 403 || off.status === 404, `someone not on the couch (${off.status})`);

  // Play it again's page: the old game's rules, its dates left out.
  const back = await alex.call("GET", `${url}&wizard=1&again=${lid}`);
  const as = back.body && back.body.againSpec;
  check(back.status === 200 && as && !as.span && as.score && as.score.captain && back.body.again && back.body.again.leagueId === lid, "Play it again's page: the old game's rules (the captain), its dates left out", JSON.stringify(back.body && { again: back.body.again, as }).slice(0, 300));

  // A moment added for research, from our AI's offer (Describe's "Add it for research"), then scored.
  const wordsUrl = `/api/seasons/${sid}/game-words`;
  const cm = await alex.call("POST", wordsUrl, { couch, change: { spec: captained, game: "Fantasy League", words: "Count crying too" } });
  const offers = (cm.body.result && cm.body.result.offers && cm.body.result.offers.moments) || [];
  check(cm.status === 200 && offers.length === 2, `our AI offers the moments research could answer (${offers.map((m) => m.label).join(", ")})`, JSON.stringify(cm.body).slice(0, 300));
  const add = await alex.call("POST", `/api/seasons/${sid}/added-moments`, { ask: cm.body.id, moment: 0 });
  check(add.status === 200 && add.body.moment && add.body.moment.id, "...one added to the season", JSON.stringify(add.body).slice(0, 200));
  const again = (await alex.call("GET", `${url}&wizard=1`)).body;
  check((again.wizard.page.ctx.moments || []).some((m) => m.id === add.body.moment.id), "the page read again lists it among the moments");
  const pg2 = GM.pageFacts(again.wizard.page, { show: again.label });
  const one = GM.baseSpec(GM.baseById("onemoment") || GM.baseById("fantasy"), { from: again.from, to: null }, pg2, add.body.moment.id);
  const withIt = one && GM.check({ ...one, span: { from: again.from, to: null } }, pg2);
  check(withIt && withIt.ok, `...a game on that one moment plays (${withIt && withIt.short && withIt.short.line})`, JSON.stringify(withIt && withIt.problems));
}

async function browserHalf(pool, fx, bot) {
  const sid = fx.seasonId;
  const { page, close, errors } = await open({ user: "zt_nd_jordan", pass: fixture.PASSWORD, width: WIDTH, height: 844, motion: "off", headers: { "x-gys-bot": bot.url }, patient: true }); // (taps wait as a person does: browser.js)
  page.setDefaultTimeout(30000);
  const shot = (n) => page.screenshot({ path: path.join(out, `${WIDTH}-${n}.png`) });
  const wide = async (where) => check((await page.evaluate(() => document.documentElement.scrollWidth)) <= WIDTH, `${where}: nothing wider than the screen`);
  const tap = async (sel) => ((el) => el.scrollIntoViewIfNeeded().then(() => el.click()))(page.locator(sel).first());
  const toast = () => page.locator("[data-toast]").innerText().catch(() => "");
  const leagues = async () => (await pool.query("SELECT id, name, state FROM leagues WHERE created_by = $1 AND deleted_at IS NULL ORDER BY created_at", [fx.users.jordan])).rows;
  const wall = async () => {
    await page.goto(`${BASE}/show/${sid}/games`);
    await page.waitForTimeout(1500);
    await require("./show-tab").start(page);
    await Start.up(page);
  };
  const undone = async () => {
    await page.waitForTimeout(700); // (An Undo takes no tap in its first half second.)
    await Start.undo(page);
    await page.waitForFunction(() => /taken back/.test(document.querySelector("[data-toast]")?.textContent || ""), null, { timeout: 15000 }).catch(() => {});
  };

  // One tap: the face is the pick and the start.
  await wall();
  const n0 = (await leagues()).length;
  await Start.pick(page, "out", { long: "next" });
  await shot("01-one-tap");
  await wide("the page of the one that's tapped");
  const face = await page.locator("[data-tap]").first().getAttribute("data-tap");
  await Start.tap(page, face);
  await page.waitForURL(/\/game\//);
  const made = (await leagues()).at(-1);
  check((await leagues()).length === n0 + 1 && JSON.stringify(made.state).includes(face), `a face tapped starts the game with them picked (${made?.name}, ${face})`);
  check(/your pick/.test(await toast()), "...said, with Undo", await toast());
  await shot("02-started");
  await undone();
  check((await leagues()).length === n0 && !/\/game\//.test(page.url()), "Undo takes it back, and off its page", page.url());

  // Set up first: a name of its own, bots beside you, and left half set.
  await wall();
  await Start.pick(page, "pool", { long: "next" });
  await tap("[data-one-name]");
  await page.locator("[data-name-it] input").fill("Sunday pool");
  await page.locator("[data-name-it] button[type=submit]").click();
  await tap('[data-one-page] [data-extra="bot"]');
  check(/Sunday pool/i.test(await page.locator("[data-one]").innerText()), "its name, changed from the pencil");
  await Start.back(page);
  await page.locator('[data-also="resume"]').waitFor();
  check(/Sunday pool/.test(await page.locator('[data-also="resume"]').innerText()), "back on the wall, it's there to pick up again");
  await tap('[data-also="resume"]');
  await page.locator(Start.ONE).last().waitFor();
  check((await Start.game(page)).bots?.n === 1, "...as it was left, its bot with it");
  await shot("03-set-up");
  await Start.begin(page);
  await page.waitForURL(/\/game\//);
  const own = (await leagues()).at(-1);
  check(own.name === "Sunday pool" && own.state.players.some((x) => x.automated), "Start it: by that name as they wrote it, no episode put on it, with a bot in it", own.name);
  await undone();

  // Saved, on the wall by its name, and off again; a browser's older saves move up once.
  const savedRows = async () => (await pool.query("SELECT key, base, name, length FROM saved_games WHERE user_id = $1 ORDER BY created_at", [fx.users.jordan])).rows;
  await pool.query("DELETE FROM saved_games WHERE user_id = $1", [fx.users.jordan]);
  await wall();
  await Start.pick(page, "pool", { long: "next" });
  await tap("[data-tail=save]");
  await page.locator('[data-tail=save][aria-pressed="true"]').waitFor().catch(() => {});
  let rows = await savedRows();
  check(rows.length === 1 && rows[0].base === "pool" && rows[0].length === "one", "the heart saves it on the account", JSON.stringify(rows));
  await wall();
  check((await page.locator('[data-shelf="saved"] [data-kind]').count()) === 1, "...a cover under Saved");
  await tap('[data-shelf="saved"] [data-kind]');
  await page.locator(Start.ONE).last().waitFor();
  const again = await Start.game(page);
  check(again.span.from === again.span.to, "...opened for as long as it was saved for", JSON.stringify(again.span));
  await tap("[data-tail=save]");
  await page.locator('[data-tail=save][aria-pressed="false"]').waitFor().catch(() => {});
  check((await savedRows()).length === 0, "...and the heart again takes it off");

  // Their words, made into a game: the wait, then its own page.
  const words = async (w) => {
    await wall();
    await page.locator("[data-find]").fill(w);
    await tap("[data-make-it]");
  };
  await pool.query("DELETE FROM game_word_asks WHERE user_id = $1", [fx.users.jordan]);
  bot.delayMs = 2500;
  await words(g01().words);
  await page.locator("[data-words-page=wait]").waitFor();
  await shot("04-wait");
  await page.locator(Start.ONE).last().waitFor({ timeout: 40000 });
  check((await page.locator("[data-one]").innerText()).includes(g01().words.slice(0, 24)), "words typed and made: its own page, with the words under its name");
  await shot("05-from-words");
  await wide("the game made from words");
  const n1 = (await leagues()).length;
  await Start.begin(page);
  await page.waitForURL(/\/game\//);
  check((await leagues()).length === n1 + 1, "...and Start it makes it");
  await undone();
  await words(g01().words + BOTS_WORDS);
  await page.locator(Start.ONE).last().waitFor({ timeout: 40000 });
  check((await Start.game(page)).bots?.n === 2, "words that ask for two bots: they're in it");

  // Left while it's being made: a toast when it's in, and that opens it.
  await words(g01().words);
  await page.locator("[data-words-page=wait]").waitFor();
  const at = await page.locator("[data-start-back]").last().boundingBox();
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2); // (A bare tap: a patient one waits for the page's reads, and the ask is one.)
  const seeIt = page.locator('[data-toast] button:has-text("See it")');
  await seeIt.waitFor({ timeout: 40000 }).catch(() => {});
  check((await seeIt.count()) === 1, "left while it's being made: said when it's in");
  await page.waitForTimeout(700);
  await seeIt.click().catch(() => {});
  await page.locator(Start.ONE).last().waitFor().catch(() => {});
  check((await page.locator(Start.ONE).count()) === 1, "...and See it opens its page");
  bot.delayMs = 0;

  // Nobody to read them, no game in them, and today's used: each says so, with the words kept.
  const page2 = () => page.locator("[data-start-frame=words]").innerText().catch(() => "");
  bot.down = true;
  await words("Something new, please");
  await page.locator("[data-words-page=error]").waitFor({ timeout: 30000 }).catch(() => {});
  check(/away/i.test(await page2()) && (await page.locator("[data-words]").inputValue()) === "Something new, please", "our AI away: said, the words kept", await page2());
  await shot("06-away");
  bot.down = false;
  await page.locator("[data-words-go]").click();
  await page.locator("[data-words-page=done]").waitFor({ timeout: 30000 }).catch(() => {});
  check(/another way/i.test(await page2()), "no game in the words: said", await page2());
  await shot("07-no-game");
  await pool.query("INSERT INTO game_word_asks (user_id, season_id, words) SELECT $1, $2, 'filler' FROM generate_series(1, 10)", [fx.users.jordan, sid]);
  await page.locator("[data-words]").fill("Draft 3 each, most points wins");
  await page.locator("[data-words-go]").click();
  await page.waitForFunction(() => /tomorrow/.test(document.querySelector("[data-start-frame=words]")?.textContent || ""), null, { timeout: 30000 }).catch(() => {});
  check(/tomorrow/i.test(await page2()) && (await page.locator("[data-words-near] [data-kind]").count()) > 0, "today's used: said, with the nearest there are", await page2());
  await shot("08-used");
  await pool.query("DELETE FROM game_word_asks WHERE user_id = $1 AND words = 'filler'", [fx.users.jordan]);

  // Your own question: nothing to start till it's asked and it's about something our AI looks for.
  await wall();
  await page.locator('[data-kinds] [data-kind="own"]').click();
  await page.locator("[data-own-words]").waitFor();
  check(!!(await Start.off(page)), "your own question can't start till it's asked");
  await page.locator("[data-own-words]").fill("Does somebody win a reward challenge?");
  await tap('[data-lever="own.about"] [data-pick]');
  check(!(await Start.off(page)) && (await page.locator('[data-one-page] [data-cell="asks"]').count()) === 1, "...asked, it's a game like any other, its block under it", await Start.off(page));
  await shot("09-own");

  // Make it a game, chained: a ready show's page hands off to Start a game. (A tab of its own: closing the page is a step back in a tab with a past, onto the page before it, where the app
  // itself always comes to it from the show.)
  const fresh = await page.context().newPage();
  await fresh.goto(`${BASE}/show/${sid}/games?page=make&then=start&couch=${fx.couchId}`);
  await fresh.locator("[data-wall]").first().waitFor({ timeout: 30000 }).catch(() => {});
  check((await fresh.locator("[data-wall]").count()) === 1, "Make it a game, chained: once the show's a game, Start a game opens on it");
  await fresh.close();

  check(errors.length === 0, "no page errors", errors.slice(0, 3).join(" | "));
  await close();
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  const bot = await fakeBot.start({ answer: answers });
  try {
    const fx = await fixture.up(pool);
    if (ONLY !== "browser") await apiHalf(pool, fx, bot);
    // The browser's half on a fresh couch (the API's games and the moment it added gone with the old one).
    if (ONLY !== "api") await browserHalf(pool, ONLY === "browser" ? fx : await fixture.up(pool), bot);
  } catch (e) {
    failures++;
    console.log(`FAIL  crashed: ${e && e.stack}`);
  } finally {
    await bot.close();
    if (!KEEP) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
