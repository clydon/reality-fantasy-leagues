// Dev-only: league-us-scenes.js's stranger: somebody who's never been here, sent the link to a week's picks. What it says to them, the account, the picks,
// one made, Back, and their first Home, as they'd have it: the first-time tour not turned off, nobody helping. It looks and says what it sees; what it holds
// to is short. On another checkout's source with --root. It leaves an account behind: give it a database of its own (a copy of friend-week-world.js's).
"use strict";
const TEATIME = "2026-12-24T17:30:00-05:00";
const SHORT = { width: 390, height: 844 };

module.exports = (t) => {
  const { W, NFL, PASS, BASE, api, rows, ok, words, cut, shot, whole, stranger: open } = t;
  /** What's on the screen without a scroll, in words. */
  const seen = (page) => page.evaluate(() => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const [n, e] = [walk.currentNode, walk.currentNode.parentElement];
      const text = n.textContent.replace(/\s+/g, " ").trim();
      if (!text || ["SCRIPT", "STYLE"].includes(e.tagName)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
      if (r.width > 1 && r.height > 1 && r.top < innerHeight && r.bottom > 0 && (e.contains(top) || top?.contains(e))) out.push(text);
    }
    return out.join(" | ");
  });
  const say = async (page, what) => console.log(`     ${what} (${new URL(page.url()).pathname}${new URL(page.url()).search})\n       ${(await seen(page)).slice(0, 1500)}`);
  const settled = async (page, ms = 1800) => (await page.waitForFunction(() => !document.querySelector(".animate-pulse"), null, { timeout: 60000 }).catch(() => {}), await page.waitForTimeout(ms));

  async function stranger() {
    const call = async (who) => api({ user: `zt_nd_${who}`, pass: PASS, keep: true });
    const [alex, riley] = [await call("alex"), await call("riley")];
    const games = await rows("SELECT event_id AS id, teams FROM sports_events WHERE league = $1 AND starts_at BETWEEN '2026-12-24T12:00:00Z' AND '2026-12-30T12:00:00Z' ORDER BY starts_at, event_id", [NFL]);
    const picks = (n, by) => Object.fromEntries(games.slice(0, n).map((g, i) => [g.id, String(g.teams[(i * by) % 2].id)]));
    const made = await alex.call("POST", `/api/sports/couch/picks?couch=${W.couch}`, { league: NFL, picks: picks(games.length, 1) });
    await riley.call("POST", `/api/sports/couch/picks?couch=${W.couch}`, { league: NFL, picks: picks(9, 3) });
    const { leagueId, seasonId } = made.body.sheet;
    const { code } = (await alex.call("GET", `/api/couches/${W.couch}/invite`)).body;

    const { page, close, wrong } = await open();
    const t0 = Date.now();
    const at = () => `${Math.round((Date.now() - t0) / 1000)} s in`;
    await page.goto(`${BASE}/join/${code}?game=${leagueId}`);
    await page.waitForSelector("[data-game-invite]:not([data-game-invite=loading])", { timeout: 60000 });
    await settled(page);
    await say(page, "1. the link, opened");
    await shot(page, "stranger-1-link");
    await page.click("[data-join-couch], [data-invite-play]");
    await page.waitForSelector("[data-who]", { timeout: 30000 });
    await page.waitForTimeout(900);
    await say(page, "2. Play it: who are you");
    await shot(page, "stranger-2-who");
    await page.fill("#you-name", "Kit");
    await page.fill("#you-password", "zt-pass-12345");
    await page.waitForTimeout(400);
    await shot(page, "stranger-3-filled");
    await page.click("[data-who-go]");
    await page.waitForFunction((g) => location.pathname.endsWith(`/game/${g}`), leagueId, { timeout: 60000 }).catch(() => {});
    const asked = await words(page, "[data-invite-where]");
    ok(!asked && page.url().endsWith(`/game/${leagueId}`), "nobody's asked how far they are in a sport: straight into the picks", `${asked} ${page.url()}`);
    await page.waitForTimeout(1200);
    await shot(page, "stranger-4-arrived");
    await settled(page);
    await say(page, `3. in the picks, ${at()}`);
    await shot(page, "stranger-5-picks");
    await whole(page, "stranger-6-picks-whole");
    const seat = await rows(`SELECT u.id FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = 'kit'`, [leagueId]);
    ok(seat.length === 1, "they're in it");
    // One pick.
    const first = page.locator("[data-slate-pick]").first();
    if (await first.count()) {
      await first.click();
      await page.waitForTimeout(2500);
      ok((await page.locator("[data-slate-pick][aria-pressed=true]").count()) === 1, "one tap, one pick");
      await say(page, "4. one pick made");
      await shot(page, "stranger-7-one");
    }
    // The page's own way back.
    await page.evaluate(() => scrollTo(0, 0));
    const was = page.url();
    // (Its bar is there twice: the one that comes down once the top's scrolled away is out of reach till then.)
    await page.locator("[data-game-back]:not([inert] *)").first().click();
    await page.waitForFunction((u) => location.href !== u, was, { timeout: 15000 }).catch(() => {});
    await settled(page, 800);
    ok(page.url() !== was, "its own way back goes somewhere", page.url());
    await say(page, "5. its own way back");
    await shot(page, "stranger-8-back");
    // Home, for the first time.
    await page.goto(`${BASE}/home`);
    await page.waitForTimeout(1500);
    await shot(page, "stranger-9-home-first");
    await settled(page, 2500);
    await say(page, `6. their first Home, ${at()}`);
    await shot(page, "stranger-10-home");
    // Under its first screen, a screen at a time (its picture is as tall as the phone, so a taller page is only a taller picture).
    for (let n = 1; n <= 5; n++) {
      const more = await page.evaluate(() => (scrollBy(0, innerHeight - 90), scrollY + innerHeight < document.documentElement.scrollHeight - 4));
      await page.waitForTimeout(900);
      await say(page, `6. Home, ${n} further down`);
      await shot(page, `stranger-11-home-${n}`);
      if (!more) break;
    }
    await page.evaluate(() => scrollTo(0, 0));
    console.log(`     nothing cut: ${(await cut(page).catch(() => [])).join(", ") || "yes"}`);
    // Whatever stands over it, put away.
    for (let i = 0; i < 6; i++) {
      const skip = page.locator("button:has-text('Skip'), button:has-text('Not now'), button:has-text('Close'), [aria-label=Close]").first();
      if (!(await skip.count()) || !(await skip.isVisible().catch(() => false))) break;
      console.log(`     (put away: ${(await skip.innerText().catch(() => "")) || (await skip.getAttribute("aria-label"))})`);
      await skip.click().catch(() => {});
      await page.waitForTimeout(1500);
      await shot(page, `stranger-12-home-${i + 1}`);
    }
    // Its one button; then Games, what it has for somebody who's here for football, and the league's own page.
    await page.locator("[data-stage] a:visible, [data-stage] button:visible").filter({ hasText: /picks/i }).first().click().catch(() => {});
    await settled(page);
    await say(page, "7. Home's one button");
    await shot(page, "stranger-13-button");
    for (const [n, path] of [["14-games", "/games"], ["15-nfl", `/league/${NFL}/games`]]) {
      await page.goto(`${BASE}${path}`);
      await settled(page);
      await say(page, n);
      await shot(page, `stranger-${n}`);
    }
    // Games leads with the sport for them: what they're in, what's on next to pick, and that league's Start a game.
    await page.goto(`${BASE}/games`);
    await page.waitForSelector("[data-games-sport] [data-big-day]", { timeout: 60000 }).catch(() => {});
    await settled(page);
    ok((await page.locator("[data-games-sport]").count()) === 1 && !(await page.locator("[data-games-more]").count()), "Games leads with the sport for somebody who watches no show");
    ok(!/episode/i.test(await words(page, "[data-games-page]")), "and nothing on it speaks of episodes", await words(page, "[data-games-page]"));
    await whole(page, "stranger-16-games-whole");
    const nothingCut = async (where) => {
      const bad = await page.evaluate(() => [...document.querySelectorAll("[data-games-page] *")].filter((e) => !e.children.length && e.textContent.trim() && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()));
      ok(!bad.length && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)), `nothing cut ${where}`, bad.join(", "));
    };
    await nothingCut("at 390");
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 780 });
      await page.waitForTimeout(700);
      await nothingCut(`at ${width}`);
      if (width === 320) await shot(page, "stranger-16-games-320");
    }
    await page.setViewportSize(SHORT);
    await page.click("[data-games-start]");
    await page.waitForSelector("[data-start-by-length]", { timeout: 30000 }).catch(() => {});
    await settled(page);
    await say(page, "16. Games, Start a game");
    await shot(page, "stranger-16-start");
    ok(/Tonight[^]*Texans at Eagles/.test(await words(page, "[data-start-by-length]")), "Start a game there opens on the game it stands under", await words(page, "[data-start-by-length]"));
    await page.locator("[data-start-by-length] [data-start-kind]").first().click().catch(() => {});
    await settled(page, 2500);
    await say(page, "16. and the first kind there");
    await shot(page, "stranger-16-start-kind");
    // All of them picked, by the page's own one tap for it, then Home and their notices.
    await page.goto(`${BASE}/show/${seasonId}/game/${leagueId}`);
    await settled(page);
    await page.click("[data-slate-fill]").catch(() => {});
    await page.waitForTimeout(3500);
    await say(page, "17. the likely winners, one tap");
    await shot(page, "stranger-17-all");
    await page.goto(`${BASE}/home`);
    await settled(page, 2500);
    await say(page, "18. Home, with all of them in");
    await shot(page, "stranger-18-home-all");
    await page.locator("[aria-label^=Notifications]").first().click().catch(() => {});
    await page.waitForTimeout(2000);
    await say(page, "19. their notices");
    await shot(page, "stranger-19-notes");
    // What they were left with, by the database.
    const [kit] = seat;
    console.log("    ", JSON.stringify({ couches: (await rows("SELECT c.name FROM couch_members m JOIN couches c ON c.id = m.couch_id WHERE m.user_id = $1", [kit.id])).length, leagues: (await rows("SELECT league FROM league_follows WHERE user_id = $1", [kit.id])).map((r) => r.league), shows: (await rows("SELECT s.name, f.following, f.seen_through FROM show_follows f JOIN show_seasons x ON x.id = f.season_id JOIN shows s ON s.id = x.show_id WHERE f.user_id = $1", [kit.id])), told: (await rows(`SELECT u.username, n.title, n.body FROM notifications n JOIN "user" u ON u.id = n.user_id WHERE n.created_at > now() - interval '20 minutes'`)) }));
    console.log(`     went wrong on the page: ${[...new Set(wrong)].join(" / ") || "nothing"}`);
    // Somebody with shows as well has the page they always had.
    const both = await t.as("alex");
    await both.page.goto(`${BASE}/games`);
    await both.page.waitForSelector("[data-games-more]", { timeout: 60000 });
    await settled(both.page);
    ok(!(await both.page.locator("[data-games-sport]").count()), "somebody with shows and a sport has Games as it was");
    await shot(both.page, "stranger-20-both");
    await both.page.goto(`${BASE}/home`);
    await settled(both.page, 2500);
    await shot(both.page, "stranger-21-both-home");
    await both.close();
    await close();
  }
  return { stranger: { at: TEATIME, what: "somebody new, from the link to a week's picks", go: stranger } };
};
