/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// A film of each of the front page's directions, scrolled from top to bottom, and a check of it on the way: whatever the page complains of, whether it can
// be pushed sideways, and four stills. Light on memory: its own small server, one browser, one frame at a time straight into the film.
//
//   node scripts/front/film.js <cast|couch|yours> [--size=390x844] [--seconds=24] [--stills]      (--stills: the check alone, no film)
//
// The films are mp4 (any phone plays it), made by FFMPEG=<path to one>. Writes .ui-atlas/front2/film/<name>-<width>.mp4,
// <name>-<width>.jpg (its first frame) and <name>-<width>-<n>.jpg (the stills).
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { open } = require("../dev-test/browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const name = args.find((a) => !a.startsWith("--"));
const [width, height] = arg("size", "390x844").split("x").map(Number);
const PORT = 3033;
const FPS = 30;
const total = Number(arg("seconds", 24)) * FPS;
const film = !args.includes("--stills");
const OUT = path.join(__dirname, "..", "..", ".ui-atlas", "front2", "film");
/** Any ffmpeg with x264 in it: `pip install --no-deps --target <folder> imageio-ffmpeg` has one. */
const FFMPEG = process.env.FFMPEG || "ffmpeg";
/** What somebody does on the way down, at a share of the page: only Yours asks for anything. */
const DOES = {
  yours: async (page, at) => {
    if (at === 24) await page.fill("#show", "Severance");
    if (at === 62) await page.fill("#show", "Love Island");
    if (at === 104) await page.fill("#show", "The Traitors");
  },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = spawn(process.execPath, [path.join(__dirname, "build.js"), name, `--serve=${PORT}`], { stdio: ["ignore", "pipe", "inherit"] });
  let shut = async () => {};
  try {
    await new Promise((ok, no) => {
      server.stdout.on("data", (d) => String(d).includes("localhost") && ok());
      server.on("exit", () => no(new Error(`the server stopped: is something on ${PORT}?`)));
    });
    const { page, close } = await open({ width, height });
    shut = close;
    const said = new Set();
    page.on("pageerror", (e) => said.add(e.message));
    page.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && said.add(m.text()));
    page.on("response", (r) => r.status() === 404 && !r.url().endsWith("favicon.ico") && said.add(`missing: ${r.url()}`));
    const cdp = await page.context().newCDPSession(page);
    await page.goto(`http://localhost:${PORT}/${name}/#survivor`, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const base = path.join(OUT, `${name}-${width}`);
    const shot = async (q = 80) => Buffer.from((await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: q, optimizeForSpeed: true })).data, "base64");
    fs.writeFileSync(`${base}.jpg`, await shot(84));
    // The film's own size: half again a phone's own, two thirds of a computer's.
    const [w, h] = width > 700 ? [960, 600] : [584, 1264];
    const py = film ? spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", `scale=${w}:${h}:flags=area,format=yuv420p`, "-c:v", "libx264", "-preset", "medium", "-threads", "4", "-crf", "27", "-movflags", "+faststart", `${base}.mp4`], { stdio: ["pipe", "inherit", "inherit"] }) : null;
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const hold = name === "yours" ? 150 : 30;
    const frames = film ? total + hold : 40;
    const t0 = Date.now();
    for (let i = 0; i < frames; i++) {
      if (film && DOES[name]) await DOES[name](page, i);
      // A still start, then down at one speed, as a thumb that keeps going does.
      const p = Math.min(1, Math.max(0, (i - (film ? hold : 0)) / (frames - (film ? hold : 0) - 12)));
      await page.evaluate((y) => new Promise((r) => (scrollTo(0, y), requestAnimationFrame(() => requestAnimationFrame(r)))), Math.round(end * p));
      if (film) {
        // What moves by itself moves at the film's speed, not at this PC's.
        if (i === 12) await cdp.send("Animation.enable").then(() => cdp.send("Animation.setPlaybackRate", { playbackRate: Math.min(1, 1000 / FPS / ((Date.now() - t0) / 12)) }));
        const b = await shot();
        if (!py.stdin.write(b)) await new Promise((r) => py.stdin.once("drain", r));
      }
      if (i && i % Math.floor(frames / 5) === 0) fs.writeFileSync(`${base}-${Math.round((i * 5) / frames)}.jpg`, await shot(70));
    }
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (py) {
      py.stdin.end();
      await new Promise((r) => py.on("exit", r));
    }
    console.log(`${name} at ${width}: ${end} px down, ${wide > 0 ? `${wide} px too wide` : "never wider than the screen"}; ${said.size ? [...said].join(" | ") : "no complaints"}${film ? `; ${(fs.statSync(`${base}.mp4`).size / 1048576).toFixed(1)} MB, ${frames / FPS} s, made in ${Math.round((Date.now() - t0) / 1000)} s` : ""}`);
  } finally {
    await shut();
    server.removeAllListeners("exit");
    server.kill();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
