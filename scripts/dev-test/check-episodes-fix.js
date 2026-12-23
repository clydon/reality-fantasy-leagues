// The fix on a show's Episodes tab, tapped through at 390 on the real routes with a stand-in bot (docs/PLAN-episodes-tab.md part 2): sent, being
// checked, fixed with what moved, put back; taken back; no change; our bot away, and ChatGPT; by hand; only in one game, and its Undo; a second
// opinion asked and answered; typed and added; no signal; the old doors; told (part 3): Tonight's line, the bell's rows and where they open; two to
// one result, the older waiting for the later; and a swipe to another episode in the middle of one. Everything is as it was at the end (check-result-fixes.js proves the numbers; this is the screens).
//
//   node scripts/dev-test/episodes-lab-world.js up --stage=complete
//   BASE=http://localhost:3031 node scripts/dev-test/check-episodes-fix.js [--only=sent,away] [--shots=.ui-atlas/episodes-tab/fix]
//
// The server on the world's clock (tonight-lab-world.js's header), its bot's address blank. zt people only. Exits 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, finger, BASE } = require("./browser");
const Fake = require("./fake-bot");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const W = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "world.json"), "utf8"));
const C = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "ti", "clock.json"), "utf8"));
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3);
const only = arg("only").split(",").filter(Boolean);
const SHOTS = arg("shots");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 400)})`}`);
};
const [KRISTIN, CRISTIAN, JELLY] = ["Kristin Flickinger", "Cristian Chavez", "Jelly Loblack"];
const card = (name) => `[data-everyone] [data-person="${name}"]`;
const M = (type, n = 8) => `[data-moment^="${n}:${type}"]`;

(async () => {
  const pool = new Pool({ connectionString: DB });
  const bot = await Fake.start();
  const answers = (by, why) => (prompt) => JSON.stringify({ claims: [...prompt.matchAll(/^([A-Z])\. (.+)$/gm)].map(([, id, words]) => ({ id, answer: by[Object.keys(by).find((n) => words.includes(n))] ?? "unknown", why, pages: ["https://insidesurvivor.com/ep8", "https://ew.com/ep8"] })) });
  const people = {};
  const as = async (who) => {
    if (people[who]) return people[who].page;
    const p = await open({ user: `zt_nd_${who}`, pass: "zt-pass-12345", width: 390, height: 844, motion: "reduce", keep: true, patient: true, headers: { "x-gys-bot": bot.url } });
    await p.page.addInitScript((by) => {
      const D = Date;
      window.Date = class extends D {
        constructor(...a) {
          if (a.length) super(...a);
          else super(D.now() + by);
        }
        static now() {
          return D.now() + by;
        }
      };
    }, Date.parse(C.at) - C.set);
    p.page.on("pageerror", (e) => check(false, `${who}: a page error`, e.message));
    people[who] = p;
    return p.page;
  };
  const ep8 = async (page, q = "page=ep8") => {
    // A write's refresh can cut a load short: asked once more.
    const go = () => page.goto(`${BASE}/show/${W.seasonId}/episodes?${q}`, { waitUntil: "load" });
    await go().catch(() => page.waitForTimeout(1500).then(go));
    await page.locator("[data-record]").first().waitFor({ timeout: 60000 });
  };
  const shot = async (page, name) => {
    if (!SHOTS) return;
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
  };
  const up = async (page, sel) => page.locator(sel).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 90));
  const toIdol = async (page, who) => {
    await page.locator(card(who)).click();
    await page.locator(`[data-record-night] ${M("idolPlayed")}`).click();
    await page.locator('[data-moment-sheet="main"]').waitFor();
  };
  const gone = (page, sel) => page.locator(sel).first().waitFor({ state: "detached", timeout: 15000 });
  const stateOf = (page, s, ms = 30000) => page.locator(`[data-lower-third="${s}"]`).waitFor({ timeout: ms });
  const live = async () => JSON.stringify((await pool.query("SELECT id, applied FROM season_decisions WHERE season_id = $1 AND status = 'accepted' ORDER BY id", [W.seasonId])).rows) + JSON.stringify((await pool.query("SELECT league_id, decision_id FROM league_rulings WHERE league_id = ANY($1::uuid[]) ORDER BY 1, 2", [Object.values(W.leagues)])).rows);
  const extra = (on) => pool.query("UPDATE leagues SET deleted_at = CASE WHEN $2 THEN NULL ELSE now() END WHERE settings->>'showId' = $3 AND NOT (id = ANY($1::uuid[]))", [Object.values(W.leagues), on, W.show.slug]);
  const clear = async () => {
    await pool.query("DELETE FROM result_fixes WHERE season_id = $1", [W.seasonId]);
    await pool.query("DELETE FROM result_opinions WHERE season_id = $1", [W.seasonId]);
    await pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[]) AND (key LIKE 'fix:%' OR key LIKE 'opinion:%')", [Object.values(W.users)]);
  };
  const run = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    await clear();
    bot.down = false;
    bot.delayMs = 0;
    const was = await live();
    try {
      await fn();
    } catch (e) {
      check(false, `${name}: ${e.message.split("\n")[0]}`);
      for (const [who, p] of Object.entries(people)) await p.page.screenshot({ path: path.join(SHOTS || ".ui-atlas/episodes-tab", `failed-${name}-${who}.png`) }).catch(() => {});
    }
    const same = (await live()) === was;
    check(same, `${name}: the results are as they were`);
    // One that failed half way never carries into the next.
    if (!same)
      for (const f of (await pool.query("SELECT id FROM result_fixes WHERE season_id = $1 AND state = 'fixed' ORDER BY settled_at DESC", [W.seasonId])).rows)
        await people.alex.page.evaluate(([u, id]) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "overrule", id, to: "back" }) }), [`/api/seasons/${W.seasonId}/fixes?couch=${W.couchId}`, f.id]);
  };
  try {
    await extra(false);
    const alex = await as("alex");

    await run("sent", async () => {
      bot.delayMs = 6000;
      bot.answer = answers({ [KRISTIN]: "no", [CRISTIAN]: "no" }, "Inside Survivor has them playing only a Shot in the Dark.");
      await ep8(alex);
      const before = await alex.locator(`${card(CRISTIAN)} .type-num`).first().textContent();
      await toIdol(alex, KRISTIN);
      await alex.locator('[data-fix="moment"]').click();
      await alex.locator('[data-moment-to="playedShotInTheDark"]').click();
      await alex.locator("[data-twins]").click();
      await alex.locator("[data-moves] table, [data-moves] p").first().waitFor();
      await alex.locator("[data-send-fix]").click();
      await stateOf(alex, "checking");
      await gone(alex, "[data-moment-sheet]");
      await up(alex, card(CRISTIAN));
      const height = await alex.locator(card(CRISTIAN)).evaluate((el) => el.offsetHeight);
      check(await alex.locator(`${card(CRISTIAN)} >> text=Being checked`).count() === 1, "sent: his card says it's being checked");
      check(/Reading/.test(await alex.locator("[data-lower-third]").innerText()), "sent: the lower third says what's being read", await alex.locator("[data-lower-third]").innerText());
      await shot(alex, "p7-checking");
      await stateOf(alex, "fixed");
      await alex.waitForFunction(([sel, was]) => document.querySelector(sel)?.querySelector(".type-num")?.textContent !== was, [card(CRISTIAN), before], { timeout: 15000 });
      // The number moves with the line's leaving, and the line is a beat going.
      await gone(alex, `${card(CRISTIAN)} [data-chip="idolPlayed"]`);
      check(await alex.locator(`${card(CRISTIAN)} [data-chip="idolPlayed"]`).count() === 0, "sent: the wrong line is off his card, and his number moved");
      check((await alex.locator(card(CRISTIAN)).evaluate((el) => el.offsetHeight)) === height, "sent: his card kept its height as it landed");
      await up(alex, card(CRISTIAN));
      await shot(alex, "p8-fixed");
      await alex.locator("[data-third-close]").click();
      await gone(alex, "[data-lower-third]");
      await toIdol(alex, JELLY);
      check(await alex.locator('[data-stands="fixed"]').count() === 0, "sent: Jelly's own idol carries no news of it");
      await alex.keyboard.press("Escape");
      await alex.locator("[data-foot-changes]").click();
      await alex.locator("[data-changes] [data-stands]").waitFor();
      check(/only a Shot in the Dark/.test(await alex.locator("[data-changes]").innerText()), "sent: the episode's changes say why");
      check(await alex.locator("[data-changes] [data-corrected]").count() === 0, "sent: and say it once", await alex.locator("[data-changes]").innerText());
      await shot(alex, "p9-changes");
      await alex.locator("[data-changes] [data-overrule]").click();
      await gone(alex, "[data-changes]");
      await alex.locator(`${card(CRISTIAN)} [data-chip="idolPlayed"]`).waitFor({ timeout: 15000 });
      check(true, "sent: put back, it's there again");
    });

    await run("back", async () => {
      bot.delayMs = 25000;
      bot.answer = answers({ [KRISTIN]: "no" }, "No.");
      const riley = await as("riley");
      await ep8(riley);
      await toIdol(riley, KRISTIN);
      await riley.locator('[data-fix="remove"]').click();
      await riley.locator("[data-send-fix]").click();
      await stateOf(riley, "checking");
      await ep8(alex);
      await stateOf(alex, "checking");
      check(await alex.locator("[data-lower-third] [data-take-back]").count() === 0, "back: only whoever sent it can");
      await riley.locator("[data-lower-third] [data-take-back]").click();
      await gone(riley, "[data-lower-third]");
      check(true, "back: taken back in one tap");
      await riley.waitForTimeout(20000);
    });

    await run("kept", async () => {
      bot.answer = answers({ [KRISTIN]: "yes" }, "Entertainment Weekly says she played it at Tribal Council.");
      await ep8(alex);
      await toIdol(alex, KRISTIN);
      await alex.locator('[data-fix="remove"]').click();
      await alex.locator("[data-send-fix]").click();
      await stateOf(alex, "kept");
      await shot(alex, "s-kept");
      await alex.locator("[data-third-open]").click();
      await alex.locator('[data-stands="kept"]').waitFor();
      await shot(alex, "s-kept-open");
      await alex.locator("[data-overrule]").click();
      await alex.locator('[data-foot-changes]').waitFor();
      await alex.waitForFunction((sel) => !document.querySelector(sel), `${card(KRISTIN)} [data-chip="idolPlayed"]`, { timeout: 15000 });
      check(true, "kept: whoever runs the season fixes it anyway");
      await alex.locator("[data-foot-changes]").click();
      check(/By hand, by you/.test(await alex.locator("[data-changes]").innerText()), "kept: and it says by whom", await alex.locator("[data-changes]").innerText());
      await alex.locator("[data-changes] [data-overrule]").click();
      await alex.locator(`${card(KRISTIN)} [data-chip="idolPlayed"]`).waitFor({ timeout: 15000 });
    });

    await run("away", async () => {
      bot.down = true;
      const sam = await as("sam");
      await ep8(sam);
      await toIdol(sam, KRISTIN);
      await sam.locator('[data-fix="remove"]').click();
      check(await sam.locator("[data-by-hand]").count() === 0, "away: a player has no way to settle it by hand");
      await sam.locator("[data-send-fix]").click();
      await stateOf(sam, "checking");
      await sam.locator("[data-lower-third] >> text=Not checked yet").waitFor({ timeout: 40000 });
      await shot(sam, "s-away");
      await sam.locator("[data-third-open]").click();
      await sam.locator("[data-fix-link]").waitFor();
      await shot(sam, "s-away-open");
      const [tab] = await Promise.all([sam.context().waitForEvent("page"), sam.locator("[data-fix-link]").click()]);
      await tab.waitForURL(/chatgpt/, { timeout: 20000, waitUntil: "commit" }).catch(() => {});
      const code = /b(?:%2F|\/)([\w-]+)/.exec(decodeURIComponent(tab.url()))?.[1];
      await tab.close();
      const q = (await pool.query("SELECT body FROM ai_briefs ORDER BY created_at DESC LIMIT 1")).rows[0].body;
      const go = new URL(/Copy this exactly: (\S+)/.exec(q)[1]);
      const a = /^([A-Z]{2}) = Kristin/m.exec(q)[1];
      check(!!code, "away: ChatGPT opens on the question's page", tab.url());
      await sam.goto(`${BASE}${go.pathname}${go.search}&a=EP_${a}n`, { waitUntil: "load" });
      await sam.locator('[data-record="8"]').waitFor({ timeout: 30000 });
      await stateOf(sam, "fixed");
      check(await sam.locator(`${card(KRISTIN)} [data-chip="idolPlayed"]`).count() === 0, "away: its link brings the answer home to this page, and it's fixed");
      await ep8(alex);
      await alex.locator("[data-foot-changes]").click();
      await alex.locator("[data-changes] [data-overrule]").click();
      await gone(alex, "[data-changes]");
    });

    await run("hand", async () => {
      await ep8(alex);
      await toIdol(alex, KRISTIN);
      await alex.locator('[data-fix="remove"]').click();
      await alex.locator("[data-moves] p").first().waitFor();
      await shot(alex, "h-outcome");
      await alex.locator("[data-by-hand]").click();
      await stateOf(alex, "fixed");
      await gone(alex, `${card(KRISTIN)} [data-chip="idolPlayed"]`);
      check(true, "hand: fixed at once, without a check");
      await alex.locator("[data-foot-changes]").click();
      await alex.locator("[data-changes] [data-overrule]").click();
      await alex.locator(`${card(KRISTIN)} [data-chip="idolPlayed"]`).waitFor({ timeout: 15000 });
    });

    await run("here", async () => {
      await ep8(alex);
      await toIdol(alex, JELLY);
      await alex.locator("[data-only-here]").click();
      await alex.locator('[data-where-game="Lineup League"]').click();
      await alex.locator('[data-fix="remove"]').click();
      await alex.locator("[data-change-here]").click();
      await gone(alex, "[data-moment-sheet]");
      await alex.waitForFunction((sel) => !document.querySelector(sel)?.textContent.match(/\+1/), `${card(JELLY)} [data-chip="idolPlayed"]`, { timeout: 15000 }).catch(() => {});
      await shot(alex, "o-changed");
      await toIdol(alex, JELLY);
      check(/house ruling/i.test(await alex.locator("[data-moment-sheet]").innerText()), "here: the moment says it doesn't count in that game");
      await shot(alex, "o-moment");
      await alex.locator("[data-count-here]").click();
      await gone(alex, "[data-moment-sheet]");
      check((await pool.query("SELECT 1 FROM league_rulings WHERE league_id = $1", [W.leagues.W1])).rowCount === 0, "here: counted again in one tap");
    });

    await run("asked", async () => {
      await ep8(alex);
      await toIdol(alex, KRISTIN);
      await alex.locator("[data-second]").click();
      await alex.locator('[data-ask="Riley"]').click();
      await alex.locator('[data-opinion="Riley"]').waitFor();
      const riley = await as("riley");
      await ep8(riley);
      await riley.locator("[data-asked]").waitFor();
      await shot(riley, "q-asked");
      await riley.locator("[data-asked-open]").click();
      await riley.locator("[data-say-words]").fill("Just a Shot in the Dark");
      await shot(riley, "q-answer");
      await riley.locator('[data-say="no"]').click();
      await gone(riley, "[data-answer]");
      await ep8(alex);
      await toIdol(alex, KRISTIN);
      check(/No\. Just a Shot in the Dark/.test(await alex.locator('[data-opinion="Riley"]').innerText()), "asked: Riley's answer is on the moment", await alex.locator('[data-opinion="Riley"]').innerText());
      check(await alex.locator("[data-opinion-fix]").count() === 1, "asked: and Fix it carries on from a no");
      await shot(alex, "f-answer");
    });

    await run("told", async () => {
      bot.answer = answers({ [KRISTIN]: "no", [CRISTIAN]: "no", [JELLY]: "no" }, "They only played a Shot in the Dark.");
      const riley = await as("riley");
      const url = `/api/seasons/${W.seasonId}/fixes?couch=${W.couchId}`;
      await ep8(riley);
      const facts = await riley.evaluate(async (u) => (await (await fetch(u)).json()).facts.filter((f) => f.ep === 8 && f.type === "idolPlayed"), `/api/seasons/${W.seasonId}/record?couch=${W.couchId}`);
      const takes = facts.filter((f) => [KRISTIN, CRISTIAN, JELLY].includes(f.name)).map((f) => ({ id: f.id, name: f.name, type: f.type }));
      await riley.evaluate(([u, body]) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), [url, { action: "send", episode: 8, verb: "remove", about: { type: "idolPlayed", names: takes.map((t) => t.name) }, takes, puts: [] }]);
      for (let i = 0; i < 60 && !(await pool.query("SELECT 1 FROM result_fixes WHERE season_id = $1 AND moved IS NOT NULL", [W.seasonId])).rowCount; i++) await alex.waitForTimeout(500);
      await alex.waitForTimeout(1500);
      const tonight = async (page) => {
        await page.goto(`${BASE}/show/${W.seasonId}/tonight`, { waitUntil: "load" });
        await page.locator("[data-a2-couch]").first().waitFor({ timeout: 60000 });
        await page.waitForTimeout(1200);
      };
      await tonight(alex);
      const line = alex.locator("[data-fixed-line]");
      check(/Episode 8 was fixed/.test(await line.innerText()) && /You −1 in Best Ball Bash/.test(await line.innerText()), "told: Tonight has a line for whoever's points it changed", await line.innerText());
      await up(alex, "[data-fixed-line]");
      await shot(alex, "t-line");
      await line.click();
      await alex.locator('[data-record="8"]').waitFor({ timeout: 30000 });
      await stateOf(alex, "fixed");
      check(true, "told: it opens that episode, where the fix says what it moved");
      await tonight(alex);
      check((await line.count()) === 0, "told: and once you've looked, it's gone");
      await alex.goto(`${BASE}/home`, { waitUntil: "load" });
      await alex.locator("[data-bell]").first().click();
      await alex.locator("[data-note] >> text=Ep 8 was fixed").waitFor({ timeout: 30000 });
      await shot(alex, "t-bell");
      await alex.locator("[data-note]", { hasText: "Ep 8 was fixed" }).click();
      await alex.locator('[data-record="8"]').waitFor({ timeout: 30000 });
      check(true, "told: the bell's row opens it too");
      await alex.locator("[data-foot-changes]").click();
      await alex.locator("[data-changes] [data-overrule]").click();
      await gone(alex, "[data-changes]");
      // A second opinion: its notice opens on the question, and the answer's on the moment.
      await alex.evaluate(([u, body]) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), [url, { action: "ask", episode: 8, type: "idolPlayed", name: KRISTIN, of: W.users.riley }]);
      await riley.waitForTimeout(2000);
      await riley.goto(`${BASE}/home`, { waitUntil: "load" });
      await riley.locator("[data-bell]").first().click();
      const ask = riley.locator('[data-note][data-needs="1"]', { hasText: "Alex asks about Ep 8" });
      await ask.waitFor({ timeout: 30000 });
      await shot(riley, "t-ask");
      await ask.click();
      await riley.locator("[data-answer]").waitFor({ timeout: 30000 });
      check(true, "told: a second opinion's notice opens on the question");
      await shot(riley, "t-ask-open");
      await riley.locator('[data-say="no"]').click();
      await gone(riley, "[data-answer]");
      await alex.waitForTimeout(2000);
      const row = (await pool.query("SELECT link FROM notifications WHERE user_id = $1 AND key LIKE 'opinion:%:answer'", [W.users.alex])).rows[0];
      await alex.goto(`${BASE}${row.link}`, { waitUntil: "load" });
      await alex.locator('[data-moment-sheet="main"] [data-opinion="Riley"]').waitFor({ timeout: 30000 });
      check(true, "told: and the answer's opens the moment it's about");
    });

    await run("typed", async () => {
      bot.delayMs = 3000;
      bot.answer = answers({ "Devin Way": "no" }, "Devin only watched.");
      await ep8(alex, "page=ep8&add=1");
      await alex.locator("[data-add-box]").fill("devin won immunity");
      await alex.locator('[data-replace="false"]').click();
      await alex.locator("[data-send-fix]").waitFor();
      await shot(alex, "a-add");
      await alex.locator("[data-send-fix]").click();
      await stateOf(alex, "checking");
      await alex.evaluate(() => scrollTo(0, 0));
      await shot(alex, "a-checking");
      await stateOf(alex, "kept");
      check(/Not Devin/.test(await alex.locator("[data-lower-third]").innerText()), "typed: added, checked, and said plainly", await alex.locator("[data-lower-third]").innerText());
    });

    // Two by hand to one result. A page read before the second still offers the first's Put it back: refused in words, and shown as it stands.
    await run("twice", async () => {
      const url = `/api/seasons/${W.seasonId}/fixes?couch=${W.couchId}`;
      const byHand = (body) => alex.evaluate(([u, b]) => fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.status), [url, { action: "send", hand: true, episode: 8, about: { type: "idolPlayed", names: [KRISTIN] }, takes: [], puts: [], ...body }]);
      await ep8(alex);
      await toIdol(alex, KRISTIN);
      await alex.locator('[data-fix="remove"]').click();
      await alex.locator("[data-by-hand]").click();
      await stateOf(alex, "fixed");
      await gone(alex, `${card(KRISTIN)} [data-chip="idolPlayed"]`);
      await alex.locator("[data-foot-changes]").click();
      const stands = alex.locator("[data-changes] [data-stands]");
      await stands.first().waitFor();
      check(await byHand({ verb: "add", puts: [{ name: KRISTIN, type: "idolPlayed" }] }) === 200, "twice: put in again by a second fix, from somewhere else");
      await stands.first().locator("[data-overrule]").click();
      // Newest first: the later one is above it, once the list has read it.
      await stands.nth(1).locator("[data-later]").waitFor({ timeout: 15000 });
      const said = await alex.locator("[data-toast]").innerText();
      check(/changed again since: undo the later change first/.test(said), "twice: the first's Put it back is refused in plain words", said);
      check(await stands.count() === 2 && await stands.nth(1).locator("[data-overrule]").count() === 0 && await stands.nth(0).locator("[data-overrule]").count() === 1, "twice: and only the later one offers it now", await alex.locator("[data-changes]").innerText());
      await shot(alex, "c-later");
      await stands.nth(0).locator("[data-overrule]").click();
      await gone(alex, "[data-changes]");
      await alex.locator("[data-foot-changes]").click();
      await stands.nth(0).locator("[data-overrule]").waitFor({ timeout: 15000 });
      check(await alex.locator("[data-changes] [data-later]").count() === 0, "twice: that one back, the first can be");
      await shot(alex, "c-later-back");
      await stands.nth(0).locator("[data-overrule]").click();
      await gone(alex, "[data-changes]");
      await alex.locator(`${card(KRISTIN)} [data-chip="idolPlayed"]`).waitFor({ timeout: 15000 });
      check(true, "twice: and it's there again");
    });

    // What only the season's rulebook names, typed: read, priced and put in. A way out by its name is leaving. Refused, the server's own sentence and
    // nothing to send; no answer at all is the only one that's the connection's.
    await run("named", async () => {
      await ep8(alex, "page=ep8&add=1");
      const box = alex.locator("[data-add-box]");
      const sheet = alex.locator("[data-add-sheet]");
      await box.fill("mike lost his vote");
      await alex.locator("[data-add-sheet] [data-send-fix]").waitFor({ timeout: 15000 });
      await alex.locator("[data-add-sheet] [data-moves] table, [data-add-sheet] [data-moves] p").first().waitFor();
      const said = await sheet.innerText();
      check(/Mike/.test(said) && /Lost their vote/.test(said) && /If it checks out\s+No game changes/i.test(said), "named: \"mike lost his vote\" is read, and what it moves is said: nothing, though Mike's on a team (no game here scores it)", said);
      await shot(alex, "a-lost-vote");
      await alex.locator("[data-by-hand]").click();
      await stateOf(alex, "fixed");
      const night = async () => {
        await alex.locator(card("Mike Pinsky")).click();
        await alex.locator("[data-record-night]").waitFor();
        const has = await alex.locator(`[data-record-night] ${M("lostVote")}`).count();
        await shot(alex, `a-mikes-night-${has}`);
        await alex.keyboard.press("Escape");
        await gone(alex, "[data-record-night]");
        return has;
      };
      await alex.waitForTimeout(1500);
      check((await night()) === 1, "named: put in, it's in his night");
      await alex.locator("[data-foot-changes]").click();
      await alex.locator("[data-changes] [data-overrule]").click();
      await gone(alex, "[data-changes]");
      await alex.waitForTimeout(1500);
      check((await night()) === 0, "named: put back, it isn't");
      await ep8(alex, "page=ep8&add=1");
      await box.fill("mike quit");
      await alex.locator("[data-add-sheet] [data-send-fix]").waitFor({ timeout: 15000 });
      check(/Quit/.test(await sheet.innerText()) && !/work it out|isn.t one of/.test(await sheet.innerText()), "named: \"mike quit\" is a way out", await sheet.innerText());
      const answer = async (words, how) => {
        await alex.route("**/fixes?*", (r) => (r.request().method() === "POST" ? how(r) : r.continue()));
        await box.fill(words);
        await alex.locator("[data-add-sheet] [data-refused], [data-add-sheet] [data-moves] p").first().waitFor({ timeout: 15000 });
        await alex.waitForTimeout(2500);
        const t = await sheet.innerText();
        await alex.unroute("**/fixes?*");
        return t;
      };
      const no = await answer("eric found an idol", (r) => r.fulfill({ status: 400, contentType: "application/json", body: '{"error":"That isn\'t one of this show\'s moments"}' }));
      check(/That isn't one of this show's moments/.test(no) && !/connection/i.test(no) && (await alex.locator("[data-add-sheet] [data-send-fix]").count()) === 0, "named: refused, it's the server's own sentence, and nothing to send", no);
      await shot(alex, "a-refused");
      const cut = await answer("maggie found an idol", (r) => r.abort());
      check(/Check your connection/.test(cut), "named: no answer at all is the connection's", cut);
      await alex.keyboard.press("Escape");
    });

    // A finale's ways out by their own words, and from the list; nothing is sent.
    await run("exits", async () => {
      await ep8(alex, "page=ep13&add=1");
      const box = alex.locator("[data-add-box]");
      await box.fill("devin lost fire making");
      await alex.locator("[data-read=sure]").waitFor();
      check(/Lost fire-making/i.test(await alex.locator("[data-read=sure]").innerText()), "exits: \"devin lost fire making\" is read as the way out it is", await alex.locator("[data-add-sheet]").innerText());
      await box.fill("jelly was sad");
      await alex.locator("[data-pick-it]").click();
      await alex.locator("[data-pick-moment] [data-moment-to^='out:']").first().waitFor();
      await alex.locator("[data-pick-moment] [data-moment-to^='out:Lost fire']").first().click();
      check(/Here already/.test(await alex.locator("[data-add-sheet]").innerText()), "exits: words no game counts lead to the list, ways out included, still about whoever was named", await alex.locator("[data-add-sheet]").innerText());
      await alex.keyboard.press("Escape");
    });

    await run("offline", async () => {
      await ep8(alex);
      await toIdol(alex, KRISTIN);
      await alex.locator('[data-fix="remove"]').click();
      await alex.locator("[data-moves] p").first().waitFor();
      await alex.route("**/fixes?*", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
      await alex.locator("[data-send-fix]").click();
      await alex.waitForTimeout(2500);
      check(await alex.locator('[data-outcome="remove"]').count() === 1, "offline: the sheet keeps what was chosen");
      await shot(alex, "n-offline");
      await alex.unroute("**/fixes?*");
    });

    // A swipe in the middle of one, on a phone as people have it (the episodes either side drawn): Fix stays on; one being checked is on its own
    // episode, and lands there whichever page you were on.
    await run("swiped", async () => {
      bot.delayMs = 12000;
      bot.answer = answers({ [KRISTIN]: "no" }, "She only played a Shot in the Dark.");
      const p = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height: 844, motion: "on", keep: true, beside: true, headers: { "x-gys-bot": bot.url } });
      try {
        const page = p.page;
        page.on("pageerror", (e) => check(false, "swiped: a page error", e.message));
        const f = await finger(page);
        const here = (sel) => page.locator(`[data-page]:not([aria-hidden]) ${sel}`);
        const swipe = async (to) => {
          await page.waitForFunction((k) => document.querySelector(`[data-page="${k - 1}"]`), to, { timeout: 30000 });
          const back = Number(await page.locator("[data-page]:not([aria-hidden])").getAttribute("data-page")) > to - 1;
          await f.drag(back ? [90, 420] : [300, 420], back ? [330, 426] : [60, 426], { ms: 220 });
          await page.locator(`[data-page="${to - 1}"]:not([aria-hidden]) [data-record]`).waitFor({ timeout: 15000 });
          await page.waitForTimeout(600);
        };
        await ep8(page);
        await page.locator("[data-title]:not([aria-hidden]) [data-fix-something]").click();
        await page.locator("[data-fixing]").waitFor();
        await swipe(9);
        await swipe(8);
        check((await page.locator("[data-fixing]").count()) === 1, "swiped: Fix is still on, there and back");
        await here(`[data-person="${KRISTIN}"]`).click();
        await page.locator(`[data-record-night] ${M("idolPlayed")}`).click();
        await page.locator('[data-fix="remove"]').click();
        await page.locator("[data-moves] p").first().waitFor();
        await page.locator("[data-send-fix]").click();
        await stateOf(page, "checking");
        await gone(page, "[data-moment-sheet]");
        await swipe(9);
        check((await page.locator("[data-lower-third]").count()) === 0, "swiped: one being checked says so on its own episode, not the next");
        await swipe(8);
        await stateOf(page, "checking");
        await swipe(9);
        await page.waitForFunction((sel) => !document.querySelector(sel), `[data-page="7"] [data-person="${KRISTIN}"] [data-chip="idolPlayed"]`, { timeout: 40000 });
        await swipe(8);
        await stateOf(page, "fixed");
        check((await here(`[data-person="${KRISTIN}"] [data-chip="idolPlayed"]`).count()) === 0, "swiped: and it has landed there while you were on the next");
        await shot(page, "x-swiped");
        await page.locator("[data-third-open]").click();
        await page.locator("[data-overrule]").first().click();
        await here(`[data-person="${KRISTIN}"] [data-chip="idolPlayed"]`).waitFor({ timeout: 20000 });
        check(true, "swiped: put back, it's there again");
      } finally {
        await p.close();
      }
    });

    await run("doors", async () => {
      await alex.goto(`${BASE}/show/${W.seasonId}/cast?flag=8&who=${encodeURIComponent(KRISTIN)}`, { waitUntil: "load" });
      await alex.locator(`[data-record-night="${KRISTIN}"]`).waitFor({ timeout: 60000 });
      check(true, "doors: an old Something wrong link opens the fix on them");
      const casey = await as("casey");
      await ep8(casey);
      await toIdol(casey, KRISTIN);
      check((await casey.locator('[data-fix="person"]').count()) === 1 && (await casey.locator("[data-only-here]").count()) === 0, "doors: a watcher can fix, and has no game to rule on");
      await casey.locator('[data-fix="remove"]').click();
      await casey.locator("[data-moves] p, [data-moves] table").first().waitFor();
      await shot(casey, "w-outcome");
    });
  } finally {
    await extra(true).catch(() => {});
    await clear().catch(() => {});
    for (const p of Object.values(people)) await p.close().catch(() => {});
    await bot.close();
    await pool.end();
  }
  console.log(bad ? `${bad} FAILED` : "all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
