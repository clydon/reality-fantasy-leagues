// Dev-only: league-us-scenes.js's Sunday evening, 8:10 PM: fourteen of the week's sixteen over, two to come.
"use strict";
module.exports = (t) => {
  const { W, NFL, PASS, api, pool, rows, ok, none, as, tab, back, words, table, cut, shot, whole, id, SUNDAY, WEEK15, PAIR, WEEK, settle, openFriend, openWeek, groups } = t;
  const mine = (xs) => xs.find((p) => p.name === "You");

  async function sunday() {
    const [{ page, close }, me] = [await as("alex"), await id("alex")];
    await tab(page);
    const is = await table(page);
    ok(is.every((p) => Object.keys(p.cells).join() === "now,last,season") && /^\d+ of \d+$/.test(mine(is).cells.now), "this week leads once one of its games is over", JSON.stringify(is));
    const plate = await words(page, "[data-due-plate]");
    ok(/All picked/.test(plate) && /See your picks/.test(plate), "all picked: the way back to them, and no yellow", plate);
    none(await cut(page), "the tab with three columns: nothing cut");
    await whole(page, "sunday-1-tab");
    await openWeek(page);
    // What a friend said of a game to come shows as it's made, as mine does.
    const coming = await page.evaluate(() => [...document.querySelectorAll('[data-round-game][data-state="to come"]')].map((g) => [...g.closest("[data-sheet-line]").querySelectorAll("[role=img]")].map((x) => x.getAttribute("aria-label"))));
    ok(coming.length === 2 && coming.every((x) => ["You", "Riley"].every((who) => x.some((l) => new RegExp(`^${who}: .+, not over yet$`).test(l)))), "a friend's pick on a game to come shows as it's made", JSON.stringify(coming));
    await whole(page, "sunday-2-week");
    await back(page);
    // Picked one at a time: See your picks is the week's games, never a friend's own sheet with me put in it.
    await page.click("[data-due-go]");
    await page.waitForSelector(WEEK);
    ok(!(await rows("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [W.games.week15.leagueId, me])).length, "See your picks puts me in nobody's sheet");
    await close();
  }

  async function held() {
    const [riley, alex] = [await id("riley"), await id("alex")];
    const was = { follows: await rows("SELECT to_jsonb(f) AS x FROM show_follows f WHERE user_id = $1", [riley]), seats: await rows("SELECT league_id, results_seen_through FROM league_memberships WHERE user_id = $1", [riley]) };
    const { page, close } = await as("riley");
    try {
      await tab(page);
      const is = await table(page);
      ok(is.every((p) => p.cells.now === "hidden") && mine(is).cells.season === "hidden", "scores hidden: every number made of them is", JSON.stringify(is));
      none(await cut(page), "the tab, held: nothing cut");
      await whole(page, "held-1-tab");
      await openFriend(page, alex);
      const said = () => page.evaluate(() => [...document.querySelectorAll("[data-pair] [data-said]")].map((x) => x.dataset.said));
      const [marks, eyes, lists] = [await said(), await page.locator("[data-pair] [data-round-show]").count(), await groups(page)];
      // (Two of the sixteen are still to come: nothing to hold of those.)
      ok(marks.length > 0 && marks.every((m) => m === "held" || m === "waiting") && eyes === 14 && Object.values(lists).every(([, aside]) => !aside), "game by game: what we picked, and nothing of how it went", JSON.stringify({ marks: [...new Set(marks)], eyes, lists }));
      await whole(page, "held-2-pair");
      // One eye, one game.
      await page.locator("[data-pair] [data-round-show]").first().click();
      await page.waitForFunction(() => [...document.querySelectorAll("[data-pair] [data-said]")].some((x) => !["held", "waiting"].includes(x.dataset.said)));
      const after = await said();
      ok(after.filter((m) => !["held", "waiting"].includes(m)).length <= 2 && (await page.locator("[data-pair] [data-round-show]").count()) === 13, "one eye shows one game", JSON.stringify(after));
      await shot(page, "held-3-one");
      await back(page);
      // The lot, asked first.
      await page.click("[data-doing-show]");
      await page.waitForSelector("[data-show-all-ask]");
      await settle(page);
      await shot(page, "held-4-ask");
      await page.click("[data-show-all-yes]");
      const asked = Date.now();
      const sent = [];
      page.on("request", (r) => r.url().includes("/api/") && sent.push(`${r.method()} ${new URL(r.url()).pathname}`));
      await page.waitForFunction(() => [...document.querySelectorAll('[data-doing-cell="now"]')].map((c) => c.getAttribute("aria-label").split(": ").pop()).join() === "8 of 13,4 of 7", null, { timeout: 15000 }).catch(() => {});
      ok(!(await page.locator("[data-doing-show]").count()) && (await table(page)).map((p) => p.cells.now).join() === "8 of 13,4 of 7", "one button shows the lot, and goes", JSON.stringify(await table(page)));
      console.log(`     the numbers followed in ${Date.now() - asked} ms, with ${sent.length} requests (${sent.filter((x) => x === "POST /api/sports/shown").length} of them a game told)`);
      await whole(page, "held-5-shown");
    } finally {
      await close();
      await pool.query("DELETE FROM sports_shown WHERE user_id = $1", [riley]);
      await pool.query("DELETE FROM show_follows WHERE user_id = $1", [riley]);
      await pool.query("INSERT INTO show_follows SELECT * FROM jsonb_populate_recordset(NULL::show_follows, $1::jsonb)", [JSON.stringify(was.follows.map((r) => r.x))]);
      for (const s of was.seats) await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND user_id = $2", [s.league_id, riley, s.results_seen_through]);
    }
  }

  async function behind() {
    const alex = await id("alex");
    const me = await api({ user: "zt_nd_alex", pass: PASS, keep: true });
    const count = async () => ((x) => x.body.people.find((p) => p.you).cols[0])(await me.call("GET", `/api/sports/couch/picks?couch=${W.couch}&league=${NFL}`));
    const was = await count();
    const now = Date.parse(SUNDAY);
    const game = "401873137";
    await pool.query("INSERT INTO sports_places (user_id, game_id, league, place, updated_at) VALUES ($1, $2, $3, $4, $5)", [alex, game, NFL, JSON.stringify({ wall: now, moment: now - 3600_000, words: null, mode: "synced", running: true }), new Date(now)]);
    try {
      const { page, close } = await as("alex");
      await tab(page);
      ok(mine(await table(page)).cells.now === `${was.right - 1} of ${was.of - 1}`, "behind live on one I got right: it's in no number of mine yet", `${JSON.stringify(await table(page))}, was ${was.right} of ${was.of}`);
      await openWeek(page);
      ok((await page.locator(`[data-round-game="${game}"]`).getAttribute("data-state")) === "held", "and on the week's games its score is held");
      await shot(page, "behind-1-week");
      await close();
    } finally {
      await pool.query("DELETE FROM sports_places WHERE user_id = $1 AND game_id = $2", [alex, game]);
    }
  }

  void WEEK15;
  void PAIR;
  return {
    sunday: { at: SUNDAY, what: "this week leads; two games still to come", go: sunday },
    held: { at: SUNDAY, what: "riley, who hides scores", go: held },
    behind: { at: SUNDAY, what: "alex, behind live on one of them on their own clock", go: behind },
  };
};
