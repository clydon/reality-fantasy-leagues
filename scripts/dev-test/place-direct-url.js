// Dev-only check: an own-pace viewer's place survives a new phone opening the watch along by its link (the NFL live test's bug 1,
// reproduced on the NBA live test, 2026-12-20: the view's stand-in live clock for a game first read as to come forgot the account's
// place, then saved the viewer as live, with nothing tapped). A fresh browser (a new phone: nothing kept on it) signs in as `--who`,
// opens /home?page=live&league=&event= straight, and for 40 s logs every write to /api/sports/places and the view's top line.
// Passes when no write forgets the place (place: null) or saves it live while the account's place was your own clock, and the view
// resumes that clock ("N min behind"; a paused clock, "Paused").
//
//   node scripts/dev-test/place-direct-url.js [--world=.ui-atlas/real-game/world.json] [--who=sam] [--secs=40] [--running]
//
// --running: first the account's place is set to an own clock running from an hour and ten minutes after the event's start, or with
// --behind=<minutes> that far behind live (the
// app's own route, POST /api/sports/places, as the watch along keeps it), whatever the world left (check-holder-moment.js leaves a
// paused one).
//
// Needs a world whose viewer has an own-pace place on its event (real-game-world.js, the viewer watched on a delay) and the app at
// BASE. Reads the account's place before and after; writes nothing itself (the app's own writes are what it checks). zt people only.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const { open, api, BASE } = require("./browser");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
const W = JSON.parse(fs.readFileSync(arg("world", ".ui-atlas/real-game/world.json"), "utf8"));
const WHO = arg("who", "sam");
const SECS = Number(arg("secs", 40));

(async () => {
  const me = await api({ user: W.people[WHO], pass: W.password });
  const placeOf = async () => ((await me.call("GET", "/api/sports/places")).body?.places ?? []).find((p) => p.game === String(W.event))?.place ?? null;
  if (process.argv.includes("--running")) {
    const wall = Date.now();
    // --behind=<minutes>: running that far behind live instead (the NHL test: sam's own clock put back after a run that lost it).
    const moment = arg("behind", "") ? wall - Number(arg("behind", "")) * 60_000 : Date.parse(W.ev.kickoff) + 70 * 60_000;
    const r = await me.call("POST", "/api/sports/places", {
      game: String(W.event),
      league: W.league,
      place: { wall, moment, words: null, mode: "synced", running: true },
      clock: { mode: "synced", at: moment, wall, running: true },
    });
    if (r.status !== 200) throw new Error(`places answered ${r.status}`);
  }
  const before = await placeOf();
  console.log("account's place before:", JSON.stringify(before));
  const { page: p, close } = await open({ user: W.people[WHO], pass: W.password, width: 390, height: 844 });
  const t0 = Date.now();
  const writes = [];
  p.on("request", (r) => {
    if (!r.url().includes("/api/sports/places") || r.method() !== "POST") return;
    const body = JSON.parse(r.postData() || "{}");
    writes.push(body.place);
    console.log(`+${((Date.now() - t0) / 1000).toFixed(1)}s POST place ${JSON.stringify(body.place)}`);
  });
  await p.goto(`${BASE}/home?page=live&league=${encodeURIComponent(W.league)}&event=${W.event}`, { waitUntil: "load" });
  let top = "";
  for (const s of [5, 15, SECS]) {
    await p.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0)));
    top = await p.evaluate(() => (document.querySelector("[data-sport-live-top], [data-sport-moment]")?.innerText || document.body.innerText).replace(/\s+/g, " ").slice(0, 120));
    console.log(`@${s}s view: ${top}`);
  }
  await close();
  const after = await placeOf();
  console.log("account's place after:", JSON.stringify(after));
  const own = before?.mode === "synced";
  const bad = own ? writes.filter((w) => w === null || w?.mode === "live") : [];
  const resumed = !own || (before.running === false ? /Paused/.test(top) : /behind/.test(top));
  console.log(bad.length || !resumed ? `FAIL: ${bad.length} write(s) forgot or went live; resumed: ${resumed}` : "PASS: the place kept, the clock resumed");
  process.exit(bad.length || !resumed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
