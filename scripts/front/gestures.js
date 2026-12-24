/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// What somebody does to the front page besides swipe on (src/front2/yours/beats.js), with a real finger, a keyboard and a wheel. Nothing it does by itself may
// fight a hand: a finger that's still down holds it, a small nudge goes back to where it was, a swipe back goes back one, two quick swipes are two; a tap on the
// strip goes to a part's first beat; Next and Back are there for whoever tabs to them, and only then; and a wheel's one notch is never more than one beat.
// One browser at a time; the page built and served (build.js --serve=3035).
//
//   node scripts/front/gestures.js [--size=412x826] [--only=thumb,strip,keys,wheel] [--port=3035]
// Exits 1 with anything wrong.
const { finger, open } = require("../dev-test/browser");
const { beat } = require("./strip");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const [width, height] = arg("size", "412x826").split("x").map(Number);
const ONLY = arg("only", "thumb,strip,keys,wheel").split(",");
let bad = 0;
const ok = (is, what, saw) => {
  if (!is) bad++;
  console.log(`${is ? "  ok  " : "  NO  "}${what}${is || saw === undefined ? "" : `: ${JSON.stringify(saw)}`}`);
};
const at = (s) => `${s.part}${s.state == null ? "" : ` ${s.state}`}`;

async function visit(fn, size = [width, height]) {
  const { page, close, errors } = await open({ width: size[0], height: size[1] });
  try {
    await page.goto(`http://localhost:${arg("port", 3035)}/yours/`);
    await page.waitForTimeout(2600);
    await fn(page, () => page.evaluate(beat));
    ok(!errors.length, "no errors", errors.slice(0, 2));
  } finally {
    await close();
  }
}

const CHECKS = {
  thumb: () =>
    visit(async (page, where) => {
      const f = await finger(page);
      const x = width * 0.6;
      const [low, third] = [height * 0.76, Math.round(height * 0.345)];
      const swipe = (px, speed) => f.swipe([x, px > 0 ? low : height * 0.36], [x, (px > 0 ? low : height * 0.36) - px], speed);
      const y = () => page.evaluate(() => scrollY);
      const rest = (ms = 1500) => page.waitForTimeout(ms);
      // Between parts, and then inside one that's held: the same things are true of both.
      for (const [what, until] of [["between two parts", "wall"], ["inside the games", "games 1"]]) {
        for (let i = 0; i < 12 && at(await where()) !== until; i++) {
          await swipe(third, 1.1);
          await rest(1100);
        }
        ok(at(await where()) === until, `${what}: there, at ${until}`, at(await where()));
        /** Something done to it, and how many beats on that ought to be: and it's standing still, on its mark. */
        const does = async (says, by, act, ms) => {
          const was = await where();
          await act();
          await rest(ms);
          const now = await where();
          ok(now.n - was.n === by && Math.abs(now.off) < 3, `${what}: ${says}`, [at(was), at(now), now.off]);
        };
        await does("a small nudge, stopped and let go, goes back to where it was", 0, () => f.drag([x, low], [x, low - 48], { ms: 240, steps: 12, hold: 220 }));
        // (Still going as it's let go, however small, it's a push: the phone's own rule, and nothing somebody does is for nothing.)
        await does("a small push that's still going as it's let go is one on", 1, () => swipe(48, 0.2));
        await does("and the same back", -1, () => swipe(-48, 0.2));
        await does("a finger that stays down holds it, and taken back before it's let go, it's where it was", 0, async () => {
          await f.drag([x, low], [x, low - third], { ms: 500, steps: 24, keep: true });
          await rest(160);
          const a = await y();
          await rest(1300);
          const b = await y();
          ok(Math.abs(a - b) < 1.5, `${what}: (held still for a second and a bit)`, [a, b]);
          for (let i = 1; i <= 24; i++) {
            await f.move(x, low - third + (third * i) / 24);
            await rest(14);
          }
          await rest(200);
          await f.up();
        });
        await does("a slow third of a screen, held, then let go, is one on", 1, () => f.drag([x, low], [x, low - third], { ms: 600, steps: 24, hold: 700 }));
        await does("a swipe back is one back", -1, () => swipe(-third, 1.1));
        await does("two in a hurry are two", 2, async () => {
          await swipe(third, 1.6);
          await rest(170);
          await swipe(third, 1.6);
        }, 1900);
        await does("a short flick back is one back", -1, () => swipe(-70, 1.4));
        await does("a swipe two thirds of the screen long is still one", 1, () => f.swipe([x, height * 0.86], [x, height * 0.2], 1.3));
        await does("caught on its way by a finger that only rests on it, it still gets there", 1, async () => {
          await swipe(third, 1.1);
          await rest(130);
          await f.down(x, height * 0.5);
          await rest(60);
          await f.up();
        }, 1900);
      }
    }),
  strip: () =>
    visit(async (page, where) => {
      const names = await page.evaluate(() => [...document.querySelectorAll(".y-steps button")].filter((b) => !b.hidden).map((b) => b.getAttribute("aria-label")));
      const small = await page.evaluate(() => [...document.querySelectorAll(".y-steps button")].filter((b) => !b.hidden).map((b) => b.getBoundingClientRect()).filter((b) => b.height < 44).length);
      ok(!small, "every bar at the top has a finger's height to tap");
      // Not in order: near, far and back.
      const order = [3, 9, 1, 12, 6, 7, 0, 5, 2, 10, 4, 11, 8, 13].filter((i) => i < names.length);
      const wrong = [];
      for (const i of order) {
        await page.locator(`.y-steps button[aria-label="${names[i]}"]`).tap();
        await page.waitForTimeout(1300);
        const s = await where();
        const now = await page.evaluate(() => document.querySelector(".y-steps [aria-current]")?.getAttribute("aria-label"));
        if (now !== names[i] || (s.state ?? 0) !== 0 || (!s.last && Math.abs(s.off) > 2)) wrong.push([names[i], now, at(s), s.off]);
      }
      ok(!wrong.length, `a tap on each of the ${names.length} is that part's first beat, standing still`, wrong);
      // The party has its own yellow button, so the bar's steps back for it, and only for it: in from above and out below, and the same going back up.
      const yellow = () => page.evaluate(() => {
        const seen = [...document.querySelectorAll(".k-go")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.top < innerHeight - 4 && b.bottom > 60 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.closest(".pin, .y-bar") && getComputedStyle(e).backgroundColor === "rgb(255, 197, 49)"; });
        return [seen.length, document.querySelector(".y-bar .k-go") === seen[0]];
      });
      await page.locator(`.y-steps button[aria-label="Works for sports, too"]`).tap();
      const saw = [];
      for (const key of ["", ...Array(5).fill("ArrowDown"), ...Array(5).fill("ArrowUp")]) {
        if (key) await page.keyboard.press(key);
        await page.waitForTimeout(1500);
        const s = await where();
        const [n, bar] = await yellow();
        if (n !== 1 || bar === (s.part === "party")) saw.push([at(s), n, bar]);
      }
      ok(!saw.length, "one yellow button a screen: the bar's steps back for the party's, and is back the moment it's over, both ways", saw);
    }),
  keys: () =>
    visit(async (page, where) => {
      await page.keyboard.press("Tab");
      const next = page.locator(".y-ways [data-go='1']");
      const box = async () => next.evaluate((b) => { const r = b.getBoundingClientRect(); return { on: b === document.activeElement, w: r.width, h: r.height }; });
      let b = await box();
      ok(b.on && b.w >= 44 && b.h >= 44, "the first Tab is on Next, and it's seen", b);
      const heard = () => page.evaluate(() => document.querySelector(".y-aloud").textContent);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1900);
      ok(at(await where()) === "wall" && /^Literally any show\. /.test(await heard()), "Next goes on one, and says it", [at(await where()), await heard()]);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1500);
      ok(at(await where()) === "hero", "Back goes back one", at(await where()));
      await page.evaluate(() => document.activeElement.blur());
      b = await box();
      ok(!b.on && b.w <= 1, "left, they aren't there to be seen", b);
      for (const [key, by] of [["ArrowDown", 1], ["PageDown", 1], ["Space", 1], ["ArrowUp", -1], ["PageUp", -1], ["Shift+Space", -1]]) {
        const was = await where();
        await page.keyboard.press(key);
        await page.waitForTimeout(1300);
        const now = await where();
        ok(now.n - was.n === by, `${key} is one ${by > 0 ? "on" : "back"}`, [at(was), at(now)]);
      }
      // Three in a hurry are three.
      const was = await where();
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(90);
      }
      await page.waitForTimeout(1900);
      ok((await where()).n - was.n === 3, "three presses in a hurry are three on", at(await where()));
      await page.keyboard.press("End");
      await page.waitForTimeout(1300);
      ok((await where()).last, "End is the end", at(await where()));
      await page.keyboard.press("Home");
      await page.waitForTimeout(1300);
      ok((await where()).n === 0, "Home is the top", at(await where()));
    }),
  wheel: () =>
    visit(async (page, where) => {
      await page.mouse.move(640, 420);
      const steps = [];
      let was = await where();
      let n = 0;
      for (; n < 160 && !was.last; n++) {
        await page.mouse.wheel(0, 120);
        await page.waitForTimeout(430);
        const now = await where();
        if (now.n - was.n > 1 || now.n < was.n) steps.push(`${at(was)} to ${at(now)}`);
        was = now;
      }
      ok(!steps.length && was.last, `a computer's wheel, a notch at a time: never more than one beat a notch, and to the end in ${n}`, steps.slice(0, 5));
      // The scrollbar, dragged to anywhere, is left where it's put.
      const off = await page.evaluate(async () => {
        const long = document.documentElement.scrollHeight - innerHeight;
        const l = [];
        for (const k of [0.13, 0.29, 0.44, 0.58, 0.71, 0.86]) {
          scrollTo(0, long * k);
          await new Promise((r) => setTimeout(r, 900));
          if (Math.abs(scrollY - long * k) > 1.5) l.push([k, Math.round(scrollY - long * k)]);
        }
        return l;
      });
      ok(!off.length, "dragged somewhere by its scrollbar, it stays there", off);
    }, [1280, 800]),
};

(async () => {
  for (const k of ONLY) {
    console.log(k);
    await CHECKS[k]().catch((e) => ok(false, `${k} ran to its end`, e.message.split("\n")[0]));
  }
  console.log(bad ? `${bad} wrong` : "all as it should be");
  process.exit(bad ? 1 : 0);
})();
