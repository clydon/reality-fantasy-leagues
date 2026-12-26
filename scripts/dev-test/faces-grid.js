/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only: the faces people make (src/lib/face, src/lib/faces.ts), many to a picture, to see what doesn't sit right after a part's added or moved. No browser and no server: each
// is drawn as the app draws it and set by sharp, which takes seconds. Look at what comes out: a part that floats, is cut, or reads as another at 22 px is what it's for.
//
//   node scripts/dev-test/faces-grid.js tops|eyes|mouths [--from=0 --to=99] [--bases=cat,tv]    each of them (across) on every base (down), the rest plain
//   node scripts/dev-test/faces-grid.js all                                                        every part there is, once, by kind
//   node scripts/dev-test/faces-grid.js dealt [--n=60] [--size=64]                                what sixty people who never made one are dealt
//   node scripts/dev-test/faces-grid.js robots                                                     the party's computers and the app's, at every size they're shown at
//   node scripts/dev-test/faces-grid.js colors                                                     one face in every one
//   node scripts/dev-test/faces-grid.js cast                                                       six people at 96, 54, 32, 28 and 22, square and round
//   node scripts/dev-test/faces-grid.js lines                                                      a season's graph with ten people in it, four times: the ten given out first, and the closest
//   --out=<file.png> (.ui-atlas/faces/<what>.png)
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const ROOT = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const D = jiti("../../src/lib/face/draw.ts");
const F = jiti("../../src/lib/faces.ts");
const P = jiti("../../src/lib/people.ts");

const [what = "cast", ...args] = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const OUT = path.resolve(arg("out", path.join(".ui-atlas", "faces", `${what}.png`)));
const hue = (i) => P.SPREAD[i % P.SPREAD.length];

/** Rows of cells: a face ({ seed, colour, size, round }), a word, or nothing. */
async function sheet(rows, gap = 6) {
  const at = [];
  let y = 12, wide = 0;
  for (const row of rows) {
    let x = 12;
    const tall = Math.max(...row.map((c) => c?.size ?? 16));
    for (const c of row) {
      if (typeof c === "string") at.push({ x, y, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="16"><text x="2" y="12" font-family="Segoe UI, sans-serif" font-size="12" fill="#aab3c2">${c}</text></svg>` }), (x += 112 + gap);
      else {
        if (c?.seed) at.push({ x, y: y + ((tall - c.size) >> 1), svg: D.svgOf(F.specOf(c.seed, c.colour), c.size, c.round), size: c.size, round: c.round });
        x += (c?.size ?? 112) + gap;
      }
    }
    wide = Math.max(wide, x);
    y += tall + gap;
  }
  const over = await Promise.all(
    at.map(async ({ x, y: top, svg, size, round }) => {
      let img = sharp(Buffer.from(svg), { density: 72 * 3 }).resize(size, size, { fit: "inside", withoutEnlargement: !size });
      if (size) {
        const r = round ? size / 2 : 3;
        img = sharp(await img.png().toBuffer()).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}"/></svg>`), blend: "dest-in" }]);
      } else img = sharp(Buffer.from(svg));
      return { input: await img.png().toBuffer(), left: x, top };
    })
  );
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  await sharp({ create: { width: wide + 8, height: y + 8, channels: 4, background: "#0b0e15" } }).composite(over).png().toFile(OUT);
  console.log(`${OUT} (${wide + 8} x ${y + 8})`);
}

(async () => {
  if (["tops", "eyes", "mouths"].includes(what)) {
    const xs = { tops: D.TOP, eyes: D.EYES, mouths: D.MOUTH }[what].slice(Number(arg("from", "0")), Number(arg("to", "99")));
    const bases = arg("bases", D.BASES.join()).split(",");
    const cell = (b, x, i) => ({ seed: [b, what === "tops" ? x : "none", what === "eyes" ? x : "open", what === "mouths" ? x : "smile"].join("."), colour: hue(i * 5 + 2), size: 112, i });
    return sheet([xs, ...bases.map((b, i) => xs.map((x) => (what === "tops" && !D.topsOf(b).includes(x) ? null : cell(b, x, i))))]);
  }
  if (what === "all") {
    const people = D.BASES.filter(D.isHuman), hair = ["part", "crop", "long", "buzz", "bun", "wavy", "slick", "bob"], at = (xs, i) => xs[i % xs.length], calm = P.shuffledColours(true);
    const each = [D.BASES.map((b) => [b, "none", "open", "smile"]), D.TOP.map((t, i) => [at(people, i), t, "open", "smile"]), D.EYES.map((e, i) => [at(people, i), at(hair, i), e, "smile"]), D.MOUTH.map((m, i) => [at(people, i + 2), at(hair, i + 3), "open", m])];
    let n = 0;
    return sheet(each.flatMap((xs, k) => [[`${["Base", "Top", "Eyes", "Mouth"][k]}: ${xs.length}`], ...Array.from({ length: Math.ceil(xs.length / 14) }, (_, r) => xs.slice(r * 14, r * 14 + 14).map((x) => ({ seed: x.join("."), colour: at(calm, n++ * 7 + 3), size: 96 })))]));
  }
  if (what === "dealt") {
    const n = Number(arg("n", "60")), size = Number(arg("size", "64"));
    const ids = Array.from({ length: n }, (_, i) => `person-${i}`), drawn = F.resolveFaces(ids.map((id) => ({ id, face: null })));
    return sheet(Array.from({ length: Math.ceil(n / 12) }, (_, r) => ids.slice(r * 12, r * 12 + 12).map((id, i) => ({ seed: F.faceSeed(id, drawn.get(id)), colour: P.colourOf(id), size, i }))));
  }
  if (what === "robots") {
    const { COMPUTERS } = jiti("../../src/play/computers.ts");
    const all = [...COMPUTERS, { face: F.BOT_FACE, colour: null }];
    return sheet([112, 60, 34, 28, 22].map((size) => all.map((c, i) => ({ seed: c.face, colour: c.colour, size, i }))));
  }
  if (what === "colors") return sheet(Array.from({ length: Math.ceil(P.PALETTE.length / 14) }, (_, r) => P.PALETTE.slice(r * 14, r * 14 + 14)).flatMap((row) => [row.map((c) => c.name.padEnd(8)), row.map((c, i) => ({ seed: "cat.duck.shades.gum", colour: c.hex, size: 112, i })), row.map((c, i) => ({ seed: "cat.duck.shades.gum", colour: c.hex, size: 28, i }))]));
  if (what === "lines") {
    const by = (names) => names.split(" ").map((n) => P.PALETTE.find((c) => c.name === n).hex);
    const sets = [["Given out first", P.SPREAD.slice(0, 10)], ["Blues and pinks", by("Sky Lake Cobalt Iris Violet Orchid Lilac Blush Rose Berry")], ["Warm and green", by("Plum Brick Ember Peach Cocoa Olive Sage Mint Fern Pebble")], ["The closest pairs", by("Brick Cocoa Iris Violet Peach Pebble Olive Fern Lake Slate")]];
    const W = 412, H = 250, one = ([name, cs], k) => {
      const at = cs.map((c, i) => { let v = 0; return [c, Array.from({ length: 13 }, (_, e) => (e ? (v += 2 + ((i * 7 + e * 5 + k * 3) % 9)) : 0)), i]; });
      const top = Math.max(...at.map((x) => x[1].at(-1)));
      const y = (v) => 215 - (v / top) * 180, ends = at.map((x) => [x[2], y(x[1].at(-1))]).sort((a, b) => a[1] - b[1]);
      ends.forEach((e, i) => i && (e[1] = Math.max(e[1], ends[i - 1][1] + 19)));
      const spot = Object.fromEntries(ends);
      return `<g transform="translate(${(k % 2) * W} ${Math.floor(k / 2) * H})"><text x="14" y="20" font-family="Segoe UI, sans-serif" font-weight="700" font-size="13" fill="#f3f6fb">${name}</text>${at.map(([c, vs, i]) => `<polyline fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${vs.map((v, e) => `${14 + e * 28},${y(v).toFixed(1)}`).join(" ")}"/><svg x="${W - 52}" y="${(spot[i] - 9).toFixed(1)}" width="18" height="18" viewBox="${D.boxOf(F.specOf(F.dealtFace(`line-${i}`), c), 18)}">${D.faceSvg(F.specOf(F.dealtFace(`line-${i}`), c))}</svg>`).join("")}</g>`;
    };
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}"><rect width="100%" height="100%" fill="#141822"/>${sets.map(one).join("")}</svg>`), { density: 144 }).png().toFile(OUT);
    return console.log(OUT);
  }
  if (what === "cast") {
    const cast = [["tv.egg.happy.smile", "#5089c9"], ["woman.long.starshades.smile", "#e86f9a"], ["toast.beanie.glasses.handlebar", "#f2804b"], ["woman.afro.shades.gum", "#a76bb0"], ["man.viking.sharp.beard", "#8cc3dc"], ["older.duck.side.mustache", "#8db85e"], ["frog.party.open.tongue", "#6c6fd0"], ["man.cowboy.patch.pipe", "#3f5fc0"], ["octopus.jester.movie.grin", "#a2466b"]];
    return sheet([96, 54, 32, 28, 22].flatMap((size) => [false, true].map((round) => cast.map(([seed, colour], i) => ({ seed, colour, size, round, i })))));
  }
  throw new Error(`${what}? See the top of this file.`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
