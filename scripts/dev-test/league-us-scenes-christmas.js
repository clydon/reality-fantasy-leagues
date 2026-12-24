// Dev-only: league-us-scenes.js's Christmas (docs/design-round/league-games-spec.md, 7, "The big days"): the NBA's five and the NFL's three, picked on the
// league's own Games tab by somebody who never does sports, with nobody's picks in and with two people's; found from Games, Play on a sport; and that
// night, by somebody who hides scores. It leaves its picks behind: run it on a database of its own (a copy of friend-week-world.js's).
"use strict";
const MORNING = "2026-12-25T09:30:00-05:00";
const NIGHT = "2026-12-25T17:40:00-05:00";
const NBA = "basketball/nba";

module.exports = (t) => {
  const { W, NFL, PASS, BASE, arg, api, pool, rows, ok, none, as, tab, ready, back, words, table, cut, shot, whole, id, settle } = t;
  const AT = `/api/sports/couch/picks?couch=${W.couch}`;
  const day = "[data-big-day]";
  /** The day's rows, as they're drawn: the two sides, which is picked, and who's under each. */
  const games = (page) => page.evaluate(() => [...document.querySelectorAll("[data-big-game]")].map((g) => ({ id: g.dataset.bigGame, sides: [...g.querySelectorAll("[data-slate-pick]")].map((b) => b.dataset.slatePick), mine: g.querySelector("[data-slate-mine]")?.dataset.slateMine ?? null, says: g.innerText.replace(/\s+/g, " ").trim() })));
  const pick = async (page, game, side) => {
    const heard = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/api/sports/couch/picks"), { timeout: 30000 });
    await page.click(`[data-big-game="${game}"] [data-slate-pick="${side}"]`);
    const at = await page.getAttribute(`[data-big-game="${game}"] [data-slate-pick="${side}"]`, "aria-pressed");
    const r = await heard;
    await page.waitForTimeout(1200);
    return { at, status: r.status() };
  };
  const onSheet = async (who) => (await rows("SELECT a.answer FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 LEFT JOIN game_answers a ON a.league_id = l.id AND a.player_id = m.player_id WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.name = $3", [W.couch, await id(who), "Pick'em · Christmas"])).map((r) => r.answer);
  /** What her Home has of sports: whether anything of hers is one, and what it asks of her in one. */
  const home = (page) => page.evaluate(async () => ((h) => ({ sports: h.sports, asked: h.moves.map((m) => `${m.leagueName}: ${m.text}`).filter((n) => /christmas|week|dec 25/i.test(n)) }))(await (await fetch("/api/me/home")).json()));

  async function christmas() {
    const { page, close } = await as("casey");
    await tab(page, NBA);
    const five = await games(page);
    ok(/^christmas$/i.test(await words(page, `${day} h2`)) && five.length === 5 && five.every((g) => g.sides.length === 2), "the NBA on Christmas morning, to somebody who follows no sport: Christmas, and five games to pick", JSON.stringify(five));
    ok((await words(page, "[data-big-says]")) === "Tap who you think wins.", "one line says what a pick is", await words(page, "[data-big-says]"));
    ok(!(await page.locator("[data-due-plate]").count()), "and nothing else asks for them");
    none(await cut(page), "nobody's picks in: nothing cut");
    await shot(page, "christmas-1-nobody");
    await whole(page, "christmas-2-nobody-whole");
    // Two of them pick, from their own phones.
    for (const [who, n] of [["riley", 5], ["sam", 3]]) {
      const me = await api({ user: `zt_nd_${who}`, pass: PASS, keep: true });
      const r = await me.call("POST", AT, { league: NBA, picks: Object.fromEntries(five.slice(0, n).map((g, i) => [g.id, g.sides[who === "sam" ? 1 : i % 2]])) });
      ok(r.status === 200 && !r.body.refused.length, `${who} picks ${n}`, JSON.stringify(r.body).slice(0, 200));
    }
    await tab(page, NBA);
    await page.waitForFunction(() => /picked/.test(document.querySelector("[data-big-says]")?.textContent ?? ""));
    ok((await words(page, "[data-big-says]")) === "Tap who you think wins. Riley and Sam have picked.", "it says who has, before she's tapped a thing", await words(page, "[data-big-says]"));
    ok(/Riley/.test((await games(page))[0].says) && /Sam/.test((await games(page))[0].says), "and each under the side they took, as on the week's own picks", (await games(page))[0].says);
    await shot(page, "christmas-3-two");
    await whole(page, "christmas-4-two-whole");
    // Her own: two taps, two picks.
    const one = await pick(page, five[0].id, five[0].sides[1]);
    ok(one.at === "true" && one.status === 200, "a tap is a pick, at once", JSON.stringify(one));
    await pick(page, five[1].id, five[1].sides[0]);
    ok(/^You’ve picked 2 of 5\./.test(await words(page, "[data-big-says]")), "and it counts them", await words(page, "[data-big-says]"));
    const hers = await onSheet("casey");
    ok(hers.length === 1 && Object.keys(hers[0] ?? {}).length === 2 && (await onSheet("riley")).length === 1, "on the couch's one sheet", JSON.stringify(hers));
    const h = await home(page);
    ok(!h.sports && !h.asked.length && !(await page.locator("[data-on]").count()), "nobody chases her for the other three, and her Home has no sport on it still", JSON.stringify(h));
    await whole(page, "christmas-5-mine");
    // Her way back to them, from Games: among her own there, as a sport's picks and never as a show's game.
    await page.goto(`${BASE}/games`);
    await page.waitForSelector("[data-games-yours] [data-games-one]", { timeout: 60000 });
    await page.waitForTimeout(1500);
    const card = await words(page, "[data-games-yours]");
    ok(/Christmas picks NBA/.test(card) && !/\bEp \d|question/i.test(card), "her own row on Games has them", card);
    await shot(page, "christmas-9-games");
    await page.click("[data-games-all]");
    await page.waitForSelector("[data-your-sports] [data-your-game]", { timeout: 60000 });
    await page.waitForTimeout(1500);
    const list = await words(page, "[data-your-sports]");
    ok(/Christmas picks/.test(list) && !/\bEp \d|question/i.test(list), "and so has the whole list of them", list);
    await shot(page, "christmas-10-all");
    await tab(page, NBA);
    ok((await games(page)).slice(0, 2).map((g) => g.mine).join() === [five[0].sides[1], five[1].sides[0]].join(), "they're there when she comes back", JSON.stringify((await games(page)).map((g) => g.mine)));
    // Changed, then taken back, both of them: as if she'd never been.
    await pick(page, five[0].id, five[0].sides[0]);
    ok((await onSheet("casey"))[0]?.[five[0].id] === five[0].sides[0], "a tap on the other side changes it");
    await pick(page, five[0].id, five[0].sides[0]);
    await pick(page, five[1].id, five[1].sides[0]);
    ok(!(await onSheet("casey")).length && (await onSheet("riley")).length === 1, "tapped again, they're taken back, and she's on no sheet", JSON.stringify(await onSheet("casey")));
    // The game's own page is a tap on its hour, and Back is here.
    await page.click(`[data-big-game="${five[2].id}"] [data-slate-bug]`);
    await page.waitForFunction((g) => location.pathname.endsWith(`/game/${g}`), five[2].id);
    await page.waitForTimeout(1200);
    await back(page);
    await page.waitForSelector(day);
    // The other way in: Games, Play on a sport.
    await page.goto(`${BASE}/games`);
    await page.click("[data-games-more]");
    await page.waitForSelector("[data-play-days] [data-play-game]", { timeout: 60000 });
    await settle(page);
    const line = await words(page, "[data-play-days]");
    ok(/^Christmas picks 5 NBA games: tap who you think wins.*Riley and Sam have picked$/.test(line), "Play on a sport has it by name, with what to do and who has", line);
    await shot(page, "christmas-6-play");
    await page.click("[data-play-days] [data-play-game]");
    await page.waitForSelector(day);
    ok(new URL(page.url()).pathname === "/league/basketball/nba/games", "and opens where it's picked", page.url());
    await close();

    // The sheet on its own page (what a result on the phone opens), to somebody on it: Christmas's there too, never a day's number.
    const r = await as("riley");
    const [own] = await rows("SELECT l.id, x.id AS season FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons x ON x.show_id = s.id AND x.season_number::text = l.settings->>'wikiSeason' WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND l.name = $2", [W.couch, "Pick'em · Christmas"]);
    await r.page.goto(`${BASE}/show/${own.season}/game/${own.id}`);
    await r.page.waitForSelector("[data-slate-pick]", { timeout: 60000 });
    await r.page.waitForTimeout(1500);
    const says = await words(r.page, "body");
    ok(/\bNBA Christmas picks\b/i.test(says) && !/\bDay \d|week's/i.test(says), "on its own page it's Christmas picks too", says.slice(0, 400));
    await whole(r.page, "christmas-8-sheet");
    await r.close();

    // The NFL's three, which are the week's: picked here, they're off what's left of it.
    const a = await as("alex");
    await tab(a.page, NFL);
    const three = await games(a.page);
    const left = async () => Number(/(\d+) winners?/.exec(await words(a.page, "[data-due-plate]"))?.[1]);
    const was = await left();
    ok(/^christmas$/i.test(await words(a.page, `${day} h2`)) && three.length === 3, "the NFL's three, under its week's plate", JSON.stringify(three.map((g) => g.says)));
    none(await cut(a.page), "the NFL's: nothing cut");
    await whole(a.page, "christmas-7-nfl");
    await pick(a.page, three[0].id, three[0].sides[0]);
    await a.page.waitForFunction((n) => Number(/(\d+) winners?/.exec(document.querySelector("[data-due-plate]")?.textContent ?? "")?.[1]) === n, was - 1, { timeout: 15000 }).catch(() => {});
    ok((await left()) === was - 1, "one picked there is one less of the week's", `${was}, then ${await left()}`);
    await a.close();
    for (const width of [320, 360, 412]) {
      const p = await as("casey", { width });
      await tab(p.page, NBA);
      none(await cut(p.page), `${width} wide, Christmas: nothing cut`);
      await whole(p.page, `christmas-w${width}`);
      await p.close();
    }
  }

  /** That evening: two of the five over. Riley hides scores; alex doesn't. */
  async function christmasnight() {
    // (What the hourly job would have kept of the ones that are over.)
    for (const [event, [a, h]] of arg("done").split(",").filter(Boolean).map((x) => [x.split(":")[0], x.split(":")[1].split("-").map(Number)]))
      await pool.query("UPDATE sports_events SET state = 'post', final = true, final_at = starts_at + interval '2.5 hours', teams = (SELECT jsonb_agg(t || jsonb_build_object('score', CASE WHEN (t->>'home')::boolean THEN $3::int ELSE $2::int END, 'winner', (t->>'home')::boolean = ($3::int > $2::int))) FROM jsonb_array_elements(teams) t) WHERE league = $4 AND event_id = $1", [event, a, h, NBA]);
    for (const who of ["riley", "alex"]) {
      const { page, close } = await as(who);
      await tab(page, NBA);
      await ready(page);
      const is = await games(page);
      const over = is.slice(0, 2).map((g) => g.says);
      if (who === "riley") ok(over.every((x) => /Hidden/i.test(x) && !/Final|\d{2,3}-\d{2,3}|\d+W/.test(x)) && !is.some((g) => /\d+W/.test(g.says)), "scores hidden: a game that's over says it's hidden, and nothing of how it went or of anybody's record", JSON.stringify(is.map((g) => g.says)));
      else ok(over.every((x) => /Final/i.test(x) && /\d{2,3}-\d{2,3}/.test(x)), "scores shown: how they went", JSON.stringify(over));
      ok(is[0].sides.length === 0 && is[4].sides.length === 2, "one that's begun takes no more picks; one to come does");
      console.log(`     ${who}: ${(await table(page)).map((p) => `${p.name}: ${Object.values(p.cells).join(", ")}`).join(" / ")}`);
      none(await cut(page), `${who}, that night: nothing cut`);
      await whole(page, `night-${who}`);
      await close();
    }
  }
  return {
    christmas: { at: MORNING, what: "Christmas morning: somebody who never does sports", go: christmas },
    christmasnight: { at: NIGHT, what: "Christmas, twenty to six: two of the five over", go: christmasnight },
  };
};
