// Dev-only: the questions lab's pictures and its film (src/new/dev/questions-lab; docs/design-round/football-questions-spec.md): the lab built as one still page (lab-static.js), so no dev server and no database;
// each scene photographed, and three minutes of a game played through and kept as a GIF. Nothing of it goes in the repo. Light: one browser. Run it through turn.sh (--need=1200).
//
//   node scripts/dev-test/questions-lab-shots.js [--out=~/.gys/small/questions] [--only=rose,ask] [--sizes=412x760,390x760,360x740] [--no-build] [--film] [--serve] [--with=<branch>]
//       <out>/shots/<width>-<scene>[-couch].png; --film as well: <out>/film.gif. --serve: answers the page and waits, to try it by hand. Says whatever's cut off or runs past the page.
//
// --with=field-build: with the football field as that branch has it, in place only while it's built: what the story's pictures were taken with. The couch's logos are ESPN's, asked for once and kept beside the pictures, never in the repo.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { open } = require("./browser");
const lab = require("./lab-static")("questions-lab");
const ROOT = path.join(__dirname, "..", "..");
const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const has = (k) => process.argv.includes(`--${k}`);
const OUT = arg("out", path.join(require("os").homedir(), ".gys", "small", "questions"));
const SHOTS = path.join(OUT, "shots");
const SIZES = arg("sizes", "412x760,390x760").split(",").map((x) => x.split("x").map(Number));
const ONLY = arg("only").split(",").filter(Boolean);
const TEAMS = ["BUF", "NE"];

/** `--with=<branch>`: the app's files another branch has changed, in place while it's built and put back after: a part that's built and not in this folder yet. Never one that's changed here as well. */
async function build() {
  const from = arg("with");
  if (!from) return lab.build();
  const git = (...a) => execFileSync("git", a, { cwd: ROOT, maxBuffer: 1e8 });
  const list = git("diff", "--name-only", "--diff-filter=AM", `HEAD...${from}`, "--", "src").toString().split("\n").filter((f) => f && !f.startsWith("src/new/dev/"));
  const mine = list.filter((f) => git("status", "--porcelain", "--", f).length || git("diff", "--name-only", git("merge-base", "HEAD", from).toString().trim(), "HEAD", "--", f).length);
  if (mine.length) throw new Error(`changed here as well: ${mine.join(", ")}`);
  const was = list.map((f) => [path.join(ROOT, f), fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f)) : null]);
  try {
    for (const f of list) fs.writeFileSync(path.join(ROOT, f), git("show", `${from}:${f}`));
    await lab.build();
  } finally {
    for (const [f, b] of was) b ? fs.writeFileSync(f, b) : fs.rmSync(f, { force: true });
  }
}

async function logos() {
  const file = path.join(OUT, "art", "logos.json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const all = (await (await fetch("https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams?limit=40")).json()).sports[0].leagues[0].teams.map((x) => x.team);
  const out = {};
  for (const t of all.filter((x) => TEAMS.includes(x.abbreviation))) {
    const pic = async (k) => `data:image/png;base64,${(await sharp(Buffer.from(await (await fetch(t.logos.find((x) => x.rel.includes(`primary_logo_on_${k}_color`)).href)).arrayBuffer())).resize(180, 180, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ palette: true }).toBuffer()).toString("base64")}`;
    out[t.id] = { main: t.color, alt: t.alternateColor, onMain: await pic("primary"), onAlt: await pic("secondary") };
  }
  fs.writeFileSync(file, JSON.stringify(out));
  return out;
}

const PARTY = ["today", "ours", "rose", "rose-in", "ask", "next", "after", "mine", "yours", "quiet", "quieter", "two", "busy", "crowd", "crowd-ask", "crowd-mine", "swapped"];
const COUCH = ["rose", "ask", "two", "busy", "after"];
/** Words cut off, a button too small to hit, or anything past the edge. */
const CUT = () => {
  const out = [];
  if (document.documentElement.scrollWidth > innerWidth) out.push("it runs past the page");
  for (const el of document.querySelectorAll("[data-screen] b, [data-screen] small, [data-screen] span")) {
    const r = el.getBoundingClientRect();
    if (!el.children.length && el.textContent.trim() && r.width && (r.right > innerWidth + 1 || r.left < -1)) out.push(`"${el.textContent.trim().slice(0, 30)}" is off the edge`);
    const s = getComputedStyle(el);
    if (!el.children.length && el.textContent.trim() && s.overflow === "hidden" && el.scrollWidth > el.clientWidth + 1) out.push(`"${el.textContent.trim().slice(0, 30)}" is cut`);
  }
  for (const b of document.querySelectorAll("dialog[open] button, [data-ask-open], [data-ride]")) if (b.getBoundingClientRect().height < 43) out.push(`"${b.textContent.trim().slice(0, 20)}" is ${Math.round(b.getBoundingClientRect().height)} tall`);
  return [...new Set(out)];
};

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  if (!has("no-build")) await build();
  const art = await logos();
  const s = await lab.serve(has("serve") ? 3077 : 0);
  if (has("serve")) return console.log(`${s.url}?s=rose`);
  const t = await open({ width: 390, height: 760, motion: "on" });
  const { page } = t;
  const wrong = [];
  page.on("pageerror", (e) => wrong.push(`page: ${e.message.slice(0, 300)}`));
  const jobs = [...PARTY.map((k) => [k, ""]), ...COUCH.map((k) => [k, "couch"])].filter(([k, c]) => !ONLY.length || ONLY.includes(k) || ONLY.includes(`${k}-${c}`));
  // (The couch's pictures of the two teams are its own; a room's are letters.)
  await page.addInitScript((a) => void (/place=couch/.test(location.search) && (window.__LOGOS = a)), art);
  if (!has("film-only"))
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      for (const [k, c] of jobs) {
        await page.goto(`${s.url}?s=${k}${c ? `&place=${c}` : ""}`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(3200);
        for (const w of await page.evaluate(CUT)) wrong.push(`${width} ${k}${c ? " couch" : ""}: ${w}`);
        await page.screenshot({ path: path.join(SHOTS, `${width}-${k}${c ? `-${c}` : ""}.png`) });
      }
    }
  await t.close();
  if (has("film") || has("film-only")) await film(s.url, wrong);
  await s.close();
  console.log(wrong.length ? wrong.join("\n") : "nothing cut, nothing past the page, no error");
})().catch((e) => (console.log(e), process.exit(1)));

/** The three minutes, as they play: a frame each time the page changes, and how long it stood. */
async function film(url, wrong) {
  const [W, H, SCALE, MS] = [390, 818, 1.2, 110];
  const p = await open({ width: W, height: H, motion: "on" });
  p.page.on("pageerror", (e) => wrong.push(`film: ${e.message.slice(0, 200)}`));
  await p.page.goto(`${url}?s=film`);
  await p.page.evaluate(() => document.fonts.ready);
  const beats = Number(await p.page.locator("[data-beats]").getAttribute("data-beats"));
  // (Once round first: pictures are in, and it starts at its start.)
  await p.page.waitForFunction((n) => document.querySelector("[data-beat]")?.dataset.beat === String(n - 1), beats, { timeout: 120000 });
  await p.page.waitForFunction(() => document.querySelector("[data-beat]")?.dataset.beat === "0", null, { timeout: 60000 });
  const frames = [];
  const from = Date.now();
  for (let end = false, was = 0; !end; ) {
    const at = Date.now();
    const shot = await p.page.screenshot({ type: "jpeg", quality: 92 });
    const beat = Number(await p.page.locator("[data-beat]").getAttribute("data-beat"));
    if (beat < was) end = true;
    else frames.push({ at: at - from, shot });
    was = beat;
    await p.page.waitForTimeout(Math.max(0, MS - (Date.now() - at)));
  }
  await p.close();
  const [w, h] = [Math.round(W * SCALE), Math.round(H * SCALE)];
  const raw = [];
  for (const f of frames) {
    const b = await sharp(f.shot).resize(w, h).removeAlpha().raw().toBuffer();
    const last = raw[raw.length - 1];
    // One that's the same as the last is the last, for longer.
    let moved = !last;
    for (let i = 0, n = 0; last && i < b.length; i += 3) if (Math.abs(b[i] - last.b[i]) + Math.abs(b[i + 1] - last.b[i + 1]) + Math.abs(b[i + 2] - last.b[i + 2]) > 36 && ++n > 30) { moved = true; break; }
    if (moved) raw.push({ at: f.at, b });
  }
  const end = frames[frames.length - 1].at + MS;
  const delay = raw.map((f, i) => Math.max(40, (raw[i + 1]?.at ?? end) - f.at));
  const file = path.join(OUT, "film.gif");
  await sharp(Buffer.concat(raw.map((f) => f.b)), { raw: { width: w, height: h * raw.length, channels: 3, pageHeight: h }, limitInputPixels: false }).gif({ delay, loop: 0, colours: 96, dither: 0, effort: 7, interFrameMaxError: 6, interPaletteMaxError: 20 }).toFile(file);
  console.log(`${file}: ${frames.length} taken, ${raw.length} kept, ${Math.round(end / 1000)} s, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB`);
}
