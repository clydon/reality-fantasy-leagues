/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Every beat of the front page (src/front2/yours/beats.js), gone through by keys as somebody with no thumb would: a still of each once it's come to rest, what
// a screen reader's told of it, and what's wrong with it as a picture: words cut by the screen or behind the bars at its top and foot; words on words; a
// picture, a badge or big letters over words, or words over one (by what's really drawn at each place, a letter's own shape and not its box); a side's letters
// with something over them; and a beat nobody's told of, or told of twice. In sports, every league's looked at, and a side picked. One browser; the page built
// and served (build.js --serve=3035).
//
//   node scripts/front/beats.js <name> [--size=412x826] [--quick] [--reduce] [--bots | --rooms] [--mine=Survivor] [--from=0] [--to=99] [--sheet=13] [--port=3035]
//        --quick    each as it ends up, half a second apiece, and nothing listened for: for a row of sizes
//        --reduce   for somebody who asks for less motion: every beat still there, and nothing on its way anywhere
//        --at=/     the page as it's released: scripts/play/serve.js --dir=<a build> --rooms --port=3035
//        --with     what the page is asked for in its address: --with=phones=all has the phones on (yours/main.js)
//        --mine     somebody's own show, typed first
//        --style    rules of your own over the page's, to try one, or to see this catch something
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
const quick = has("quick");
const dir = path.join(__dirname, "..", "..", ".ui-atlas", "front2", "beats", name);

/** What's wrong with what's on the screen, in the page: every piece of text that can be read, against the screen's edges, the two bars, each other, and
 *  whatever's drawn. */
const look = () => {
  const part = [document.querySelector("#hero"), ...document.querySelectorAll("[data-part]")].filter((e) => !e.hidden && e.offsetHeight).find((e) => { const b = e.getBoundingClientRect(); return b.top <= innerHeight / 2 && b.bottom > innerHeight / 2; });
  const roof = document.querySelector(".y-steps [aria-current] i").getBoundingClientRect().bottom;
  const bar = document.querySelector(".y-bar.on .y-barrow")?.getBoundingClientRect() ?? { top: innerHeight, left: 0, right: innerWidth };
  // Going by behind the words, on a card, or drawn over a picture on purpose.
  const SKIP = ".y-rows, .g-lanes, .p-came, .d-who, .a-fly, .mark, .w-name, .k-sr, .y-stop, .q-row, .n-slide, .y-peek, .r-here, .ph";
  const seen = (e) => {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    let o = 1;
    for (let x = e; x && x !== part; x = x.parentElement) o *= Number(getComputedStyle(x).opacity);
    return o >= 0.5;
  };
  const lines = [];
  const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const e = t.parentElement;
    if (!t.data.trim() || e.closest(SKIP) || !seen(e)) continue;
    const r = document.createRange();
    r.selectNodeContents(t);
    // (What's been said longest fades out at the top of its box, and is gone over it.)
    const talk = e.closest(".y-talk")?.getBoundingClientRect();
    for (const b of r.getClientRects()) if (b.width > 2 && b.height > 2 && !(talk && b.top + b.height / 2 < talk.top + talk.height * 0.12)) lines.push({ words: t.data.trim().slice(0, 34), of: e, top: b.top, bottom: b.bottom, left: b.left, right: b.right });
  }
  const wrong = new Set();
  const free = part.dataset.part === "end";
  for (const l of lines) {
    // (A line's box is taller than its letters: a third of it is room.)
    const room = (l.bottom - l.top) * 0.3;
    if (l.left < -2 || l.right > innerWidth + 2) wrong.add(`cut at the side: ${l.words}`);
    if (!free && part.id !== "hero" && l.top + room < roof) wrong.add(`behind the top: ${l.words}`);
    if (!free && l.bottom - room > bar.top && l.right > bar.left && l.left < bar.right) wrong.add(`behind the bar: ${l.words}`);
    const pin = l.of.closest(".pin");
    if (pin && l.bottom - room > pin.getBoundingClientRect().bottom) wrong.add(`cut at the foot: ${l.words}`);
  }
  lines.forEach((a, i) => lines.slice(i + 1).forEach((b) => {
    if (a.of === b.of || a.of.contains(b.of) || b.of.contains(a.of)) return;
    // (By the letters: what's over a capital and under a line in its box is a sixth of it and an eighth.)
    const [p, q] = [a, b].map((l) => ({ top: l.top + (l.bottom - l.top) * 0.17, bottom: l.bottom - (l.bottom - l.top) * 0.13 }));
    const [w, h] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top)];
    if (w > 4 && h > Math.min(p.bottom - p.top, q.bottom - q.top) * 0.16) wrong.add(`words on words: ${a.words} / ${b.words}`);
  }));

  // What's drawn at a place, front to back, whatever lets a finger through too.
  const all = document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "*{pointer-events:auto!important}" }));
  const LET = ".y-rows, .g-lanes, .worlds, .a-fly, .d-tag, .v-tag";
  /** (A letter in a drawing answers for its whole cell, which is taller than what's drawn of it: a side's letters are a tenth of their box in, top and foot.) */
  const drawn = (e, y) => {
    if (!part.contains(e) || e.closest(LET)) return false;
    if (!(e instanceof SVGElement)) return e.tagName === "IMG";
    const m = e.closest(".mark")?.getBoundingClientRect();
    return e.tagName !== "svg" && (!m || (y > m.top + m.height * 0.1 && y < m.bottom - m.height * 0.12));
  };
  const solid = (e) => { const c = getComputedStyle(e).backgroundColor.match(/[\d.]+/g) ?? []; return c.length > 2 && Number(c[3] ?? 1) > 0.8; };
  const called = (e) => e.closest(".m-half")?.dataset.team ?? e.closest(".mark")?.getAttribute("aria-label") ?? (e.textContent.trim().slice(0, 20) || e.closest("[class]")?.className?.baseVal || e.closest("[class]:not(svg *)")?.className || e.tagName);
  const inside = (x, y) => x > 1 && x < innerWidth - 1 && y > roof && y < innerHeight - 1 && !(y > bar.top && x > bar.left && x < bar.right);
  for (const l of lines)
    for (const fx of [0.08, 0.29, 0.5, 0.71, 0.92])
      for (const fy of [0.34, 0.5, 0.68]) {
        const [x, y] = [l.left + (l.right - l.left) * fx, l.top + (l.bottom - l.top) * fy];
        if (!inside(x, y)) continue;
        const at = document.elementsFromPoint(x, y);
        const me = at.findIndex((e) => e === l.of || l.of.contains(e));
        if (me < 0) continue;
        const over = at.slice(0, me).find((e) => part.contains(e) && !e.contains(l.of) && !e.closest(LET) && (drawn(e, y) || solid(e)));
        if (over) wrong.add(`covered: ${l.words}, by ${called(over)}`);
        for (const e of at.slice(me)) {
          if (drawn(e, y) && !l.of.contains(e)) {
            wrong.add(`over a picture: ${l.words}, on ${called(e)}`);
            break;
          }
          // (On a plate of its own, whatever's behind that is nothing to it.)
          if (solid(e)) break;
        }
      }
  for (const m of part.querySelectorAll(".m-half .mark, .a-sides .mark")) {
    if (!seen(m)) continue;
    const b = m.getBoundingClientRect();
    for (let i = 1; i < 24; i++)
      for (let j = 1; j < 18; j++) {
        const [x, y] = [b.left + (b.width * i) / 24, b.top + (b.height * j) / 18];
        if (!inside(x, y)) continue;
        const at = document.elementsFromPoint(x, y);
        const me = at.findIndex((e) => e !== m && m.contains(e) && drawn(e, y));
        const over = me > 0 && at.slice(0, me).find((e) => part.contains(e) && !m.contains(e) && !e.contains(m) && (solid(e) || drawn(e, y)));
        if (over) wrong.add(`${called(m)}’s letters are under ${called(over)}`);
      }
  }
  all.remove();
  // A phone's screen is the app's own, and how its words stand on each other is the app's to say (scripts/front/screens.js holds it to its photo). What's ours: nothing of the
  // page's is on something in it, and what can be seen of it is big enough to read. (A team's letters in their square are a badge, not words; and the app's own smallest labels are 11 px.)
  for (const ph of part.querySelectorAll(".ph")) {
    if (!seen(ph)) continue;
    const z = ph.getBoundingClientRect().width / ph.offsetWidth * Number(getComputedStyle(ph).getPropertyValue("--z"));
    const cuts = [];
    for (let e = ph.querySelector(".ph-glass"); e && e !== part; e = e.parentElement) if (getComputedStyle(e).overflowX !== "visible") cuts.push(e.getBoundingClientRect());
    const ground = part.querySelector(".ph-ground.up")?.getBoundingClientRect().top ?? innerHeight;
    const over = document.createTreeWalker(ph.querySelector(".ph-screen"), NodeFilter.SHOW_TEXT);
    for (let t = over.nextNode(); t; t = over.nextNode()) {
      if (!t.data.trim() || t.parentElement instanceof SVGElement || !t.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = document.createRange();
      r.selectNodeContents(t);
      const b = r.getBoundingClientRect();
      const [top, bottom, left, right] = [Math.max(b.top, ...cuts.map((c) => c.top)), Math.min(b.bottom, ground, bar.top, ...cuts.map((c) => c.bottom)), Math.max(b.left, ...cuts.map((c) => c.left)), Math.min(b.right, innerWidth, ...cuts.map((c) => c.right))];
      if (bottom - top < b.height * 0.6 || right - left < 6) continue;
      const size = parseFloat(getComputedStyle(t.parentElement).fontSize) * z;
      if (size < 9.5 && !/^[A-Z]{2,3}$/.test(t.data.trim())) wrong.add(`too small in the phone: ${t.data.trim().slice(0, 30)}, ${size.toFixed(1)} px`);
      for (const l of lines) if (Math.min(l.right, right) - Math.max(l.left, left) > 3 && Math.min(l.bottom, bottom) - Math.max(l.top, top) > 3) wrong.add(`words on a phone’s words: ${l.words} / ${t.data.trim().slice(0, 24)}`);
    }
  }
  const heads = [...part.querySelectorAll("h2, .y-last, .y-into, .g-count > .cap")].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && Number(getComputedStyle(e).opacity) > 0.9);
  if (!heads.length) wrong.add("no heading");
  return [...wrong];
};

(async () => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const { page, close, errors } = await open({ width, height, motion: has("reduce") || quick ? "reduce" : "on" });
  const wrong = [];
  const shot = (f) => page.screenshot({ path: path.join(dir, `${f}.png`) });
  try {
    await page.goto(`http://localhost:${arg("port", 3035)}${arg("at", "/yours/")}${arg("with", "") ? `?${arg("with", "")}` : ""}${has("bots") ? "#see-bots" : has("rooms") ? "#see-rooms" : ""}`);
    await page.waitForTimeout(quick ? 2200 : 3000);
    if (arg("style", "")) await page.addStyleTag({ content: arg("style", "") });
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
      await page.waitForTimeout(quick ? 480 : i < first ? 700 : has("reduce") ? 1000 : 2600);
      const s = { ...(await page.evaluate(beat)), wrong: i < first ? [] : await page.evaluate(look) };
      const told = await page.evaluate(() => window.told.splice(0));
      const at = `${s.part}${s.state == null ? "" : ` ${s.state}`}`;
      if (at === was) s.wrong.push("the same beat again");
      if (!quick && i && i >= first && told.length !== 1) s.wrong.push(`told of ${told.length} times`);
      was = at;
      if (i >= first && i <= last) await shot(`${String(i).padStart(2, "0")}-${at.replace(" ", "-")}`);
      if (s.part === "sport" && i >= first) {
        const leagues = page.locator(".m-leagues button");
        for (let k = 1; k <= (await leagues.count()); k++) {
          const which = k < (await leagues.count()) ? await leagues.nth(k).textContent() : "picked";
          await (which === "picked" ? page.locator(".m-half.a .m-mark").last() : leagues.nth(k)).click({ timeout: 4000 }).catch((e) => s.wrong.push(`${which} takes no tap: ${e.message.split("\n")[0]}`));
          await page.waitForTimeout(quick ? 700 : 900);
          s.wrong.push(...(await page.evaluate(look)).map((w) => `${which}: ${w}`));
          await shot(`${String(i).padStart(2, "0")}-sport-${k}-${which}`);
        }
      }
      if (!quick || s.wrong.length) console.log(`${String(i).padStart(2)}  ${at.padEnd(8)} ${told.at(-1) ?? ""}${s.wrong.length ? `\n      <- ${s.wrong.join("\n      <- ")}` : ""}`);
      wrong.push(...s.wrong.map((w) => `${i}, ${at}: ${w}`));
      if (s.last || i >= last) break;
    }
    // (ESPN answers the site's own address, and turns this PC's away: only on a day with a game on is it asked.)
    wrong.push(...errors.filter((e) => !/site\.api\.espn\.com/.test(e)).slice(0, 3));
    await strip(dir, Number(arg("sheet", 13)));
  } finally {
    await close();
  }
  console.log(`${name}, ${width}x${height}${has("reduce") ? ", less motion" : ""}: ${wrong.length ? `${wrong.length} wrong${quick ? "" : `\n  ${wrong.join("\n  ")}`}` : "nothing wrong"}`);
  process.exitCode = wrong.length ? 1 : 0;
})();
