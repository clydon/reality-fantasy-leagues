// Dev-only: a film of one watch along over one stretch of its night, for a story that puts two beside each other (today's code and the
// new, the same minute): recorded from a moment on, so the two line up. A finger's taps show as a dot.
//
//   node scripts/dev-test/watch-along-film.js --name=show-new --from=44:30 --for=75 [--game] [--height=844] [--out=.ui-atlas/film]
//        [--taps="6:[data-wa-chip=cast] 12:[data-wa-chip=tonight]"]   seconds after --from, and what's tapped (a selector with no spaces)
//        [--amount=off|few|all] [--here]   --here: a game's couch has it open too (their polls, every 5 s)
//        [--stills=0,20,40]                frames beside the film, at those seconds
//
// Writes <out>/<name>.webm and <out>/<name>.json: { start: the film's second at --from, seconds, width, height }. --from: a show's clock
// ("44:30"), or with --game seconds from the replay's moment ("-20"; watch-along-game.js says when it is). On watch-along-world.js
// (up, or again) or watch-along-game.js, still running; the dev server (BASE) on whichever code is being filmed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, api, BASE } = require("./browser");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/film"));
const NAME = opt("name", "film");
const GAME = args.includes("--game");
const SECONDS = Number(opt("for", "60"));
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const w = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "watch-along-2", GAME ? "game.json" : "show.json"), "utf8"));
  const headers = GAME ? w.headers : { "x-gys-reddit": w.url };
  const height = Number(opt("height", "844"));
  let beats = null;
  if (GAME && args.includes("--here")) {
    const couch = [];
    for (const who of ["riley", "jordan", "sam"]) couch.push(await api({ user: `zt_nd_${who}`, pass: "zt-pass-12345", headers }));
    const beat = () => Promise.all(couch.map((c) => c.call("GET", `/api/sports/league/chat?${new URLSearchParams({ league: w.league, couch: w.couchId, on: w.event })}`).catch(() => null)));
    await beat();
    beats = setInterval(beat, 5000);
  }
  const b = await open({ user: "zt_nd_alex", pass: "zt-pass-12345", width: 390, height, headers, video: OUT });
  const born = Date.now();
  const p = b.page;
  try {
    await p.context().addInitScript((amount) => {
      if (amount) localStorage.setItem("gys-reddit-amount", amount);
    }, opt("amount", null));
    await p.goto(BASE + (GAME ? w.url : `/show/${w.seasonId}/tonight?page=watch&ep=${w.episode}`), { waitUntil: "load", timeout: 120000 });
    if (!GAME) await p.getByRole("button", { name: /live/i }).first().click({ timeout: 60000 });
    else {
      // (Its score's held until you say.)
      const jump = p.getByRole("button", { name: /jump to live/i }).first();
      await jump.or(p.locator("[data-sport-top] [data-wa-overview]")).first().waitFor({ timeout: 60000 });
      if (await jump.count()) await jump.click();
      await p.getByRole("button", { name: /show it/i }).first().click({ timeout: 8000 }).catch(() => {});
    }
    await p.locator(":is([data-sport-chat],[data-watch-chat],[data-talk])").first().waitFor({ timeout: 90000 });
    // To the moment.
    if (GAME) await wait(w.moment + Number(opt("from", "0")) * 1000 - Date.now());
    else {
      const [m, s] = opt("from", "44:30").split(":").map(Number);
      const clock = () => p.evaluate(() => Number(document.querySelector("[data-watch-clock]")?.getAttribute("data-watch-clock")));
      if ((await clock()) > m * 60 + s) throw new Error(`Past ${m}:${s} already: watch-along-world.js again`);
      while ((await clock()) < m * 60 + s) await wait(100);
    }
    const t0 = Date.now();
    const acts = [
      ...opt("taps", "").split(" ").filter(Boolean).map((x) => ({ at: Number(x.slice(0, x.indexOf(":"))), sel: x.slice(x.indexOf(":") + 1) })),
      ...opt("stills", "").split(",").filter(Boolean).map((x) => ({ at: Number(x), still: true })),
    ].sort((a, c) => a.at - c.at);
    for (const a of acts) {
      await wait(t0 + a.at * 1000 - Date.now());
      if (a.still) {
        await p.screenshot({ path: path.join(OUT, `${NAME}-${a.at}.png`) });
        continue;
      }
      const el = p.locator(a.sel).first();
      const r = await el.boundingBox().catch(() => null);
      if (!r) {
        console.log(`nothing to tap at ${a.at}: ${a.sel}`);
        continue;
      }
      await p.evaluate(([x, y]) => {
        const d = document.createElement("i");
        d.style.cssText = `position:fixed;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid rgba(255,255,255,.8);z-index:99999;pointer-events:none`;
        document.body.appendChild(d);
        d.animate([{ transform: "scale(.5)", opacity: 0 }, { transform: "scale(1)", opacity: 1, offset: 0.3 }, { transform: "scale(1.25)", opacity: 0 }], { duration: 700 }).onfinish = () => d.remove();
      }, [r.x + r.width / 2, r.y + r.height / 2]);
      await wait(180);
      await el.click();
    }
    await wait(t0 + SECONDS * 1000 - Date.now());
    fs.writeFileSync(path.join(OUT, `${NAME}.json`), JSON.stringify({ start: (t0 - born) / 1000, seconds: SECONDS, width: 390, height }));
  } finally {
    clearInterval(beats);
    const v = p.video();
    await b.close();
    // (Windows can hold it a moment after the browser's gone.)
    for (let i = 0; ; i++) {
      try {
        fs.renameSync(await v.path(), path.join(OUT, `${NAME}.webm`));
        break;
      } catch (e) {
        if (i > 9) throw e;
        await wait(1000);
      }
    }
  }
  console.log(`${NAME}: ${fs.readFileSync(path.join(OUT, `${NAME}.json`), "utf8")}`);
  process.exit(0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
