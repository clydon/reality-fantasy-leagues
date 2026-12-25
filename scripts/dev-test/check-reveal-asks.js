// Dev-only check: every Reveal asks first, and one tap writes once (the code review of 2026-12-18, findings 3 and 7). On
// pace-night-fixture.js's world (casey, --games Survival Pools at their own pace, every pick in for the next episode), at --width:
//   - a game's page: its "I've seen it" (beside Watch Episode 4) opens the ask ([data-reveal-ask]) and writes nothing; Not yet closes it, still
//     nothing written (before the fix it revealed on the tap). Its line counts the games its reveal carries: "your 2 games" with
//     both linked, the game's name once the first is unlinked (the second review, 2026-12-18: it counted both either way).
//   - Tonight: the control's I've seen it opens the ask; Yes tapped twice in one frame writes once (one POST /catchup, before the fix two),
//     and every game ends on the episode.
// Then on night-fixture.js's world (jordan behind, Ep 6's results in, Couch Cup's waivers waiting on it): a game page's waivers moment
// "Seen Ep 6" ([data-waiver-reveal], BACKLOG 524) opens the airing reveal's ask, writing and opening nothing; so does Your moves' "Have
// you started watching Episode 6? · Yes, see the results" (the started gate: having started isn't having watched all of it). That
// ask's Not yet ("Not yet, lock in my moves", BACKLOG 537, the user's option a) locks the moves in and reveals nothing: one POST
// /lock-in, no /reveal or /catchup, no reveal opened, the viewer's mark where it was, and Your moves says "Locked in for Episode 6".
// Then the waivers moment's Yes, on the game's own page, plays Ep 6's reveal on Tonight and writes it (the final review, finding 2: it
// only put ?page=reveal on the game page's address, where no reveal is mounted).
// Then on new-fixture.js's world (sam behind: seen 3, results through 5), every other way to the reveal asks first and writes nothing
// before Yes (the third review, 2026-12-18): a link straight to the reveal (?page=reveal&ep=4: a push, anything that didn't ask); Home's
// bar (Watch Episode N, to its watch along, never the reveal) and I've seen it beside it; the bar's Seen it; a game page's airing I've seen it (it opened
// the reveal at once); Your moves' "Episode 4 comes first" on a game's page, whose Yes
// then plays the reveal on Tonight; the reveal's own end, "Watch Episode 5" (the watch along, no reveal); the watch along's "Reveal Episode 5" at its end; and
// the catch-up sheet's "I've watched it · Reveal Episode 2" (kat, new on the couch, catching up in the pool at live pace); and the Chat
// tab's fold, "I've seen Ep 4" (the review of the three asks, 2026-12-19, finding 4: it played and wrote on the tap).
// The review of the three asks, in the pace world: Tonight's own-pace ask counts the games its write carries beyond its own-pace ones
// (catchUp.along, served with a linked game at live pace), and hedges where a read can't say (finding 1); a refused write says why at
// once, the reads after it slow (finding 3: it waited on them).
// The branch review (2026-12-18): a link's Yes answers that link, on that show, until its reveal closes (finding 1): with Ep 5's
// reveal up on Survivor from its link's Yes, a link to the Traitors' Ep 5 (a show sam only watches, up to 4) asks; and after a
// watcher's Yes and Undo there, a link to it asks again (both played unasked: the Yes was remembered by episode alone). A catch-up
// write the server made but answered with an error (a refusal after its write; an answer lost on the way) has the page read again
// (finding 3): the game page's Reveal and the catch-up sheet's, each answer swapped for a 409 after the server's write, move on from the
// episode written (they kept offering it, Tonight and the Games tab an episode back).
// The review of the final fixes (2026-12-19): a read that can't say what a reveal carries (catchUp.along left out) never has the
// game page's ask name its game alone ("…and maybe in your other games on Episode 4"; it said the game's name, as for none); and the
// catch-up sheet's line counts the games kat's catch-up carries from the same field (its line named the game alone whatever it carried).
// Then (--only=watcher, or with the rest) someone who only watches, on the couch, behind its games' results: the Episodes tab never has a
// hidden episode to Reveal (the final review, finding 3: a watcher would get the players' ask).
// Brings each world up and takes it down. It IS new-fixture's zt_nd_ couch: never run it beside another check on it. Local database only.
//
//   npx next dev -p 3026   (BASE from .env.local; or a build, which has the app's own worker: it's kept out, or it asks in the page's place and the answers
//                          held back or refused here are never seen)
//   node scripts/dev-test/check-reveal-asks.js [--games=2] [--width=390] [--only=pace|night|others|watcher]
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./new-fixture");
const paceNight = require("./pace-night-fixture");
const night = require("./night-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reveal-asks runs against a local database only");
const flag = (name) => (process.argv.find((a) => a.startsWith(`--${name}=`)) || "").split("=")[1];
const GAMES = Number(flag("games") || 2);
const WIDTH = Number(flag("width") || 390);
// One part alone (pace, night or others), to look at a fix without the rest.
const ONLY = flag("only") || null;
const part = (name) => !ONLY || ONLY === name;

// Someone new, on no couch (as check-new-couches.js's): a zt_nd_ account, so new-fixture's down removes it.
async function newcomer(pool, who) {
  const { hashPassword } = await import("better-auth/crypto");
  const rid = () => crypto.randomUUID().replace(/-/g, "").slice(0, 24);
  const id = rid();
  const name = fixture.username(who);
  await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, now(), now())`, [id, name, `${name}@example.invalid`]);
  await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [rid(), id, await hashPassword(fixture.PASSWORD)]);
  return id;
}

// The games read with each catch-up's along changed (`along(game)`: the list to serve, or undefined to leave it out), as a server might
// answer it: a read that can't say, or one game's catch-up carrying another.
// A screen's reads go to the server as one call (/api/screen, data.ts get): answered 404 there, as by a server without screen calls,
// the page sends each read on its own, so alongServed's route sees the games read.
const readsAlone = (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
function alongServed(along) {
  return async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const res = await route.fetch();
    const body = await res.json().catch(() => null);
    for (const g of body?.games ?? []) {
      if (!g.catchUp) continue;
      const a = along(g);
      if (a === undefined) delete g.catchUp.along;
      else g.catchUp.along = a;
      if (g.pace) delete g.pace.along;
    }
    await route.fulfill({ response: res, body: JSON.stringify(body) });
  };
}

// A write the server makes, its answer swapped for a refusal (finding 3): as the server's 409 after its write, or an answer lost.
async function answeredRefused(route) {
  await route.fetch();
  await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "Waiting for the other person on your team" }) });
}

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${!ok && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`);
}

async function main() {
  const pool = new Pool({ connectionString: DB });
  let b = null;
  if (part("pace")) try {
    const w = await paceNight.up(pool, { games: GAMES });
    const marks = async () => (await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [w.ids, w.users.casey])).rows.map((x) => x.n);
    const start = await marks();
    b = await open({ user: fixture.username("casey"), pass: fixture.PASSWORD, width: WIDTH, motion: "off", worker: false });
    const writes = [];
    b.page.on("request", (r) => {
      if (r.method() === "POST" && /\/catchup$/.test(new URL(r.url()).pathname)) writes.push(r.postData());
    });

    // A game's page: the reveal asks, and Not yet writes nothing.
    await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${w.ids[0]}`, { waitUntil: "load" });
    const reveal = b.page.locator("[data-week-reveal]").first();
    await reveal.waitFor({ timeout: 60000 });
    await reveal.click();
    const ask = b.page.locator("[data-reveal-ask]");
    const asked = await ask.waitFor({ timeout: 5000 }).then(() => true, () => false);
    await b.page.waitForTimeout(1500);
    check(asked && !writes.length, "a game's page: I've seen it asks first, nothing written", { asked, writes: writes.length, marks: await marks() });
    if (asked) {
      await b.page.locator("[data-reveal-no]").first().click();
      await b.page.waitForTimeout(1000);
      check(!(await ask.isVisible()) && !writes.length && JSON.stringify(await marks()) === JSON.stringify(start), "a game's page: Not yet closes it, nothing written", { writes: writes.length, marks: await marks() });
    }

    // What the ask says moves is what its reveal carries (the second review, finding 2): every pool is linked to it and in step, so
    // "your N games"; the first one unlinked (two own-pace games on one episode, not linked: a solo pool beside a couch game), its
    // name alone, never a count of every game catching up on the episode.
    const lineOf = async () => {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${w.ids[0]}`, { waitUntil: "load" });
      // (By the server's answer, not by the copy this phone kept of the page, which is up first.)
      await b.page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
      await reveal.waitFor({ timeout: 60000 });
      await reveal.click();
      const t = (await ask.waitFor({ timeout: 5000 }).then(() => ask.innerText(), () => null))?.trim() ?? null;
      if (t !== null) await b.page.locator("[data-reveal-no]").first().click();
      return t;
    };
    const { rows: named } = await pool.query("SELECT group_id FROM leagues WHERE id = $1", [w.ids[0]]);
    let line = await lineOf();
    check(line === `Its results play next in your ${GAMES} games.`, `a game's page: the ask counts the ${GAMES} linked games in step`, line);
    await pool.query("UPDATE leagues SET group_id = NULL WHERE id = $1", [w.ids[0]]);
    try {
      line = await lineOf();
      check(/^Its results play next in (?!your )[^,]+\.$/.test(line ?? ""), "a game's page, not linked to the other: the ask names this game alone", line);
    } finally {
      await pool.query("UPDATE leagues SET group_id = $2 WHERE id = $1", [w.ids[0], named[0].group_id]);
    }
    // The review of the final fixes, finding 1: a read that can't say what the reveal carries never has the ask name this game alone.
    const unknown = alongServed(() => undefined);
    await b.page.route("**/api/screen**", readsAlone);
    await b.page.route("**/api/seasons/*/games**", unknown);
    try {
      line = await lineOf();
      check(!!line && /^Its results play next in .+, and maybe in your other games on Episode \d+\.$/.test(line), "a game's page, its read unable to say what the reveal carries: never this game alone", line);
    } finally {
      await b.page.unroute("**/api/seasons/*/games**", unknown);
      await b.page.unroute("**/api/screen**", readsAlone);
    }
    check(!writes.length && JSON.stringify(await marks()) === JSON.stringify(start), "a game's page: asking twice wrote nothing", { writes: writes.length, marks: await marks() });

    // Finding 3: the game page's Reveal, written, its answer a 409: the page reads again and moves on from it (it kept offering the
    // episode written). The games, casey's marks and follow are put back after, for Tonight's own reveal below.
    const keptStates = (await pool.query("SELECT id, state FROM leagues WHERE id = ANY($1::uuid[])", [w.ids])).rows;
    const keptMarks = (await pool.query("SELECT league_id, results_seen_through FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [w.ids, w.users.casey])).rows;
    const keptFollow = (await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [w.users.casey, w.seasonId])).rows[0]?.seen_through;
    await b.page.route("**/catchup", answeredRefused);
    try {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${w.ids[0]}`, { waitUntil: "load" });
      await reveal.waitFor({ timeout: 60000 });
      await reveal.click();
      const answered = b.page.waitForResponse((r) => r.request().method() === "POST" && /\/catchup$/.test(new URL(r.url()).pathname), { timeout: 30000 });
      await b.page.locator("[data-reveal-yes]").first().click();
      const status = await answered.then((r) => r.status(), () => null);
      // Neither Watch that episode nor its "Revealing…": the read since the 409 has the page past the episode.
      const movedOn = await b.page.waitForFunction((n) => !document.querySelector(`[data-watch-next="${n}"]`) && ![...document.querySelectorAll("button")].some((x) => /^Revealing/.test((x.textContent || "").trim())), w.episode, { timeout: 10000 }).then(() => true, () => false);
      const at = await marks();
      check(status === 409 && movedOn && at.every((n) => n === w.episode), `a game's page: Ep ${w.episode} written, its answer a 409: it reads again and moves on from it`, { status, movedOn, marks: at });
    } finally {
      await b.page.unroute("**/catchup", answeredRefused);
      for (const r of keptStates) await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [r.id, r.state]);
      for (const r of keptMarks) await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE league_id = $1 AND user_id = $2", [r.league_id, w.users.casey, r.results_seen_through]);
      await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [w.users.casey, w.seasonId, keptFollow]);
    }
    check(JSON.stringify(await marks()) === JSON.stringify(start), "put back: casey's marks where they started", await marks());

    // The review of the three asks, finding 1: Tonight's own-pace ask counts what its write carries beyond its own-pace games (a linked
    // game at live pace, catchUp.along: here one more, served), and hedges where a read can't say. It counted its own-pace games alone.
    const tonightLine = async () => {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
      const go = b.page.locator("[data-progress-pace]").first();
      await go.waitFor({ timeout: 60000 });
      await go.click();
      const t = (await ask.waitFor({ timeout: 5000 }).then(() => ask.innerText(), () => null))?.trim() ?? null;
      if (t !== null) await b.page.locator("[data-reveal-no]").first().click();
      return t;
    };
    writes.length = 0;
    const LIVE = "00000000-0000-4000-8000-00000000c0c0";
    for (const [label, along, want] of [
      ["a linked game at live pace its write carries", (g) => [...w.ids.filter((id) => id !== g.leagueId), LIVE], (n) => `Its results play next in your ${GAMES + 1} games.`],
      ["its read unable to say what the write carries", () => undefined, (n) => `Its results play next in your ${GAMES} games, and maybe in your other games on Episode ${n}.`],
    ]) {
      const served = alongServed(along);
      await b.page.route("**/api/screen**", readsAlone);
      await b.page.route("**/api/seasons/*/games**", served);
      try {
        line = await tonightLine();
        check(line === want(w.episode), `Tonight's ask, ${label}: "${want(w.episode)}"`, line);
      } finally {
        await b.page.unroute("**/api/seasons/*/games**", served);
        await b.page.unroute("**/api/screen**", readsAlone);
      }
    }
    // And the ask with a move not made (the picks served as open: "Your pick for it isn't in"), whose Yes is the same write: it names the same games
    // (it named none).
    {
      const open = alongServed((g) => {
        if (g.pick) g.pick.pick = null;
        return [...w.ids.filter((id) => id !== g.leagueId), LIVE];
      });
      await b.page.route("**/api/screen**", readsAlone);
      await b.page.route("**/api/seasons/*/games**", open);
      try {
        await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
        const go = b.page.locator("[data-progress-pace]").first();
        await go.waitFor({ timeout: 60000 });
        await go.click();
        const reach = b.page.locator("[data-pace-ask] [data-pace-reach]").first();
        const said = (await reach.waitFor({ timeout: 5000 }).then(() => reach.innerText(), () => null))?.trim() ?? null;
        check(said === `Its results play next in your ${GAMES + 1} games.`, `Tonight's ask with a move not made: "Its results play next in your ${GAMES + 1} games."`, said);
        await b.page.keyboard.press("Escape");
      } finally {
        await b.page.unroute("**/api/seasons/*/games**", open);
        await b.page.unroute("**/api/screen**", readsAlone);
      }
    }
    check(!writes.length && JSON.stringify(await marks()) === JSON.stringify(start), "Tonight: asking twice wrote nothing", { writes: writes.length, marks: await marks() });

    // Finding 3: the write refused (a 400, "Pick your team in … first"), the reads after it slow (6 s each): the reason shows at once,
    // never after the read (it waited on it, "Revealing…" held with no reason shown).
    {
      let slow = false;
      const refused = (route) => (route.request().method() === "POST" ? route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "Pick your team in zt pool first" }) }) : route.fallback());
      const slowReads = async (route) => {
        if (slow && route.request().method() === "GET") await new Promise((res) => setTimeout(res, 6000));
        await route.fallback().catch(() => {});
      };
      await b.page.route("**/api/**", slowReads);
      await b.page.route("**/catchup", refused);
      try {
        await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
        await b.page.locator("[data-progress-pace]").first().waitFor({ timeout: 60000 });
        await b.page.locator("[data-progress-pace]").first().click();
        await ask.waitFor({ timeout: 5000 });
        // (A second tap within half a second, where the first one was, isn't an answer: ui/busy.tsx secondTap.)
        await b.page.waitForTimeout(700);
        slow = true;
        const t0 = Date.now();
        await b.page.locator("[data-reveal-yes]").first().click();
        const shown = await b.page.locator("[data-toast]", { hasText: "Pick your team" }).waitFor({ timeout: 10000 }).then(() => Date.now() - t0, () => null);
        check(shown !== null && shown < 2000, "Tonight: a refused Reveal says why at once, the reads after it slow", { ms: shown });
      } finally {
        slow = false;
        await b.page.unroute("**/catchup", refused);
        await b.page.unroute("**/api/**", slowReads);
      }
    }

    // Tonight: the control's I've seen it asks; Yes twice in one frame is one write.
    writes.length = 0;
    await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight`, { waitUntil: "load" });
    await b.page.locator("[data-progress-pace]").first().waitFor({ timeout: 60000 });
    await b.page.locator("[data-progress-pace]").first().click();
    const askedHere = await ask.waitFor({ timeout: 5000 }).then(() => true, () => false);
    check(askedHere && !writes.length, "Tonight: I've seen it asks first, nothing written", { asked: askedHere, writes: writes.length });
    await b.page.evaluate(() => {
      const yes = document.querySelector("[data-reveal-yes]");
      yes?.click();
      yes?.click();
    });
    await b.page.waitForTimeout(8000);
    const after = await marks();
    check(writes.length === 1, "Tonight: Yes tapped twice in one frame writes once", { writes: writes.length });
    check(after.length === GAMES && after.every((n) => n === w.episode), `every game ends on Ep ${w.episode}`, after);
  } finally {
    if (b) await b.close();
    await paceNight.down(pool);
  }
  b = null;
  if (part("night")) try {
    const w = await night.up(pool, { phase: "results" });
    b = await open({ user: fixture.username(w.viewer), pass: fixture.PASSWORD, width: WIDTH, motion: "off", worker: false });
    const writes = [];
    b.page.on("request", (r) => {
      if (r.method() === "POST" && /\/(reveal|catchup)$/.test(new URL(r.url()).pathname)) writes.push(r.url());
    });
    let found = null;
    for (const id of Object.values(w.leagues ?? {})) {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${id}`, { waitUntil: "load" });
      const btn = b.page.locator("[data-waiver-reveal]").first();
      if (await btn.waitFor({ timeout: 20000 }).then(() => true, () => false)) {
        found = id;
        await btn.click();
        break;
      }
    }
    check(!!found, "a game page shows the waivers moment's Seen Ep 6", Object.keys(w.leagues ?? {}));
    if (found) {
      const asked = await b.page.locator("[data-watched-no]").first().waitFor({ timeout: 5000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1000);
      check(asked && !writes.length && !/[?&]page=reveal/.test(b.page.url()), "the waivers moment's Seen Ep 6 asks first, nothing written or opened", { asked, writes, url: b.page.url() });
    }
    // Your moves in the window, Ep 6's results in: the started gate's "Yes, see the results" asks the reveal's question (it was a link
    // straight to the reveal).
    let gate = null;
    for (const id of Object.values(w.leagues ?? {})) {
      await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight?moves=lineup&game=${id}`, { waitUntil: "load" });
      if (await b.page.locator("[data-gate-watched]").first().waitFor({ timeout: 20000 }).then(() => true, () => false)) {
        gate = id;
        break;
      }
    }
    check(!!gate, "Your moves in the window: the started gate, with results in");
    if (gate) {
      writes.length = 0;
      await b.page.locator("[data-gate-watched]").first().click();
      const asked = await b.page.locator(`[data-watched-sheet="${w.episode}"]`).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1000);
      check(asked && !writes.length && !/[?&]page=reveal/.test(b.page.url()), "the started gate's Yes, see the results asks first, nothing written or opened", { asked, writes, url: b.page.url() });
      // BACKLOG 537: Not yet there locks them in (they said they've started), never reveals.
      const mark = async () => (await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 ORDER BY league_id", [Object.values(w.leagues ?? {}), w.users[w.viewer]])).rows.map((x) => x.n);
      const before = await mark();
      const locks = [];
      b.page.on("response", (r) => {
        if (r.request().method() === "POST" && /\/lock-in$/.test(new URL(r.url()).pathname)) locks.push(r.status());
      });
      const no = b.page.locator("[data-watched-no]").first();
      const words = ((await no.textContent().catch(() => "")) || "").trim();
      check(words === "Not yet, lock in my moves", "the ask's Not yet says it locks your moves", words);
      await no.click();
      await b.page.waitForTimeout(2500);
      const after = await mark();
      check(locks.length === 1 && locks[0] === 200, "its Not yet locks in once", locks);
      check(!writes.length && !/[?&]page=reveal/.test(b.page.url()) && JSON.stringify(after) === JSON.stringify(before), "its Not yet reveals nothing: no reveal written or opened, the mark where it was", { writes, url: b.page.url(), before, after });
      await b.page.goto(b.BASE + `/show/${w.seasonId}/tonight?moves=lineup&game=${gate}`, { waitUntil: "load" });
      const said = await b.page.getByText(`Locked in for Episode ${w.episode}.`).first().waitFor({ timeout: 20000 }).then(() => true, () => false);
      const gateGone = !(await b.page.locator("[data-started-gate]").count());
      check(said && gateGone, "Your moves then says Locked in for Episode 6, no gate", { said, gateGone });
    }
    // The final review (finding 2): the waivers moment's Yes, on the game's own page (no reveal mounted there), plays Ep 6's reveal and
    // writes it: before, it only put ?page=reveal on the game page's address, and nothing played or was written.
    if (found) {
      writes.length = 0;
      await b.page.goto(b.BASE + `/show/${w.seasonId}/game/${found}`, { waitUntil: "load" });
      await b.page.locator("[data-waiver-reveal]").first().click();
      const yes = b.page.locator("[data-reveal-yes]").first();
      if (await yes.waitFor({ timeout: 10000 }).then(() => true, () => false)) {
        await b.page.waitForTimeout(600);
        await yes.click();
        const plays = await b.page.locator('[aria-label="The reveal"] [data-beat]').first().waitFor({ timeout: 45000 }).then(() => true, () => false);
        await b.page.waitForTimeout(2500);
        const url = new URL(b.page.url());
        check(plays && writes.length >= 1 && url.pathname === `/show/${w.seasonId}/tonight` && url.searchParams.get("ep") === String(w.episode), `the waivers moment's Yes, from the game's page, plays Ep ${w.episode}'s reveal and writes it`, { plays, writes, url: b.page.url() });
      } else check(false, "the waivers moment's Seen Ep 6 asks, again");
    }
  } finally {
    if (b) await b.close();
    await night.down(pool);
  }
  b = null;
  try {
    if (part("others")) await everyOtherWay(pool);
    if (part("watcher")) await watcherRows(pool);
  } finally {
    await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `FAIL (${failures})` : "PASS");
  process.exit(failures ? 1 : 0);
}

/** On new-fixture.js's world: every other way to the reveal asks first, writing nothing before Yes. */
async function everyOtherWay(pool) {
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const L = fx.leagues;
  const ids = [L.outlast, L.lineup, L.pool];
  const sam = fx.users.sam;
  const where = async (user) => {
    const { rows } = await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id = $2 ORDER BY league_id", [ids, user]);
    const f = (await pool.query("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [user, sid])).rows[0]?.n ?? null;
    return `${rows.map((x) => x.n).join(",")}|${f}`;
  };
  let b = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width: WIDTH, motion: "off", worker: false });
  try {
    const writes = [];
    b.page.on("request", (r) => {
      if (r.method() === "POST" && /\/(reveal|catchup|results-seen)$/.test(new URL(r.url()).pathname)) writes.push(new URL(r.url()).pathname);
    });
    // Whether a reveal is up, by its visibility (a sheet open over it marks it aria-hidden; the own-pace reveal has the same label).
    const overlayUp = async () => b.page.evaluate(() => [...document.querySelectorAll('[aria-label="The reveal"]')].some((el) => getComputedStyle(el).visibility === "visible"));
    const sheetOf = (n) => b.page.locator(`[data-watched-sheet="${n}"]`).first();
    // Asks, nothing written or played; Not yet closes it, still nothing.
    const asksFirst = async (label, n) => {
      const was = await where(sam);
      const asked = await sheetOf(n).waitFor({ timeout: 30000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1200);
      check(asked && !writes.length && (await where(sam)) === was && !(await overlayUp()), `${label}: asks first, nothing written or played`, { asked, writes, was, now: await where(sam) });
      if (!asked) return;
      await b.page.locator("[data-watched-no]").first().click();
      await b.page.waitForTimeout(1200);
      check(!(await sheetOf(n).isVisible().catch(() => false)) && !writes.length && (await where(sam)) === was && !(await overlayUp()), `${label}: Not yet closes it, nothing written`, { writes });
    };

    // A link straight to the reveal (a push, anything that didn't ask): the ask over Tonight, never the reveal.
    await b.page.goto(b.BASE + `/show/${sid}/tonight?page=reveal&ep=4`, { waitUntil: "load" });
    await asksFirst("a link to Ep 4's reveal", 4);
    check(!/[?&]page=reveal/.test(b.page.url()), "a link's Not yet: the reveal's gone from the address", b.page.url());

    // Home's bar, two behind: Watch Episode 4, to its watch along, nothing asked, played or written; I've seen it beside it asks (below).
    await b.page.goto(b.BASE + "/", { waitUntil: "load" });
    const bar = b.page.locator('[data-act="watch"]:visible').first();
    if (await bar.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      const said = ((await bar.textContent()) || "").replace(/\s+/g, " ");
      await bar.click();
      const there = await b.page.waitForURL((u) => u.searchParams.get("page") === "watch" && u.searchParams.get("ep") === "4", { timeout: 30000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1200);
      check(/Watch Ep(isode)? 4/.test(said) && there && !(await sheetOf(4).isVisible().catch(() => false)) && !writes.length && !(await overlayUp()), "Home's bar, two behind: Watch Episode 4, to its watch along, nothing played or written", { said, url: b.page.url(), writes });
    } else check(false, "Home has sam's bar");

    // The review of the three asks, finding 4: the Chat tab's fold (riley and jordan talking since Ep 4 aired) and its "I've seen Ep 4":
    // asks first (it played and wrote on the tap).
    await b.page.goto(b.BASE + `/show/${sid}/chat`, { waitUntil: "load" });
    const foldReveal = b.page.locator("[data-fold-reveal]").first();
    if (await foldReveal.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      const n = Number(((await foldReveal.textContent()) || "").match(/(\d+)\s*$/)?.[1]);
      // (A tap within a third of a second of its moving in under the thumb isn't its own, on purpose: kept-reads.tsx, docs/PLAN-speed.md.)
      await b.page.waitForTimeout(800);
      await foldReveal.click();
      await asksFirst("the chat fold's I've seen it", n);
    } else check(false, "the Chat tab's fold offers I've seen it");

    // The bar on the show's other tabs: Seen it, beside Watch Ep 4 (two behind: the one-at-a-time guard).
    await b.page.goto(b.BASE + `/show/${sid}/games`, { waitUntil: "load" });
    const barSeen = b.page.locator('[data-progress-compact] [data-progress-seen="4"]').first();
    if (await barSeen.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      const was = await where(sam);
      await barSeen.click();
      const asked = await b.page.locator('[data-step-guard="4"]').waitFor({ timeout: 10000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1200);
      check(asked && !writes.length && (await where(sam)) === was && !(await overlayUp()), "the bar's Seen it: asks first, nothing written or played", { asked, writes });
      if (asked) await b.page.locator("[data-step-guard-no]").first().click();
    } else check(false, "the bar on Games offers Seen it, Episode 4");

    // A game page's airing I've seen it (the lineup's: its Episode 4 lineup locked, so the page's own, beside Watch Episode 4).
    await b.page.goto(b.BASE + `/show/${sid}/game/${L.lineup}`, { waitUntil: "load" });
    const pageReveal = b.page.locator("[data-week-reveal] button, [data-behind-alert] [data-week-reveal]").first();
    if (await pageReveal.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      await pageReveal.click();
      await asksFirst("a game page's airing I've seen it", 4);
      check(new URL(b.page.url()).pathname.endsWith(`/game/${L.lineup}`), "a game page's Not yet: still on the game's page", b.page.url());
    } else check(false, "the lineup's page offers I've seen it");

    // Your moves' "Episode 4 comes first" on the pool's page: its I've seen it asks; Yes plays the reveal on Tonight, unasked again. It shows only while
    // the pick for an episode you haven't revealed is still open (since the pick ahead, BACKLOG 448, sam's Ep 4 pick reads Locked), so
    // the pool's Ep 4 is held open past its airing here, as an episode on now is (openPastAir).
    const { rows: ps } = await pool.query("SELECT state FROM leagues WHERE id = $1", [L.pool]);
    const ep4 = ps[0].state.episodes.find((e) => e.number === 4);
    Object.assign(ep4, { openPastAir: true, lineupsLocked: false });
    await pool.query("UPDATE leagues SET state = $1, updated_at = now() WHERE id = $2", [JSON.stringify(ps[0].state), L.pool]);
    await b.page.goto(b.BASE + `/show/${sid}/game/${L.pool}`, { waitUntil: "load" });
    const first = b.page.locator('[data-reveal-first="4"]').first();
    if (await first.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      await first.click();
      await asksFirst("Episode 4 comes first", 4);
      await first.click();
      await sheetOf(4).waitFor({ timeout: 10000 });
      await b.page.locator("[data-watched-yes]").first().click();
      const landed = await b.page.waitForURL((u) => u.pathname.endsWith("/tonight") && u.searchParams.get("page") === "reveal" && u.searchParams.get("ep") === "4", { timeout: 20000 }).then(() => true, () => false);
      const plays = await b.page.locator('[aria-label="The reveal"] [data-beat]').first().waitFor({ timeout: 30000 }).then(() => true, () => false);
      await b.page.waitForTimeout(2000);
      check(landed && plays && !(await sheetOf(4).isVisible().catch(() => false)) && (await where(sam)) === "4,4,4|4", "its Yes plays Ep 4's reveal on Tonight, unasked again, and writes it", { url: b.page.url(), plays, now: await where(sam) });
      // The reveal's own next one, at its end: Ep 5 to watch, never its results (docs/design-round/partway-spec.md).
      const next = b.page.locator('[aria-label="The reveal"] [data-watch-next="5"]').first();
      for (let i = 0; i < 24 && !(await next.isVisible().catch(() => false)); i++) {
        const skip = b.page.locator('[aria-label="The reveal"] button', { hasText: /^\s*Skip\s*$/ }).first();
        if (await skip.isVisible().catch(() => false)) await skip.click();
        await b.page.waitForTimeout(700);
      }
      if (await next.isVisible().catch(() => false)) {
        writes.length = 0;
        await next.click();
        const on5 = await b.page.waitForURL((u) => u.searchParams.get("page") === "watch" && u.searchParams.get("ep") === "5", { timeout: 20000 }).then(() => true, () => false);
        await b.page.waitForTimeout(2000);
        check(on5 && !writes.length && !(await overlayUp()) && (await where(sam)) === "4,4,4|4", "the reveal's end: Watch Episode 5 opens the watch along, nothing revealed", { url: b.page.url(), writes, now: await where(sam) });
      } else check(false, "the reveal of Ep 4 ends on Watch Episode 5");
    } else check(false, "the pool's page says Episode 4 comes first");

    // At Ep 4 for what's left, no Not yet kept (leaving the reveal's end says one).
    await b.page.goto(b.BASE + `/show/${sid}/games`, { waitUntil: "load" });
    await pool.query("UPDATE league_memberships SET results_seen_through = 4 WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [ids, sam]);
    await pool.query("UPDATE show_follows SET seen_through = 4, early_seen = NULL, not_yet = NULL WHERE user_id = $1 AND season_id = $2", [sam, sid]);

    // Home, one behind: Watch Episode 5, and I've seen it beside it, which asks first. (Home keeps its last answer for a minute: opened again until
    // it has the new mark.)
    writes.length = 0;
    let has5 = false;
    for (let i = 0; i < 9 && !has5; i++) {
      await b.page.goto(b.BASE + "/", { waitUntil: "load" });
      has5 = await b.page.waitForFunction(() => /Watch Ep(isode)? 5/i.test([...document.querySelectorAll('[data-act="watch"]')].map((e) => e.textContent).join(" ")), null, { timeout: 10000 }).then(() => true, () => false);
    }
    if (has5) {
      await b.page.locator('[data-seen="reveal"]:visible').first().click();
      await asksFirst("Home's I've seen it", 5);
    } else check(false, "Home, one behind: Watch Episode 5");

    // The watch along's end: its "Reveal Episode 5" asks (sam has seen 4; 5's results are in).
    writes.length = 0;
    await b.page.goto(b.BASE + `/show/${sid}/tonight?page=watch&ep=5`, { waitUntil: "load" });
    const begin = b.page.locator('[data-watch-along] [data-start="stream"]').first();
    if (await begin.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      await begin.click();
      await b.page.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
      // (At a person's pace: a tap on what has only just moved in under it isn't its own.)
      await b.page.waitForTimeout(1500);
      await b.page.locator('[data-watch-nudge="time"]').first().click();
      await b.page.waitForTimeout(800);
      await b.page.locator('[data-watch-nudge="end"]').first().click();
      await b.page.locator("[data-watch-end]").waitFor({ timeout: 10000 });
      await b.page.locator("[data-watch-reveal]").click();
      await asksFirst("the watch along's Reveal Episode 5", 5);
    } else check(false, "the watch along opens on Episode 5");

    // A link's ask answered Yes: the reveal plays there, once.
    writes.length = 0;
    await b.page.goto(b.BASE + `/show/${sid}/tonight?page=reveal&ep=5`, { waitUntil: "load" });
    if (await sheetOf(5).waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      await b.page.waitForTimeout(600);
      await b.page.locator("[data-watched-yes]").first().click();
      const plays = await b.page.locator('[aria-label="The reveal"] [data-beat]').first().waitFor({ timeout: 30000 }).then(() => true, () => false);
      await b.page.waitForTimeout(2500);
      check(plays && (await overlayUp()) && !(await sheetOf(5).isVisible().catch(() => false)) && writes.length === 1 && (await where(sam)) === "5,5,5|5", "a link's Yes plays Ep 5's reveal, one write", { plays, writes, now: await where(sam) });
    } else check(false, "a link to Ep 5's reveal asks");

    // Finding 1: that Yes answers that link, on that show. The Traitors (sam only watches it, up to 4; aired well past 5): a link to its
    // Ep 5 followed in the app, as a plate or a push's link is (the page's memory kept: a full load would forget the Yes anyway), asks.
    const tid = fx.traitorsSeasonId;
    await pool.query("UPDATE show_seasons SET premiere_date = current_date - 56 WHERE id = $1", [tid]);
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 4) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 4", [sam, tid]);
    const follow = async () => (await pool.query("SELECT seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = $2", [sam, tid])).rows[0]?.n ?? null;
    const inApp = (url) => b.page.evaluate((u) => window.next.router.push(u), url);
    writes.length = 0;
    await inApp(`/show/${tid}/tonight?page=reveal&ep=5`);
    await asksFirst("a link to another show's Ep 5, with Survivor's Ep 5 just answered Yes", 5);
    check((await follow()) === 4, "the other show's Ep 5: sam still up to 4 there", await follow());
    // A watcher's Yes there (where sam is moves to 5), then Undo (back to 4): a link to it after asks again. The link followed in the
    // app too (one opened by a full load is closed by going back past it, to another page load, which forgets the Yes anyway).
    await b.page.goto(b.BASE + `/show/${tid}/tonight`, { waitUntil: "load" });
    await b.page.locator("[data-progress]").first().waitFor({ timeout: 60000 }).catch(() => {});
    await inApp(`/show/${tid}/tonight?page=reveal&ep=5`);
    if (await sheetOf(5).waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      await b.page.waitForTimeout(600);
      await b.page.locator("[data-watched-yes]").first().click();
      const undo = b.page.locator("[data-toast] button", { hasText: "Undo" }).first();
      const offered = await undo.waitFor({ timeout: 15000 }).then(() => true, () => false);
      const moved = await follow();
      await b.page.waitForTimeout(1200);
      if (offered) await undo.click();
      await b.page.waitForFunction(() => new URLSearchParams(location.search).get("page") !== "reveal", null, { timeout: 15000 }).catch(() => {});
      await b.page.waitForTimeout(1500);
      const back = await follow();
      check(offered && moved === 5 && back === 4, "the Traitors' Ep 5: a watcher's Yes moves sam to 5, its Undo back to 4", { offered, moved, back });
      writes.length = 0;
      await inApp(`/show/${tid}/tonight?page=reveal&ep=5`);
      await asksFirst("a link to that Ep 5 after the Undo", 5);
      check((await follow()) === 4, "after the Undo, the link: sam still up to 4 there", await follow());
    } else check(false, "a link to the Traitors' Ep 5 asks");
  } finally {
    await b.close();
  }

  // kat, new on the couch, catching up in the pool at live pace: the catch-up sheet's Reveal asks before it writes.
  const katId = await newcomer(pool, "kat");
  const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
  const code = (await alex.call("GET", `/api/couches/${fx.couchId}/invite`)).body?.code;
  const kat = await api({ user: fixture.username("kat"), pass: fixture.PASSWORD });
  await kat.call("POST", "/api/couches/join", { code });
  await kat.call("POST", `/api/couches/${fx.couchId}/games/${L.pool}`, { action: "join", start: 1 });
  await kat.call("POST", `/api/seasons/${sid}/catchup`, { leagueId: L.pool, couch: fx.couchId });
  const katMark = async () => (await pool.query("SELECT results_seen_through AS n FROM league_memberships WHERE league_id = $1 AND user_id = $2", [L.pool, katId])).rows[0]?.n ?? null;
  const was = await katMark();
  b = await open({ user: fixture.username("kat"), pass: fixture.PASSWORD, width: WIDTH, motion: "off", worker: false });
  try {
    const writes = [];
    b.page.on("request", (r) => {
      if (r.method() === "POST" && /\/(reveal|catchup)$/.test(new URL(r.url()).pathname)) writes.push(r.url());
    });
    await b.page.goto(b.BASE + `/show/${sid}/tonight`, { waitUntil: "load" });
    const strip = b.page.locator(`[data-catchup="${L.pool}"]`).first();
    if (await strip.waitFor({ timeout: 30000 }).then(() => true, () => false)) {
      // The review of the final fixes, finding 2: the line counts what kat's catch-up carries (the games read's catchUp.along). Served
      // as carrying the lineup game, "your 2 games"; as the server reads it (kat plays the pool alone), the game's name.
      const carried = alongServed((g) => (g.leagueId === L.pool ? [L.lineup] : g.catchUp.along));
      await b.page.route("**/api/screen**", readsAlone);
      await b.page.route("**/api/seasons/*/games**", carried);
      const served = b.page.waitForResponse((r) => r.request().method() === "GET" && /\/api\/seasons\/[^/]+\/games\?running=1/.test(r.url()), { timeout: 30000 }).catch(() => null);
      await b.page.reload({ waitUntil: "load" });
      try {
        await served;
        await b.page.waitForTimeout(500);
        await strip.click();
        await b.page.locator("[data-catchup-reveal]").click();
        const said = (await b.page.locator("[data-reveal-ask]").first().waitFor({ timeout: 10000 }).then(() => b.page.locator("[data-reveal-ask]").first().innerText(), () => null))?.trim();
        check(said === "Its results play next in your 2 games." && !writes.length, "the catch-up sheet: its line counts the games kat's catch-up carries", said);
        await b.page.locator("[data-reveal-no]").first().click();
      } finally {
        await b.page.unroute("**/api/seasons/*/games**", carried);
        await b.page.unroute("**/api/screen**", readsAlone);
      }
      // The review of the three asks, finding 5: on a sport (its space served as one), the sheet's ask speaks of results shown, never
      // "Watched all of …? Its results play next".
      const asSport = async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const res = await route.fetch();
        const body = await res.json().catch(() => null);
        if (body?.show) body.show.kind = "sport";
        await route.fulfill({ response: res, body: JSON.stringify(body) });
      };
      await b.page.route("**/api/screen**", readsAlone);
      await b.page.route("**/api/seasons/*/space**", asSport);
      try {
        await b.page.reload({ waitUntil: "load" });
        await strip.click();
        await b.page.locator("[data-catchup-reveal]").click();
        const sportAsk = b.page.locator("[role=dialog]", { has: b.page.locator("[data-reveal-ask]") }).first();
        const text = (await sportAsk.waitFor({ timeout: 10000 }).then(() => sportAsk.innerText(), () => "")) || "";
        check(/Ready for .+'s results\?/i.test(text) && /They show next in /.test(text) && !/Watched all of|Its results play/i.test(text) && !writes.length, "the catch-up sheet on a sport: \"Ready for …'s results? They show next…\"", text.slice(0, 200));
        await b.page.locator("[data-reveal-no]").first().click().catch(() => {});
      } finally {
        await b.page.unroute("**/api/seasons/*/space**", asSport);
        await b.page.unroute("**/api/screen**", readsAlone);
      }
      await b.page.reload({ waitUntil: "load" });
      await strip.click();
      const n = Number(await b.page.locator("[data-catchup-step]").first().getAttribute("data-catchup-step"));
      await b.page.locator("[data-catchup-reveal]").click();
      const asked = await b.page.locator(`[data-reveal-ask="${n}"]`).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
      await b.page.waitForTimeout(1200);
      check(asked && !writes.length && (await katMark()) === was, `the catch-up sheet's Reveal Episode ${n} asks first, nothing written`, { asked, writes, was, now: await katMark() });
      const alone = (await b.page.locator(`[data-reveal-ask="${n}"]`).first().innerText().catch(() => ""))?.trim();
      check(/^Its results play next in [^,]+\.$/.test(alone), "and as the server reads it, kat in the pool alone: the game's name", alone);
      if (asked) {
        await b.page.locator("[data-reveal-no]").first().click();
        await b.page.waitForTimeout(800);
        check(!writes.length && (await b.page.locator(`[data-catchup-step="${n}"]`).isVisible()), "its Not yet: back on the catch-up step, nothing written", { writes });
        // Finding 3: its Yes, written, its answer a 409: the sheet reads again and offers the next episode.
        await b.page.route("**/catchup", answeredRefused);
        try {
          await b.page.locator("[data-catchup-reveal]").click();
          const yes = b.page.locator("[data-reveal-yes]").first();
          await yes.waitFor({ timeout: 10000 });
          const answered = b.page.waitForResponse((r) => r.request().method() === "POST" && /\/catchup$/.test(new URL(r.url()).pathname), { timeout: 30000 });
          await yes.click();
          const status = await answered.then((r) => r.status(), () => null);
          const movedOn = await b.page.locator(`[data-catchup-step="${n + 1}"]`).first().waitFor({ timeout: 10000 }).then(() => true, () => false);
          check(status === 409 && movedOn && (await katMark()) === n, `the catch-up sheet: Episode ${n} written, its answer a 409: it reads again and offers Episode ${n + 1}`, { movedOn, mark: await katMark() });
        } finally {
          await b.page.unroute("**/catchup", answeredRefused);
        }
      }
    } else check(false, "Tonight shows kat's catch-up strip", was);
  } finally {
    await b.close();
  }
}

/**
 * The final review (finding 3): someone who only watches (on the couch, no game of theirs) never has a hidden episode to Reveal on the
 * Episodes tab, so never the players' ask: hidden episodes are built from the games you hold a seat or a role in (season-episodes.ts
 * episodesFrom over season-games.ts gamesHere, which keeps only games with yourRole; the own-pace rows only from a game of yours at your
 * own pace). wes joins the couch and follows the show up to Ep 3, its games' results in through 5: from the tab's first frame to its
 * last, whichever box on its strip is tapped, no page of a hidden one ([data-not-seen="hidden"]) and no box that says its results are in;
 * Ep 4 and 5 are aired and not seen yet.
 */
async function watcherRows(pool) {
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  await newcomer(pool, "wes");
  const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
  const code = (await alex.call("GET", `/api/couches/${fx.couchId}/invite`)).body?.code;
  const wes = await api({ user: fixture.username("wes"), pass: fixture.PASSWORD });
  await wes.call("POST", "/api/couches/join", { code });
  const wesId = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [fixture.username("wes")])).rows[0].id;
  await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 3) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 3", [wesId, sid]);
  const seats = (await pool.query("SELECT count(*)::int AS n FROM league_memberships WHERE user_id = $1", [wesId])).rows[0].n;
  // The Episodes tab as `who`, every hidden episode that ever appears, from the first frame (Home's cached guess included), with Ep 4's
  // box then Ep 5's tapped.
  const tab = async (who) => {
    const b = await open({ user: fixture.username(who), pass: fixture.PASSWORD, width: WIDTH, motion: "off", worker: false });
    try {
      await b.page.context().addInitScript(() => {
        window.__hidden = [];
        new MutationObserver(() => {
          for (const el of document.querySelectorAll("[data-season-strip] [data-strip-ep]")) if (/not revealed/.test(el.getAttribute("aria-label") || "")) window.__hidden.push(el.getAttribute("data-strip-ep"));
          if (document.querySelector('[data-not-seen="hidden"], [data-reveal-plate]')) window.__hidden.push(`page ${document.querySelector("[data-episode-head]")?.getAttribute("data-episode-head")}`);
        }).observe(document, { subtree: true, childList: true });
      });
      await b.page.goto(b.BASE + `/show/${sid}/episodes`, { waitUntil: "load" });
      const listed = await b.page.locator('[data-strip-ep="5"]').waitFor({ timeout: 60000 }).then(() => true, () => false);
      await b.page.waitForTimeout(2500);
      const pages = {};
      for (const n of [4, 5]) {
        await b.page.locator(`[data-strip-ep="${n}"]`).click();
        await b.page.locator(`[data-episode-head="${n}"]`).waitFor({ timeout: 15000 });
        await b.page.locator("[data-not-seen]").waitFor({ timeout: 15000 });
        await b.page.waitForTimeout(400);
        pages[n] = await b.page.locator("[data-not-seen]").getAttribute("data-not-seen");
      }
      return { listed, pages, hidden: await b.page.evaluate(() => [...new Set(window.__hidden)]) };
    } finally {
      await b.close();
    }
  };
  // sam, a player as far behind (Ep 3), for contrast: the same tab has 4 and 5 hidden, so the watch below would see one.
  const player = await tab("sam");
  check(player.listed && ["4", "5", "page 4", "page 5"].every((x) => player.hidden.includes(x)) && player.pages[4] === "hidden", "sam, a player up to Ep 3: 4 and 5 hidden, box and page (the watch sees one)", player);
  const rows = await tab("wes");
  check(seats === 0 && rows.listed && !rows.hidden.length && rows.pages[4] === "aired" && rows.pages[5] === "aired", "a watcher on the couch, behind its games' results: no hidden episode ever, Ep 4 and 5 aired and not seen", { seats, ...rows });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
