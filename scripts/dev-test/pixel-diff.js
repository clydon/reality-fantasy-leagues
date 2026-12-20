// Dev-only: two folders of screenshots compared pixel by pixel (docs/PLAN-design-system.md: a lossless step's check is that nothing
// on screen moved). Every .png under <before> is matched by its path under <after>; each pair is reported as same, different (how
// many pixels, and the box they sit in), a different size, or missing. A different frame gets a picture in --out: the after frame
// dimmed, its changed pixels in magenta, beside the before and after, so a look says what moved.
//
//   node scripts/dev-test/pixel-diff.js <before-dir> <after-dir> [--out=<dir>] [--threshold=0] [--json=<file>] [--subset]
//        [--ignore=x0,y0,x1,y1;...]
//     --threshold: a channel may differ by this much and still count as the same (0: exact; anti-aliasing noise needs ~8)
//     --subset: only the frames <before-dir> has (a re-shoot of a few views against a whole run)
//     --ignore: rectangles, in the image's own pixels, that don't count (a live clock's corner); say so wherever the result is quoted
//
// Shoot the same frames twice with any of the shot scripts (game-types-shots.js, sports-types-shots.js, redesign-map-walk.js), the
// code switched between (e.g. `git checkout <base> -- src` for before, `git checkout HEAD -- src` for after) and the world left up,
// then compare. A difference that also shows between two before runs is the page's own motion or clock, not the change: re-shoot
// those views before again to tell. Exit code 1 when any frame differs. Needs sharp (Next's own dependency). Reads only the two
// folders; writes only --out and --json.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const args = process.argv.slice(2);
const [A, B] = args.filter((a) => !a.startsWith("--"));
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const OUT = arg("out", "");
const T = Number(arg("threshold", "0"));
const IGNORE = arg("ignore", "").split(";").filter(Boolean).map((r) => r.split(",").map(Number));
const ignored = (x, y) => IGNORE.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
if (!A || !B) {
  console.error("usage: pixel-diff.js <before-dir> <after-dir> [--out=<dir>] [--threshold=0] [--json=<file>]");
  process.exit(2);
}

const pngs = (dir, base = dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        return e.isDirectory() ? pngs(p, base) : e.name.endsWith(".png") ? [path.relative(base, p)] : [];
      })
    : [];
const raw = (file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

/** One pair: { rel, status, pixels, box } and, when they differ and --out is set, a picture of the difference. */
async function compare(rel) {
  const fb = path.join(B, rel);
  if (!fs.existsSync(fb)) return { rel, status: "missing after" };
  const [a, b] = await Promise.all([raw(path.join(A, rel)), raw(fb)]);
  if (a.info.width !== b.info.width || a.info.height !== b.info.height)
    return { rel, status: "size", before: `${a.info.width}x${a.info.height}`, after: `${b.info.width}x${b.info.height}` };
  const { width: w, height: h } = a.info;
  let n = 0;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  const mark = OUT ? Buffer.from(b.data) : null;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]), Math.abs(a.data[i + 3] - b.data[i + 3]));
    const p = i / 4;
    const x = p % w, y = (p - x) / w;
    if (d > T && !ignored(x, y)) {
      n += 1;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (mark) mark.set([255, 0, 255, 255], i);
    } else if (mark) mark.set([mark[i] >> 2, mark[i + 1] >> 2, mark[i + 2] >> 2, 255], i);
  }
  if (!n) return { rel, status: "same" };
  const res = { rel, status: "different", pixels: n, box: `${x0},${y0} to ${x1},${y1}` };
  if (OUT) {
    const file = path.join(OUT, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tile = (buf) => sharp(buf, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
    await sharp({ create: { width: w * 3 + 16, height: h, channels: 4, background: "#808080" } })
      .composite([
        { input: await tile(a.data), left: 0, top: 0 },
        { input: await tile(mark), left: w + 8, top: 0 },
        { input: await tile(b.data), left: w * 2 + 16, top: 0 },
      ])
      .png()
      .toFile(file);
    res.picture = file;
  }
  return res;
}

(async () => {
  const before = pngs(A);
  const after = new Set(pngs(B));
  const results = [];
  for (const rel of before) results.push(await compare(rel));
  if (!args.includes("--subset")) for (const rel of after) if (!before.includes(rel)) results.push({ rel, status: "missing before" });
  const by = (s) => results.filter((r) => r.status === s);
  console.log(`${results.length} frames: ${by("same").length} the same, ${by("different").length} different, ${by("size").length} a different size, ${by("missing after").length + by("missing before").length} missing on one side`);
  for (const r of results.filter((x) => x.status !== "same"))
    console.log(`  ${r.status.padEnd(14)} ${r.rel}${r.pixels ? `  ${r.pixels} px in ${r.box}` : ""}${r.before ? `  ${r.before} -> ${r.after}` : ""}`);
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(results, null, 1));
  process.exitCode = results.every((r) => r.status === "same") ? 0 : 1;
})();
