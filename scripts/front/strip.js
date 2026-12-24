/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// What the front page's walks share (walk.js, beats.js, gestures.js): which beat it's on, and stills side by side, as a strip of film.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

/** In the page: the part that has the screen, which of its states, which beat that is of them all, and how far off its place it stands. On a page with no beats
 *  (before 2026-12-24), only the part. */
const beat = () => {
  const mid = innerHeight / 2;
  const all = [document.querySelector("#hero"), ...document.querySelectorAll("[data-part]")].filter((e) => e && !e.hidden && e.offsetHeight);
  const at = all.find((e) => { const b = e.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; }) ?? all.at(-1);
  const n = (e) => Number(e.style.getPropertyValue("--n")) || 0;
  const u = document.querySelector(".y-steps [aria-current] u");
  const state = document.querySelector(".y-stop") && u ? Math.round(new DOMMatrix(getComputedStyle(u).transform).a * (n(at) + 1)) - 1 : null;
  return {
    n: state == null ? null : all.slice(0, all.indexOf(at)).reduce((t, e) => t + n(e) + 1, 0) + state,
    part: at.dataset.part ?? at.id, state: n(at) ? state : null, y: Math.round(scrollY),
    off: Math.round((at.querySelector(".pin") ?? at).getBoundingClientRect().top), last: at === all.at(-1),
  };
};

const [WIDE, GAP] = [232, 6];
/** Every .png in a folder, in order, `per` to a row, into <folder>.jpg. */
async function strip(dir, per = 12) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
  if (!files.length) return null;
  const all = [];
  for (const f of files) all.push(await sharp(path.join(dir, f)).resize({ width: WIDE }).jpeg({ quality: 92 }).toBuffer({ resolveWithObject: true }));
  const high = Math.max(...all.map((x) => x.info.height));
  const [cols, rows] = [Math.min(per, all.length), Math.ceil(all.length / per)];
  await sharp({ create: { width: cols * (WIDE + GAP) - GAP, height: rows * (high + GAP) - GAP, channels: 3, background: "#6e6e6e" } })
    .composite(all.map((x, i) => ({ input: x.data, left: (i % per) * (WIDE + GAP), top: Math.floor(i / per) * (high + GAP) })))
    .jpeg({ quality: 86 })
    .toFile(`${dir}.jpg`);
  return `${dir}.jpg`;
}
module.exports = { beat, strip };
