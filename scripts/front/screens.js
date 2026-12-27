/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// The phones on the front page have the app's own screens in them, and this is where they come from: the real app, with a made-up couch in the middle of something, copied as
// it stands (scripts/front/screens/copy.js). Run it again after a release that changes one of those screens, look at the sheets it leaves, and commit what it wrote.
//
//   node scripts/front/screens.js party --play=<dir>     gameyourshow.com/play's (screens/party.js); <dir> is scripts/play/build.js --out=<dir> --rooms=http://localhost:8797
//   node scripts/front/screens.js couch                  Home and a watch along (screens/pages.js), on screens/couch.js's couch, with the app at $BASE
//   node scripts/front/screens.js door-<what>            the phones on the door of gameyourshow.com/play (src/play/landing), at a small phone's size: door-nfl the party again (--play=<dir>, as
//                                                        above), door-survivor, -challenge, -house, -traitors a show's watch along (screens/door.js), door-nba, -mlb, -nhl a game's (screens/door-sports.js)
//                                                        then `node scripts/front/live.js pack-door`, and commit both what it wrote and its list
//       --keep=<dir>    what was copied, and the photo of each screen it was copied from, there (.ui-atlas/front2/screens)
//       --pack          only packed again, from what's in there (--quick: and not held up to its photos)
//
// Writes src/front2/kit/screens/<name>.json: { size, states, css, drawings, base, phones: { <whose>: [html, [[path, html], ...], ...] } }. A screen's pictures (posters, a show's art) are the
// shows' own, so they go with the front page's others, outside the repo, as a/ph/<name>.webp (scripts/front/live.js pack). Then holds each copy up to its photo, side by side, and says how much differs.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { pack, uncovered } = require("./screens/copy");
const { faceFile } = require("./faces");
const { launch } = require("../dev-test/browser");

const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const KEEP = path.resolve(arg("keep", path.join(ROOT, ".ui-atlas", "front2", "screens")));
const MADE = path.join(ROOT, ".ui-atlas", "front2", "a", "ph");
const OUT = path.join(ROOT, "src", "front2", "kit", "screens");
/** The door's own are with the page they're on, each by what it's of. */
const DOOR = path.join(ROOT, "src", "play", "landing", "screens");

/** A drawing as its own marks, whatever size it's said to be. */
const bare = (svg) => svg.replace(/'/g, '"').replace(/<svg[^>]*>/, "").replace(/\s+/g, " ").replace(/id="[^"]*"|url\(#[^)]*\)/g, "").trim();
const OURS = ["you", "maya", "dev", "riley", "sam"].flatMap((k) => [`a/face-${k}.svg`, `a/face-${k}.s.svg`]).map((f) => [f, bare(faceFile(f).toString("utf8"))]);
/** What each picture is on the front page: somebody's face, or a file of its own beside the others. */
async function picturesOf(trees) {
  const all = new Map();
  const walk = (n) => {
    if (n.k === "img") all.set(n.src, Math.max(all.get(n.src)?.w ?? 0, parseFloat(n.s.width) || 0) && { w: Math.max(all.get(n.src)?.w ?? 0, parseFloat(n.s.width)) });
    for (const m of (n.s?.["background-image"] ?? "").matchAll(/url\("([^"#]+)"\)/g)) all.set(m[1], { w: Math.max(all.get(m[1])?.w ?? 0, parseFloat(n.s.width)) });
    (n.c ?? []).forEach(walk);
  };
  trees.forEach(walk);
  const names = new Map();
  for (const [src, { w } = { w: 100 }] of all) {
    const data = /^data:image\/(svg\+xml|webp|png|gif)[^,]*,/.exec(src);
    if (data?.[1] === "svg+xml") {
      const svg = /;base64,/.test(data[0]) ? Buffer.from(src.slice(data[0].length), "base64").toString("utf8") : decodeURIComponent(src.slice(data[0].length));
      const ours = OURS.find(([, b]) => b === bare(svg));
      if (ours) {
        names.set(src, ours[0]);
        continue;
      }
      const f = `${crypto.createHash("sha256").update(svg).digest("hex").slice(0, 10)}.svg`;
      fs.mkdirSync(MADE, { recursive: true });
      fs.writeFileSync(path.join(MADE, f), svg);
      names.set(src, `a/ph/${f}`);
      continue;
    }
    const kept = path.join(KEEP, "pictures", crypto.createHash("sha256").update(src).digest("hex").slice(0, 16));
    if (!fs.existsSync(kept)) {
      fs.mkdirSync(path.dirname(kept), { recursive: true });
      const own = /^http:\/\/localhost:3172\/([\w.-]+)/.exec(src)?.[1];
      fs.writeFileSync(kept, data ? Buffer.from(src.slice(data[0].length), "base64") : own ? fs.readFileSync(path.join(ROOT, ".ui-atlas", "every-show", "art", own)) : Buffer.from(await (await fetch(src)).arrayBuffer()));
    }
    // Twice what it's drawn at is as sharp as a phone is; more is only weight.
    const f = `${crypto.createHash("sha256").update(src).digest("hex").slice(0, 10)}.webp`;
    fs.mkdirSync(MADE, { recursive: true });
    await sharp(kept).resize({ width: Math.round(Math.max(24, w) * (w > 200 ? 1.5 : 2)), withoutEnlargement: true }).webp({ quality: 74, alphaQuality: 80 }).toFile(path.join(MADE, f));
    names.set(src, `a/ph/${f}`);
  }
  return (src) => names.get(src) ?? src;
}

/** Each copy beside the photo it's of, as this page draws it, and how much of it differs. */
async function sheet(name, kept, whose, stills) {
  const site = path.join(ROOT, ".ui-atlas", "front2");
  const PUT = fs.readFileSync(path.join(ROOT, "src", "front2", "kit", "phone-put.js"), "utf8").replace(/^[\s\S]*?export /, "");
  const css = fs.readFileSync(path.join(ROOT, "src", "front2", "kit", "kit.css"), "utf8").replace(/url\(a\/(archivo[\w-]*\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, "src", "play", "fonts", f)).toString("base64")})`);
  const inline = (html) => html.replace(/(src="|url\()(a\/[\w./-]+)/g, (_, b, f) => {
    const buf = faceFile(f) ?? fs.readFileSync(path.join(site, f));
    return `${b}data:image/${f.endsWith("svg") ? "svg+xml" : "webp"};base64,${Buffer.from(buf).toString("base64")}`;
  });
  const browser = await launch();
  try {
    const [w, h] = kept.size;
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    for (const k of whose)
      for (let i = 0; i < stills[k].length; i++) {
        await page.setContent(`<!doctype html><style>${css}\n.ph-screen{position:relative;width:${w}px;height:${h}px;overflow:hidden}.ph-screen div{flex:none}\n${inline(kept.css)}</style><div class="ph-screen"></div>`);
        await page.evaluate(`(${PUT})(document.querySelector(".ph-screen"), ${JSON.stringify(kept.phones[k].map((x) => (typeof x === "string" ? inline(x) : x.map(([p, t]) => [p, inline(t)]))))}, ${i}, ${JSON.stringify(kept.drawings)}, ${JSON.stringify(inline(kept.phones[kept.base][0]))})`);
        await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((x) => x.decode().catch(() => {}))]));
        await page.waitForTimeout(150);
        const made = await page.screenshot();
        const [a, b] = await Promise.all([made, stills[k][i]].map((x) => sharp(x).resize(w, h, { fit: "fill" }).removeAlpha().raw().toBuffer()));
        let off = 0;
        for (let p = 0; p < a.length; p += 3) if (Math.abs(a[p] - b[p]) + Math.abs(a[p + 1] - b[p + 1]) + Math.abs(a[p + 2] - b[p + 2]) > 60) off++;
        const file = path.join(KEEP, `${name}-${k}-${i}.jpg`);
        await sharp({ create: { width: w * 4 + 20, height: h * 2, channels: 3, background: "#777" } }).composite([{ input: stills[k][i], left: 0, top: 0 }, { input: made, left: w * 2 + 20, top: 0 }]).jpeg({ quality: 82 }).toFile(file);
        console.log(`${k} ${kept.states[i] ?? i}: ${((off / (w * h)) * 100).toFixed(1)}% of it differs from the photo`);
      }
  } finally {
    await browser.close();
  }
}

/** What's on the television over the watch along: the show it's of, from the kit's own two pictures of it (scripts/front/pictures.py), the person back in front of what's behind them. */
async function television(key = "bigbrother") {
  const { art } = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "front2", "shows.json"), "utf8")).shows.find((s) => s.key === key);
  const [w, h] = [1920, Math.round((1920 * art.size[1]) / art.size[0])];
  // (Where they were made, else from beside the rest of the front page's.)
  const at = (f) => [path.join(ROOT, ".ui-atlas", "front2", f), path.join(process.env.FRONT_PICTURES || path.join(require("os").homedir(), ".gys", "front-page"), f)].find((x) => fs.existsSync(x));
  const near = await sharp(at(art.nearWide ?? art.near)).resize(Math.round(w * art.at[2]), Math.round(h * art.at[3]), { fit: "fill" }).toBuffer();
  const whole = await sharp(at(art.wide)).resize(w, h, { fit: "fill" }).composite([{ input: near, left: Math.round(w * art.at[0]), top: Math.round(h * art.at[1]) }]).png().toBuffer();
  await sharp(whole).resize({ width: 760 }).webp({ quality: 72 }).toFile(path.join(MADE, "tv.webp"));
}

async function keep(name, { shots: all, stills, states, size }) {
  const shots = Object.fromEntries(Object.entries(all).map(([k, l]) => [k, l.map(uncovered)]));
  const whose = Object.keys(shots);
  const door = name.startsWith("door-");
  // What's put right in a copy: a card caught on its way in, on a busy PC, is where it was going; words that are only their outline, copied before the copier knew of one; a room's
  // letters are the ones the page says beside it; and who's reading is You on everybody's phone, never the name the couch has for them.
  const said = (n) => (n.k === "text" ? n.t : (n.c ?? []).map(said).join("")).trim();
  const settle = (n) => {
    if (n.h?.includes("card")) for (const k of ["transform", "transform-origin", "opacity"]) delete n.s[k];
    if (n.s?.color === "rgba(0, 0, 0, 0)" && !n.s["-webkit-text-stroke-width"]) Object.assign(n.s, { "-webkit-text-stroke-width": "1.3px", "-webkit-text-stroke-color": "rgb(243, 246, 251)" });
    if (n.k === "text") n.t = n.t.replace(/^[B-DF-HJ-NP-RTWXZ]{4}$/, "KQRM").replace(/(\band )Alex\b/g, "$1you").replace(/\bAlex\b/g, "You").replace(/\bZT /gi, "");
    // (A line that's broken where it's written, "Ad / break": the copier has no word for that.)
    if (door && n.k === "box" && /^ad ?break$/i.test(said(n)) && !(n.c ?? []).some((x) => /^ad ?break$/i.test(said(x)))) Object.assign(n, { c: [{ k: "text", t: "Ad\nbreak" }], s: { ...n.s, "white-space": "pre" } });
    // (A clock or a score is one line, however near its box came out to its words.)
    if (door && n.k === "box" && ((t) => /\d/.test(t) && t.length <= 18)(said(n))) n.s["white-space"] = "nowrap";
    (n.c ?? []).forEach(settle);
  };
  Object.values(shots).flat().forEach(settle);
  // The count in the row of points (play/you-row.tsx) has a name, so a page can have it go on counting (kit/table-moves.js). As you tap an answer it's the three seconds there are to change your
  // mind, which is right in your hand and on a page reads as a minute gone at once: there it goes on from what it was.
  const counts = (n) => (n.k !== "box" ? [] : /^(To answer|Next question)\d+:\d\d$/.test(said(n)) ? [n.c.at(-1)] : (n.c ?? []).flatMap(counts));
  for (const states of Object.values(shots)) {
    let was = null;
    for (const t of states) {
      const [c] = counts(t);
      if (!c) continue;
      (c.h ??= []).push("count");
      const [m, s] = said(c).split(":").map(Number);
      if (was > 10 && m * 60 + s < 4) c.c = [{ k: "text", t: `0:${String(was - 2).padStart(2, "0")}` }];
      was = ((x) => Number(x[0]) * 60 + Number(x[1]))(said(c).split(":"));
    }
  }
  const picture = await picturesOf(Object.values(shots).flat());
  const { css, drawings, phones } = pack(door ? `d${name.slice(5, 8)}_` : `${name[0]}_`, whose.map((k) => shots[k]), picture);
  const kept = { size, states, base: whose[0], css, drawings, phones: Object.fromEntries(whose.map((k, i) => [k, phones[i]])) };
  const file = door ? path.join(DOOR, `${name.slice(5)}.json`) : path.join(OUT, `${name}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(kept, null, 1)}\n`);
  console.log(`${path.relative(ROOT, file)}: ${(fs.statSync(file).size / 1024).toFixed(0)} KB, ${(require("zlib").gzipSync(JSON.stringify(kept)).length / 1024).toFixed(1)} KB compressed`);
  if (!has("quick")) await sheet(name, kept, whose, stills);
}

const CUT = { nfl: 477, nba: 477, mlb: 477, nhl: 477 };
/** One of the door's: what's on it, kept as the others are, by the one phone it's on. */
async function door(name) {
  const [of, tape] = [name.slice(5), path.join(KEEP, `${name}.json`)];
  if (!has("pack")) {
    const log = (x) => console.log(`  ${x}`);
    const { NIGHTS } = of === "nfl" ? {} : require("./screens/door-sports");
    // A phone's own shape, 9 by 19.5, and as much of it as is in sight there (src/play/landing/landing.css): the games' as far as 477 down, the shows' 525.
    const size = { width: 320, height: 694 };
    const cut = CUT[of] ?? 525;
    const got = of === "nfl" ? await require("./screens/party").party({ dir: arg("play", path.join(ROOT, ".play")), evening: "third", size, cut, log }) : NIGHTS[of] ? await require("./screens/door-sports").sports({ only: [of], size, cut, log }) : await require("./screens/door").shows({ only: [of], size, cut, log });
    const k = of === "nfl" ? "you" : of;
    fs.writeFileSync(tape, JSON.stringify({ size: [size.width, cut], shots: got.shots[k], stills: got.stills[k].map((b) => b.toString("base64")) }));
  }
  const t = JSON.parse(fs.readFileSync(tape, "utf8"));
  // No player's named on a page for strangers: the Players door keeps its own word, and what's beside it goes; who's pitching and who's up go whole.
  const words = (n) => (n.k === "text" ? n.t : (n.c ?? []).map(words).join(" "));
  const blank = (n, at) => (n.c ?? []).forEach((x) => (x.k === "text" ? at.n++ && (x.t = " ") : blank(x, at)));
  const unnamed = (n) => (n.k === "box" && /^\s*players\b.{1,40}$/i.test(words(n)) ? blank(n, { n: 0 }) : n.k === "box" && /^\s*(pitching|at bat)\b.{1,30}$/i.test(words(n)) && !/at bat/i.test(words(n).slice(8)) ? blank(n, { n: 1 }) : (n.c ?? []).forEach(unnamed));
  t.shots.forEach(unnamed);
  // (Its photo as far as that too.)
  const tops = await Promise.all(t.stills.map(async (x) => ((b, m) => sharp(b).extract({ left: 0, top: 0, width: m.width, height: Math.round((m.width * t.size[1]) / t.size[0]) }).png().toBuffer())(Buffer.from(x, "base64"), await sharp(Buffer.from(x, "base64")).metadata())));
  await keep(name, { size: t.size, states: t.shots.map((_, i) => i), shots: { you: t.shots }, stills: { you: tops } });
}

(async () => {
  const name = process.argv[2];
  if (name?.startsWith("door-")) return fs.mkdirSync(KEEP, { recursive: true }), door(name);
  const tape = path.join(KEEP, `${name}.json`);
  fs.mkdirSync(KEEP, { recursive: true });
  if (!has("pack")) {
    const log = (x) => console.log(`  ${x}`);
    const got = name === "party" ? await require("./screens/party").party({ both: true, dir: arg("play", path.join(ROOT, ".play")), log }) : await require("./screens/pages").pages({ log, only: arg("only", "").split(",").filter(Boolean) });
    // (--only=along,pace: the rest as they were.)
    if (arg("only", "") && fs.existsSync(tape)) {
      const was = JSON.parse(fs.readFileSync(tape, "utf8"));
      for (const k of Object.keys(got.shots)) if (!got.shots[k].length) [got.shots[k], got.stills[k]] = [was.shots[k], was.stills[k].map((b) => Buffer.from(b, "base64"))];
    }
    const about = name === "party" ? { states: require("./screens/party").STATES, size: [412, 760] } : { states: got.states, size: [412, 760] };
    fs.writeFileSync(tape, JSON.stringify({ ...about, shots: got.shots, stills: Object.fromEntries(Object.entries(got.stills).map(([k, l]) => [k, l.map((b) => b.toString("base64"))])) }));
  }
  const t = JSON.parse(fs.readFileSync(tape, "utf8"));
  const some = (from, whose, states) => Object.fromEntries(whose.map((k) => [k, from[k].slice(0, states).map((x) => (typeof x === "string" ? Buffer.from(x, "base64") : x))]));
  // The party's is two files: yours, which every phone has, and your friends' beside it, which only a computer has room for.
  if (name === "party") for (const [file, whose] of [["party", ["you", "no"]], ["friends", ["maya", "dev"]]]) await keep(file, { size: t.size, states: t.states, shots: some(t.shots, whose), stills: some(t.stills, whose) });
  else {
    await keep(name, { ...t, shots: some(t.shots, ["home", "along"]), stills: some(t.stills, ["home", "along"]) });
    await television();
  }
})().then(() => process.exit(process.exitCode ?? 0), (e) => (console.error(e), process.exit(1)));
