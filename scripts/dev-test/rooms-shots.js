// Dev-only: every screen of a friends' room as a picture, on the built page and this PC's own rooms (check-rooms-page.js has the stage and what it
// needs: node scripts/play/build.js --rooms=http://localhost:8787). For a review, before and after; it checks nothing.
//
//   node scripts/dev-test/rooms-shots.js [scenes: door,lobby,night,late,live,vote,pages] [--size=390x844[,320x667]] [--out=.ui-atlas/rooms-shots] [--port=8787]
//
//   door    the code, and Start a room with games on, with none, and as ESPN's asked     lobby  a host's, alone, with one and with two, trivia or none; a guest's
//   night   a host's, played back: a question, everyone's answers, the plays and the talk, what came of it, the table, who's here, the last page
//   late    a guest who came once it was on     live  a guest's, live: is your TV behind, its sheet, the talk behind it, no signal
//   vote    the room asked about somebody       pages  full, closed, asked, refused, taken out, over, ESPN away, another tab
//
// Leaves <scene>-<step>-<size>.png, and one sheet of them a scene and size (sheet-<scene>-<size>.jpg). Trivia's numbers and the players' pictures are
// ESPN's own, today's. Reads and writes nothing of the app's.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { stage, phone, join, start, guest, liveGame, tap, there, wait, jiti } = require("./check-rooms-page");

const ROOT = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = path.resolve(arg("out", path.join(ROOT, ".ui-atlas/rooms-shots")));
const LIVE = [["Broncos", "0a2343"], ["Raiders", "3c4043"]];

/** ESPN's numbers for the season, asked from here once: it turns away a browser that says it's automatic. */
const kept = new Map();
async function numbers(p) {
  await p.context().route(/athletes\/statistics/, async (route) => {
    const url = route.request().url();
    if (!kept.has(url)) kept.set(url, await fetch(url).then((r) => r.text()));
    await route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: kept.get(url) });
  });
}
/** A night of games round the one that's on. */
function board(live, { on = true } = {}) {
  const teams = [["12", "Chiefs", "e31837"], ["33", "Ravens", "29126f"], ["2", "Bills", "00338d"], ["15", "Dolphins", "008e97"], ["26", "Seahawks", "002244"], ["25", "49ers", "aa0000"], ["9", "Packers", "204e32"], ["3", "Bears", "0b1c3a"]];
  return (u) => {
    const a = live.answer(u);
    if (!a.events) return a;
    const e = a.events[0];
    const game = (i, state, mins) => {
      const x = JSON.parse(JSON.stringify(e));
      x.id = `40187900${i}`;
      x.date = x.competitions[0].date = new Date(Date.now() + mins * 60_000).toISOString();
      x.competitions[0].status.type = { name: state === "pre" ? "STATUS_SCHEDULED" : "STATUS_FINAL", state, completed: state === "post" };
      x.competitions[0].competitors.forEach((c, k) => (c.team = { id: teams[i * 2 + k][0], name: teams[i * 2 + k][1], color: teams[i * 2 + k][2] }));
      return x;
    };
    return { ...a, events: [...(on ? [e, game(0, "pre", 35)] : [game(0, "pre", 26 * 60)]), game(1, "post", -26 * 60), game(2, "post", -50 * 60), game(3, "post", -51 * 60)] };
  };
}

const SCENES = {
  async door(T, c) {
    const live = liveGame(70 * 60_000);
    const s = await c.phone({ espn: board(live), name: "Sam" });
    await s.p.waitForSelector('[data-offer="live"]');
    await c.shot(s, "code");
    await tap(s.p, '[data-bar="start-one"]');
    await there(s.p, "[data-watching]");
    await c.shot(s, "start-on");
    await s.close();
    const q = await c.phone({ espn: board(live, { on: false }), name: "Sam" });
    await wait(1200);
    await tap(q.p, '[data-bar="start-one"]');
    await there(q.p, "[data-watching]");
    await c.shot(q, "start-none");
    await q.close();
  },
  async lobby(T, c) {
    for (const quiz of [false, true]) {
      const s = await c.phone({ name: "Sam", quiz });
      const code = await start(s);
      if (!quiz) await c.shot(s, "one");
      const mo = await guest(T, "Mo", c.ip(), { animal: "bear", colour: "#7bb661" }).join(code);
      if (quiz) await there(s.p, '[data-trivia="ask"]', 20_000);
      await wait(1200);
      await c.shot(s, quiz ? "two-trivia" : "two");
      const g = await c.phone({ name: "Gran", quiz });
      await join(g, code);
      await there(g.p, '[data-lobby="3"]');
      mo.send({ k: "say", x: "Got pizza. Start it" });
      if (quiz) await there(g.p, '[data-trivia="ask"]', 20_000);
      await wait(900);
      await c.shot(s, quiz ? "three-trivia" : "three");
      await c.shot(g, quiz ? "guest-trivia" : "guest");
      if (!quiz) {
        await tap(g.p, "[data-how]");
        await c.shot(g, "how");
        await g.p.keyboard.press("Escape");
        await tap(s.p, "[data-tools]");
        await c.shot(s, "tools");
      } else {
        await tap(g.p, '[data-answer="0"]');
        await tap(s.p, '[data-answer="1"]');
        await wait(700);
        await c.shot(g, "guest-waiting");
        mo.send({ k: "t", n: mo.s.quiz.k, a: 0 });
        await there(g.p, '[data-trivia="over"]', 15_000);
        await wait(700);
        await c.shot(g, "guest-over");
      }
      await g.close();
      await s.close();
    }
  },
  async night(T, c) {
    const s = await c.phone({ name: "Sam" });
    const { p } = s;
    const code = await start(s);
    const [mo, bea, dee] = [await guest(T, "Mo", c.ip(), { animal: "bear", colour: "#7bb661" }).join(code), await guest(T, "Bea", c.ip(), { animal: "penguin", colour: "#5089c9" }).join(code), await guest(T, "Dee", c.ip(), { animal: "cat", colour: "#f2804b" }).join(code)];
    const all = [mo, bea, dee];
    bea.send({ k: "say", x: "Who are we rooting for" });
    await there(p, '[data-lobby="4"]');
    await tap(p, '[data-bar="start"]');
    const answer = (n) => all.forEach((x, i) => ((q) => x.send({ k: "a", q: q.id, a: Object.keys(q.body.odds)[(i + n) % 2], b: [20, 40, 10][i] }))(x.s.calls.at(-1)));
    await there(p, '[data-play="ask"]', 20_000);
    await wait(1500);
    await c.shot(s, "ask");
    await tap(p, "[data-mid-answer]");
    await wait(600);
    mo.send({ k: "a", q: mo.s.calls.at(-1).id, a: "yes", b: 20 });
    dee.send({ k: "a", q: dee.s.calls.at(-1).id, a: "no", b: 20 });
    await wait(700);
    await c.shot(s, "waiting");
    bea.send({ k: "a", q: bea.s.calls.at(-1).id, a: "no", b: 40 });
    await there(p, '[data-phase="closed"]', 8_000);
    await wait(800);
    await c.shot(s, "closed");
    await p.waitForSelector('[data-play="watch"]', { timeout: 15_000 }).catch(() => {});
    dee.send({ k: "say", x: "They never run it here" });
    await wait(1200);
    mo.send({ k: "say", x: "Watch them do exactly that now, I bet you anything" });
    await wait(9_000);
    await c.shot(s, "column");
    if (await there(p, '[data-play="result"]', 90_000)) {
      await wait(900);
      await c.shot(s, "came");
    }
    for (let k = 0; k < 2; k++) {
      await p.locator("[data-hurry]:not([disabled])").first().evaluate((e) => e.click(), null, { timeout: 60_000 }).catch(() => {});
      await there(p, '[data-play="ask"]', 90_000);
      await tap(p, `[data-mid-answer]`, k);
      answer(k);
      await wait(5_500);
    }
    bea.send({ k: "say", x: "I had that one" });
    await wait(9_000);
    await c.shot(s, "column-later");
    await p.locator("[data-you-bar]").evaluate((e) => e.click());
    await wait(400);
    await c.shot(s, "table");
    await tap(p, '[data-tab-of="here"]');
    await c.shot(s, "here");
    await tap(p, '[data-person="Mo"]');
    await c.shot(s, "person");
    await p.keyboard.press("Escape");
    await tap(p, "[data-host-people]");
    await tap(p, "[data-end-all]");
    await tap(p, '[data-btn="end-it"]');
    await there(p, "[data-end]", 30_000);
    await wait(2_500);
    await c.shot(s, "end");
    await s.close();
  },
  async late(T, c) {
    const { sam, code } = await c.room();
    await guest(T, "Mo", c.ip(), { animal: "bear", colour: "#7bb661" }).join(code);
    const { listOf } = jiti("../../src/play/room/questions.ts");
    const game = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-game.json"), "utf8"));
    sam.send({ k: "start", ...listOf(game.facts, game.averages) });
    await sam.until((x) => x.calls[0]?.shut, 60_000);
    await wait(2_000);
    const s = await c.phone({ name: "Gran" });
    await join(s, code);
    await there(s.p, '[data-card="came-late"]', 20_000);
    await c.shot(s, "came");
    await s.close();
  },
  async live(T, c) {
    const live = liveGame(16 * 60_000);
    const { sam, code } = await c.room({ event: live.event, mode: "live", starts: Date.now() - 3_600_000, teams: LIVE });
    const mo = await guest(T, "Mo", c.ip(), { animal: "bear", colour: "#7bb661" }).join(code);
    const s = await c.phone({ name: "Gran", espn: live.answer });
    const { p } = s;
    await join(s, code);
    await there(p, "[data-lobby]");
    sam.send({ k: "start" });
    await there(p, '[data-card="tv"]', 40_000);
    await c.shot(s, "tv-card");
    await tap(p, '[data-btn="tv-behind"]');
    await c.shot(s, "behind-40");
    await tap(p, '[data-far="0"]');
    await c.shot(s, "behind-0");
    await tap(p, '[data-far="60"]');
    await tap(p, '[data-btn="later"]');
    await c.shot(s, "behind-70");
    await tap(p, '[data-far="20"]');
    await p.keyboard.press("Escape");
    mo.send({ k: "say", x: "Somebody turn it up" });
    await wait(24_000);
    await c.shot(s, "column");
    await p.evaluate(() => window.__tunnel(true));
    await p.evaluate(() => dispatchEvent(new Event("offline")));
    await there(p, '[data-signal="signal"]', 15_000);
    await c.shot(s, "no-signal");
    await s.close();
  },
  async vote(T, c) {
    const { code } = await c.room();
    const mo = await guest(T, "Mo", c.ip(), { animal: "bear", colour: "#7bb661" }).join(code);
    const s = await c.phone({ name: "Gran" });
    await join(s, code);
    const more = [await guest(T, "Bea", c.ip(), { animal: "penguin", colour: "#5089c9" }).join(code), await guest(T, "BigTuna", c.ip(), { animal: "tiger", colour: "#f2804b" }).join(code)];
    more[1].send({ k: "say", x: "this is so boring you all stink" });
    await there(s.p, '[data-lobby="5"]');
    await tap(s.p, "[data-people-open]");
    await c.shot(s, "who");
    await tap(s.p, '[data-person="BigTuna"]');
    await c.shot(s, "person");
    await tap(s.p, '[data-act="vote"]');
    await c.shot(s, "ask");
    await s.p.keyboard.press("Escape");
    mo.send({ k: "vote", who: mo.who("BigTuna").id });
    await there(s.p, '[data-card="vote"]');
    await c.shot(s, "card");
    await s.close();
  },
  async pages(T, c) {
    const a = await c.room();
    const s = await c.phone({ name: "Gran" });
    a.sam.send({ k: "set", door: "ask" });
    await wait(300);
    await join(s, a.code);
    await there(s.p, '[data-page="asking"]');
    await c.shot(s, "asking");
    a.sam.send({ k: "let", who: a.sam.s.asks[0]?.id, yes: false });
    await wait(1200);
    await c.shot(s, "refused");
    await s.close();
    const b = await c.room();
    const t = await c.phone({ name: "Gran" });
    await join(t, b.code);
    await there(t.p, "[data-lobby]");
    b.sam.send({ k: "out", who: [b.sam.who("Gran").id] });
    await there(t.p, '[data-page="out"]');
    await c.shot(t, "out");
    await tap(t.p, "[data-ask-back]");
    await there(t.p, "[data-asked]");
    await c.shot(t, "out-asked");
    b.sam.send({ k: "end" });
    await wait(1500);
    await c.shot(t, "over");
    await t.close();
    // Closed between the letters and the tap; and closed as they're typed.
    const d = await c.room();
    const u = await c.phone({ name: "Gran" });
    await u.p.locator("[data-code-box]").fill(d.code);
    await u.p.waitForSelector('[data-door="found"]');
    d.sam.send({ k: "set", door: "no" });
    await wait(400);
    await tap(u.p, '[data-bar="join"]');
    await wait(1500);
    await c.shot(u, "closed");
    await tap(u.p, '[data-quiet="door"]');
    await u.p.waitForSelector("[data-code-box]");
    await u.p.locator("[data-code-box]").fill(d.code);
    await u.p.waitForSelector('[data-door="found"]');
    await c.shot(u, "closed-door");
    await u.close();
    const e = await c.room();
    for (let i = 0; i < 28; i++) await guest(T, `Guest ${"abcdefghijklmnopqrstuvwxyzbc"[i]}${i > 25 ? "b" : ""}`, c.ip()).join(e.code);
    const f = await c.phone({ name: "Gran" });
    await join(f, e.code);
    await there(f.p, '[data-page="full"]');
    await c.shot(f, "full");
    await f.close();
    const h = await c.room({ event: "401873999", mode: "live", starts: Date.now() - 3_600_000, teams: LIVE });
    const v = await c.phone({ name: "Gran" });
    await join(v, h.code);
    await there(v.p, "[data-lobby]");
    h.sam.send({ k: "start" });
    for (let i = 0; i < 90 && !/coming through/i.test(await v.p.locator("h1").first().innerText().catch(() => "")); i++) await wait(1_000);
    await c.shot(v, "espn-away");
    await v.close();
  },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { T, r, page } = await stage();
  let n = 0;
  const ip = () => 100 + (n++ % 150);
  try {
    for (const size of arg("size", "390x844").split(",")) {
      const [width, height] = size.split("x").map(Number);
      for (const name of (args.find((a) => !a.startsWith("--")) ?? Object.keys(SCENES).join()).split(",")) {
        const done = [];
        const c = {
          ip,
          phone: async ({ quiz = false, ...o }) => {
            const s = await phone(T, { width, height, pics: true, ip: `10.20.${(n++ % 200) + 1}.${(width % 200) + 1}`, at: quiz ? "/play?" : "/play", ...o });
            if (quiz) await numbers(s.p);
            return s;
          },
          shot: async (s, step) => {
            await wait(650);
            const file = path.join(OUT, `${name}-${step}-${size}.png`);
            await s.p.screenshot({ path: file });
            done.push([step, file]);
          },
          room: async (game = {}) => {
            const sam = guest(T, "Sam", ip(), { animal: "fox", colour: "#b07fd8" });
            const { code } = await (await T.r.ask("/open", { ip: sam.ip, method: "POST", body: JSON.stringify({ game: { ...T.back, ...game }, key: sam.key }) })).json();
            await sam.join(code);
            return { sam, code };
          },
        };
        try {
          await SCENES[name](T, c);
        } catch (e) {
          console.log(`${name} at ${size} stopped: ${String(e.stack ?? e).split("\n").slice(0, 3).join(" ")}`);
          if (T.last) await T.last.p.screenshot({ path: path.join(OUT, `${name}-stopped-${size}.png`) }).catch(() => {});
        }
        // Four across, in the order they were taken.
        for (let i = 0; i < done.length; i += 4) {
          const row = done.slice(i, i + 4);
          const tiles = await Promise.all(row.map(async ([, f], k) => ({ input: await sharp(f).resize({ width: 480 }).toBuffer(), left: k * 496, top: 0 })));
          await sharp({ create: { width: row.length * 496 - 16, height: Math.round((480 * height) / width), channels: 3, background: "#5a6478" } }).composite(tiles).jpeg({ quality: 84 }).toFile(path.join(OUT, `sheet-${name}-${size}-${i / 4 + 1}.jpg`));
        }
        console.log(`${name} ${size}: ${done.map((x) => x[0]).join(", ")}`);
      }
    }
  } finally {
    await page.close();
    await r.close();
  }
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
