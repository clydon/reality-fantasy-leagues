/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Every beat of the front page (src/front2/yours/beats.js), gone through by keys as somebody with no thumb would: a still of each once it's come to rest, what
// a screen reader's told of it, and what's wrong with it as a picture: words cut by the screen or behind the bars at its top and foot, words on words, and a
// beat nobody's told of, or told of twice. One browser; the page built and served (build.js --serve=3035).
//
//   node scripts/front/beats.js <name> [--size=412x826] [--reduce] [--bots | --rooms] [--mine=Survivor] [--from=0] [--to=99] [--sheet=13] [--port=3035]
//        --reduce   for somebody who asks for less motion: every beat still there, and nothing on its way anywhere
//        --mine     somebody's own show, typed first
// Writes .ui-atlas/front2/beats/<name>/<n>-<part>.png and <name>.jpg, the film strip. Exits 1 with anything wrong.
const fs = require("fs");
const path = require("path");
const { open } = require("../dev-test/browser");
const { beat, strip } = require("./strip");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const has = (k) => args.includes(`--${k}`);
const name = args.find((a) => !a.startsWith("--")) ?? "beats";
const [width, height] = arg("size", "412x826").split("x").map(Number);
const [first, last] = [Number(arg("from", 0)), Number(arg("to", 99))];
const dir = path.join(__dirname, "..", "..", ".ui-atlas", "front2", "beats", name);

/** What's wrong with what's on the screen, in the page: every piece of text that can be read, against the screen's edges, the two bars, and each other. */
const look = () => {
  const part = [document.querySelector("#hero"), ...document.querySelectorAll("[data-part]")].filter((e) => !e.hidden && e.offsetHeight).find((e) => { const b = e.getBoundingClientRect(); return b.top <= innerHeight / 2 && b.bottom > innerHeight / 2; });
  const roof = document.querySelector(".y-steps [aria-current] i").getBoundingClientRect().bottom;
  const bar = document.querySelector(".y-bar.on .y-barrow")?.getBoundingClientRect().top ?? innerHeight;
  // Going by behind the words, on a card, or drawn over a picture on purpose.
  const SKIP = ".y-rows, .g-lanes, .p-came, .d-who, .a-fly, .mark, .w-name, .k-sr, .y-stop, .q-row, .n-slide, .y-peek, .r-here";
  const lines = [];
  const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const e = t.parentElement;
    if (!t.data.trim() || e.closest(SKIP) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    let o = 1;
    for (let x = e; x && x !== part; x = x.parentElement) o *= Number(getComputedStyle(x).opacity);
    if (o < 0.5) continue;
    const r = document.createRange();
    r.selectNodeContents(t);
    for (const b of r.getClientRects()) if (b.width > 2 && b.height > 2) lines.push({ words: t.data.trim().slice(0, 34), of: e, top: b.top, bottom: b.bottom, left: b.left, right: b.right });
  }
  const wrong = new Set();
  const free = part.dataset.part === "end";
  for (const l of lines) {
    // (A line's box is taller than its letters: a third of it is room.)
    const room = (l.bottom - l.top) * 0.3;
    if (l.left < -2 || l.right > innerWidth + 2) wrong.add(`cut at the side: ${l.words}`);
    if (!free && part.id !== "hero" && l.top + room < roof) wrong.add(`behind the top: ${l.words}`);
    if (!free && l.bottom - room > bar) wrong.add(`behind the bar: ${l.words}`);
    const pin = l.of.closest(".pin");
    if (pin && l.bottom - room > pin.getBoundingClientRect().bottom) wrong.add(`cut at the foot: ${l.words}`);
  }
  lines.forEach((a, i) => lines.slice(i + 1).forEach((b) => {
    if (a.of === b.of || a.of.contains(b.of) || b.of.contains(a.of)) return;
    const [w, h] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
    const least = Math.min(a.bottom - a.top, b.bottom - b.top);
    if (w > 4 && h > least * 0.42) wrong.add(`words on words: ${a.words} / ${b.words}`);
  }));
  const heads = [...part.querySelectorAll("h2, .y-last, .y-into, .g-count > .cap")].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && Number(getComputedStyle(e).opacity) > 0.9);
  if (!heads.length) wrong.add("no heading");
  return [...wrong];
};

(async () => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const { page, close, errors } = await open({ width, height, motion: has("reduce") ? "reduce" : "on" });
  const wrong = [];
  try {
    await page.goto(`http://localhost:${arg("port", 3035)}/yours/${has("bots") ? "#see-bots" : has("rooms") ? "#see-rooms" : ""}`);
    await page.waitForTimeout(3000);
    if (arg("mine", "")) {
      await page.locator("#show").fill(arg("mine", ""));
      await page.waitForTimeout(1200);
      await page.evaluate(() => document.activeElement.blur());
    }
    // How often it's told something, and what.
    await page.evaluate(() => {
      window.told = [];
      new MutationObserver(() => window.told.push(document.querySelector(".y-aloud").textContent)).observe(document.querySelector(".y-aloud"), { childList: true, characterData: true, subtree: true });
    });
    let was = "";
    for (let i = 0; i < 60; i++) {
      if (i) await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(i < first ? 700 : has("reduce") ? 1000 : 2600);
      const s = { ...(await page.evaluate(beat)), wrong: await page.evaluate(look) };
      const told = await page.evaluate(() => window.told.splice(0));
      const at = `${s.part}${s.state == null ? "" : ` ${s.state}`}`;
      if (at === was) s.wrong.push("the same beat again");
      if (i && i >= first && told.length !== 1) s.wrong.push(`told of ${told.length} times`);
      was = at;
      if (i >= first && i <= last) await page.screenshot({ path: path.join(dir, `${String(i).padStart(2, "0")}-${at.replace(" ", "-")}.png`) });
      console.log(`${String(i).padStart(2)}  ${at.padEnd(8)} ${told.at(-1) ?? ""}${s.wrong.length ? `\n      <- ${s.wrong.join("\n      <- ")}` : ""}`);
      wrong.push(...s.wrong.map((w) => `${i}, ${at}: ${w}`));
      if (s.last || i >= last) break;
    }
    wrong.push(...errors.slice(0, 3));
    await strip(dir, Number(arg("sheet", 13)));
  } finally {
    await close();
  }
  console.log(`${width}x${height}${has("reduce") ? ", less motion" : ""}: ${wrong.length ? `${wrong.length} wrong\n  ${wrong.join("\n  ")}` : "nothing wrong"}`);
  process.exitCode = wrong.length ? 1 : 0;
})();
