// Dev-only: league-us-scenes.js's others: somebody who only watches, somebody on no couch, a couch of one, a couch of eleven who pick; what the tab asks
// the server for; and, on any couch, each of somebody's leagues.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
"use strict";
/** Made up, as everybody here is. */
const CROWD = ["Mo", "Lena", "Theo", "Ines", "Kit", "Bea", "Omar", "Jo", "Nell"];

module.exports = (t) => {
  const { W, NFL, PASS, BASE, arg, api, pool, rows, ok, none, as, tab, ready, back, words, table, lines, cut, shot, whole, id, offCouch, NIGHT, PAIR, WEEK, settle, openFriend, openWeek, names, start } = t;

  async function watcher() {
    const [{ page, close }, riley] = [await as("casey"), await id("riley")];
    await tab(page);
    ok(!(await page.locator("[data-due-plate]").count()) && (await names(page)).join() === "Riley,Alex", "asked for nothing, and not in the table", `${await words(page, "[data-due-plate]")} ${await names(page)}`);
    await whole(page, "watcher-1-tab");
    await openFriend(page, riley);
    ok(/No picks/.test(await words(page, PAIR)), "beside a friend: no picks, never a nought", await words(page, PAIR));
    await whole(page, "watcher-2-pair");
    await close();
  }

  const alone = async () => offCouch(await id("jordan"), aloneOn);
  async function aloneOn() {
    const { page, close } = await as("jordan");
    await tab(page);
    ok((await page.getAttribute("[data-league-games-tab]", "data-couch")) === "no" && !(await page.locator("[data-doing]").count()) && (await page.locator("[data-couch-line]").count()) === 1, "on no couch: your own games, and the way to a couch");
    none(await cut(page), "alone: nothing cut");
    await whole(page, "alone-1-tab");
    await start(page, "alone-2");
    await close();
  }

  const nobody = async () => offCouch(await id("sam"), nobodyOn);
  async function nobodyOn() {
    const sam = await id("sam");
    const me = await api({ user: "zt_nd_sam", pass: PASS, keep: true });
    const made = await me.call("POST", "/api/couches", { name: "ZT One" });
    await me.call("POST", "/api/sports/follow", { league: NFL, follow: true });
    try {
      const { page, close } = await as("sam");
      await tab(page);
      ok(/Nobody’s picked yet/.test(await words(page, "[data-nobody-yet]")) && /16 winners to pick/.test(await words(page, "[data-due-plate]")), "nobody's picked yet, and the sixteen are there with nobody starting them", `${await words(page, "[data-nobody-yet]")} / ${await words(page, "[data-due-plate]")}`);
      none(await cut(page), "a couch of one: nothing cut");
      await whole(page, "nobody-1-tab");
      await page.click("[data-ask-a-friend]");
      await page.waitForTimeout(1200);
      await shot(page, "nobody-2-ask");
      await close();
    } finally {
      await pool.query("DELETE FROM couches WHERE id = $1", [made.body.id]);
      await pool.query("DELETE FROM league_follows WHERE user_id = $1", [sam]);
    }
  }

  /** Nine more with picks of their own in riley's sheet of Week 15: most of hers, some the other way. */
  async function crowd() {
    const { leagueId: l, seasonId } = W.games.week15;
    const casey = await id("casey");
    const [a] = await rows("SELECT question, episode, answer FROM game_answers WHERE league_id = $1 LIMIT 1", [l]);
    const teams = Object.fromEntries((await rows("SELECT event_id, teams FROM season_events WHERE season_id = $1 AND episode = $2", [seasonId, a.episode])).map((e) => [e.event_id, e.teams.map((x) => String(x.id))]));
    const side = (v) => (v && typeof v === "object" ? v.answer : v);
    for (const [i, name] of CROWD.entries()) {
      const who = `zt_us_${i}`;
      await pool.query(`INSERT INTO "user" SELECT (jsonb_populate_record(NULL::"user", to_jsonb(u) || jsonb_build_object('id', $1::text, 'name', $2::text, 'username', $1::text, 'displayUsername', $1::text, 'email', $1::text || '@example.com'))).* FROM "user" u WHERE u.id = $3`, [who, name, casey]);
      await pool.query("INSERT INTO couch_members (couch_id, user_id, role, joined_at) VALUES ($1, $2, 'member', now())", [W.couch, who]);
      await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'member')", [l, who, `p_${who}`]);
      const theirs = Object.entries(a.answer).filter((_, g) => (g * 7 + i * 3) % 11 > i % 4).map(([e, v], g) => [e, (g * 5 + i) % 3 ? side(v) : teams[e].find((x) => x !== side(v))]);
      await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, $2, $3, $4, $5)", [l, `p_${who}`, a.question, a.episode, JSON.stringify(Object.fromEntries(theirs))]);
    }
  }
  const nobodyElse = async () => {
    await pool.query("DELETE FROM game_answers WHERE player_id LIKE 'p\\_zt\\_us\\_%'");
    for (const x of ["league_memberships", "couch_members"]) await pool.query(`DELETE FROM ${x} WHERE user_id LIKE 'zt\\_us\\_%'`);
    await pool.query(`DELETE FROM "user" WHERE id LIKE 'zt\\_us\\_%'`);
  };
  async function big() {
    await nobodyElse();
    await crowd();
    try {
      const { page, close } = await as("alex");
      await tab(page);
      ok((await names(page)).length === 5 && (await names(page)).includes("You"), "eleven of us: the best few and me", (await names(page)).join());
      await whole(page, "big-1-tab");
      await page.click("[data-doing-all]");
      ok((await names(page)).length === CROWD.length + 2, "and all of us, a tap on", (await names(page)).join());
      await whole(page, "big-2-all");
      await openWeek(page);
      await whole(page, "big-3-week");
      await page.evaluate(() => document.querySelector("[data-everybodys] [class*='overflow-x-auto']").scrollBy(260, 0));
      const over = await page.evaluate(() => ((n) => n.getBoundingClientRect().left)(document.querySelector("[data-sheet-line] [data-round-game]")));
      ok(over >= 0, "the columns slide by, the names stay", `the first name stands at ${over}`);
      await shot(page, "big-4-slid");
      await close();
    } finally {
      await nobodyElse();
    }
  }

  async function asks() {
    const { page, close } = await as(arg("who", "alex"));
    const seen = [];
    page.on("request", (r) => r.url().includes("/api/") && seen.push(`${r.method()} ${decodeURIComponent(r.url().replace(BASE, ""))}`.slice(0, 150)));
    await page.goto(`${BASE}/league/${arg("leagues", NFL).split(",")[0]}/games`);
    await page.waitForSelector("[data-league-games-tab]");
    for (let n = -1; n !== seen.length; ) {
      n = seen.length;
      await page.waitForTimeout(3000);
    }
    console.log(`     asked ${seen.length} times as it opens:\n       ${[...seen].sort().join("\n       ")}`);
    await close();
  }

  async function leagues() {
    const { page, close } = await as(arg("who", "alex"));
    for (const league of arg("leagues", NFL).split(",")) {
      const key = league.split("/")[1];
      await tab(page, league);
      console.log(`     ${key}: ${(await words(page, "[data-due-plate]")) || (await words(page, "[data-nothing-due]")) || "nothing due"}\n       ${JSON.stringify(await table(page))}\n       ${(await lines(page)).join("\n       ")}`);
      none(await cut(page), `${key}: nothing cut`);
      await whole(page, `${key}-1-tab`);
      const friend = page.locator("[data-doing-row]:not([data-you]) [data-doing-open]").first();
      if (await friend.count()) {
        await friend.click();
        await page.waitForSelector(PAIR);
        await settle(page);
        none(await cut(page), `${key}, you and a friend: nothing cut`);
        await whole(page, `${key}-2-pair`);
        await back(page);
      }
      if (await page.locator('[data-doing-door="week"]').count()) {
        await page.click('[data-doing-door="week"]');
        await page.waitForSelector(`${WEEK}, [data-week] [data-game-lines]`);
        await settle(page);
        none(await cut(page), `${key}, a round's games: nothing cut`);
        await whole(page, `${key}-3-week`);
        await back(page);
      }
      await start(page, `${key}-4`);
    }
    await close();
  }
  /** Each of the busiest couch on a copy: the tab, somebody else on it, every week the arrows reach, and the season. Nobody's name is said. */
  async function copy() {
    const crypto = require("crypto");
    const people = await rows("SELECT m.user_id AS id FROM couch_members m WHERE m.couch_id = (SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC LIMIT 1) ORDER BY m.joined_at");
    for (const [i, p] of people.slice(0, 4).entries()) {
      const key = `copy${i + 1}`;
      const token = crypto.randomBytes(24).toString("hex");
      await pool.query('INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval \'2 days\', now(), now())', [crypto.randomUUID(), token, p.id]);
      const { page, close } = await as(key, { token });
      await tab(page);
      const is = await table(page);
      console.log(`     ${key}: ${is.map((x) => `${x.name === "You" ? "you" : "a friend"} ${Object.values(x.cells).join(", ")}`).join(" / ")}; ${(await lines(page)).length} on; ${await words(page, "[data-due-head]")}`);
      none((await cut(page)).map((x) => x.replace(/".*"/, "(a name)")), `${key}, the tab: nothing cut`);
      await whole(page, `${key}-1-tab`);
      const friend = page.locator("[data-doing-row]:not([data-you]) [data-doing-open]").first();
      if (await friend.count()) {
        await friend.click();
        await page.waitForSelector(PAIR);
        await settle(page);
        await whole(page, `${key}-2-pair`);
        await back(page);
      }
      if (i === 0) {
        await openWeek(page);
        for (let n = 0; n < 5; n++) {
          console.log(`       ${await words(page, "[data-week] [data-step-at]")}: ${await page.locator("[data-week] [data-sheet-line]").count()} games, ${await page.locator("[data-week] [data-game-lines] [data-on]").count()} more of ours`);
          await whole(page, `${key}-3-week${n}`);
          const step = page.locator('[data-week] [data-step="before"]');
          if (await step.isDisabled()) break;
          const was = await page.getAttribute("[data-week]", "data-week");
          await step.click();
          await page.waitForFunction((w) => document.querySelector("[data-week]").dataset.week !== w && !document.querySelector("[data-week] .animate-pulse"), was);
        }
        await back(page);
        await page.click('[data-doing-door="season"]');
        await page.waitForSelector("[data-season] [data-how-often]");
        await page.waitForTimeout(1500);
        await whole(page, `${key}-4-season`);
      }
      await close();
      await pool.query("DELETE FROM session WHERE token = $1", [token]);
    }
  }
  void ready;

  return {
    watcher: { at: NIGHT, what: "casey, who doesn't play", go: watcher },
    alone: { at: NIGHT, what: "jordan, on no couch", go: alone },
    nobody: { at: NIGHT, what: "sam, a couch of one that's never picked", go: nobody },
    big: { at: NIGHT, what: "eleven who pick", go: big },
    asks: { at: W ? NIGHT : null, what: "what the tab asks the server for as it opens", go: asks },
    leagues: { at: null, what: "each of somebody's leagues", go: leagues },
    copy: { at: null, what: "a copy of a real couch, as it is now", go: copy },
  };
};
