// Dev-only: what league-us-walk.js walks, one scene a person and a moment (docs/design-round/league-games-spec.md, 7). Each: `at`, the world's clock; `what`,
// in a line; `go`. In the order they're in, since the clock only goes forward. The numbers are friend-week-world.js's own: its header has who picked what.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
"use strict";
const SUNDAY = "2026-12-20T20:10:00-05:00";
const NIGHT = "2026-12-24T00:40:00-05:00";
const [WEEK14, WEEK15] = ["2026-12-09", "2026-12-16"];

module.exports = (t) => {
  const { W, NFL, PASS, arg, api, pool, rows, ok, same, none, as, tab, ready, back, words, table, lines, cut, shot, whole } = t;
  const id = async (who) => (await rows(`SELECT id FROM "user" WHERE username = $1`, [`zt_nd_${who}`]))[0].id;
  const PAIR = "[data-pair] [data-you-and]";
  const WEEK = "[data-week] [data-everybodys]";
  const settle = (page) => page.waitForTimeout(650);
  const openFriend = async (page, who) => (await page.click(`[data-doing-row="${who}"] [data-doing-open]`), await page.waitForSelector(PAIR), await settle(page));
  const openWeek = async (page) => (await page.click('[data-doing-door="week"]'), await page.waitForSelector(WEEK), await settle(page));
  /** Each of the pair's lists: how many games, and what's said beside its heading. */
  const groups = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-pair-group]")].map((g) => [g.dataset.pairGroup, [g.querySelectorAll("[data-pair-game]").length, g.querySelector("h3 + span")?.textContent ?? null]])));
  const names = async (page) => (await table(page)).map((p) => p.name);

  // ---------- Thursday, 12:40 AM ----------

  async function owner() {
    const [{ page, close }, riley] = [await as("alex"), await id("riley")];
    await tab(page);
    await shot(page, "owner-1-first");
    const plate = await words(page, "[data-due-plate]");
    ok([/week 16/i, /16 winners to pick/, /The first game starts at 8:15 PM tonight/, /Make your picks/].every((re) => re.test(plate)), "what's due: which week, how many, when the first one starts", plate);
    same(await table(page), [{ name: "Riley", cells: { last: "9 of 15", season: "9 of 15" } }, { name: "You", cells: { last: "5 of 9", season: "9 of 22" } }], "a friend's week beside mine, with nothing tapped");
    none(await cut(page), "the tab: nothing cut, past the edge or too small to tap");

    // The friend, one tap; Back leaves me where I was.
    await page.evaluate(() => scrollTo(0, 90));
    const from = await page.evaluate(() => scrollY);
    await openFriend(page, riley);
    same(await groups(page), { differ: [4, "You got 1, Riley got 3"], same: [6, "4 right"], onlyThem: [6, "2 right"] }, "the two of us, game by game, where we split first");
    none(await cut(page), "you and a friend: nothing cut");
    await whole(page, "owner-2-pair");
    await page.click('[data-pair] [data-step="before"]');
    await page.waitForFunction((r) => document.querySelector("[data-pair]")?.dataset.round === r && !!document.querySelector("[data-pair] [data-you-and]"), WEEK14);
    ok(/Week 14/.test(await words(page, "[data-pair] [data-step-at]")) && Object.keys(await groups(page)).join() === "onlyYou", "the week before: Week 14, only mine");
    await page.click(`[data-pair-turn="${WEEK15}"]`);
    await page.waitForFunction((r) => document.querySelector("[data-pair]")?.dataset.round === r, WEEK15);
    ok(/Last week/.test(await words(page, "[data-pair] [data-step-at]")), "a week's bars open that week");
    await back(page);
    ok(!(await page.locator("[data-pair]").count()) && Math.abs((await page.evaluate(() => scrollY)) - from) < 3, "Back is the tab, where I was", `scrolled ${await page.evaluate(() => scrollY)}, was ${from}`);

    // The week's games; you and them from there, and back to it; a game of it, and back to that game.
    ok((await words(page, '[data-doing-door="week"]')) === "Last week’s games", "the way to last week's games says so");
    await openWeek(page);
    const heads = () => page.evaluate(() => [...document.querySelectorAll("[data-sheet-head]")].map((h) => h.innerText.replace(/\s+/g, " ").trim()));
    ok((await page.locator("[data-sheet-line]").count()) === 16 && /^You 5 of 9$/.test((await heads())[0]) && /^Riley 9 of 15$/.test((await heads())[1]), "everybody's picks on all sixteen, me first", (await heads()).join(" / "));
    none(await cut(page), "the week's games: nothing cut");
    await whole(page, "owner-3-week");
    await page.click(`[data-sheet-head="${riley}"]`);
    await page.waitForSelector(PAIR);
    await settle(page);
    ok(/Week 15/.test(await page.evaluate(() => document.querySelector("[data-pair]").closest("[role=dialog]").querySelector("button").innerText)), "opened from the week, its way back is the week");
    await back(page);
    ok((await page.locator(WEEK).count()) === 1, "and Back is the week");
    const game = "401873137";
    await page.click(`[data-week] [data-round-game="${game}"]`);
    await page.waitForFunction((g) => location.pathname.endsWith(`/game/${g}`), game);
    await page.waitForTimeout(1800);
    await shot(page, "owner-4-game");
    await back(page);
    await page.waitForSelector(`[data-week] [data-sheet-line="${game}"]`);
    await settle(page);
    ok(await page.evaluate((g) => ((r) => r.top > 0 && r.bottom < innerHeight)(document.querySelector(`[data-week] [data-sheet-line="${g}"]`).getBoundingClientRect()), game), "Back from a game is the week, at that game");
    await back(page);
    await season(page, riley);
    await start(page, "owner-5");

    // The button makes the week's sheet and opens it; it's never a line of its own in What's on.
    await page.click("[data-due-go]");
    await page.waitForFunction(() => /\/show\/.+\/game\//.test(location.pathname), null, { timeout: 90000 });
    const made = await page.evaluate(() => location.pathname.split("/").pop());
    await page.waitForTimeout(3500);
    await shot(page, "owner-6-picks");
    await back(page);
    await ready(page);
    ok(/16 winners to pick/.test(await words(page, "[data-due-plate]")) && !(await lines(page)).some((l) => /picks|pick.em/i.test(l)), "the sheet it made is the same sixteen, said once", (await lines(page)).join("\n       "));
    await pool.query("UPDATE leagues SET deleted_at = now() WHERE id = $1", [made]);
    await close();
  }

  /** The season between us, and each of its ways on with its way back. */
  async function season(page, riley) {
    await page.click('[data-doing-door="season"]');
    await page.waitForSelector("[data-season] [data-how-often]");
    await page.waitForFunction(() => !document.querySelector("[data-season] .animate-pulse"));
    await settle(page);
    const often = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("[data-often]")].map((l) => [l.dataset.often, [...l.children].slice(1).map((c) => c.innerText.replace(/\s+/g, " ").trim())])));
    // (Nobody kept these games' odds here, so the favorite and the underdog have nothing to say, and aren't asked.)
    ok(often.every?.join() === "41% 9 of 22,60% 9 of 15" && often.own?.length === 2 && !often.favorite && !often.underdog, "how often each of us is right, on everything and on our own teams' games", JSON.stringify(often));
    ok((await page.locator("[data-won]").evaluateAll((xs) => xs.map((x) => x.getAttribute("aria-label")))).join() === "Week 12: nobody,Week 13: You,Week 14: nobody,Week 15: Riley", "who won each week", (await page.locator("[data-won]").evaluateAll((xs) => xs.map((x) => x.getAttribute("aria-label")))).join());
    none(await cut(page), "the season: nothing cut");
    await whole(page, "owner-7-season");
    const wayBack = () => page.evaluate(() => [...document.querySelectorAll("[role=dialog]")].filter((d) => getComputedStyle(d).visibility !== "hidden").pop().querySelector("button").innerText.trim());
    for (const [tap, there, what] of [[`[data-season-door="${riley}"]`, PAIR, "you and a friend"], [`[data-won="${WEEK15}"]`, WEEK, "a week"], ['[data-season-door="mine"]', "[data-your-picks]", "your own picks"]]) {
      await page.click(tap);
      await page.waitForSelector(there);
      await settle(page);
      ok(/Our season/.test(await wayBack()), `the season, then ${what}: its way back is the season`, await wayBack());
      await back(page);
      ok((await page.locator("[data-season]").count()) === 1, "and Back is");
    }
    await back(page);
  }

  /** Start a game, each length of it, another game chosen, and into the app's own Start with its way back. */
  async function start(page, name) {
    await page.click("[data-start-a-game]");
    await page.waitForSelector("[data-start-by-length]");
    await settle(page);
    const lengths = await page.evaluate(() => [...document.querySelectorAll("[data-length]")].map((b) => [b.dataset.length, b.textContent]));
    console.log(`     Start a game: ${lengths.map((l) => l[1]).join(", ")}`);
    for (const [l] of lengths) {
      await page.click(`[data-length="${l}"]`);
      await page.waitForTimeout(l === "season" ? 2500 : 350);
      none(await cut(page), `Start a game, ${l}: nothing cut`);
      await shot(page, `${name}-start-${l}`);
    }
    if (!lengths.some(([l]) => l === "night")) return void (await page.keyboard.press("Escape"), await settle(page));
    await page.click('[data-length="night"]');
    if (await page.locator("[data-start-another]").count()) {
      await page.click("[data-start-another]");
      await page.waitForSelector("[data-choose-game]");
      await shot(page, `${name}-which`);
      // One still to come (the ones on now are offered what's left of them, which isn't the catalog's).
      const other = await page.evaluate(() => [...document.querySelectorAll("[data-choose-game] section")].filter((s) => s.querySelector("h3").textContent !== "On now").flatMap((s) => [...s.querySelectorAll("[data-choose]")]).filter((b) => b.getAttribute("aria-pressed") !== "true")[1].dataset.choose);
      await page.click(`[data-choose="${other}"]`);
      await page.waitForSelector("[data-start-by-length]");
    }
    const kind = page.locator("[data-start-kind]").first();
    const what = await kind.getAttribute("data-start-kind");
    await kind.click();
    await page.waitForSelector("[data-gallery]", { timeout: 90000 });
    await page.waitForTimeout(2500);
    ok((await page.locator("[data-gallery]").getAttribute("data-gallery-base-open")) === what, `${what} opens ready to start`, await words(page, "[data-gallery]"));
    await shot(page, `${name}-into`);
    for (let i = 0; i < 3 && !(await page.locator("[data-start-by-length]").count()); i++) {
      await page.locator("[data-sheet-back]").last().click();
      await page.waitForTimeout(900);
    }
    ok((await page.locator("[data-start-by-length]").count()) === 1, "its way back is Start a game again");
    await page.keyboard.press("Escape");
    await settle(page);
  }

  async function widths() {
    const riley = await id("riley");
    for (const width of arg("widths", "320,360,412").split(",").map(Number)) {
      const { page, close } = await as("alex", { width });
      await tab(page);
      none(await cut(page), `${width} wide, the tab: nothing cut`);
      await whole(page, `w${width}-tab`);
      await openFriend(page, riley);
      none(await cut(page), `${width} wide, you and a friend: nothing cut`);
      await whole(page, `w${width}-pair`);
      await back(page);
      await openWeek(page);
      none(await cut(page), `${width} wide, the week's games: nothing cut`);
      await whole(page, `w${width}-week`);
      await back(page);
      await page.click("[data-start-a-game]");
      await page.waitForSelector("[data-start-by-length]");
      await settle(page);
      none(await cut(page), `${width} wide, Start a game: nothing cut`);
      await shot(page, `w${width}-start`);
      await close();
    }
  }

  return {
    ...require("./league-us-scenes-regulars")({ ...t, id, PAIR, WEEK, settle, openFriend, openWeek, start }),
    ...require("./league-us-scenes-sunday")({ ...t, id, SUNDAY, NIGHT, WEEK15, PAIR, WEEK, settle, openFriend, openWeek, groups }),
    owner: { at: NIGHT, what: "the user's own moment: a friend's week found with no tap, opened with one, and Back from everything", go: owner },
    widths: { at: NIGHT, what: "the same pages on narrow and wide phones", go: widths },
    ...require("./league-us-scenes-sheet")({ ...t, id, NIGHT, WEEK, settle }),
    ...require("./league-us-scenes-nights")({ ...t, id }),
    ...require("./league-us-scenes-stranger")(t),
    ...require("./league-us-scenes-christmas")({ ...t, id, settle }),
    ...require("./league-us-scenes-others")({ ...t, id, W, NFL, PASS, NIGHT, PAIR, WEEK, settle, openFriend, openWeek, names, start, api, ready }),
  };
};
