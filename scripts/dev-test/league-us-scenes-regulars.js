// Dev-only: league-us-scenes.js's regulars (league-us-regulars.js's couch): the tab at its fullest on a Sunday afternoon with games on, on the Tuesday after
// when there's nothing to do, and a league out of season.
"use strict";
const SUNDAY = "2026-12-20T14:40:00-05:00";
const TUESDAY = "2026-12-22T11:00:00-05:00";

module.exports = (t) => {
  const { W, PASS, api, pool, ok, none, as, tab, back, words, table, lines, cut, shot, whole, id, settle, openFriend, openWeek, start } = t;
  const say = async (page) => console.log(`     ${(await words(page, "[data-due-plate]")) || (await words(page, "[data-nothing-due]")) || "nothing said"}\n       ${(await table(page)).map((p) => `${p.name}: ${Object.values(p.cells).join(", ")}`).join("\n       ")}\n       ${(await lines(page)).join("\n       ") || "nothing on"}`);

  async function regulars() {
    const [{ page, close }, riley] = [await as("alex"), await id("riley")];
    await tab(page);
    await say(page);
    const [is, on] = [await table(page), await lines(page)];
    ok(is.length === 4 && Object.keys(is[0].cells).join() === "now,last,season", "four of us, this week leading from its first final", JSON.stringify(is));
    ok(on[0]?.startsWith("On now: Squares, Ravens at Steelers |") && on.some((l) => /^Tonight: .*Lions at Vikings/.test(l)) && on.filter((l) => l.startsWith("All season:")).length === 2, "what's on: now, tonight, all season", on.join(" / "));
    none(await cut(page), "the tab at its fullest: nothing cut");
    await shot(page, "regulars-1-first");
    await whole(page, "regulars-2-tab");
    await openWeek(page);
    none(await cut(page), "the week's games, four of us: nothing cut");
    await whole(page, "regulars-3-week");
    await back(page);
    await openFriend(page, riley);
    await whole(page, "regulars-4-pair");
    await back(page);
    // Alex's own team plays on Monday, and against riley's the Sunday after: this week's first.
    await page.click("[data-start-a-game]");
    await page.waitForSelector("[data-start-by-length]");
    ok(/^Tomorrow$/.test(await words(page, '[data-length="night"]')) && /Patriots at Chiefs/.test(await words(page, '[data-covers="night"]')), "Start a game opens on this week's own, before next week's rivalry", `${await words(page, '[data-length="night"]')}: ${await words(page, '[data-covers="night"]')}`);
    await page.keyboard.press("Escape");
    await settle(page);
    await start(page, "regulars-5");
    // One that's on: what's left of it can be played.
    await page.click("[data-start-a-game]");
    await page.waitForSelector("[data-start-by-length]");
    await page.click('[data-length="night"]');
    await page.click("[data-start-another]");
    await page.waitForSelector("[data-choose-game]");
    await page.locator("[data-choose]").first().click();
    await page.waitForSelector('[data-start-kind="on-now"]');
    await settle(page);
    await shot(page, "regulars-6-on-now");
    await page.click('[data-start-kind="on-now"]');
    await page.waitForSelector("[data-make-game]", { timeout: 60000 });
    await page.waitForTimeout(1500);
    ok(true, "on one that's on now, the rest of it");
    await shot(page, "regulars-7-rest");
    await close();
    // Three columns and four of us, on the narrow phones.
    for (const width of [320, 360, 375]) {
      const p = await as("alex", { width });
      await tab(p.page);
      none(await cut(p.page), `${width} wide, the tab at its fullest: nothing cut`);
      await whole(p.page, `narrow-${width}-tab`);
      await openWeek(p.page);
      none(await cut(p.page), `${width} wide, the week's games, four of us: nothing cut`);
      await shot(p.page, `narrow-${width}-week`);
      await p.close();
    }
  }

  /** Alex's one pick still to come, made: the Patriots' next game. */
  async function answered(go) {
    const { leagueId, seasonId } = W.games.patriots;
    const me = await api({ user: "zt_nd_alex", pass: PASS, keep: true });
    const url = `/api/seasons/${seasonId}/answers?league=${leagueId}`;
    const q = (await me.call("GET", url)).body.questions?.[0];
    const r = await me.call("POST", url, { answers: { [q?.id]: "17" } });
    if (r.status !== 200) throw new Error(`the Patriots pick: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
    try {
      return await go();
    } finally {
      // (The only one of alex's in it.)
      await pool.query("DELETE FROM game_answers a USING league_memberships m WHERE a.league_id = $1 AND m.league_id = a.league_id AND m.player_id = a.player_id AND m.user_id = $2", [leagueId, await id("alex")]);
    }
  }
  const quiet = () => answered(quietOn);
  async function quietOn() {
    const { page, close } = await as("alex");
    await tab(page);
    await say(page);
    ok(/^Nothing to do\. Week 16 starts Thu 8:15 PM\.$/.test(await words(page, "[data-nothing-due]")) && !(await page.locator("[data-due-plate]").count()), "nothing's owed: what's next, and when", await words(page, "[data-nothing-due]"));
    none(await cut(page), "a quiet week: nothing cut");
    await shot(page, "quiet-1-first");
    await whole(page, "quiet-2-tab");
    await openWeek(page);
    await whole(page, "quiet-3-week");
    await close();
  }

  async function off() {
    const { page, close } = await as("alex");
    await tab(page, "baseball/mlb");
    await say(page);
    ok(/^The season starts [A-Z][a-z]+ \d+\.$/.test(await words(page, "[data-nothing-due]")) && !(await page.locator("[data-start-a-game]").count()), "out of season: when it starts, and nothing to start", await words(page, "[data-league-games-tab]"));
    await shot(page, "off-1-first");
    await close();
  }

  return {
    regulars: { at: SUNDAY, what: "four who play every week, with the one o'clock games on", go: regulars },
    quiet: { at: TUESDAY, what: "the Tuesday after: the week's over and the next one's two days off", go: quiet },
    off: { at: TUESDAY, what: "a league out of season", go: off },
  };
};
