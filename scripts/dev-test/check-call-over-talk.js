/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
// Dev-only: a friend's call and the talk under it, on three phones watching the same football game live (December 24's real game found all four):
//   1  somebody says a word in the talk and the cursor stays in the box: the call still slides out, once no key has gone down for a moment; a letter typed
//      while it's out puts it away, and it's back once the box is empty again
//   2  the phone's keyboard goes away and leaves the cursor (Android's Back): the box is let go of
//   3  opened from its line in the talk, it's asked in one place: the card at the top, nothing sliding out under it
//   4  before you're in it, the count is who's in it, the same on the card and on the one that slides out
//   5  one of four answers can be changed for "another", never "the other one"
//   6  a call that's come out reads so in the talk of somebody on their own clock too, as it does live (the third phone's, where it's on one; looked at
//      whenever the couch has a call that's settled)
//
//   BASE=http://127.0.0.1:3152 node scripts/dev-test/check-call-over-talk.js --event=401873140 [--league=football/nfl] [--people=zt_nd_alex,zt_nd_riley,kit] [--out=<dir>]
// Needs a server (page-here.js, a package, `next dev`) where those three share a couch and that game's on, live or replayed (sport-live-fixture.js). The
// second of them makes a call and answers it, and it's deleted at the end; what's said in the talk stays. Password: --pass (the fixtures').
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const args = process.argv.slice(2);
const arg = (k, d = "") => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [LEAGUE, EVENT, PASS, OUT] = [arg("league", "football/nfl"), arg("event"), arg("pass", "zt-pass-12345"), arg("out", ".ui-atlas/call-over-talk")];
const PEOPLE = arg("people", "zt_nd_alex,zt_nd_riley,kit").split(",");
if (!EVENT) throw new Error("--event=<the game's id>");
fs.mkdirSync(OUT, { recursive: true });
let bad = 0;
const ok = (yes, what, more = "") => (yes || bad++, console.log(`${yes ? "PASS" : "FAIL"}  ${what}${more ? `  (${String(more).replace(/\s+/g, " ").slice(0, 200)})` : ""}`));
const PLATE = "[data-mid-plate] [data-mid-ask]";
const words = (l) => l.innerText({ timeout: 2000 }).then((t) => t.replace(/\s+/g, " ").trim(), () => "");

(async () => {
  const phones = [];
  for (const user of PEOPLE) {
    const b = await open({ user, pass: PASS, width: 412, height: 760, keep: false });
    b.page.setDefaultTimeout(20000);
    await b.page.goto(`${BASE}/league/${LEAGUE}/week?page=live&league=${encodeURIComponent(LEAGUE)}&event=${EVENT}&go=live`, { waitUntil: "domcontentloaded" });
    const [chat, ask] = [b.page.locator("[data-sport-chat-input]"), b.page.locator('[data-watch-other="live"]')];
    await chat.or(ask).first().waitFor({ timeout: 60000 });
    if (await ask.count()) {
      // (`go=live` may have taken it there already.)
      await ask.click({ timeout: 4000 }).catch(() => {});
      await b.page.locator("[data-watch-show]").click({ timeout: 2500 }).catch(() => {});
      await chat.waitFor({ timeout: 30000 });
    }
    await b.page.waitForTimeout(1500);
    phones.push(b);
  }
  const [a, b, c] = phones.map((x) => x.page);
  let made = null;
  b.on("response", async (r) => {
    if (/\/api\/sports\/start\b/.test(r.url()) && r.ok()) made = { id: (await r.json().catch(() => null))?.leagueId, couch: new URL(r.url()).searchParams.get("couch") };
  });
  const shot = (p, name) => p.screenshot({ path: path.join(OUT, `${name}.png`) }).catch(() => {});
  try {
    // One word from the first, the cursor left where it was.
    const box = a.locator("[data-sport-chat-input]");
    await box.click();
    await a.keyboard.type("Here we go", { delay: 30 });
    await a.keyboard.press("Enter");
    await a.waitForTimeout(400);
    const left = await box.evaluate((e) => ({ focused: document.activeElement === e, on: document.activeElement?.tagName, value: e.value }));
    ok(left.focused && !left.value, "a word said, and the cursor's still in the box", JSON.stringify(left));

    // The second makes a call with four answers and answers it.
    await b.getByLabel("Make a game on this").first().click();
    const four = b.locator("[data-best-call] button").filter({ hasText: /^Punt/ }).first();
    await b.locator("[data-best-call]").waitFor({ timeout: 15000 }).catch(() => {});
    // Dealt best first: the next one, till it's how the next drive ends.
    for (let i = 0; i < 6 && !(await four.isVisible().catch(() => false)); i++) {
      await b.locator("[data-best-another]").click({ timeout: 3000 }).catch(() => {});
      await b.waitForTimeout(700);
    }
    // Between drives it's dealt; in one it isn't, and a call between two does for everything but the fourth answer's words.
    const more = await four.isVisible().catch(() => false);
    if (!more) console.log("SKIP  5: no call with four answers is dealt in the middle of a drive");
    await (more ? four : b.locator("[data-best-call] button[data-mid-answer], [data-best-call] [role=group] button").first()).click();
    const t0 = Date.now();

    await a.locator(PLATE).waitFor({ timeout: 60000 }).catch(() => {});
    const out = await words(a.locator(PLATE));
    ok(!!out, "1. the call slides out over the talk, the cursor in the box or not", `${((Date.now() - t0) / 1000).toFixed(0)} s: ${out}`);
    ok(/has answered\. You'll see it once you do/.test(out), "4. ...and says who's in it", out);
    await shot(a, "1-out-with-cursor");
    // A letter, and it goes; the box emptied, and it's back.
    await box.focus();
    await a.keyboard.type("Wa");
    await a.waitForTimeout(900);
    ok((await a.locator(PLATE).count()) === 0, "1. a letter typed puts it away");
    await a.keyboard.press("Backspace");
    await a.keyboard.press("Backspace");
    await a.waitForTimeout(1500);
    ok((await a.locator(PLATE).count()) === 0, "1. and it waits a moment after the last key");
    await a.locator(PLATE).waitFor({ timeout: 9000 }).catch(() => {});
    ok((await a.locator(PLATE).count()) === 1, "1. then it's back, the box empty");
    // Answered there: one of four.
    await a.locator(`${PLATE} [data-mid-answer]`).first().click();
    await a.waitForTimeout(500);
    const mine = await words(a.locator(PLATE));
    ok(more ? /Tap another to change it/.test(mine) && !/the other/.test(mine) : /Tap the other one to change it/.test(mine), more ? "5. one of four can be changed for another" : "yours can be changed: the other one, of two", mine);
    await shot(a, "5-another");
    await a.waitForTimeout(5000);

    // The keyboard up, as a phone's is: the screen's visible height goes with it. Then Back: the height returns, the cursor stays.
    await box.click();
    await a.setViewportSize({ width: 412, height: 460 });
    await a.waitForTimeout(500);
    ok(await box.evaluate((e) => document.activeElement === e), "2. the keyboard up, the cursor in the box");
    await a.setViewportSize({ width: 412, height: 760 });
    await a.waitForTimeout(900);
    ok(await box.evaluate((e) => document.activeElement !== e), "2. the keyboard gone, the box is let go of");
    // The same where only the visible part shrinks (Chrome's own way on Android): the page keeps its height, visualViewport loses the keyboard's.
    await box.click();
    const vv = (h) => a.evaluate((height) => (Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => height }), window.visualViewport.dispatchEvent(new Event("resize"))), h);
    await vv(470);
    await a.waitForTimeout(400);
    await vv(420);
    await a.waitForTimeout(500);
    ok(await box.evaluate((e) => document.activeElement === e), "2. one keyboard for another isn't gone");
    await vv(760);
    await a.waitForTimeout(700);
    ok(await box.evaluate((e) => document.activeElement !== e), "2. gone from under a page that kept its height, the box is let go of too");
    await a.evaluate(() => delete window.visualViewport.height);

    // The third opens it from its line in the talk.
    // (On a clock of their own it comes at their moment: a few minutes' wait at most.)
    const id = made?.id;
    const line = c.locator(`[data-call-chat-line="${id}"]`);
    await line.waitFor({ timeout: 180000 });
    await line.click();
    await c.waitForTimeout(1200);
    const card = c.locator(`[data-strip-call="${id}"]`);
    const said = await words(card);
    ok(/ in · one tap/.test(said) && !/\b0 in\b/.test(said), "4. the card at the top counts who's in it", said);
    let twice = 0;
    for (let i = 0; i < 24; i++) {
      twice += await c.locator(PLATE).count();
      await c.waitForTimeout(250);
    }
    ok(twice === 0, "3. and it's asked in that one place, for six seconds", twice ? `it slid out too, ${twice} of 24 looks` : "");
    await shot(c, "3-one-place");
    await card.locator("[data-call-option]").first().click();
    await c.waitForTimeout(2500);
    ok(/ in · change it until it closes/.test(await words(card)), "answered there, it counts them and you", await words(card));
    ok((await c.locator(PLATE).count()) === 0, "3. nothing asks again under it");
    await shot(c, "3-answered");
    // Calls that came out earlier tonight, live and on the third's phone.
    const states = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-call-chat-line]")].map((e) => [e.dataset.callChatLine, [e.dataset.callState ?? e.querySelector("[data-call-state]")?.dataset.callState, e.innerText.replace(/\s+/g, " ")]])));
    const [live, theirs] = [await states(b), await states(c)];
    const past = Object.entries(live).filter(([k, [state]]) => state === "settled" && theirs[k]);
    if (!past.length) console.log("SKIP  6: no call has come out yet tonight");
    for (const [k, [, words]] of past) ok(theirs[k][0] === "settled", "6. a call that's come out reads so on the third's phone", `live: ${words} | theirs: ${theirs[k][1]}`);
    for (const [i, x] of phones.entries()) ok(!x.errors?.length, `${PEOPLE[i]}: no page error`, x.errors?.join(" | "));
  } finally {
    if (made?.id) await b.evaluate(({ id, couch }) => fetch(`/api/sports/calls?couch=${couch}&call=${id}`, { method: "DELETE" }), made).catch(() => {});
    for (const x of phones) await x.close();
  }
  console.log(bad ? `${bad} wrong` : "all right");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error("STOPPED", e.message.slice(0, 600));
  process.exit(1);
});
