// Dev-only: the football field over a whole recorded game, as gameyourshow.com/play draws it (node scripts/play/build.js first): every play painted, the line over the field, and the down by the clock, on a phone whose
// clock and ESPN are ours (play-stage.js). To look at, and it checks as it goes. No database, no server of the app's. A light job.
//
//   node scripts/dev-test/field-look.js [plays | film | stills] [--game=401872958] [--dir=.play] [--out=.ui-atlas/field-look] [--h=760]
//
//   plays    the game played through at 390. At every play, at 412, 390 and 360: the down stands in one place, as wide as ever and whole (and it would be at its longest); the clock, and Live or what's in its place, whole
//            and on the screen, clear of the score; nothing under them has moved; a word's on the grass and inside it, with the yards clear of it; nobody's words are cut. Leaves sheet-<n>.jpg: each play as it goes and as it ends, six to a sheet
//            --from=0 --to=200: only these get looked at    --sheets=no: the checks alone    --mid=900: how far into a play its first picture is
//   film     one stretch of it as it happens: --from=5 --to=15, by the plays reached; film-<w>.webm, its first frame, and sheets of it, a picture every 600 ms, left to right [--w=412]
//   stills   --at=12,40: those plays, as they end, at 412, 390 and 360
// Recordings: play-stage.js. Prints what was wrong, and fails with it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { stage, recorded } = require("./play-stage");
const { encode } = require("./film");

const ROOT = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const PART = args.find((a) => !a.startsWith("--")) ?? "plays";
const GAME = arg("game", "401872958"), DIR = path.resolve(arg("dir", path.join(ROOT, ".play"))), OUT = path.resolve(arg("out", path.join(ROOT, ".ui-atlas/field-look"))), H = Number(arg("h", "760"));
const [FROM, TO] = [Number(arg("from", "0")), Number(arg("to", "999"))];
const WIDTHS = [412, 390, 360];
/** The longest the down ever is, and the clock with what's beside it. */
const LONGEST = ["4th & Goal", "2nd & Goal", "3rd & 24", "4th & 20", "Kickoff"];
fs.mkdirSync(OUT, { recursive: true });
let [passed, failed] = [0, 0];
const wrong = new Map();
const ok = (cond, what, more) => {
  cond ? passed++ : failed++;
  if (!cond) wrong.set(what, [...(wrong.get(what) ?? []), more]);
};

/** The recording, its teams in their colors: the repo's were kept without them, and the league's own list (nfl-teams.json) has them. */
function game() {
  const g = recorded(GAME), list = fs.readFileSync(path.join(ROOT, "tests/fixtures/espn/nfl-teams.json"), "utf8");
  const colors = Object.fromEntries([...list.matchAll(/"team":\{"id":"(\d+)".*?"color":"([0-9a-f]{6})"/g)].map((m) => [m[1], m[2]]));
  for (const c of g.summary.header.competitions[0].competitors) c.team.color ??= colors[c.team.id];
  return g;
}
const open = [];
async function into(width) {
  const s = await stage({ games: [game()], now: Date.parse("2026-12-22T20:00:00Z"), width, height: H, dir: DIR });
  open.push(s);
  await s.run(1500);
  const lead = s.page.locator(`[data-lead="${GAME}"]`);
  await ((await lead.count()) ? s.page.locator('[data-bar="play"]') : s.page.locator(`[data-game="${GAME}"]`)).first().evaluate((e) => e.click());
  await s.run(1500);
  return s;
}
/** The play's been drawn to its end. */
const settled = (p) => p.evaluate(() => document.querySelector("[data-fp-replay]")?.style.opacity === "1");
const reached = (p) => p.evaluate(() => Number(document.querySelector("[data-reached]")?.dataset.reached ?? -1));
/** Where everything up there is. (Run in the page.) */
const places = (longest) => {
  const box = (e) => e && (({ left, right, top, bottom, width }) => ({ left, right, top, bottom, width }))(e.getBoundingClientRect());
  const q = (x) => document.querySelector(x);
  const text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; };
  const down = q("[data-sport-down]"), line = q("[data-fp-line]"), score = q("[data-score]");
  let fits = [];
  if (down) { const was = down.textContent; fits = longest.map((w) => ((down.textContent = w), [w, text(down), down.clientWidth])); down.textContent = was; }
  return {
    down: down && { says: down.textContent, ...box(down), text: text(down), color: getComputedStyle(down).backgroundColor }, fits, clock: box(q("[data-sport-where]")), clockSays: q("[data-sport-where]")?.textContent ?? null, state: { says: q("[data-signal]")?.textContent, ...box(q("[data-signal]")) },
    score: box(score), header: box(q("header")), field: box(q("[data-fp-field]")), line: line && { says: line.textContent, off: line.classList.contains("off"), cut: line.scrollWidth > line.clientWidth + 1 },
    words: [...document.querySelectorAll("[data-fp-word]")].map((e) => ({ says: e.dataset.fpWord, tier: e.dataset.tier, ...box(e) })), yards: [...document.querySelectorAll(".fp-yds")].map(box)[0] ?? null, poss: q("[data-has]") ? true : false, wide: document.documentElement.scrollWidth, screen: innerWidth,
  };
};
async function check(p, n, first) {
  for (const w of WIDTHS) {
    await p.setViewportSize({ width: w, height: H });
    await p.evaluate(() => new Promise((r) => { const o = new ResizeObserver(() => (o.disconnect(), r())); o.observe(document.querySelector("[data-fp-field]")); }));
    const x = await p.evaluate(places, LONGEST), at = `play ${n} at ${w}`;
    const f = (first[w] ??= { down: null, header: x.header, field: x.field });
    if (x.down) {
      f.down ??= x.down;
      ok(["left", "right", "top", "bottom"].every((k) => Math.abs(x.down[k] - f.down[k]) < 0.6), "the down never moves", `${at}: ${JSON.stringify(x.down)}`);
      for (const [words, text, room] of [...x.fits, [x.down.says, x.down.text, x.down.width]]) ok(text <= room - 4, `"${words}" fits in its place at ${w}`, `${text.toFixed(1)} of ${room}`);
    }
    for (const k of ["clock", "state"]) ok(x[k].right <= w - 15 && x[k].left >= x.score.right + 2, `the ${k}'s whole, and clear of the score, at ${w}`, `${at}: ${x[k].left.toFixed(1)} to ${x[k].right.toFixed(1)}, the score to ${x.score.right.toFixed(1)}: ${x.clockSays} ${x.state.says}`);
    ok(x.header.bottom === f.header.bottom && x.field.top === f.field.top, "nothing under it moves", `${at}: ${x.header.bottom} ${x.field.top}`);
    ok(x.wide <= x.screen, "the page is no wider than the phone", at);
    ok(!x.line?.cut, "the line over the field is whole", `${at}: ${x.line?.says}`);
    ok(x.words.length === 1 && x.words.every((m) => m.left >= x.field.left && m.right <= x.field.right && m.top >= x.field.top && m.bottom <= x.field.bottom), "one word on the grass, inside it", `${at}: ${JSON.stringify(x.words)}`);
    const word = x.words[0];
    if (x.yards && word?.tier === "play") ok(x.yards.right <= word.left + 2 || x.yards.left >= word.right - 2, "the yards aren't on top of the play's word", `${at}: ${word.says} ${word.left.toFixed(0)} to ${word.right.toFixed(0)}, the yards ${x.yards.left.toFixed(0)} to ${x.yards.right.toFixed(0)}`);
  }
}

const clip = async (p) => ({ x: 0, y: 0, width: (await p.viewportSize()).width, height: Math.ceil(await p.evaluate(() => document.querySelector("[data-fp-field]").getBoundingClientRect().bottom)) + 6 });
const plays = () => require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } })("../../src/play/facts.ts").factsOf(GAME, recorded(GAME).summary).plays;
/** A question waits for its answer, and the game with it: the first one there is. */
const answer = (p) => p.evaluate(() => document.querySelector('[data-play="ask"]') && document.querySelector("[data-mid-answer]:not([disabled])")?.click());
/** On to where `n` plays have been reached; the last of them's only just begun. */
async function upTo(s, n) {
  for (let i = 0; i < 20_000; i++) {
    const at = await reached(s.page);
    if (at >= n || at < 0) return at;
    await answer(s.page);
    await s.run(200, { step: 200 });
  }
}

const PARTS = {
  async plays() {
    const s = await into(390), all = plays(), first = {}, cells = [];
    const sheets = arg("sheets", "yes") !== "no";
    let was = await reached(s.page);
    while (was >= 0 && was <= Math.min(TO, all.length)) {
      const n = was, play = all[n - 1];
      if (play && n > FROM) {
        await s.run(Number(arg("mid", "900")), { step: 300 });
        const mid = sheets && (await s.page.screenshot({ clip: await clip(s.page), scale: "css" }));
        // (Till the next one comes, or it's drawn and its line's up.)
        for (let i = 0; i < 80 && (await reached(s.page)) === n && !(await settled(s.page)); i++) await s.run(100, { step: 100 });
        if ((await reached(s.page)) === n) {
          await s.draw(260);
          if (sheets) cells.push({ n, text: play.text, mid, end: await s.page.screenshot({ clip: await clip(s.page), scale: "css" }) });
          await check(s.page, n, first);
          await s.page.setViewportSize({ width: 390, height: H });
        } else console.log(`  play ${n} went by before it was drawn`);
      }
      const next = await upTo(s, n + 1);
      if (next === was || next == null || next < 0) break;
      was = next;
    }
    for (let i = 0; i < cells.length; i += 6) await sheet(cells.slice(i, i + 6), path.join(OUT, `sheet-${String(i / 6 + 1).padStart(2, "0")}.jpg`));
    // (The app's own server isn't beside the page here.)
    for (const e of s.errors.filter((x) => !/api\/party|Content Security Policy/.test(x))) ok(false, "no errors", e);
    console.log(`${GAME}: looked at ${cells.length || "every"} plays; ${Math.ceil(cells.length / 6)} sheets in ${OUT}`);
    await s.close();
  },
  async film() {
    const w = Number(arg("w", "412")), s = await into(w), frames = [], ms = 40;
    await upTo(s, FROM);
    await s.run(3000, { step: 100 });
    for (let i = 0; i < 6000 && (await reached(s.page)) <= TO; i++) {
      await answer(s.page);
      await s.run(ms, { step: ms });
      frames.push(await s.page.screenshot({ type: "jpeg", quality: 88 }));
    }
    const file = path.join(OUT, `film-${w}.webm`);
    encode(file, frames, { fps: 1000 / ms });
    fs.writeFileSync(file.replace(/\.webm$/, ".jpg"), frames[0]);
    // (And as pictures, one every 600 ms, for somebody who can't play it.)
    const top = Math.round((await clip(s.page)).height * 2), few = await Promise.all(frames.filter((_, i) => i % 15 === 0).map((f) => sharp(f).extract({ left: 0, top: 0, width: w * 2, height: top }).resize(w).toBuffer()));
    const across = 5, high = Math.round(top / 2) + 8;
    for (let i = 0; i < few.length; i += 50) {
      const some = few.slice(i, i + 50);
      await sharp({ create: { width: across * (w + 8), height: Math.ceil(some.length / across) * high, channels: 3, background: "#333" } }).composite(some.map((input, k) => ({ input, left: (k % across) * (w + 8), top: Math.floor(k / across) * high }))).jpeg({ quality: 80 }).toFile(file.replace(/\.webm$/, `-${i / 50 + 1}.jpg`));
    }
    console.log(`${file}: ${((frames.length * ms) / 1000).toFixed(0)} s`);
    await s.close();
  },
  async stills() {
    const s = await into(390);
    for (const n of arg("at", "12").split(",").map(Number).sort((a, b) => a - b)) {
      await upTo(s, n);
      for (let i = 0; i < 80 && !(await settled(s.page)); i++) await s.run(100, { step: 100 });
      for (const w of WIDTHS) {
        await s.page.setViewportSize({ width: w, height: H });
        await s.draw(300);
        await s.page.screenshot({ path: path.join(OUT, `play-${n}-${w}.png`) });
      }
      await s.page.setViewportSize({ width: 390, height: H });
    }
    await s.close();
  },
};
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
async function sheet(cells, file) {
  const m = await sharp(cells[0].end).metadata(), pad = 10, cap = 20, high = Math.max(...(await Promise.all(cells.flatMap((c) => [c.mid, c.end]).map((b) => sharp(b).metadata()))).map((x) => x.height));
  const [w, h] = [m.width * 2 + pad * 3, cells.length * (high + cap + pad) + pad];
  const parts = cells.flatMap((c, i) => {
    const y = pad + i * (high + cap + pad);
    return [
      { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${cap}"><text x="${pad}" y="14" font-family="Arial" font-size="12" fill="#ddd">${c.n}. ${esc(c.text.slice(0, 130))}</text></svg>`), left: 0, top: y },
      { input: c.mid, left: pad, top: y + cap },
      { input: c.end, left: pad * 2 + m.width, top: y + cap },
    ];
  });
  await sharp({ create: { width: w, height: h, channels: 3, background: "#333" } }).composite(parts).jpeg({ quality: 86 }).toFile(file);
}

PARTS[PART]().then(
  () => {
    for (const [what, where] of wrong) console.log(`WRONG  ${what} (${where.length}): ${where.slice(0, 3).join(" | ")}`);
    if (PART === "plays") console.log(`${passed} right, ${failed} wrong`);
    process.exitCode = failed ? 1 : 0;
  },
  async (e) => {
    console.error(e);
    process.exitCode = 1;
    for (const s of open) await s.close().catch(() => {});
  }
);
