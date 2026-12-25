// Dev-only: a few of the levers lab's frames side by side on one picture, to look at together. node scripts/dev-test/sheet-levers.js <out.png> <name> <name> ...
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
const sharp = require("sharp");
const [out, ...names] = process.argv.slice(2);
const dir = path.join(__dirname, "..", "..", ".ui-atlas", "levers", "shots");
(async () => {
  const w = 412, gap = 16;
  const pics = await Promise.all(names.map(async (n) => { const f = n.includes("/") ? path.join(dir, "..", `${n}.png`) : path.join(dir, `${n}.png`); const b = await sharp(f).resize({ width: w }).toBuffer(); return { b, h: (await sharp(b).metadata()).height }; }));
  const H = Math.max(...pics.map((p) => p.h));
  await sharp({ create: { width: pics.length * (w + gap) + gap, height: H + 2 * gap, channels: 3, background: "#3a4050" } }).composite(pics.map((p, i) => ({ input: p.b, left: gap + i * (w + gap), top: gap }))).png().toFile(out);
})();
