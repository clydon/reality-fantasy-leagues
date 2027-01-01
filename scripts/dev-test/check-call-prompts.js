// Dev-only check of the calls that come up by themselves in the live view (src/new/sports/midgame/; what and when:
// src/lib/sports/ask-pace.ts; kept by src/lib/server/sports/midgame.ts), on sport-live-fixture's replayed 49ers game: alex and riley,
// nobody an admin.
//
//   walked     at --width (390) by 844, live and alone: asked 8 seconds after a break, clear of the field; chips that add up, one taken back, the other answer, all of it his to change till
//              the minute's up; two computer players' answers; then only the face to the Calls chip; the row and its bar; the result back for
//              four seconds with +1 or how close; the chip's count and "Calls tonight" the same
//   quick      one about the next few minutes: what it says, its line on the grass while he's something on it, and how it came out
//   ignored    it goes by itself, waits in the Calls row till the next play, and can be answered there; skipped, fewer are offered
//   together   riley live and sam behind on a clock of their own: the same question at the same play, who's answered but not what, till theirs is in;
//              riley's own call over the app's
//   short      at 390 by 667 the row asks, and tells how it went; reduced: the plate fades in, nothing slides
//   called     somebody's hurt just as he's asked about: called off, answered or not, with why and whose points came back
//   off        the switch, first in the panel the sliders open
//   shielded   nothing of it in the couch's hub, its chat, its games, the bell or a push
//
//   node scripts/dev-test/check-call-prompts.js [--width=390] [--out=<dir for screenshots>] [--only=walked,quick,called,together,short,off] [--keep]
// Needs the dev server (BASE) running this checkout and the local database. Rows: the fixture's football/zt-live league and
// new-fixture's zt_nd_ people only; live.down removes them (--keep leaves them).
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
const { questionsOf } = jiti("../../src/lib/sports/ask-pace.ts");
const { lineOn } = jiti("../../src/lib/sports/quick-football.ts");
const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
const { sportOf } = jiti("../../src/lib/sports/index.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", null);
const KEEP = args.includes("--keep");
const ONLY = arg("only", "walked,quick,called,together,short,off").split(",");
const BASE = process.env.BASE || "http://localhost:3000";

let failed = 0;
const ok = (cond, what, more = "") => {
  console.log(`${cond ? "  ok  " : "  FAIL"} ${what}${more ? `  (${more})` : ""}`);
  if (!cond) failed++;
};

const PLATE = "[data-mid-plate] [data-mid-ask]";
const browsers = [];
async function as(who, w, o = {}) {
  const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: W, height: 844, headers: w.headers, ...o });
  // The game jumps on by minutes here, which the page takes for having been away: carry on, as somebody watching would be.
  const on = b.page.getByRole("button", { name: /carry on live/i });
  await b.page.addLocatorHandler(on, () => on.click());
  await b.page.context().addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    })
  );
  browsers.push(b);
  return b;
}

async function goLive(p, w, clock = null) {
  // Where an account got to on another phone would be taken up here.
  await db.query("DELETE FROM sports_places WHERE league = $1", [w.league]);
  await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
  await p.evaluate(([k, c]) => (c ? localStorage.setItem(k, JSON.stringify(c)) : localStorage.removeItem(k)), [`gys-sport-clock:${w.league}:${w.event}`, clock]);
  const to = `${BASE}/league/${w.league}/week?page=live&league=${encodeURIComponent(w.league)}&event=${w.event}${clock ? "" : "&go=live"}`;
  // (A dev server that's still making the page drops the first ask for it.)
  await p.goto(to, { waitUntil: "load", timeout: 90000 }).catch(async (e) => {
    if (!/ERR_ABORTED/.test(e.message)) throw e;
    await p.waitForTimeout(5000);
    await p.goto(to, { waitUntil: "load", timeout: 90000 });
  });
  const ready = p.locator("[data-sport-chat-input]");
  const pick = p.locator('[data-watch-other="live"]');
  // The view opens as a game to come until its first read says it's on.
  await ready.or(pick).first().waitFor({ timeout: 90000 });
  if (!clock) {
    await pick.waitFor({ timeout: 6000 }).catch(() => {});
    if (await pick.count()) {
      await pick.click();
      // Sports scores held (the default): it asks before showing one.
      await p.getByRole("button", { name: "Show it", exact: true }).click({ timeout: 4000 }).catch(() => {});
    }
  }
  await ready.waitFor({ timeout: 20000 });
  await p.waitForTimeout(2500);
}

const box = (p, sel) => p.locator(sel).first().boundingBox();
const said = (p, sel) => p.locator(sel).first().textContent({ timeout: 3000 }).then((x) => x.replace(/\s+/g, " ").trim(), () => "");
const there = (p, sel, timeout = 20000) => p.locator(sel).first().waitFor({ timeout }).then(() => true, () => false);
const goes = (p, sel, timeout) => p.locator(sel).first().waitFor({ state: "detached", timeout }).then(() => true, () => false);

const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
async function main() {
  const pool = db;
  const w = await live.up(pool, { into: 20, speed: 1, seasons: ["slate"] });
  w.replay.pause();
  try {
    console.log(`[call-prompts] at ${W}`);
    if (OUT) fs.mkdirSync(OUT, { recursive: true });
    const reader = await signIn({ user: fixture.username("alex"), pass: fixture.PASSWORD, headers: w.headers });
    // Where the game would ask, from what the phone reads.
    const read = (await reader.call("GET", `/api/sports/matchup?league=${encodeURIComponent(w.league)}&event=${w.event}&away=${w.away.id}&home=${w.home.id}`)).body;
    const s = require("../../tests/fixtures/espn/nfl-401872958.json");
    const plays = sportOf("football/nfl").timeline(s).filter((x) => !x.final);
    const sides = [w.away, w.home].map((t) => ({ id: t.id, short: t.short, abbr: t.abbreviation }));
    const pc = s.pickcenter?.[0];
    const plan = questionsOf({ league: w.league, plays, sides, total: read?.line?.total ?? pc?.overUnder ?? null, homeBy: pc?.spread != null ? -pc.spread : null, projections: read?.players ?? [], people: Object.values(sportOf("football/nfl").readBox(s).people), injuries: [], calls: [], starts: Date.parse(s.header.competitions[0].date) });
    console.log(plan.map((x) => `        ${new Date(x.at).toISOString().slice(11, 19)} ${x.kind.padEnd(9)} ${x.text}  ${Object.values(x.odds ?? {}).join("/")}`).join("\n"));
    const settles = (x) => {
      for (let i = plays.findIndex((p) => p.id === x.id); i < plays.length; i++) {
        const v = standingOf(x.make, plays.slice(0, i + 1), false);
        if (v.answer) return { at: Date.parse(plays[i].at), answer: v.answer };
      }
      return { at: w.last + 60_000, answer: standingOf(x.make, plays, true).answer };
    };
    const rows = async () =>
      (
        await pool.query(
          `SELECT c.id, c.play, c.came, c.make->>'call' AS call, (SELECT json_object_agg(a.who, a.answer) FROM midgame_call_answers a WHERE a.call_id = c.id) AS said FROM midgame_calls c WHERE c.couch_id = $1 ORDER BY c.at`,
          [w.couchId]
        )
      ).rows;
    const outside = async () => {
      const { rows: n } = await pool.query(
        `SELECT (SELECT count(*)::int FROM leagues WHERE couch_id = $1) AS games, (SELECT count(*)::int FROM chat_messages) AS lines, (SELECT count(*)::int FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE l.couch_id = $1) AS seats,
                (SELECT count(*)::int FROM show_follows) AS follows, (SELECT count(*)::int FROM notifications) AS bell, (SELECT count(*)::int FROM league_changes) AS changes`,
        [w.couchId]
      ).catch(async () => pool.query("SELECT (SELECT count(*)::int FROM leagues WHERE couch_id = $1) AS games, (SELECT count(*)::int FROM chat_messages) AS lines, (SELECT count(*)::int FROM show_follows) AS follows", [w.couchId]));
      const hub = (await reader.call("GET", `/api/couches/${w.couchId}/hub`)).body;
      const text = JSON.stringify(hub, (k, v) => (/at$|now|since|time|version/i.test(k) ? undefined : v));
      return { ...n[0], hub: text.length, calls: /midgame|rushing yards by|score on their next drive|points between them/.test(text) };
    };
    /** The game taken back to a moment, before a page opens on it: the server keeps an answer 4 s (live-proxy.ts FLOOR_MS), so a page opened
     *  at once read the game where the section before had left it, over, and waited for a live view that never came. */
    const back = async (at) => {
      w.replay.set(at);
      await new Promise((r) => setTimeout(r, 4500));
    };
    const shot = (p, name) => (OUT ? p.screenshot({ path: path.join(OUT, `${name}.png`) }) : null);
    /** To a break, as a phone that's been watching gets it. */
    const upTo = async (x, p) => {
      w.replay.set(x.at - 15_000);
      await p.waitForTimeout(7000);
      w.replay.set(x.at + 1000);
    };
    const words = (p) => said(p, `${PLATE}`);
    /** With who the faces are, as they're said aloud. */
    const marked = (p) => p.locator(PLATE).first().innerHTML().catch(() => "");

    if (ONLY.includes("called")) {
      // Somebody's hurt, and ESPN writes it into the break's own play once he's been asked about: called off, for whoever's answered and for whoever hasn't.
      const { page: p } = await as("alex", w);
      const two = plan.filter((y) => y.kind === "player" && y.make.call !== "quick").slice(0, 2);
      let r = [];
      const raw = [...(w.replay.summary.drives.previous ?? []), ...(w.replay.summary.drives.current ? [w.replay.summary.drives.current] : [])].flatMap((d) => d.plays ?? []);
      for (const [i, x] of two.entries()) {
        const who = Object.values(sportOf("football/nfl").readBox(s).people).find((y) => y.id === x.people[0]);
        const [first, ...rest] = who.name.split(" ");
        await back(x.at - 60_000);
        if (!i) await goLive(p, w);
        await upTo(x, p);
        ok(await there(p, PLATE, 20000), `${i ? "not answered" : "answered"}: asked`, await words(p));
        if (!i) {
          await p.locator(`${PLATE} [data-mid-answer]`).first().click();
          await p.locator(`${PLATE} [data-mid-size="10"]`).click();
          await there(p, '[data-mid-phase="said"]', 65000);
          await goes(p, PLATE, 8000);
        }
        const play = raw.filter((y) => String(y.id) === x.id);
        const was = play.map((y) => y.text);
        for (const y of play) y.text += ` ${[w.away, w.home].find((t) => t.id === who.team).abbreviation}-${first.slice(0, 2)}.${rest.join(" ")} was injured during the play.`;
        ok(await there(p, '[data-mid-result="off"]', 45000), "he's hurt: it's called off");
        await p.waitForTimeout(1200);
        const said_ = await said(p, "[data-mid-plate]");
        ok(/called off/i.test(said_) && /hurt/i.test(said_) && /Everybody’s chips go back/.test(said_) && /your 20 too/.test(said_) === !i, "...it says why, and that his 20 came back", said_);
        await shot(p, `c${i + 1}-called-off`);
        await goes(p, PLATE, 9000);
        await p.waitForTimeout(1500);
        if (!i) {
          ok((await p.locator("[data-mid-bank]").first().getAttribute("data-mid-bank")) === "200", "...and he has his 200");
          // The server's own word for it, at its next look at the plays (half a minute old at most) that somebody's read asks for.
          for (let k = 0; k < 90 && r[0]?.came == null; k++) (await p.waitForTimeout(1000), (r = await rows()));
          ok(r.length === 1 && r[0].came === "off", "one kept, with nobody right or wrong", JSON.stringify(r));
        }
        // As it was: what's asked next goes by who's in the game.
        play.forEach((y, k) => (y.text = was[k]));
      }
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      await p.close();
    }

    if (ONLY.includes("quick")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      const { page: p } = await as("alex", w);
      const x = plan.find((y) => y.make.call === "quick" && lineOn(y.make, w.home.id) != null && settles(y).answer !== "off" && settles(y).at > y.at + 90_000);
      await back(x.at - 60_000);
      await goLive(p, w);
      await upTo(x, p);
      ok(await there(p, PLATE), "a quick one's asked", await words(p));
      await p.waitForTimeout(900);
      await shot(p, "q1-ask");
      await p.locator(`${PLATE} [data-mid-answer]`).first().click();
      await p.locator(`${PLATE} [data-mid-size="10"]`).click();
      await p.waitForTimeout(600);
      await shot(p, "q2-mine");
      await there(p, '[data-mid-phase="said"]', 65000);
      await goes(p, PLATE, 8000);
      if ((await p.locator('[data-wa-chip="calls"]').getAttribute("aria-selected")) !== "true") await p.locator('[data-wa-chip="calls"]').click();
      ok(await there(p, `[data-line-at="${lineOn(x.make, w.home.id)}"]`, 5000), "where they have to get to is on the grass");
      await p.waitForTimeout(700);
      await shot(p, "q3-riding");
      const end = settles(x);
      const mid = plays.filter((y) => Date.parse(y.at) > x.at && Date.parse(y.at) < end.at && /rush|catch|incomplete/.test(y.kind)).at(-1);
      if (mid) {
        w.replay.set(Date.parse(mid.at) + 2000);
        await p.waitForTimeout(13_000);
        await shot(p, "q4-nearer");
        console.log(`        ${await said(p, '[data-wa-row="calls"]')}`);
      }
      w.replay.set(end.at + 1500);
      ok(await there(p, "[data-mid-plate] [data-mid-result]", 30000), "settled, it comes back", await said(p, "[data-mid-result]"));
      await p.waitForTimeout(700);
      await shot(p, "q5-settled");
      ok((await p.locator("[data-mid-plate] [data-mid-result]").getAttribute("data-mid-result")) === (end.answer === Object.keys(x.odds)[0] ? "right" : "wrong"), "as the plays have it", end.answer);
      ok((await p.locator("[data-line-at]").count()) === 0, "and the line's gone");
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      await p.close();
    }

    if (ONLY.includes("walked")) {
      const before = await outside();
      const { page: p } = await as("alex", w);
      const x = plan.find((y) => y.kind === "player" && y.make.call !== "quick") ?? plan[0];
      await back(x.at - 60_000);
      await goLive(p, w);
      ok((await p.locator(PLATE).count()) === 0, "nothing's asked between breaks");
      await upTo(x, p);
      await p.waitForTimeout(4500);
      ok((await p.locator(PLATE).count()) === 0, "nor in the first seconds of one: what happened is seen first");
      ok(await there(p, PLATE), "asked at the break", await words(p));
      await p.waitForTimeout(900);
      await shot(p, "1-ask");
      if (!(await p.locator(PLATE).count())) throw new Error(`no plate at ${await said(p, "[data-sport-where]")}: ${await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /prompt/.test(k))))}`);
      const [plate, top, chat, field] = [await box(p, "[data-mid-plate] > div"), await box(p, "[data-sport-top]"), await box(p, "[data-sport-chat]"), await box(p, "[data-wa-overview]")];
      ok(plate.y >= top.y + top.height - 1 && plate.y >= field.y + field.height - 1, "it hangs from the field's edge, clear of the field and the score", `${Math.round(plate.y)} under ${Math.round(top.y + top.height)}`);
      ok(plate.height <= 270 && plate.y + plate.height < chat.y + chat.height * 0.7, "...over the chat's oldest lines, and the last ones clear of it", `${Math.round(plate.height)} px`);
      // (Off the plate: a pointer resting on it holds its time.)
      await p.mouse.move(4, 4);
      await p.waitForTimeout(1_200);
      const over = () => p.locator("[data-calls-next]").innerText({ timeout: 2000 }).catch(() => "");
      ok(/^(1:00|0:[45]\d) to call$/i.test(await over()), "how long there is, over the Calls chip", await over());
      const odds = await p.locator(`${PLATE} [data-mid-odds]`).evaluateAll((els) => els.map((e) => Number(e.dataset.midOdds)));
      ok(odds.length === 2 && odds[0] + odds[1] === 100, "each answer says how likely it is", odds.join(" and "));
      ok(await p.locator(`${PLATE} [data-mid-answer]`).evaluateAll((els) => els.length === 2 && els.every((e) => e.getBoundingClientRect().height >= 48 && [...e.querySelectorAll("b")].every((b) => b.scrollWidth <= b.clientWidth))), "two answers, 48 px and whole");
      const [first, second] = [p.locator(`${PLATE} [data-mid-answer]`).first(), p.locator(`${PLATE} [data-mid-answer]`).nth(1)];
      const tray = p.locator(`${PLATE} [data-mid-stake]`);
      ok((await tray.getAttribute("aria-label").catch(() => "")) === "Chips. 10 of your 200" && (await tray.locator("[data-mid-size]").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-label")}${e.getBoundingClientRect().width >= 40 && e.getBoundingClientRect().height >= 40 ? "" : " small"}`).join(", "))) === "Put 5 on it, Put 10 on it, Put 20 on it", "three chips, each 40 px to a thumb and said aloud; ten goes with an answer");
      await first.click();
      await p.waitForTimeout(500);
      const yours = () => p.locator("[data-chip-you]").first().evaluate((e) => `${e.dataset.bet} on ${e.closest("[data-side]")?.dataset.side}`, null, { timeout: 1500 }).catch(() => "nothing");
      const [one, two] = [await first.getAttribute("data-mid-answer"), await second.getAttribute("data-mid-answer")];
      const put = async (n) => (await tray.locator(`[data-mid-size="${n}"]`).click({ timeout: 1500 }).catch(() => {}), await p.waitForTimeout(380));
      const less = async () => (await p.locator(`${PLATE} [data-pile-back]`).first().click(), await p.waitForTimeout(380));
      ok((await yours()) === `10 on ${one}`, "his 10 is on the answer he tapped", await yours());
      await less();
      ok((await yours()) === `0 on ${one}` && /still counts/.test(await words(p)), "taken back, his answer stands", `${await yours()}: ${await words(p)}`);
      await put(20);
      await put(20);
      ok((await yours()) === `40 on ${one}` && /wins \d+/.test(await words(p)) && /the most/.test(await words(p)), "two 20s are 40, and that's the most", await words(p));
      await put(5);
      ok((await yours()) === `40 on ${one}`, "...nothing more goes on");
      ok(!/Ada|Max/.test(await words(p)), "nobody else's shows yet", await words(p));
      await shot(p, "2-mine");
      ok((await rows()).length === 0, "...nothing's sent yet");
      await p.waitForTimeout(6000);
      ok((await rows()).length === 1 && (await p.locator('[data-mid-phase="mine"]').count()) === 1, "in, and it's still up, and his to change");
      await shot(p, "3-in");
      await second.click();
      await p.waitForTimeout(450);
      ok((await yours()) === `40 on ${two}`, "the other answer, and all of it goes across", await yours());
      await less();
      ok((await yours()) === `20 on ${two}`, "...and a tap takes one back", await yours());
      await shot(p, "3a-changed");
      ok(await there(p, '[data-mid-phase="said"]', 62000), "its minute's up: it shuts");
      await p.waitForTimeout(400);
      await shot(p, "3-said");
      ok(/Ada/.test(await marked(p)) && /Max/.test(await marked(p)), "the computer players' answers, and his", await words(p));
      const want = await second.getAttribute("data-mid-answer").catch(() => null);
      let r = await rows();
      ok(r.length === 1 && Object.keys(r[0].said).length === 3 && (!want || Object.entries(r[0].said).some(([k, v]) => !k.startsWith("bot:") && v === want)), "one call, his last answer and theirs", JSON.stringify(r[0]?.said));
      await p.waitForTimeout(250);
      await shot(p, "3b-flies");
      ok(await goes(p, PLATE, 8000), "the plate goes");
      ok(await there(p, "[data-mid-chip]", 4000), "...whose it is in the Calls chip");
      ok(/^Call (in \d+:\d\d|at break|at half)$/i.test(await over()), "...and when the next one comes over it", await over());
      const mine = Object.entries(r[0].said).find(([k]) => !k.startsWith("bot:"))[1];
      // (The shelf's door: open already, a tap would close it.)
      if ((await p.locator('[data-wa-chip="calls"]').getAttribute("aria-selected")) !== "true") await p.locator('[data-wa-chip="calls"]').click();
      ok(await there(p, "[data-mid-row] [data-riding]", 4000), "Calls chosen, the row watches it", await said(p, "[data-mid-row]"));
      ok(/(Yes|No)\s*20 wins \d+/.test(await said(p, "[data-mid-row] [data-riding]")) && (await p.locator("[data-mid-row] [data-mid-climb]").count()) === 1, "...the number so far, the one to reach, what he said");
      // Something gained since, and it's on the bar.
      const end = settles(x);
      const climbs = plays.filter((y) => Date.parse(y.at) > x.at && Date.parse(y.at) < end.at && y.deltas?.[x.people[0]]);
      const some = climbs.find((y) => Object.values(y.deltas[x.people[0]]).some((v) => v > 3));
      if (some) {
        const was = await p.locator("[data-mid-row] [data-mid-climb]").getAttribute("data-mid-climb");
        w.replay.set(Date.parse(some.at) + 2000);
        // The next read brings it: 6 to 11 s by the page's own clock (2026-12-22), so it's waited for, 15 at most.
        const climb = () => p.locator("[data-mid-row] [data-mid-climb]").getAttribute("data-mid-climb").catch(() => null);
        for (let i = 0; i < 30 && [null, was].includes(await climb()); i++) await p.waitForTimeout(500);
        const now = await climb();
        ok(now !== null && now !== was, "the bar follows the play", `${was} to ${now}`);
        await shot(p, "4-watch");
      }
      w.replay.set(end.at - 20_000);
      await p.waitForTimeout(8000);
      w.replay.set(end.at + 1500);
      ok(await there(p, "[data-mid-plate] [data-mid-result]", 25000), "settled, it comes back", await said(p, "[data-mid-result]"));
      await p.waitForTimeout(700);
      await shot(p, "5-settled");
      const right = end.answer === mine;
      ok((await p.locator("[data-mid-plate] [data-mid-result]").getAttribute("data-mid-result").catch(() => null)) === (right ? "right" : "wrong"), right ? "...right" : "...wrong, with how close", `${end.answer}, he said ${mine}`);
      ok(await goes(p, "[data-mid-plate] [data-mid-result]", 7000), "...for four seconds");
      await p.waitForTimeout(1500);
      const chip = await said(p, '[data-wa-chip="calls"]');
      await p.locator('[data-wa-door="calls"]').click();
      await there(p, "[data-sport-calls-card] [data-mid-table]", 6000);
      const tally = await said(p, "[data-sport-calls-card] [data-mid-table]");
      const bank = await p.locator('[data-wa-chip="calls"] [data-mid-bank]').getAttribute("data-mid-bank").catch(() => null);
      ok(tally.includes(`You${right ? 1 : 0} of 1 right${bank}`) && (right ? Number(bank) > 200 : Number(bank) === 180), "the chip and the table say the same", `${chip} | ${tally}`);
      await p.waitForTimeout(900);
      await shot(p, "6b-the-calls");
      await p.locator('[data-wa-chip="calls"]').click();
      await p.waitForTimeout(900);
      await shot(p, "6-counted");

      // Ignored, then let go by.
      const next = plan.find((y) => y.at > end.at + 5 * 60_000 && y.kind !== "half" && settles(y).at > y.at + 60_000);
      const from = Date.now();
      await upTo(next, p);
      ok(await there(p, PLATE), "asked again at a later break", await words(p));
      await p.waitForTimeout(700);
      await shot(p, "7-another");
      ok(!(await goes(p, PLATE, 40000)), "forty seconds on it's still there: there's a minute to answer");
      ok(await goes(p, PLATE, 30000), "left alone, it goes by itself");
      ok(await there(p, "[data-mid-open]", 3000), "...and waits in the Calls row, unmarked", await said(p, "[data-mid-row]"));
      ok(!/miss|answer/i.test(await said(p, "[data-mid-row]")), "...with nothing asking twice");
      await shot(p, "8-ignored");
      await p.waitForTimeout(3000);
      ok((await p.locator(PLATE).count()) === 0, "...it doesn't come back");
      await p.locator("[data-mid-open]").click();
      ok(await there(p, "[data-mid-row] [data-mid-answer]", 3000), "a tap asks it there");
      await p.waitForTimeout(500);
      await shot(p, "8b-row-asks");
      await p.locator("[data-mid-row] [data-mid-answer]").first().click();
      for (let n = 0; n < 24 && (await rows()).length < 2; n++) await p.waitForTimeout(500);
      ok((await rows()).length === 2, "...and it's answered there");
      // (His for its minute there too. Here the next comes eleven minutes on in a few seconds, so that's waited out.)
      await there(p, "[data-mid-row] [data-riding]", 64000);
      const half = plan.find((y) => y.kind === "half") ?? plan.find((y) => y.at > next.at + 5 * 60_000);
      // The 2nd half's own comes eleven minutes into half-time with no play to bring it: a phone counts those by its own clock, so that's what's moved on here.
      const since = plays.findLast((y) => Date.parse(y.at) <= half.at);
      const quiet = Date.parse(since.at) <= next.at ? half.at - Date.parse(since.at) - (Date.now() - from) : 0;
      await upTo(half, p);
      if (quiet > 0) await p.evaluate((by) => void ((was) => (Date.now = () => was() + by))(Date.now.bind(Date)), quiet);
      ok(await there(p, PLATE), "asked at the half", await words(p));
      await p.waitForTimeout(700);
      await shot(p, "9-half");
      await p.locator("[data-mid-away]").click();
      ok(await there(p, '[data-fewer="offer"]', 3000), "skipped, fewer are offered for a moment");
      await p.waitForTimeout(500);
      await shot(p, "10-put-away");
      await p.locator('[data-fewer="offer"] button').click();
      await p.waitForTimeout(300);
      ok(/Only the big ones now/.test(await said(p, '[data-fewer="done"]')), "...and only the big ones come", await said(p, '[data-fewer="done"]'));
      // Whether they come up is with your calls: the Plays door, your calls' card (its own, with none yet).
      const toCalls = async () => {
        if (!(await p.locator('[data-often="all"]').count())) await p.locator('[data-sport-door="plays"]').click();
        await p.waitForTimeout(700);
        if (!(await p.locator('[data-often="all"]').count())) await p.locator("[data-sport-yours-calls] button").first().click();
        await p.waitForTimeout(500);
        // Out from under the pinned overview, for the tap.
        await p.locator('[data-often="all"]').evaluate((el) => el.scrollIntoView({ block: "end" }));
        await p.waitForTimeout(300);
      };
      await toCalls();
      const sw = p.locator('[data-often="all"]');
      ok((await sw.getAttribute("aria-checked")) === "false" && (await p.locator('[data-often="big"]').getAttribute("aria-checked")) === "true", "the same three ways, with your calls");
      await sw.evaluate((el) => el.click());
      ok((await sw.getAttribute("aria-checked")) === "true", "...every ad break again");
      await p.waitForTimeout(300);
      await shot(p, "11-switch");
      await p.locator('[data-sport-door="plays"]').click();
      // To the end: the night's count.
      w.replay.set(w.last + 60_000);
      await there(p, "[data-mid-tally], [data-sport-recap]", 40000);
      ok(await there(p, "[data-mid-tally]", 15000), "at the final, the night's calls", await said(p, "[data-mid-tally]"));
      await p.waitForTimeout(500);
      await shot(p, "12-tally");
      const ends = await said(p, "[data-mid-tally]");
      ok((await p.locator("[data-call-tally]").count()) === 0, "...said once");
      await goes(p, "[data-mid-tally]", 14000);
      await p.waitForTimeout(400);
      const line = await said(p, "[data-call-tally]");
      const mineN = /You (\d+)/.exec(line)?.[1];
      ok(mineN != null && new RegExp(`You\\d of \\d right${mineN}`).test(ends), "...the same points in the line after", `${ends} | ${line} | ${await said(p, '[data-wa-chip="calls"]')}`);
      r = await rows();
      ok(r[0].came === end.answer, "...and the server has what was right, kept", r.map((y) => y.came).join());
      const after = await outside();
      ok(JSON.stringify({ ...before, hub: 0 }) === JSON.stringify({ ...after, hub: 0 }) && !after.calls, "nothing of it anywhere else: no game, seat, follow, chat line, bell or change, and not in the hub", JSON.stringify([before, after]));
    }

    if (ONLY.includes("together")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      const x = plan.find((y) => y.kind === "drive") ?? plan[1];
      // Alex has said they're watching, so riley isn't alone. (Sam's the one behind: in the first part alex saw this game to its end, and nobody's asked what
      // they've been told.)
      await reader.call("POST", `/api/sports/watching?couch=${w.couchId}`, { league: w.league, game: w.event, on: true });
      const { page: r } = await as("riley", w);
      await back(x.at - 60_000);
      await goLive(r, w);
      await upTo(x, r);
      ok(await there(r, PLATE), "riley, live, is asked too", await words(r));
      const hers = await r.locator(PLATE).getAttribute("data-mid-ask").catch(() => null);
      await r.locator(`${PLATE} [data-mid-answer]`).nth(1).click();
      await r.waitForTimeout(6500);
      // The live game's far on when sam gets there on a clock of their own.
      w.replay.set(x.at + 25 * 60_000);
      const { page: p } = await as("sam", w);
      await goLive(p, w, { mode: "synced", at: x.at - 12_000, wall: Date.now(), running: true });
      ok(await there(p, PLATE, 60000), "sam, behind on a clock of their own, is asked at their own moment", await words(p));
      ok((await p.locator("[data-sport-clock]").getAttribute("data-sport-clock")) === "synced", "...on his own clock");
      ok((await p.locator(PLATE).getAttribute("data-mid-ask").catch(() => null)) === hers, "...the same call at the same play");
      await p.waitForTimeout(700);
      await shot(p, "20-behind");
      ok(/riley.s in|gone if it/i.test(await words(p)), "...that she's answered (or, on a phone's first two, what a miss costs), never what", await words(p));
      const api = (await reader.call("GET", `/api/sports/midgame?couch=${w.couchId}&league=${encodeURIComponent(w.league)}&event=${w.event}&at=${x.at + 10_000}&v=2`)).body;
      ok(api.calls?.length === 1 && api.calls[0].answers === null && api.calls[0].came === null, "...nor does the server say, nor how it came out", JSON.stringify(api.calls?.[0]?.who?.map((y) => y.name)));
      await p.locator(`${PLATE} [data-mid-answer]`).first().click();
      // Once the server has his (a busy machine took over 3 s: lane 6 part 65), while the plate's still up.
      let both = "";
      for (const until = Date.now() + 7000; Date.now() < until && !/riley/i.test(both); await p.waitForTimeout(250)) both = await marked(p);
      await shot(p, "21-both");
      ok(/riley/i.test(both), "his in, hers shows", both || (await words(p)));
      // (His to change for his whole minute, or till it's snapped on his own screen.)
      ok(await goes(p, PLATE, 70000), "it shuts in his own time");
      ok((await rows()).length === 1 && Object.keys((await rows())[0].said).length === 2, "one call, two people's answers, no computer players");
      await p.waitForTimeout(1500);
      const [told, chip] = [await p.locator("[data-mid-result]").count(), await p.locator("[data-mid-chip]").count()];
      ok(told === 0 && chip === 1, "its result held from him, though the live game has it", `${told} told, ${chip} on the chip`);
      await p.close();

      // Two first answers in the same moment: one call; and none from riley, who's had the game live since. And what can't be one is refused.
      const z = plan.find((q) => q.id !== x.id);
      const put = async (who, more = {}) => (await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers })).call("POST", `/api/sports/midgame?couch=${w.couchId}`, { v: 2, league: w.league, event: w.event, play: z.id, at: z.at, make: z.make, answer: Object.keys(z.odds)[0], moment: z.at + 9000, ...more });
      // (Each behind there, by a clock of their own: without one they're live, and it's long shut.)
      for (const who of ["jordan", "riley", "sam"]) {
        const [mine, wall] = [await signIn({ user: fixture.username(who), pass: fixture.PASSWORD, headers: w.headers }), Date.now()];
        await mine.call("POST", "/api/sports/places", { game: w.event, league: w.league, place: { wall, moment: z.at + 9000, words: "Q2", mode: "synced", running: false }, clock: { mode: "synced", at: z.at + 9000, wall, running: false } });
      }
      const all = await Promise.all(["jordan", "riley", "sam"].map((who) => put(who)));
      const at = (await rows()).filter((q) => q.play === z.id);
      ok(all.map((q) => q.status).join() === "200,409,200" && at.length === 1 && Object.keys(at[0].said).length === 2, "two first answers at once are one call, and somebody who's had it live since has none", JSON.stringify(all.map((q) => q.status)));
      const bad = [await put("sam", { answer: "maybe" }), await put("sam", { play: "p1", at: z.at - 40 * 60_000, make: { ...z.make, call: "drive" } }), await put("sam", { moment: Date.now() }), await put("casey")];
      ok(bad.map((q) => q.status).join() === "409,400,409,404", "an answer it hasn't got, a call that isn't one, too late, and someone off the couch are refused", bad.map((q) => `${q.status} ${q.body?.error}`).join(" | "));

      // Riley's own call over the app's.
      const y = plan.find((z) => z.at > x.at + 12 * 60_000 && z.kind !== "half") ?? plan[4];
      const { page: q } = await as("alex", w);
      await back(y.at - 60_000);
      await goLive(q, w);
      await upTo(y, q);
      ok(await there(q, PLATE), "alex, live, is asked", await words(q));
      const hr = await signIn({ user: fixture.username("riley"), pass: fixture.PASSWORD, headers: w.headers });
      const team = sides[1];
      const after = plays.filter((z) => Date.parse(z.at) <= y.at && z.unit).at(-1).id;
      const made = await hr.call("POST", `/api/sports/start?couch=${w.couchId}`, { game: "make", tell: false, league: w.league, team: w.home.id, games: [w.event], only: true, make: { kind: "call", stat: "", call: "drive", ofName: team.short, part: { from: { kind: "next-unit", after }, to: { kind: "unit" } }, words: { label: `${team.short}' next drive`, in: `on the ${team.short}' next drive`, the: `the ${team.short}' next drive`, closes: "at the drive's first snap" } } });
      ok(made.status === 200, "riley makes a call of her own", `${made.status} ${made.body?.error ?? ""}`);
      // Its line's in the chat once her ten seconds to undo are up.
      const came = await there(q, "[data-mid-person]", 75000);
      ok(came, "her call comes up, a size up, her face on it, and the app's has gone", await words(q));
      await q.waitForTimeout(700);
      await shot(q, "22-person");
      if (came) {
        await q.locator("[data-mid-person] [data-mid-answer]").first().click();
        await q.locator('[data-mid-phase="said"]').waitFor({ timeout: 20000 }).catch(() => {});
        await q.waitForTimeout(300);
        await shot(q, "23-person-said");
        const { rows: a } = await pool.query("SELECT count(*)::int AS n FROM game_answers WHERE league_id = $1", [made.body.leagueId]);
        ok(a[0].n === 1, "...answered on her call", String(a[0].n));
      }
      await q.close();
      await r.close();
    }

    if (ONLY.includes("short")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      const x = plan.find((y) => y.kind === "player" && y.make.call !== "quick") ?? plan[0];
      // Two answers fit a 667 px phone's chat, chips and all: the card. On one shorter still, the row.
      const { page: s } = await as("alex", w, { height: 667, motion: "reduce" });
      await back(x.at - 60_000);
      await goLive(s, w);
      await upTo(x, s);
      ok(await there(s, PLATE), "a 667 px phone: the card", await words(s));
      await s.waitForTimeout(500);
      const [card, pane] = [await box(s, `${PLATE} [data-tray]`), await box(s, "[data-sport-chat]")];
      ok(card.y + card.height <= pane.y + pane.height, "...whole, clear of where you type", `${Math.round(card.y + card.height)} over ${Math.round(pane.y + pane.height)}`);
      await shot(s, "29-short-card");
      await s.close();
      const { page: p } = await as("alex", w, { height: 600, motion: "reduce" });
      await back(x.at - 60_000);
      await goLive(p, w);
      await p.waitForTimeout(500);
      const room = (await box(p, "[data-sport-chat]")).height;
      await upTo(x, p);
      ok(await there(p, "[data-mid-row] [data-mid-answer]"), `on a shorter one (${Math.round(room)} px of chat) the row asks`, await said(p, "[data-mid-row]"));
      ok((await p.locator(PLATE).count()) === 0, "...and no plate");
      await p.waitForTimeout(500);
      await shot(p, "30-short");
      ok(await p.locator("[data-mid-row] [data-mid-answer]").evaluateAll((els) => els.length === 2 && els.every((e) => e.getBoundingClientRect().height >= 44 && e.getBoundingClientRect().width >= 44)), "both answers 44 px");
      await p.locator("[data-mid-row] [data-mid-answer]").first().click();
      await p.waitForTimeout(3300);
      // (Three seconds are his to change it; theirs show once the server has his, which a busy PC is slower to say.)
      for (const until = Date.now() + 7000; Date.now() < until && !/Ada|Max/.test(await said(p, "[data-mid-row]")); ) await p.waitForTimeout(250);
      await shot(p, "31-short-said");
      ok(/Ada|Max/.test(await said(p, "[data-mid-row]")), "...then what they said", await said(p, "[data-mid-row]"));
      const end = settles(x);
      w.replay.set(end.at - 20_000);
      await p.waitForTimeout(9000);
      w.replay.set(end.at + 1500);
      ok(await there(p, "[data-mid-row] [data-mid-result]", 25000), "...and how it went", await said(p, "[data-mid-row]"));
      await p.waitForTimeout(400);
      await shot(p, "32-short-settled");
      await p.close();
      const { page: t } = await as("alex", w, { motion: "reduce" });
      const y = plan.find((z) => z.at > end.at + 5 * 60_000 && z.kind !== "half");
      await back(y.at - 60_000);
      await goLive(t, w);
      await upTo(y, t);
      ok(await there(t, PLATE), "less motion asked for: it still comes", await words(t));
      ok(!/mid-in/.test(await t.locator("[data-mid-plate] > div").evaluate((e) => getComputedStyle(e).animationName)), "...with no slide");
      ok(await t.locator("[data-mid-left]").evaluate((e) => getComputedStyle(e).display === "none").catch(() => true), "...and no line running down");
      await shot(t, "33-reduced");
      await t.close();
    }

    if (ONLY.includes("off")) {
      await pool.query("DELETE FROM midgame_calls WHERE couch_id = $1", [w.couchId]);
      const { page: p } = await as("alex", w);
      await p.goto(`${BASE}/offline.html`, { waitUntil: "load" });
      await p.evaluate(() => localStorage.setItem("gys-call-prompts", "off"));
      const x = plan[1];
      await back(x.at - 60_000);
      await goLive(p, w);
      await upTo(x, p);
      ok(!(await there(p, PLATE, 15000)), "off, nothing's asked");
      await p.evaluate(() => localStorage.removeItem("gys-call-prompts"));
      const y = plan[2];
      await back(y.at - 60_000);
      await goLive(p, w);
      // (Letters in the box, or a key just now: the cursor alone isn't writing, writing.ts.)
      await p.locator("[data-sport-chat-input]").fill("hang on");
      await upTo(y, p);
      ok(!(await there(p, PLATE, 13000)), "nor while he's typing");
      await p.locator("[data-sport-chat-input]").fill("");
      await p.locator("[data-sport-chat-input]").blur();
      ok(await there(p, PLATE, 5000), "...it comes once he's done");
      await p.locator("[data-sport-chat-input]").fill("and");
      ok(await goes(p, PLATE, 3000), "...and goes if he starts again");
      await p.close();
    }
    ok(browsers.every((b) => b.errors.length === 0), "no page errors", browsers.flatMap((b) => b.errors).slice(0, 3).join(" | "));
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    if (!KEEP) await live.down(pool, w);
    await pool.end().catch(() => {});
  }
  console.log(failed ? `[call-prompts] ${failed} failed` : "[call-prompts] all ok");
  process.exit(failed ? 1 : 0);
}
main().catch((e) => (console.error(e), process.exit(1)));
