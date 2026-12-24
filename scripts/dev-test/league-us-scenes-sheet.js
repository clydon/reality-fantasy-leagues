// Dev-only: league-us-scenes.js's one sheet (docs/design-round/league-games-spec.md, 6, "Picks aren't started"): a week's picks with nobody having started
// them, from a tap on one game's own page to the whole sheet, and back to nothing. What it makes it takes away.
"use strict";
module.exports = (t) => {
  const { W, NFL, BASE, pool, rows, ok, as, tab, ready, back, words, lines, shot, whole, id, NIGHT, WEEK, settle } = t;
  const GAME = "401873140"; // Texans at Eagles, that night
  const EAGLES = "21";

  async function sheet() {
    const [{ page, close }, me] = [await as("alex"), await id("alex")];
    const had = (await rows("SELECT id FROM leagues WHERE couch_id = $1", [W.couch])).map((r) => r.id);
    /** What I've said in each game made since: the sheet, and nothing beside it. */
    const mine = async () => (await rows("SELECT l.id, a.answer FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 LEFT JOIN game_answers a ON a.league_id = l.id AND a.player_id = m.player_id WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND NOT l.id = ANY($3::uuid[])", [W.couch, me, had])).map((r) => r.answer);
    const pick = async (side) => {
      const heard = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/api/sports/"), { timeout: 30000 });
      await page.click(side ? `[data-matchup-pick="${side}"]` : "[data-matchup-takeback]");
      const r = await heard;
      await page.waitForTimeout(1500);
      return `${r.status()} ${new URL(r.url()).pathname}`;
    };
    try {
      await tab(page);
      ok(/16 winners to pick/.test(await words(page, "[data-due-plate]")), "nobody's started the week's, and it's there to pick");
      // One game, on its own page, as Schedule opens it.
      await page.goto(`${BASE}/league/${NFL}/game/${GAME}`);
      await page.waitForSelector(`[data-matchup-pick="${EAGLES}"]`);
      await page.waitForTimeout(1500);
      const asked = await pick(EAGLES);
      ok(asked === "200 /api/sports/couch/picks", "a tap on one game's page is a pick on the week's sheet", asked);
      await shot(page, "sheet-1-picked");
      ok(/Week 16 picks/.test(await words(page, "[data-matchup-where]")), "and says where it went", await words(page, "[data-matchup-where]"));
      const has = await mine();
      ok(has.length === 1 && has[0]?.[GAME] === EAGLES, "one sheet, with that one on it", JSON.stringify(has));
      await tab(page);
      const plate = await words(page, "[data-due-plate]");
      ok(/15 winners left to pick/.test(plate) && /Finish your picks/.test(plate), "the tab counts it", plate);
      ok(!(await lines(page)).some((l) => /pick/i.test(l)), "and never lists the sheet as a game of its own", (await lines(page)).join(" / "));
      await whole(page, "sheet-2-tab");
      const home = await page.evaluate(async () => (await (await fetch("/api/me/home")).json()).moves.map((m) => m.leagueName));
      ok(!home.some((n) => /week 16/i.test(n)), "one tap on one game puts nothing on Home", home.join(", "));
      // The whole of it, from the plate, with that one on it.
      await page.click("[data-due-go]");
      await page.waitForFunction(() => /\/show\/.+\/game\//.test(location.pathname), null, { timeout: 60000 });
      await page.waitForSelector(`[data-slate-pick="${EAGLES}"]`, { timeout: 60000 });
      await page.waitForTimeout(1200);
      ok((await page.getAttribute(`[data-slate-pick="${EAGLES}"]`, "aria-pressed")) === "true", "the plate opens the same sheet, with it already picked");
      await shot(page, "sheet-3-sheet");
      await back(page);
      await ready(page);
      // The week's games: mine as made, and the line opens the game.
      await page.click('[data-start-a-game]');
      await page.waitForSelector("[data-start-by-length]");
      await page.click('[data-length="week"]');
      await settle(page);
      await page.click('[data-start-kind="sp-pickem"]');
      await page.waitForFunction(() => /\/show\/.+\/game\//.test(location.pathname), null, { timeout: 60000 });
      ok((await mine()).length === 1, "Pick'em in Start a game is that sheet, never a second");
      await back(page);
      await ready(page);
      // Taken back: as if it had never been.
      await page.goto(`${BASE}/league/${NFL}/game/${GAME}`);
      await page.waitForSelector("[data-matchup-takeback]");
      await pick(null);
      ok(!(await mine()).length, "taken back, there's no sheet with nothing on it", JSON.stringify(await mine()));
      await tab(page);
      ok(/16 winners to pick/.test(await words(page, "[data-due-plate]")), "and the sixteen are there again", await words(page, "[data-due-plate]"));
      await close();
    } finally {
      await pool.query("UPDATE leagues SET deleted_at = now() WHERE couch_id = $1 AND deleted_at IS NULL AND NOT id = ANY($2::uuid[])", [W.couch, had]);
    }
  }
  void WEEK;
  return { sheet: { at: NIGHT, what: "one pick on one game's page, and the week's sheet it's on", go: sheet } };
};
