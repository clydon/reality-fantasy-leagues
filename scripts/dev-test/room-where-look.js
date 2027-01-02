// Dev-only: where you are in a public room's live game (src/play/room/where.tsx; docs/design-round/watch-along-one-spec.md), walked on the built page on this PC's own rooms, one phone to a width, with a picture of
// each part. It measures as it goes: nothing off the side or cut, nobody named in the top, a stopped screen that stays stopped, and nothing of the game on a covered one.
//
//   node scripts/play/build.js --rooms=http://localhost:<port> --out=<dir>                                  once, and after any change to the page
//   node scripts/dev-test/room-where-look.js --port=<port> --dir=<dir> [--here=6] [--widths=412,360] [--into=34] [--out=.ui-atlas/room-where] [--part=where|end]
//
//   --part    where: live, what their television says, half a minute back, stopped, covered and back; end: the last two minutes and what's after
//   --here    everybody in it, these phones among them; --into: minutes into the recorded game as they come in
// Reads and writes nothing of the app's.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { stage, phone, liveGame, there, wait } = require("./check-rooms-page");
const { Phone } = require("./room-stage");

const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const WIDTHS = arg("widths", "412,360").split(",").map(Number), HEIGHT = { 412: 760, 390: 844, 360: 640 };
const HERE = Math.max(Number(arg("here", "6")), WIDTHS.length), OUT = path.resolve(ROOT, arg("out", ".ui-atlas/room-where"));
const PARTS = arg("part", "where,end").split(",");
const NAMES = "Rose Theo Hank Priya Faye Gwen Mo Christopher Jo Lee Nia Abe Val Gus Tess Bea Kit Al Sid Una".split(" "), COLOURS = ["#e86f9a", "#f2804b", "#8db85e", "#a78bea", "#42b7a4", "#d8a24a"];
const ANIMALS = "dog cat fox bear panda koala tiger lion cow pig frog monkey rabbit mouse wolf owl".split(" ");
let wrong = 0;
const say = (ok, what, more = "") => (ok || wrong++, console.log(`${ok ? "  ok " : "WRONG"}  ${what}${!ok && more !== "" ? `: ${more}` : ""}`));

const cut = (p) =>
  p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll("b,span,p,button,h2,small")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !el.textContent.trim() || el.closest("[aria-hidden=true],.sr-only") || el.children.length) continue;
      if (r.right > innerWidth + 1 || r.left < -1) out.push(`off the side "${el.textContent.trim().slice(0, 40)}"`);
      const box = el.closest("button")?.getBoundingClientRect();
      if (box && (r.right > box.right + 1 || r.left < box.left - 1)) out.push(`out of its button "${el.textContent.trim().slice(0, 40)}"`);
      if (getComputedStyle(el).textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) out.push(`cut "${el.textContent.trim().slice(0, 40)}"`);
    }
    return [...new Set(out)].slice(0, 6);
  });
/** What the screen says of the game: its plays, its score and where the clock is. */
const seen = (p) =>
  p.evaluate(() => ({ plays: [...document.querySelectorAll("[data-play-line]")].map((e) => e.dataset.playLine).join(), score: document.querySelector("[data-score]")?.dataset.score ?? null, top: document.querySelector("[data-room-top]")?.innerText ?? "", all: document.body.innerText }));

async function walk(part) {
  const { T, r, page } = await stage([], { LOBBIES: "yes", HOLDS: "120" });
  const open = [];
  try {
    const t = liveGame(Number(arg("into", part === "end" ? "0" : "34")) * 60_000), plays = t.plays;
    const g = part === "end" ? liveGame(Date.parse(plays.at(-1).at) - Date.parse(plays[0].at) - 75_000) : t;
    for (const c of g.moved.header.competitions[0].competitors) c.team.color ??= { BUF: "00338d", NE: "002a5c", CHI: "c83803", ATL: "a71930" }[c.team.abbreviation] ?? "";
    const teams = [...g.moved.header.competitions[0].competitors].sort((a) => (a.homeAway === "away" ? -1 : 1)).map((c) => [c.team.name ?? c.team.displayName.split(" ").pop(), c.team.color ?? ""]);
    const on = { event: g.event, league: "football/nfl", mode: "live", starts: Date.parse(g.plays[0].at), teams };
    const guests = Array.from({ length: HERE - WIDTHS.length }, (_, i) => new Phone(r, { ip: `10.4.${i >> 6}.${(i % 64) + 1}`, name: NAMES[i % NAMES.length] + (i < NAMES.length ? "" : i), animal: ANIMALS[i % ANIMALS.length], colour: COLOURS[i % COLOURS.length] }));
    for (const x of guests) await x.lobby(on);
    const phones = [];
    for (const [i, w] of WIDTHS.entries()) {
      const s = await phone(T, { width: w, height: HEIGHT[w] ?? 800, name: ["Sam", "Ann", "Kim"][i], ip: `10.9.${i}.1`, espn: g.answer, pics: true, at: `/play#join-${g.event}` });
      open.push(s);
      phones.push({ ...s, w });
      await there(s.p, "[data-open-lobby],[data-watch-along]", 15_000);
    }
    for (const x of guests.slice(0, 4)) x.send({ k: "start" });
    const all = (f) => Promise.all(phones.map(f));
    await all(async (s) => say(await there(s.p, "[data-watch-along]", 25_000), `${part} at ${s.w}: the game's on`));
    const tap = async (s, sel, nth = 0) => s.p.locator(sel).nth(nth).click({ timeout: 8_000 }).then(() => wait(350), (e) => say(false, `${part} at ${s.w}: ${sel} to tap`, String(e.message).split("\n")[0]));
    const shot = async (name) => {
      for (const s of phones) {
        await s.p.screenshot({ path: path.join(OUT, `${name}-${s.w}.png`) });
        const bad = await cut(s.p);
        say(!bad.length, `${name} at ${s.w}`, bad.join("; "));
        const top = (await seen(s.p)).top, named = guests.map((x) => x.name).filter((n) => new RegExp(`\\b${n}\\b`).test(top));
        say(!named.length, `${name} at ${s.w}: nobody's named in the top`, named.join());
      }
    };
    for (const [i, x] of guests.slice(0, 4).entries()) { x.send({ k: "say", x: ["Called it", "Our ball", "Nobody can cover him", "There we go"][i] }); await wait(150); }

    if (part === "end") {
      await all(async (s) => say(await there(s.p, "[data-results]", 200_000), `end at ${s.w}: over by itself, and the results are a tap away`));
      await wait(1_500);
      await shot("end");
      await all((s) => tap(s, "[data-results]"));
      await all(async (s) => say(await there(s.p, "[data-end]", 8_000), `end at ${s.w}: and there they are`));
      await wait(1_500);
      await shot("end-results");
      return;
    }

    await wait(3_000);
    await shot("on");
    await all(async (s) => say(/\d+ watching|Just you/.test((await seen(s.p)).top), `on at ${s.w}: how many are watching`, (await seen(s.p)).top));
    // ---- their television, live ----
    await all((s) => tap(s, "[data-clock]"));
    await all(async (s) => say(await there(s.p, "[data-where]", 4_000), `tv at ${s.w}: the clock opens where they are`));
    await shot("tv-live");
    // A recording of it, at the quarter before this one.
    await all((s) => tap(s, '[data-copy="rec"]'));
    await shot("tv-board");
    await all((s) => tap(s, '[data-part="Q1"]'));
    await all(async (s) => {
      const box = s.p.locator("[data-where-at]").first();
      await box.fill("500");
      await box.press("Enter");
    });
    await shot("tv-typed");
    await all((s) => tap(s, "[data-sheet-done]"));
    await wait(700);
    await all(async (s) => say(/Q1 5:0|1st 5:0|Q1 4:/.test((await seen(s.p)).top), `rec at ${s.w}: it's where their television is`, (await seen(s.p)).top.replace(/\n/g, " / ")));
    await shot("rec");
    // ---- half a minute back, and taken back ----
    await all((s) => tap(s, "[data-skipped]"));
    await shot("next");
    // (A button that's just changed doesn't hear a tap for most of a second.)
    await wait(1_000);
    await all((s) => tap(s, "[data-late-undo]"));
    await wait(1_000);
    await all((s) => tap(s, "[data-soon]"));
    await shot("late");
    // ---- stopped ----
    await all((s) => tap(s, "[data-pause]"));
    await wait(900);
    const was = await all((s) => seen(s.p));
    await shot("paused");
    await wait(20_000);
    await all(async (s, i) => ((x) => say(x.plays === was[i].plays && x.score === was[i].score, `paused at ${s.w}: twenty seconds on, nothing's moved`))(await seen(s.p)));
    await all((s) => tap(s, "[data-go]"));
    await wait(600);
    await shot("again");
    // ---- left for a while: opened again with what it kept put back by so long ----
    const left = async (mins) => {
      await all(async (s) => {
        await s.p.evaluate((ms) => {
          for (const k of Object.keys(localStorage).filter((x) => x.startsWith("gys-play:room:"))) {
            const v = JSON.parse(localStorage.getItem(k));
            if (v?.mine) localStorage.setItem(k, JSON.stringify({ ...v, mine: { ...v.mine, last: Date.now() - ms } }));
          }
          // (As the page goes it would write its own over it.)
          Storage.prototype.setItem = () => {};
        }, mins * 60_000);
        await s.p.reload();
      });
      await wait(3_500);
    };
    await left(4);
    await all(async (s) => say(await there(s.p, "[data-gone]", 12_000), `gone at ${s.w}: four minutes, and it asks where it would go on`));
    await shot("gone");
    await left(25);
    await all(async (s) => say(await there(s.p, "[data-away]", 12_000), `away at ${s.w}: twenty-five, and it's covered`));
    await all(async (s) => ((x) => say(!x.plays && !x.score && !/\d+\s*[–-]\s*\d+/.test(x.all), `away at ${s.w}: nothing of the game's on it`, x.all.replace(/\n/g, " / ").slice(0, 200)))(await seen(s.p)));
    await shot("away");
    await all((s) => tap(s, "[data-back-to]"));
    await wait(600);
    await shot("put");
    await all((s) => tap(s, "[data-go]"));
    await wait(600);
    await all(async (s) => say(await there(s.p, "[data-pause]", 4_000), `and on, at ${s.w}`));
    // ---- and live again ----
    await all((s) => tap(s, "[data-clock]"));
    await all((s) => tap(s, '[data-copy="live"]'));
    await all((s) => tap(s, "[data-sheet-done]"));
    await wait(900);
    await shot("live-again");
    for (const s of phones) {
      const errors = s.errors.filter((e) => !/ERR_FAILED|ERR_ABORTED|nowhere|\/api\/party\/|status of [45]\d\d/.test(e));
      say(!errors.length, `the page at ${s.w} threw nothing`, errors.join(" / ").slice(0, 400));
    }
  } finally {
    for (const s of open) await s.close().catch(() => {});
    await page.close();
    await r.close();
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const part of PARTS) await walk(part);
  console.log(wrong ? `${wrong} wrong` : `all right, pictures in ${OUT}`);
  process.exit(wrong ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
