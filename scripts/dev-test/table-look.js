// Dev-only: a question's card (src/new/sports/midgame/table.tsx) in a real room on a phone, for looking at: the built page (scripts/play/build.js --rooms=http://localhost:<port>), this PC's own
// rooms (room-stage.js), the game that comes with the page, and pretend friends who put theirs down one after another. Stills of each part of its life, and a film.
//
//   node scripts/dev-test/table-look.js [--friends=4] [--width=412] [--height=760] [--rounds=3] [--film [--whole]] [--win] [--still] [--slow=1] [--port=8787] [--dir=.play] [--out=.ui-atlas/table]
//   --kind=pair: hurried on to the first of those      --bare: no player has a picture
//   --friends: to 99, a room as full as one gets    --win: yours is always the right one, by the game's own plays
//   Yours is two 20s, a chip at a time, and in the second round one of them's taken back; with a page from before they added up (--dir), the 40
//   --film --whole: every second of it, the plays between and all, and nobody hurries it on
//   --old: a page from before there was a question at every ad break (--dir): it's asked what it can be
//   --slow=6 with --film left off: the processor slowed that much, and what a frame took between a question's coming and its being paid
// Reads and writes nothing of the app's. Prints console errors.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { open } = require("./browser");
const { rooms, Phone, wait } = require("./room-stage");
const { serve } = require("../play/serve");

const ROOT = path.join(__dirname, "..", "..");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const has = (k) => args.includes(`--${k}`);
const jiti = require("jiti")(__filename, { alias: { "@": path.join(ROOT, "src") } });
const NAMES = ["Rose", "Dev", "Mo", "Kim", "Jo", "Lee", "Nia", "Abe", "Val", "Gus", "Tess", "Bea", "Kit", "Al", "Sid", "Una", "Ray", "Fay", "Ned", "Ida", "Max", "Eve", "Ted"];

const FACES = ["octopus.bow.stars.laugh", "bear.headphones.shades.smirk", "tv.none.googly.teeth", "owl.wizard.brows.oh", "frog.crown.open.smile", "toast.cap.wink.tongue", "alien.none.hearts.grin", "dino.cowboy.glasses.mustache"];
const COLOURS = ["#e86f9a", "#f2804b", "#8db85e", "#a78bea", "#42b7a4", "#d8a24a", "#6fc3d6", "#c96a5a"];

(async () => {
  const port = Number(arg("port", "8787"));
  const [width, height, friends, rounds, slow] = ["width", "height", "friends", "rounds", "slow"].map((k, i) => Number(arg(k, ["412", "760", "4", "3", "1"][i])));
  const out = path.resolve(ROOT, arg("out", ".ui-atlas/table"));
  fs.mkdirSync(out, { recursive: true });
  const site = await serve({ port: 0, dir: path.resolve(ROOT, arg("dir", ".play")), rooms: true });
  const r = await rooms({ port, sites: [new URL(site.url).origin] });
  const { listOf, questionsOf } = jiti("../../src/play/room/questions.ts");
  const { standingOf } = jiti("../../src/lib/sports/call-view.ts");
  const kept = JSON.parse(fs.readFileSync(path.join(ROOT, "src/play/kept-game.json"), "utf8"));
  const { facts } = kept;
  const right = (id) => { const x = questionsOf(kept.facts, kept.averages, !has("old")).find((y) => y.q.id === id); return x && standingOf(x.q.make, kept.facts.plays, true).answer; };
  const game = { event: facts.event, league: "football/nfl", mode: "back", starts: facts.starts, teams: facts.sides.map((s) => [s.short, s.color]) };
  const all = Array.from({ length: friends }, (_, i) => new Phone(r, { ip: `10.4.${i >> 6}.${(i % 64) + 1}`, name: NAMES[i % NAMES.length] + (i < NAMES.length ? "" : 1 + Math.floor(i / NAMES.length)), face: FACES[i % FACES.length], colour: COLOURS[i % COLOURS.length] }));
  const { code } = await (await r.ask("/open", { ip: all[0].ip, method: "POST", body: JSON.stringify({ game, key: all[0].key }) })).json();
  for (const p of all) await p.join(code);
  const o = await open({ width, height, ...(has("still") && { motion: "reduce" }) });
  const { page } = o;
  await page.context().route(/site(\.web)?\.api\.espn\.com/, (x) => x.abort());
  if (has("bare")) await page.context().route(/\/headshots\//, (x) => x.abort());
  await page.goto(site.url);
  await page.waitForSelector("[data-door],[data-page]");
  await page.waitForTimeout(600);
  if (await page.locator("[data-name]").count()) await page.locator("[data-name]").first().fill("Theo");
  await page.locator("[data-code-box]").first().fill(code);
  await page.waitForSelector('[data-bar="join"]:not([disabled])');
  await page.locator('[data-bar="join"]').first().evaluate((e) => e.click());
  await page.waitForSelector("[data-lobby]");
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  if (has("film")) {
    cdp.on("Page.screencastFrame", (f) => (frames.push({ t: f.metadata.timestamp, b: Buffer.from(f.data, "base64") }), void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {})));
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90 });
  }
  /** The parts of the night worth a clip: from when, till when. */
  const parts = [];
  let n = 0;
  const shot = async (name) => page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${name}.png`) });
  /** What's between what an answer wins and the nearest chip under it, in px: nothing stands on the words, however many are in. */
  const clear = async (when) => {
    const gaps = await page.evaluate(() => [...document.querySelectorAll("[data-table-side]")].flatMap((side) => {
      const words = side.querySelector("[data-mid-odds]");
      if (!words) return [];
      const r = document.createRange();
      r.selectNodeContents(words);
      const w = r.getBoundingClientRect();
      const chips = [...side.querySelectorAll("[data-side] svg")].map((e) => e.getBoundingClientRect()).filter((c) => c.width > 8 && c.left < w.right && c.right > w.left);
      return chips.length ? [Math.round(10 * (Math.min(...chips.map((c) => c.top)) - w.bottom)) / 10] : [];
    }));
    if (gaps.length) console.log(`${when}: ${gaps.join(" and ")} px under the words${Math.min(...gaps) < 1 ? "   TOO NEAR" : ""}`);
  };
  all[0].send({ k: "start", ...listOf(kept.facts, kept.averages, !has("old")) });
  if (slow > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
  const kind = arg("kind", "");
  for (const before = kind ? questionsOf(kept.facts, kept.averages, !has("old")).map((x) => x.q) : []; before.length; ) {
    await page.waitForSelector('[data-ask][data-phase="ask"]', { timeout: 120_000 });
    const id = await page.locator("[data-ask]").getAttribute("data-ask");
    if (before.find((q) => q.id === id)?.kind === kind) break;
    all[0].send({ k: "skip" });
    await page.waitForFunction((was) => document.querySelector("[data-ask]")?.dataset.ask !== was, id, { timeout: 60_000 });
    await page.waitForTimeout(700);
    all[0].send({ k: "skip" });
  }
  for (let k = 0; k < rounds; k++) {
    await page.waitForSelector('[data-ask][data-phase="ask"]', { timeout: 120_000 });
    const from = Date.now();
    parts.push([Date.now() / 1000 - 0.6, Infinity]);
    if (slow > 1) await page.evaluate(() => { window.__n = []; window.__on = true; let l = performance.now(); const f = (t) => { window.__n.push(t - l); l = t; if (window.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const id = await page.locator("[data-ask]").getAttribute("data-ask");
    const values = Object.keys(all[0].s.calls.find((c) => c.id === id).body.odds);
    const say = (p, i) => p.send({ k: "a", q: id, a: values[(i + k) % 3 === 0 ? values.length - 1 : i % 4 === 3 ? values.length - 1 : 0], b: [20, 40, 10, 15][i % 4] });
    all.slice(0, 2).forEach(say);
    await wait(900);
    if (slow <= 1) await shot(`ask-${k}`);
    await page.locator("[data-mid-answer]").nth(has("win") ? Math.max(0, values.indexOf(right(id))) : k % 2).click();
    if (slow <= 1) await wait(170), await shot(`tossed-${k}`);
    await wait(500);
    for (const [i, p] of all.entries()) if (i > 1) say(p, i), await wait(friends > 30 ? 15 : friends > 6 ? 120 : 450);
    const tap = (sel) => page.locator(sel).first().click({ timeout: 1_500 }).then(() => true, () => false);
    if (await page.locator("[data-pile-back]").count()) {
      // Ten's there with the answer: that back, and two twenties.
      await tap("[data-pile-back]");
      await wait(260);
      if (slow <= 1) await shot(`none-${k}`);
      await tap('[data-mid-size="20"]');
      await wait(260);
      await tap('[data-mid-size="20"]');
      await wait(360);
      if (slow <= 1) await shot(`two-twenties-${k}`);
      if (k === 1) await tap("[data-pile-back]");
    } else if (k !== 1) await tap('[data-mid-size="40"]');
    await wait(500);
    if (slow <= 1) await shot(`landed-${k}`), await clear(`landed ${k}`);
    await page.waitForSelector('[data-phase="closed"]', { timeout: 40_000 });
    await wait(500);
    if (slow <= 1) await shot(`shut-${k}`);
    await page.waitForSelector('[data-phase="closed"]', { state: "detached", timeout: 10_000 });
    parts.at(-1)[1] = Date.now() / 1000 + 0.6;
    await wait(1_500);
    if (slow <= 1) await shot(`riding-${k}`);
    // Hurried on, as whoever runs it can: what came of it is told on the way.
    await wait(2_500);
    if (!has("whole")) all[0].send({ k: "skip" });
    if (await page.waitForSelector(`[data-came-of]`, { timeout: 60_000 }).then(() => true, () => false)) {
      const at = Date.now();
      parts.push([at / 1000 - 0.7, at / 1000 + 5.6]);
      for (const [ms, name] of [[250, "back"], [700, "tag"], [1_150, "swept"], [1_900, "paid"], [2_350, "home"], [3_400, "row"], [4_900, "talk"]]) {
        await wait(Math.max(0, at + ms - Date.now()));
        if (slow <= 1) await shot(`${name}-${k}`);
      }
    } else console.log(`round ${k}: nothing was settled before the next one`);
    if (slow > 1) {
      const x = (await page.evaluate(() => ((window.__on = false), window.__n))).slice(1).sort((a, b) => a - b);
      console.log(`round ${k}, slowed ${slow} times, ${friends + 1} in it: ${x.length} frames in ${((Date.now() - from) / 1000).toFixed(0)} s; half under ${x[x.length >> 1].toFixed(1)} ms, 95 in 100 under ${x[Math.floor(x.length * 0.95)].toFixed(1)}, 99 under ${x[Math.floor(x.length * 0.99)].toFixed(1)}, longest ${x.at(-1).toFixed(0)}`);
    }
  }
  if (has("film")) {
    await cdp.send("Page.stopScreencast");
    const dir = path.join(process.env.LOCALAPPDATA, "ms-playwright"), at = fs.readdirSync(dir).filter((x) => /^ffmpeg-/.test(x)).sort().at(-1);
    const ffmpeg = path.join(dir, at, fs.readdirSync(path.join(dir, at)).find((x) => /^ffmpeg-/.test(x)));
    // At thirty a second: each moment has the last picture there was by then.
    const [a, z] = [frames[0].t, frames.at(-1).t], list = [];
    // (A question's coming, and its being paid; not the plays between.)
    for (let t = a, i = 0; t < z; t += 1 / 30) {
      if (!has("whole") && !parts.slice(-3).some(([x, y]) => t >= x && t <= y)) continue;
      while (i + 1 < frames.length && frames[i + 1].t <= t) i++; list.push(frames[i].b); }
    const x = spawnSync(ffmpeg, ["-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", "30", "-i", "pipe:0", "-y", "-an", "-pix_fmt", "yuv420p", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "34", "-deadline", "realtime", "-cpu-used", "6", "-row-mt", "1", "-threads", "4", path.join(out, "film.webm")], { input: Buffer.concat(list), maxBuffer: 1 << 29 });
    console.log(x.status === 0 ? `film: ${(z - a).toFixed(0)} s, ${frames.length} frames` : String(x.stderr));
  }
  if (o.errors.length) console.log(o.errors.filter((e) => !/ERR_FAILED/.test(e)).slice(0, 8).join("\n"));
  for (const p of all) p.ws?.close();
  await o.close();
  await site.close?.();
  await r.close(true);
  console.log(`stills: ${out}`);
  process.exit(0);
})().catch((e) => (console.error(e), process.exit(1)));
