/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: how close a finger gets with the slider (src/new/ui/slider.tsx) in the watch along's sheet, and how many taps of −10 and +10 sec finish it (docs/design-round/watch-along-one-spec.md, "The slider").
// Real touches, in the browser, from "You were last here at 24:10": to `--times` random times on a 66-minute episode and on a 90-minute one, at each width. Two fingers: a perfect one, that stops on the very pixel and lifts
// straight up; and a real one, that settles within 2 px of it, trembles, and slips 2 to 5 px as it lifts. `as it lifted`: what it would have been with that slip counted.
//   node scripts/dev-test/watch-lab-slide.js [--times=20] [--widths=360,412] [--keep]
const { open } = require("./browser");
const { lab } = require("./watch-lab-shots");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
let seed = 7;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const between = (a, b) => a + rnd() * (b - a);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
(async () => {
  if (!process.argv.includes("--keep")) await lab.build();
  const s = await lab.serve();
  let wrong = 0;
  const far = [];
  for (const width of arg("widths", "360,412").split(",").map(Number)) {
    const b = await open({ width, height: 760 });
    const p = b.page, cdp = await p.context().newCDPSession(p);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, radiusX: 8, radiusY: 8, force: 0.5 }] });
    for (const mins of [66, 90]) {
      await p.goto(`${s.url}?at=asleep`, { waitUntil: "load" });
      // (Where it was as the finger left, before the slider's had its say: looked at from in the page, since asking takes longer than a slip does.)
      await p.evaluate(() => {
        window.__went = [];
        addEventListener("pointermove", (e) => window.__went.push([e.timeStamp, e.clientX]), true);
        addEventListener("pointerup", (e) => { window.__lifted = Number(document.querySelector("[data-slider] input")?.value); window.__last = window.__went.slice(-8).map(([t, x]) => `${Math.round(t - e.timeStamp)} ms ${(x - e.clientX).toFixed(1)} px`).join(", "); }, true);
      });
      await p.locator("[data-other-time]").click();
      await wait(500);
      if (mins === 90) await p.locator("[role=dialog] [data-copy=rec]").click();
      await wait(300);
      const at = () => p.locator("[data-slider] input").inputValue().then(Number);
      const end = mins * 60, times = Array.from({ length: Number(arg("times", "20")) }, () => Math.round(between(60, end - 60)));
      for (const real of [false, true]) {
        const off = [], slipped = [];
        for (const to of times) {
          const bar = await p.locator("[data-slider-bar] > span").first().boundingBox(), thumb = await p.locator("[data-slider-thumb]").boundingBox();
          const y = bar.y + bar.height / 2, from = thumb.x + thumb.width / 2, now = await at();
          // (Where the thumb's under the finger: the finger goes as far as the thumb has to.)
          const grab = real ? between(-9, 9) : 0, x0 = from + grab;
          const over = now !== 1450 && Math.abs(now - to) > Math.abs(1450 - to) && Math.sign(now - 1450) !== Math.sign(to - 1450);
          // It holds at the mark for 10 px: a finger that's watching the number goes that much further, whichever side it's come from.
          const need = ((to - now) / end) * bar.width, hold = now === 1450 || over ? Math.sign(need) * 10 : 0;
          let x = x0;
          await touch("touchStart", x, y);
          const aim = x0 + need + hold, steps = 14;
          for (let i = 1; i <= steps; i++) { x = x0 + (aim - x0) * (1 - (1 - i / steps) ** 2); await touch("touchMove", x, y + (real ? between(-4, 4) : 0)); await wait(12); }
          // It looks at the number, and goes the rest of the way: a person does, for a second or so.
          for (let i = 0; i < 4; i++) { const more = ((to - (await at())) / end) * bar.width; if (Math.abs(more) < (real ? 2 : 0.4)) break; x += real ? more + between(-1.5, 1.5) : more; await touch("touchMove", x, y); await wait(40); }
          if (real) { for (let i = 0; i < 6; i++) { await touch("touchMove", x + between(-0.6, 0.6), y); await wait(22); } } else await wait(120);
          const rested = await at();
          if (real) { const slip = between(2, 5) * (rnd() < 0.5 ? -1 : 1); for (let i = 1; i <= 3; i++) { await touch("touchMove", x + (slip * i) / 3, y + i); await wait(10); } }
          await touch("touchEnd");
          await wait(260);
          slipped.push(Math.abs((await p.evaluate(() => window.__lifted)) - to));
          const got = await at();
          // (It's the middle of where it trembled: a pixel and a half at the most from where it was last.)
          if (real && Math.abs(got - rested) > 10 + (1.5 * end) / bar.width) wrong++;
          if (Math.round(Math.abs(got - to) / 10) > 3) far.push(`${to}: ${got}, resting at ${rested}${Math.abs(got - rested) > 20 ? ` (its last moves, before it lifted: ${await p.evaluate(() => window.__last)})` : ""}`);
          off.push(Math.abs(got - to));
        }
        const sorted = [...off].sort((a, z) => a - z), taps = off.map((x) => Math.round(x / 10)), sum = (v) => v.reduce((a, z) => a + z, 0);
        const bar = await p.locator("[data-slider-bar] > span").first().boundingBox();
        console.log(`${width} wide, ${mins} min (${(end / bar.width).toFixed(1)} sec a pixel), ${real ? "a real finger  " : "a perfect one  "}: ${sorted[off.length / 2]} sec off, half the time; ${sorted.at(-1)} at the most; taps to finish: ${(sum(taps) / taps.length).toFixed(1)} on average, ${Math.max(...taps)} at the most, over three ${taps.filter((x) => x > 3).length} of ${taps.length}${real ? `   (as it lifted: ${[...slipped].sort((a, z) => a - z)[off.length / 2]} sec, ${Math.max(...slipped)} at the most, over three taps ${slipped.filter((x) => Math.round(x / 10) > 3).length})` : ""}`);
      }
    }
    await b.close();
  }
  await s.close();
  console.log(wrong ? `${wrong} times it moved as the finger lifted` : "it never moved as a finger lifted");
  console.log(`over three taps (the mark's at 1450):\n  ${far.join("\n  ") || "none"}`);
  process.exit(0);
})();
