/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The party's own screens, for the phones on the front page (scripts/front/screens.js): the built page of gameyourshow.com/play, this PC's own rooms, and five made-up
// friends in one of them, playing the game that comes with the page as far as "A touchdown before halftime?" and what comes of it. Three of them are real pages; the
// other two are pretend phones that answer and talk. ESPN is turned away and what everybody says is written here, so it's the same evening every time: Maya leads it, you
// say yes and she says no, and there's a touchdown.
//
//   const p = await party({ dir, port })      dir: the built page (scripts/play/build.js --out=<dir> --rooms=http://localhost:<port>)
//       size: { width: 320, height: 600 }     another phone's;  slow: true     what's said of it is a state each (the door of /play: screens.js door)
//       says: 1                             the same evening with you saying no, for whoever taps it; only: "you"
//   p.shots                                   { you: [tree, ...], maya, dev }: STATES of each, as copy.js has them; p.stills: { you: [png, ...] }
//
// Takes four minutes, since it's the real game. Needs the rooms' own packages: `npm install` in rooms/, or
// WRANGLER=<another checkout's rooms/node_modules/wrangler/bin/wrangler.js>.
//
// NEVER ON IT: a couch's own picture of a team. Nobody's signed in on these phones, so the page never asks for one (src/play/stand-ins/team-pictures.tsx), and it stops if
// one's there all the same (lettersOnly): the front page is for strangers.
//
// TAKEN OFF as it's copied (clean): every player's name, since no player is on the front page; and the word Replay is the Live a game that's on has in its place.
const path = require("path");
const { launch } = require("../../dev-test/browser");
const { rooms, Phone } = require("../../dev-test/room-stage");
const { serve } = require("../../play/serve");
const FACES = require("../../../src/front2/kit/faces.json");
const { copy } = require("./copy");

const NAMES = { you: "Alex", maya: "Maya", dev: "Dev", riley: "Riley", sam: "Sam" };
const SIZE = { width: 412, height: 760 };
const STATES = ["ask", "said", "closed", "came", "after"];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** By the page's own hand: on a busy PC a question can be shut by the time a tap's been found room for. */
const answer = (page, i) => page.evaluate((k) => document.querySelectorAll("[data-mid-answer]")[k]?.click(), i);

/** What everybody says to each question, in the order they come: which answer, and how many points on it. Nobody touches the two that are about a player. */
const EVENING = [
  { of: /10 points/, you: [1, 20], maya: [1, 20], dev: [0, 20], riley: [0, 20], sam: [0, 20] },
  { of: /Raiders\s+score on this drive/, you: [0, 20], maya: [0, 20], dev: [0, 20], riley: [1, 20], sam: [0, 20] },
  { of: /30 points/, you: [0, 20], maya: [0, 20], dev: [0, 20], riley: [1, 20], sam: [1, 10] },
  { of: /Raiders\s+score on this drive/, maya: [0, 20], dev: [0, 20], riley: [0, 10], sam: [0, 20] },
  { of: /touchdown before halftime/i, last: true, you: [0, 20], maya: [1, 20], dev: [0, 20], riley: [1, 20], sam: [0, 20] },
];
/** Who says what: before the last question's up, while it is, and once there's been one. */
const TALK = {
  start: [["sam", "Got pizza. Start it"]],
  middle: [["riley", "I have not been right ONCE"], ["dev", "just say yes to everything"], ["sam", "that is not a strategy"]],
  before: [["maya", "Still first, by the way"], ["sam", "THIS drive. I can feel it"]],
  after: [["sam", "CALLED IT"], ["maya", "nooooo"], ["riley", "I hate all of you"]],
};

const NAME = /\s*\b[A-Z][\w']{0,2}\.\s?[A-Z][\w'\u2019-]+/;
/** What's copied, with no player's name in it, and as a game that's on has it: the words go and their place stays. */
function clean(tree) {
  const over = (n, line) => {
    const mine = line || (n.h ?? []).includes("line");
    for (const [i, k] of (n.c ?? []).entries()) {
      if (k.k !== "text") {
        over(k, mine);
        continue;
      }
      if (k.t.trim() === "Replay") {
        k.t = "Live";
        n.c.splice(i, 0, { k: "box", h: [], s: { width: "8px", height: "8px", "border-top-left-radius": "4px", "border-top-right-radius": "4px", "border-bottom-right-radius": "4px", "border-bottom-left-radius": "4px", "background-color": "rgb(255, 77, 94)" }, c: [] });
        return;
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

async function party({ cut = null, dir, port = 8797, says = null, only = null, size = SIZE, slow = false, log = () => {} }) {
  const site = await serve({ port: 0, dir: path.resolve(dir), rooms: true });
  const base = new URL(site.url).port;
  const at = { maya: `http://127.0.0.1:${base}`, you: `http://localhost:${base}`, dev: `http://three.localhost:${base}` };
  const r = await rooms({ port, sites: Object.values(at) });
  const browser = await launch();
  const phones = {};
  const pretend = {};
  const shots = { you: [], maya: [], dev: [] };
  const stills = { you: [], maya: [], dev: [] };
  try {
    const context = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await context.route(/espn/, (route) => route.abort());
    for (const k of Object.keys(at)) {
      const page = (phones[k] = await context.newPage());
      const [face, colour] = FACES[k];
      await page.addInitScript((me) => localStorage.setItem("gys-play:me", me), JSON.stringify({ face, colour, name: NAMES[k] }));
      await page.goto(`${at[k]}/play`);
      await page.waitForSelector("[data-door]");
    }
    const { you, maya, dev } = phones;
    await maya.locator('[data-bar="start-one"]').click();
    await maya.locator("[data-watching]").first().click();
    await maya.waitForSelector("[data-lobby]");
    const code = await maya.locator("[data-letters]").getAttribute("data-letters");
    for (const p of [you, dev]) {
      await p.locator("[data-code-box]").fill(code);
      await p.locator('[data-bar="join"]').click();
      await p.waitForSelector("[data-lobby]");
    }
    for (const [i, k] of ["riley", "sam"].entries()) pretend[k] = await new Phone(r, { ip: `10.9.0.${i + 4}`, name: NAMES[k], face: FACES[k][0], colour: FACES[k][1] }).join(code);
    const say = async (k, x) => {
      if (pretend[k]) pretend[k].send({ k: "say", x });
      else {
        await phones[k].locator("[data-say]").first().fill(x);
        await phones[k].locator("[data-send]").first().click();
        await phones[k].evaluate(() => document.activeElement?.blur());
      }
      await wait(700);
    };
    const talk = async (l) => { for (const [k, x] of l) await say(k, x); };
    await talk(TALK.start);
    await maya.locator('[data-bar="start"]').click();
    let next = 0;
    let seen = "";
    const until = Date.now() + 8 * 60_000;
    while (Date.now() < until) {
      const st = await maya.evaluate(() => ({ ask: document.querySelector('[data-phase="ask"]')?.dataset.ask, text: document.querySelector("[data-mid-place]")?.innerText.replace(/\s+/g, " ") ?? "", hurry: !!document.querySelector("[data-hurry]:not([disabled])") }));
      if (st.ask && st.ask !== seen) {
        seen = st.ask;
        const q = EVENING[next]?.of.test(st.text) ? EVENING[next++] : null;
        log(`${st.text}${q ? "" : " (left alone)"}`);
        if (q?.last) return await finish(q, st.ask);
        const v = Object.keys(pretend.sam.s.calls.find((c) => c.id === st.ask)?.body.odds ?? {});
        // (The two about a player are let go by, and so is anybody with nothing to say here.)
        for (const k of ["riley", "sam"]) if (q?.[k]) pretend[k].send({ k: "a", q: st.ask, a: v[q[k][0]], b: q[k][1] });
        for (const k of ["maya", "dev", "you"]) if (q?.[k]) await answer(phones[k], q[k][0]);
        if (next === 3) await talk(TALK.middle);
        if (next === 4 && q) await talk(TALK.before);
      } else if (st.hurry) await maya.locator("[data-hurry]").first().click({ timeout: 500 }).catch(() => {});
      await wait(250);
    }
    throw new Error("the last question never came");

    /** The one it's all for, a state at a time: on all three phones at once. */
    async function finish(q, id) {
      const all = async (state) => {
        await Promise.all(Object.keys(shots).filter((k) => !only || k === only).map(async (k) => {
          await lettersOnly(phones[k]);
          const tree = clean(await copy(phones[k], { hooks: HOOKS, cut }));
          stills[k].push(await phones[k].screenshot());
          shots[k].push(tree);
        }));
        log(state);
      };
      await wait(1100);
      await all("ask");
      const v = Object.keys(pretend.sam.s.calls.find((c) => c.id === id).body.odds);
      await answer(you, says ?? q.you[0]);
      await answer(maya, q.maya[0]);
      await answer(dev, q.dev[0]);
      await wait(700);
      await all("said");
      for (const k of ["riley", "sam"]) pretend[k].send({ k: "a", q: id, a: v[q[k][0]], b: q[k][1] });
      await you.waitForSelector('[data-phase="closed"]', { timeout: 15_000 });
      await wait(1300);
      await all("closed");
      // (Nobody hurries it: it's the touchdown they've all been waiting for, as the field has it.)
      const end = Date.now() + 150_000;
      for (; Date.now() < end; await wait(120)) {
        if (await you.locator(`[data-came-of="${id}"]`).count()) break;
      }
      await wait(900);
      await all("came");
      // (`slow`: what's said of it is a state each.)
      for (const l of slow ? TALK.after.map((x) => [x]) : [TALK.after]) {
        await talk(l);
        await wait(400);
        await all("after");
      }
      return { shots, stills, code };
    }
  } finally {
    await browser.close();
    await site.close();
    await r.close(true);
  }
}
/** What the front page finds again: the two answers, the card they're on, what it did for you, and your points. */
const HOOKS = { answer: "[data-mid-answer]", card: "[data-mid-place] > *", points: "[data-you-bar]", came: "[data-came]", line: "[data-play-line]" };
module.exports = { party, STATES, SIZE };
