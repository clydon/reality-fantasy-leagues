// Dev-only: the public lobbies (docs/PLAN-guests.md, "The public lobby") on the built page, over WebSockets, with this PC's own rooms and a real clock:
// check-rooms-page.js's stage with the lobbies on. What a lobby decides by itself is tests/lobbies.test.js's.
//
//   node scripts/play/build.js --rooms=http://localhost:3391 --out=.play-lobby                      once, and after any change to the page
//   node scripts/dev-test/check-lobbies.js [parts] --port=3391 --dir=.play-lobby [--shots=<dir>] [--size=412x760]
//
//   off      with the switch off the door's as it is without, to the letter
//   door     every game on tonight, the nearest large, who's in it, and no score; the letters still first and still work
//   alone    the first in: four bots, trivia, and the second takes a bot's place; close it and open it, the same seat
//   along    the five to play along with: each opened, picked, seen in the row; nobody else's till it begins
//   crowd    sixty-four of them before it starts, on a phone of each size
//   live     it starts by itself on two phones, the same question on both, a pretend stranger's made-up one on neither
//   talk     the plays, people, cheers and Reddit in one column; who somebody is
//   end      the last two minutes: it's over by itself, who won, and the talk after
//   seats    eight from one Wi-Fi, the day's share gone, a lobby that's over: what each says, and what there is to do
//   numbers  the chart on a question and in Pick a few, a player, the score, your night; and what was picked, how it's going
// Trivia's numbers and the players' pictures are ESPN's own, today's. Reads and writes nothing of the app's.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { stage, phone, liveGame, tap, there, text, wait } = require("./check-rooms-page");
const { Phone } = require("./room-stage");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PARTS = (args.find((a) => !a.startsWith("--")) ?? "off,door,alone,along,crowd,live,talk,numbers,seats,end").split(",");
const SHOTS = arg("shots", null) && path.resolve(arg("shots"));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const [W, H] = arg("size", "412x760").split("x").map(Number);
const KEY = "check-lobbies-its-own-key-for-the-desk";
let [passed, failed] = [0, 0];
const ok = (cond, what, more = "") => {
  cond ? passed++ : failed++;
  if (!cond) console.log(`  WRONG  ${what}${more !== "" ? `: ${more}` : ""}`);
  return !!cond;
};
const NAMES = "Priya BigTuna Marcus Jo Nell Ines Kofi Lena Omar Tess Andre Mina Cal Ruth Desi Hank Yuki Paz Wes Ivy Rob Sana Gus Theo Lou Bea Dex Fern Abe Wren Nia Leo".split(" ");
const ANIMALS = "dog cat fox bear panda koala tiger lion cow pig frog monkey rabbit mouse wolf owl penguin raccoon horse dragon hedgehog sloth otter octopus zebra moose bison beaver parrot shark whale dolphin turtle bee crab".split(" ");
const COLOURS = ["#e8b33f", "#8db85e", "#f2804b", "#5089c9", "#a76bb0", "#e86f9a", "#cfc8bb"];
const guest = (T, i, more) => new Phone(T.r, { ip: `10.${50 + (i >> 8)}.${i & 255}.9`, name: `${NAMES[i % NAMES.length]}${i >= NAMES.length ? " " + (Math.floor(i / NAMES.length) + 1) : ""}`, animal: ANIMALS[(i * 3) % ANIMALS.length], colour: COLOURS[(i * 3) % COLOURS.length], ...more });
const thrown = (s) => s.errors.filter((e) => !/ERR_FAILED|nowhere|status of [45]\d\d/.test(e)).join(" / ");

/** ESPN's numbers for the season, asked from here once: it turns away a browser that says it's automatic. */
const kept = new Map();
const numbers = (p) =>
  p.context().route(/athletes\/statistics/, async (route) => {
    const url = route.request().url();
    if (!kept.has(url)) kept.set(url, await fetch(url).then((r) => r.text(), () => "{}"));
    await route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: kept.get(url) });
  });
/** Tonight: the recorded game, `mins` minutes into it (or before it), two to come and two that are over. */
function tonight(mins) {
  const live = liveGame(mins * 60_000);
  const kick = Date.parse(live.plays[0].at);
  // The recording hasn't the teams' colours: ESPN's, as they are.
  for (const c of live.moved.header.competitions[0].competitors) c.team.color ??= { BUF: "00338d", NE: "002a5c" }[c.team.abbreviation];
  const others = [["9", "Packers", "204e32", "3", "Bears", "0b1c3a", 200], ["2", "Bills", "00338d", "7", "Broncos", "fb4f14", 420], ["12", "Chiefs", "e31837", "33", "Ravens", "29126f", -26 * 60], ["26", "Seahawks", "002244", "15", "Dolphins", "008e97", -50 * 60]];
  const answer = (u) => {
    const a = live.answer(u);
    if (!a.events) return a;
    const e = a.events[0];
    if (Date.now() < kick) e.competitions[0].status.type = { name: "STATUS_SCHEDULED", state: "pre", completed: false };
    e.date = e.competitions[0].date = new Date(kick).toISOString();
    return {
      ...a,
      events: [
        e,
        ...others.map(([ai, an, ac, hi, hn, hc, at], i) => {
          const x = structuredClone(e);
          x.id = `40187900${i}`;
          x.date = x.competitions[0].date = new Date(Date.now() + at * 60_000).toISOString();
          x.competitions[0].status = { period: 4, clock: 0, type: { name: at > 0 ? "STATUS_SCHEDULED" : "STATUS_FINAL", state: at > 0 ? "pre" : "post", completed: at < 0 } };
          x.competitions[0].competitors.forEach((c) => ((c.team = c.homeAway === "home" ? { id: hi, name: hn, color: hc } : { id: ai, name: an, color: ac }), (c.score = at < 0 ? "24" : "0"), (c.linescores = [{ value: 7 }, { value: 7 }, { value: 7 }, { value: 3 }])));
          return x;
        }),
      ],
    };
  };
  const game = { event: live.event, league: "football/nfl", mode: "live", starts: kick, teams: live.moved.header.competitions[0].competitors.sort((a) => (a.homeAway === "away" ? -1 : 1)).map((c) => [c.team.name ?? c.team.displayName.split(" ").pop(), c.team.color ?? ""]) };
  return { ...live, answer, game, kick };
}
const opened = [];
async function page(T, t, o = {}) {
  const s = await phone(T, { width: W, height: H, espn: t.answer, pics: true, name: "Sam", ip: `10.9.${opened.length}.1`, ...o, at: "/play" });
  await numbers(s.p);
  opened.push(s);
  return s;
}
const shut = async () => {
  for (const s of opened.splice(0)) ok(thrown(s) === "", "the page threw nothing", thrown(s)), await s.close();
};
const shot = async (s, name) => SHOTS && (await wait(700), await s.p.screenshot({ path: path.join(SHOTS, `${name}-${W}.png`) }));
/** What runs off the side, or is cut where it says something. */
const looked = async (s, what) => {
  const bad = await s.p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll("b,span,p,button,h1,h2,small")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !el.textContent.trim() || el.closest("[aria-hidden=true],.sr-only")) continue;
      // A row that's swiped along runs off the side on purpose.
      let up = el.parentElement;
      while (up && !/auto|scroll/.test(getComputedStyle(up).overflowX)) up = up.parentElement;
      if (up && up.scrollWidth > up.clientWidth + 1) continue;
      if (r.right > innerWidth + 2 || r.left < -2) out.push(`off the side "${el.textContent.trim().slice(0, 40)}"`);
    }
    return [...new Set(out)].slice(0, 5);
  });
  ok(!bad.length, `${what}: nothing off the side at ${W}`, bad.join("; "));
};

const RUN = {};
RUN.off = async (T) => {
  const t = tonight(-14);
  const s = await page({ ...T, r: T.r }, t);
  ok(await there(s.p, "[data-lead]"), "the door comes up");
  await s.p.waitForSelector('[data-offer="next"],[data-offer="live"]', { timeout: 6_000 }).catch(() => {});
  ok((await s.p.locator("[data-lobby]").count()) === 0 && (await s.p.locator('[data-bar="start-one"]').count()) === 1, "no lobbies on it");
  ok(/against four bots/.test(await text(s.p, "[data-no-code]")), "and the bots under the letters as before");
  await shot(s, "off");
};
RUN.door = async (T) => {
  const t = tonight(-14);
  const s = await page(T, t);
  ok(await there(s.p, `[data-lobby="${t.event}"]`), "tonight's games are on the door");
  ok((await s.p.locator("[data-lobby]").count()) === 3, "all three of them");
  const said = await text(s.p, "main");
  ok(/Starts in 1[34] minutes/.test(said) && /Bots till somebody comes/.test(said), "the nearest one large", said.replace(/\n/g, " / ").slice(0, 300));
  await shot(s, "door-none");
  const all = [];
  for (let i = 0; i < 9; i++) all.push(await guest(T, i).lobby(t.game));
  const later = { ...t.game, event: "401879000", starts: Date.now() + 200 * 60_000, teams: [["Packers", "204e32"], ["Bears", "0b1c3a"]] };
  for (let i = 9; i < 13; i++) all.push(await guest(T, i).lobby(later));
  ok(new Set(all.slice(0, 9).map((p) => p.id)).size === 1, "nine of them in one lobby");
  // The door's list is a minute old at most while they're small.
  await wait(62_000);
  await s.p.reload();
  ok(await there(s.p, `[data-lobby="${t.event}"]:is([data-here="8"],[data-here="9"])`, 12_000), "nine here, or the one before", await s.p.locator(`[data-lobby="${t.event}"]`).getAttribute("data-here"));
  ok(!/Priya|BigTuna/.test(await text(s.p, "main")), "and nobody's name");
  await looked(s, "the door");
  await shot(s, "door");
  await s.p.locator("[data-code-box]").fill("bbcd");
  ok(await there(s.p, '[data-found="none"]'), "the letters are still looked up");
  for (const p of all) p.drop();
};
RUN.alone = async (T) => {
  const t = tonight(-14);
  const s = await page(T, t);
  await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(s.p, `[data-lobby="${t.event}"]`);
  ok(await there(s.p, '[data-open-lobby="1"]'), "in, the first of them");
  ok((await s.p.locator('[data-guest="Bot"]').count()) === 4, "with four bots");
  ok(await there(s.p, "[data-trivia]", 15_000), "and trivia, though nobody's come");
  ok(/#join-/.test(s.p.url()), "its own address", s.p.url());
  await shot(s, "first");
  const mo = await guest(T, 1).lobby(t.game);
  ok(await there(s.p, '[data-open-lobby="2"]'), "somebody comes");
  ok((await s.p.locator('[data-guest="Bot"]').count()) === 3, "and has a bot's place");
  await guest(T, 2).lobby(t.game);
  await there(s.p, '[data-open-lobby="3"]');
  await shot(s, "three");
  await looked(s, "three of them");
  await s.p.locator("[data-say]").fill("anybody else a Cards fan");
  await s.p.locator("[data-send]").click();
  ok(await mo.until((x) => x.lines.some((l) => /Cards fan/.test(l.text))), "what's typed gets there");
  const me = mo.s.who.find((w) => w.name === "Sam").id;
  await s.p.reload();
  ok(await there(s.p, "[data-open-lobby]", 12_000), "a reload's back in it");
  const was = (await mo.until((x) => x.who.length === 3), mo.s.who.length);
  ok(was === 3, "in the same seat, not another", String(was));
  await tap(s.p, "[data-leave]");
  ok(await there(s.p, `[data-lobby="${t.event}"]`, 12_000), "out, to the door");
  ok(/Back in/i.test(await text(s.p, `[data-lobby="${t.event}"]`)), "which says it's theirs to go back to");
  await tap(s.p, `[data-lobby="${t.event}"]`);
  ok(await there(s.p, "[data-open-lobby]"), "and it is");
  ok((await mo.until((x) => x.who.find((w) => w.id === me)?.line === "here")) && mo.s.who.length === 3, "the same seat again");
};
RUN.crowd = async (T) => {
  const t = tonight(-14);
  const all = [];
  for (let i = 0; i < 63; i++) all.push(await guest(T, i).lobby(t.game));
  const men = ["3918298", "4431452", "4379399", "4569173", "3915511", "4373678"];
  all.forEach((p, i) => (i % 3 !== 2 && p.send({ k: "pick", g: "few", x: men.filter((_, k) => (k + i) % 2) }), i % 9 && p.send({ k: "pick", g: "winner", x: [t.sides[i % 2].id] }), i % 2 && p.send({ k: "pick", g: "squares", x: [String((i * 13) % 100).padStart(2, "0")] })));
  const s = await page(T, t);
  await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(s.p, `[data-lobby="${t.event}"]`);
  ok(await there(s.p, '[data-open-lobby="64"]', 12_000), "sixty-four of them");
  ok((await s.p.locator('[data-guest="Bot"]').count()) === 0, "and no bots");
  await there(s.p, "[data-trivia]", 15_000);
  await shot(s, "crowd");
  await looked(s, "a crowd");
  all[3].send({ k: "say", x: "first one to say it: we are winning this by 20" });
  for (const p of all) if (p.s.quiz?.k >= 0) p.send({ k: "t", n: p.s.quiz.k, a: Math.random() < 0.5 ? 0 : 1 });
  await wait(1200);
  await shot(s, "crowd-said");
  await there(s.p, '[data-trivia="over"]', 20_000);
  await shot(s, "crowd-over");
  for (const p of all) p.drop();
};
RUN.live = async (T) => {
  const t = tonight(34);
  const [a, b] = [await page(T, t), await page(T, t, { name: "Mo" })];
  for (const s of [a, b]) {
    await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
    ok(!/data-score/.test(await s.p.content()), "no score on the door");
    await tap(s.p, `[data-lobby="${t.event}"]`);
  }
  ok((await there(a.p, "[data-watch-along]", 25_000)) && (await there(b.p, "[data-watch-along]", 25_000)), "it starts itself on both");
  const troll = await guest(T, 40).lobby(t.game);
  troll.send({ k: "q", first: true, body: { id: "made1", kind: "drive", at: Date.now(), until: Date.now() + 60_000, text: "Is Vic the best?", odds: { yes: 50, no: 50 }, make: { part: null }, team: null, people: [] } });
  const asked = await Promise.all([a, b].map((s) => there(s.p, "[data-ask]", 45_000)));
  ok(asked.every(Boolean), "a question on both");
  const q = await Promise.all([a, b].map((s) => s.p.locator("[data-ask]").first().getAttribute("data-ask").catch(() => null)));
  ok(q[0] === q[1] && q[0] !== "made1", "the same one, and not the made-up one", q.join());
  await looked(a, "a question");
  await shot(a, "live-ask");
  await tap(a.p, "[data-you-bar]");
  await wait(600);
  await shot(a, "live-table");
  const rows = await a.p.locator("[data-table] [data-row]").count();
  ok(rows === 5, "five at the table: two of them, somebody new, and the bots that are left", String(rows));
  await a.p.keyboard.press("Escape");
  // Somebody who walks in once there's been a question's told how it goes, as everybody was.
  const c = await page(T, t, { name: "Kim" });
  await c.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(c.p, `[data-lobby="${t.event}"]`);
  await there(c.p, "[data-watch-along]", 25_000);
  if (await there(c.p, 'button:has-text("Cable")', 12_000)) await tap(c.p, 'button:has-text("Cable")');
  ok(await there(c.p, "[data-first-line]", 8_000), "one who comes in late's told how it goes");
  await shot(c, "live-came-late");
};
// The game's talk: the plays, people, a cheer and what Reddit said, all in the one column; then who somebody is, hidden and reported.
RUN.talk = async (T) => {
  const t = tonight(33);
  const all = [];
  for (let i = 0; i < 15; i++) all.push(await guest(T, i).lobby(t.game));
  const s = await page(T, t);
  await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(s.p, `[data-lobby="${t.event}"]`);
  // They'd say so themselves, with pages: enough of them have to.
  for (const p of all.slice(0, 4)) p.send({ k: "start" });
  ok(await there(s.p, "[data-watch-along]", 25_000), "in, with it on");
  if (await there(s.p, 'button:has-text("Cable")', 12_000)) await tap(s.p, 'button:has-text("Cable")');
  await there(s.p, "[data-ask]", 60_000);
  const shown = t.plays.filter((p) => Date.parse(p.at) < Date.now() - 12_000);
  const last = shown.filter((p) => p.team).slice(-2);
  const say = (event, items) => fetch(`${T.r.url}/said`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ event, items }) }).then((r) => r.json());
  all[1].send({ k: "say", x: "told you, every time inside the 20" });
  const subs = { 2: "buffalobills", 17: "patriots" };
  ok((await say(t.event, last.map((p) => ({ p: p.id, all: t.sides.map((x) => ({ team: x.id, sub: subs[x.id] ?? "nfl", text: x.home ? "How is he that open again" : "Just hand it to him every time", at: Date.now() })) })))).lobbies === 1, "what Reddit said goes to its lobby");
  for (const i of [3, 4, 5]) all[i].send({ k: "cheer", p: last[1].id, e: 0 });
  await wait(1500);
  all[4].send({ k: "say", x: "I had him in Pick a few, thank you very much" });
  ok(await there(s.p, "[data-reddit]", 6_000), "and is under its play");
  ok(await there(s.p, '[data-line-of="Nell"]'), "with what somebody here says");
  await looked(s, "the talk");
  await shot(s, "talk");
  await tap(s.p, '[data-line-of="Nell"] button');
  await wait(500);
  await looked(s, "somebody");
  await shot(s, "who");
  ok(await there(s.p, "[data-act=report]"), "there's a way to report them");
  await s.p.keyboard.press("Escape");
  await wait(400);
  await tap(s.p, "[data-you-bar]");
  await there(s.p, "[data-table]");
  ok((await s.p.locator("[data-table] [data-row]").count()) <= 8 && (await s.p.locator("[data-table] .chosen").count()) === 1, "a crowd's table is the front of it, and you");
  await shot(s, "crowd-table");
  await tap(s.p, "[data-whole-table]");
  ok((await s.p.locator("[data-table] [data-row]").count()) === 16, "and all of it's a tap away", String(await s.p.locator("[data-table] [data-row]").count()));
};
// Joined with two minutes left: the final's by itself, and there's an hour to talk after.
RUN.end = async (T) => {
  // However long the recorded one was.
  const whole = tonight(0);
  const t = tonight((Date.parse(whole.plays.at(-1).at) - whole.kick) / 60_000 - 1.7);
  const all = [];
  for (let i = 0; i < 6; i++) all.push(await guest(T, i).lobby(t.game));
  const [s, b] = [await page(T, t), await page(T, t, { name: "Mo" })];
  for (const p of all.slice(0, 4)) p.send({ k: "start" });
  for (const x of [s, b]) await x.p.waitForSelector(`[data-lobby="${t.event}"]`), await tap(x.p, `[data-lobby="${t.event}"]`);
  ok(await there(s.p, "[data-watch-along]", 25_000), "in for the end of it");
  const over = await s.p.waitForSelector("[data-podium],[data-winner],[data-end]", { timeout: 240_000 }).catch(() => null);
  ok(!!over, "it's over by itself");
  await looked(s, "the end");
  await shot(s, "end");
  await s.p.mouse.wheel(0, 700);
  await shot(s, "end-below");
};
const sheetShot = async (s, sel, name) => (await there(s.p, sel), await looked(s, name), await shot(s, name));
RUN.along = async (T) => {
  const t = tonight(-14);
  const s = await page(T, t);
  await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(s.p, `[data-lobby="${t.event}"]`);
  const mo = await guest(T, 1).lobby(t.game);
  ok(await there(s.p, '[data-along="5"]', 20_000), "five things to play along with", await s.p.locator("[data-along]").getAttribute("data-along").catch(() => "none"));
  await tap(s.p, '[data-play-along="few"]');
  await there(s.p, "[data-men]");
  for (const i of [0, 2, 5]) await tap(s.p, "[data-man]", i);
  await sheetShot(s, "[data-men]", "along-few");
  await tap(s.p, '[data-bar="along-in"]');
  ok(await there(s.p, '[data-play-along="few"][data-in]'), "in on Pick a few");
  ok(await mo.until((x) => x.picks?.in.few === 1), "which the rest know the number of");
  ok(!mo.got.some((x) => /"few":\["/.test(x)), "and not who");
  await tap(s.p, '[data-play-along="winner"]');
  await sheetShot(s, "[data-side]", "along-winner");
  await tap(s.p, "[data-side]", 1);
  ok(await there(s.p, '[data-play-along="winner"][data-in]'), "Who wins is one tap");
  await wait(700);
  await tap(s.p, '[data-play-along="three"]');
  await there(s.p, "[data-total]");
  await tap(s.p, "[data-side]", 0);
  await tap(s.p, "[data-man]", 1);
  await tap(s.p, "[data-total]", 1);
  await sheetShot(s, "[data-total]", "along-three");
  await tap(s.p, '[data-bar="along-in"]');
  mo.send({ k: "pick", g: "squares", x: ["44"] });
  await mo.until((x) => x.picks?.squares?.[44]);
  await tap(s.p, '[data-play-along="squares"]');
  await tap(s.p, '[data-square="37"]');
  ok(await mo.until((x) => x.picks?.squares?.[37]), "a square's yours");
  await sheetShot(s, "[data-squares]", "along-squares");
  await s.p.keyboard.press("Escape");
  await wait(300);
  ok((await s.p.locator("[data-play-along][data-in]").count()) === 4, "four of the five are ticked");
  await shot(s, "along-row");
};
RUN.numbers = async (T) => {
  const t = tonight(34);
  const s = await page(T, t);
  await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(s.p, `[data-lobby="${t.event}"]`);
  ok(await there(s.p, "[data-watch-along]", 25_000), "it's on");
  ok(await there(s.p, "[data-ask]", 45_000), "a question");
  ok((await s.p.locator("[data-numbers]").count()) === 0, "with no numbers on it till they're asked for");
  await tap(s.p, "[data-chart]");
  ok(await there(s.p, "[data-numbers]"), "and then with them");
  await looked(s, "the numbers behind a question");
  await shot(s, "num-question");
  await tap(s.p, "[data-score]");
  await sheetShot(s, "[data-side-by-side]", "num-teams");
  await tap(s.p, "[role=tab]", 1);
  await sheetShot(s, '[data-side-by-side="season"]', "num-season");
  await s.p.keyboard.press("Escape");
  await s.p.locator("[data-man-of]").last().evaluate((e) => e.click());
  await sheetShot(s, "[data-player]", "num-player");
  await s.p.keyboard.press("Escape");
  await tap(s.p, "[data-your-night]");
  await sheetShot(s, "[data-night]", "num-night");
};
RUN.seats = async (T) => {
  const t = tonight(-14);
  for (let i = 0; i < 8; i++) {
    const p = guest(T, i, { ip: "10.77.7.7" });
    for (let n = 0; n < 4 && !p.s.me; n++) await p.lobby(t.game), p.s.me || (await wait(4_200));
  }
  const s = await page(T, t, { ip: "10.77.7.7" });
  await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(s.p, `[data-lobby="${t.event}"]`);
  ok(await there(s.p, "[data-page='Eight of you are in']", 20_000), "the ninth from one Wi-Fi's told");
  ok((await s.p.locator('[data-bar="party"]').count()) === 1 && (await s.p.locator('[data-bar="audience"]').count()) === 1, "with a party of their own, or the bots");
  await looked(s, "no seat");
  await shot(s, "house");
  await tap(s.p, '[data-bar="party"]');
  ok(await there(s.p, "[data-start-room]"), "and the party's a tap away");
};

(async () => {
  // The numbers for the recorded game, as they were before it.
  const { event } = tonight(0);
  const own = path.resolve(arg("dir", ".play"), "_");
  if (PARTS.some((x) => ["along", "numbers"].includes(x)) && !fs.existsSync(path.join(own, `n-${event}.js`))) execFileSync(process.execPath, [path.join(__dirname, "../play/numbers.js"), `--event=${event}`, `--out=${own}`], { stdio: "inherit" });
  const on = PARTS.filter((x) => x !== "off");
  for (const [parts, vars] of [[PARTS.filter((x) => x === "off"), {}], [on, { LOBBIES: "yes", DESK_KEY: KEY }]]) {
    if (!parts.length) continue;
    // Each on rooms of its own: a lobby's a game's, and these are all of one game.
    for (const part of parts) {
      const { T, r, page: p } = await stage([], vars);
      try {
        console.log(part);
        await RUN[part](T).catch((e) => ok(false, `${part} ran to its end`, String(e.stack ?? e).split("\n").slice(0, 4).join(" ") + (T.last ? ` ${T.last.errors.slice(-4).join(" / ")} at ${T.last.p.url()}` : "")));
        await shut();
        ok(!/Uncaught|TypeError|ReferenceError/.test(r.said()), "the rooms threw nothing", /.*(Uncaught|TypeError|ReferenceError).*/.exec(r.said())?.[0]);
      } finally {
        await p.close();
        await r.close();
      }
    }
  }
  console.log(`${passed} right, ${failed} wrong`);
  process.exit(failed ? 1 : 0);
})();
