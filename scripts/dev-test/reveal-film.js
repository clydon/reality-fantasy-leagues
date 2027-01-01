/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the reveal and the betting sheet filmed (docs/design-round/reveal-and-bets-spec.md; src/new/dev/reveal-lab/): a row opening into its card, the next
// ones coming in, Back putting one away, the end; and chips going on, coming off, all of it on one, and Done. From the still page: no server, no database.
//   node scripts/dev-test/reveal-film.js [--only=reveal,bets] [--out=<folder, outside the repo>] [--keep] [--still]     --still: for a phone set to less motion
// Writes <name>.webm, and <name>/0001.jpg... with <name>/times.json (ms), for a GIF (the story's are made with Pillow, which this repo has no need of).
const fs = require("fs");
const path = require("path");
const { open } = require("./browser");
const { thumb, film } = require("./film");
const lab = require("./lab-static")("reveal-lab");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const only = arg("only", "reveal,bets").split(",");
const OUT = path.resolve(arg("out", path.join(lab.base, "film")));
const FILMS = {
  reveal: ["at=play", async (p, t) => {
    await p.waitForTimeout(900);
    await t.tap('[data-row-of="bank"]');
    await p.waitForTimeout(1900);
    await t.tap("[data-next]");
    await p.waitForTimeout(1900);
    await t.tap("[data-next]");
    await p.waitForTimeout(1700);
    t.lift();
    await p.waitForTimeout(250);
    await p.goBack(); // the phone's own
    await p.waitForTimeout(1200);
    await t.tap('[data-row-of="guesses"]');
    await p.waitForTimeout(1500);
    t.lift();
    await p.waitForTimeout(500);
  }],
  bets: ["at=bets", async (p, t) => {
    await p.waitForTimeout(700);
    await t.tap('[data-answer="mike-pinsky"] button');
    await p.waitForTimeout(650);
    await t.tap('[data-chip-home="20"]');
    await p.waitForTimeout(550);
    await t.tap('[data-chip-home="20"]');
    await p.waitForTimeout(900);
    await t.tap('[data-answer="jelly-loblack"] button');
    await p.waitForTimeout(500);
    await t.tap('[data-chip-home="50"]');
    await p.waitForTimeout(900);
    await t.tap('[data-answer="jelly-loblack"] [data-pile]');
    await p.waitForTimeout(900);
    await t.tap('[data-answer="mike-pinsky"] button');
    await p.waitForTimeout(400);
    await t.tap("[data-all-in]");
    await p.waitForTimeout(1300);
    await t.tap("[data-bets-next]"); // (nothing left: it says Done, and closes)
    await p.waitForTimeout(700);
    t.lift();
    await p.waitForTimeout(700);
  }],
};
(async () => {
  if (!process.argv.includes("--keep")) await lab.build();
  const s = await lab.serve();
  for (const name of only) {
    const [q, play] = FILMS[name];
    const b = await open({ width: 390, height: 844 }); // (a page of its own: filming sets its size, and a second one would start at twice that)
    if (process.argv.includes("--still")) await b.page.emulateMedia({ reducedMotion: "reduce" });
    await b.page.goto(`${s.url}?${q}`, { waitUntil: "load" });
    await b.page.evaluate(() => document.fonts.ready);
    await b.page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
    const t = await thumb(b.page);
    const f = await film(b.page);
    await play(b.page, t);
    const r = await f.cut(path.join(OUT, `${name}.webm`));
    const dir = path.join(OUT, name);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const frames = f.frames.slice(1).filter((x) => x.at >= 60); // (the first one, and now and then a second, is taken before the page has its size)
    frames.forEach((x, i) => fs.writeFileSync(path.join(dir, `${String(i + 1).padStart(4, "0")}.jpg`), x.jpg));
    fs.writeFileSync(path.join(dir, "times.json"), JSON.stringify(frames.map((x) => Math.round(x.at))));
    console.log(`${name}: ${(r.ms / 1000).toFixed(1)} s, ${r.frames} frames`);
    await b.close();
  }
  await s.close();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
