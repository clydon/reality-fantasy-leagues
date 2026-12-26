// "Will we see it?"'s questions to ChatGPT and their answers home (src/lib/game/formats/story-codes.js; docs/PLAN-story-games.md). The replies read here are real ones (2026-12-26), their codes and all.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the formats */
const test = require("node:test");
const assert = require("node:assert/strict");
const { makeSee, makeOne, makeFive, storyQuestion } = require("../src/lib/game/formats/story-codes.js");
const { readAnswer } = require("../src/lib/game/formats/answer-codes.js");

const seeded = (n = 11) => () => ((n = (n * 16807) % 2147483647), n / 2147483647);
/** A book as it was when a reply came: its run, the address picked, and each question's code. */
const was = (run, found, codes, why = true) => ({ see: "all", why, run, people: [], others: [], anchors: [{ code: found, who: [] }, { code: "NONE9", who: null }], questions: codes.split(" ").map((c) => ({ key: c.toLowerCase(), of: "episode", as: "answer", text: "x", code: c })) });
const letters = (r) => Object.values(r.episode).map((x) => ({ yes: "y", no: "n", unknown: "u" })[x]).join("");

test("a whole one, with why", () => {
  const book = was("XGZ2TH", "NRVQJ", "JK QG XH GW NW FB PQ CD");
  const r = readAnswer(book, "https://www.gameyourshow.com/?r=XGZ2TH-NRVQJ&a=EP_JKy,QGn,XHy,GWu,NWy,FBU,PQy,CDn&w=JK_Mike_stands_up_to_Troy_at_Will_memorial.QG_Steve_does_not_apologize_to_Nancy.XH_Lonnie_appears_at_the_end.NW_Shepard_enters_the_other_side_and_is_lost.PQ_Eleven_uses_powers_to_make_Troy_pee_himself.CD_Joyce_does_not_burn_the_house_down");
  assert.equal(r.ok, true);
  assert.equal(letters(r), "ynyuyuyn", "a letter in capitals too");
  assert.equal(r.why.qg, "Steve does not apologize to Nancy");
  assert.equal(r.why.gw, undefined, "none for one it couldn't tell");
});
test("with no EP_ before the answers, and with a stray space in the middle", () => {
  const a = readAnswer(was("2H9VP4", "N8SJK", "BT XW XH DR XR HQ NF CX"), "https://www.gameyourshow.com/?r=2H9VP4-N8SJK&a=BTy,XWy,XHu,DRy,XRu,HQn,NFp,CXu&w=BT_harry_gets_his_wand.XW_his_scar_hurts_when_snape_stares.");
  assert.equal(letters(a), "yyuyunuu", "a p isn't an answer here: it's only still open");
  assert.equal(a.why.bt, "harry gets his wand");
  const b = readAnswer(was("ZZFMWW", "PG63D", "XP RC ST NH ZH XV GG GV"), "Checked Episode 6.\n\nPlain text\nhttps://www.gameyourshow.com/?r=ZZFMWW-PG63D&a=EP_XPy,RCn,STn,NHy,ZH u,XVu,GGn,GVy&w=XP_dr_cox_calls_jd_violet.RC_janitor_helps_marco_tease_turk");
  assert.deepEqual([b.ok, letters(b)], [true, "ynnyuuny"]);
});
test("cut short, what came counts and the rest is still open; nothing at all is asked again; another ask's isn't ours", () => {
  const book = was("ZZFMWW", "PG63D", "XP RC ST NH");
  assert.equal(letters(readAnswer(book, "?r=ZZFMWW-PG63D&a=XPy,RCn")), "ynuu");
  assert.equal(readAnswer(book, "?r=ZZFMWW-PG63D").refused, "part");
  assert.equal(readAnswer(book, "?r=ZZFMWW-NONE9").found, false);
  assert.equal(readAnswer(book, "?r=AAAAAA-PG63D&a=XPy").refused, "not-ours");
  assert.equal(readAnswer(book, "").ok, false);
});
test("one alone: three whole addresses, one picked, nothing to write", () => {
  const book = makeOne({ item: { id: "q1", text: "Does Turk ask for food?" }, rand: seeded() });
  const q = storyQuestion(book, { show: "Scrubs", season: 3, episode: 6, origin: "https://x.test/r" });
  const addresses = [...q.matchAll(/https:\/\/x\.test\/r\/\?r=[A-Z0-9]+-[A-Z0-9]+/g)].map((m) => m[0]);
  assert.equal(new Set(addresses).size, 3);
  assert.deepEqual(addresses.map((a) => readAnswer(book, a).episode.q1), ["yes", "no", "unknown"]);
  assert.equal(new Set([...q.matchAll(/\[([^\]]+)\]\(/g)].map((m) => m[1])).size, 1, "the link reads the same whichever it is, so the reply gives nothing away");
});
test("the five, as they came, and a name's full stops are the page's to put back", () => {
  const book = makeFive({ rand: seeded(5) });
  const r = readAnswer(book, `[Tap](https://x/?r=${book.run}-${book.anchors[0].code}&q=Does_JD_have_a_daydream.Does_Dr_Cox_give_JD_a_nickname.Does_the_Janitor_play_a_prank_on_JD.Does_Turk_mention_food.Does_Dr_Kelso_eat_a_muffin)`);
  assert.deepEqual(r.episode.five, ["Does JD have a daydream", "Does Dr Cox give JD a nickname", "Does the Janitor play a prank on JD", "Does Turk mention food", "Does Dr Kelso eat a muffin"]);
  assert.equal(readAnswer(book, `?r=${book.run}-${book.anchors[0].code}`).refused, "part");
});
test("what it's told: why only where it's asked for; nothing about a later episode; the book only where it's wanted", () => {
  const o = { show: "Zt", season: 1, episode: 4, origin: "https://x.test/r" };
  const all = (why) => storyQuestion(makeSee({ items: [{ id: "a", text: "Does it rain?" }, { id: "b", text: "Does  Ann   run?" }], why, rand: seeded() }), o);
  assert.match(all(true), /&w=/);
  assert.doesNotMatch(all(false), /&w=|what happened in eight words/);
  assert.match(all(false), /ONLY episode 4/);
  assert.match(all(false), /= Does Ann run\?/);
  const five = (more) => storyQuestion(makeFive({ rand: seeded() }), { ...o, who: ["Ann", "Bo"], ...more });
  assert.match(five({ aired: true }), /Do NOT read about episode 4/);
  assert.match(five({ aired: false }), /nobody knows/);
  assert.match(five({ book: true }), /you may use what is in it/);
  assert.match(five({ book: false }), /ask nothing you only know from the book/);
  assert.doesNotMatch(five({ book: null }), /book/);
  assert.match(five({ had: ["Does Ann run?"] }), /asked these lately.*Does Ann run\?/);
  assert.match(storyQuestion(makeSee({ items: [{ id: "a", text: "Does it rain?" }] , rand: seeded() }), { ...o, plain: true }), /as a line of code, not a link/);
});
