/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: Who's won (docs/design-round/whos-won.md; src/new/won/) on made-up couches, from the still page (src/new/dev/whos-won/, lab-static.js: no server,
// no database, nobody signed in): the page itself, its own parts and addresses. The couches are made up; the shows' pictures are local ones, so the frames
// stay in .ui-atlas/whos-won and are never committed.
//   node scripts/dev-test/whos-won-looks.js [stills] [--only=five,five-you] [--width=390] [--height=844] [--art=<folder of show pictures>] [--build] [--out=<folder>]
//       each frame's first view (<name>.png) and, where it scrolls, the whole of it (<name>-whole.png). Says words over words, what's cut or too wide,
//       what's under 40 px to tap, pictures that didn't come, and the page's errors. --build bundles the lab first.
//   node scripts/dev-test/whos-won-looks.js taps [--width=390]
//       on every couch: what's lit under each face is the number under it, and everybody's come to the games it says there were; a row is read as a
//       sentence; somebody, you and a season open over it and Back takes one off, or goes to where you came from; the head holds as it scrolls and
//       slides; a season you're behind on says how it stood and nothing of how it ended.
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { overlapsIn } = require("./overlaps");
const lab = require("./lab-static")("whos-won");

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith("--") ? argv.shift() : "stills";
const arg = (k, d) => (argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const H = Number(arg("height", W === 412 ? "760" : "844"));
const OUT = path.resolve(arg("out", path.join(lab.base, `looks-${W}`)));
const only = arg("only", "").split(",").filter(Boolean);

const CASES = ["five", "two", "three", "six", "eight", "none", "sports", "weeks", "tie", "level", "left", "guest", "bots", "behind", "team", "one", "all", "long", "empty"];
/** name: the lab's address; or [address, a scroll down, a slide across the table]. */
const FRAMES = {
  ...Object.fromEntries(CASES.map((c) => [c, `case=${c}&page=won`])),
  "eight-down": ["case=eight&page=won", 420, 132],
  "five-riley": "case=five&page=won&won=riley",
  "sports-riley": "case=sports&page=won&won=riley",
  "weeks-riley": "case=weeks&page=won&won=riley",
  "tie-riley": "case=tie&page=won&won=riley",
  "five-you": "case=five&on=you&page=record",
  "three-you": "case=three&on=you&page=record",
  "sports-you": "case=sports&on=you&page=record",
  "none-you": "case=none&on=you&page=record",
  "team-you": "case=team&on=you&page=record",
  "five-season": "case=five&on=show&season=s51&page=archive",
  "two-season": "case=two&on=show&season=s51&page=archive",
  "tie-season": "case=tie&on=show&season=s51&page=archive",
  "team-season": "case=team&on=show&season=s50&page=archive",
  "sports-season": "case=sports&on=show&season=nfl&page=archive",
  "solo-season": "case=five&on=show&season=s51&page=archive&couch=no",
  "long-max": "case=long&page=won&won=max",
  "long-you": "case=long&on=you&page=record",
  "long-season": "case=long&on=show&season=s51&page=archive",
  doors: "case=five&doors",
};

const TOP = ({ screen = false } = {}) => {
  const open = [...document.querySelectorAll('[role="dialog"]')].filter((d) => d.getAttribute("aria-hidden") === "false").pop();
  return screen ? !!open : (open ?? document.scrollingElement);
};

async function visit(page, base, q) {
  await page.goto(`${base}?${q}`, { waitUntil: "load", timeout: 120000 });
  await page.locator("[data-lab]").first().waitFor({ timeout: 20000, state: "attached" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle", { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(700);
}

async function look(page, name, tall) {
  const got = await page.evaluate(`(() => {
    const top = (${TOP.toString()})();
    const all = [...top.querySelectorAll("*")];
    const edge = top === document.scrollingElement ? innerWidth : top.getBoundingClientRect().right;
    return {
      wide: top.scrollWidth > top.clientWidth + 1,
      cut: all.filter((e) => e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").map((e) => e.textContent.trim().slice(0, 40)),
      off: all.filter((e) => e.matches("button, a, b, small, p, h1, h2")).filter((e) => {
        const r = e.getBoundingClientRect();
        if (e.closest("[data-slides]")) return false; // a table that slides is meant to
        for (let p = e.parentElement; r.width && p && p !== top; p = p.parentElement) if (getComputedStyle(p).overflowX === "hidden" && r.right > p.getBoundingClientRect().right + 1) return true;
        return r.width > 0 && r.right > edge + 1;
      }).map((e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 30)),
      broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src.slice(-50)),
      small: all.filter((e) => e.matches("button, a")).map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 40 || r.width < 40)).map(([e, r]) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 22) + " " + Math.round(r.width) + "x" + Math.round(r.height)),
    };
  })()`);
  const over = await overlapsIn(page, tall);
  const say = [
    got.wide && "TOO WIDE",
    got.cut.length && `cut: ${[...new Set(got.cut)].join(" | ")}`,
    got.off.length && `OFF THE EDGE: ${[...new Set(got.off)].join(" | ")}`,
    got.broken.length && `BROKEN ${got.broken.join(" ")}`,
    got.small.length && `small: ${[...new Set(got.small)].slice(0, 6).join(" | ")}`,
    over.length && `OVERLAP ${over.map((o) => o.join(" / ")).join("; ")}`,
  ].filter(Boolean);
  console.log(`${name}: ${tall}px${say.length ? `  ${say.join("  ")}` : ""}`);
  return say.length;
}

async function stills(b, base) {
  let found = 0;
  for (const [name, frame] of Object.entries(FRAMES)) {
    if (only.length && !only.some((o) => name === o || name.startsWith(`${o}-`))) continue;
    const [q, down, across] = [frame].flat();
    await b.page.setViewportSize({ width: W, height: H });
    await visit(b.page, base, q);
    if (down || across) {
      await b.page.evaluate(`((${TOP.toString()})()).scrollTo(0, ${down}); document.querySelector("[data-slide]")?.scrollTo(${across}, 0)`);
      await b.page.waitForTimeout(400);
      await b.page.screenshot({ path: path.join(OUT, `${name}.png`) });
      console.log(`${name}: ${down} down, ${across} across`);
      continue;
    }
    // (A page that's got shorter leaves no picture of the longer one behind.)
    fs.rmSync(path.join(OUT, `${name}-whole.png`), { force: true });
    await b.page.screenshot({ path: path.join(OUT, `${name}.png`) });
    // The page scrolls inside itself: the whole of it is a screen as tall as it is.
    const h = Math.min(6000, await b.page.evaluate(`((${TOP.toString()})()).scrollHeight`));
    if (h > H + 20) {
      await b.page.setViewportSize({ width: W, height: h });
      await b.page.waitForTimeout(400);
      await b.page.screenshot({ path: path.join(OUT, `${name}-whole.png`) });
    }
    found += await look(b.page, name, Math.max(H, h));
  }
  console.log(found ? `${found} things to look at` : "nothing to say of any of them");
}

async function taps(b, base) {
  const { page } = b;
  const say = (ok, what, detail = "") => {
    console.log(`${ok ? "PASS" : "FAIL"} ${what}${!ok && detail ? ` (${String(detail).replace(/\s+/g, " ").slice(0, 300)})` : ""}`);
    if (!ok) process.exitCode = 1;
  };
  const page0 = () => page.locator('[role="dialog"][aria-hidden="false"]').last();
  const words = () => page0().innerText();
  const settle = () => page.waitForTimeout(600);
  const back = async () => (await page0().locator("button").first().click(), settle());
  const title = () => page0().locator("h3").first().innerText();

  // The rule, seen: what's lit under a face is the number under it, and they come to the games there were.
  for (const c of CASES.filter((x) => !["empty", "none", "weeks"].includes(x))) {
    await visit(page, base, `case=${c}&page=won`);
    if (await page.locator("[data-older]").count()) await page.locator("[data-older]").click();
    const got = await page.evaluate(() => {
      const heads = [...document.querySelectorAll("[data-across]")];
      const cells = [...document.querySelectorAll("[data-place]")];
      const mid = (e) => (e.getBoundingClientRect().left + e.getBoundingClientRect().right) / 2;
      const rows = [...document.querySelectorAll("[data-game-row]")];
      return {
        off: heads.filter((h) => cells.filter((x) => x.dataset.won && Math.abs(mid(x) - mid(h)) < 3).length !== Number(h.querySelector("[data-across-n]").textContent)).map((h) => h.dataset.across),
        rows: rows.length,
        // A row nobody's square is lit in says why: under its name, or the last one's in its own line under it.
        said: rows.filter((r) => !r.querySelector("[data-won]")).map((r) => `${r.innerText} ${r === rows[0] ? (document.querySelector("[data-last]")?.innerText ?? "") : ""}`.replace(/\s+/g, " ")),
        first: rows[0]?.getAttribute("aria-label"),
      };
    });
    say(!got.off.length, `${c}: what's lit under each face is the number under it`, got.off.join(", "));
    say(got.said.every((x) => /won|Nobody scored|Together/i.test(x)), `${c}: a game nobody here won says so`, got.said.join(" | "));
    const total = /of (\d+)(?: games)?|all (\d+) games|only one/i.exec(await words());
    say(!!total && Number(total[1] ?? total[2] ?? 1) === got.rows, `${c}: ${got.rows} rows, and the sentence says as many`, (await words()).slice(0, 160));
  }

  await visit(page, base, "case=five&page=won");
  say((await page.locator("[data-game-row]").first().getAttribute("aria-label")) === "Couch Cup, Survivor 51: Riley 1st, Sam 2nd, you 3rd, Casey 4th, Jordan 5th", "a row is read as a sentence", await page.locator("[data-game-row]").first().getAttribute("aria-label"));
  await page.locator("[data-across=Riley]").click();
  await settle();
  const beat = async (who) => page0().locator(`[data-beat=${who}]`).count();
  say(/^You and Riley$/i.test(await title()) && /Riley’s beaten you 4 times/i.test(await words()), "a tap on Riley's face is you and Riley", await words());
  say((await beat("you")) === 3 && (await beat("them")) === 4, "the rows lit from each side come to the score over them");
  say(/Who’s won/.test(await page0().locator("button").first().innerText()), "Back says where it goes");
  await back();
  say(/^Who’s won$/i.test(await title()), "and takes that one off");
  await page.locator("[data-across=Alex]").click();
  await settle();
  say(/You’ve won 2 of 7/i.test(await words()) && !(await page0().locator("[data-row=everybody]").count()), "a tap on you is your record, with no row for the page under it", await words());
  await page0().locator("[data-against=Riley]").click();
  await settle();
  say(/^You and Riley$/i.test(await title()), "and somebody on it, the two of you, over that");
  await page.goBack();
  await settle();
  say(/^Your record$/i.test(await title()), "the phone's own back takes one off too");

  // As its door opens it: your page, then the record over it.
  await visit(page, base, "case=five&on=you");
  await page.evaluate(() => history.pushState(null, "", `${location.search}&page=record`));
  await settle();
  say(/^You$/.test((await page0().locator("button").first().innerText()).trim()), "from your own page, Back is You", await page0().locator("button").first().innerText());
  await page0().locator("[data-row=everybody]").click();
  await settle();
  say(/^Who’s won$/i.test(await title()) && /Your record/.test(await page0().locator("button").first().innerText()), "Everybody's wins opens the page over your record");
  await back();
  say(/^Your record$/i.test(await title()), "and Back is your record again");

  await visit(page, base, "case=five&on=show&season=s51&page=archive");
  say((await page0().locator("[data-result]").count()) === 2 && /Survivor 51/i.test(await words()) && /Riley and Jordan won one each/i.test(await words()), "a season's own page: its two games, who won each", await words());
  await page0().locator("[data-row=everybody]").click();
  await settle();
  say(/^Who’s won$/i.test(await title()), "and everybody's from there");

  await visit(page, base, "case=sports&page=won");
  await page.locator("[data-run-row]").click();
  await settle();
  say(/won the most/i.test(await words()) && (await page0().locator("[data-run-game]").count()) === 6, "a season's weeks open as a page: whose the most were, and each week", await words());
  await page0().locator("[data-run-all]").click();
  say((await page0().locator("[data-run-game]").count()) === 17, "all seventeen of them");

  await visit(page, base, "case=three&page=won");
  say((await page.locator("[data-still-on]").getAttribute("data-still-on")) === "2" && !(await page.locator("[data-on]").count()), "two seasons still on are one row, with how many");
  await page.locator("[data-still-on] button").click();
  say(/After Episode 4, you’re ahead in 2 of 3 games/.test(await words()), "opened, each says who's ahead", await words());

  for (const c of ["eight", "six"]) {
    await visit(page, base, `case=${c}&page=won`);
    if (!(await page.locator("[data-slide]").count())) continue;
    await page.evaluate(`((${TOP.toString()})()).scrollTo(0, 500); document.querySelector("[data-slide]").scrollTo(90, 0)`);
    await page.waitForTimeout(400);
    // (A short page ends before the faces reach the top.)
    const ends = await page.evaluate(`(() => { const t = (${TOP.toString()})(); return t.scrollTop + t.clientHeight >= t.scrollHeight - 2; })()`);
    const held = await page.evaluate(() => {
      const at = (n) => document.querySelector(`[data-across=${n}]`).getBoundingClientRect();
      const mid = (r) => (r.left + r.right) / 2;
      const cell = (n) => [...document.querySelectorAll("[data-place]")].some((x) => Math.abs(mid(x.getBoundingClientRect()) - mid(at(n))) < 3);
      const box = document.querySelector("[data-board]").getBoundingClientRect();
      return { you: at("Alex").left - box.left > 80 && at("Alex").left - box.left < 190, top: Math.round(at("Alex").top), under: ["Alex", "Riley"].every(cell), snapped: document.querySelector("[data-slide]").scrollLeft % 44 };
    });
    say(held.you && (held.top < 80 || ends) && held.under, `${c}: scrolled down and slid across, you're still in sight and every face is over its own column`, JSON.stringify(held));
    // By keyboard: to the first face, then the last, and each has its column under it.
    for (const which of ["first", "last"]) {
      await page.locator("[data-across]:not([aria-label*='Your record'])")[which]().focus();
      await page.waitForTimeout(500);
      const lined = await page.evaluate(() => {
        const mid = (e) => ((r) => (r.left + r.right) / 2)(e.getBoundingClientRect());
        const box = document.querySelector("[data-board]").getBoundingClientRect();
        const cells = [...document.querySelectorAll("[data-place]")].map(mid);
        const el = document.activeElement;
        return { who: el.dataset.across, seen: mid(el) < box.right && mid(el) > box.left, off: [...document.querySelectorAll("[data-across]")].filter((h) => !cells.some((x) => Math.abs(x - mid(h)) < 3)).map((h) => h.dataset.across) };
      });
      say(lined.seen && !lined.off.length, `${c}: the ${which} face by keyboard is in sight, every face over its own column`, JSON.stringify(lined));
    }
  }

  await visit(page, base, "case=behind&page=won");
  const text = await words();
  say(/After Episode 9, Riley’s ahead in Couch Cup and Alex in Outlast/.test(text) && !/Jordan won|by 4 points|1 life left/i.test(text) && !/haven’t|spoil|catch up|hidden|as far as/i.test(text), "behind: Survivor 51 says how it stood where you are, and nothing of how it ended or that anything's kept back", text);
  say((await page.locator("[data-on]").getAttribute("href")) === "/show/s51/games", "and opens that season's games");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  if (argv.includes("--build")) await lab.build({ art: arg("art") });
  const still = await lab.serve();
  const b = await open({ width: W, height: H });
  try {
    await { stills, taps }[cmd](b, still.url);
    if (b.errors.length) {
      console.log("page errors:", [...new Set(b.errors)].slice(0, 6));
      process.exitCode = 1;
    }
  } catch (e) {
    // What the page itself said, where it never came up.
    console.log("page errors:", [...new Set(b.errors)].slice(0, 6));
    throw e;
  } finally {
    await b.close();
    await still.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
