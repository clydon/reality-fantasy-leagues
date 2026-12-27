// Dev-only: a real game, in real time, played on phones: a host and friends in a room, or strangers against the bots (--solo). Each is somebody with
// habits (how fast they tap, how they watch, how large their text is, when their signal goes, who shuts the page and comes back), and everything that
// happens on each phone is written down as it happens with a picture of it. It checks nothing: somebody reads the night and looks at the pictures.
// First run on Texans at Eagles, December 24, 2026, where it found a television that ran late being asked nothing after it had let two go by.
//
//   node scripts/dev-test/try-rooms.js --ip=127.0.0.1 --port=3037                            the rooms and the page, on this PC, ESPN's own games
//   node scripts/dev-test/live-party.js --site=http://127.0.0.1:3037 [--start=20:16]         five friends; the host taps Start it then (now, without)
//   node scripts/dev-test/live-party.js --site=https://www.gameyourshow.com --solo           strangers at /play, no account, each on their own
//
//   --minutes=230   ends by itself then, or four minutes after the host's last page       --game=1   the second game offered, not the first
//   --out=<dir>     .ui-atlas/live-party: night.log, <who>-001.jpg on, <who>-end.txt       --only=Sam,Mo
//   --signal=off    nobody loses theirs
//   --lobby=<ESPN's number for the game>   into its public lobby by the door's own tile, with nobody to start it (try-rooms.js --lobbies): they play along
//                   too, and two of them look at the numbers. --now: nobody waits for their minute
//
// It signs in as nobody and reads nothing of the app's own: a room is Cloudflare's, or this PC's copy of it, and the plays are ESPN's.
const fs = require("fs");
const path = require("path");
const { launch } = require("./browser");

const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const SITE = arg("site", "http://127.0.0.1:3037").replace(/\/$/, "");
const OUT = path.resolve(arg("out", path.join(__dirname, "../../.ui-atlas/live-party")));
const MINUTES = Number(arg("minutes", "230"));
const GAME = Number(arg("game", "0"));
const SOLO = has("solo");
const LOBBY = arg("lobby", "");

// `think`: seconds before they tap. `skips`: how often they let a question go by. `tv`: the button they'd tap. `text`: how large their words are.
// `drops`: [minute, seconds] with no signal. `away`: [minute, minutes] with the page shut. `comes`: minutes after the rest.
const FRIENDS = [
  { id: "Sam", size: [412, 760], think: [2, 6], skips: 0.08, tv: "Cable", host: true, says: ["here we go", "called it", "no way", "that spot was awful"] },
  { id: "Rose", size: [390, 664], think: [7, 14], skips: 0.25, text: 1.3, says: ["Hello everyone it is Rose", "Oh I got one!"] },
  { id: "Dev", size: [412, 915], think: [1, 3], skips: 0.08, tv: "An app", says: ["taking the odds", "9 plays, 75 yards"] },
  { id: "Mo", size: [360, 640], think: [2, 7], skips: 0.08, tv: "No TV", drops: [[35, 60], [80, 100], [130, 45]], says: ["im back", "what did i miss"] },
  { id: "Kim", size: [412, 760], think: [3, 8], skips: 0.08, tv: "An app", comes: 38, away: [70, 12], says: ["sorry im late"] },
];
// In a public lobby (--lobby): one who has it easy; one whose signal goes for ten seconds as they've picked an answer; one who loses it for four minutes; one
// on a small phone, watching a recording a minute behind; and one who comes in at the third quarter.
const LOBBYERS = [
  { id: "Sam", size: [412, 760], think: [2, 6], skips: 0.05, tv: "Cable", host: true, says: ["here we go", "called it", "no way", "that spot was awful"] },
  { id: "Dev", comes: 3, size: [412, 760], think: [1, 3], skips: 0.05, tv: "Cable", hand: [3, 9], says: ["taking the odds", "9 plays, 75 yards"] },
  { id: "Mo", comes: 6, size: [412, 760], think: [2, 7], skips: 0.08, tv: "No TV", after: [[40, 240]], says: ["im back", "what did i miss"] },
  { id: "Rose", comes: 9, size: [320, 640], think: [5, 9], skips: 0.1, tv: "An app", behind: 60, says: ["Hello everyone it is Rose", "Oh I got one!"] },
  { id: "Kim", size: [412, 760], think: [3, 8], skips: 0.08, tv: "Cable", third: true, says: ["sorry im late"] },
];
const STRANGERS = [
  { id: "Quinn", size: [412, 760], think: [2, 7], skips: 0.08, drops: [[45, 50]] },
  { id: "Lou", size: [360, 640], think: [3, 9], skips: 0.08, comes: 50 },
  { id: "Halle", size: [412, 760], think: [2, 6], skips: 0.08, comes: 92 },
  { id: "Finn", size: [390, 664], think: [4, 10], skips: 0.2, text: 1.3, comes: 150 },
];
const only = arg("only", "").split(",").filter(Boolean);
const PEOPLE = (LOBBY ? LOBBYERS : SOLO ? STRANGERS : FRIENDS).filter((p) => !only.length || only.includes(p.id) || (p.host && !LOBBY)).map((p) => (has("now") ? { ...p, comes: 0 } : p));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const between = ([a, b]) => a + Math.random() * (b - a);
const began = Date.now();
const minute = () => (Date.now() - began) / 60_000;
const START = arg("start", "") ? (([h, m]) => new Date().setHours(h, m, 0, 0))(arg("start", "").split(":").map(Number)) : 0;
fs.mkdirSync(OUT, { recursive: true });
const log = (who, what) => {
  const line = `${new Date().toLocaleTimeString("en-US", { hour12: false })} ${who}: ${what}`;
  console.log(line);
  fs.appendFileSync(path.join(OUT, "night.log"), `${line}\n`);
};

/** What a phone shows, read off the page (runs in it). */
function read() {
  const $ = (x) => document.querySelector(x);
  const words = (x, n) => x?.innerText?.replace(/\s+/g, " ").trim().slice(0, n) ?? null;
  const ask = $('[data-ask][data-phase="ask"]');
  const quiz = $('[data-trivia="ask"]');
  const came = $("[data-came-of]");
  const half = $("[data-half]");
  return {
    at: $("[data-end]") ? "the last page" : $("[data-open-lobby]") || ($("[data-lobby]") && !$("[data-door]")) ? "the lobby" : $("[data-watch-along]") ? "the game" : $("[data-missing]") ? "nothing to play" : "the door",
    quiz: quiz?.dataset.asked ?? null,
    half: half ? `${half.dataset.half} ${half.dataset.halfOf ?? ""}` : null,
    halfSays: words(half, 160),
    another: $("[data-another]") ? words($("[data-half-row]"), 80) : null,
    ask: ask?.dataset.ask ?? null,
    askSays: words(ask, 160),
    came: came?.dataset.cameOf ?? null,
    cameSays: words(came, 160),
    card: $("[data-card]")?.dataset.card ?? null,
    sheet: !!$('[role="dialog"],dialog[open]'),
    score: words($("[data-score]"), 40),
    you: words($("[data-you-bar]"), 60),
    period: words($("[data-watch-along]"), 120)?.match(/\b(1ST|2ND|3RD|4TH|OT|HALF)/i)?.[0] ?? null,
    // What's on the screen of the column, for how long each stays: a kind and the start of its words.
    column: ((box) => (box ? [...box.querySelectorAll("li")].filter((l) => ((r, b) => r.bottom > b.top + 4 && r.top < b.bottom - 4)(l.getBoundingClientRect(), box.getBoundingClientRect())).map((l) => [l.dataset.lineOf ? "said" : l.dataset.reddit ? "reddit" : l.dataset.playLine ? "play" : "other", l.innerText.replace(/\s+/g, " ").slice(0, 60)]) : null))($("[data-column]")),
  };
}

(async () => {
  const browser = await launch();
  let letters = null;
  let over = false;

  async function phone(p) {
    // Not till the third quarter, by ESPN's word.
    while (p.third && !(await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${LOBBY}`).then((r) => r.json()).then((s) => ((x) => (x.period ?? 0) >= 3 && x.type?.state === "in")(s.header.competitions[0].status), () => false))) await wait(30_000);
    while (p.comes && minute() < p.comes) await wait(3_000);
    while (!SOLO && !LOBBY && !p.host && !letters) await wait(1_000);
    const ctx = await browser.newContext({ viewport: { width: p.size[0], height: p.size[1] }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, ...(LOBBY && { userAgent: `Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36 gys-ip/10.200.${PEOPLE.indexOf(p) + 1}.4` }) });
    if (p.text) await ctx.addInitScript((t) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${16 * t}px`)), p.text);
    const errors = new Set();
    let page;
    let n = 0;
    const shot = async (what) => {
      const f = `${p.id}-${String(++n).padStart(3, "0")}.jpg`;
      await page.screenshot({ path: path.join(OUT, f), type: "jpeg", quality: 74 }).catch(() => {});
      log(p.id, `[${f}] ${what}`);
    };
    /** Under a thumb, somewhere on it. True where there was one. */
    const tap = async (sel, nth = 0) => {
      const e = page.locator(sel).nth(nth);
      if (!(await e.count().catch(() => 0))) return false;
      return e.tap({ timeout: 2_500 }).then(() => true, () => (log(p.id, `a tap that didn't land: ${sel}`), false));
    };
    /** What this phone's network brought it, by who from: as it came over the line, and what the room said and was told. */
    const cost = {};
    const weigh = async (pg) => {
      const cdp = await ctx.newCDPSession(pg);
      await cdp.send("Network.enable");
      const of = new Map();
      const add = (k, n, asks = 0) => ((x) => ((x.bytes += n), (x.n += asks)))((cost[k] ??= { n: 0, bytes: 0 }));
      cdp.on("Network.responseReceived", (e) => of.set(e.requestId, new URL(e.response.url).host || "page"));
      cdp.on("Network.loadingFinished", (e) => add(of.get(e.requestId) ?? "?", e.encodedDataLength, 1));
      cdp.on("Network.webSocketFrameReceived", (e) => add("room, heard", e.response.payloadData.length, 1));
      cdp.on("Network.webSocketFrameSent", (e) => add("room, said", e.response.payloadData.length, 1));
    };
    const costs = LOBBY && setInterval(() => fs.writeFileSync(path.join(OUT, `${p.id}-data.json`), JSON.stringify(cost, null, 1)), 60_000);
    const once = new Set();
    /** The moments somebody'll want beside each other, a picture each, from everybody. */
    const moment = async (k) => {
      if (!LOBBY || once.has(k)) return;
      once.add(k);
      await page.screenshot({ path: path.join(OUT, `moment-${k}-${p.id}.png`) }).catch(() => {});
      log(p.id, `[moment-${k}-${p.id}.png]`);
    };
    const open = async () => {
      page = await ctx.newPage();
      // (Somebody new's asked who they are on the way in: this is somebody who's been.)
      await page.addInitScript((n) => localStorage.getItem("gys-play:me") ?? localStorage.setItem("gys-play:me", JSON.stringify({ face: "", colour: "#5089c9", name: n })), p.id);
      if (LOBBY) await weigh(page);
      page.on("pageerror", (e) => {
        const m = String(e.message).slice(0, 220);
        if (!errors.has(m)) errors.add(m), log(p.id, `ERROR ${m}`);
      });
      await page.goto(`${SITE}/play`).catch((e) => log(p.id, `the page wouldn't open: ${e.message.slice(0, 80)}`));
      await page.waitForSelector("[data-code-box],[data-door]:not([data-door=looking]),[data-watch-along],[data-lobby]", { timeout: 20_000 }).catch(() => {});
      await wait(1_500);
    };
    const name = async () => {
      const box = page.locator("[data-name]").first();
      if (await box.count()) await box.fill(p.id).catch(() => {});
    };
    const say = async (words) => {
      await page.locator("[data-say]").first().fill(words).catch(() => {});
      await page.keyboard.press("Enter").catch(() => {});
      log(p.id, `said "${words}"`);
    };

    /** What there is to play along with, each of them by somebody. */
    const along = async (who) => {
      if (!(await page.waitForSelector("[data-play-along]", { timeout: 60_000 }).catch(() => null))) return log(who, "nothing to play along with");
      const into = async (g, does) => {
        if (!(await tap(`[data-play-along="${g}"]`))) return log(who, `no ${g}`);
        await wait(1_200);
        await does();
        await wait(500);
        await shot(`play along: ${g}`);
        await tap('[data-bar="along-in"]');
        await wait(600);
        await page.keyboard.press("Escape").catch(() => {});
        await wait(500);
      };
      const [i, few] = [PEOPLE.findIndex((x) => x.id === who), (g, k) => into(g, async () => { for (const j of [k, k + 2, k + 3]) await tap("[data-man]", j); })];
      await few("few", i);
      await into("winner", () => tap("[data-side]", i % 2));
      if (i !== 1) await into("squares", () => tap("[data-square]", 13 * i + 4));
      if (i % 2 === 0) await few("td", i + 1), await into("three", async () => (await tap("[data-side]", 1), await tap("[data-man]", i), await tap("[data-total]", i % 2)));
      await shot("what they're in");
    };
    await open();
    await shot("opened /play");
    await name();
    if (LOBBY) {
      await page.waitForSelector(`[data-lobby="${LOBBY}"]`, { timeout: 30_000 }).catch(() => log(p.id, "the game's not on the door"));
      await shot("the door");
      await tap(`[data-lobby="${LOBBY}"]`);
      // Walking in on a game that's on: what there is to see, a second at a time.
      if (p.third)
        for (let k = 0, from = Date.now(); k <= 10; k++) {
          await wait(Math.max(0, from + k * 1000 - Date.now()));
          await page.screenshot({ path: path.join(OUT, `arrive-${p.id}-${String(k).padStart(2, "0")}.png`) }).catch(() => {});
          log(p.id, `[arrive-${p.id}-${String(k).padStart(2, "0")}.png] ${((Date.now() - from) / 1000).toFixed(1)} s in`);
        }
      await page.waitForSelector("[data-open-lobby],[data-watch-along]", { timeout: 30_000 }).catch(() => log(p.id, "never got in"));
      await wait(1_500);
      await shot("in");
      if (await page.locator("[data-open-lobby]").count()) await along(p.id);
    } else if (SOLO) {
      await tap('[data-bar="play"]');
    } else if (p.host) {
      await tap('[data-bar="start-one"]');
      await page.waitForSelector("[data-watching]", { timeout: 15_000 }).catch(() => {});
      await wait(1_000);
      await shot("which game");
      await tap("[data-watching]", GAME);
      await page.waitForSelector("[data-letters]", { timeout: 20_000 }).catch(() => {});
      letters = await page.locator("[data-letters]").first().getAttribute("data-letters").catch(() => null);
      if (!letters) throw new Error("no room was opened");
      await shot(`the room's letters are ${letters}`);
    } else {
      await page.locator("[data-code-box]").fill(letters);
      await page.waitForSelector('[data-door="found"]', { timeout: 12_000 }).catch(() => log(p.id, "the letters weren't found"));
      await shot("typed the letters");
      await tap('[data-bar="join"]');
      await page.waitForSelector("[data-lobby],[data-watch-along]", { timeout: 20_000 }).catch(() => log(p.id, "never got in"));
      await wait(1_500);
      await shot("in");
    }
    if (p.tv) {
      await wait(between([3, 9]) * 1000);
      if (!(await tap(`button:has-text("${p.tv}")`))) log(p.id, "wasn't asked how they're watching");
      else await wait(900), await shot(`watching on: ${p.tv}`);
    }

    if (p.behind) {
      // The recording's a minute behind: said where anybody'd say it.
      await page.waitForSelector("[data-tv]", { timeout: 60 * 60_000 }).catch(() => {});
      await tap("[data-tv]");
      await wait(900);
      await tap(`[data-far="${p.behind}"]`);
      await wait(500);
      await shot(`set to wait ${p.behind} seconds`);
      await tap('[data-btn="matched"]');
    }
    let [started, scored, quietAt, tables] = [0, 0, 0, 0];
    const drops = has("signal=off") || arg("signal", "") === "off" ? [] : [...(p.drops ?? [])];
    const [asked, quizzed, halves] = [new Set(), new Set(), new Set()];
    let [last, next, gone, line, open_] = [{}, Date.now() + 180_000, false, 0, 0];
    if (p.says && !SOLO) setTimeout(() => void say(p.says[0]), between([20, 60]) * 1000);
    while (minute() < MINUTES && !over) {
      await wait(1_600);
      if (drops.length && minute() >= drops[0][0]) {
        const [, s] = drops.shift();
        await ctx.setOffline(true);
        log(p.id, `signal gone for ${s} s`);
        await wait(9_000);
        await shot("nine seconds with no signal");
        await wait(Math.max(0, s - 9) * 1000);
        await ctx.setOffline(false);
        await wait(5_000);
        await shot("signal back, five seconds on");
      }
      if (p.away && !gone && minute() >= p.away[0]) {
        gone = true;
        await page.close().catch(() => {});
        log(p.id, `shut the page, for ${p.away[1]} minutes`);
        await wait(p.away[1] * 60_000);
        await open();
        await shot("opened /play again");
        await tap(LOBBY ? `[data-lobby="${LOBBY}"]` : SOLO ? '[data-bar="play"]' : '[data-bar="join"]');
        await wait(3_000);
        await shot("back");
      }
      const s = await page.evaluate(read).catch(() => null);
      if (!s) continue;
      if (s.at !== last.at) await shot(`now at ${s.at}`);
      if (LOBBY && s.at === "the game") {
        if (!started) (started = minute()), (quietAt = Date.now()), await wait(4_000), await moment("kickoff");
        if (p.after?.length && minute() - started > p.after[0][0]) drops.push([minute(), p.after.shift()[1]]);
        if (s.column) fs.appendFileSync(path.join(OUT, `${p.id}-column.jsonl`), `${JSON.stringify({ t: Date.now(), up: s.column, ask: !!s.ask, sheet: s.sheet })}\n`);
        if (last.score && s.score !== last.score) (scored = Date.now()), (quietAt = Date.now());
        if (s.ask || s.came) quietAt = Date.now();
        if (scored && Date.now() - scored > 12_000 && Date.now() - scored < 60_000) await moment("score");
        if (Date.now() - quietAt > 150_000 && minute() - started > 20) await moment("quiet");
        if (s.half) await moment("half");
      }
      if (s.score && s.score !== last.score) log(p.id, `score ${s.score} · ${s.you ?? ""}`);
      if (p.host && s.at === "the lobby" && Date.now() >= START && minute() > 1 && (await tap('[data-bar="start"]'))) await wait(1_500), await shot("tapped Start it");
      // A sheet's read and shut: how to match a television, or the points.
      open_ = s.sheet ? open_ + 1 : 0;
      if (open_ === 6) await shot("a sheet"), await page.keyboard.press("Escape").catch(() => {});
      if (s.card && s.card !== last.card) await shot(`a card: ${s.card}`), s.card === "tv" && (await tap('[data-btn="tv-level"]')), s.card === "tv-check" && (await wait(6_000), await tap('button:has-text("No, it")'));
      if (s.quiz && !quizzed.has(s.quiz)) {
        quizzed.add(s.quiz);
        await wait(between(p.think) * 700);
        await tap("[data-trivia] [data-answer]:not([disabled])", Math.round(Math.random()));
        if (quizzed.size <= 3 || quizzed.size % 5 === 0) await shot(`trivia, ${quizzed.size}`);
      }
      // Half-time's: tapped as the lobby's is, and somebody who's keen has another round.
      if (s.half && s.half !== last.half) {
        log(p.id, `half-time, ${s.half.split(" ")[0]}: ${s.halfSays}`);
        if (s.half.startsWith("ask ") && Math.random() > p.skips) {
          await wait(between(p.think) * 700);
          await tap("[data-half] [data-mid-answer]:not([disabled])", Math.round(Math.random()));
        }
        if (!/^closed/.test(s.half) && halves.add(s.half).size <= 5) await shot(`half-time, ${s.half.split(" ")[0]}`);
      }
      if (s.another && s.another !== last.another) {
        await shot(`half-time: ${s.another}`);
        if (Math.random() < 0.4) await wait(between([4, 20]) * 1000), (await tap("[data-another]")) && log(p.id, "tapped for another round");
      }
      if (s.ask && !asked.has(s.ask)) {
        asked.add(s.ask);
        log(p.id, `asked: ${s.askSays}`);
        if (LOBBY && asked.size === 2 && (p.id === "Sam" || p.id === "Dev")) await tap("[data-ask] [data-chart]"), await wait(900);
        if (LOBBY && p.id === "Dev" && asked.size % 6 === 3)
          for (const [sel, what] of [["[data-score]", "the two teams"], ["[data-man-of]", "a player"], ["[data-your-night]", "their night"]]) (await page.locator(sel).last().evaluate((e) => (e.click(), true)).catch(() => false)) && (await wait(900), await shot(what), await page.keyboard.press("Escape"), await wait(500));
        await shot(`question ${asked.size}`);
        if (Math.random() < p.skips) log(p.id, "let it go by");
        else {
          await wait(between(p.think) * 1000);
          const k = Math.round(Math.random());
          // An answer in hand as the signal goes: tapped, ten seconds of nothing, and back.
          if (p.hand?.includes(asked.size)) {
            await ctx.setOffline(true);
            log(p.id, "signal gone as they reach for an answer");
            await tap("[data-ask] [data-mid-answer]:not([disabled])", k);
            await wait(3_000);
            await shot("tapped with no signal");
            await wait(7_000);
            await ctx.setOffline(false);
            await wait(6_000);
            await shot("six seconds after it came back");
            last = s;
            continue;
          }
          if (s.sheet) await page.keyboard.press("Escape").catch(() => {});
          if (await tap("[data-ask] [data-mid-answer]:not([disabled])", k)) log(p.id, `tapped answer ${k + 1}`);
          else log(p.id, "it had shut before they tapped");
        }
      }
      if (s.came && s.came !== last.came) {
        log(p.id, `came: ${s.cameSays}`);
        await wait(700);
        await shot("how it came out");
        if (p.says && !SOLO && Math.random() < 0.25) await say(p.says[++line % p.says.length]);
      }
      if (Date.now() > next) {
        next = Date.now() + 300_000;
        await shot("every five minutes");
        // The table, and how what they played along with is going.
        if (LOBBY && p.host && s.at === "the game" && ++tables % 4 === 1 && !s.ask && (await tap("[data-you-bar]"))) {
          await wait(1_200);
          await shot("the table");
          await page.locator("[data-along-rows]").first().scrollIntoViewIfNeeded({ timeout: 1_500 }).catch(() => {});
          await wait(500);
          await shot("what they're in");
          await page.keyboard.press("Escape").catch(() => {});
        }
      }
      if (s.at === "the last page" && last.at !== s.at) {
        await wait(3_000);
        await shot("the last page");
        fs.writeFileSync(path.join(OUT, `${p.id}-end.txt`), await page.evaluate(() => document.body.innerText).catch(() => ""));
        if (LOBBY) await wait(2_000), await say("good game everybody"), await wait(4_000), await shot("the talk after");
        await moment("end");
        if (LOBBY) setTimeout(() => void moment("hour-after"), 56 * 60_000);
        if (p.host || SOLO) setTimeout(() => (over = true), LOBBY ? 63 * 60_000 : 240_000);
      }
      last = s;
    }
    if (LOBBY) clearInterval(costs), await shot("the last of it"), await moment("closed");
    log(p.id, `done: ${asked.size} questions, ${quizzed.size} of trivia, ${errors.size} page errors`);
  }

  await Promise.all(PEOPLE.map((p) => phone(p).catch((e) => log(p.id, `STOPPED: ${e.message.slice(0, 200)}`))));
  await browser.close();
  process.exit(0);
})();
