/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only: a word taken back in a game's Watch along (BACKLOG 943), on two phones:
//   1  said, and heard on the other; yours alone has "Take it back"; tapped, it's gone here at once and from the other within a poll
//   2  said with no signal and taken back before there's one: it never gets there
//   3  said, its answer lost on the way (the server has it, the phone doesn't know): taken back, it's gone from everybody's
//   4  nobody takes back somebody else's, but the couch's owner
//
//   BASE=http://127.0.0.1:3152 node scripts/dev-test/check-game-talk-back.js --event=401873140 [--league=football/nfl] [--says=zt_nd_riley] [--hears=zt_nd_alex] [--other=kit] [--out=<dir>]
// Needs a server (page-here.js, a package) where those three share a couch, `hears` its owner, and that game's on, live or replayed (sport-live-fixture.js).
// What it says it takes back. Password: --pass (the fixtures').
const fs = require("fs");
const path = require("path");
const { open, api, BASE } = require("./browser");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [LEAGUE, EVENT, PASS, OUT] = [arg("league", "football/nfl"), arg("event"), arg("pass", "zt-pass-12345"), arg("out", ".ui-atlas/game-talk-back")];
if (!EVENT) throw new Error("--event=<the game's id>");
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more ? `  (${String(more).replace(/\s+/g, " ").slice(0, 200)})` : ""}`));

(async () => {
  const phones = [];
  const into = async (user) => {
    const b = await open({ user, pass: PASS, width: 412, height: 760, worker: false });
    phones.push(b);
    b.page.setDefaultTimeout(20000);
    await b.page.goto(`${BASE}/league/${LEAGUE}/week?page=live&league=${encodeURIComponent(LEAGUE)}&event=${EVENT}&go=live`, { waitUntil: "domcontentloaded" });
    const [chat, ask, back] = [b.page.locator("[data-sport-chat-input]"), b.page.locator('[data-watch-other="live"]'), b.page.getByRole("button", { name: /carry on live/i })];
    await chat.or(ask).or(back).first().waitFor({ timeout: 60000 });
    if (await back.count()) await back.click();
    else if (await ask.count()) {
      await ask.click({ timeout: 4000 }).catch(() => {});
      await b.page.locator("[data-watch-show]").click({ timeout: 2500 }).catch(() => {});
    }
    await chat.waitFor({ timeout: 30000 });
    await b.page.waitForTimeout(1200);
    return b.page;
  };
  const says = await into(arg("says", "zt_nd_riley"));
  const hears = await into(arg("hears", "zt_nd_alex"));
  const stamp = Date.now().toString(36);
  const line = (p, words) => p.locator("[data-talk-person]").filter({ hasText: words });
  const say = async (words) => {
    await says.locator("[data-sport-chat-input]").fill(words);
    await says.locator("[data-sport-chat-input]").press("Enter");
  };
  const there = (p, words, ms = 15000) => line(p, words).first().waitFor({ timeout: ms }).then(() => true, () => false);
  const gone = (p, words, ms = 15000) => p.waitForFunction((w) => !document.querySelector("[data-talk]")?.innerText.includes(w), words, { timeout: ms }).then(() => true, () => false);
  try {
    // 1. Said, heard, taken back.
    const one = `One for the pie ${stamp}`;
    await say(one);
    ok(await there(hears, one), "1. said, and heard on the other phone");
    await says.screenshot({ path: path.join(OUT, "1-said.png") });
    ok((await line(says, one).locator("[data-take-back]").count()) === 1 && !(await line(hears, one).locator("[data-take-back]").count()), "1. yours has Take it back; nobody else's does");
    let t = Date.now();
    await line(says, one).locator("[data-take-back]").click();
    ok(await gone(says, one, 1500), "1. gone here at once", `${Date.now() - t} ms`);
    ok(await gone(hears, one), "1. gone from the other within a poll", `${((Date.now() - t) / 1000).toFixed(1)} s`);
    await says.waitForTimeout(6000);
    ok(await gone(says, one, 200), "1. and it doesn't come back");

    // 2. With no signal.
    const two = `Two with no signal ${stamp}`;
    await says.context().setOffline(true);
    await say(two);
    ok(await there(says, two, 5000), "2. said with no signal, it's there to see");
    await says.screenshot({ path: path.join(OUT, "2-no-signal.png") });
    await line(says, two).locator("[data-take-back]").click();
    ok(await gone(says, two, 1500), "2. taken back before there's one, it's gone");
    await says.context().setOffline(false);
    ok(!(await there(hears, two, 14000)), "2. and it never got there");
    ok((await says.locator("[data-sport-chat-input]").inputValue()) === "", "2. nor is it put back in the box");

    // 3. In, and its answer lost.
    const three = `Three, its answer lost ${stamp}`;
    const lost = [];
    const room = /\/api\/sports\/league\/chat\?/;
    await says.context().route(room, async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      await r.fetch().catch(() => null);
      lost.push(Date.now());
      return r.abort("connectionreset");
    });
    await say(three);
    ok(await there(hears, three), "3. the server has it, and the other phone hears it", `${lost.length} answers lost in ${((lost.at(-1) - lost[0]) / 1000).toFixed(1)} s`);
    ok((await line(says, three).locator("[data-take-back]").count()) >= 1, "3. here it can be taken back, sent or not");
    await line(says, three).locator("[data-take-back]").first().click();
    await says.context().unroute(room);
    ok(await gone(hears, three, 30000), "3. taken back, it's gone from the other");
    ok(await gone(says, three, 8000), "3. and from here");

    // 4. Somebody else's.
    const four = `Four, not yours ${stamp}`;
    await say(four);
    await there(hears, four);
    const other = await api({ user: arg("other", "kit"), pass: PASS });
    const couch = await says.evaluate(async () => (await (await fetch("/api/me/home")).json()).couches[0].id);
    const q = `league=${encodeURIComponent(LEAGUE)}&couch=${couch}`;
    const { body } = await other.call("GET", `/api/sports/league/chat?${q}`);
    const id = body.messages.find((m) => m.text === four)?.id;
    const no = await other.call("DELETE", `/api/sports/league/chat/${id}?${q}`);
    // (Holding the score, somebody isn't shown it at all: then there's no such message for them.)
    ok([403, 404].includes(no.status), "4. nobody takes back somebody else's", `${no.status} ${no.body?.error ?? ""}`);
    await other.call("DELETE", `/api/sports/league/chat/${id}?${q}&sent=1`);
    ok(await there(says, four, 3000) && (await line(hears, four).count()) === 1, "4. ...by the phone's own way either");
    await line(says, four).locator("[data-take-back]").click();
    await gone(hears, four);
    for (const [i, x] of phones.entries()) ok(!x.errors?.filter((e) => !/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_RESET|Failed to load resource/.test(e)).length, `phone ${i + 1}: no page error`, x.errors?.join(" | "));
  } finally {
    for (const x of phones) await x.close();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error("STOPPED", e.message.slice(0, 500));
  process.exit(1);
});
