// Dev-only check and frames of "Which way out counts" (docs/PLAN-at-risk.md part 1) on the real app, at a phone's size: new-fixture.js's
// couch on its ZT Traitors season (results through Episode 3, Episode 4 next).
//   - Start a game as alex: the prediction sheet asks "Who's murdered?" and "Who's banished?" apart; one of its questions, and the
//     Survival pool's setup, have the choice; the pool set to Banished says so over Start. On ZT Survivor there's no choice at all.
//   - Two pools start from Episode 4, one counting banishments and one counting any way out. alex picks the same person in both;
//     Episode 4 murders them and banishes someone else. Revealed: right and "Safe" in the first, wrong in the second.
//
//   A dev server (its AI keys blanked: nothing here asks our AI), then:
//   BASE=http://localhost:3011 node scripts/dev-test/check-ways-out.js [--out=.ui-atlas/stories/ways-out] [--width=390] [--keep]
//     [--before]   only the sheet's and the pool's first frames, nothing checked: run on the code without the setting, for a story's before
//
// Brings new-fixture.js up and takes it down (--keep leaves it); zt rows only; refuses a non-local database. Never two checks on
// new-fixture's couch at once. Prints PASS/FAIL; its frames are <out>/<n>-<what>.jpg.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open, tapStage } = require("./browser");
const fixture = require("./new-fixture");
const jiti = require("jiti")(__filename, {
  alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db"), "next/server": path.join(__dirname, "next-after-stub.js") },
});

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-ways-out runs against a local database only");
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/stories/ways-out"));
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail !== undefined ? `\n      ${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 700)}` : ""}`);
}
const pool_ = (from, ways) => ({ spec: 1, preset: "survival-pool", span: { from, to: null }, ...(ways ? { score: { by: "survive", means: "staysIn", points: 1, ways } } : {}) });

(async () => {
  const pool = new Pool({ connectionString: DB });
  const made = [];
  let b = null;
  try {
    const fx = await fixture.up(pool);
    const sid = fx.traitorsSeasonId;
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 3", [fx.users.alex, sid]);
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width: Number(opt("width", 390)) });
    const p = b.page;
    const wait = (ms) => p.waitForTimeout(ms);
    const shot = async (id) => {
      await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
      await wait(500);
      await p.screenshot({ path: path.join(OUT, `${id}.jpg`), type: "jpeg", quality: 86 });
    };
    const tap = async (sel) => {
      const el = p.locator(sel).first();
      await el.waitFor({ timeout: 20000 });
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await el.click();
      await wait(600);
    };
    const gallery = async (season, base) => {
      await p.goto(`${b.BASE}/show/${season}/games`, { waitUntil: "domcontentloaded" });
      const start = p.locator("[data-start-row], [data-play-start]").first();
      await start.waitFor({ timeout: 90000 });
      await wait(1200);
      await start.click();
      await p.locator("[data-gallery=gallery]").waitFor({ timeout: 90000 });
      await wait(1300);
      await tap(`[data-gallery-base="${base}"], [data-gallery-lead="${base}"]`);
      await p.locator("[data-gallery=base]").waitFor({ timeout: 20000 });
      await wait(700);
    };
    const dialog = () => p.locator('[role="dialog"]:visible').last().innerText();

    if (args.includes("--before")) {
      await gallery(sid, "sheet");
      await shot("before-sheet");
      await gallery(sid, "pool");
      await shot("before-pool");
      return;
    }
    await gallery(sid, "sheet");
    let words = await dialog();
    check(/who's murdered\?/i.test(words) && /who's banished\?/i.test(words) && !/who goes home\?/i.test(words), "the prediction sheet asks them apart", words);
    await shot("1-sheet");
    await tap('[data-setup-q="1"]');
    words = await dialog();
    check(/which way out counts/i.test(words), "one of its questions has the choice", words);
    await shot("2-question");

    await gallery(sid, "pool");
    words = await dialog();
    check(/which way out counts/i.test(words) && /murdered/i.test(words) && /banished/i.test(words), "the Survival pool's setup has the choice", words);
    await p.locator('[data-control="ways"]').first().scrollIntoViewIfNeeded().catch(() => {});
    await shot("3-pool-any");
    await tap('[data-control="ways"] [data-option="roundTable"], [data-setup-seg="ways"] [data-option="roundTable"]');
    await shot("4-pool-banished");
    await gallery(fx.seasonId, "pool");
    check(!/which way out counts/i.test(await dialog()), "Survivor's pool has no choice to make");

    const start = async (name, ways) => {
      const r = await alex.call("POST", `/api/seasons/${sid}/start?couch=${fx.couchId}`, { spec: pool_(4, ways), name, tell: false, pace: "live", another: true });
      check(r.status === 200 && !!r.body.leagueId, `${name} starts`, r.body);
      if (r.body?.leagueId) made.push(r.body.leagueId);
      return r.body?.leagueId;
    };
    const banishOnly = await start("ZT Banished", ["Banished"]);
    const anyWay = await start("ZT Any way", null);
    if (!banishOnly || !anyWay) throw new Error("no pools to check");
    const stateOf = async (id) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0].state;
    const gone = { murdered: "Dev Rao", banished: "Eli Park" };
    for (const id of [banishOnly, anyWay]) {
      const st = await stateOf(id);
      const ep = st.episodes.find((e) => e.number === 4);
      const c = st.castaways.find((x) => x.name === gone.murdered);
      const me = st.players.find((x) => !x.automated);
      const r = await alex.call("PUT", `/api/leagues/${id}/episodes/${ep.id}/picks`, { playerId: me.id, castawayId: c.id });
      check(r.status === 200, `alex picks ${gone.murdered}`, r);
    }
    await p.goto(`${b.BASE}/show/${sid}/game/${banishOnly}`, { waitUntil: "domcontentloaded" });
    await wait(5000);
    console.log(`info  the game's page: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 420)}`);
    await shot("5-game-before");

    // Episode 4 airs: the season moved back four days, its results in.
    await pool.query("UPDATE show_seasons SET premiere_date = premiere_date - 4 WHERE id = $1", [sid]);
    for (const [how, name] of [["Murdered", gone.murdered], ["Banished", gone.banished]])
      await pool.query(
        `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, post_merge)
         VALUES ($1, 4, 'elimination', $2, $3, '', 'accepted', true, now(), false)`,
        [sid, name, how]
      );
    await jiti("../../src/lib/server/season-decisions.ts").syncSeasonLeagues(sid, null);
    // Revealed the way a person does: the reveal's own address, then tapped through, its words read off the overlay.
    await p.goto(`${b.BASE}/show/${sid}/tonight?page=reveal&ep=4`, { waitUntil: "domcontentloaded" });
    // A link asks first (every Reveal asks, BACKLOG 524): Yes, show me.
    await p.locator("[data-watched-yes]").first().click({ timeout: 30000 });
    const overlay = async () => {
      const d = p.locator('[role="dialog"]:visible').last();
      return (await d.count()) ? (await d.innerText().catch(() => "")).replace(/\s+/g, " ") : "";
    };
    for (let i = 0; i < 20 && !(await overlay()); i++) await wait(500);
    let beats = "";
    let safe = false;
    let tag = "";
    const safeTag = () => /\bsafe\b/i.test(tag.replace(/your pick is safe/i, "")) && !/went home/i.test(tag);
    for (let i = 0; i < 30 && (await overlay()); i++) {
      const now = await overlay();
      beats += ` | ${now.slice(0, 220)}`;
      // (On the pool's own slide, which has the pick's plate: Your night's line says it too.)
      if (!safe && /your pick is safe/i.test(now) && (await p.locator('[data-pool-pick="Dev"]').count())) {
        await wait(1200);
        await shot("6-reveal-safe");
        safe = true;
        tag = await p.locator('[data-pool-pick="Dev"]').first().innerText().catch(() => "");
      }
      const stage = p.locator('[aria-label="The reveal"] [data-stage]').first(); // "Tap anywhere to go on"
      if (await stage.count()) await tapStage(stage).catch(() => {});
      await wait(1300);
    }
    check(/your pick is safe/i.test(beats) && /Murdered, which doesn.t count here/i.test(beats) && !/went home DEV[^|]*ZT BANISHED/i.test(beats), "the reveal says the pick is safe, and why", beats.slice(0, 1500));
    check(await safeTag(), "its plate says Safe");
    const r = await alex.call("POST", `/api/seasons/${sid}/reveal`, { episode: 4, couch: fx.couchId });
    check(r.status === 200 || r.status === 409, "Episode 4 is revealed", r.body);
    const S = require("../../src/lib/game/state-logic.js");
    const rowOf = async (id) => {
      const st = await stateOf(id);
      return S.pickEmHistory(st, st.players.find((x) => !x.automated).id).rows.find((x) => x.episode === 4);
    };
    const a = await rowOf(banishOnly);
    check(a?.correct === true && a.leftAnyway === "Murdered", "counting banishments: the murdered pick is right", a);
    const c = await rowOf(anyWay);
    check(c?.correct === false, "counting any way out: the same pick is wrong", c);
    await p.goto(`${b.BASE}/show/${sid}/game/${banishOnly}`, { waitUntil: "domcontentloaded" });
    await wait(6000);
    words = await p.evaluate(() => document.body.innerText);
    console.log(`info  the game's page, revealed: ${words.replace(/\s+/g, " ").slice(0, 500)}`);
    check(!/Dev (Rao )?survived/i.test(words), "nothing says a murdered pick survived", words.slice(0, 600));
    await shot("7-game-after");
    await p.goto(`${b.BASE}/show/${sid}/tonight`, { waitUntil: "domcontentloaded" });
    await wait(5000);
    await shot("8-tonight-after");
    console.log(`info  Tonight: ${(await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 600)}`);
  } catch (e) {
    failures++;
    console.error("ERROR", e);
  } finally {
    if (b) await b.close();
    if (!args.includes("--keep")) {
      if (made.length) await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [made]);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : `\nALL PASS · frames in ${OUT}`);
  process.exit(failures ? 1 : 0);
})();
