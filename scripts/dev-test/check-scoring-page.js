// Dev-only check of a game's Scoring page (docs/design-round/scoring-spec.md, "Release 1, See it"; src/new/show/scoring-page.tsx, read
// from GET /api/leagues/[id]/points), on new-fixture.js's couch: the Weekly Lineup, results through Episode 5, alex (who runs it), riley
// and jordan at 5, sam at 3. Both halves are the real app's:
//   the read     what each person sees stops at their own mark (who's done it, their own episodes); each episode adds up a line a moment,
//                and comes to the number the standings have for it, and all of them to their season; somebody on the couch who isn't
//                playing sees the list and nothing of anybody's; a stranger, nothing; a pool and an Outlast have no such page
//   the page     at each --widths: How to play has one row to Scoring and no list of points; best at the top, the steps between worths,
//                the folds saying what's in them; See why's lines come to its number; back and on through the episodes; a line opens its
//                bar; a bar opens on who's done it, and a row there goes to the episode; Back comes back to the game; the ⋯ has Scoring;
//                your row in Scores opens See why on that episode; only whoever runs it has Change the points; nothing that changes a
//                number; How it works lists the show's as the same bars
//   the states   not started, a team of ten, a show where nothing costs points, one that's over for a seat, a long show name
// and at every width: nothing wider than the screen, no failed request, no page error.
//
//   BETTER_AUTH_URL=http://localhost:3035 npx next dev -p 3035        (another terminal)
// (or a built package: scripts/server/try-release.sh up <tgz> 3135, BASE=http://127.0.0.1:3135, SIGN_IN_RETRY=1 for its sign-in limit)
//   BASE=http://localhost:3035 node scripts/dev-test/check-scoring-page.js [outDir] [--widths=390,320] [--art] [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it; --art dresses it in the real show's picture, for looking at). PNGs in
// outDir when given (each view, and the whole page). zt rows only; refuses a non-local database. Never beside another check on
// new-fixture's couch.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-scoring-page runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--")) || null;
const widths = (args.find((a) => a.startsWith("--widths=")) || "--widths=390,320").slice(9).split(",").map(Number);
let failures = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
};
const r2 = (n) => Math.round(n * 100) / 100;
const sum = (xs) => r2(xs.reduce((t, x) => t + x, 0));
/** "5½", "−½", "+2.6": the page's numbers, read back. */
const num = (t) => {
  const s = t.trim().replace("+", "");
  const neg = s.startsWith("−");
  const m = /^(\d+(?:\.\d+)?)?(½)?$/.exec(s.replace("−", ""));
  return m ? (neg ? -1 : 1) * (Number(m[1] || 0) + (m[2] ? 0.5 : 0)) : NaN;
};

/** A league's state, changed by `f` and put back. */
async function change(pool, id, f) {
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
  const s = rows[0].state;
  f(s);
  await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [id, JSON.stringify(s)]);
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  if (out) fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool, { art: args.includes("--art") });
    const sid = fx.seasonId;
    const id = fx.leagues.lineup;
    if (args.includes("--art")) await pool.query("UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg', name = 'Survivor' WHERE slug = 'zt-nd-survivor'");
    await pool.query("INSERT INTO user_settings (user_id, ui) SELECT unnest($1::text[]), 'new' ON CONFLICT (user_id) DO UPDATE SET ui = 'new'", [Object.values(fx.users)]);
    // casey comes onto the couch and plays nothing on it: somebody watching.
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [fx.couchId, fx.users.casey]);
    // A game that starts with the next episode, a team of ten, and one where nothing costs points.
    const [soon, ten, kind] = await fixture.moreGames(pool, [
      { slug: "zt-nd-soon", name: "Second Half", type: "active-roster", players: ["alex", "riley"], commissioner: "riley", span: [6, 13] },
      { slug: "zt-nd-ten", name: "Big Teams", type: "active-roster", players: ["alex"], commissioner: "alex" },
      { slug: "zt-nd-kind", name: "Only Good Things", type: "active-roster", players: ["alex", "jordan"], commissioner: "jordan" },
    ]);
    await change(pool, ten, (s) => {
      const p = s.players[0].id;
      const team = s.castaways.slice(-10);
      s.castaways.forEach((c) => (c.ownerIds = team.includes(c) ? [p] : []));
      s.settings.activeSlots = 10;
      s.settings.benchSlots = 0;
      delete s.settings.game;
      for (const e of s.episodes) if (e.lineups) e.lineups[p] = team.map((c) => c.id);
    });
    await change(pool, kind, (s) => {
      const F = require("../../src/lib/game/state-logic.js").formatOf(s);
      const at = (s.settings.eventPoints ??= {});
      for (const e of F.events) {
        const d = typeof e.defaultPoints === "object" ? e.defaultPoints[s.settings.ownershipMode === "shared" ? "shared" : "exclusive"] : e.defaultPoints;
        if ((at[e.id] ?? d) < 0) at[e.id] = 0;
      }
      if (s.settings.game?.score) s.settings.game.score.points = { ...(s.settings.game.score.points || {}), ...at };
    });

    // ---------- the read, each person at their own mark ----------
    const as = async (who, width = 390) => {
      const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width, height: 844 });
      closers.push(b.close);
      b.page.setDefaultNavigationTimeout(180000);
      return b;
    };
    const read = async (b, league) => {
      const r = await b.page.request.get(`${b.BASE}/api/leagues/${league}/points`, { timeout: 120000 });
      return { status: r.status(), body: r.ok() ? await r.json() : null };
    };
    let mostAt = {};
    for (const who of ["alex", "riley", "jordan", "sam"]) {
      const b = await as(who);
      const mark = who === "sam" ? 3 : 5;
      const { status, body } = await read(b, id);
      const d = body?.scoring;
      check(status === 200 && !!d, `${who}: the page's read answers`, `${status}`);
      if (!d) continue;
      check(d.through === mark, `${who} is on Episode ${mark}, and so is the page`, `${d.through}`);
      const eps = d.moments.flatMap((m) => m.did.map(([n]) => n));
      check(eps.length > 0 && Math.max(...eps) <= mark, `${who}: nobody's done anything past Episode ${mark}`, `${Math.max(...eps)}`);
      mostAt[who] = eps.length;
      check(d.receipts.length === mark && d.receipts.every((r) => r.ep <= mark), `${who}: ${mark} episodes of theirs`, d.receipts.map((r) => r.ep).join(","));
      const off = d.receipts.flatMap((r) => r.people.filter((p) => p.lines.length && sum(p.lines.map((l) => l.points)) !== p.total).map((p) => `${r.ep}:${p.id}`));
      check(!off.length, `${who}: every person's lines come to their number`, off.join(", "));
      const apart = d.receipts.filter((r) => sum([...r.people.filter((p) => !p.out).map((p) => p.total), ...r.groups.map((x) => x.total), ...r.extras.map((x) => x.points)]) !== r2(r.total));
      check(!apart.length, `${who}: every episode's people come to its number`, apart.map((r) => r.ep).join(", "));
      const games = await (await b.page.request.get(`${b.BASE}/api/seasons/${sid}/games?couch=${fx.couchId}`, { timeout: 120000 })).json();
      const g = games.games.find((x) => x.leagueId === id);
      const weeks = new Map(g.you.weeks.map((w) => [w.episode, w.total]));
      check(d.receipts.every((r) => r2(weeks.get(r.ep)) === r2(r.total)), `${who}: each episode is the number the game says`, d.receipts.map((r) => `${r.ep}: ${r.total} / ${weeks.get(r.ep)}`).join(", "));
      check(sum(d.receipts.map((r) => r.total)) === r2(g.you.total), `${who}: together they're the standings' ${g.you.total}`, `${sum(d.receipts.map((r) => r.total))}`);
      if (who !== "riley") await b.close();
    }
    check(mostAt.sam < mostAt.alex, "sam sees less than the others: what's happened as far as Episode 3", JSON.stringify(mostAt));
    {
      const b = await as("casey");
      const r = await read(b, id);
      check(r.status === 200 && r.body.scoring.moments.length > 0 && !r.body.scoring.receipts.length && !Object.keys(r.body.scoring.yours).length, "somebody watching: the list, and nobody's episodes", `${r.status}`);
      await pool.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [fx.couchId, fx.users.casey]);
      const no = await read(b, id);
      check(no.status === 404 || no.status === 403, "somebody not on the couch: nothing", `${no.status}`);
      await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [fx.couchId, fx.users.casey]);
      await b.close();
    }
    {
      const b = await as("alex");
      for (const k of ["pool", "outlast"]) check((await read(b, fx.leagues[k])).body?.scoring === null, `the ${k}: not scored by what people do, so no page`);
      await b.close();
    }

    // ---------- the page ----------
    for (const width of widths) {
      const b = await as("alex", width);
      const p = b.page;
      const failed = [];
      const errors = [];
      p.on("response", (r) => r.status() >= 400 && !/favicon|\/mock\//.test(r.url()) && failed.push(`${r.status()} ${r.url().replace(b.BASE, "")}`));
      p.on("pageerror", (e) => errors.push(String(e.message || e)));
      p.on("console", (m) => m.type() === "error" && /hydrat|validateDOMNesting|unique "key"/i.test(m.text()) && errors.push(m.text().slice(0, 200)));
      await p.addInitScript(() => {
        const css = "nextjs-portal{display:none!important}";
        document.addEventListener("DOMContentLoaded", () => document.head.appendChild(Object.assign(document.createElement("style"), { textContent: css })));
      });
      const page = p.locator('[role=dialog][aria-hidden=false]:has([data-scoring])');
      const settle = () => p.waitForTimeout(700);
      const shot = async (name, whole = false) => {
        const wide = await p.evaluate(() => {
          const d = [...document.querySelectorAll("[role=dialog][aria-hidden=false]")].at(-1);
          return Math.max(document.documentElement.scrollWidth - window.innerWidth, d ? d.scrollWidth - d.clientWidth : 0);
        });
        check(wide <= 0, `${width} ${name}: nothing wider than the screen`, `${wide}px`);
        if (!out) return;
        await p.screenshot({ path: path.join(out, `${width}-${name}.png`) });
        if (!whole) return;
        // The whole page: the pushed page scrolls inside itself, so the window's made as tall as it is.
        const tall = await p.evaluate(() => [...document.querySelectorAll("[role=dialog][aria-hidden=false]")].at(-1)?.scrollHeight ?? 0);
        await p.setViewportSize({ width, height: Math.min(9000, Math.max(844, tall)) });
        await p.waitForTimeout(350);
        await p.screenshot({ path: path.join(out, `${width}-${name}-whole.png`) });
        await p.setViewportSize({ width, height: 844 });
        await p.waitForTimeout(250);
      };
      const gameAt = async (league, q = "") => {
        await p.goto(`${b.BASE}/show/${sid}/game/${league}${q}`);
        await p.locator("[data-league-page]").waitFor({ timeout: 90000 });
        await p.waitForTimeout(900);
      };
      const scoringAt = async (league, q = "") => {
        await p.goto(`${b.BASE}/show/${sid}/game/${league}?page=scoring&game=${league}${q}`);
        await page.locator("[data-moment]").first().waitFor({ timeout: 90000 });
        await settle();
      };

      // From the game: How to play, then Scoring.
      await gameAt(id);
      await p.locator("[data-game-rules]").first().click();
      const sheet = p.locator("[role=dialog][data-open]").last();
      await sheet.locator("[data-to-scoring]").waitFor({ timeout: 20000 });
      await settle();
      const said = await sheet.innerText();
      check(/how to play/i.test(said) && !/how it scores/i.test(said) && (await sheet.locator("[data-points-group], [data-moment]").count()) === 0, `${width}: How to play has no list of points`, said.slice(0, 120));
      check((await sheet.locator("[data-to-scoring]").count()) === 1, `${width}: one row to Scoring`);
      await shot("how-to-play");
      await sheet.locator("[data-to-scoring]").click();
      await page.locator("[data-moment]").first().waitFor({ timeout: 60000 });
      await settle();
      check((await p.locator("[role=dialog][data-open]").count()) === 0 && /page=scoring/.test(p.url()), `${width}: the sheet's gone and Scoring's up`, p.url());
      await shot("scoring", true);

      // The bars.
      const bars = await page.locator("[data-scoring-side=pays] [data-moment]").evaluateAll((els) => els.map((e) => ({ id: e.dataset.moment, n: Number(e.dataset.points), y: e.getBoundingClientRect().top, b: e.getBoundingClientRect().bottom })));
      check(bars.length > 0 && bars.every((x, i) => !i || bars[i - 1].n >= x.n), `${width}: best at the top`, bars.map((x) => x.n).join(" "));
      const gaps = bars.slice(1).map((x, i) => ({ same: bars[i].n === x.n, gap: Math.round(x.y - bars[i].b) }));
      check(gaps.every((g) => g.gap === (g.same ? 3 : 10)), `${width}: close within a worth, a step where it changes`, JSON.stringify(gaps));
      const costs = await page.locator("[data-scoring-side=costs] [data-moment]").evaluateAll((els) => els.map((e) => Number(e.dataset.points)));
      check(costs.length > 0 && costs.every((n, i) => n < 0 && (!i || costs[i - 1] <= n)), `${width}: what costs the most first`, costs.join(" "));
      for (const f of await page.locator("[data-scoring-fold]").all()) {
        const t = await f.innerText();
        check(/\d+/.test(t) || /end of the season/i.test(t), `${width}: a fold says what's in it: ${t.replace(/\s+/g, " ").slice(0, 60)}`);
      }
      const more = page.locator("[data-scoring-fold=pays]");
      if (await more.count()) {
        const n = parseInt(await more.innerText(), 10);
        await more.click();
        await settle();
        check((await page.locator("[data-scoring-side=pays] [data-moment]").count()) === bars.length + n, `${width}: and has that many`);
      }
      // Nothing here changes a number, and only whoever runs it has the way to.
      check((await page.locator('button[aria-label^="Worth"], input, [role=switch], [role=radio]').count()) === 0 && !/reset|undo|save|ask alex|add your own|pick another/i.test(await page.innerText()), `${width}: nothing that changes a number`);
      check((await page.locator("[data-change-points]").count()) === 1, `${width}: alex runs it: Change the points`);

      // See why.
      const total = async () => num(await page.locator("[data-scoring-total]").innerText());
      const added = async () => {
        await page.locator("[data-scoring-receipt]").waitFor({ timeout: 10000 });
        const heads = await page.locator("[data-receipt-person]").evaluateAll((els) => els.map((e) => ({ total: e.querySelector(".type-num").textContent, lines: [...e.querySelectorAll("[data-receipt-line] > .type-num")].map((x) => x.textContent) })));
        const odd = heads.filter((h) => h.lines.length && sum(h.lines.map(num)) !== num(h.total));
        const extra = await page.locator("[data-scoring-receipt] > [data-receipt-line] > .type-num").allInnerTexts();
        return { odd, sum: sum([...heads.map((h) => num(h.total)), ...extra.map(num)]), people: heads.length };
      };
      await page.getByRole("button", { name: "See why" }).click();
      await settle();
      let a = await added();
      check(!a.odd.length && a.sum === (await total()), `${width}: See why's lines come to its number, ${await total()}`, JSON.stringify(a));
      await page.evaluate((el) => (el.scrollTop = 0));
      await shot("why", true);
      await page.getByRole("button", { name: "The episode before" }).click();
      await settle();
      a = await added();
      check((await page.locator("[data-scoring-why]").getAttribute("data-scoring-why")) === "4" && !a.odd.length && a.sum === (await total()), `${width}: Episode 4's come to its own, ${await total()}`, JSON.stringify(a));
      // A line opens its bar, which opens on who's done it.
      const line = page.locator("button[data-receipt-line]").first();
      const lineId = await line.getAttribute("data-receipt-line");
      await line.click();
      await page.locator(`[data-moment-open="${lineId}"]`).waitFor({ timeout: 10000 });
      await p.waitForTimeout(900);
      check(await page.locator(`[data-moment="${lineId}"]`).evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 40 && r.bottom < window.innerHeight; }), `${width}: a line opens its moment, in sight`);
      check((await page.locator(`[data-moment-open="${lineId}"] [data-did]`).count()) > 0, `${width}: on who's done it`);
      check(!/^\s*[+−]/.test(await page.locator(`[data-moment-open="${lineId}"]`).innerText()), `${width}: the number isn't said a second time`);
      await shot("open", true);
      const goes = page.locator(`[data-moment-open="${lineId}"] [data-did]`).first();
      const to = await goes.getAttribute("data-did");
      await goes.click();
      await p.waitForURL(new RegExp(`episodes\\?page=ep${to}`), { timeout: 60000 }).catch(() => undefined);
      check(new RegExp(`episodes\\?page=ep${to}`).test(p.url()), `${width}: a row goes to its episode`, p.url());

      // Back, from Scoring to the game; the ⋯'s row; your row in Scores.
      await gameAt(id);
      await p.locator("[data-game-title] [data-game-menu-open]").first().click();
      await p.locator('[data-row="scoring"]').click();
      await page.locator("[data-moment]").first().waitFor({ timeout: 60000 });
      await settle();
      check(/page=scoring/.test(p.url()), `${width}: the ⋯ has Scoring`);
      await p.goBack();
      await settle();
      check(!/page=scoring/.test(p.url()) && (await p.locator("[data-league-page]").isVisible()) && (await page.count()) === 0, `${width}: Back is the game again`, p.url());
      await p.locator('[data-league-tab-button="scores"]').click();
      await settle();
      const yours = p.locator('button[data-box-row="you"]').first();
      check((await yours.count()) === 1, `${width}: your row in Scores is a way in`);
      if (await yours.count()) {
        await yours.click();
        await page.locator("[data-scoring-receipt]").waitFor({ timeout: 60000 });
        check((await page.locator("[data-scoring-receipt]").getAttribute("data-scoring-receipt")) === "5", `${width}: on See why, at that episode`);
        await p.goBack();
      }

      // How to play's other way out: how the show works, on top of what it was opened from.
      await gameAt(id);
      await p.locator("[data-game-rules]").first().click();
      await p.locator("[data-rules-show]").click();
      const how1 = await p.locator("[data-how]").first().waitFor({ timeout: 30000 }).then(() => true, () => false);
      await settle();
      const onTop = how1 && (await p.locator("[data-how]").first().evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, window.innerHeight / 2)); }));
      check(onTop, `${width}: How to play's way to How it works opens it, on top`, how1 ? "it's under the sheet" : "nothing opened");
      await shot("how-from-play");

      // ---------- the states ----------
      await scoringAt(soon);
      check(/Scoring starts \w+day, \w+ \d+/.test(await page.innerText()) && (await page.locator("[data-scoring-why]").count()) === 0, `${width}: a game that hasn't started says when it does`, (await page.innerText()).slice(0, 160));
      await shot("soon", true);
      await scoringAt(ten, "&ep=5");
      const folded = await page.locator("[data-receipt-person] > button[aria-expanded=false]").count();
      check(folded > 0 && (await page.locator("[data-receipt-person] [data-receipt-line]").count()) === 0, `${width}: a team of ten: each one their number, folded`, `${folded}`);
      await shot("ten", true);
      await page.locator("[data-receipt-person] > button[aria-expanded=false]").first().click();
      await settle();
      a = await added();
      check(!a.odd.length && a.sum === (await total()), `${width}: and one opened has their lines`, JSON.stringify(a));
      await scoringAt(kind);
      check((await page.locator("[data-scoring-side=costs]").count()) === 0 && !/costs points/i.test(await page.innerText()), `${width}: nothing costs points: no such heading`);
      check((await page.locator("[data-change-points]").count()) === 0 && /Only jordan can change these/i.test(await page.innerText()), `${width}: jordan runs that one, and it says so`, (await page.innerText()).slice(0, 200));
      check(/own points/.test(await page.locator("[data-scoring-whose]").innerText()) && (await page.locator("[data-scoring-apart]").count()) === 1, `${width}: and that some aren't the show's`);
      await shot("kind", true);

      // A long show name, on the game's page and the page's head.
      const was = (await pool.query("SELECT name FROM shows WHERE slug = 'zt-nd-survivor'")).rows[0].name;
      await pool.query("UPDATE shows SET name = 'The Great International Baking Championship of the World' WHERE slug = 'zt-nd-survivor'");
      await scoringAt(id);
      await shot("long");
      await pool.query("UPDATE shows SET name = $1 WHERE slug = 'zt-nd-survivor'", [was]);

      // How it works: the show's, as the same bars.
      await p.goto(`${b.BASE}/show/${sid}/games?page=how-it-works`);
      await p.locator("[data-how-scoring] [data-moment]").first().waitFor({ timeout: 90000 });
      const how = await p.locator("[data-how]").innerText();
      check(/scoring/i.test(how) && !/what scores/i.test(how), `${width}: How it works calls it Scoring`);
      await p.locator("[data-how-scoring]").evaluate((e) => e.scrollIntoView({ block: "start" }));
      await settle();
      await shot("how-it-works");
      check(!failed.length, `${width}: no request failed`, failed.join(", "));
      check(!errors.length, `${width}: no page error`, errors.join(" | "));
      await b.close();
    }

    // Sam, at 3, on the page itself; and casey, watching.
    {
      const b = await as("sam", widths[0]);
      await b.page.goto(`${b.BASE}/show/${sid}/game/${id}?page=scoring&game=${id}`);
      await b.page.locator("[data-scoring] [data-moment]").first().waitFor({ timeout: 90000 });
      const t = await b.page.locator("[data-scoring]").innerText();
      check(/Episode 3\s*gave you/.test(t) && !/Episode [45]/.test(t), "sam's page is Episode 3's", t.slice(0, 200));
      check((await b.page.locator("[data-change-points]").count()) === 0, "sam can't change the points, and isn't offered to");
      if (out) await b.page.screenshot({ path: path.join(out, `${widths[0]}-sam.png`) });
      await b.close();
      const c = await as("casey", widths[0]);
      await c.page.goto(`${c.BASE}/show/${sid}/game/${id}?page=scoring&game=${id}`);
      await c.page.locator("[data-scoring] [data-moment]").first().waitFor({ timeout: 90000 });
      check((await c.page.locator("[data-scoring-why]").count()) === 0, "casey, watching: no See why");
      if (out) await c.page.screenshot({ path: path.join(out, `${widths[0]}-watching.png`) });
      await c.close();
    }
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
  } finally {
    for (const c of closers) await Promise.resolve(c()).catch(() => undefined);
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nAll passed");
  process.exit(failures ? 1 : 0);
})();
