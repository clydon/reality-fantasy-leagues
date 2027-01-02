// Dev-only: the public lobbies (docs/PLAN-guests.md, "The public lobby") on the built page, over WebSockets, with this PC's own rooms and a real clock:
// check-rooms-page.js's stage with the lobbies on. What a lobby decides by itself is tests/lobbies.test.js's.
//
//   node scripts/play/build.js --rooms=http://localhost:3391 --out=.play-lobby                      once, and after any change to the page
//   node scripts/dev-test/check-lobbies.js [parts] --port=3391 --dir=.play-lobby [--shots=<dir>] [--size=412x760]
//
//   off      with the switch off the door's as it is without, to the letter
//   door     every game on tonight, the nearest large, who's in it, and no score; the letters still first and still work
//   who      somebody brand new: asked who they are before they're in, by a tap, by the address and for a private room, once; a name, or none and what they'd be called said
//   own      a private room by its game's own link (/play#start-<event>): the address opens none; a tap of ours opens one, and one only, by a reload, Back and Forward or asking again; somebody on
//            another phone by what's sent; out to everybody and back into it; closed; and no rooms left, no signal, no such game
//   private  Reddit in a private room: its button there from the start, lit; a comment under its play, on both phones; off on both, the rooms are told and nothing more comes; and a room
//            that can't be told has no button
//   alone    the first in: four bots, trivia, and the second takes a bot's place; close it and open it, the same seat
//   back     out of one by closing it, and by Leave: the first is first on the door, with its place kept, and a tap's the same seat; the second isn't brought up
//   along    the five to play along with: each opened, picked, seen in the row; nobody else's till it begins
//   beside   from a row on the game's own page (/play#join-<event>-squares): into the lobby with that one up, once
//   crowd    sixty-four of them before it starts, on a phone of each size
//   live     it starts by itself on two phones, the same question on both, a pretend stranger's made-up one on neither
//   talk     the plays, people, their emoji and Reddit in one column; who somebody is
//   foot     the emoji: open, one tap each, a few in a row, somebody else's, somebody muted, a question coming up; Reddit's menu: a team off, how often, kept over a reload; and all of it, for a minute
//            and a half, with somebody's words among it: a drip, and their words still up
//   end      the last two minutes: it's over by itself, who won, and the talk after
//   letters  a lobby's own four letters: a friend's link straight in where they are, its address and Send, typed at the door, a second one of the same game and back, full by them, over; and
//            somebody new asked who they are first
//   seats    eight from one Wi-Fi, the day's share gone, a lobby that's over: what each says, and what there is to do
//   numbers  the chart on a question and in Pick a few, a player, the score, your night; and what was picked, how it's going
// Trivia's numbers and the players' pictures are ESPN's own, today's. Reads and writes nothing of the app's.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { stage, phone, liveGame, tap, there, text, wait } = require("./check-rooms-page");
const { Phone, open: openRoom } = require("./room-stage");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { bigOf } = jiti("../../src/lib/server/lobby-reddit.ts");
const { gifLine } = jiti("../../src/play/room/gif.ts");
const { subredditOf } = jiti("../../src/lib/sports/subreddits.ts");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PARTS = (args.find((a) => !a.startsWith("--")) ?? "off,door,who,own,private,alone,back,along,beside,crowd,live,talk,foot,numbers,letters,seats,end").split(",");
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
const thrown = (s) => s.errors.filter((e) => !/ERR_FAILED|ERR_INTERNET_DISCONNECTED|nowhere|\/api\/party\/|status of [45]\d\d/.test(e)).join(" / ");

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
  for (const c of live.moved.header.competitions[0].competitors) c.team.color ??= { BUF: "00338d", NE: "002a5c", CHI: "c83803", ATL: "a71930" }[c.team.abbreviation];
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
  const s = await phone(T, { width: W, height: H, espn: t.answer, pics: true, name: "Sam", ip: `10.9.${opened.length}.1`, at: "/play", ...o });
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
  ok(/against four bots/.test(await text(s.p, "[data-no-code]")), "and the bots under them");
  await shot(s, "off");
};
RUN.door = async (T) => {
  const t = tonight(-14);
  const s = await page(T, t);
  ok(await there(s.p, `[data-lobby="${t.event}"]`), "tonight's games are on the door");
  ok((await s.p.locator("[data-lobby]").count()) === 3, "all three of them");
  const said = await text(s.p, "main");
  ok(/Starts in 1[34] minutes/.test(said) && /Join 4 others/i.test(said), "the nearest one large", said.replace(/\n/g, " / ").slice(0, 300));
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
  ok(/\/[B-Z]{4}$/.test(s.p.url()), "its address is its letters", s.p.url());
  await shot(s, "first");
  // Answered, the two of them open; and alone with the bots, Next is at once.
  const place = () => s.p.locator("[data-say]").boundingBox().then((b) => Math.round(b.y));
  const stood = await place();
  await tap(s.p, '[data-answer="0"]');
  ok(await there(s.p, '[data-more="open"] [data-compare]', 12_000), "answered: how the two compare");
  await wait(1_100);
  const stats = await s.p.evaluate(() => [...document.querySelectorAll("[data-stat]")].map((e) => [e.dataset.stat, ...[...e.querySelectorAll("dd")].map((x) => x.textContent)].join(" ")));
  ok(stats.length >= 2, "what was asked, and more with it", stats.join(" / "));
  ok((await place()) === stood, "nothing under it moved", `${stood}, then ${await place()}`);
  ok((await s.p.locator("[data-crowd]").boundingBox()).height > 40, "and there's still somewhere to stand", JSON.stringify(await s.p.locator("[data-crowd]").boundingBox()));
  await shot(s, "compared");
  await looked(s, "compared");
  const was1 = await s.p.locator("[data-asked]").getAttribute("data-asked");
  await tap(s.p, "[data-next]");
  ok(await s.p.waitForFunction((x) => document.querySelector('[data-trivia="ask"]') && document.querySelector("[data-asked]").dataset.asked !== x, was1, { timeout: 3_000 }).then(() => true, () => false), "Next is the next one, at once");
  ok((await s.p.locator("[data-compare]").count()) === 0, "with nothing left of the last");
  await wait(600);
  await shot(s, "asked");
  const mo = await guest(T, 1).lobby(t.game);
  ok(await there(s.p, '[data-open-lobby="2"]'), "somebody comes");
  ok(await there(s.p, "[data-talk-open] [data-came-in]"), "and the chat's button says so");
  ok(/BigTuna joined/.test(await text(s.p, "[data-talk-open]")), "by name", await text(s.p, "[data-talk-open]"));
  await wait(400);
  await shot(s, "joined");
  ok((await s.p.locator('[data-guest="Bot"]').count()) === 3, "and has a bot's place");
  await guest(T, 2).lobby(t.game);
  await there(s.p, '[data-open-lobby="3"]');
  await shot(s, "three");
  await looked(s, "three of them");
  await s.p.locator("[data-say]").fill("anybody else a Cards fan");
  await s.p.locator("[data-send]").click();
  ok(await mo.until((x) => x.lines.some((l) => /Cards fan/.test(l.text))), "what's typed gets there");
  const me = mo.s.who.find((w) => w.name === "Sam").id;
  mo.send({ k: "say", x: "my grandson has the Cards by ten" });
  ok((await there(s.p, '[data-talk-says^="my grandson"]')) && (await there(s.p, "[data-just-said]")), "somebody says something: the chat's own button has it, and they've a mark");
  await wait(500);
  await shot(s, "said");
  await looked(s, "said");
  // You, tapped: your face and your name, and everybody has them.
  const face = mo.s.who.find((w) => w.id === me).face;
  await tap(s.p, '[data-tap="Sam"]');
  ok(await there(s.p, "[data-face-page] [data-name]"), "yourself, tapped: your face, and your name with it");
  await wait(500);
  await shot(s, "your-face");
  await tap(s.p, '[data-turn="hair1"]');
  await s.p.locator("[data-face-page] [data-name]").fill("Hitler");
  await tap(s.p, "[data-face-done]");
  ok(await there(s.p, '[data-face-page] [role="alert"]:text("Try another name")'), "a name that won't do stays there to be changed");
  await s.p.locator("[data-face-page] [data-name]").fill("Samuel");
  await tap(s.p, "[data-face-done]");
  ok(await mo.until((x) => ((w) => w.name === "Samuel" && w.face !== face)(x.who.find((w) => w.id === me))), "both are everybody's");
  ok(await s.p.waitForSelector("[data-face-page]", { state: "detached", timeout: 4_000 }).then(() => true, () => false), "and it shuts");
  await wait(400);
  ok((await there(s.p, "[data-open-lobby]")) && (await s.p.evaluate(() => JSON.parse(localStorage.getItem("gys-play:me")).name)) === "Samuel", "back in the lobby, and kept for next time");
  await tap(s.p, "[data-people-open]");
  await tap(s.p, "[data-own-row]");
  ok(await there(s.p, "[data-face-page]"), "your own row's the same");
  await tap(s.p, "[data-face-close]");
  await wait(500);
  // No GIFs among strangers: no way to one, signed in or not, and a line made by hand that says it's one is words.
  await s.p.evaluate(() => (localStorage.setItem("gys-play:who", JSON.stringify({ id: "zt-sam", name: "Sam", face: "", colour: "#f2804b" })), dispatchEvent(new Event("gys-party"))));
  await tap(s.p, "[data-emoji-open]");
  ok((await s.p.locator("[data-emoji]").count()) > 20 && (await s.p.locator("[data-gif-button]").count()) === 0, "the emoji alone, signed in too");
  await tap(s.p, "[data-emoji-open]");
  await s.p.evaluate(() => (localStorage.removeItem("gys-play:who"), dispatchEvent(new Event("gys-party"))));
  // (A line every five seconds is all anybody gets.)
  await wait(4_500);
  mo.send({ k: "say", x: gifLine({ url: "https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c1619/2a/02/rJIGwNoK1RxCPq7X.gif", w: 498, h: 498 }) });
  await s.p.waitForTimeout(2_000);
  await tap(s.p, "[data-talk-open]");
  const talked = await text(s.p, "[data-talk]");
  await shot(s, "talked");
  ok((await s.p.locator("[data-talk] [data-came-in]").count()) === 1 && /BigTuna and Marcus joined/.test(talked), "who came in is a line of it, the two of them together", talked);
  ok(/Sent a GIF/.test(talked) && !/[\u2800-\u28ff]/.test(talked) && (await s.p.locator("[data-said-gif]").count()) === 0, "one sent by hand is three words, and no picture", talked);
  await s.p.keyboard.press("Escape");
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
RUN.back = async (T) => {
  const t = tonight(-14);
  const mo = await guest(T, 1).lobby(t.game);
  const s = await page(T, t);
  const door = async () => (await s.p.goto(`${T.site}/play`), await s.p.goto(`${T.site}/play/away`), await s.p.goto(`${T.site}/play`), await there(s.p, "[data-lobby]", 12_000), await wait(1_200));
  await door();
  ok((await s.p.locator("[data-rejoin]").count()) === 0, "never been in one, and the pitch is there");
  await shot(s, "door-without");
  await s.p.goto(`${T.site}/play/away`);
  await s.p.goto(`${T.site}/play#join-${t.event}`);
  if (await s.p.locator("[data-name]").count()) await s.p.locator("form button[type=submit], [data-bar]").first().click();
  ok(await there(s.p, "[data-open-lobby]", 12_000), "in the lobby");
  await mo.until((x) => x.who.length === 2);
  await door();
  ok(/Your place is kept/.test(await text(s.p, "[data-rejoin]")), "closed and opened again: it's first on the door", await text(s.p, "[data-rejoin]"));
  ok((await s.p.locator(`[data-lobby="${t.event}"]`).count()) === 0, "and not there twice");
  await looked(s, "back");
  await shot(s, "door-back");
  await tap(s.p, "[data-rejoin]");
  ok(await there(s.p, "[data-open-lobby]", 12_000), "a tap, and they're in");
  await wait(600);
  ok(mo.s.who.length === 2, "in the same seat", String(mo.s.who.length));
  await s.p.goBack();
  ok(await there(s.p, "[data-rejoin]", 12_000), "Back isn't Leave: it's still offered");
  await tap(s.p, "[data-rejoin]");
  await there(s.p, "[data-open-lobby]", 12_000);
  await tap(s.p, "[data-leave]");
  ok(await there(s.p, `[data-lobby="${t.event}"]`, 12_000) && (await s.p.locator("[data-rejoin]").count()) === 0, "Leave, and it isn't pushed at them");
  await door();
  ok((await s.p.locator("[data-rejoin]").count()) === 0, "nor when the page is opened again");
  // A room of friends, by the address the app's Rejoin has: straight in, and at the door on a phone that's never been in it.
  await s.p.evaluate((e) => localStorage.setItem("gys.start", JSON.stringify([e, Date.now()])), t.event);
  await s.p.goto(`${T.site}/play/away`);
  await s.p.goto(`${T.site}/play#start-${t.event}`);
  ok(await there(s.p, "[data-lobby][data-host]", 15_000), "a room of their own");
  const code = new URL(s.p.url()).pathname.slice(1);
  await door();
  ok(/Your room\. Your place is kept/.test(await text(s.p, "[data-rejoin]")) && !(await s.p.locator("[data-found]:not([data-found=''])").count()), "its own words on the door, and its letters not there as well", await text(s.p, "[data-rejoin]"));
  await shot(s, "door-back-room");
  for (const [who, sel] of [[s, "[data-lobby][data-host]"], [await page(T, t, { name: "Kim" }), "[data-door]"]]) {
    await who.p.goto(`${T.site}/play/away`);
    await who.p.goto(`${T.site}/play#back-${code}`);
    ok(await there(who.p, sel, 12_000), who === s ? "straight back into it" : "anybody else is at the door", who.p.url());
  }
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
// The game's talk: the plays, people, their emoji and what Reddit said, all in the one column; then who somebody is, hidden and reported.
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
  for (const i of [3, 5]) all[i].send({ k: "say", x: "🎉" });
  await wait(1500);
  all[4].send({ k: "say", x: "I had him in Pick a few, thank you very much" });
  ok(await there(s.p, "[data-reddit]", 6_000), "and is under its play");
  ok(await there(s.p, '[data-line-of="Nell"]'), "with what somebody here says");
  ok((await s.p.locator("[data-column] [data-came-in]").count()) === 0, "and nobody's said to have come who was here first");
  for (const i of [20, 21, 22, 23]) await guest(T, i).lobby(t.game);
  ok(await there(s.p, '[data-column] [data-came-in="4"]', 6_000), "four who walk in are a line of it");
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
  ok((await s.p.locator("[data-table] [data-row]").count()) === 20, "and all of it's a tap away", String(await s.p.locator("[data-table] [data-row]").count()));
};
// What's at the foot: the emoji, and Reddit's button (docs/PLAN-guests.md, "The foot").
RUN.foot = async (T) => {
  const t = tonight(24);
  const s = await page(T, t);
  /** As a thumb leaves it: a key's ring round what had it last is no phone's. */
  const pic = async (name) => (await s.p.evaluate(() => document.activeElement?.blur?.()), shot(s, name));
  await s.p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(s.p, `[data-lobby="${t.event}"]`);
  await there(s.p, "[data-emoji-open]");
  await tap(s.p, "[data-emoji-open]");
  await wait(500);
  await looked(s, "the emoji before it starts");
  await pic("foot-lobby");
  await s.p.keyboard.press("Escape");
  ok(await there(s.p, "[data-watch-along]", 25_000), "in, with it on");
  if (await there(s.p, 'button:has-text("Cable")', 12_000)) await tap(s.p, 'button:has-text("Cable")');
  const n = (sel) => s.p.locator(sel).count();
  const own = () => s.p.locator('[data-line-of="you"]').allInnerTexts();
  /** Open or shut, whichever it was. */
  const emoji = async (on) => ((await s.p.locator("[data-emoji-open]").getAttribute("aria-expanded")) === String(on) ? null : tap(s.p, "[data-emoji-open]"));
  // Open as a question comes: it's put away, and the question has the page.
  if (!(await n("[data-ask]"))) {
    await emoji(true);
    ok(await there(s.p, "[data-emojis]"), "the emoji open");
    ok(await there(s.p, "[data-ask]", 90_000), "a question comes");
    ok((await n("[data-emojis]")) === 0, "a question puts them away");
  }
  await wait(700);
  await emoji(true);
  await wait(500);
  await looked(s, "the emoji with a question up");
  await pic("foot-question");
  await emoji(false);
  // Once there's been one: in a lobby enough of the phones have to have a question of their own before it's asked, and these can't.
  const all = [];
  for (let i = 0; i < 9; i++) all.push(await guest(T, i).lobby(t.game));
  // Past the question, where there's most of the night.
  await s.p.waitForSelector("[data-ask]", { state: "detached", timeout: 60_000 }).catch(() => {});
  if (await there(s.p, 'button:has-text("Cable")', 12_000)) await tap(s.p, 'button:has-text("Cable")');
  await wait(12_000);
  const plays = t.plays.filter((p) => Date.parse(p.at) < Date.now() - 12_000 && p.team && !/timeout|penalty/.test(p.kind)).slice(-7);
  const subs = Object.fromEntries(t.sides.map((x) => [x.id, subredditOf("football/nfl", x.abbr)]));
  const words = ["How is he that open again", "This offense is fun again", "Somebody cover the middle, please", "That line is winning this on its own", "Hold them here and it's still a game", "Just hand it to him again"];
  const both = ["We can't stop the run at all", "Nobody laid a hand on him"];
  const big = bigOf(t.plays, t.sides);
  const items = plays.map((p, i) => ({ p: p.id, ...(big.has(p.id) && { big: true }), all: (big.has(p.id) ? t.sides : [t.sides[i % 2]]).map((x, k) => ({ team: x.id, sub: subs[x.id], text: big.has(p.id) ? both[k] : words[i % words.length], at: Date.now() - 9_000, ...(i % 3 === 1 && { unliked: true }) })) }));
  await fetch(`${T.r.url}/said`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ event: t.event, items }) });
  all[4].send({ k: "say", x: "I had him in Pick a few, thank you very much" });
  await there(s.p, "[data-reddit]", 6_000);
  await wait(500);
  ok((await n("[data-reactions]")) === 0 && (await n('[data-fans="on"]')) === 1, "the three are gone, and Reddit's lit");
  await looked(s, "the foot");
  await pic("foot-rest");
  await emoji(true);
  await wait(500);
  const small = await s.p.locator("[data-emoji]").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width < 41 || r.height < 44).length);
  ok((await n("[data-emoji][aria-label]")) === 28 && !small, "28 of them, each says what it is and is a thumb's size", String(small));
  await looked(s, "the emoji");
  await pic("foot-emoji");
  for (const e of ["🎉", "🔥", "🔥"]) await tap(s.p, `[data-emoji="${e}"]`);
  ok(await there(s.p, '[data-unsaid="held"]', 2_000), "the second and third wait a moment, in sight");
  ok(await all[0].until((x) => ["🎉", "🔥🔥"].every((e) => x.lines.some((l) => l.text === e)), 9_000), "somebody else has the first, then the two together");
  all[4].send({ k: "say", x: "😂" });
  all[1].send({ k: "say", x: "💔" });
  // From a page that was open before this one was put up.
  all[2].send({ k: "cheer", p: plays.at(-1).id, e: 0 });
  await wait(1_500);
  ok((await n("[data-emojis]")) === 1, "they stay up while you're at it");
  ok((await n("[data-only-emoji]")) >= 4, "all of them large, whoever's", String(await n("[data-only-emoji]")));
  await pic("foot-said-open");
  await s.p.locator("[data-say]").focus();
  ok((await n("[data-emojis]")) === 0, "typing puts them away");
  await s.p.evaluate(() => document.activeElement.blur());
  await wait(500);
  await looked(s, "what they said");
  await pic("foot-said");
  // The same again inside four minutes is two of it.
  await wait(3_000);
  await emoji(true);
  await tap(s.p, '[data-emoji="🎉"]');
  ok(await all[0].until((x) => x.lines.some((l) => l.text === "🎉🎉")), "the same again is two of it, not a telling-off", (await own()).join());
  ok((await s.p.locator("[data-emoji]").first().getAttribute("data-emoji")) === "🔥", "and nothing's moved under the thumb");
  await s.p.keyboard.press("Escape");
  await emoji(true);
  ok((await s.p.locator("[data-emoji]").evaluateAll((x) => x.slice(0, 2).map((e) => e.dataset.emoji))).join() === "🎉,🔥", "opened again, the ones just used are first");
  await s.p.keyboard.press("Escape");
  // Muted: nothing of theirs, an emoji either.
  await tap(s.p, '[data-line-of="Nell"] button');
  await tap(s.p, "[data-act=hide]");
  await s.p.keyboard.press("Escape");
  all[4].send({ k: "say", x: "🥳" });
  await all[0].until((x) => x.lines.some((l) => l.text === "🥳"));
  await wait(600);
  ok((await n('[data-line-of="Nell"]')) === 0, "somebody you've muted says nothing by it");
  // Reddit.
  const heard = () => s.p.locator("[data-reddit]").evaluateAll((x) => x.map((e) => e.dataset.reddit));
  const best = await heard();
  await tap(s.p, "[data-fans]");
  await wait(500);
  ok((await n("[data-fans-menu] [role=switch]")) === 2 && (await n("[data-fans-menu] [role=radio]")) === 3, "a switch a team, and three ways of how often");
  await looked(s, "Reddit's menu");
  await pic("foot-fans");
  await tap(s.p, '[data-often="every"]');
  const every = await heard();
  ok(every.length > best.length, "every play is more than the best ones", `${every.length}, ${best.length}`);
  await wait(400);
  await pic("foot-fans-every");
  await tap(s.p, "[data-fans-of]", 0);
  const off = await s.p.locator("[data-fans-of]").first().getAttribute("data-fans-of");
  await wait(400);
  const one = await heard();
  ok(one.length > 0 && !one.includes(off), "a team off, and what it said is gone at once", one.join());
  await pic("foot-fans-one");
  await s.p.locator("[data-column]").evaluate((e) => e.click());
  await wait(400);
  ok((await n("[data-fans-menu]")) === 0, "a tap anywhere else puts it away");
  await pic("foot-one-left");
  await tap(s.p, "[data-fans]");
  await tap(s.p, "[data-fans-of]", 1);
  ok((await n("[data-reddit]")) === 0 && (await n('[data-fans="off"]')) === 1, "both off is off");
  await wait(400);
  await pic("foot-fans-off");
  // All of it: what they've said for the last while, then seven more every half minute, as our server's looks go.
  await tap(s.p, "[data-fans-of]", 0);
  await tap(s.p, "[data-fans-of]", 1);
  const lines = { ATL: ["Where was the safety on that", "Every single week with this defense", "OK we need a long drive now", "Penix has been good though", "I can't watch the rest of this", "Just get Bijan the ball", "Our pass rush is nowhere", "At least it's early", "Somebody wake the offense up", "He was held on that, come on", "Down two scores in the first again", "Take a shot deep, why not", "This crowd is so quiet"], CHI: ["Swift is having a day", "Loveland is going to be special", "That's how you finish a drive", "Fourteen in a quarter, who are we", "Don't let up now", "The line is moving people", "Caleb looks so calm back there", "Now get a stop", "I've waited years for this offense", "Please keep running it", "Best first quarter all season", "Kick it deep and play defense", "He never even looked at the rush"] };
  let n0 = 0;
  const some = (from, to) => Array.from({ length: Math.floor((to - from) / 4_000) }, (_, k) => ((x, n) => ({ team: x.id, sub: subs[x.id], text: lines[x.abbr][Math.floor(n / 2) % 13], at: from + k * 4_000 }))(t.sides[n0 % 2], n0++));
  const send = (stream) => fetch(`${T.r.url}/said`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ event: t.event, items: [], stream }) });
  let to = Date.now() - 8_000;
  await send(some(to - 96_000, to));
  await wait(1_000);
  ok((await n("[data-stream]")) === 0, "nobody who hasn't asked for all of it has any");
  await tap(s.p, '[data-often="all"]');
  await wait(400);
  ok((await n("[data-stream]")) > 3, "and it's there at once for whoever does", String(await n("[data-stream]")));
  await looked(s, "all of it");
  await pic("foot-fans-all");
  await s.p.locator("[data-column]").evaluate((e) => e.click());
  all[2].send({ k: "say", x: "Told you they'd run it in" });
  await all[0].until((x) => x.lines.some((l) => /run it in/.test(l.text)));
  const began = Date.now();
  const seen = () => s.p.evaluate(() => {
    const [box, l] = [document.querySelector("[data-column]"), [...document.querySelectorAll('[data-line-of="Marcus"]')].at(-1)];
    const [a, c] = [box.getBoundingClientRect(), l?.getBoundingClientRect()];
    return { up: !!c && c.bottom > a.top + 14 && c.top < a.bottom, fans: document.querySelectorAll("[data-stream]").length + [...document.querySelectorAll("[data-more-fans]")].reduce((k, x) => k + Number(x.dataset.moreFans), 0) };
  });
  let [gone, was, most] = [null, (await seen()).fans, 0];
  const times = [];
  for (let k = 0; k < 90; k++) {
    if (k % 30 === 5) {
      const next = Date.now() - 8_000;
      await send(some(to, next));
      to += Math.floor((next - to) / 4_000) * 4_000;
    }
    if (k === 24) all[5].send({ k: "say", x: "My dad is a Falcons fan, he's left the room" });
    if (k === 40) all[7].send({ k: "say", x: "😂" });
    const x = await seen();
    for (let q = was; q < x.fans; q++) times.push(Date.now());
    was = x.fans;
    if (!x.up && !gone) gone = Math.round((Date.now() - began) / 1000);
    if (k === 45) await pic("foot-all");
    await wait(1_000);
  }
  for (const at of times) most = Math.max(most, times.filter((y) => y >= at && y < at + 8_000).length);
  await looked(s, "all of it, a while on");
  await pic("foot-all-later");
  console.log(`  all of it: ${times.length} came in ${Math.round((Date.now() - began) / 1000)} s, at most ${most} in eight seconds; Marcus's words were up for ${gone ?? "the whole"} s`);
  ok(times.length > 12 && most <= 3, "a drip, never a pile", `${times.length}, ${most}`);
  ok(gone == null || gone >= 60, "somebody's words are up for a minute at the least", String(gone));
  if (await n("[data-more-fans]")) {
    const [k, m] = [await n("[data-stream]"), Number(await s.p.locator("[data-more-fans]").last().getAttribute("data-more-fans"))];
    await s.p.locator("[data-more-fans]").last().evaluate((e) => e.click());
    await wait(200);
    ok((await n("[data-stream]")) >= k + m, "the rest of a run is a tap away");
  } else ok(false, "a long run's folded");
  await tap(s.p, "[data-fans]");
  await tap(s.p, "[data-fans-of]", 0);
  await tap(s.p, "[data-fans-of]", 1);
  await s.p.reload();
  ok(await there(s.p, '[data-fans="off"]', 25_000), "and it's kept");
  ok(!(await text(s.p, "[data-you-bar]")).includes("Reddit"), "with no other switch");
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
  ok(await there(s.p, "[data-results]", 240_000), "it's over by itself, and who won is a tap away");
  await shot(s, "end-first");
  await tap(s.p, "[data-results]");
  ok(await there(s.p, "[data-podium],[data-winner],[data-end]"), "and there they are");
  await looked(s, "the end");
  await shot(s, "end");
  await s.p.mouse.wheel(0, 700);
  await shot(s, "end-below");
};
const sheetShot = async (s, sel, name) => (await there(s.p, sel), await looked(s, name), await shot(s, name));
RUN.beside = async (T) => {
  const t = tonight(-14);
  for (const [g, up] of [["few", "[data-men]"], ["winner", "[data-side]"], ["squares", "dialog[open]"]]) {
    const s = await page(T, t, { at: `/play#join-${t.event}-${g}` });
    ok(await there(s.p, "[data-open-lobby]", 20_000), `${g}: into the game's lobby`);
    ok(await there(s.p, up, 20_000), `${g}: and it's up`);
    await shot(s, `beside-${g}`);
    await s.p.keyboard.press("Escape");
    await wait(900);
    ok((await s.p.locator("dialog[open]").count()) === 0, `${g}: shut, it stays shut`);
  }
};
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
RUN.who = async (T) => {
  const t = tonight(-14);
  const s = await page(T, t, { name: null });
  const p = s.p;
  let seats = 0;
  p.on("request", (r) => r.method() === "POST" && r.url().includes("/lobby") && seats++);
  await p.waitForSelector(`[data-lobby="${t.event}"]`);
  await tap(p, `[data-lobby="${t.event}"]`);
  ok(await there(p, '[data-page="who"]'), "a tap on Join asks who they are");
  ok(/As Quick \w+/.test(await text(p, '[data-bar="who-go"]')), "and says what they'd be called with no name", await text(p, '[data-bar="who-go"]'));
  ok((await p.locator("[data-me]").getAttribute("data-me")).length > 2, "with the face they'd have");
  await wait(600);
  ok(seats === 0, "and nobody has a seat till they've said", String(seats));
  // What it is they'd be going into, before they're asked a thing.
  const said = await text(p, "[data-into]");
  ok(/Bears[^]*Falcons/i.test(said) && /Starts in \d+ minutes/.test(said), "which game, and when", said);
  ok(/Call what happens next/.test(said) && /Bots are keeping seats warm/.test(said) && !/\d+ (to|-) \d+/.test(said), "what there is to do, who's there, and no score", said);
  ok(await p.evaluate(() => document.querySelector('[data-bar="who-go"]').getBoundingClientRect().bottom <= innerHeight && document.querySelector("[data-how-it-goes]").getBoundingClientRect().bottom <= Math.max(innerHeight, 760) + 40), "Join's in the first view, and how it goes under it");
  await looked(s, "who's playing");
  await wait(3_000);
  await shot(s, "who");
  await tap(p, "[data-back]");
  ok(await there(p, "[data-door]"), "Back is the door");
  await tap(p, `[data-lobby="${t.event}"]`);
  await there(p, '[data-page="who"]');
  await p.locator("[data-name]").fill("Rose");
  ok(await there(p, '[data-page="who"]') && /As Rose/.test(await text(p, '[data-bar="who-go"]')), "typed, it's said");
  await p.keyboard.press("Enter");
  ok(await there(p, "[data-open-lobby]", 12_000), "and in");
  const mo = await guest(T, 1).lobby(t.game);
  ok(mo.who("Rose"), "as that, to everybody", mo.s.who.map((w) => w.name).join());
  // The address by itself, and with no name typed.
  const b = await page(T, t, { name: null });
  await b.p.goto(`${T.site}/play#join-${t.event}`);
  await b.p.reload();
  ok(await there(b.p, '[data-page="who"]', 12_000), "the game's own link asks too");
  await there(b.p, '[data-into="Bears at Falcons"]');
  await wait(7_500);
  await shot(b, "who-told");
  const quick = /As (Quick \w+)/.exec(await text(b.p, '[data-bar="who-go"]'))?.[1];
  await tap(b.p, '[data-bar="who-go"]');
  ok(await there(b.p, "[data-open-lobby]", 12_000), "no name's fine");
  ok(await mo.until((x) => x.who.some((w) => w.name === quick)), "and it's the one that was said", `${quick}: ${mo.s.who.map((w) => w.name).join()}`);
  await tap(b.p, "[data-leave]");
  ok(await there(b.p, "[data-door]", 12_000), "out");
  await tap(b.p, '[data-bar="start-one"]');
  ok(await there(b.p, "[data-start-room]"), "asked once is asked: a private room goes straight to its games");
  const c = await page(T, t, { name: null });
  await tap(c.p, '[data-bar="start-one"]');
  ok(await there(c.p, '[data-page="who"]'), "somebody new starting a room is asked");
  await tap(c.p, '[data-bar="who-go"]');
  ok(await there(c.p, "[data-start-room]"), "then which game");
  // One that isn't on any more.
  const d = await page(T, t, { name: null });
  await d.p.goto(`${T.site}/play#join-401879999`);
  await d.p.reload();
  ok(await there(d.p, '[data-bar="over"]', 12_000), "over: it says so, with what's on");
  await shot(d, "who-over");
  await tap(d.p, '[data-bar="over"]');
  ok(await there(d.p, "[data-door]"), "a tap away");
  // A friends' room, by its own address.
  const { phone: host, code } = await openRoom(T.r, { mode: "live", game: { ...t.game, starts: Date.now() - 60_000 } });
  const e = await page(T, t, { name: null, at: `/${code}` });
  ok((await there(e.p, '[data-page="who"] [data-who-is-in="1"]', 12_000)) && new RegExp(`${host.name}’s room, 1 here`).test(await text(e.p, "[data-into]")), "a friends' room's link says whose it is", await text(e.p, "main"));
  await shot(e, "who-friends");
  await tap(e.p, '[data-bar="join"]');
  ok(await there(e.p, "[data-lobby]:not([data-door])", 15_000), "and in");
};
RUN.own = async (T) => {
  const t = tonight(20);
  const s = await page(T, t);
  const p = s.p;
  let opens = 0;
  p.on("request", (r) => r.method() === "POST" && /\/open(\?|$)/.test(r.url()) && opens++);
  /** Letters asked about that found nobody: five in ten minutes and a home's shut out of its own rooms for one. */
  const wrong = [];
  p.on("response", (r) => /\/look\//.test(r.url()) && !r.ok() && wrong.push(`${r.status()} ${r.url()}`));
  p.on("websocket", (w) => w.on("socketerror", (e) => wrong.push(`${w.url()} ${e}`)));
  const link = `${T.site}/play#start-${t.event}`;
  const code = () => p.locator("[data-lobby][data-host]").count().then((n) => (n ? /\/([A-Z]{4})$/.exec(p.url())?.[1] : null));
  /** As the app's sheet leaves it (src/lib/sports/lobbies.ts, src/lib/party.ts). */
  const asked = (event) => p.evaluate((e) => localStorage.setItem("gys.start", JSON.stringify([e, Date.now()])), event);
  // The address and nothing else, as somebody else's page would have it.
  await p.goto(link);
  await p.reload();
  ok(await there(p, '[data-bar="start-this"]', 12_000), "the address by itself asks for a tap");
  await wait(1_500);
  ok(opens === 0, "and opens nothing", opens);
  await looked(s, "Start it");
  await shot(s, "own-link");
  // From our own sheet, signed in.
  await p.evaluate(() => (localStorage.setItem("gys-play:who", JSON.stringify({ id: "zt-sam", name: "Sam", face: "", colour: "#f2804b" })), localStorage.setItem("gys.couch", "1"), localStorage.setItem("gys.lobbies", String(Date.now()))));
  await asked(t.event);
  await p.reload();
  ok(await there(p, "[data-lobby][data-host]", 15_000), "a tap on our sheet: straight into a room of their own");
  const mine = await code();
  ok(!!mine && opens === 1, "with its letters in the address", `${p.url()} ${opens}`);
  ok((await p.evaluate(() => localStorage.getItem("gys.start"))) === null, "the tap's used");
  ok((await p.locator('[data-bar="send"]').isVisible()) && (await p.locator("[data-letters]").getAttribute("data-letters")) === mine, "the letters, and Send code");
  await looked(s, "the room");
  await shot(s, "own-room");
  await p.reload();
  ok(await there(p, "[data-lobby][data-host]", 15_000), "a reload");
  ok((await code()) === mine && opens === 1, "the same room", `${await code()} ${opens}`);
  await p.goBack();
  await wait(800);
  await p.goForward();
  ok(await there(p, "[data-lobby][data-host]", 15_000), "Back, and Forward");
  ok((await code()) === mine && opens === 1, "the same room", `${await code()} ${opens}`);
  for (const how of ["with the tap", "without"]) {
    if (how === "with the tap") await asked(t.event);
    await p.goto(link);
    ok(await there(p, "[data-lobby][data-host]", 15_000), `Watch along again, ${how}`);
    ok((await code()) === mine && opens === 1, "the same room", `${await code()} ${opens}`);
  }
  // Whoever they send it to.
  const dad = await page(T, t, { name: null });
  await dad.p.goto(`${T.site}/${mine}`);
  await dad.p.waitForSelector('[data-door="found"] [data-bar="join"]:not([disabled])', { timeout: 15_000 });
  await dad.p.locator("[data-name]").first().fill("Dev");
  await shot(dad, "own-sent");
  await tap(dad.p, '[data-bar="join"]');
  ok(await there(dad.p, '[data-lobby="2"]', 12_000), "a stranger by what's sent: in");
  await shot(dad, "own-invited");
  await tap(dad.p, "[data-people-open]");
  await wait(400);
  ok((await dad.p.locator("[data-elsewhere]").count()) === 0, "with nothing about anywhere else");
  // Out to everybody, and back.
  await tap(p, "[data-tools]");
  ok(await there(p, "[data-tools-sheet] [data-elsewhere]"), "the room's own menu has the other two");
  ok((await p.locator("[data-elsewhere-to]").evaluateAll((els) => els.map((e) => e.dataset.elsewhereTo).join())) === "couch,all", "your couch, and everybody");
  await p.locator("[data-elsewhere]").evaluate((e) => e.scrollIntoView({ block: "end" }));
  await looked(s, "its menu");
  await shot(s, "own-menu");
  await tap(p, '[data-elsewhere-to="all"]');
  ok(await there(p, "[data-open-lobby]", 15_000), "Everybody: the public one", p.url());
  await tap(p, "[data-people-open]");
  ok(await there(p, '[data-elsewhere-to="room"]'), "which has the way back to theirs");
  await shot(s, "own-public-menu");
  await tap(p, '[data-elsewhere-to="room"]');
  ok(await there(p, "[data-lobby][data-host]", 15_000), "back into their own");
  ok((await code()) === mine && opens === 1, "the same one", `${await code()} ${opens}`);
  // Closed by its host: another's a tap, and never by itself.
  await tap(p, "[data-tools]");
  await tap(p, "[data-close-room]");
  await wait(900);
  await tap(p, '[data-btn="close-yes"]');
  await wait(1_200);
  await p.goto(link);
  await p.reload();
  ok(await there(p, '[data-bar="start-this"]', 12_000), "closed: it asks");
  ok(/closed/i.test(await text(p, "[data-page]")) && opens === 1, "and says so", await text(p, "[data-page]"));
  await shot(s, "own-closed");
  // The day's rooms gone, no signal, and no such game.
  await p.route(/\/open(\?|$)/, (r) => r.fulfill({ status: 429, headers: { "access-control-allow-origin": "*" }, json: { why: "lots" } }));
  await tap(p, '[data-bar="start-this"]');
  ok(await there(p, "[data-page='Not just now'] [data-bar='audience']"), "no more today: said, with the bots to play");
  await looked(s, "no more rooms");
  await shot(s, "own-lots");
  await p.unroute(/\/open(\?|$)/);
  await p.goto(`${T.site}/play#start-999999999`);
  await p.reload();
  ok(await there(p, "[data-page='That one isn\u2019t on'] [data-bar='act']", 12_000), "a game that's over, or never was: said, with another to pick");
  await shot(s, "own-gone");
  await p.goto(link);
  await p.reload();
  await there(p, '[data-bar="start-this"]', 12_000);
  await p.context().setOffline(true);
  await tap(p, '[data-bar="start-this"]');
  ok(await there(p, "[data-page='No signal'] [data-bar='act']", 12_000), "no signal: said, and tried again by a tap");
  await shot(s, "own-dark");
  await p.context().setOffline(false);
  await tap(p, "[data-bar='act']");
  ok(await there(p, "[data-lobby][data-host]", 15_000), "and then it opens", wrong.join("; "));
  ok(wrong.length <= 1, "one wrong guess at the most in all of that", wrong.join("; "));
};
RUN.private = async (T) => {
  const t = tonight(24);
  const s = await page(T, t);
  await s.p.evaluate((e) => localStorage.setItem("gys.start", JSON.stringify([e, Date.now()])), t.event);
  await s.p.goto(`${T.site}/play#start-${t.event}`);
  ok(await there(s.p, "[data-lobby][data-host]", 15_000), "a private room");
  const code = await s.p.locator("[data-letters], [data-letters-small]").first().evaluate((e) => e.dataset.letters ?? e.dataset.lettersSmall);
  const mo = await page(T, t, { name: "Mo" });
  await mo.p.goto(`${T.site}/${code}`);
  await mo.p.waitForSelector('[data-door="found"] [data-bar="join"]:not([disabled])', { timeout: 15_000 });
  await mo.p.locator("[data-name]").first().fill("Mo");
  await tap(mo.p, '[data-bar="join"]');
  await there(mo.p, "[data-lobby]", 12_000);
  await s.p.waitForSelector('[data-bar="start"]:not([disabled])', { timeout: 25_000 });
  await tap(s.p, '[data-bar="start"]');
  for (const x of [s, mo]) {
    ok(await there(x.p, "[data-watch-along]", 25_000), "it's on");
    if (await there(x.p, 'button:has-text("Cable")', 12_000)) await tap(x.p, 'button:has-text("Cable")');
    ok(await there(x.p, '[data-fans="on"]', 5_000), "with Reddit's button, lit");
  }
  const ours = (at, body) => fetch(`${T.r.url}${at}`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify(body) }).then((r) => r.json());
  const asks = async () => (await ours("/desk", { do: "games" })).asks.join();
  ok((await asks()) === t.event, "our server's told the game", await asks());
  // Past the first question, where there's most of the night.
  await s.p.waitForSelector("[data-ask]", { timeout: 30_000 }).catch(() => {});
  await s.p.waitForSelector("[data-ask]", { state: "detached", timeout: 60_000 }).catch(() => {});
  await mo.p.locator("[data-foot] input, [data-foot] textarea").first().fill("How are they letting him walk in like that").catch(() => {});
  await mo.p.keyboard.press("Enter");
  const subs = Object.fromEntries(t.sides.map((x) => [x.id, subredditOf("football/nfl", x.abbr)]));
  const words = ["How is he that open again", "This offense is fun again", "Somebody cover the middle, please", "Just hand it to him again"];
  const items = (n) => t.plays.filter((p) => Date.parse(p.at) < Date.now() - 12_000 && p.team && !/timeout|penalty/.test(p.kind)).slice(-n).map((p, i) => ({ p: p.id, all: [t.sides[i % 2]].map((x) => ({ team: x.id, sub: subs[x.id], text: words[i % words.length], at: Date.now() - 9_000 })) }));
  const said = await ours("/said", { event: t.event, items: items(4) });
  ok(said.lobbies === 0, "and that nobody was told", JSON.stringify(said));
  for (const x of [s, mo]) ok(await there(x.p, "[data-reddit]", 8_000), "a comment under its play");
  await looked(s, "a private room with Reddit");
  await s.p.evaluate(() => document.activeElement?.blur?.());
  await shot(s, "private-reddit");
  await tap(s.p, "[data-fans]");
  await there(s.p, "[data-fans-menu]");
  await shot(s, "private-reddit-menu");
  await s.p.keyboard.press("Escape");
  // Off on both, and it's off for the room.
  for (const x of [s, mo]) {
    if (!(await x.p.locator("[data-fans-menu]").count())) await tap(x.p, "[data-fans]");
    await there(x.p, "[data-fans-menu]");
    for (const k of [0, 1]) await tap(x.p, "[data-fans-of]", k), await wait(150);
    ok((await x.p.locator('[data-fans="off"]').count()) === 1 && (await x.p.locator("[data-reddit]").count()) === 0, "off, and they're gone from the page");
  }
  await wait(700);
  ok((await asks()) === "", "off on both: the game isn't asked for", await asks());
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

/** Small enough to be filled. */
const VARS = { letters: { HOLDS: "6" } };
RUN.letters = async (T) => {
  const t = tonight(-14);
  const desk = (m) => fetch(`${T.r.url}/desk`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify(m) }).then((r) => r.json());
  const all = [];
  for (let i = 0; i < 3; i++) all.push(await guest(T, i).lobby(t.game));
  const A = all[0].s.meta.letters;
  const at = (s) => new URL(s.p.url()).pathname.slice(1);
  // What a chat's told it is, and the picture it says (rooms/src/card.ts), off Cloudflare's own way of running it.
  const words = await fetch(`${T.r.url}/tags/${A}`).then((r) => r.text());
  const png = await fetch(`${T.r.url}${/room\.gameyourshow\.com(\/link\/[^"]+)"/.exec(words)?.[1]}`);
  const size = Buffer.from(await png.arrayBuffer());
  ok(/Bears at Falcons: call what happens next/.test(words) && png.headers.get("content-type") === "image/png" && size.readUInt32BE(16) === 1200 && size.readUInt32BE(20) === 630, "a link to it says which game, with its picture", `${words.slice(0, 200)} ${png.status}`);
  const s = await page(T, t, { at: `/${A}` });
  ok(await there(s.p, '[data-open-lobby="4"]', 15_000), "a friend's link is straight in where they are");
  ok(at(s) === A && (await s.p.locator("[data-letters-small]").getAttribute("data-letters-small")) === A, "which says its letters", s.p.url());
  await there(s.p, "[data-trivia]", 15_000);
  await shot(s, "letters-in");
  await looked(s, "in by its letters");
  ok(await s.p.evaluate(() => {
    const [a, b] = [document.querySelector("[data-letters-small]"), document.querySelector("[data-send-lobby]")];
    return [...a.children].every((x) => !x.offsetWidth || x.getBoundingClientRect().right <= b.getBoundingClientRect().left + 1);
  }), `nothing runs under Send at ${W}`);
  await s.p.evaluate(() => (navigator.share = async (x) => void (window.__sent = x)));
  await tap(s.p, "[data-send-lobby]");
  const sent = await s.p.evaluate(() => window.__sent);
  ok(sent?.url === `https://gameyourshow.com/${A}` && sent.text.includes(A), "Send is this very one", JSON.stringify(sent));
  await tap(s.p, "[data-letters-small]");
  ok(await there(s.p, `[data-code-large="${A}"]`), "and large, at a tap");
  await shot(s, "letters-large");
  await s.p.keyboard.press("Escape");
  await s.p.reload();
  ok(await there(s.p, '[data-open-lobby="4"]', 15_000), "a reload's the same seat");
  for (let i = 3; i < 6; i++) all.push(await guest(T, i).lobby(t.game));
  const other = all.find((p) => p.id !== all[0].id);
  const B = other.s.meta.letters;
  ok(!!B && B !== A, "six in, and the page puts the next in another", B);
  // Typed at the door: what they are, then in.
  const u = await page(T, t, { name: "Kim" });
  await u.p.locator("[data-code-box]").fill(B.toLowerCase());
  ok(await there(u.p, `[data-found="${B}"] [data-bar="join"]`), "typed at the door, there's what they are");
  ok(/Public, 1 here/.test(await text(u.p, `[data-found="${B}"]`)) && !(await u.p.content()).includes(other.name), "how many, and nobody's name");
  await shot(u, "letters-typed");
  await looked(u, "typed");
  await tap(u.p, '[data-bar="join"]');
  ok(await there(u.p, '[data-open-lobby="2"]', 15_000), "and in with them");
  ok(at(u) === B, "at its own address");
  await tap(u.p, "[data-leave]");
  ok(await there(u.p, "[data-door]", 12_000), "out, to the door");
  // In one, and a friend sends another's.
  await s.p.goto(`${T.site}/${B}`);
  ok(await there(s.p, '[data-card="moved"]', 15_000), "in one, and another's letters: it's said");
  ok((await text(s.p, '[data-card="moved"]')).includes(A) && at(s) === B, "which one it is, and which it was", await text(s.p, '[data-card="moved"]'));
  await wait(500);
  await shot(s, "letters-moved");
  await tap(s.p, '[data-btn="moved-back"]');
  ok((await there(s.p, `[data-letters-small="${A}"]`, 15_000)) && at(s) === A, "and back in the first at a tap", s.p.url());
  // Twelve by its letters, and no more.
  for (let i = 10; i < 19; i++) await guest(T, i).letters(A);
  const v = await page(T, t, { name: "Dev", at: `/${A}` });
  ok(await there(v.p, "[data-page='It’s full']", 15_000), "full by its letters says so");
  await shot(v, "letters-full");
  await tap(v.p, '[data-bar="act"]');
  ok(await there(v.p, "[data-open-lobby]", 15_000), "and another of the same game's a tap away");
  ok(at(v) !== A && /^[B-Z]{4}$/.test(at(v)), "with its own letters", v.p.url());
  const w = await page(T, t, { name: null, at: `/${B}` });
  ok(await there(w.p, '[data-page="who"] [data-who-is-in]:not([data-who-is-in=""]):not([data-who-is-in="0"])', 15_000), "somebody new's asked who they are, and told who's in it", await text(w.p, "[data-into]"));
  ok(/(1 person|\d people) and (a bot|\d bots) in it/.test(await text(w.p, "[data-into]")) && !(await text(w.p, "[data-into]")).includes(other.name), "how many, and nobody's name", await text(w.p, "[data-into]"));
  await shot(w, "letters-who");
  await looked(w, "somebody new");
  await tap(w.p, '[data-bar="who-go"]');
  ok(await there(w.p, `[data-letters-small="${B}"]`, 15_000), "and in");
  await desk({ do: "shut", id: all[0].id });
  // (What letters find is a quarter of a minute old at most.)
  await wait(16_000);
  const x = await page(T, t, { name: "Mo", at: `/${A}` });
  ok(await there(x.p, "[data-page='That one’s over']", 15_000), "over says so");
  await there(x.p, '[data-bar="act"]');
  await shot(x, "letters-over");
  await looked(x, "over");
  await tap(x.p, '[data-bar="act"]');
  ok(await there(x.p, "[data-open-lobby]", 15_000), "with what's on a tap away");
};

module.exports = { tonight, guest, numbers };
if (require.main === module) (async () => {
  // The numbers for the recorded game, as they were before it.
  const { event } = tonight(0);
  const own = path.resolve(arg("dir", ".play"), "_");
  if (PARTS.some((x) => ["along", "beside", "numbers"].includes(x)) && !fs.existsSync(path.join(own, `n-${event}.js`))) execFileSync(process.execPath, [path.join(__dirname, "../play/numbers.js"), `--event=${event}`, `--out=${own}`], { stdio: "inherit" });
  const on = PARTS.filter((x) => x !== "off");
  for (const [parts, vars] of [[PARTS.filter((x) => x === "off"), {}], [on, { LOBBIES: "yes", DESK_KEY: KEY }]]) {
    if (!parts.length) continue;
    // Each on rooms of its own: a lobby's a game's, and these are all of one game.
    for (const part of parts) {
      const { T, r, page: p } = await stage([], { ...vars, ...VARS[part] });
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
