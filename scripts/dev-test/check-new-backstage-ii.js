// Dev-only check for Backstage II (docs/PLAN-new-design.md step 6a), against the dev server, on new-fixture.js (three
// linked leagues on a zt Survivor 51, results through Episode 5). (Its parts 1 to 4 were a show's waiver weeks, gone since
// 2026-12-25: check-replace.js is what came in their place.)
//   5. Game settings (starters with the bench following after the draft, Reset to recommended, who can join with Undo,
//      the end-a-game Preview, a Game admin refused, and refused Undo of a Commissioner's settings or role line: BACKLOG 233), Freeze rules and joining (was Lock it down; on each game's Manage this game since settings Round 3a: all three games in
//      one batch with Undo, nobody new, the settings and the rules frozen and refused while it's on, Recent changes' Undo of a
//      settings or points line from before refused too and said in the quiet toast, a Game admin refused),
//      Scoring rules' read side (the rulebook, How it works, the points, Make it ours opens its sheet: check-new-ours.js
//      covers it, since step 6b part 3). Games as data (docs/PLAN-start-a-game-gpt.md step A2): the starters stop at the
//      team once it's drafted, and a change past the one set of limits is refused here and through classic's settings
//      route, by the game spec's validator. With the game-specs flag on (scripts/game-specs-flag.js), the fixture's games
//      carry their spec, and after every write the check makes, none has drifted from what its fields play.
//   6. Who's playing, on a game's Manage this game (Members & roles until settings Round 3a; roles are per game now): named
//      as the game names them, its Commissioner first, a person's sheet (make riley a Helper in Couch Cup, the toast's Undo),
//      a role is one game's (jordan a Helper in Lineup League alone, one line in Recent changes, undone there), the last
//      Commissioner refused (stepping down on your own sheet, with no Remove there; leaving here and in classic by the API),
//      tier 3's Remove from this game (a tap does nothing, a hold takes sam out of Couch Cup alone, the seat kept, Recent
//      changes restores for 30 days), and leaving from the show's settings page (behind its gear since settings Round 2:
//      Leave all my games here).
// Nothing wider than the screen; no page errors. Screenshots go to <outDir>.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-new-backstage-ii.js <outDir> [--width=390] [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); touches zt-nd rows only; refuses a non-local
// database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const Ways = require("./game-ways");
const { open, api } = require("./browser");
const fixture = require("./new-fixture");
const G = require("../../src/lib/game/game-spec/index.js");
const GameSpecs = require("../../db/game-specs.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-new-backstage-ii runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-new-backstage-ii.js <outDir> [--width=390] [--keep]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const keep = args.includes("--keep");

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const sid = fx.seasonId;
    const L = fx.leagues;
    const q = `?couch=${fx.couchId}`;
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'`);
    const state = async (key) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [L[key]])).rows[0].state;
    const memberships = async (who) => (await pool.query("SELECT league_id, role, results_seen_through FROM league_memberships WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [fx.users[who], [L.outlast, L.lineup, L.pool]])).rows;

    // The game-specs flag on: the fixture's games carry their spec, as every league does then (db/game-specs.js).
    const carrying = await GameSpecs.gameSpecsOn(pool);
    if (carrying) for (const id of Object.values(L)) await GameSpecs.syncLeagueRow(pool, id, true);

    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam", "casey"]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    const bs = (who, page, method = "GET", body) => as[who].call(method, `/api/seasons/${sid}/backstage/${page}${q}`, body);

    // ---- the browser, as alex ----
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844 });
    closers.push(b.close);
    const { page, BASE, errors } = b;
    const failed = [];
    let favicon = 0;
    page.on("response", (res) => res.status() >= 400 && failed.push(`${res.status()} ${res.url().replace(BASE, "")}`));
    page.on("console", (m) => {
      if (m.type() !== "error" || !m.location()?.url) return;
      if (m.location().url.endsWith("/favicon.ico")) favicon++;
    });
    await page.context().addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const s = document.createElement("style");
        s.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(s);
      });
    });
    const fits = async (where, p = page) => {
      const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(wide <= 0, `${where}: nothing wider than the screen`, `${wide}px`);
    };
    let n = 0;
    const shot = async (name, p = page) => {
      await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${name}-${width}.png`) });
    };
    const toasted = async (re, p = page) => {
      try {
        await p.waitForFunction((src) => new RegExp(src).test([...document.querySelectorAll("[role=status]")].map((e) => e.textContent).join(" ")), re.source, { timeout: 15000 });
      } catch {
        /* the text says what came instead */
      }
      return ((await p.locator("[role=status]").last().textContent().catch(() => "")) || "").trim();
    };
    const toastUndo = (p = page) => p.locator("[role=status]").getByRole("button", { name: "Undo" }).click();
    const text = (p = page) => p.evaluate(() => document.body.innerText);
    const sheetGone = async (p = page) => p.locator("[role=dialog] [data-sheet-handle]").first().waitFor({ state: "hidden", timeout: 8000 }).catch(() => {});

    await page.goto(`${BASE}/show/${sid}/backstage`);
    await page.locator("[data-games-you-run] [data-settings-row]").first().waitFor({ timeout: 20000 });
    check((await page.locator("[data-preview^=backstage]").count()) === 0, "Games you run (Backstage's address): nothing Preview any more");
    check((await bs("riley", "waivers", "POST", { leagueId: L.lineup, action: "set", set: { replaceRule: "never" } })).status === 403, "a Game admin can't change who's replaced");

    // ---- 5. Game settings and Scoring rules ----
    // Round 4 (B4): each game's settings are its own page; a link opens it with a rule open (?page=game-settings&game=&line=).
    const gameSettings = (id, line) => page.goto(`${BASE}/show/${sid}/backstage/settings?page=game-settings&game=${id}${line ? `&line=${line}` : ""}`);
    await gameSettings(L.lineup, "lineup");
    await page.locator("[data-settings=lineup]").waitFor({ timeout: 20000 });
    await page.locator("[data-settings=lineup]").getByRole("button", { name: "More" }).first().click();
    check(/4 score each week from Episode 6/.test(await toasted(/score each week/)), "Who scores each week: more starters, from the next episode");
    let s = await state("lineup");
    check(s.settings.activeSlots === 4 && s.settings.benchSlots === 1, "after the draft the bench gives one up (the team stays 5)", `${s.settings.activeSlots}/${s.settings.benchSlots}`);
    // Games as data (A2): the most is the drafted team, and the spec's validator holds the one set of limits everywhere.
    const lineupMax = (await bs("alex", "settings")).body.games.find((g) => g.leagueId === L.lineup)?.lineup?.max;
    check(lineupMax?.starters === 5 && lineupMax?.bench === 1, "drafted, the starters go up to the team (5)", JSON.stringify(lineupMax));
    check((await bs("alex", "settings", "PATCH", { leagueId: L.lineup, set: { activeSlots: 6 } })).status === 400, "more starters than the team: refused (400)");
    check((await state("lineup")).settings.activeSlots === 4, "nothing written");
    const more = page.locator("[data-settings=lineup]").getByRole("button", { name: "More" }).first();
    await more.click();
    await toasted(/5 score each week/);
    await page.waitForFunction(() => document.querySelector("[data-settings=lineup] button[aria-label=More]")?.disabled === true, null, { timeout: 15000 }).catch(() => {});
    check((await state("lineup")).settings.activeSlots === 5 && (await more.isDisabled()), "all five start: More stops at the team");
    await shot("settings-most");
    await page.locator("[data-reset=lineup]").waitFor();
    check((await page.locator("[data-reset=lineup]").count()) === 1, "changed from recommended: Reset to recommended");
    await shot("settings-changed");
    await page.locator("[data-reset=lineup]").click();
    await toasted(/Back to recommended/);
    s = await state("lineup");
    check(s.settings.activeSlots === 3 && s.settings.benchSlots === 2, "Reset to recommended: 3 score, 2 on the bench");
    check(/Set at the draft/.test(await page.locator("[data-settings=lineup]").innerText()), "the bench is set at the draft");
    await gameSettings(L.outlast, "joining");
    await page.locator('[data-settings-game="Outlast"] [data-join=locked]').waitFor({ timeout: 20000 });
    await page.locator('[data-settings-game="Outlast"] [data-join=locked]').click();
    check(/Nobody new/.test(await toasted(/Nobody new/)), "who can join: nobody new");
    check((await state("outlast")).settings.allowLateJoiners === false, "saved at once");
    await toastUndo();
    await page.waitForTimeout(1500);
    check((await state("outlast")).settings.allowLateJoiners !== false, "and the toast's Undo opens it again");
    check((await page.locator("[data-game-settings] [data-end-games]").count()) === 1, "archive or delete this game, folded at the end (step 10 part 2b; Round 4: the game's own)");
    check((await bs("alex", "settings", "PATCH", { leagueId: L.lineup, set: { benchSlots: 3 } })).status === 409, "the bench can't change after the draft (409)");
    check((await bs("riley", "settings", "PATCH", { leagueId: L.lineup, set: { activeSlots: 4 } })).status === 403, "a Game admin can't change settings");
    await fits("Game settings");
    await shot("settings");

    // Freeze rules and joining (Lock it down until settings Round 3a, C37; step 15 part 4): every game alex runs here at once,
    // now a switch on each game's Manage this game (under This season's rules on this couch) rather than the Game settings list.
    await gameSettings(L.lineup);
    await page.locator("[data-freeze]").waitFor({ timeout: 20000 });
    check((await bs("riley", "settings", "PATCH", { lockDown: true })).status === 403, "Freeze rules and joining: a Helper can't");
    check((await bs("alex", "settings", "PATCH", { lockDown: "yes" })).status === 400, "lockDown must be true or false");
    const lockRow = page.locator("[data-freeze]");
    await lockRow.scrollIntoViewIfNeeded();
    check((await lockRow.getAttribute("data-freeze")) === "off" && /No late joins, no catching up, and no rule changes for the season/.test(await lockRow.innerText()), "Manage this game: Freeze rules and joining, off, saying what it does");
    // A points change just before it (Reset to recommended above is the settings one), for Recent changes' Undo below.
    const pointsOf = async () => (await bs("alex", "rules")).body.games.find((g) => g.leagueId === L.lineup).points.flatMap((g) => g.items).filter((i) => typeof i.points === "number");
    const { id: moment, points: pts0 } = (await pointsOf())[0];
    const pointsNow = async () => (await pointsOf()).find((i) => i.id === moment)?.points;
    const ptsBatch = (await as.alex.call("POST", `/api/leagues/${L.lineup}/points`, { points: { [moment]: pts0 + 1 } })).body?.batch;
    check(!!moment && !!ptsBatch, "a points change before the lock, with Undo", `${moment}: ${pts0} → ${pts0 + 1}`);
    await lockRow.locator("[data-setting=freeze]").click();
    const frozeToast = await toasted(/[Ff]rozen for the season/);
    check(/[Ff]rozen for the season/.test(frozeToast) && /Undo/.test(frozeToast), "on: Frozen for the season (every game you run here), with Undo", frozeToast);
    const locked = await Promise.all(["outlast", "lineup", "pool"].map(state));
    check(locked.every((x) => x.settings.lockedDown === true), "all three games locked down", locked.map((x) => x.settings.lockedDown).join());
    const { rows: lockLines } = await pool.query("SELECT DISTINCT batch, text FROM league_changes WHERE league_id = ANY($1::uuid[]) AND text LIKE 'Locked the game down%'", [[L.outlast, L.lineup, L.pool]]);
    check(lockLines.length === 1, "one batch, a line in Recent changes for the couch to see", JSON.stringify(lockLines));
    const joinable = (await as.riley.call("GET", `/api/couches/${fx.couchId}/games`)).body.games;
    check(joinable.filter((g) => [L.outlast, L.lineup, L.pool].includes(g.leagueId)).every((g) => g.mode === "locked" && g.lockedDown), "nobody new: every game says locked, locked down");
    // Round 4: a frozen rule is a line that says why, with nothing to open.
    await gameSettings(L.outlast);
    await page.locator('[data-setting-line="joining"]').waitFor({ timeout: 20000 });
    check(/Frozen for the season/.test(await page.locator('[data-setting-line="joining"]').innerText()) && (await page.locator('[data-setting-line="joining"] button').count()) === 0, "Who can join says so, and can't be changed");
    await gameSettings(L.lineup);
    await page.locator('[data-setting-line="lineup"]').waitFor({ timeout: 20000 });
    check(/Frozen for the season/.test(await page.locator('[data-setting-line="lineup"]').innerText()) && (await page.locator('[data-setting-line="lineup"] button').count()) === 0, "the lineup's size is frozen");
    check((await bs("alex", "settings", "PATCH", { leagueId: L.lineup, set: { activeSlots: 4 } })).status === 409, "a settings change is refused (409)");
    check((await bs("alex", "rules", "POST", { action: "ours" })).status === 409, "and Make it ours (409)");
    check((await as.alex.call("POST", `/api/leagues/${L.lineup}/points`, { points: { [moment]: pts0 + 2 } })).status === 409, "and the points (409)");
    await shot("settings-locked");
    await page.goto(`${BASE}/show/${sid}/backstage/rules`);
    await page.locator("[data-rules-frozen]").waitFor({ timeout: 20000 });
    check(/Frozen for the season/i.test(await page.locator("[data-rules-frozen]").innerText()), "Scoring rules: frozen for the season");
    await page.locator("[data-make-ours]").click();
    check(/Frozen for the season/.test(await toasted(/Frozen/)), "Customize says why it can't");
    check((await page.locator("[role=status] [data-toast]").getAttribute("data-toast")) === "quiet", "in the quiet toast (no tick: it isn't done)");
    await shot("rules-frozen");
    // Recent changes' Undo is a change too: a settings or points line from before the lock is refused while it's on (Lock it down's own
    // line isn't: the toast's Undo below takes it off).
    const undoLine = (batch) => as.alex.call("POST", `/api/seasons/${sid}/changes/${batch}/undo${q}`);
    const resetBatch = (await pool.query("SELECT batch FROM league_changes WHERE league_id = $1 AND text = 'Set the game back to recommended' AND undone_at IS NULL ORDER BY created_at DESC LIMIT 1", [L.lineup])).rows[0]?.batch;
    const refusedReset = await undoLine(resetBatch);
    check(refusedReset.status === 409 && /Frozen for the season/.test(refusedReset.body?.error ?? ""), "Undo of Reset to recommended is refused while locked down (409)", `${refusedReset.status} ${refusedReset.body?.error}`);
    check((await state("lineup")).settings.activeSlots === 3, "and 3 still score each week");
    // BACKLOG 233: a Game admin never takes back a Commissioner's settings (riley runs Lineup League): no Undo, and refused first.
    const rileysReset = (await as.riley.call("GET", `/api/seasons/${sid}/changes${q}`)).body.lines?.find((l) => l.batch === resetBatch);
    const rileyUndoes = await as.riley.call("POST", `/api/seasons/${sid}/changes/${resetBatch}/undo${q}`);
    check(!!rileysReset && !rileysReset.undoable && rileyUndoes.status === 403, "riley (a Game admin) sees Reset to recommended with no Undo, and is refused (403)", `${JSON.stringify(rileysReset)} ${rileyUndoes.status}`);
    const refusedPts = await undoLine(ptsBatch);
    check(refusedPts.status === 409 && (await pointsNow()) === pts0 + 1, "so is Undo of the points change, and the points stay", `${refusedPts.status}`);
    await page.goto(`${BASE}/show/${sid}/backstage/history`);
    await page.locator(`[data-undo="${ptsBatch}"]`).click();
    check(/Frozen for the season/.test(await toasted(/Frozen/)) && (await page.locator("[role=status] [data-toast]").getAttribute("data-toast")) === "quiet", "on the page: its Undo says why, in the quiet toast");
    await shot("history-locked-undo");
    // Off from another game's Manage this game: the switch is every game's at once.
    await gameSettings(L.pool);
    await page.locator("[data-freeze=on]").waitFor({ timeout: 20000 });
    await page.locator("[data-freeze] [data-setting=freeze]").click();
    const openToast = await toasted(/open again/);
    check(/Rules and joining open again/.test(openToast), "off again, from Pool Party's page: Rules and joining open again", openToast);
    check((await Promise.all(["outlast", "lineup", "pool"].map(state))).every((x) => !x.settings.lockedDown), "every game off lock down");
    await toastUndo();
    await page.waitForTimeout(1500);
    check((await Promise.all(["outlast", "lineup", "pool"].map(state))).every((x) => x.settings.lockedDown === true), "the toast's Undo locks them down again");
    check((await bs("alex", "settings", "PATCH", { lockDown: false })).status === 200 && (await Promise.all(["outlast", "lineup", "pool"].map(state))).every((x) => !x.settings.lockedDown), "and off once more (the rest of the check is casual)");
    check((await undoLine(ptsBatch)).status === 200 && (await pointsNow()) === pts0, "off: the points change undoes, as before the lock");

    await page.goto(`${BASE}/show/${sid}/backstage/rules`);
    await page.locator("[data-rulebook]").waitFor({ timeout: 20000 });
    check(/Following the Survivor rulebook/.test(await page.locator("[data-rulebook]").innerText()), "Scoring rules: the rulebook these games follow");
    const weeklyPoints = page.locator('[data-points="Weekly Lineup"]');
    check((await weeklyPoints.locator("a[href*='page=scoring']").count()) === 1 && (await page.locator('[data-points="Outlast"] li').count()) >= 3, "each game's points (Weekly Lineup's Scoring page, Outlast in words)");
    await page.locator("[data-rules-how]").click();
    await page.locator("[data-how]").waitFor();
    check(true, "How it works opens over it");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await page.locator("[data-make-ours]").click();
    await page.locator("[data-ours-sheet]").waitFor();
    check(true, "Make it ours opens its sheet (check-new-ours.js makes it)");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await fits("Scoring rules");
    await shot("rules");

    // ---- 6. Who's playing (Members & roles until settings Round 3a: roles are per game now, C35, on each game's Manage this game) ----
    // Gone with Members & roles: the couch-wide member list ("Commissioner · all 3 games"), a role for all three games at once and
    // its sheet's Leave these games (leaving is the game's ⋯ and the show's gear since Round 2). What each proved now runs per game.
    await gameSettings(L.outlast);
    const who = page.locator(`[data-who-plays="${L.outlast}"]`);
    await who.locator("[data-person]").first().waitFor({ timeout: 20000 });
    const names = await who.locator("[data-person]").evaluateAll((els) => els.map((e) => e.getAttribute("data-person")));
    check(names.join() === "alex,jordan,riley,sam", "Who's playing in Couch Cup: named as the game names them, its Commissioner first", names.join());
    check((await who.locator('[data-person="alex"]').getAttribute("data-person-role")) === "commissioner" && /Runs it/.test(await who.locator('[data-person="alex"]').innerText()), "alex: Commissioner");
    await who.scrollIntoViewIfNeeded();
    await fits("Who's playing");
    await shot("who-plays");
    // Share the game: riley a Helper in Couch Cup (only), with the toast's Undo.
    await who.locator('[data-person="riley"]').click();
    await page.locator('[data-person-sheet="riley"] [data-role=admin]').click();
    check(/riley is a Helper in Couch Cup/.test(await toasted(/Helper in/)), "riley's sheet: a Helper in Couch Cup");
    check((await memberships("riley")).find((m) => m.league_id === L.outlast)?.role === "admin", "riley is a Helper (admin) of Outlast");
    await toastUndo();
    await page.waitForTimeout(1500);
    check((await memberships("riley")).find((m) => m.league_id === L.outlast)?.role === "member", "and the toast's Undo takes it back");
    await sheetGone();
    // A role is one game's: jordan a Helper in Lineup League alone, one line in Recent changes, undone from there.
    await gameSettings(L.lineup);
    await page.locator(`[data-who-plays="${L.lineup}"] [data-person="jordan"]`).click();
    await page.locator('[data-person-sheet="jordan"] [data-role=admin]').click();
    check(/jordan is a Helper in Lineup League/.test(await toasted(/Helper in/)), "jordan's sheet in Lineup League: a Helper");
    const jm = await memberships("jordan");
    check(jm.find((m) => m.league_id === L.lineup)?.role === "admin" && jm.filter((m) => m.league_id !== L.lineup).every((m) => m.role === "member"), "in Lineup League only: his other games keep him a player", JSON.stringify(jm.map((m) => m.role)));
    const roleLine = (await as.alex.call("GET", `/api/seasons/${sid}/changes${q}`)).body.lines[0];
    check(roleLine.kind === "role" && roleLine.games.length === 1 && roleLine.undoable, "one line in Recent changes, for the one game", JSON.stringify(roleLine));
    // BACKLOG 233: a role is a Commissioner's to take back: riley, Lineup League's Game admin, sees no Undo and is refused.
    const rileysRole = (await as.riley.call("GET", `/api/seasons/${sid}/changes${q}`)).body.lines?.find((l) => l.batch === roleLine.batch);
    const rileyRole = await as.riley.call("POST", `/api/seasons/${sid}/changes/${roleLine.batch}/undo${q}`);
    check(!!rileysRole && !rileysRole.undoable && rileyRole.status === 403, "riley (a Game admin) can't undo it: no Undo, refused (403)", `${JSON.stringify(rileysRole)} ${rileyRole.status}`);
    check((await memberships("jordan")).find((m) => m.league_id === L.lineup)?.role === "admin", "so jordan's still a Helper");
    await as.alex.call("POST", `/api/seasons/${sid}/changes/${roleLine.batch}/undo${q}`);
    check((await memberships("jordan")).every((m) => m.role === "member"), "undone from Recent changes");
    await sheetGone();
    // Your own sheet: the last Commissioner can't step down, and there's no Remove from this game on it.
    await gameSettings(L.outlast);
    await who.locator('[data-person="alex"]').click();
    await page.locator('[data-person-sheet="alex"]').waitFor();
    check(/Make someone else Commissioner first/.test(await page.locator('[data-person-sheet="alex"] [data-role=member]').innerText()), "your own sheet: the last Commissioner can't step down");
    // aria-disabled (it can't happen), but a tap still says why.
    await page.locator('[data-person-sheet="alex"] [data-role=member]').click({ force: true });
    check(/Every game needs a Commissioner/.test(await toasted(/Commissioner/)), "and tapping says so");
    check((await page.locator('[data-person-sheet="alex"] [data-remove-from-game]').count()) === 0, "nobody takes themselves out from here");
    await shot("own-sheet");
    await page.keyboard.press("Escape");
    await sheetGone();
    check((await as.alex.call("PUT", `/api/seasons/${sid}/backstage/members/${fx.users.alex}${q}`, { role: "member" })).status === 409, "the API refuses the last Commissioner stepping down (409)");
    check((await as.alex.call("POST", `/api/seasons/${sid}/leave${q}`, {})).status === 409, "and leaving (409)");
    check((await Ways.leave(as.alex, L.outlast)).status === 409, "and classic's leave (409)");
    // Tier 3: Remove from this game: a tap does nothing; a hold takes sam out of Couch Cup alone; Recent changes restores.
    await page.reload();
    await who.locator('[data-person="sam"]').click();
    await page.locator('[data-person-sheet="sam"] [data-remove-from-game]').click();
    await page.locator("[data-hold]:not([disabled])").waitFor();
    const consequence = await page.locator("[data-guard='3']").innerText();
    check(/sam leaves Couch Cup\./.test(consequence) && /Their team and points stay in the standings/.test(consequence) && /Their other games and the couch stay/.test(consequence) && /Restorable for 30 days/.test(consequence), "tier 3 says what happens to this game alone, and that it's restorable", consequence.replace(/\n/g, " | "));
    await shot("hold");
    const hold = await page.locator("[data-hold]").boundingBox();
    await page.mouse.move(hold.x + hold.width / 2, hold.y + hold.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    await page.mouse.up();
    await page.waitForTimeout(1800);
    check((await memberships("sam")).length === 3, "a tap does nothing");
    await page.mouse.down();
    await page.waitForTimeout(700);
    await shot("holding");
    await page.waitForTimeout(1100);
    await page.mouse.up();
    check(/sam is out of Couch Cup · restorable for 30 days/.test(await toasted(/is out of/)), "a hold takes sam out of Couch Cup");
    const samLeft = await memberships("sam");
    check(samLeft.length === 2 && !samLeft.some((m) => m.league_id === L.outlast) && (await state("outlast")).players.find((p) => p.id === "demo_p_sam")?.disabled === true, "sam's Couch Cup membership gone, the seat kept (disabled), his other two games kept", JSON.stringify(samLeft.map((m) => m.league_id === L.outlast)));
    const outLine = (await as.alex.call("GET", `/api/seasons/${sid}/changes${q}`)).body.lines[0];
    const days = (Date.parse(outLine.undoUntil) - Date.now()) / 86400000;
    check(outLine.tier === 3 && outLine.undoable && days > 29 && days <= 30 && /out of Couch Cup/.test(outLine.text), "Recent changes: tier 3, restorable for 30 days", `${outLine.text} · ${days.toFixed(1)} days`);
    await sheetGone();
    await page.goto(`${BASE}/show/${sid}/backstage/history`);
    await page.locator(`[data-undo="${outLine.batch}"]`).click();
    await toasted(/Undone/);
    const back = await memberships("sam");
    check(back.length === 3 && back.every((m) => m.role === "member" && m.results_seen_through === 3) && (await state("outlast")).players.find((p) => p.id === "demo_p_sam")?.name === "sam", "restored from Recent changes: memberships, marks and the seat");
    await shot("restored");

    // Leaving from the show's ⋯, as jordan.
    const j = await open({ user: fixture.username("jordan"), pass: fixture.PASSWORD, width, height: 844 });
    closers.push(j.close);
    await j.page.goto(`${BASE}/show/${sid}/tonight`);
    await j.page.locator("[data-show-options]").click({ timeout: 60000 });
    await j.page.locator("[data-options-sheet] [data-show-leave]").click();
    await j.page.locator("[data-hold]:not([disabled])").waitFor({ timeout: 15000 });
    check(/You leave Couch Cup, Lineup League, Pool Party/.test(await j.page.locator("[data-guard='3']").innerText()), "the show's ⋯: Leave my games here, on a hold");
    await shot("jordan-leave", j.page);
    const jb = await j.page.locator("[data-hold]").boundingBox();
    await j.page.mouse.move(jb.x + jb.width / 2, jb.y + jb.height / 2);
    await j.page.mouse.down();
    await j.page.waitForTimeout(1800);
    await j.page.mouse.up();
    await j.page.waitForURL(/\/home/, { timeout: 15000 }).catch(() => {});
    check((await memberships("jordan")).length === 0 && j.page.url().endsWith("/home"), "jordan left, and is home");
    const leftLine = (await as.alex.call("GET", `/api/seasons/${sid}/changes${q}`)).body.lines[0];
    check(/left the games/.test(leftLine.text) && leftLine.undoable, "whoever runs the games can bring them back");
    await as.alex.call("POST", `/api/seasons/${sid}/changes/${leftLine.batch}/undo${q}`);
    check((await memberships("jordan")).length === 3, "jordan's back");

    const lines = (await as.alex.call("GET", `/api/seasons/${sid}/changes${q}`)).body.lines;
    check(lines.every((l) => !/Carter/.test(l.text)), "no line names who went home");
    if (carrying) {
      // Every write above (Game settings, Reset, Lock it down and Recent changes' Undo) kept each game's carried spec in step with its fields.
      const drifted = [];
      for (const [key, id] of Object.entries(L)) {
        const st = (await pool.query("SELECT state FROM leagues WHERE id = $1", [id])).rows[0]?.state;
        if (st && !G.sameValue(st.settings.game, G.specOf(st.settings))) drifted.push(key);
      }
      check(!drifted.length, "the game-specs flag is on: every game still carries the spec its fields play", drifted.join());
    } else console.log("NOTE  the game-specs flag is off: the carried-spec checks were skipped");
    const alexErrors = errors.filter((e) => !/Failed to load resource/.test(e)).concat(errors.filter((e) => /Failed to load resource/.test(e)).slice(favicon));
    const expected = (f) => /\/backstage\/members\/[^ ]*\/remove|\/leave|\b(403|409)\b/.test(f);
    check(!alexErrors.length || alexErrors.every((e) => /Failed to load resource/.test(e)), "no page errors (alex)", alexErrors.join(" | "));
    check(!failed.filter((f) => !expected(f)).length, "no failed requests the screens didn't mean", failed.filter((f) => !expected(f)).join(" | "));
    check(!j.errors.filter((e) => !/Failed to load resource/.test(e)).length, "no page errors (jordan)", j.errors.join(" | "));
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!keep) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
