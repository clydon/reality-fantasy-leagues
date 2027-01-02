// Dev-only: gameyourshow.com/play's screens as built (node scripts/play/build.js), shot from recorded games on a phone whose clock and ESPN are
// ours (play-stage.js), with ESPN's own pictures of the players.
//
//   node scripts/dev-test/play-shots.js [--only=door,ask,...] [--w=390] [--h=844] [--out=.ui-atlas/alone/shots] [--dir=.play] [--motion=reduce] [--bare: no player has a picture]
//     --league=basketball/nba [--event=401810157]: another sport's game, live, and its own pictures (OTHERS, below)
//   --list: what there is. Files: <out>/<name>[-<w>][-<h>].png (390 by 844 say neither).
// Prints words cut short or run into each other, a page that scrolls sideways, targets under 44 px and errors. No database.
const fs = require("fs");
const path = require("path");
const { stage, recorded, jiti } = require("./play-stage");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const [W, H] = [Number(arg("w", "390")), Number(arg("h", "844"))];
const OUT = path.resolve(arg("out", ".ui-atlas/alone/shots"));
const DIR = path.resolve(arg("dir", ".play"));
const MOTION = arg("motion", "on");
const ONLY = arg("only", null)?.split(",");
const [RAMS, RAIDERS] = ["401873136", "401873137"];
const q3 = Date.parse("2026-12-20T23:20:00Z");

const fresh = (o = {}) => stage({ width: W, height: H, motion: MOTION, dir: DIR, pictures: !process.argv.includes("--bare"), games: [RAMS, "401873138", "401873131", RAIDERS].map(recorded).concat([{ ...recorded("401873124"), state: "pre", starts: Date.parse("2026-12-25T01:15:00Z") }]), ...o });
const live = (from = q3) => fresh({ now: from, games: [{ ...recorded(RAMS), state: "live", from }, { ...recorded("401873138"), state: "live", from: Date.parse("2026-12-21T02:00:00Z"), channel: "NBC" }, recorded("401873131"), recorded(RAIDERS)] });
const state = (s) => s.page.evaluate(() => ({ play: document.querySelector("[data-play]")?.dataset.play ?? (document.querySelector("[data-end]") ? "end" : null), came: document.querySelector("[data-came]")?.dataset.came ?? null, face: !!document.querySelector("[data-ask] img[src*=headshots], [data-ask] [data-shirt]"), asks: Number(document.querySelector("[data-play]")?.dataset.question ?? 0), riding: document.querySelectorAll("[data-riding]").length, line: !!document.querySelector("[data-line-at]") }));
const tap = (s, sel, n = 0) => s.page.locator(sel).nth(n).evaluate((e) => e.click());
// (The door asks nobody's name now: a face is theirs to make once they're in.)
const named = async (s) => (await s.run(1500), (await s.page.locator("[data-name]").count()) && s.page.locator("[data-name]").first().fill("Theo"));
const enter = async (s, sel = '[data-bar="play"]') => (await named(s), await tap(s, sel), await s.run(3600));
/** Played on until `at` says so, every question answered (`which`: its first or second answer; null lets it go). */
async function on(s, at, { which = (n) => n % 2, step = 500 } = {}) {
  let last = 0;
  for (let i = 0; i < 9000; i++) {
    const x = await state(s);
    if (at(x)) return x;
    if (x.play === "end") throw new Error("the end came first");
    if (x.play === "ask" && x.asks !== last) {
      last = x.asks;
      const n = which(x.asks);
      if (n != null) await tap(s, "[data-mid-answer]", n);
    }
    await s.run(step, { step });
  }
  throw new Error("it never came");
}

/** On till something's asked. */
const asked = async (s, step = 500) => {
  for (let i = 0; i < 4_000; i++) {
    if ((await state(s)).play === "ask") return;
    await s.run(step, { step });
  }
  throw new Error("nothing was asked");
};
/** An answer, then chips on it: each said by what it is; "-" takes the last of them back. */
const bet = async (s, n, chips = []) => {
  await tap(s, "[data-mid-answer]", n);
  await s.run(700);
  for (const c of chips) await tap(s, c === "-" ? "[data-pile-back]" : `[data-mid-size="${c}"]`), await s.run(600);
};
/** Let go by: the button at the foot, alone. */
const SKIP = '[data-act="Skip this one"]';
/** The Rams' game from this moment of it: it kicked off at 21:25:35 (Z), and its quarters began at 21:58, 22:55 and 23:41. */
const from = (t) => () => ((now) => fresh({ now, games: [{ ...recorded(RAMS), state: "live", from: now }, recorded("401873131"), recorded(RAIDERS)] }))(Date.parse(`2026-12-20T${t}Z`));

const FRAMES = {
  // Live, a question at every ad break, and chips that add up (docs/design-round/football-questions-spec.md).
  "q-opens": { stage: from("21:20:30"), run: async (s) => (await enter(s), await asked(s), await s.run(4000)) },
  "q-one": { stage: from("21:20:30"), run: async (s) => (await enter(s), await asked(s), await bet(s, 1)) },
  "q-forty": { stage: from("21:20:30"), run: async (s) => (await enter(s), await asked(s), await bet(s, 1, ["-", "20", "20"])) },
  "q-none": { stage: from("21:20:30"), run: async (s) => (await enter(s), await asked(s), await bet(s, 1, ["-"])) },
  "q-hand": { stage: from("21:20:30"), run: async (s) => (await enter(s), await asked(s), await tap(s, '[data-mid-size="20"]'), await s.run(600), await tap(s, '[data-mid-size="5"]'), await s.run(600)) },
  "q-line": { stage: from("21:58:30"), run: async (s) => (await enter(s), await on(s, (x) => x.play === "watch" && x.line, { step: 1000 })) },
  "q-two": { stage: from("21:58:30"), run: async (s) => (await enter(s), await on(s, (x) => x.play === "watch" && x.riding >= 2, { step: 1000 })) },
  "q-fewer": { stage: from("21:58:30"), run: async (s) => (await enter(s), await asked(s), await tap(s, SKIP), await s.run(900)) },
  "q-big": { stage: from("21:58:30"), run: async (s) => (await enter(s), await asked(s), await tap(s, SKIP), await s.run(900), await tap(s, '[data-fewer="offer"] button'), await s.run(900)) },
  "q-often": { stage: from("21:58:30"), run: async (s) => (await enter(s), await s.run(3000), await tap(s, "[data-you-bar]")) },
  "q-double": { stage: from("23:47:00"), run: async (s) => (await enter(s), await asked(s)) },
  "q-eighty": { stage: from("23:47:00"), run: async (s) => (await enter(s), await asked(s), await bet(s, 0, ["40", "40"])) },
  door: async (s) => named(s),
  "door-new": async (s) => s.run(1500),
  "door-looking": { stage: () => fresh({ before: (e) => (e.slow = 60_000) }), run: async (s) => s.run(300) },
  "door-live": { stage: () => live(), run: async (s) => named(s) },
  "door-pick": async (s) => (await named(s), await tap(s, "[data-me]")),
  landing: async (s) => (await named(s), await tap(s, `[data-game="${RAMS}"]`), await s.run(500)),
  ask: async (s) => enter(s, `[data-game="${RAMS}"]`),
  mine: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await tap(s, "[data-mid-answer]"), await s.run(200)),
  closed: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await tap(s, "[data-mid-answer]"), await s.run(3300)),
  player: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await on(s, (x) => x.play === "ask" && x.face)),
  riding: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await on(s, (x) => x.play === "watch" && x.asks >= 3 && x.riding)),
  won: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await on(s, (x) => x.came === "won")),
  lost: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await on(s, (x) => x.came === "lost")),
  points: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await on(s, (x) => x.play === "watch" && x.asks >= 5), await tap(s, "[data-you-bar]")),
  end: async (s) => (await enter(s, `[data-game="${RAMS}"]`), await on(s, (x) => x.play === "end"), await s.draw(1200)),
  "live-ask": { stage: () => live(), run: async (s) => enter(s) },
  "live-back": {
    stage: () => live(Date.parse("2026-12-20T22:00:00Z")),
    run: async (s) => {
      await enter(s);
      await tap(s, "[data-mid-answer]");
      await s.run(20_000);
      await s.look(false);
      await s.run(75 * 60_000, { step: 60_000 });
      await s.look(true);
      await s.run(4000);
    },
  },
  "live-signal": { stage: () => live(), run: async (s) => (await enter(s), await tap(s, "[data-mid-answer]"), await s.run(20_000), await s.signal(false), await s.run(1000)) },
  missing: { stage: () => fresh({ hash: `#${RAMS}`, before: (e) => (e.down = true) }), run: async (s) => s.run(4000) },
};
// ---- another sport's, live: it asks at its own breaks, and everything on the page is that sport's ----
const LEAGUE = arg("league", null);
const other = LEAGUE && recorded(arg("event", LEAGUE === "hockey/nhl" ? "401803462" : "401810157"), LEAGUE);
const NFL = "football/nfl";
const { factsOf } = jiti("../../src/play/facts.ts");
const plays = other ? factsOf(other.event, other.summary, LEAGUE).plays : [];
const began = plays.length ? Date.parse(plays[0].at) : 0;
/** From this many minutes after it began, with football and the other of them on too. */
const into = (min, o = {}) => () => {
  const now = began + min * 60_000;
  const beside = (e, league = NFL) => ((g) => ({ ...g, state: "live", from: Date.parse(factsOf(e, g.summary, league).plays[120].at) }))(recorded(e, league));
  return fresh({ now, games: [{ ...other, state: "live", from: now, channel: "" }, beside(RAMS), ...(LEAGUE === "basketball/nba" ? [beside("401803462", "hockey/nhl")] : [beside("401810157", "basketball/nba")])], ...o });
};
const half = (plays.findIndex((p) => p.kind === "period-end" && p.period === (LEAGUE === "hockey/nhl" ? 1 : 2)) + 1 || 1) - 1;
const mins = (i) => (Date.parse(plays[i]?.at ?? 0) - began) / 60_000;
const mine = async (s) => (await named(s), await tap(s, `[data-game="${other.event}"]`), await s.run(3600));
const OTHERS = {
  door: { stage: into(20), run: async (s) => named(s) },
  "door-all": { stage: into(20), run: async (s) => (await named(s), (await s.page.locator("[data-more-games]").count()) && (await tap(s, "[data-more-games]")), await s.run(900)) },
  ask: { stage: into(3), run: async (s) => (await mine(s), await asked(s), await s.run(3000)) },
  mine: { stage: into(3), run: async (s) => (await mine(s), await asked(s), await bet(s, 1, ["20"])) },
  player: { stage: into(3), run: async (s) => (await mine(s), await on(s, (x) => x.play === "ask" && x.face, { step: 1000 })) },
  riding: { stage: into(3), run: async (s) => (await mine(s), await on(s, (x) => x.play === "watch" && x.riding >= 2, { step: 1000 })) },
  won: { stage: into(3), run: async (s) => (await mine(s), await on(s, (x) => x.came === "won", { step: 1000 })) },
  lost: { stage: into(3), run: async (s) => (await mine(s), await on(s, (x) => x.came === "lost", { step: 1000 })) },
  points: { stage: into(3), run: async (s) => (await mine(s), await on(s, (x) => x.play === "watch" && x.asks >= 5, { step: 1000 }), await tap(s, "[data-you-bar]")) },
  rest: { stage: into(Math.max(3, mins(half) - 12)), run: async (s) => (await mine(s), await on(s, () => s.now() > Date.parse(plays[half].at) + 90_000, { step: 1000 })) },
  end: { stage: into(mins(plays.length - 1) - 22), run: async (s) => (await mine(s), await on(s, (x) => x.play === "end", { step: 1000 }), await s.draw(1200)) },
};
/** The end's a page: the whole of it, a screen at a time. */
const LONG = { end: "[data-end]", points: "dialog[open] > div:last-child" };

const inspect = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`sideways ${document.documentElement.scrollWidth}`);
  const top = document.querySelector("dialog[open]") ?? document.querySelector("[data-end]") ?? document.body;
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && e.checkVisibility({ opacityProperty: true }); };
  const boxes = [];
  const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const el = t.parentElement;
    if (!t.textContent.trim() || el.closest("script,style,.sr-only,svg,[data-log-drive]") || !seen(el)) continue;
    const r = document.createRange();
    r.selectNodeContents(t);
    const b = r.getBoundingClientRect();
    const mid = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    if (!mid || (!el.contains(mid) && !mid.contains(el))) continue;
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow === "ellipsis") out.push(`cut "${t.textContent.trim()}"`);
    boxes.push([t.textContent.trim().slice(0, 30), b, el.closest("p,b,li,button,h1,h2,h3,div")]);
  }
  boxes.forEach(([s, a, of], i) => boxes.slice(i + 1).forEach(([u, b, by]) => of !== by && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 5 && out.push(`over "${s}" / "${u}"`)));
  for (const b of top.querySelectorAll("button:not([aria-hidden]):not([disabled]),a,input")) {
    const r = b.getBoundingClientRect();
    if (seen(b) && b.tagName !== "INPUT" && (r.height < 43.5 || r.width < 43.5) && !b.closest("p")) out.push(`small "${(b.getAttribute("aria-label") ?? b.textContent).slice(0, 30)}" ${Math.round(r.width)} by ${Math.round(r.height)}`);
  }
  return out;
};

(async () => {
  if (process.argv.includes("--list")) return console.log(Object.keys(LEAGUE ? OTHERS : FRAMES).join(" "));
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, f] of Object.entries(LEAGUE ? OTHERS : FRAMES)) {
    if (ONLY && !ONLY.includes(name)) continue;
    const s = await (f.stage ?? fresh)();
    try {
      await (f.run ?? f)(s);
      await s.draw(900);
      const file = `${name}${W === 390 ? "" : `-${W}`}${H === 844 ? "" : `-${H}`}`;
      const found = await s.page.evaluate(inspect);
      await s.page.screenshot({ path: path.join(OUT, `${file}.png`) });
      if (LONG[name])
        for (let k = 2; k < 5; k++) {
          const more = await s.page.evaluate((sel) => { const e = document.querySelector(sel); const was = e.scrollTop; e.scrollTop += e.clientHeight - 60; return e.scrollTop > was + 4; }, LONG[name]);
          if (!more) break;
          await s.draw(300);
          found.push(...(await s.page.evaluate(inspect)));
          await s.page.screenshot({ path: path.join(OUT, `${file}-${k}.png`) });
        }
      console.log(`${file}${found.length || s.errors.length ? `: ${[...new Set([...found, ...s.errors])].join(" | ")}` : ""}`);
    } catch (e) {
      console.log(`${name}: ${e.message}`);
      await s.page.screenshot({ path: path.join(OUT, `${name}-stuck.png`) });
    }
    await s.close();
  }
})();
