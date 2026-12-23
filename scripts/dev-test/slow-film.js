/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: a page's motion as a sharp film, two pixels a point (Playwright's own video gives one). The page's clock runs K times slower (its
// timers, animations and frames) while whole pictures are taken one after another, and they're put back on their own time after, as an H.264
// mp4 (hub-j-film.py: Python with OpenCV, Windows' encoder). The hub stage's films have their own, with a finger in them (hub-j-shots.js).
//
//   const { film } = require("./slow-film");
//   const { page } = await open({...}); await page.addInitScript(film.slow, film.K);   // before the page is opened
//   const cut = await film.roll(page, dir);  ...taps, with waits through film.wait(page, ms)...  await cut("out.mp4");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const K = 4;

const slow = (k) => {
  if (window.top !== window) return;
  const [st, si, raf, pn] = [window.setTimeout, window.setInterval, window.requestAnimationFrame, performance.now.bind(performance)];
  window.setTimeout = (f, d, ...a) => st(f, (d || 0) * k, ...a);
  window.setInterval = (f, d, ...a) => si(f, (d || 0) * k, ...a);
  window.requestAnimationFrame = (f) => raf((t) => f(t / k));
  performance.now = () => pn() / k;
};
const wait = (page, ms) => page.waitForTimeout(ms * K);

async function roll(page, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / K });
  const { width, height } = page.viewportSize();
  const list = [];
  const t0 = Date.now();
  let on = true;
  const going = (async () => {
    while (on) {
      const t = (Date.now() - t0) / 1000 / K;
      const y = await page.evaluate(() => scrollY).catch(() => null);
      const shot = y == null ? null : await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90, optimizeForSpeed: true, clip: { x: 0, y, width, height, scale: 2 } }).catch(() => null);
      if (!shot) continue;
      const name = `${String(list.length).padStart(5, "0")}.jpg`;
      fs.writeFileSync(path.join(dir, name), Buffer.from(shot.data, "base64"));
      list.push(`${t.toFixed(4)} ${name}`);
    }
  })();
  return async (out) => {
    on = false;
    await going;
    fs.writeFileSync(path.join(dir, "frames.txt"), `${list.join("\n")}\n${((Date.now() - t0) / 1000 / K).toFixed(4)} end`);
    execFileSync("python", [path.join(__dirname, "hub-j-film.py"), dir, out], { stdio: "inherit" });
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(path.join(path.dirname(out), "frames"), { recursive: true, force: true });
    return list.length;
  };
}

module.exports = { film: { K, slow, wait, roll } };
