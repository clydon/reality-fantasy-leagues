// Dev-only: the mid-game calls' lab in motion (src/new/dev/midgame-lab): Chrome's own screencast of a few seconds, each frame with its
// time, for midgame-lab-film.py to make a clip of. As midgame-lab-shots.js: real-game-world.js's couch, your own clock on this phone.
//
//   node scripts/dev-test/midgame-lab-film.js --films=<json file> --out=<dir> [--only=a]
//     films: [{ "name", "at", "run": true (your clock runs), "q", "ready", "steps": [ms, "[tap this]", ms...], }]
/* eslint-disable @typescript-eslint/no-require-imports */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, BASE } = require("./browser");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/midgame/world.json"), "utf8"));
const OUT = path.resolve(arg("out", ".ui-atlas/midgame/film"));
const FILMS = JSON.parse(fs.readFileSync(arg("films"), "utf8"));
const only = arg("only", "");
(async () => {
  const b = await open({ width: 390, height: 844, user: W.people.alex, pass: W.password });
  const { page } = b;
  await page.goto(`${BASE}/robots.txt`);
  for (const f of FILMS) {
    if (only && !f.name.startsWith(only)) continue;
    const dir = path.join(OUT, f.name);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const set = (run) => page.evaluate(([k, at, r]) => localStorage.setItem(k, JSON.stringify({ mode: "synced", at, wall: Date.now(), running: r })), [`gys-sport-clock:${W.league}:${W.event}`, Date.parse(f.at), run]);
    await set(false);
    const url = `${BASE}/midgame-lab?page=live&league=${encodeURIComponent(W.league)}&event=${W.event}&${f.q}`;
    // Once to have everything read (pictures, plays), then the one that's filmed.
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-wa-overview]", { timeout: 60000 });
    await page.waitForTimeout(2500);
    await set(!!f.run);
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForSelector(f.ready ?? "[data-chat-couch]", { timeout: 60000, state: "attached" });
    const cdp = await page.context().newCDPSession(page);
    const frames = [];
    cdp.on("Page.screencastFrame", (x) => {
      const n = `${String(frames.length).padStart(4, "0")}.jpg`;
      fs.writeFileSync(path.join(dir, n), Buffer.from(x.data, "base64"));
      frames.push({ n, t: x.metadata.timestamp });
      cdp.send("Page.screencastFrameAck", { sessionId: x.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
    for (const s of f.steps) {
      if (typeof s === "number") await page.waitForTimeout(s);
      else await page.locator(s).first().click({ timeout: 8000 }).catch((e) => console.log(f.name, String(e).slice(0, 100)));
    }
    await cdp.send("Page.stopScreencast");
    fs.writeFileSync(path.join(dir, "frames.json"), JSON.stringify({ frames, end: Date.now() / 1000 }));
    console.log(f.name, frames.length, "frames");
  }
  await b.close();
})();
