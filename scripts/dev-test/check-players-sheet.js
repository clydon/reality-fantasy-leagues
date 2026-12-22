// Dev-only check of a sports game's Players sheets ("Patriots players" under Team stats: src/new/sports/stats-panel.tsx TeamSheet, its order
// src/lib/sports/players-sheet.ts), on real games as ESPN has them, in a real browser at a phone's size. For each game, a team's sheet:
//   held       its score still hidden: the sheet opens all the same, and says nothing of who's been hurt since it began
//   counts     the line under its name ("22 starters · 13 out"), as the matchup read counts them
//   the switch football's Offense, Defense, Special teams: the first each time it opens, the chosen one the grey lift, a tap starts the
//              next list at its top, and neither the switch nor the sheet moves
//   the order  the read's own groups and people in the read's order, who's out at the bottom, nobody ruled out going in among who starts
//   the look   no words over words, 44 px taps, no errors in the page
// and a shot of each list's top and bottom at each size.
//
//   BASE=http://localhost:3099 node scripts/dev-test/check-players-sheet.js --game=football/nfl:401873139:17 [--game=basketball/nba:401910167:13:lakers ...]
//       [--sizes=390x844,390x667] [--out=.ui-atlas/players-sheet] [--who=alex]
//
// A game is its league, ESPN's event and team ids, and a name for its shots (else the team's). Needs the app (BASE, with ESPN to ask) and
// new-fixture.js up on its database (AUTH_DATABASE_URL); its person's own mark on each game is put back as it was. Real team logos in the
// shots: scripts/couch-team-pictures.js into the fixture's couch first. Prints PASS/FAIL.
/* eslint-disable @typescript-eslint/no-require-imports -- a plain node script, like the others here */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { open, api } = require("./browser");
const { overlapsIn } = require("./overlaps");
const fixture = require("./new-fixture");

const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/players-sheet"));
const SIZES = opt("sizes", "390x844,390x667").split(",").map((s) => s.split("x").map(Number));
const GAMES = args.filter((a) => a.startsWith("--game=")).map((a) => a.slice(7).split(":"));
const WHO = opt("who", "alex");
const signIn = { user: fixture.username(WHO), pass: fixture.PASSWORD };
let failures = 0;
const check = (ok, what, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== undefined ? `  (${JSON.stringify(detail).slice(0, 400)})` : ""}`);
  if (!ok) failures++;
};

/** The sheet as it stands: its line, the switch, each group's people and tags, where it is. */
const readSheet = (page) =>
  page.evaluate(() => {
    const body = document.querySelector("[data-team-sheet]");
    const sheet = body?.closest("[role=dialog]");
    if (!sheet) return null;
    const box = (el) => (({ top, height }) => ({ top: Math.round(top), height: Math.round(height) }))(el.getBoundingClientRect());
    return {
      line: sheet.querySelector(".type-sub")?.textContent ?? null,
      units: [...sheet.querySelectorAll("[data-team-unit]")].map((b) => ({ key: b.dataset.teamUnit, on: b.getAttribute("aria-checked") === "true", lift: b.classList.contains("chosen"), fill: getComputedStyle(b).backgroundColor, ...box(b) })),
      groups: [...body.querySelectorAll("[data-team-group]")].map((g) => ({ label: g.querySelector("h3").textContent, rows: [...g.querySelectorAll("[data-team-player]")].map((r) => ({ id: r.dataset.teamPlayer, place: r.querySelector(".text-detail").textContent, tag: r.querySelector(".type-kicker")?.textContent ?? null })) })),
      scroll: body.parentElement.scrollTop,
      sheet: box(sheet),
    };
  });

(async () => {
  if (!GAMES.length) throw new Error("say a game: --game=<league>:<event>:<team>[:<name>]");
  fs.mkdirSync(OUT, { recursive: true });
  const me = await api(signIn);
  for (const [league, event, team, named] of GAMES) {
    const game = (await me.call("GET", `/api/sports/matchup/game?league=${encodeURIComponent(league)}&event=${event}`)).body.game;
    const [away, home] = game.sides.map((s) => s.id);
    const m = (await me.call("GET", `/api/sports/matchup?league=${encodeURIComponent(league)}&event=${event}&away=${away}&home=${home}`)).body;
    const side = m.sides.find((s) => s.id === team);
    const name = named ?? side.short.toLowerCase().replace(/\W+/g, "-");
    const people = new Map(side.roster.map((p) => [p.id, p]));
    console.log(`\n${game.sides.map((s) => s.name).join(" at ")}, ${game.state === "pre" ? "to come" : game.state === "in" ? "on now" : "over"}: the ${side.short}`);
    for (const [width, height] of SIZES) {
      const { page, errors, close } = await open({ ...signIn, width, height });
      let shown = false;
      const shot = (what) => page.screenshot({ path: path.join(OUT, `${name}-${what}-${height}.png`) });
      const settle = async () => {
        await page.waitForTimeout(600);
        // Every picture in view, the couch's own for its teams too.
        await page.waitForFunction(() => [...document.querySelectorAll("img")].filter((i) => ((r) => r.width && r.bottom > 0 && r.top < innerHeight)(i.getBoundingClientRect())).every((i) => i.complete), null, { timeout: 15_000 }).catch(() => {});
      };
      const openSheet = async () => {
        await page.locator(`[data-stats-roster="${team}"]`).click();
        await page.waitForSelector("[data-team-sheet] [data-team-player]");
        await settle();
      };
      const shut = async () => {
        await page.keyboard.press("Escape");
        await page.waitForSelector("[data-team-sheet]", { state: "detached" });
      };
      try {
        await page.goto(`${process.env.BASE || "http://localhost:3000"}/league/${league}/game/${event}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
        await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
        await page.waitForSelector("[data-stats-doors]", { timeout: 60_000 });
        const since = side.roster.filter((p) => p.since).map((p) => p.id);
        if (await page.locator("[data-matchup-held]").count()) {
          await page.locator("[data-stats-doors]").scrollIntoViewIfNeeded();
          await settle();
          await shot("held-page");
          await openSheet();
          const tagged = [];
          for (const u of side.sheet.units.map((x) => x.key)) {
            if (side.sheet.units.length > 1) await page.locator(`[data-team-unit="${u}"]`).click();
            for (const g of (await readSheet(page)).groups) for (const r of g.rows) if (r.tag && since.includes(r.id)) tagged.push(r.id);
          }
          check(!tagged.length, `held (${height}): its players open, nothing of the ${since.length} hurt since it began`, tagged);
          await page.locator("[data-team-unit]").first().click().catch(() => {});
          await settle();
          await shot("held");
          await shut();
          await page.locator("[data-matchup-show-open]").click();
          await page.locator("[data-matchup-show]").click();
          shown = true;
          await page.waitForSelector("[data-matchup-held]", { state: "detached", timeout: 20_000 }).catch(() => {});
          if (await page.locator("[data-show-ask-show]").count()) await page.locator("[data-show-ask-show]").click();
        }
        await page.waitForSelector("[data-stats-doors]");
        await openSheet();
        const first = await readSheet(page);
        const counts = [side.sheet.starters != null ? `${side.sheet.starters} starters` : `${side.roster.length} on the roster`, side.sheet.out ? `${side.sheet.out} out` : null].filter(Boolean).join(" · ");
        check(first.line === counts, `its line (${height}): "${counts}"`, first.line);
        const units = side.sheet.units;
        check(units.length > 1 ? first.units.length === units.length && first.units[0].on : !first.units.length, units.length > 1 ? `the switch (${height}): ${units.map((u) => u.label).join(", ")}, the first chosen` : `no switch (${height})`, first.units);
        for (const [i, u] of units.entries()) {
          // From the bottom of the list before: the next one starts at its top.
          if (i) {
            await page.evaluate(() => document.querySelector("[data-team-sheet]").parentElement.scrollTo(0, 1e6));
            await page.locator(`[data-team-unit="${u.key}"]`).click();
            await settle();
          }
          const now = await readSheet(page);
          if (units.length > 1) {
            const on = now.units.find((x) => x.on);
            check(on.key === u.key && on.lift && now.units.filter((x) => x.lift).length === 1 && now.units.every((x) => x.height >= 44), `${u.label} (${height}): chosen by the lift alone, 44 px to tap`, now.units);
            check(now.scroll === 0 && now.sheet.top === first.sheet.top && now.sheet.height === first.sheet.height && now.units[0].top === first.units[0].top, `${u.label} (${height}): from its top, the switch and the sheet where they were`, { now: [now.scroll, now.sheet, now.units[0].top], was: [first.sheet, first.units[0].top] });
          }
          check(JSON.stringify(now.groups.map((g) => [g.label, g.rows.map((r) => r.id)])) === JSON.stringify(u.groups.map((g) => [g.label, g.rows.map((r) => r.id)])), `${u.label || "The team"} (${height}): ${u.groups.map((g) => `${g.label} ${g.rows.length}`).join(", ")}`, now.groups.map((g) => [g.label, g.rows.length]));
          check(!u.groups.some((g, k) => g.key === "out" && k < u.groups.length - 1) && !(u.groups.find((g) => g.key === "start")?.rows ?? []).some((r) => /^(O|D|IR|PUP|SUSP)$/.test(people.get(r.id).code ?? "") && !people.get(r.id).since), `${u.label || "The team"} (${height}): who's out at the bottom, none of them starting`);
          const over = await overlapsIn(page, height);
          check(!over.length, `${u.label || "The team"} (${height}): no words over words`, over);
          await shot(u.key);
          await page.evaluate(() => document.querySelector("[data-team-sheet]").parentElement.scrollTo(0, 1e6));
          await settle();
          await shot(`${u.key}-bottom`);
        }
        if (units.length > 1) {
          await shut();
          await openSheet();
          const again = await readSheet(page);
          check(again.units[0].on && again.scroll === 0, `opened again (${height}): ${units[0].label} first`, again.units);
        }
        check(!errors.length, `no errors in the page (${height})`, errors);
      } catch (e) {
        check(false, `${name} (${height})`, String(e.message).slice(0, 300));
        await shot("failed").catch(() => {});
      } finally {
        await close();
        if (shown) await me.call("DELETE", "/api/sports/shown", { league, event });
      }
    }
  }
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exitCode = failures ? 1 : 0;
})();
