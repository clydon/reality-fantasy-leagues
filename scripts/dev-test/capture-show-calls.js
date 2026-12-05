// Dev-only shots of show calls (BACKLOG 335; docs/PLAN-show-calls.md, "More calls"): Make a game's chips and the new kinds' setups
// in the live view, and a call of each kind made, answered and decided (Tonight's Calls on Ep 6, once alex has seen it). On
// new-fixture's couch ("ZT Survivor 51": alex, riley, jordan), its rulebook made, Episode 6 aired three days ago (research's word is
// final). The calls, answers and results are made through the real routes: an over/under on idols played (Over the moment the
// second is scored), one on idols found (Under at the end, then research's count corrects it), who's chosen to join the reward
// (two right), who gets more votes at Tribal of two (decided when the out is scored), your own question with typed answers (the
// couch says) and one answered with faces. Everything put back after (calls, results, watch rows, alex's mark, the air time).
// Research's results on Episodes 1 to 5 get idols found twice an episode and played 1.4 times (new-fixture's oftenIdols), so
// those counts clear the review's rule 1 (a line of 1.5 or more) the way a real season's do; the shots include Call it's All list.
//
//   node scripts/dev-test/capture-show-calls.js [--width=390] [--out=<dir>] [--only=menu,cards | --only=before]
// (before: only the sheet's For now and Call it, named before-*, for a checkout from before BACKLOG 335.)
//
// Needs the dev server (BASE, default http://localhost:3000) on this checkout and the local database. Prints the shots' folder.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");
const CallRun = require("../../db/show-call-research.js");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const W = Number(arg("width", "390"));
const OUT = arg("out", path.join(os.tmpdir(), "show-calls-shots"));
const ONLY = arg("only", "menu,cards").split(",");
const MIN = 60_000;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("capture-show-calls runs against a local database only");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const alexId = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [fixture.username("alex")])).rows[0].id;
  const { rows: mark } = await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [alexId, sid]);
  const tidy = async () => {
    await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
    await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
    await pool.query("DELETE FROM watch_sessions WHERE season_id = $1", [sid]);
  };
  const shots = [];
  const snap = async (p, name, el) => {
    const file = path.join(OUT, `${name}-${W}.png`);
    if (el) await el.screenshot({ path: file });
    else await p.screenshot({ path: file });
    shots.push(file);
  };
  try {
    await tidy();
    await ensureSeasonRulebook(pool, sid);
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::date - 38, air_time = ((now() AT TIME ZONE air_tz) - interval '45 minutes')::time WHERE id = $1`,
      [sid]
    );
    const as = {};
    for (const who of ["alex", "riley", "jordan"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    const base = `/api/seasons/${sid}/watch/6/calls`;
    const make = async (who, body) => (await as[who].call("POST", `${base}?couch=${couch}`, body)).body.id;
    const act = (who, id, body) => as[who].call("POST", `${base}/${id}?couch=${couch}`, body);
    const score = (who, body) => as[who].call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { mode: "stream", ...body });
    const age = (id) => pool.query("UPDATE show_calls SET created_at = now() - interval '15 seconds' WHERE id = $1", [id]);
    // A season where idols turn up most episodes (research's results, before Episode 6).
    await fixture.oftenIdols(pool, sid);
    const ppl = (await as.alex.call("GET", `${base}?couch=${couch}&at=${25 * MIN}`)).body.people;

    if (ONLY.includes("menu") || ONLY.includes("before")) {
      const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
      try {
        const p = b.page;
        await p.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=6`, { waitUntil: "load" });
        await p.waitForTimeout(2500);
        const start = p.locator("[data-watch-start] [data-start]").first();
        if (await start.isVisible().catch(() => false)) {
          await start.click();
          await p.waitForTimeout(11000);
        }
        await p.locator("[data-call-game]").click({ timeout: 10000 });
        await p.waitForTimeout(2000);
        for (const chip of ONLY.includes("before") ? ["now", "calls"] : ["now", "calls", "ou", "h2h"]) {
          await p.locator(`[data-call-chip="${chip}"]`).click({ timeout: 6000 });
          await p.waitForTimeout(600);
          await snap(p, `${ONLY.includes("before") ? "before" : "menu"}-${chip}`);
        }
        // A chip with more than four: its All list (the review's rule 4), then back.
        if (!ONLY.includes("before")) {
          await p.locator('[data-call-chip="calls"]').click();
          const all = p.locator('[data-call-all-open="calls"]');
          if (await all.isVisible().catch(() => false)) {
            await all.scrollIntoViewIfNeeded();
            await snap(p, "menu-calls-tile");
            await all.click();
            await p.waitForTimeout(600);
            await snap(p, "menu-calls-all");
            await p.getByRole("button", { name: "Back" }).first().click();
          }
        }
        if (!ONLY.includes("before")) {
        await p.locator('[data-call-chip="ou"]').click();
        await p.locator('[data-call-square="ou:advantagesPlayed"] button').first().click({ timeout: 6000 });
        await p.waitForTimeout(700);
        await p.locator('[aria-label="Raise the line"]').click();
        await snap(p, "setup-ou");
        await p.getByRole("button", { name: "Back" }).first().click();
        await p.locator('[data-call-chip="h2h"]').click();
        await p.locator('[data-call-square^="h2h:"] button').first().click({ timeout: 6000 });
        await p.waitForTimeout(700);
        await snap(p, "setup-h2h-empty");
        for (const i of [1, 6]) await p.locator("[data-call-pick-two] [data-call-pick]").nth(i).click();
        await p.waitForTimeout(400);
        await p.locator("[data-call-setup] [data-call-answer]").first().scrollIntoViewIfNeeded();
        await snap(p, "setup-h2h-two");
        await p.getByRole("button", { name: "Back" }).first().click();
        await p.locator('[data-call-chip="calls"]').click();
        await p.locator('[data-call-square="who:chosenForReward"] button').first().click({ timeout: 6000 });
        await p.waitForTimeout(700);
        await snap(p, "setup-who");
        await p.getByRole("button", { name: "Back" }).first().click();
        await p.locator('[data-call-chip="own"]').click();
        await p.locator('[data-call-square="own"] button').click({ timeout: 6000 });
        await p.locator("[data-call-question]").fill("Who cries first");
        await p.locator('[data-call-own-kind="choices"]').click();
        await p.locator('[data-call-choice="0"]').fill(ppl[3].split(" ")[0]);
        await p.locator('[data-call-choice="1"]').fill(ppl[8].split(" ")[0]);
        await p.locator('[data-call-choice="1"]').blur();
        await p.waitForTimeout(400);
        await snap(p, "setup-own");
        }
      } finally {
        await b.close();
      }
      await tidy();
    }

    if (ONLY.includes("cards")) {
      // Made, answered (alex, riley, jordan and a computer player), decided by what the couch scores; research's count on one.
      const idols = await make("alex", { offer: "ou:advantagesPlayed", at: 33 * MIN, line: 1.5, answer: "Over 1.5", bots: 1 });
      const found = await make("riley", { offer: "ou:advantagesGot", at: 33 * MIN, line: 1.5, answer: "Over 1.5" });
      const chosen = await make("riley", { offer: "who:chosenForReward", at: 25 * MIN, answer: ppl[4] });
      const votes = await make("jordan", { offer: "h2h:votes:tribalCouncil", at: 25 * MIN, pair: [ppl[0], ppl[1]], answer: ppl[1] });
      const own = await make("riley", { offer: "own", at: 26 * MIN, question: "Who cries first", choices: [ppl[3].split(" ")[0], ppl[8].split(" ")[0], "Nobody"], answer: "Nobody" });
      for (const id of [idols, found, chosen, votes, own]) await age(id);
      await act("riley", idols, { answer: "Under 1.5", at: 33 * MIN + 20_000 });
      await act("alex", found, { answer: "Under 1.5", at: 33 * MIN + 20_000 });
      await act("alex", chosen, { answer: ppl[5], at: 25 * MIN + 20_000 });
      await act("jordan", chosen, { answer: ppl[6], at: 25 * MIN + 20_000 });
      await act("alex", votes, { answer: ppl[0], at: 25 * MIN + 20_000 });
      await act("alex", own, { answer: ppl[3].split(" ")[0], at: 26 * MIN + 20_000 });
      await score("riley", { entry: "chosenForReward", people: [ppl[4]], at: 31 * MIN });
      await score("alex", { entry: "chosenForReward", people: [ppl[5]], at: 31 * MIN + 30_000 });
      await score("riley", { entry: "tribalCouncil", people: [ppl[1]], votes: 2, at: 39 * MIN });
      await score("riley", { entry: "tribalCouncil", people: [ppl[0]], votes: 5, at: 39 * MIN + 30_000 });
      await score("riley", { entry: "tribalCouncil", out: true, people: [ppl[0]], at: 40 * MIN });
      await score("alex", { entry: "advantagesPlayed", people: [ppl[2]], at: 35 * MIN });
      await score("jordan", { entry: "advantagesPlayed", people: [ppl[3]], at: 37 * MIN });
      await act("riley", own, { said: ppl[3].split(" ")[0], at: 42 * MIN });
      // Research's count on the idols found (nobody scored one): 2, so Over 1.5, quietly.
      const asked = await CallRun.aboutCalls(pool, sid, 6);
      const q = asked.calls.find((x) => x.ids.includes(found));
      if (q) await CallRun.storeCalls(pool, asked.calls, CallRun.parseCallsAnswer(JSON.stringify({ calls: { [q.key]: { count: 2, shown: "yes", sure: "high" } } }), asked.calls, asked.cast).words);
      await pool.query("UPDATE show_follows SET seen_through = 6 WHERE user_id = $1 AND season_id = $2", [alexId, sid]);
      const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: W, height: 844 });
      try {
        const p = b.page;
        await p.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load" });
        await p.locator("[data-calls-after]").waitFor({ timeout: 20000 });
        await p.locator("[data-calls-after]").scrollIntoViewIfNeeded();
        await p.waitForTimeout(1500);
        const cards = p.locator("[data-calls-after] [data-show-call]");
        const ids = { [idols]: "card-ou-over", [found]: "card-ou-research", [chosen]: "card-who", [votes]: "card-h2h", [own]: "card-own" };
        for (let i = 0; i < (await cards.count()); i++) {
          const el = cards.nth(i);
          const id = await el.getAttribute("data-show-call");
          // Centred first: the tab bar sits over the page's foot.
          if (ids[id]) await el.evaluate((e) => e.scrollIntoView({ block: "center" })).then(() => p.waitForTimeout(300)).then(() => snap(p, ids[id], el));
        }
        await snap(p, "calls-after-tally", p.locator("[data-calls-after]"));
      } finally {
        await b.close();
      }
    }
  } finally {
    await tidy();
    await fixture.oftenIdols.undo(pool, sid);
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [alexId, sid, mark[0]?.seen_through ?? null]);
    if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    await fixture.down(pool);
    await pool.end();
  }
  console.log(shots.join("\n"));
  console.log(OUT);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
