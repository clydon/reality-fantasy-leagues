// Dev-only: a few seconds of a page filmed sharp (the phone's own pixels, twice Playwright's recordVideo) for a screenshot story, with a
// thumb drawn where it's touched. Required by a story's script, not run by itself:
//
//   const { thumb, film } = require("./film");
//   await thumb(page);                                   // once a page's open, after each load: a soft round where a tap lands
//   const f = await film(page);                          // rolling
//   ... taps, waits ...
//   await f.cut("<dir>/<name>.webm", { crop: [x, y, w, h] }); // CSS px, optional; also <name>.jpg, its first frame (a poster)
//   f.frames                                             // [{ at (ms since it began), jpg }]: a still of any moment
//
// Uses the ffmpeg Playwright brings (webm only). Reads nothing and writes only the files asked for.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

function ffmpeg() {
  const dir = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), ".cache"), "ms-playwright");
  const at = fs.readdirSync(dir).filter((x) => /^ffmpeg-/.test(x)).sort().at(-1);
  return path.join(dir, at, fs.readdirSync(path.join(dir, at)).find((x) => /^ffmpeg-/.test(x)));
}

/** A thumb's touch, shown a moment before the tap to follow and let go after. */
async function thumb(page) {
  await page.evaluate(() => {
    if (document.getElementById("zt-thumb")) return;
    const t = document.createElement("i");
    t.id = "zt-thumb";
    t.style.cssText = "position:fixed;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.26);box-shadow:0 0 0 1.5px rgba(255,255,255,.6),0 2px 10px rgba(0,0,0,.4);z-index:99999;pointer-events:none;opacity:0;transition:opacity .16s,transform .3s cubic-bezier(.3,0,.2,1)";
    document.body.appendChild(t);
    window.__thumb = (x, y, down) => {
      t.style.transform = `translate(${x}px,${y}px) scale(${down ? 0.82 : 1})`;
      t.style.opacity = x < 0 ? 0 : 1;
    };
  });
  return {
    /** To it, a beat, the tap; it stays there till it's moved or lifted. */
    async tap(selector, { off = [6, 8], beat = 380 } = {}) {
      const b = await page.locator(selector).first().boundingBox();
      const [x, y] = [b.x + b.width / 2 + off[0], b.y + b.height / 2 + off[1]];
      await page.evaluate(([x, y]) => window.__thumb(x, y, false), [x, y]);
      await page.waitForTimeout(beat);
      await page.evaluate(([x, y]) => window.__thumb(x, y, true), [x, y]);
      await page.locator(selector).first().evaluate((e) => e.click()); // filmed at twice the size, a pointer would land elsewhere
      await page.waitForTimeout(110);
      await page.evaluate(([x, y]) => window.__thumb(x, y + 14, false), [x, y]);
    },
    lift: () => page.evaluate(() => (document.getElementById("zt-thumb").style.opacity = 0)),
  };
}

/** Frames (JPEGs, one after another) as a webm: a page whose clock is stepped by hand has its own (field-look.js). */
function encode(out, list, { crop = null, fps = 50, scale = 2, crf = 24 } = {}) {
  const vf = crop ? ["-vf", `crop=${crop.slice(2).map((n) => Math.floor((n * scale) / 2) * 2).join(":")}:${crop.slice(0, 2).map((n) => Math.round(n * scale)).join(":")}`] : [];
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = spawnSync(ffmpeg(), ["-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(fps), "-i", "pipe:0", "-y", "-an", ...vf, "-pix_fmt", "yuv420p", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", String(crf), "-deadline", "good", "-cpu-used", "4", "-row-mt", "1", "-threads", "6", out], { input: Buffer.concat(list), maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
}

async function film(page) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", (f) => {
    frames.push({ t: f.metadata.timestamp * 1000, jpg: Buffer.from(f.data, "base64") });
    cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  // The phone's own pixels: without this the frames come at the page's.
  const v = page.viewportSize();
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: v.width, height: v.height, deviceScaleFactor: 2, mobile: true, scale: 2 });
  await cdp.send("Emulation.setVisibleSize", { width: v.width * 2, height: v.height * 2 });
  const began = Date.now();
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1, maxWidth: v.width * 2, maxHeight: v.height * 2 });
  return {
    frames,
    /** Where a cut could start: ms since it began rolling. */
    now: () => Date.now() - began,
    async stop() {
      this.ended = Date.now() - began;
      await cdp.send("Page.stopScreencast").catch(() => {});
      await cdp.detach().catch(() => {});
      for (const f of frames) f.at = f.t - began;
      return frames;
    },
    async cut(out, { crop = null, from = 0, to = Infinity, fps = 50, scale = 2, crf = 24 } = {}) {
      if (frames[0] && frames[0].at == null) await this.stop();
      const mine = frames.filter((f) => f.at <= to);
      const end = Math.min(to, this.ended);
      const list = [];
      for (let t = from, i = 0; t <= end; t += 1000 / fps) {
        while (i + 1 < mine.length && mine[i + 1].at <= t) i++;
        list.push(mine[i].jpg);
      }
      encode(out, list, { crop, fps, scale, crf });
      return { ms: Math.round(end - from), frames: mine.length };
    },
  };
}

module.exports = { thumb, film, encode };
