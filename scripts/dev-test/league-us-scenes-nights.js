// Dev-only: league-us-scenes.js's night together (docs/design-round/league-games-spec.md, 8): Thursday's one game before it starts, picked out with nobody
// in, then somebody in and somebody else; and once it's on, for whoever sees scores and whoever hides them. What it writes it takes away.
"use strict";
const EVENING = "2026-12-24T18:30:00-05:00";
const ON = "2026-12-24T20:50:00-05:00";
const OVER = "2026-12-24T23:40:00-05:00";
const GAME = "401873140"; // Texans at Eagles, 8:15 PM
const KICKOFF = "2026-12-25T01:15:00Z";

module.exports = (t) => {
  const { W, NFL, PASS, api, pool, rows, ok, none, as, tab, words, cut, shot, whole, id } = t;
  const card = `[data-night="${GAME}"]`;
  const gone = () => pool.query("DELETE FROM sports_watching WHERE couch_id = $1 AND game_id = $2", [W.couch, GAME]);
  const marks = async () => (await rows(`SELECT replace(u.username, 'zt_nd_', '') AS who, w.created_at < w.starts_at AS early FROM sports_watching w JOIN "user" u ON u.id = w.user_id WHERE w.couch_id = $1 AND w.game_id = $2 ORDER BY 1`, [W.couch, GAME])).map((r) => `${r.who} ${r.early ? "in" : "watching"}`).join();
  const nights = (page) => page.locator("[data-night]").count();
  const tapIn = async (page) => {
    const heard = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/api/sports/watching"), { timeout: 30000 });
    await page.click(`${card} [data-night-in]`);
    const at = await words(page, `${card} [data-night-in]`);
    await heard;
    await page.waitForTimeout(500);
    return at;
  };

  async function together() {
    await gone();
    try {
      const a = await as("alex");
      await tab(a.page);
      await a.page.locator(card).waitFor({ timeout: 15000 }).catch(() => {});
      ok((await nights(a.page)) === 1 && (await words(a.page, `${card} [data-night-says]`)) === "Nobody’s in yet" && /8:15 PM/.test(await words(a.page, `${card} [data-between]`)), "Thursday's one game heads What's on: when it is, and nobody's in yet", await words(a.page, "[data-whats-on]"));
      none(await cut(a.page), "nobody in: nothing cut");
      await whole(a.page, "together-1-nobody");
      ok((await tapIn(a.page)) === "You’re in" && (await words(a.page, `${card} [data-night-says]`)) === "Just you so far", "one tap, and I'm in", await words(a.page, card));
      ok((await marks()) === "alex in", "said, and not watching anything", await marks());
      const c = await as("casey");
      await tab(c.page);
      ok((await words(c.page, `${card} [data-night-says]`)) === "Alex’s in", "a friend sees who is", await words(c.page, card));
      await tapIn(c.page);
      ok((await words(c.page, `${card} [data-night-says]`)) === "You and Alex are in", "and is in too", await words(c.page, card));
      await shot(c.page, "together-2-two");
      const hub = await c.page.evaluate(async (couch) => (await (await fetch(`/api/couches/${couch}/hub`)).json()).watching.filter((w) => w.kind === "sport").length, W.couch);
      ok(hub === 0, "nobody's said to be watching a game that hasn't started", `${hub}`);
      await tapIn(c.page);
      ok((await words(c.page, `${card} [data-night-says]`)) === "Alex’s in" && (await marks()) === "alex in", "a second tap: not after all", await words(c.page, card));
      await c.close();
      await a.close();
      for (const width of [320, 360, 412]) {
        const p = await as("alex", { width });
        await tab(p.page);
        none(await cut(p.page), `${width} wide, the night's card: nothing cut`);
        await whole(p.page, `together-w${width}`);
        await p.close();
      }
    } finally {
      await gone();
    }
  }

  /** What stands on the tab, in the order it's read. */
  const order = (page) => page.evaluate(() => [...document.querySelectorAll("[data-due-plate], [data-nothing-due], [data-night], [data-doing], [data-big-day], [data-whats-on]")].map((e) => ["duePlate", "nothingDue", "night", "doing", "bigDay", "whatsOn"].find((k) => k in e.dataset)));
  /** Half past eight: nobody's opened it yet; then casey has it open, and sam said he'd be in. */
  async function nighton() {
    await gone();
    {
      const p = await as("alex");
      await tab(p.page);
      const [says, stands] = [await words(p.page, card), await order(p.page)];
      ok(/Nobody’s watching yet/.test(says) && /Watch along/.test(says), "on now and nobody's opened it: it's there all the same", says);
      ok(stands.indexOf("night") === 1 && stands.indexOf("doing") > 1 && stands.indexOf("whatsOn") > 1, "first on the tab, under what's due", stands);
      ok(!/Nothing yet/.test(await words(p.page, "[data-whats-on]")), "and What's on doesn't say nothing is");
      await whole(p.page, "nighton-0-nobody");
      await p.close();
    }
    const mark = async (who, at) => pool.query("INSERT INTO sports_watching (couch_id, game_id, user_id, league, created_at, starts_at) VALUES ($1, $2, $3, $4, $5, $6)", [W.couch, GAME, await id(who), NFL, at, KICKOFF]);
    try {
      await pool.query(`UPDATE "user" SET name = 'Sam' WHERE username = 'zt_nd_sam'`);
      await mark("sam", "2026-12-24T23:00:00Z");
      await mark("casey", "2026-12-25T01:20:00Z");
      const a = await as("alex");
      await tab(a.page);
      const says = await words(a.page, card);
      ok(/Casey’s watching/.test(says) && /Watch along/.test(says) && !/I’m in/.test(says), "on now: who's watching, and the way to it", says);
      none(await cut(a.page), "on now: nothing cut");
      await whole(a.page, "nighton-1-alex");
      await a.close();
      for (const width of [320, 412]) {
        const p = await as("alex", { width });
        await tab(p.page);
        none(await cut(p.page), `${width} wide, on now: nothing cut`);
        await shot(p.page, `nighton-first-w${width}`);
        await whole(p.page, `nighton-w${width}`);
        await p.close();
      }
      // Riley hides scores: who's watching goes as a game ends, so she's told only who said they'd be in.
      const r = await as("riley");
      await tab(r.page);
      const held = await words(r.page, card);
      ok(/Score hidden/.test(held) && /(Casey and Sam|Sam and Casey) are in/.test(held) && !/watching/.test(held.replace("Watch along", "")), "scores hidden: who said they'd be in, and never who's still watching", held);
      await whole(r.page, "nighton-2-riley");
      await r.page.click(`${card} [data-night-watch]`);
      await r.page.waitForFunction(() => new URLSearchParams(location.search).get("page") === "live", null, { timeout: 60000 });
      ok(true, "and it opens the watch along");
      await r.close();
      ok(/riley watching/.test(await marks()), "which says she's watching", await marks());
    } finally {
      await gone();
      await pool.query("DELETE FROM sports_places WHERE game_id = $1", [GAME]);
    }
  }
  /** Twenty to midnight, and it's finished (--done=401873140:17-24): it isn't first any more, nor anywhere as a night to be in. */
  async function nightover() {
    await gone();
    const mark = async (who, at) => pool.query("INSERT INTO sports_watching (couch_id, game_id, user_id, league, created_at, starts_at) VALUES ($1, $2, $3, $4, $5, $6)", [W.couch, GAME, await id(who), NFL, at, KICKOFF]);
    try {
      await mark("sam", "2026-12-24T23:00:00Z");
      await mark("casey", "2026-12-25T01:20:00Z");
      for (const width of [390, 412]) {
        const a = await as("alex", { width });
        await tab(a.page);
        ok((await nights(a.page)) === 0, `over, at ${width}: the card's gone`, await words(a.page, "[data-night]"));
        ok((await order(a.page))[1] !== "night", "and what's after what's due is what was", await order(a.page));
        none(await cut(a.page), "over: nothing cut");
        await whole(a.page, `nightover-w${width}`);
        await a.close();
      }
      // Held, it's over by the clock alone, which gives it four hours: she isn't told by its going.
      const r = await as("riley");
      await tab(r.page);
      const held = await words(r.page, card);
      ok(/Score hidden/.test(held) && !/watching/.test(held.replace("Watch along", "")), "scores hidden: still there, so its going tells her nothing", held);
      await whole(r.page, "nightover-held");
      await r.close();
    } finally {
      await gone();
    }
  }
  void api;
  void PASS;
  return {
    together: { at: EVENING, what: "Thursday, half past six: who's watching tonight's game", go: together },
    nighton: { at: ON, what: "and once it's on", go: nighton },
    nightover: { at: OVER, what: "and once it's over", go: nightover },
  };
};
