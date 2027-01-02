/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a couch's four letters on the app's own pages (docs/design-round/one-room-shape.md, step 3), as people meet them: Sam's phone, on a recorded game
// played as if it's on (sport-live-fixture.js), and Dev's, which has never been here. The pages run with no server and no build (page-here.js). What he could do
// on purpose is check-letters.js's; this is whether it works, reads right and stays still under a thumb.
//
//   ask      Sam's by himself: Invite beside his face, the letters at one tap, sent with the phone's own sheet; off and on again, and nothing under it moves
//   door     Dev's phone: whose, the game, never the score. Who wins by a tap, then a name, one that won't do said in its place, and he's in, live
//   talk     what was said before he came isn't there; each hears the other; Sam's told once who he is, and by whose letters
//   riley    walks in: Dev isn't on the couch, once, and not again when she comes back. She takes him out; Undo, and his phone's back in by itself
//   line     who's here, who's dropped off and the letters, on one line: one of them to nine, and never a word cut, on phones from 320 to 430 wide
//   again    out by his own hand; the same letters, and no name asked
//   gone     the last of the couch goes, and his phone says so, once
//   shut     letters nobody has, ones that are over, a door that's shut, and too many tries
//
//   node scripts/dev-test/check-letters-pages.js [--only=ask,door] [--shots=<dir> [--also=320x640]] [--width=412] [--height=760] [--port=3181]
//             --also: each picture at these sizes too, the same page a moment later
//
// Needs .env.local's own local database, migrated; new-fixture.js's couch is made on it and taken away after. Two browsers at once. About four minutes. Exit 1 on
// a failure.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const arg = (k, d = null) => {
  const a = process.argv.find((x) => x === `--${k}` || x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) || true : d;
};
const HERE = path.join(__dirname, "..", "..");
const PORT = Number(arg("port", "3181"));
process.env.BASE = `http://127.0.0.1:${PORT}`;
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const live = require("./sport-live-fixture");
const fixture = require("./new-fixture");
const { bounds } = require("./espn-replay");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(HERE, "src"), "@db": path.join(HERE, "db") } });

const MIN = 60_000;
/** How long ago the recorded game began by its own times, past every moment of it gone to here; and how far into it they are. */
const [AGO, INTO] = [125, 30];
/** Every time in a recording moved by `by`: the game really is on now, to whatever asks. */
const moved = (x, by) => {
  if (typeof x === "string") return /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/.test(x) ? new Date(Date.parse(x) + by).toISOString() : x;
  if (Array.isArray(x)) return x.map((y) => moved(y, by));
  return x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, moved(v, by)])) : x;
};
const ONLY = arg("only") ? new Set(String(arg("only")).split(",")) : null;
const on = (part) => !ONLY || ONLY.has(part);
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const SHOTS = arg("shots");
const ALSO = arg("also") ? String(arg("also")).split(",").map((x) => x.split("x").map(Number)) : [];
if (SHOTS) fs.mkdirSync(String(SHOTS), { recursive: true });

let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${(typeof got === "string" ? got : JSON.stringify(got)).slice(0, 700)})`}`);
  if (!ok) failed++;
  return ok;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const flat = (t) => t.replace(/\s+/g, " ").trim();

(async () => {
  const s = await require("./page-here").serve({ port: PORT });
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL, max: 4 });
  const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
  let w = null;
  const phones = new Set();
  const made = new Set();
  try {
    /** A phone: somebody's of the couch's, or, with nobody named, one that's never been here. */
    const phoneOf = async (who) => {
      const b = await open({ ...(who ? { user: fixture.username(who), pass: fixture.PASSWORD } : {}), width: W, height: H, headers: w.headers, worker: false });
      phones.add(b);
      const p = b.page;
      p.setDefaultTimeout(25_000);
      // The phone's own share sheet, kept in place of shown.
      await p.context().addInitScript(() => {
        window.__sent = [];
        navigator.share = async (x) => void window.__sent.push(x);
      });
      /** Everything it's been sent of ours, as it came. */
      const got = [];
      p.on("response", (r) => /\/api\//.test(r.url()) && void r.text().then((t) => got.push([r.url().slice(BASE.length), t]), () => {}));
      const own = {
        b,
        p,
        got,
        shot: async (name) => {
          for (const [i, [w_, h]] of (SHOTS ? [[W, H], ...ALSO] : []).entries()) {
            if (i) await p.setViewportSize({ width: w_, height: h });
            if (i) await wait(600);
            await p.screenshot({ path: path.join(String(SHOTS), `${name}-${w_}.png`) });
          }
          if (SHOTS && ALSO.length) await p.setViewportSize({ width: W, height: H });
          if (SHOTS && ALSO.length) await wait(500);
        },
        text: (sel) => p.locator(sel).first().innerText({ timeout: 4000 }).then(flat, () => ""),
        /** Into the game's watch along, live. */
        watch: async () => {
          await p.goto(`${BASE}/home?${new URLSearchParams({ page: "live", league: w.league, event: w.event, go: "live" })}`, { waitUntil: "domcontentloaded" });
          const ask = p.locator('[data-watch-other="live"]');
          await p.locator("[data-talk-here]").or(ask).first().waitFor();
          if (await ask.count()) {
            await ask.click();
            await p.locator("[data-watch-show]").click({ timeout: 2500 }).catch(() => {});
          }
          await p.locator("[data-talk-here]").first().waitFor();
          await wait(900);
        },
        say: async (text) => {
          await p.locator("[data-sport-chat-input]").fill(text);
          await p.locator("[data-sport-chat-send]").click();
        },
        list: async () => {
          await p.locator("[data-here-open]").first().click();
          await p.locator("[data-talk-here-list]").waitFor();
          await wait(350);
        },
        close: async () => {
          phones.delete(b);
          await b.close();
        },
      };
      return own;
    };
    /** Where each of these is on the page, for what mustn't move. */
    const places = (p, sels) => p.evaluate((xs) => xs.map((x) => ((r) => (r ? [Math.round(r.top), Math.round(r.height)] : null))(document.querySelector(x)?.getBoundingClientRect())), sels);
    const until = async (f, ms = 12_000) => {
      const to = Date.now() + ms;
      while (Date.now() < to) {
        if (await f()) return true;
        await wait(400);
      }
      return false;
    };

    const football = jiti("../../src/lib/sports/index.ts").sportOf("football/nfl");
    const raw = require("../../tests/fixtures/espn/nfl-401872958.json");
    const summary = moved(raw, Date.now() - AGO * MIN - bounds(raw, football).first);
    const names = () => q(`UPDATE "user" SET name = initcap(replace(username, 'zt_nd_', '')) WHERE username LIKE 'zt\\_nd\\_%'`);
    w = await live.up(pool, { summary, into: INTO, also: ["short"], before: names, named: SHOTS ? { name: "National Football League", short: "NFL" } : null });
    if (SHOTS) await require("./real-pictures").loadGame(pool, w.couchId, w.league, [w.away.id, w.home.id]);
    const riley = await s.app.signIn(fixture.username("riley"), fixture.PASSWORD);
    const room = (rest = "") => `/api/sports/league/chat${rest}?${new URLSearchParams({ league: w.league, couch: w.couchId, on: w.event, told: "1" })}`;
    const saidBefore = "Nobody tell him about the punt";
    await riley("POST", room(), { text: saidBefore, event: w.event, eventAt: new Date(Date.now() - AGO * MIN).toISOString(), eventName: `${w.away.short ?? w.away.name} at ${w.home.short ?? w.home.name}` }, w.headers);

    // ---------- Sam, by himself, asks somebody in ----------
    console.log("\n-- Sam asks somebody in --");
    let sam = await phoneOf("sam");
    await sam.watch();
    await sam.p.locator("[data-invite]").waitFor();
    check((await sam.text("[data-invite]")) === "Invite" && /Friends can join you$/.test(await sam.text("[data-talk-here]")), "beside his face, a way to ask somebody in; his friends can join him", await sam.text("[data-talk-here]"));
    const cut = () => sam.p.locator("[data-talk-here] span").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === "hidden").map((e) => e.innerText));
    check(!(await cut()).length, "and none of it's cut", await cut());
    await sam.shot("1-alone");
    await sam.p.locator("[data-invite]").click();
    await sam.p.locator('[data-come-in="letters"]').waitFor();
    check(await until(async () => /^[AEUY][BCDFGHJKLMNPQRTWXZ]{3}$/.test((await sam.p.locator("div[data-letters]").getAttribute("data-letters")) ?? "")), "one tap, and there are four letters");
    const letters = await sam.p.locator("div[data-letters]").getAttribute("data-letters");
    await wait(600);
    await sam.shot("2-letters");
    const PARTS = ["[data-couch-switch]", "[data-letters-switch]", "div[data-letters]", "[data-letters-send]"];
    if (on("ask")) {
      const [body, sheet] = [await sam.text("[data-come-in]"), await sam.p.locator("[data-come-in]").evaluate((el) => el.closest("[role=dialog]").scrollHeight - el.closest("[role=dialog]").clientHeight)];
      check(!/[—–]/.test(body) && body.includes(`gameyourshow.com/${letters}`) && sheet <= 1, "the address under them, and all of it on one screen", { body, sheet });
      await sam.p.locator("[data-letters-send]").click();
      const sent = await sam.p.evaluate(() => window.__sent);
      check(sent.length === 1 && sent[0].url === `${BASE}/${letters}` && /^Watch .+ at .+ with me\.$/.test(sent[0].text), "Send it: the phone's own sheet has the address and what it's for", sent);
      // The widest there is, in each of the four, on every size of phone it's looked at on.
      for (const [w_, h] of [[W, H], ...ALSO]) {
        await sam.p.setViewportSize({ width: w_, height: h });
        await wait(400);
        const over = await sam.p.locator("div[data-letters] b[aria-hidden]").evaluateAll((els) => els.map((e) => ((t) => ((e.textContent = "W"), e.scrollWidth - e.clientWidth, [e.scrollWidth - e.clientWidth, (e.textContent = t)][0]))(e.textContent)));
        check(over.length === 4 && over.every((n) => n <= 0), `a W fits its tile at ${w_}`, over);
      }
      await sam.p.setViewportSize({ width: W, height: H });
      await wait(400);
      const was = await places(sam.p, PARTS);
      await sam.p.locator("[data-letters-switch]").click();
      await sam.p.locator('[data-letters-switch="off"]').waitFor();
      await wait(500);
      const off = await places(sam.p, PARTS);
      check(JSON.stringify(was) === JSON.stringify(off) && (await sam.p.locator("[data-letters-send]").isDisabled()), "the letters off: nothing moves, and there's nothing to send", { was, off });
      await sam.shot("2b-letters-off");
      await sam.p.locator("[data-letters-switch]").click();
      check(await until(async () => (await sam.p.locator('[data-letters-switch="on"]').count()) === 1 && (await sam.p.locator("div[data-letters]").getAttribute("data-letters")) === letters), "on again, and they're the same ones");
      await sam.p.locator("[data-couch-switch=on]").click();
      check(await until(async () => (await sam.p.locator('[data-come-in="nobody"]').count()) === 1) && /Let your friends join first/.test(await sam.text("[data-letters-switch]")), "the couch off: no letters either, and it says what they need", await sam.text("[data-come-in]"));
      check(JSON.stringify(was.slice(0, 2).map((x) => x[0])) === JSON.stringify((await places(sam.p, PARTS)).slice(0, 2).map((x) => x[0])), "and neither switch has moved", await places(sam.p, PARTS));
      await sam.shot("2c-couch-off");
      await sam.p.waitForTimeout(600); // (Two quick taps of it are one.)
      await sam.p.locator("[data-couch-switch=off]").click();
      await until(async () => (await sam.p.locator('[data-come-in="couch"]').count()) === 1);
      await sam.p.locator("[data-letters-switch]").click();
      check(await until(async () => (await sam.p.locator('[data-letters-switch="on"]').count()) === 1 && (await sam.p.locator("div[data-letters]").getAttribute("data-letters")) === letters), "the couch on, and the letters as they were");
    }
    await sam.p.locator("[role=dialog] button[aria-label=Close]").last().click();
    await sam.p.locator("[data-come-in]").waitFor({ state: "detached" });
    check((await sam.text("[data-invite]")) === letters, "and they're beside his face from then on", await sam.text("[data-talk-here]"));

    // ---------- Dev's phone ----------
    console.log("\n-- Dev's phone --");
    const dev = await phoneOf(null);
    // (Sam's phone says he's there every five seconds, and he's just had the couch off and on.)
    const door_ = async () => (await s.app.ask("GET", `/api/letters/${letters}`, undefined, { "x-forwarded-for": "10.1.1.1" })).json.found;
    await until(async () => (await door_())?.here === 1);
    await dev.p.goto(`${BASE}/${letters.toLowerCase()}`, { waitUntil: "domcontentloaded" });
    await dev.p.locator('[data-letters-door="open"]').waitFor();
    await wait(900);
    await dev.shot("3-door");
    const door = await dev.text("[data-letters-door]");
    if (on("door")) {
      // The same door before it starts, and once it's just finished.
      const at = (iso) => q("UPDATE watch_letters SET game = jsonb_set(game, '{at}', to_jsonb($2::text)) WHERE letters = $1 RETURNING game", [letters, iso]);
      const [{ game }] = await q("SELECT game FROM watch_letters WHERE letters = $1", [letters]);
      await at(new Date(Date.now() + 40 * MIN).toISOString());
      await dev.p.reload({ waitUntil: "domcontentloaded" });
      await dev.p.locator('[data-letters-door="open"]').waitFor();
      check(/In 40 minutes/.test(await dev.text("[data-letters-door]")), "before it starts, it says when", await dev.text("[data-letters-door]"));
      await wait(700);
      await dev.shot("3b-before");
      await at(game.at);
      const was = await q("SELECT final, final_at FROM sports_events WHERE league = $1 AND event_id = $2", [w.league, w.event]);
      if (was.length) await q("UPDATE sports_events SET final = true, final_at = now() WHERE league = $1 AND event_id = $2", [w.league, w.event]);
      else await q("INSERT INTO sports_events (provider, league, event_id, state, teams, final, final_at, updated_at) VALUES ('espn', $1, $2, 'post', '[]', true, now(), now())", [w.league, w.event]);
      await dev.p.reload({ waitUntil: "domcontentloaded" });
      await dev.p.locator("[data-door-in]").waitFor();
      check(/Just finished/.test(await dev.text("[data-letters-door]")) && !(await dev.p.locator("[data-door-pick]").count()), "just finished: nobody to say wins, only a name", await dev.text("[data-letters-door]"));
      await wait(700);
      await dev.shot("3c-finished");
      if (was.length) await q("UPDATE sports_events SET final = $3, final_at = $4 WHERE league = $1 AND event_id = $2", [w.league, w.event, was[0].final, was[0].final_at]);
      else await q("DELETE FROM sports_events WHERE league = $1 AND event_id = $2", [w.league, w.event]);
      await dev.p.reload({ waitUntil: "domcontentloaded" });
      await dev.p.locator('[data-door-pick]').first().waitFor();
      await wait(700);
    }
    const score = Object.values(w.stateAt(w.replay.at()).score).map(String);
    if (on("door")) {
      check(/^.*Watch with Sam On now, 1 here Who wins\?/i.test(door) && !/Riley|Tuesday|score/i.test(door), "whose, that it's on, how many are there, and who wins; nobody else's name", { door, score });
      const tall = await dev.p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      check(tall <= 1, "all of it on one screen", tall);
      const sels = ["h1", "[data-door-pick]", "h2"];
      const was = await places(dev.p, sels);
      await dev.p.locator("[data-door-pick]").nth(1).click();
      await dev.p.locator("[data-door-in]").waitFor();
      await wait(500);
      check(JSON.stringify(was) === JSON.stringify(await places(dev.p, sels)), "a tap on a team, and nothing moves", [was, await places(dev.p, sels)]);
      const over = [];
      for (const [w_, h] of [[W, H], ...ALSO]) {
        await dev.p.setViewportSize({ width: w_, height: h });
        await wait(300);
        over.push([w_, h, await dev.p.evaluate(() => document.documentElement.scrollHeight - innerHeight)]);
      }
      await dev.p.setViewportSize({ width: W, height: H });
      await wait(300);
      check(over.every((x) => x[2] <= 1), `and it's still one screen, name and all (${over.map((x) => `${x[0]} by ${x[1]}`).join(", ")})`, over);
      check((await dev.p.locator("[data-door-go]").isDisabled()) || !!(await dev.p.locator("#you-name").inputValue()), "no name yet, no way in");
      await dev.shot("4-picked");
      await dev.p.locator("#you-name").fill("Sam");
      await dev.p.locator("[data-door-go]").click();
      await dev.p.locator("[data-door-problem]").waitFor();
      check(/^Taken here/.test(await dev.text("[data-door-problem]")) && JSON.stringify(was) === JSON.stringify(await places(dev.p, sels)), "Sam's name: a no in its place, and nothing moves", await dev.text("[data-door-problem]"));
      await dev.shot("4b-taken");
    } else await dev.p.locator("[data-door-pick]").nth(1).click();
    await dev.p.locator("#you-name").fill("Dev");
    await dev.p.locator("[data-door-go]").click();
    await dev.p.locator("[data-talk-here]").first().waitFor({ timeout: 40_000 });
    for (const r of await q(`SELECT id FROM "user" WHERE name = 'Dev' AND "createdAt" > now() - interval '10 minutes'`)) made.add(r.id);
    await until(async () => /2 here/.test(await dev.text("[data-talk-here]")));
    check(/^2 here$/.test(await dev.text("[data-talk-here]")) && !(await dev.p.locator("[data-invite]").count()) && !(await dev.p.locator("[data-watch-from]").count()), "in, live, with Sam, and nothing of the couch's to turn", await dev.text("[data-talk-here]"));
    // (The watch along is a dialog itself, over Home.)
    check((await dev.p.locator("[role=dialog]:visible").count()) === 1, "nothing's come up over it", await dev.p.locator("[role=dialog]:visible").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? e.innerText.slice(0, 80))));
    await wait(1500);
    // Nothing of Reddit's to add, nor a word that there's none: that's the couch's own (and theirs is there still).
    const reddit = (x) => x.p.locator("[data-talk-none], [data-talk-reddit], [data-reddit-find]").count();
    check((await reddit(dev)) === 0 && /Add one/.test(await sam.text("[data-talk-none]")), "no Reddit thread to add, on his; on Sam's, as ever", [await reddit(dev), await sam.text("[data-talk-none]")]);
    await dev.shot("5-in");
    if (on("talk")) {
      check(!(await dev.text("[data-sport-chat]")).includes(saidBefore), "what was said before he came isn't there", await dev.text("[data-sport-chat]"));
      await sam.p.locator("[data-guest-note]").waitFor();
      check(/^Dev’s in, by your letters\. What you say here, Dev sees too\./.test(await sam.text("[data-guest-note]")), "Sam's told who's in", await sam.text("[data-guest-note]"));
      await dev.say("hello. is this on");
      await sam.p.locator('[data-talk-person="Dev"]').waitFor();
      await sam.say("It's on Dev");
      await dev.p.locator('[data-talk-person="Sam"]').waitFor();
      check(true, "each hears the other");
      await wait(1200);
      await sam.shot("6-sam");
      await dev.shot("6b-dev");
      const face = (p, who) => p.locator(`[data-talk-person="${who}"] [data-face-of] img`).first().getAttribute("src");
      check((await face(sam.p, "Dev")) === (await dev.p.locator("[data-talk-here] [data-face-of] img").first().getAttribute("src")), "his face on Sam's phone is the one on his own");
      await dev.list();
      check(/^You Sam with you Leave$/.test(await dev.text("[data-talk-here-list]")), "who's here, on Dev's: Sam, and a way out", await dev.text("[data-talk-here-list]"));
      await dev.shot("7-dev-list");
      await dev.p.mouse.click(W / 2, 30);
      const told = dev.got.filter(([, t]) => t.includes(w.couchId) || t.includes(saidBefore)).map(([u]) => u);
      check(!told.length, `nothing his phone's been sent says whose couch it is, nor what was said (${dev.got.length} answers)`, told);
    }

    // ---------- Riley walks in ----------
    if (on("riley")) {
      console.log("\n-- Riley walks in --");
      await sam.close();
      const r = await phoneOf("riley");
      // (Sam's still on it, by his phone's own word.)
      const him = await s.app.signIn(fixture.username("sam"), fixture.PASSWORD);
      const samStays = setInterval(() => void him("GET", room(), undefined, w.headers).catch(() => {}), 5000);
      try {
        await him("GET", room(), undefined, w.headers);
        await r.watch();
        await r.p.locator("[data-guest-note]").waitFor();
        await wait(1500);
        check(/^Dev isn’t on the couch\. Sam sent the letters\. What you say here, Dev sees too\./.test(await r.text("[data-guest-note]")), "she's told who isn't on the couch, and who let him in", await r.text("[data-guest-note]"));
        const last = await r.p.locator("[data-sport-chat] > li").evaluateAll((els) => els.filter((e) => e.querySelector("[data-guest-note]") || e.dataset.talkPerson).map((e) => (e.dataset.talkPerson ? "said" : "note")).at(-1));
        check(last === "note", "at the foot of the talk, where the newest is", last);
        check(/3 here/.test(await r.text("[data-talk-here]")), "three of them", await r.text("[data-talk-here]"));
        await r.shot("8-riley");
        await r.list();
        await r.shot("9-list");
        // (His team is its letters, drawn.)
        check(/Dev Sam’s letters with you Take out/.test(await r.text("[data-talk-here-list]")) && (await r.p.locator("[data-talk-here-list] svg[data-letters]").count()) === 1 && /Who can join The couch, [A-Z]{4}$/.test(await r.text("[data-talk-here-list]")), "his row: whose letters, who he says, and out", await r.text("[data-talk-here-list]"));
        await r.p.locator('[data-guest-out="Dev"]').click();
        check(await until(async () => !(await r.p.locator('[data-talk-person="Dev"]').count()) && !(await r.p.locator("[data-guest-note]").count())), "out: he's gone from hers, with what he said");
        check(await until(async () => /^You’re out of Sam’s watch along$|^You're out of Sam's watch along$/.test(await dev.text("[data-ended]"))), "his phone says so", await dev.text("[data-ended]"));
        check((await dev.p.locator("[data-sport-chat-input]").isHidden()) && !(await dev.p.locator("[data-talk-person]").count()) && (await reddit(dev)) === 0, "with nothing to type in, nothing said left there, and nothing else");
        await dev.shot("10-out");
        await r.shot("10b-riley-undo");
        const undo = r.p.getByRole("button", { name: "Undo" });
        if (await undo.count()) await undo.click();
        else await riley("POST", "/api/letters/out", { couch: w.couchId, league: w.league, event: w.event, who: [...made][0], undo: true });
        const words = on("talk") ? 1 : 0;
        check(await until(async () => !(await dev.p.locator("[data-ended]").count()) && (await dev.p.locator("[data-chat-mine]").count()) >= words, 15_000), "Undo: his phone's back in by itself, with what he'd said");
        check(await until(async () => (await r.text("[data-invite]")) === letters, 8000), "and the letters are the ones Sam sent", await r.text("[data-invite]"));
        // Opened again: he's been met.
        const at = () => r.p.locator("[data-guest-note]").evaluate((el) => el.closest("[data-k]").nextElementSibling?.dataset?.talkPerson ?? null);
        await riley("POST", room(), { text: "Fine, he can stay", event: w.event, eventAt: new Date(Date.now() - AGO * MIN).toISOString(), eventName: "x" }, w.headers);
        await wait(6000);
        await r.watch();
        await r.p.locator("[data-guest-note]").waitFor();
        check((await at()) !== null, "opened again, he's been met: that's back up where she first read it", await at());
        // She closes it, as people do: a phone that only goes quiet is there for twenty minutes yet.
        await r.p.goto(`${BASE}/about`, { waitUntil: "domcontentloaded" });
        await wait(1000);
      } finally {
        clearInterval(samStays);
        await r.close();
      }
      sam = await phoneOf("sam");
      await sam.watch();
    }

    // ---------- who's here, on one line, on every phone ----------
    if (on("line")) {
      console.log("\n-- who's here and the letters, on one line --");
      const him = await s.app.signIn(fixture.username("sam"), fixture.PASSWORD);
      const ids = Object.fromEntries((await q(`SELECT id, replace(username, 'zt_nd_', '') AS who FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`)).map((r) => [r.who, r.id]));
      const came = [];
      for (const [i, name] of ["Ann", "Ben", "Christopher"].entries()) {
        const r = await s.app.ask("POST", `/api/letters/${letters}`, { name, face: require("./face-of").codeOf(name) }, { "x-forwarded-for": `10.3.0.${i + 1}` });
        const [u] = await q(`SELECT id FROM "user" WHERE name = $1 ORDER BY "createdAt" DESC LIMIT 1`, [name]);
        made.add(u.id);
        came.push({ id: u.id, name, pass: r.json.pass, cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") });
      }
      // (Who's there is in this process: theirs is put there as their phones would have it, and a minute without a word is a minute back.)
      const there = [...globalThis.gysSportsHere].find(([k]) => k.startsWith(`${w.couchId}|`) && k.endsWith(`|${w.event}`))[1];
      const [samId, devId] = [ids.sam, [...made][0]];
      const put = (names) => {
        for (const id of [...there.keys()]) if (id !== samId && id !== devId) there.delete(id);
        for (const x of names) {
          const [name, lost] = x.endsWith("?") ? [x.slice(0, -1), true] : [x, false];
          const guest = came.find((c) => c.name === name);
          const id = guest?.id ?? ids[name.toLowerCase()];
          there.set(id, { userId: id, name, live: true, at: null, running: true, shares: true, asked: Date.now(), left: false, seen: Date.now() + (lost ? -60_000 : 600_000), ...(guest ? { guest: true } : {}) });
        }
      };
      const look = () =>
        sam.p.evaluate(() => {
          const line = document.querySelector("[data-talk-here]");
          const shown = (e) => e.getClientRects().length > 0;
          const words = [...line.querySelectorAll("[data-whole]")].at(-1);
          return {
            cut: [...words.querySelectorAll("span")].filter((e) => shown(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map((e) => e.innerText),
            // Of blank, before Reddit's word (whose button has 8 of its own).
            clear: Math.round(document.querySelector("[data-talk-reddit]").getBoundingClientRect().left + 8 - words.getBoundingClientRect().right),
            faces: [...line.querySelectorAll("[data-face-of]")].filter(shown).length,
            chip: Math.round(line.querySelector("[data-invite]").offsetWidth),
          };
        });
      const [{ game }] = await q("SELECT game FROM watch_letters WHERE letters = $1", [letters]);
      const turn = (to) => him("POST", "/api/letters", { couch: w.couchId, league: w.league, event: w.event, on: to, game });
      const WIDTHS = [430, 412, 390, 375, 360, 320];
      const bad = [];
      for (const [k, names, said, open_ = true] of [
        ["1-one-each", ["Riley"], "3 here"],
        ["2-two-each", ["Riley", "Jordan", "Ann"], "5 here"],
        ["3-riley", ["Riley?", "Jordan"], "Riley dropped off"],
        ["4-by-the-letters", ["Riley", "Christopher?"], "Christopher dropped off"],
        ["5-crowd", ["Riley", "Jordan?", "Alex?", "Ann", "Ben"], "2 people dropped off"],
        ["6-asking", ["Riley", "Jordan"], "4 here", false],
        ["7-asking-riley", ["Riley?"], "Riley dropped off", false],
      ]) {
        if (open_ === false) await turn(false);
        put(names);
        if (!(await until(async () => (await sam.text("[data-talk-here]")).includes(said) && ((await sam.text("[data-invite]")) === "Invite") === !open_))) bad.push([k, await sam.text("[data-talk-here]")]);
        const row = [];
        for (const w_ of WIDTHS) {
          await sam.p.setViewportSize({ width: w_, height: w_ < 360 ? 640 : H });
          await wait(350);
          const x = await look();
          row.push(`${w_}: ${x.faces} faces, ${x.clear} clear`);
          if (x.cut.length || x.clear < 8) bad.push([k, w_, x]);
          if (SHOTS) await sam.p.locator("[data-talk-head]").screenshot({ path: path.join(String(SHOTS), `line-${k}-${w_}.png`) });
        }
        await sam.p.setViewportSize({ width: W, height: H });
        console.log(`      ${k}: ${row.join("; ")}`);
      }
      check(!bad.length, "who's here or who's dropped off, every word of it, beside the letters or the way to ask for them, on every width of phone from 320", bad);
      await turn(true);
      put([]);
      for (const c of came) await s.app.ask("POST", "/api/letters/leave", { pass: c.pass }, { cookie: c.cookie });
      check(await until(async () => /2 here/.test(await sam.text("[data-talk-here]")) && (await sam.text("[data-invite]")) === letters), "and Sam and Dev again, by the same letters", await sam.text("[data-talk-here]"));
    }

    // ---------- out by his own hand, and back ----------
    if (on("again")) {
      console.log("\n-- out by his own hand, and back --");
      // Its x only closes it: he's in it still, and there's a way back wherever he goes.
      await dev.p.locator('[data-watch-along] header button[aria-label="Leave the watch along"]').click();
      check(await until(async () => !(await dev.p.locator("[data-talk-here]").count())), "its x: it closes, and he's on Home");
      check(await dev.p.locator("[data-pass-return]").waitFor().then(() => true, () => false), "with a bar that says whose he's in", await dev.text("body"));
      await wait(1500);
      await dev.shot("11-left");
      await dev.p.locator("[data-pass-return-open]").click();
      check(await until(async () => /2 here/.test(await dev.text("[data-talk-here]"))), "a tap, and he's back in", await dev.text("[data-talk-here]"));
      await dev.list();
      await dev.p.locator("[data-leave]").click();
      check(await until(async () => !(await dev.p.locator("[data-talk-here]").count())) && (await until(async () => /You’ve left\. The same letters bring you back/.test(await dev.text("body")))), "Leave: it closes, and he hears how he'd come back");
      await wait(2500);
      check(!(await dev.p.locator("[data-pass-return]").count()), "and there's no bar: he's out");
      await dev.p.goto(`${BASE}/${letters}`, { waitUntil: "domcontentloaded" });
      await dev.p.locator('[data-letters-door="open"]').waitFor();
      await dev.p.locator("[data-door-pick]").first().click();
      await dev.p.locator("[data-door-in]").waitFor();
      await wait(500);
      check(/As Dev/.test(await dev.text("[data-door-in]")) && !(await dev.p.locator("#you-name").count()), "the same letters, and no name asked", await dev.text("[data-door-in]"));
      await dev.shot("12-again");
      await dev.p.locator("[data-door-go]").click();
      await dev.p.locator("[data-talk-here]").first().waitFor({ timeout: 40_000 });
      check(await until(async () => /2 here/.test(await dev.text("[data-talk-here]"))), "and he's in", [await dev.text("[data-talk-here]"), await door_(), await sam.text("[data-talk-here]"), sam.p.url()]);
      await dev.p.goto(`${BASE}/${letters}`, { waitUntil: "domcontentloaded" });
      await dev.p.waitForURL(/page=live/);
      check(true, "in already, the letters go straight there");
    }

    // ---------- the last of the couch goes ----------
    if (on("gone")) {
      console.log("\n-- the last of the couch goes --");
      await sam.p.goto(`${BASE}/about`, { waitUntil: "domcontentloaded" });
      await wait(1500);
      check(!(await dev.p.locator("[data-ended]").count()), "Sam's closed it: nothing yet");
      const real = Date.now;
      Date.now = () => real() + 6 * MIN;
      const said = await until(async () => (await dev.p.locator("[data-ended]").count()) === 1, 15_000);
      Date.now = real;
      check(said && /^Sam's gone\. That's it for tonight$/.test(await dev.text("[data-ended]")) && (await reddit(dev)) === 0, "five minutes on: Sam's gone, that's it for tonight, and nothing else", await dev.text("[data-ended]"));
      await wait(800);
      await dev.shot("13-gone");
      await dev.p.reload({ waitUntil: "domcontentloaded" });
      await dev.p.locator("[data-talk-here]").or(dev.p.locator("[data-watch-from]")).first().waitFor();
      await wait(2500);
      check(!(await dev.p.locator("[data-ended]").count()), "said once: opened again, it's his own game, and nobody's room");
    }

    // ---------- letters that open nothing ----------
    if (on("shut")) {
      console.log("\n-- letters that open nothing --");
      const see = async (x, state, name) => {
        await dev.p.goto(`${BASE}/${x}`, { waitUntil: "domcontentloaded" });
        await dev.p.locator("[data-letters-door]").waitFor();
        await wait(500);
        if (name) await dev.shot(name);
        const got = await dev.p.locator("[data-letters-door]").getAttribute("data-letters-door");
        check(got === state, `/${x}: ${state}`, { got, text: await dev.text("[data-letters-door]") });
      };
      await see(letters, "no", "14-no");
      await see("AXXQ", "none", "15-none");
      await dev.p.locator("[data-letters-box]").pressSequentially("ayyy", { delay: 60 });
      check(/Nobody has those either/.test(await dev.text("[data-letters-door]")), "four that can't be anybody's: said there, and nothing asked");
      await q("UPDATE watch_letters SET ended_at = now(), open = false WHERE couch_id = $1", [w.couchId]);
      await see(letters, "over", "16-over");
      for (const x of ["EBCD", "EBCF", "EBCG"]) await dev.p.goto(`${BASE}/${x}`, { waitUntil: "domcontentloaded" }).then(() => dev.p.locator("[data-letters-door]").waitFor());
      await see("EBCH", "wait", "17-wait");
    }
    for (const [who, x] of [["Sam's", sam], ["Dev's", dev]]) {
      // (A signed-out phone's asked for nothing that's a couch's, and one that's told no is told so in its own words: neither's an error of the page's.)
      const bad = x.b.errors.filter((e) => !/\b(401|403|404|409|429)\b/.test(e));
      check(!bad.length, `no page errors on ${who} phone`, bad.slice(0, 3));
    }
  } catch (e) {
    failed++;
    console.log(`FAIL  it stopped: ${e.stack?.slice(0, 1500) ?? e}`);
    for (const [i, b] of [...phones].entries()) if (SHOTS) await b.page.screenshot({ path: path.join(String(SHOTS), `stopped-${i}.png`) }).catch(() => {});
  } finally {
    for (const b of phones) await b.close().catch(() => {});
    if (made.size) await q(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [[...made]]).catch((e) => console.log(e.message));
    if (w) await live.down(pool, w).catch((e) => console.log(e.message));
    await s.close();
    await pool.end();
  }
  console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
  process.exit(failed ? 1 : 0);
})();
