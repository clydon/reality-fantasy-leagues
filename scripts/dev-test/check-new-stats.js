// Dev-only check for the cast explorer and stats (docs/PLAN-new-design.md step 3), against the dev server, on
// new-fixture.js (a zt Survivor 51 whose accepted results are its lineup league's, and a zt Traitors whose cast
// carries the faction as its tribe):
//   - GET /api/seasons/[id]/stats: every count is the season's accepted results up to where you are (the database's
//     own rows, counted here), points match the couch's Weekly Lineup (/games' cast points), a range counts only its
//     episodes and is clamped to where you are, the stats are named from the rulebook (Points first);
//   - the guard: sam (on 3 of 5) gets nothing past Episode 3; riley (on 2 of the Traitors) gets no groups (the faction
//     is a secret role, never a filter), no role and no role-revealing result for anyone still in, a role for
//     someone banished; jordan (on 4, privately) sees through 3; casey (not following) nothing; a couch you're not on
//     is refused; a show you don't play has each episode's who went home and what happened; a result accepted since
//     is counted on the next read;
//   - Castaways at 390 as alex (docs/PLAN-every-stat.md): Faces by tribe (and Out), a face opens their page, whose story is the castaway's
//     sheet, an episode a row; Stats, whose stat ranks everyone by the results counted above, by episode a column each; who and when;
//     an older ?rank= link opens the stat;
//   - Tonight's stats: the stat of the week and a board's person open that stat's page, with the same number; All N stats, Castaways' Stats;
//   - the hub's By the numbers: a row opens that show's stat, back returns to By the numbers; the couch accolades beside them;
//   - sam's nights stop at 3; riley's Traitors: Still in / Out, a role on the banished, nobody's who's still in;
//   - nothing wider than the screen, no page errors.
// Screenshots of each go to <outDir>.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-new-stats.js <outDir> [--width=390] [--keep]
//
// Castaways' own pages by use: check-every-stat-pages.js; their numbers on real seasons: check-every-stat.js.
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt-nd rows only; refuses a non-local
// database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-new-stats runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-new-stats.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** Each castaway's recorded events in Episodes from..to, from the season's accepted rows: name -> type -> n. */
async function countsFromDb(pool, seasonId, from, to) {
  const { rows } = await pool.query(
    `SELECT castaway_name AS name, event_type AS type, count(*)::int AS n FROM season_decisions
      WHERE season_id = $1 AND status = 'accepted' AND kind = 'event' AND episode_number BETWEEN $2 AND $3 GROUP BY 1, 2`,
    [seasonId, from, to]
  );
  const by = new Map();
  for (const r of rows) by.set(r.name, { ...(by.get(r.name) || {}), [r.type]: r.n });
  return by;
}

const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const tid = fx.traitorsSeasonId;
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'`);
    await pool.query(`INSERT INTO user_settings (user_id, ui) VALUES ($1, 'new'), ($2, 'new'), ($3, 'new') ON CONFLICT (user_id) DO UPDATE SET ui = 'new'`, [
      fx.users.alex, fx.users.sam, fx.users.riley,
    ]);
    const as = {};
    for (const who of ["alex", "sam", "riley", "jordan", "casey"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    const stats = async (who, season, q = "") => as[who].call("GET", `/api/seasons/${season}/stats${q}`);

    // ---- the counts, against the database ----
    const { status, body: a } = await stats("alex", sid, `?couch=${fx.couchId}`);
    check(status === 200 && a.through === 5 && a.from === 1 && a.to === 5, "alex: counted through Episode 5, all of it", `${status} ${a && a.through}`);
    check(a.stats[0].key === "points" && a.stats.some((s) => s.name === "Voted with the majority") && a.stats.every((s) => s.name && !/^[a-z]+[A-Z]/.test(s.name)), "the stats by their full names from the rulebook, Points first", a.stats.map((s) => s.name).join(" | "));
    check(a.groups.map((g) => g.name).join() === "Toka,Savu,Dina" && a.groupWord === "tribe" && !a.roles, "groups: the three tribes people are on now", JSON.stringify(a.groups));
    const db5 = await countsFromDb(pool, sid, 1, 5);
    const wrong = a.cast.filter((c) => !same(c.counts, db5.get(c.name) || {}));
    check(wrong.length === 0, "every count is the season's accepted results through 5", wrong.slice(0, 2).map((c) => `${c.name} ${JSON.stringify(c.counts)} vs ${JSON.stringify(db5.get(c.name))}`).join("; "));
    const outs = (await pool.query(`SELECT castaway_name AS name, episode_number AS n FROM season_decisions WHERE season_id = $1 AND kind = 'elimination'`, [sid])).rows;
    check(outs.every((o) => a.cast.find((c) => c.name === o.name)?.out === o.n), "who's out, and when, is the season's eliminations");
    const lineup = (await as.alex.call("GET", `/api/seasons/${sid}/games?couch=${fx.couchId}`)).body.games.find((g) => g.gameType === "active-roster");
    const off = lineup.cast.filter((c) => Math.abs((a.cast.find((x) => x.name === c.name)?.points ?? NaN) - c.points) > 0.001);
    check(a.pointsFrom === "Lineup League" && off.length === 0, "points are the couch's Weekly Lineup's (/games' cast points)", off.slice(0, 2).map((c) => `${c.name} ${c.points}`).join("; "));
    check(a.featured.length >= 3 && a.featured.every((k) => a.stats.some((s) => s.key === k)) && a.patterns.length >= 1, "a stat of the week, two more, and patterns", JSON.stringify(a.featured.slice(0, 3)));

    const r = (await stats("alex", sid, `?couch=${fx.couchId}&from=2&to=3`)).body;
    const db23 = await countsFromDb(pool, sid, 2, 3);
    check(r.from === 2 && r.to === 3 && r.cast.every((c) => same(c.counts, db23.get(c.name) || {}) && c.perEp.length === 2), "Episodes 2–3: only their results, a column each", `${r.from}-${r.to}`);
    const clamped = (await stats("alex", sid, "?from=0&to=99")).body;
    check(clamped.from === 1 && clamped.to === 5, "a range past where you are is clamped to it", `${clamped.from}-${clamped.to}`);

    // ---- the guard ----
    const s = (await stats("sam", sid)).body;
    const db3 = await countsFromDb(pool, sid, 1, 3);
    check(s.through === 3 && s.seenThrough === 3 && s.cast.every((c) => (c.out === null || c.out <= 3) && same(c.counts, db3.get(c.name) || {})), "sam (on 3): nothing past Episode 3", `through ${s.through}`);
    check((await stats("sam", sid, "?from=4&to=5")).body.to === 3, "sam asking for Episodes 4–5 gets 3");
    const t = (await stats("riley", tid)).body;
    const still = t.cast.filter((c) => c.out === null);
    const hana = t.cast.find((c) => c.name === "Hana Kim");
    const ivo = t.cast.find((c) => c.name === "Ivo Petrov");
    check(t.through === 2 && t.groups.length === 0 && t.roles && still.every((c) => c.group === null && c.start === null), "riley (Traitors, on 2): no groups, the faction is a secret role", JSON.stringify(t.groups));
    check(!JSON.stringify(still).includes("Traitor") && !hana.counts.turnedOnTraitor && !t.stats.some((x) => x.key === "turnedOnTraitor"), "nobody still in has a role, or a result that gives one away", JSON.stringify(hana));
    check(ivo.out === 2 && ivo.role === "Traitor" && t.cast.find((c) => c.name === "Bea Lund").role === "Faithful", "someone who's left has their role", JSON.stringify(ivo));
    check(t.cast.find((c) => c.name === "Cal Ortiz").out === null && !t.cast.find((c) => c.name === "Eli Park").counts.shieldWon, "nothing from Episode 3 (Cal's murder, Eli's shield)");
    const j = (await stats("jordan", tid)).body;
    check(j.through === 3 && j.seenThrough === 4 && j.cast.find((c) => c.name === "Cal Ortiz").out === 3, "jordan (on 4, privately): through 3, the last with results");
    const c0 = (await stats("casey", tid)).body;
    check(c0.through === 0 && c0.cast.every((c) => !Object.keys(c.counts).length && c.out === null), "casey (not following): nothing counted");
    check((await stats("casey", sid, `?couch=${fx.couchId}`)).status >= 400, "a couch you're not on is refused");
    // Since step 10 a show you only watch also lists each aired episode past where you are, with nothing in it.
    const all = (await as.riley.call("GET", `/api/seasons/${tid}/episodes`)).body.episodes;
    const eps = all.filter((e) => e.status === "seen");
    const ep2 = eps.find((e) => e.number === 2);
    check(
      all.filter((e) => e.status === "aired").every((e) => e.number > 2 && e.watched === false && !e.out && !e.title) &&
      eps.length === 2 && ep2.out.some((o) => o.name === "Ivo Petrov") && ep2.happened.some((h) => h.label === "Shield" && h.winners.some((w) => w.name === "Cal")),
      "a show you don't play: each episode's who went home and what happened",
      JSON.stringify(ep2)
    );
    // The season's results are kept per server while unchanged: one accepted since is counted on the next read.
    await pool.query(`INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, event_type, status, decided_at) VALUES ($1, 2, 'event', 'Ada Moss', 'shieldWon', 'accepted', now())`, [tid]);
    check((await stats("riley", tid)).body.cast.find((c) => c.name === "Ada Moss").counts.shieldWon === 1, "a result accepted since is counted on the next read");
    await pool.query(`DELETE FROM season_decisions WHERE season_id = $1 AND castaway_name = 'Ada Moss' AND event_type = 'shieldWon'`, [tid]);
    check((await stats("alex", "00000000-0000-4000-8000-000000000000")).status === 404, "an unknown season is 404");

    // ---- the Cast tab, as alex ----
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844 });
    closers.push(b.close);
    const { page, BASE, errors } = b;
    await page.context().addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      })
    );
    const fits = async (where, p = page) => {
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(wide <= 0, `${where}: nothing wider than the screen`, `${wide}px over`);
    };
    const shot = (name, p = page) => p.screenshot({ path: path.join(out, `${name}.png`) });
    const pageOf = (k, p = page) => p.locator(`[data-every-stat="${k}"]`).first().waitFor({ timeout: 30_000 });
    const closeSheet = async (p = page) => {
      await p.keyboard.press("Escape");
      await p.waitForTimeout(500);
    };

    await page.goto(`${BASE}/show/${sid}/cast`, { waitUntil: "networkidle" });
    await page.locator("[data-explorer]").waitFor({ timeout: 30_000 });
    check((await page.locator("[data-preview]").count()) === 0, "the Cast tab has no Preview left");
    check((await page.locator("[data-group]").evaluateAll((els) => els.map((e) => e.dataset.group))).join() === "Toka,Savu,Dina,Out", "Faces: by tribe, then Out");
    check((await page.locator("[data-cast]").count()) === 18, "Faces shows the whole cast");
    check((await page.locator('[data-group="Out"] [data-cast-line]').allInnerTexts()).some((x) => /Ep 5/.test(x)), "who's out says when");
    await fits("Castaways, Faces");
    await shot("cast-faces");
    await page.locator('[data-group="Toka"] [data-cast]').first().click();
    await pageOf("person");
    await page.waitForTimeout(400);
    check(/Still in/.test(await page.locator("[data-person-page]").innerText()) && (await page.locator("[data-their-stat]").count()) > 2, "a face opens their page: still in, and their stats");
    await fits("a person's page");
    await shot("cast-person");
    await page.locator('[data-door="story"]').click();
    await page.locator("[data-story]").waitFor();
    await page.waitForTimeout(400);
    check((await page.locator("[data-story-ep]").count()) === 5 && (await page.locator("[data-whole-person]").count()) === 0, "their story is the castaway's sheet, an episode a row, with no way to the page it's over");
    await shot("cast-story");
    await closeSheet();

    await page.goto(`${BASE}/show/${sid}/cast`, { waitUntil: "networkidle" });
    await page.locator('[data-two-way="stats"]').click();
    await pageOf("home");
    check((await page.locator("[data-leader]").count()) >= 1, "Stats: who leads what");
    await fits("Castaways, Stats");
    await shot("cast-stats");
    await page.locator('[data-stat="votedWithMajority"]').click();
    await pageOf("stat");
    const top = Math.max(...a.cast.map((c) => c.counts.votedWithMajority || 0));
    const rows = await page.locator("[data-total]").evaluateAll((els) => els.map((e) => [e.dataset.total, Number(e.querySelector("b.type-num").textContent)]));
    check(rows.length > 1 && rows[0][1] === top && rows.every(([name, n], i) => n === a.cast.find((c) => c.name === name).counts.votedWithMajority && (!i || rows[i - 1][1] >= n)), "a stat ranks everyone who has it, each by the season's own count", JSON.stringify(rows.slice(0, 4)));
    await shot("cast-stat");
    await page.locator('[data-by="episode"]').click();
    check((await page.locator("[data-grid-ep]").count()) === 5, "by episode: a column per episode, 1 to 5");
    await fits("a stat, by episode");
    await shot("cast-nights");
    await page.locator("[data-filter]").click();
    await page.locator('[data-stat-of="in"]').click();
    await closeSheet();
    const inNow = new Set(a.cast.filter((c) => c.out === null).map((c) => c.name));
    check((await page.locator("[data-grid-row]").evaluateAll((els) => els.map((e) => e.dataset.gridRow))).every((n) => inNow.has(n)), "Still in: nobody who's left");
    await page.goto(`${BASE}/show/${sid}/cast?rank=zeroVotesSafe`, { waitUntil: "networkidle" });
    await page.locator('[data-stat-page="zeroVotesSafe"]').waitFor({ timeout: 20_000 });
    check(true, "an older ?rank= link opens the stat");

    // ---- Tonight's stats ----
    const board = page.locator("[data-a2-stats]");
    const toBoard = async () => {
      await page.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "networkidle" });
      await board.waitFor({ timeout: 20_000 });
      await board.scrollIntoViewIfNeeded();
      await page.locator("[data-stat-week]").waitFor({ timeout: 20_000 });
      await page.waitForTimeout(300);
    };
    await toBoard();
    check((await page.getByText("Stat of the week").count()) === 1 && (await page.locator("[data-board]").count()) === 2, "Tonight: the stat of the week and two boards");
    await board.screenshot({ path: path.join(out, "tonight-stats.png") });
    const plate = page.locator("[data-stat-week]");
    const week = await plate.getAttribute("data-stat-week");
    const said = /· ([\d,.]+) /.exec(await plate.innerText())?.[1];
    await plate.click();
    await pageOf("stat");
    await page.locator('[data-by="totals"]').click();
    const first = (await page.locator("[data-total] b.type-num").first().innerText()).trim();
    check((await page.locator("[data-stat-page]").getAttribute("data-stat-page")) === week && first === said, "the stat of the week opens that stat, its number the plate's", `${week}: ${said}, ${first}`);
    await toBoard();
    const one = page.locator("[data-board] [data-board-person]").nth(1);
    const who = await one.getAttribute("data-board-person");
    await one.click();
    await pageOf("stat");
    check(new URL(page.url()).searchParams.get("who") === who, "someone on a board opens the stat on them", page.url());
    await toBoard();
    await page.locator("[data-all-stats]").click();
    await pageOf("home");
    check(new URL(page.url()).pathname === `/show/${sid}/cast`, "All N stats: Castaways, on Stats");
    await page.goBack();
    await board.waitFor({ timeout: 20_000 });
    check(/\/tonight$/.test(new URL(page.url()).pathname), "the phone's back is Tonight");

    // ---- the hub's By the numbers ----
    await page.goto(`${BASE}/home?page=numbers`, { waitUntil: "networkidle" });
    await page.locator("[data-numbers-row]").first().waitFor({ timeout: 20_000 });
    check((await page.locator("[data-stat-deck] button").count()) >= 1 && (await page.locator("[role=dialog] [data-accolade]").count()) >= 1, "By the numbers: stat cards and the couch's accolades");
    await fits("By the numbers");
    await shot("hub-numbers");
    const row = page.locator(`[data-numbers-show="${sid}"] [data-numbers-row]`).first();
    const rowStat = await row.getAttribute("data-numbers-row");
    await row.click();
    await pageOf("stat");
    await page.waitForTimeout(500);
    check((await page.locator("[data-stat-page]").getAttribute("data-stat-page")) === rowStat && /By the numbers/.test(await page.locator("[data-back]").innerText()), "a row opens that show's stat, and Back says By the numbers", page.url());
    await shot("hub-stat");
    await page.locator("[data-back]").click();
    await page.locator("[data-numbers-row]").first().waitFor({ timeout: 20_000 });
    check(new URL(page.url()).searchParams.get("page") === "numbers", "and goes there");

    // ---- sam's nights, riley's Traitors ----
    const sb = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width, height: 844 });
    closers.push(sb.close);
    await sb.page.goto(`${sb.BASE}/show/${sid}/cast/stats/votedOut?by=episode`, { waitUntil: "networkidle" });
    await sb.page.locator("[data-season-grid]").waitFor({ timeout: 30_000 });
    check((await sb.page.locator("[data-grid-ep]").count()) === 3, "sam's nights stop at Episode 3");
    await shot("cast-sam", sb.page);
    const rb = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width, height: 844 });
    closers.push(rb.close);
    await rb.page.goto(`${rb.BASE}/show/${tid}/cast`, { waitUntil: "networkidle" });
    await rb.page.locator("[data-explorer]").waitFor({ timeout: 30_000 });
    const groups = await rb.page.locator("[data-group]").evaluateAll((els) => els.map((e) => e.dataset.group));
    check(groups.join() === "Still in,Out", "Traitors: Still in / Out, never by faction", `${groups}`);
    check(!/Traitor|Faithful/.test((await rb.page.locator('[data-group="Still in"]').textContent()) || ""), "nobody still in says a role");
    await rb.page.locator('[data-cast="Ivo"]').click();
    await pageOf("person", rb.page);
    await rb.page.locator('[data-door="story"]').click();
    await rb.page.locator("[data-story]").waitFor();
    check(/Traitor/.test(await rb.page.locator("[data-cast-sheet]").innerText()), "the banished Traitor's story says so");
    await closeSheet(rb.page);
    await rb.page.locator("[data-back]").click();
    await rb.page.locator('[data-cast="Hana"]').click();
    await pageOf("person", rb.page);
    await rb.page.locator('[data-door="story"]').click();
    await rb.page.locator("[data-story]").waitFor();
    check(/stays secret until they leave/.test((await rb.page.locator("[data-role]").textContent()) || ""), "a story keeps someone's role secret while they're in");
    await fits("Traitors Cast", rb.page);
    await shot("cast-traitors-story", rb.page);

    const real = [...errors, ...sb.errors, ...rb.errors].filter((e) => !/Download the React DevTools|\[HMR\]|\[Fast Refresh\]/.test(e));
    check(real.length === 0, "no page errors", real.slice(0, 3).join(" | "));
  } catch (e) {
    failures++;
    console.log("FAIL  " + (e.stack || e));
  } finally {
    for (const close of closers.reverse()) await close().catch(() => {});
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
    console.log(failures ? `\n${failures} failed` : "\nall passed");
    process.exitCode = failures ? 1 : 0;
  }
})();
