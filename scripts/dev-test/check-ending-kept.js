// Dev-only check that a sport's watch along never tells how a game went to somebody who hasn't got there (note 1208; src/lib/sports/offered.ts): that it went to
// overtime, to a shoot-out or to the eleventh, or that the home team won without batting in the ninth. Recorded games are watched after they ended by somebody who
// keeps scores from herself (riley, as if live), a pair of each sport, one that ended on time and one that went on, on sport-live-fixture.js's stand-in league:
//   before   Watch from: the two games offer the same periods or innings, all of them to be picked, and nothing on the page says more were played
//   in       ten minutes or so in: nothing on the page, in its Plays or its Stats, says so
//   where    Your TV says: the two offer the same again
//   live     one that's in overtime now (--live): Watch live says nothing of it
// The rule by itself, and what's offered once somebody has got there: tests/sports-offered.test.js. The eleven-inning game is made (longer-game.js).
//
//   node scripts/dev-test/check-ending-kept.js [--only=nfl,mlb,nhl,live] [--width=412] [--height=760] [--shots=<dir>]
//
// Needs the dev server (BASE) running this checkout and a local database; the fixture's rows only, removed after. Never beside another check on that fixture.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { Pool } = require("pg");
const { open, BASE } = require("./browser");
const fixture = require("./new-fixture");
const live = require("./sport-live-fixture");
const tv = require("./sport-where");
const { extras } = require("./longer-game");

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? "").slice(k.length + 3) || d;
const ONLY = arg("only", "nfl,mlb,nhl,live").split(",");
const [W, H] = [Number(arg("width", "412")), Number(arg("height", "760"))];
const SHOTS = arg("shots", "");
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const file = (f) => require(path.join(__dirname, "..", "..", "tests", "fixtures", "espn", `${f}.json`));

// Each pair: the one that ended on time, and the one that didn't; `to`: the clock on the screen ten minutes in.
const GAMES = {
  nfl: { sport: "nfl", on: { summary: file("nfl-401872958") }, past: { summary: file("nfl-401873031") }, to: "900", more: /\bOT\b|over\s?time/i },
  nhl: { sport: "nhl", on: { summary: file("nhl-401892582") }, past: { summary: file("nhl-401892547") }, to: "1000", more: /\bOT\b|over\s?time|shoot-?out|\bSO\b/i },
  mlb: { sport: "mlb", on: { summary: file("mlb-401907924") }, past: { summary: extras(file("mlb-401907924"), 11) }, to: null, more: /\b1[01]th\b|extra inning/i },
};
let failed = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${String(detail).slice(0, 400)})` : ""}`);
  if (!ok) failed++;
};
const words = (p) => p.evaluate(() => document.body.innerText.replace(/\s*\n+\s*/g, " · "));
const around = (text, re) => (re.exec(text) ? text.slice(Math.max(0, re.exec(text).index - 60), re.exec(text).index + 60) : "");
const choices = (p, sel) => p.locator(sel).evaluateAll((els) => els.map((e) => `${e.textContent.trim()}${e.disabled ? " (can't)" : ""}`));

async function watch(pool, name, opts, { to, more, sport }, over) {
  const world = await live.up(pool, { sport, ...opts, ...over });
  const b = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width: W, height: H, headers: world.headers });
  const out = {};
  try {
    const p = b.page;
    const shot = (what) => (SHOTS ? p.screenshot({ path: path.join(SHOTS, `${name}-${what}-${W}.png`) }) : null);
    await p.request.post(`${BASE}/api/sports/recordings`, { data: { game: world.event, league: world.league, on: true }, headers: { origin: BASE, ...world.headers } });
    await p.goto(`${BASE}/league/${world.league}/schedule?page=live&league=${encodeURIComponent(world.league)}&event=${world.event}`, { waitUntil: "load" });
    await p.locator("[data-watch-from]").waitFor({ timeout: 60_000 });
    await p.waitForTimeout(1500);
    await shot("1-before");
    out.before = await choices(p, "[data-board] [role=radio]");
    let text = await words(p);
    check(!more.test(text), `${name}, before: nothing says it went on`, around(text, more));
    if (over.into !== undefined) {
      // On now: what "I'm watching live" says, and the page with it picked.
      const way = p.locator('[data-copy="live"]').first();
      out.other = await way.innerText();
      await way.click();
      await p.waitForTimeout(600);
      text = await words(p);
      check(!more.test(text), `${name}, live picked: nothing says it went on`, around(text, more));
      await shot("2-live");
      return out;
    }
    // In: from the start, then on to where ten minutes or so gets to.
    await p.locator('[data-play="watch-from"]').click();
    await p.locator('[data-sport-clock="synced"]').waitFor({ timeout: 20_000 });
    await tv.set(p, to ? { part: sport === "nhl" ? "1st" : "Q1", clock: to } : { part: "1st", half: "bottom", outs: 0 });
    await p.waitForTimeout(2500);
    await shot("3-in");
    text = await words(p);
    check(!more.test(text), `${name}, ten minutes in: nothing says it went on`, around(text, more));
    for (const door of ["stats", "plays"]) {
      await p.locator(`[data-sport-door="${door}"]`).click();
      await p.waitForTimeout(1200);
      text = await words(p);
      check(!more.test(text), `...nor its ${door}`, around(text, more));
      await shot(`4-${door}`);
    }
    await tv.open(p);
    out.where = await choices(p, "[data-board] [role=radio]");
    await shot("5-where");
    // (The stand-in league's players have no pictures at ESPN.)
    const errors = b.errors.filter((e) => !/headshots/.test(e));
    check(errors.length === 0, `${name}: no page errors`, errors.slice(0, 2).join(" | "));
    return out;
  } finally {
    await b.close();
    await live.down(pool, world);
  }
}

/** One game in a process of its own (the fixture's `down` closes the app's connections for good); what it was offered, for the pair to be compared. */
const KEPT = path.join(os.tmpdir(), `check-ending-kept-${process.ppid}.json`);
function one(name) {
  const out = path.join(os.tmpdir(), `check-ending-kept-${process.pid}.json`);
  const r = spawnSync(process.execPath, [__filename, ...process.argv.slice(2), `--one=${name}`], { stdio: "inherit" });
  const got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : null;
  fs.rmSync(out, { force: true });
  if (r.status || !got) failed++;
  return got ?? { before: [], where: ["nothing"], other: "" };
}
const ONES = {
  ...Object.fromEntries(Object.entries(GAMES).flatMap(([name, g]) => [[`${name}-on-time`, [g.on, g, { over: 30 }]], [`${name}-went-on`, [g.past, g, { over: 30 }]]])),
  get "nfl-in-overtime-now"() {
    const plays = GAMES.nfl.past.summary.drives.previous.flatMap((d) => d.plays ?? []).filter((x) => x.wallclock);
    const first = (n) => Math.min(...plays.filter((x) => x.period?.number === n).map((x) => Date.parse(x.wallclock)));
    return [GAMES.nfl.past, GAMES.nfl, { into: (first(5) - first(1)) / 60_000 + 3 }];
  },
};

(async () => {
  const name = arg("one", "");
  if (name) {
    const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
    fs.writeFileSync(KEPT, JSON.stringify(await watch(pool, name, ...ONES[name])));
    await pool.end();
    process.exit(failed ? 1 : 0);
  }
  for (const k of Object.keys(GAMES).filter((x) => ONLY.includes(x))) {
    const on = one(`${k}-on-time`);
    const past = one(`${k}-went-on`);
    check(on.before.join() === past.before.join() && !/can't/.test(past.before.join()), `${k}: Watch from offers the same of either (${past.before.join(" ")})`, `${on.before.join(" ")}, and ${past.before.join(" ")}`);
    check(on.where.join() === past.where.join(), `${k}: Your TV says offers the same of either (${past.where.join(", ")})`, `${on.where.join(", ")}, and ${past.where.join(", ")}`);
  }
  if (ONLY.includes("live")) {
    const got = one("nfl-in-overtime-now");
    check(/live/i.test(got.other) && !/OT\b|overtime|quarter|Q\d/i.test(got.other), `on now, in overtime: "${got.other.replace(/\s*\n\s*/g, ", ")}"`);
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
