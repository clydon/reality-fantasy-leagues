// Dev-only: the league Games tab's lab in pictures (docs/design-round/league-games-spec.md), from the still page (league-games-static.js: no server, no
// database): each frame's first view at 390 by 844, the whole of it where it's taller, and what a machine can see is wrong (words cut or running over,
// anything wider than the phone, a target under 40 px, words over words, a picture that didn't come, the page's errors).
//
//   node scripts/dev-test/league-games-shots.js [--build] [--only=table-,pair] [--out=.ui-atlas/league-games/shots] [--width=390] [--height=844]
//   node scripts/dev-test/league-games-shots.js walk     the page to tap through, used: a friend opened and Back, picks made, a game started, scores shown
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const lab = require("./league-games-static");

const cmd = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "frames";
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const H = Number(arg("height", "844"));
const OUT = arg("out", path.join(".ui-atlas", "league-games", "shots"));
const only = arg("only", "").split(",").filter(Boolean);

const FRAMES = {
  // The owner's moment, each way: the tab, the friend's week, Start a game.
  "table-tonight": "way=table&at=tonight", "table-pair": "way=table&at=tonight&go=pair:riley:15", "table-start": "way=table&at=tonight&go=start", "start-night": "way=table&at=tonight&go=start:night",
  "sheet-tonight": "way=sheet&at=tonight", "sheet-pair": "way=sheet&at=tonight&go=pair:riley:15", "sheet-start": "way=sheet&at=tonight&go=start",
  "rooms-tonight": "way=rooms&at=tonight", "rooms-did": "way=rooms&at=tonight&room=did", "rooms-pair": "way=rooms&at=tonight&go=pair:riley:15", "rooms-season": "way=rooms&at=tonight&room=season",
  // The rest, on each way.
  ...Object.fromEntries(["sunday", "tuesday", "thanksgiving", "super", "series", "on", "morning", "hidden", "alone", "nba", "twelve", "off"].flatMap((k) => ["table", "sheet", "rooms"].map((w) => [`${w}-${k}`, `way=${w}&at=${k}`]))),
  "rooms-sunday-did": "way=rooms&at=sunday&room=did", "rooms-sunday-season": "way=rooms&at=sunday&room=season",
  // What opens.
  week: "way=table&at=tonight&go=week:15", "week-old": "way=table&at=tonight&go=week:14", "week-tuesday": "way=table&at=tuesday&go=week:15", "week-sunday": "way=table&at=sunday&go=week:14", "week-now": "way=table&at=sunday&go=week:15", "week-twelve": "way=table&at=twelve&go=week:14", "week-hidden": "way=table&at=hidden&go=week:15",
  "pair-sunday": "way=table&at=sunday&go=pair:riley:14", season: "way=table&at=sunday&go=season", "season-two": "way=table&at=tonight&go=season", picks: "way=table&at=tonight&go=picks", "picks-sunday": "way=table&at=sunday&go=picks",
  "start-week": "way=table&at=tonight&go=start:week", "start-season": "way=table&at=tonight&go=start:season", "start-one": "way=table&at=tonight&go=start:squares", ask: "way=table&at=tonight&go=ask:tnf",
  "casey-sent": "at=casey&step=sent", "casey-opens": "at=casey&step=opens", "casey-in": "at=casey&step=in", "casey-wins": "at=casey&step=wins", "casey-after": "at=casey&step=after",
  ...Object.fromEntries(["league", "home", "games"].flatMap((p) => ["before", "on", "over"].map((n) => [`card-${p}-${n}`, `at=places&place=${p}&n=${n}`]))),
};

/** What a machine can see is wrong, in the sheet that's up or the whole page. */
const faults = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`too wide: ${document.documentElement.scrollWidth}`);
  const root = document.querySelector('[role="dialog"]') ?? document.body;
  const seen = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== "hidden"; };
  for (const e of root.querySelectorAll("*")) {
    if (!seen(e) || e.closest("svg")) continue;
    const cs = getComputedStyle(e);
    if (cs.display !== "inline" && cs.overflowX !== "visible" && !/(auto|scroll)/.test(cs.overflowX) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 1 && e.innerText?.trim()) out.push(`cut: ${e.innerText.trim().slice(0, 40)}`);
    else if (e.children.length === 0 && cs.display !== "inline" && e.clientWidth && e.scrollWidth > e.clientWidth + 2) out.push(`runs over: ${(e.innerText ?? "").trim().slice(0, 40)}`);
  }
  for (const b of root.querySelectorAll("button")) {
    const r = b.getBoundingClientRect();
    if (seen(b) && (r.height < 39.5 || r.width < 23)) out.push(`small: ${(b.innerText || b.ariaLabel || "").replace(/\s+/g, " ").slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const i of root.querySelectorAll("img")) if (i.complete && !i.naturalWidth) out.push(`no picture: ${i.src.slice(-40)}`);
  // Words over words: two text leaves whose boxes meet.
  const leaves = [...root.querySelectorAll("*")].filter((e) => seen(e) && !e.closest("[aria-hidden=true]") && !e.closest("nav") && getComputedStyle(e).position !== "fixed" && !e.closest(".fixed") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const boxes = leaves.map((e) => { const g = document.createRange(); g.selectNodeContents(e); return { t: e.textContent.trim().slice(0, 24), r: g.getBoundingClientRect(), e }; }).filter((x) => x.r.width && x.r.height);
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < Math.min(boxes.length, i + 40); j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (x > 3 && y > 5) out.push(`over: "${a.t}" on "${b.t}"`);
    }
  return [...new Set(out)].slice(0, 14);
};

async function frames({ which = only, out = OUT } = {}) {
  fs.mkdirSync(out, { recursive: true });
  const s = await lab.serve();
  const b = await open({ width: W, height: H });
  const p = b.page;
  let bad = 0;
  for (const [name, q] of Object.entries(FRAMES)) {
    if (which.length && !which.some((o) => name.startsWith(o))) continue;
    await p.goto(`${s.url}?${q}&bar=0`, { waitUntil: "load" });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(/start|ask/.test(q) ? 750 : 260);
    await p.screenshot({ path: path.join(out, `${name}.png`) });
    const tall = await p.evaluate(() => document.documentElement.scrollHeight);
    const wrong = [...(await p.evaluate(faults)), ...b.errors.splice(0).filter((e) => !/fonts\.g/.test(e))];
    if (tall > H + 20) {
      await p.setViewportSize({ width: W, height: Math.min(tall, 6000) });
      await p.waitForTimeout(120);
      await p.screenshot({ path: path.join(out, `${name}-whole.png`) });
      await p.setViewportSize({ width: W, height: H });
    }
    if (wrong.length) bad++;
    console.log(`${wrong.length ? "LOOK" : "ok  "} ${name}: ${tall} px${wrong.length ? ` | ${wrong.join(" | ")}` : ""}`);
  }
  await b.close();
  await s.close();
  return bad;
}

/** The page to tap through, used as a person would. */
async function walk() {
  fs.mkdirSync(OUT, { recursive: true });
  const s = await lab.serve(0, lab.TRY_DIR);
  const b = await open({ width: W, height: H });
  const p = b.page;
  let bad = 0;
  const say = (ok, what) => (ok || bad++, console.log(`${ok ? "PASS" : "FAIL"}  ${what}`));
  const words = () => p.evaluate(() => document.body.innerText);
  const shot = (n) => p.screenshot({ path: path.join(OUT, `walk-${n}.png`) });
  const pickWay = async (w, at = "tonight") => {
    await p.selectOption('[aria-label="Which way"]', w);
    await p.selectOption('[aria-label="Which moment"]', at);
    await p.waitForTimeout(250);
  };
  await p.goto(s.url, { waitUntil: "load" });
  await p.waitForTimeout(700);
  for (const way of ["table", "sheet", "rooms"]) {
    await pickWay(way);
    if (way === "rooms") await p.locator('[data-room="did"]').click();
    await p.locator(way === "sheet" ? '[data-head="riley"]' : '[data-row="riley"]').first().click();
    await p.waitForTimeout(350);
    say(/9/.test(await words()) && (await p.locator("[data-back]").count()) === 1, `${way}: Riley's week opens`);
    await shot(`${way}-pair`);
    await p.goBack();
    await p.waitForTimeout(350);
    say((await p.locator(`[data-way="${way}"]`).isVisible()), `${way}: the phone's Back is the tab again`);
    if (way === "rooms") await p.locator('[data-room="play"]').click();
    await p.locator("[data-pick-now]").click();
    await p.waitForTimeout(300);
    await p.locator("[data-pick] [data-side]").first().click();
    await p.locator("[data-favorites]").click();
    await p.waitForTimeout(300);
    say(/16\s*of 16 picked/.test((await words()).replace(/\n/g, " ")), `${way}: sixteen picks made`);
    await shot(`${way}-picked`);
    await p.locator("[data-done]").click();
    await p.waitForTimeout(400);
    say((await p.locator("[data-quiet]").count()) === 1 && !(await p.locator("[data-pick-now]").count()), `${way}: nothing's due any more`);
    await p.locator("[data-start]").first().click();
    await p.waitForTimeout(600);
    await p.locator('[data-kind="squares"]').click();
    await p.waitForTimeout(250);
    await p.locator("[data-start-it]").click();
    await p.waitForTimeout(700);
    say((await p.locator('[data-play="new-squares"]').count()) === 1, `${way}: Squares started, and it's on the tab`);
    await shot(`${way}-started`);
    await pickWay(way, "hidden");
    if (way === "rooms") await p.locator('[data-room="did"]').click();
    const held = await p.locator(".held-hatch").count();
    await p.locator("[data-show-all]").first().click();
    await p.waitForTimeout(300);
    say(held > 0 && (await p.locator(".held-hatch").count()) === 0, `${way}: ${held} hidden counts, shown by one tap`);
  }
  await p.selectOption('[aria-label="Which moment"]', "casey");
  await p.waitForTimeout(300);
  await p.locator("[data-open-link]").click();
  await p.locator("[data-ten]").click();
  await p.waitForTimeout(400);
  say(/These ten are yours/.test(await words()), "Casey: one tap and she's in");
  say(!b.errors.filter((e) => !/fonts\.g/.test(e)).length, `no errors on the page ${b.errors.slice(0, 2).join(" | ")}`);
  await b.close();
  await s.close();
  return bad;
}
module.exports = { frames, walk, FRAMES };
if (require.main === module)
  (async () => {
    if (args.includes("--build")) await lab.build({ tryIt: cmd === "walk" });
    process.exitCode = (await (cmd === "walk" ? walk() : frames())) ? 1 : 0;
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
