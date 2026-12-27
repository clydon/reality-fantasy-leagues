/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The party's own screens, for the phones on the front page and on the door of /play (scripts/front/screens.js): the built page of gameyourshow.com/play, this PC's own rooms, and five made-up
// friends in one of them on a football game that's on (party-game.js: a real one that's long over, played as if it were now). Real pages, and pretend phones that answer and talk. ESPN is answered
// from here and what everybody says is written here, so it's the same evening every time.
//
//   const p = await party({ dir, port, evening: "half" })      dir: the built page (scripts/play/build.js --out=<dir> --rooms=http://localhost:<port>)
//       evening: "half"     "A touchdown before halftime?": Maya leads it, you say yes and she says no, and there's one (the front page's)
//                "third"    "Who scores next?", in the two teams' colours: you say the Titans, and it's them (the door's)
//       size, cut           another phone's, and how much of it is in sight (copy.js)
//       both                the front page's: a second room beside it where you say no, for whoever taps it there; and Maya's and Dev's phones as well as yours
//   p.shots                 { you: [tree, ...], no, maya, dev }: STATES of each, as copy.js has them; p.stills: the photo of each
//
// Takes nine minutes, since the waits between two questions are the app's own. Needs the rooms' own packages: `npm install` in rooms/, or
// WRANGLER=<another checkout's rooms/node_modules/wrangler/bin/wrangler.js>.
//
// A QUESTION TOLD is caught twice (the table's own times: sports/midgame/told.ts): the tag down on the answer that's right with everybody's chips still where they put them, and the other side swept
// off with yours paid. Its animations are held at those two moments while they're copied, and let go.
//
// NEVER ON IT: a couch's own picture of a team. Nobody's signed in on these phones, so the page never asks for one (src/play/stand-ins/team-pictures.tsx), and it stops if
// one's there all the same (lettersOnly): both pages are for strangers.
//
// TAKEN OFF as it's copied (clean): every player's name, since no player is on either page.
const path = require("path");
const { launch } = require("../../dev-test/browser");
const { rooms, Phone } = require("../../dev-test/room-stage");
const { serve } = require("../../play/serve");
const FACES = require("../../../src/front2/kit/faces.json");
const { copy } = require("./copy");
const { game } = require("./party-game");

const NAMES = { you: "Alex", maya: "Maya", dev: "Dev", riley: "Riley", sam: "Sam" };
const SIZE = { width: 412, height: 760 };
const STATES = ["ask", "said", "closed", "told", "won", "home"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** What everybody says to each question, in the order they come: which answer, and how many points on it. The last's the one that's kept. */
const EVENINGS = {
  half: [
    { of: /score on this drive/i, you: [1, 20], maya: [1, 40], dev: [1, 10], riley: [0, 20], sam: [0, 10] },
    { of: /touchdown before halftime/i, you: [0, 20], maya: [1, 20], dev: [0, 20], riley: [1, 40], sam: [0, 10] },
  ],
  third: [
    { of: /touchdown before halftime/i, you: [0, 10], maya: [0, 20], dev: [0, 10], riley: [1, 20], sam: [1, 40] },
    { of: /who scores next/i, you: [0, 40], maya: [1, 20], dev: [0, 20], riley: [1, 40], sam: [0, 10] },
  ],
};
/** Who says what: before it starts, while they wait for the one that's kept, and once it's come. */
const TALK = {
  start: [["sam", "Got pizza. Start it"]],
  middle: [["riley", "I have not been right ONCE"], ["dev", "just say yes to everything"], ["sam", "that is not a strategy"], ["maya", "Still first, by the way"]],
  before: [["sam", "THIS drive. I can feel it"]],
};

const NAME = /\s*\b[A-Z][\w']{0,2}\.\s?[A-Z][\w'\u2019-]+/;
/** What's copied, with no player's name in it: the words go and their place stays. */
function clean(tree) {
  const over = (n, line) => {
    const mine = line || (n.h ?? []).includes("line");
    for (const k of n.c ?? []) {
      if (k.k !== "text") {
        over(k, mine);
        continue;
      }
      if (!NAME.test(k.t)) continue;
      // A play's line keeps what it was ("Pass", "Run"); one that's only who did it goes.
      const first = k.t.split(", ")[0];
      k.t = mine && first && !NAME.test(first) ? first : " ";
    }
  };
  over(tree, false);
  return tree;
}

/** No team's picture, and nobody signed in to have one: it stops here rather than on the front page. */
async function lettersOnly(page) {
  const got = await page.evaluate(() => ({
    who: localStorage.getItem("gys-play:who"),
    pictures: [...document.querySelectorAll('[data-team-mark="picture"], [data-team-mark] img, [data-team-code] img')].length + [...document.querySelectorAll(".fp-pic")].filter((e) => getComputedStyle(e).backgroundImage !== "none").length,
  }));
  if (got.who || got.pictures) throw new Error(`a team's own picture, or somebody signed in, on a screen for the front page: ${JSON.stringify(got)}`);
}

/** The question that's up, held at a moment since it was told (ms), or let go again. */
const held = (page, at) => page.evaluate((t) => { for (const el of document.querySelectorAll("[data-table]")) for (const a of el.getAnimations({ subtree: true })) if (t == null) a.play(); else { a.pause(); a.currentTime = t; } }, at);

async function party({ dir, port = 8797, evening = "half", both = false, size = SIZE, cut = null, log = () => {} }) {
  const site = await serve({ port: 0, dir: path.resolve(dir), rooms: true });
  const base = new URL(site.url).port;
  // (A page by another name keeps its own things: each is somebody else's phone.)
  const at = { you: `http://localhost:${base}`, ...(both && { no: `http://no.localhost:${base}`, maya: `http://127.0.0.1:${base}`, dev: `http://three.localhost:${base}` }) };
  const r = await rooms({ port, sites: Object.values(at) });
  const browser = await launch();
  const [phones, shots, stills] = [{}, {}, {}];
  // It begins once they're all in it.
  let g = game(evening, Date.now() + 75_000);
  log(`it'll ask: ${g.asks.slice(0, 2).map((x) => `${x.ask} at ${x.at} s`).join(", ")}`);
  try {
    const context = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await context.route(/espn/, (route) => {
      const u = new URL(route.request().url());
      return /\.(png|jpg)$/.test(u.pathname) || /combiner/.test(u.pathname) ? route.fulfill({ status: 404, body: "" }) : route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(g.answer(u)) });
    });
    for (const k of Object.keys(at)) {
      const page = (phones[k] = await context.newPage());
      [shots[k], stills[k]] = [[], []];
      const [face, colour] = FACES[k === "no" ? "you" : k];
      await page.addInitScript((me) => {
        localStorage.setItem("gys-play:me", me);
        // Yours going home to your points waits till it's been copied before it goes (told.ts TOLD.home).
        const later = window.setTimeout;
        window.setTimeout = (f, ms, ...a) => (ms === 2060 ? ((window.__home = () => f(...a)), 0) : later(f, ms, ...a));
      }, JSON.stringify({ face, colour, name: NAMES[k === "no" ? "you" : k] }));
      await page.goto(`${at[k]}/play`);
      await page.waitForSelector("[data-door]");
    }
    /** A room of them, with whoever has no page of their own a pretend phone. */
    const room = async (n, mine) => {
      const host = phones[mine[0]];
      await host.locator('[data-bar="start-one"]').click();
      await host.locator("[data-watching]").first().click();
      await host.waitForSelector("[data-lobby]");
      const code = await host.locator("[data-letters]").getAttribute("data-letters");
      for (const k of mine.slice(1)) {
        await phones[k].locator("[data-code-box]").first().fill(code);
        await phones[k].locator('[data-door="found"] [data-bar="join"]:not([disabled])').first().click({ timeout: 15_000 });
        await phones[k].waitForSelector("[data-lobby]");
      }
      const pretend = {};
      const has = mine.map((k) => (k === "no" ? "you" : k));
      for (const [i, k] of Object.keys(NAMES).entries()) if (!has.includes(k)) pretend[k] = await new Phone(r, { ip: `10.${n + 9}.0.${i + 4}`, name: NAMES[k], face: FACES[k][0], colour: FACES[k][1] }).join(code);
      return { mine, pretend, host, code };
    };
    const all = [await room(0, both ? ["maya", "you", "dev"] : ["you"]), ...(both ? [await room(1, ["no"])] : [])];
    const say = async (k, x) => {
      for (const a of all) {
        if (a.pretend[k]) a.pretend[k].send({ k: "say", x });
        else if (a.mine.includes(k)) {
          const p = phones[k];
          await p.evaluate(() => document.querySelector("[data-talk-open]")?.click());
          await p.locator("[data-say]").first().fill(x);
          await p.locator("[data-send]").first().click();
          await p.evaluate(() => document.activeElement?.blur());
          await p.keyboard.press("Escape");
        }
      }
      await wait(700);
    };
    const talk = async (l) => { for (const [k, x] of l) await say(k, x).catch((e) => log(`${k} said nothing: ${e.message.split("\n")[0]}`)); };
    await talk(TALK.start);
    for (const a of all) await a.host.locator('[data-bar="start"]').click();
    for (const p of Object.values(phones)) {
      await p.waitForSelector("[data-watch-along]", { timeout: 30_000 });
      // (Once, whether you're on a stream: you aren't.)
      void p.locator('[data-btn="tv-level"]').first().click({ timeout: 60_000 }).catch(() => {});
    }
    log(`everybody's in, ${Math.round((g.start - Date.now()) / 1000)} s before it begins`);

    const take = async (state, k) => {
      await lettersOnly(phones[k]);
      shots[k].push(clean(await copy(phones[k], { hooks: HOOKS, cut })));
      stills[k].push(await phones[k].screenshot());
    };
    const every = async (state) => (await Promise.all(Object.keys(phones).map((k) => take(state, k))), log(state));
    /** Yours: the size first, then the answer, by the page's own hand (on a busy PC a question can be shut by the time a tap's been found room for). */
    const tap = (k, [i, n]) => phones[k].evaluate(async ([i, n]) => {
      document.querySelector(`[data-mid-size="${n}"]`)?.click();
      await new Promise((r) => setTimeout(r, 350));
      document.querySelectorAll("[data-mid-answer]")[i]?.click();
    }, [i, n]);
    const EVENING = EVENINGS[evening];
    for (const [n, q] of EVENING.entries()) {
      const kept = n === EVENING.length - 1;
      const any = Object.values(phones)[0];
      await any.waitForSelector('[data-phase="ask"]', { timeout: 420_000 });
      const [id, words] = await any.evaluate(() => ((e) => [e.dataset.ask, e.innerText.replace(/\s+/g, " ")])(document.querySelector('[data-phase="ask"]')));
      log(`${words.slice(0, 150)}`);
      if (!q.of.test(words)) throw new Error(`it isn't the one that was wanted: ${q.of}`);
      for (const p of Object.values(phones)) await p.waitForSelector('[data-phase="ask"]', { timeout: 15_000 });
      await wait(1200);
      if (kept) await every("ask");
      await Promise.all(Object.keys(phones).map((k) => tap(k, k === "no" ? [1 - q.you[0], q.you[1]] : q[k])));
      await wait(900);
      const since = Date.now();
      if (kept) await every("said");
      // (There's a minute to answer, and a PC with too much on takes most of it over two pictures: the friends would be too late, and it'd be an evening of one.)
      if (Date.now() - since > 15_000) throw new Error(`a picture took ${Math.round((Date.now() - since) / 1000)} s: again, with less on`);
      // (Each room by itself, all at once: the card's only up a few seconds with everybody's on it.)
      await Promise.all(all.map(async (a) => {
        const v = Object.keys(Object.values(a.pretend)[0].s.calls.find((c) => c.id === id)?.body.odds ?? {});
        // (Two teams, as the card has them: the one that's away first.)
        const order = await a.host.evaluate(() => [...document.querySelectorAll("[data-mid-answer]")].map((e) => e.dataset.midAnswer));
        const answers = async () => {
          for (const [k, p] of Object.entries(a.pretend)) {
            // (A page whose line's gone gets it back by itself; a pretend one has to be told to.)
            if (p.ws?.readyState !== 1) log(`${k}'s line had gone`), await p.join(a.code);
            p.send({ k: "a", q: id, a: (order.length ? order : v)[q[k][0]], b: q[k][1] });
            await wait(260);
          }
        };
        await answers();
        // It shuts once they're all in.
        if (!(await a.host.waitForSelector('[data-phase="closed"]', { timeout: 7_000 }).then(() => true, () => false))) {
          log("somebody's didn't get there: said again");
          for (const p of Object.values(a.pretend)) p.drop();
          await wait(500);
          await answers();
        }
        await Promise.all(a.mine.map((k) => phones[k].waitForSelector('[data-phase="closed"]', { timeout: 12_000 })));
        await wait(1000);
        if (kept) await Promise.all(a.mine.map((k) => take("closed", k)));
      }));
      if (kept) log("closed");
      else await talk(TALK.middle);
      // Told: the drive ends, or there's the touchdown they've been waiting for.
      if (!kept) {
        await any.waitForSelector(`[data-came-of*="${id}"]`, { timeout: 240_000 });
        await wait(1200);
        for (const p of Object.values(phones)) await p.evaluate(() => window.__home?.());
        await wait(6000);
        await talk(TALK.before);
        continue;
      }
      await Promise.all(Object.keys(phones).map(async (k) => {
        const p = phones[k];
        await p.waitForSelector(`[data-came-of*="${id}"] [data-table="told"]`, { timeout: 240_000 });
        await held(p, 800);
        await take("told", k);
        await held(p, 1980);
        await take("won", k);
        await held(p, null);
        await p.evaluate(() => window.__home?.());
        // (Your points have it once it's home: told.ts HOME_MS.)
        await wait(2700);
        await take("home", k);
      }));
      log("told, won and home");
    }
    return { shots, stills };
  } catch (e) {
    for (const [k, p] of Object.entries(phones)) await p.screenshot({ path: path.join(process.env.TEMP ?? ".", `party-stopped-${k}.png`) }).catch(() => {});
    throw e;
  } finally {
    await browser.close();
    await site.close();
    await r.close(true);
  }
}
/** What each page finds again: the two answers, the card they're on, your points, what comes down on the table (table.tsx) and whose chip each is. */
const HOOKS = {
  answer: "[data-mid-answer]", card: "[data-mid-place] > *", points: "[data-you-bar]", line: "[data-play-line]", tag: ".tb-tag", won: "[data-table-won]", chip: "[data-chip-of]",
  "chip-you": "[data-chip-you]", "chip-maya": '[data-chip-of]:not([data-chip-you])[data-bet-of="Maya"]', "chip-dev": '[data-chip-of]:not([data-chip-you])[data-bet-of="Dev"]', "chip-riley": '[data-bet-of="Riley"]', "chip-sam": '[data-bet-of="Sam"]',
  "chip-alex": '[data-chip-of]:not([data-chip-you])[data-bet-of="Alex"]',
};
module.exports = { party, STATES, SIZE };
