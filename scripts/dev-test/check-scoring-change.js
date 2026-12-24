// Dev-only check of changing a game's points on its Scoring page (docs/design-round/scoring-spec.md, "Release 2"; src/new/show/
// scoring-change.tsx, src/lib/server/game-points.ts), on new-fixture.js's couch: alex runs the Weekly Lineup, riley helps, jordan plays,
// sam's two episodes behind. All of it on the real routes and the real page:
//   who        only whoever runs it may preview, save, see the sets or undo (403 for everybody else)
//   preview    writes nothing, and what it said is what the game's own table says once it's saved, for each person's places and points
//   saving     the game holds only the numbers that differ from the show's; every other game on the couch is byte for byte what it was
//   told       nobody, when it's undone while the toast's Undo is up; else everybody but whoever did it, once, in their own numbers as far
//              as they've watched; and once more, in the same row, when it's undone after that
//   refused    nothing scoring, a number past 50, something the game doesn't score, a frozen game, a finished one
//   names      saved, used by a friend in their own game, changed, renamed and deleted by their maker alone; no game moves for any of it
//   the page   at each --widths: change one with + and see what it does, Undo, Back and return with it still there, Save, the toast's Undo;
//              No negative points; Clear all, nothing to save till one's counted; Reset; a name; what others see
// and at every width: nothing wider than the screen, controls a thumb can hit, no failed request, no page error.
//
//   (a built package: scripts/server/try-release.sh up <tgz> 3135, BASE=http://127.0.0.1:3135, SIGN_IN_RETRY=1 for its sign-in limit)
//   BASE=http://localhost:3135 node scripts/dev-test/check-scoring-change.js [outDir] [--widths=390,320] [--art] [--keep]
//
// Brings new-fixture.js up and takes it down. zt rows only; refuses a non-local database. Never beside another check on that couch.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other dev checks */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open } = require("./browser");
const fixture = require("./new-fixture");
const S = require("../../src/lib/game/state-logic.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-scoring-change runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--")) || null;
const widths = (args.find((a) => a.startsWith("--widths=")) || "--widths=390,320").slice(9).split(",").map(Number);
let failures = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
    const [jordans] = await fixture.moreGames(pool, [{ slug: "zt-nd-jordans", name: "Jordan's Game", type: "active-roster", players: ["jordan", "sam"], commissioner: "jordan" }]);
    const state = async (league) => (await pool.query("SELECT state FROM leagues WHERE id = $1", [league])).rows[0].state;
    const others = async () => JSON.stringify((await pool.query("SELECT id, state FROM leagues WHERE id = ANY($1::uuid[]) ORDER BY id", [[...Object.values(fx.leagues), jordans].filter((x) => x !== id)])).rows);
    const bell = async (who) => (await pool.query("SELECT title, body, key FROM notifications WHERE user_id = $1 AND key LIKE 'points:%' ORDER BY created_at", [fx.users[who]])).rows;

    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam"]) {
      as[who] = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: 390, height: 844 });
      closers.push(as[who].close);
    }
    const call = async (who, method, rest = "", data = undefined, league = id) => {
      const b = as[who];
      const r = await b.page.request.fetch(`${b.BASE}/api/leagues/${league}/points${rest}`, { method, timeout: 120000, ...(data === undefined ? {} : { data }) });
      return { status: r.status(), body: await r.json().catch(() => null) };
    };
    const table = async (who, league = id) => {
      const b = as[who];
      const { games } = await (await b.page.request.get(`${b.BASE}/api/seasons/${sid}/games?couch=${fx.couchId}`, { timeout: 120000 })).json();
      return games.find((g) => g.leagueId === league).table.map((r) => [r.playerId, r.place, r.total]);
    };

    // ---------- who may ----------
    const read0 = (await call("alex", "GET")).body.scoring;
    const yours = read0.moments.filter((m) => m.points > 0 && m.did.some(([ep, ids]) => ids.some((x) => read0.yours[ep]?.includes(x))));
    const one = yours[0];
    check(!!one, "something one of alex's has done, to change");
    for (const who of ["riley", "jordan"]) {
      const st = [await call(who, "POST", "", { points: { [one.id]: 9 } }), await call(who, "POST", "", { points: { [one.id]: 9 }, preview: true }), await call(who, "GET", "?sets=1"), await call(who, "DELETE", "?batch=00000000-0000-4000-8000-000000000000")].map((r) => r.status);
      check(st.every((x) => x === 403), `${who} doesn't run it: 403 to all of it`, st.join(" "));
    }

    // ---------- the preview, then the same thing saved ----------
    // Each game's first look settles what's due in it (a write of its own), so everybody looks before anything's compared.
    for (const who of ["alex", "riley", "jordan", "sam"]) await table(who);
    const tables0 = { alex: await table("alex"), riley: await table("riley"), sam: await table("sam") };
    const [raw0, others0] = [JSON.stringify(await state(id)), await others()];
    const draft = { set: null, points: { [one.id]: one.points + 2 } };
    const { effect } = (await call("alex", "POST", "", { ...draft, preview: true })).body;
    check(JSON.stringify(await state(id)) === raw0, "a preview writes nothing");
    check(effect.ep && effect.ep.now !== effect.ep.was, "it says an episode of alex's, before and after", JSON.stringify(effect.ep));
    check(JSON.stringify(effect.rows.map((r) => [r.playerId, r.from, r.was]).sort()) === JSON.stringify(tables0.alex.map((r) => [...r]).sort()), "what everybody has now is the game's own table", JSON.stringify(effect.rows));
    const saved = (await call("alex", "POST", "", draft)).body;
    check(!!saved.batch, "saved, as one change");
    const t1 = await table("alex");
    check(JSON.stringify(effect.rows.map((r) => [r.playerId, r.place, r.total]).sort()) === JSON.stringify([...t1].sort()), "and what it said is what the game says now", `${JSON.stringify(effect.rows)} / ${JSON.stringify(t1)}`);
    const s1 = await state(id);
    const show = S.defaultEventPoints(s1);
    check(Object.entries(s1.settings.eventPoints).every(([k, v]) => v !== show[k]) && s1.settings.eventPoints[one.id] === one.points + 2, "the game holds only what differs from the show's", JSON.stringify(s1.settings.eventPoints));
    const others1 = await others();
    const where = (a, b, at = "") => (JSON.stringify(a) === JSON.stringify(b) ? [] : a && b && typeof a === "object" && typeof b === "object" ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => where(a[k], b[k], `${at}.${k}`)) : [at]);
    check(others1 === others0, "every other game on the couch is byte for byte what it was", where(JSON.parse(others0), JSON.parse(others1)).slice(0, 6).join(" "));
    const line = (await pool.query("SELECT text, tier, undo_until FROM league_changes WHERE batch = $1", [saved.batch])).rows[0];
    check(/^Changed what 1 thing is worth\. Every episode was counted again$/.test(line.text) && line.tier === 2 && !!line.undo_until, "a line in Recent changes, with its Undo", line.text);
    for (const who of ["riley", "sam"]) {
      const c = (await call(who, "GET")).body.scoring.changed;
      const seat = fx.users[who];
      check(/alex/i.test(c?.who ?? "") && c.things.length === 1 && c.things[0].from === one.points && c.things[0].to === one.points + 2 && !c.undo, `${who}'s page says alex changed it, and from what`, JSON.stringify(c ?? null));
      const was = (await call(who, "GET")).body.scoring.receipts.reduce((t, r) => t + r.total, 0);
      check(c && Math.abs(c.total.now - was) < 0.01, `${who}: "now" is their own season as far as they've watched`, `${c?.total.now} / ${was} ${seat ? "" : "no seat"}`);
    }

    // ---------- undone while the toast is up: nobody hears ----------
    check((await call("alex", "DELETE", `?batch=${saved.batch}`)).status === 200, "undone");
    check(JSON.stringify((await state(id)).settings.eventPoints) === JSON.stringify(JSON.parse(raw0).settings.eventPoints), "the numbers are exactly what they were");
    check(JSON.stringify(await table("alex")) === JSON.stringify(tables0.alex) && JSON.stringify(await table("sam")) === JSON.stringify(tables0.sam), "and so is everybody's table");
    check((await call("alex", "DELETE", `?batch=${saved.batch}`)).status === 409, "once");
    await wait(13000);
    check(!(await bell("riley")).length && !(await bell("sam")).length, "and nobody was told", JSON.stringify(await bell("riley")));

    // ---------- left to stand: everybody else is told, once ----------
    const again = (await call("alex", "POST", "", draft)).body;
    await wait(14000);
    const [r, j, m, a] = [await bell("riley"), await bell("jordan"), await bell("sam"), await bell("alex")];
    check(r.length === 1 && j.length === 1 && m.length === 1 && !a.length, "riley, jordan and sam are each told once, and alex isn't", [r, j, m, a].map((x) => x.length).join(" "));
    check(/^\S*alex changed the points in /i.test(r[0]?.title) && r[0].body.includes(`${one.label}: `) && /Every episode was counted again/.test(r[0].body), "in plain words: who, what, and that it's counted again", JSON.stringify(r[0]));
    const row = (await (await as.riley.page.request.get(`${as.riley.BASE}/api/me/notifications`)).json()).notes.find((n) => / changed the points in /.test(n.title));
    check(row?.who?.userId === fx.users.alex && /page=scoring/.test(row.link), "in riley's bell it's alex's face, and it opens the game's Scoring", JSON.stringify(row));
    const samNow = (await call("sam", "GET")).body.scoring.changed.total;
    check(samNow.was === samNow.now ? /your points are the same/.test(m[0].body) : m[0].body.includes(`not ${String(Math.floor(Math.abs(samNow.was)))}`), "sam's own numbers, at Episode 3", JSON.stringify([m[0], samNow]));
    check(![r, j, m].flat().some((x) => /[–—-] |ladder|rulebook|moment/i.test(`${x.title} ${x.body}`)), "no words of ours, no dashes");
    check((await call("alex", "DELETE", `?batch=${again.batch}`)).status === 200, "undone after that");
    await wait(2500);
    const back = await bell("riley");
    check(back.length === 1 && /back as they were/.test(back[0].title), "and they hear that too, in the same row", JSON.stringify(back));

    // ---------- refused ----------
    const refused = async (what, body, status) => {
      const x = await call("alex", "POST", "", body);
      check(x.status === status, `${what}: ${status}`, `${x.status} ${JSON.stringify(x.body)}`);
      return x.body?.error ?? "";
    };
    check(/Count at least one thing/.test(await refused("nothing scoring", { set: "clear", points: {} }, 400)), "and says what to do");
    await refused("a number past 50", { points: { [one.id]: 51 } }, 400);
    await refused("something it doesn't score", { points: { ztNothing: 1 } }, 400);
    await refused("saved points that aren't there", { set: "saved:00000000-0000-4000-8000-000000000000", points: {} }, 404);
    await pool.query("UPDATE leagues SET state = jsonb_set(state, '{settings,lockedDown}', 'true') WHERE id = $1", [id]);
    await refused("a frozen game", draft, 409);
    check((await call("riley", "GET")).body.scoring.frozen === true, "and the page knows");
    await pool.query("UPDATE leagues SET state = state #- '{settings,lockedDown}' WHERE id = $1", [id]);
    check(JSON.stringify((await state(id)).settings.eventPoints) === JSON.stringify(JSON.parse(raw0).settings.eventPoints), "none of it wrote anything");

    // ---------- names ----------
    const named = (await call("alex", "POST", "", { set: "nominus", points: { [one.id]: 5 }, name: "Mom rules" })).body;
    check(named.named === "Mom rules" && !!named.batch, "saved with a name, and for this game");
    check((await call("riley", "GET")).body.scoring.set?.name === "Mom rules", "the page says the game's on them");
    await refused("the same name twice", { set: null, points: { [one.id]: 6 }, name: "mom RULES" }, 409);
    const theirs = (await call("jordan", "GET", "?sets=1", undefined, jordans)).body;
    const mom = theirs.saved.find((x) => x.name === "Mom rules");
    check(!!mom && !mom.mine && /alex/i.test(mom.by) && theirs.sets.find((x) => x.key === `saved:${mom.id}`)?.place > 0, "jordan can use them in their own game, and sees where they'd put jordan", JSON.stringify(theirs.sets));
    const [w0] = [JSON.stringify(await state(id))];
    check(!!(await call("jordan", "POST", "", { set: `saved:${mom.id}`, points: {} }, jordans)).body.batch && JSON.stringify(await state(id)) === w0, "used there, and alex's game doesn't move");
    const setAt = async (who, method, data) => (await as[who].page.request.fetch(`${as[who].BASE}/api/point-sets/${mom.id}`, { method, ...(data ? { data } : {}) })).status();
    check((await setAt("jordan", "PATCH", { name: "Jordan's" })) === 404 && (await setAt("jordan", "DELETE")) === 404, "jordan can't rename or delete alex's");
    const jt = JSON.stringify((await state(jordans)).settings.eventPoints);
    const into = (await call("alex", "POST", "", { set: `saved:${mom.id}`, points: { [one.id]: 7 }, into: mom.id })).body;
    check(into.named === "Mom rules" && (await pool.query("SELECT points FROM point_sets WHERE id = $1", [mom.id])).rows[0].points[one.id] === 7, "alex changes them");
    check(JSON.stringify((await state(jordans)).settings.eventPoints) === jt, "and jordan's game keeps the points it had");
    check((await setAt("alex", "PATCH", { name: "House rules" })) === 200 && (await setAt("alex", "DELETE")) === 200, "alex renames and deletes them");
    check(JSON.stringify((await state(jordans)).settings.eventPoints) === jt, "jordan's still keeps them");
    check(!!(await call("alex", "POST", "", { set: "show", points: {} })).body.batch && JSON.stringify((await state(id)).settings.eventPoints) === "{}", "reset: the game holds nothing of its own");

    // ---------- the page ----------
    for (const width of widths) {
      const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844 });
      closers.push(b.close);
      const p = b.page;
      p.setDefaultNavigationTimeout(180000);
      const failed = [];
      const errors = [];
      p.on("response", (x) => x.status() >= 400 && !/favicon|\/mock\//.test(x.url()) && failed.push(`${x.status()} ${x.url().replace(b.BASE, "")}`));
      p.on("pageerror", (e) => errors.push(String(e.message || e)));
      p.on("console", (x) => x.type() === "error" && /hydrat|validateDOMNesting|unique "key"/i.test(x.text()) && errors.push(x.text().slice(0, 200)));
      const page = p.locator("[role=dialog][aria-hidden=false]:has([data-scoring])");
      const bar = page.locator("[data-points-save]");
      const said = page.locator("[data-points-effect] p, [data-points-line]").first();
      const settle = (ms = 700) => p.waitForTimeout(ms);
      const worked = async () => { await page.locator("[data-points-effect][aria-busy=false] li, [data-points-line]").first().waitFor({ timeout: 30000 }); await settle(900); };
      const shot = async (name) => {
        const x = await p.evaluate(() => {
          const d = [...document.querySelectorAll("[role=dialog]")].filter((e) => e.getAttribute("aria-hidden") !== "true").at(-1);
          const small = [...d.querySelectorAll("[data-points-step], [data-points-commit], [data-points-drop], [data-set], [data-count], [data-points-reset], [data-points-clear]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).length;
          return { wide: Math.max(document.documentElement.scrollWidth - window.innerWidth, d.scrollWidth - d.clientWidth), small };
        });
        check(x.wide <= 0 && !x.small, `${width} ${name}: nothing wider than the screen, and nothing too small to tap`, JSON.stringify(x));
        if (out) await p.screenshot({ path: path.join(out, `${width}-${name}.png`) });
      };
      const at = async (league = id) => {
        await p.goto(`${b.BASE}/show/${sid}/game/${league}?page=scoring&game=${league}`);
        await page.locator("[data-moment]").first().waitFor({ timeout: 90000 });
        await settle();
      };
      const toast = async (re) => { const x = p.locator("[role=status]", { hasText: re }).first(); await x.waitFor({ timeout: 30000 }); const said = await x.innerText(); await settle(650); return said; };
      const points = async () => JSON.stringify((await state(id)).settings.eventPoints);

      await at();
      check((await bar.count()) === 0, `${width}: nothing's changed, so there's nothing to save`);
      await page.locator(`[data-moment="${one.id}"]`).click();
      await settle();
      await page.locator('[data-points-step="0.5"]').click();
      await page.locator('[data-points-step="0.5"]').click();
      await worked();
      check((await page.locator(`[data-moment="${one.id}"]`).getAttribute("data-points")) === String(one.points + 1), `${width}: two taps on +, and the bar says so`);
      check(/In Episode \d+ you’d have had/.test(await said.innerText()), `${width}: and what it'd have done to an episode of alex's`, await said.innerText());
      check((await page.locator("[data-points-effect] [data-points-seat]").count()) >= 2, `${width}: and to everybody's season`);
      const box = await bar.boundingBox();
      const plus = await page.locator('[data-points-step="0.5"]').boundingBox();
      check(box && plus.y + plus.height <= box.y, `${width}: and it isn't over the + that's being tapped`, JSON.stringify([plus, box]));
      check(box && box.y + box.height <= 845 && box.y > 400, `${width}: Save is along the bottom, in sight`, JSON.stringify(box));
      await shot("change");
      check((await points()) === "{}", `${width}: and nothing's written`);
      await page.getByRole("button", { name: "Back", exact: true }).click();
      check(/Not saved yet/.test(await toast(/Not saved/)), `${width}: leaving it says it isn't saved`);
      const again = p.locator("[data-game-rules]").first();
      await again.click();
      await p.locator("[data-to-scoring]").click();
      await bar.waitFor({ timeout: 30000 });
      check(true, `${width}: left and come back to, it's still there to save`);
      await bar.locator("[data-points-drop]").click();
      await settle(300);
      check((await bar.count()) === 0 && (await page.locator(`[data-moment="${one.id}"]`).getAttribute("data-points")) === String(one.points), `${width}: Cancel puts the number back`);
      await p.locator("[role=status] button", { hasText: "Bring them back" }).first().waitFor({ timeout: 10000 });
      await settle(650);
      await p.locator("[role=status] button", { hasText: "Bring them back" }).first().click();
      await settle(300);
      check((await bar.count()) === 1 && (await page.locator(`[data-moment="${one.id}"]`).getAttribute("data-points")) === String(one.points + 1), `${width}: and one tap brings it back`);
      await bar.locator("[data-points-drop]").click();
      await settle(300);

      // Save, and the toast's Undo.
      await page.locator(`[data-moment="${one.id}"]`).click();
      await page.locator('[data-points-step="0.5"]').click();
      await worked();
      await bar.locator("[data-points-commit]").click();
      const t = await toast(/Saved/);
      check(/Everybody’s told in a moment/.test(t) && /Undo/.test(t), `${width}: Saved, with Undo`, t);
      check((await points()) === JSON.stringify({ [one.id]: one.points + 0.5 }) && (await bar.count()) === 0, `${width}: it's written, and there's nothing left to save`);
      check(/You changed 1 thing today/.test(await page.locator("[data-points-changed]").innerText()), `${width}: the page says what was changed`);
      await shot("saved");
      await p.locator("[role=status] button", { hasText: "Undo" }).first().click();
      await toast(/Undone/);
      check((await points()) === "{}", `${width}: and Undo takes it back`);

      // Another set.
      await page.locator("[data-pick-set]").click();
      await p.locator('[data-set="nominus"]').waitFor({ timeout: 20000 });
      await p.locator('[data-set="nominus"] small', { hasText: /You’(d be|re) \d/ }).waitFor({ timeout: 30000 });
      await settle();
      await shot("sets");
      await p.locator('[data-set="nominus"]').click();
      await worked();
      check((await page.locator("[data-scoring-side=costs]").count()) === 0 && /Trying: No negative points[\s\S]*Not saved yet/.test(await page.locator("[data-scoring-whose]").innerText()) && (await page.locator("[data-scoring-why]").count()) === 0, `${width}: No negative points: nothing costs, it's only being tried, and what an episode gave isn't said beside it`);
      await shot("nominus");
      await page.locator("[data-pick-set]").click();
      await p.locator("[data-points-clear]").click();
      await settle();
      check(/Nothing scores yet/i.test(await page.innerText()) && (await bar.locator("[data-points-commit]").isDisabled()) && /Count at least one thing/.test(await bar.innerText()), `${width}: Clear all: nothing scores, and it can't be saved like that`);
      await shot("clear");
      const first = page.locator("[data-count]").first();
      const y0 = (await page.locator("[data-count]").nth(1).boundingBox()).y;
      await first.click();
      await worked();
      check(Math.abs((await page.locator("[data-count]").first().boundingBox()).y - y0) < 2, `${width}: what's counted stays where it was, and so does the next one`);
      check(/Only 1 thing scores\./.test(await bar.innerText()), `${width}: and it says that's all that scores`, await bar.innerText());
      check((await page.locator("[data-points-count] [data-moment]").count()) === 1 && !(await bar.locator("[data-points-commit]").isDisabled()), `${width}: one counted, and it can`);
      await shot("clear-one");
      await bar.locator("[data-points-name]").click();
      await p.locator("[data-name-field]").fill(`Just one ${width}`);
      await settle();
      await shot("name");
      await p.locator("[data-name-save]").click();
      await toast(/Saved as Just one/);
      check(new RegExp(`Just one ${width}`).test(await page.locator("[data-scoring-whose]").innerText()), `${width}: saved with a name, and the page says it`);
      await page.locator("[data-points-reset]").click();
      await worked();
      await shot("reset");
      await bar.locator("[data-points-commit]").click();
      await toast(/Saved/);
      check((await points()) === "{}" && (await page.locator("[data-points-reset]").count()) === 0, `${width}: Reset, saved: the show's points again`);
      check(!failed.length, `${width}: no request failed`, failed.join(", "));
      check(!errors.length, `${width}: no page error`, errors.join(" | "));

      // Jordan, who only plays.
      const j = await open({ user: fixture.username("jordan"), pass: fixture.PASSWORD, width, height: 844 });
      closers.push(j.close);
      await j.page.goto(`${j.BASE}/show/${sid}/game/${id}?page=scoring&game=${id}`);
      const theirs = j.page.locator("[data-scoring]");
      await theirs.locator("[data-moment]").first().waitFor({ timeout: 90000 });
      await theirs.locator("[data-moment]").first().click();
      await j.page.waitForTimeout(700);
      check((await theirs.locator("[data-points-step], [data-pick-set], [data-points-save], [data-points-reset], [data-points-undo]").count()) === 0 && /Only alex can change these/i.test(await theirs.innerText()), `${width}: jordan can't change them, and it says who can`);
      check((await theirs.locator("[data-points-changed]").count()) === 1, `${width}: and what alex changed`);
      if (out) await j.page.screenshot({ path: path.join(out, `${width}-jordan.png`) });
      await j.close();
      await b.close();
    }
    check((await others()).length > 0, "done");
  } catch (e) {
    failures++;
    console.log(`FAIL  ${e.stack || e}`);
  } finally {
    for (const c of closers) await Promise.resolve(c()).catch(() => undefined);
    await pool.query("DELETE FROM point_sets WHERE user_id IN (SELECT id FROM \"user\" WHERE username LIKE 'zt_nd_%')").catch(() => undefined);
    if (!args.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `\n${failures} failed` : "\nAll passed");
  process.exit(failures ? 1 : 0);
})();
