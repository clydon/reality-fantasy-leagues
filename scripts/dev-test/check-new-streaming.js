// Dev-only check for streaming shows and the rail (docs/PLAN-new-design.md step 14 parts 1 and 2), against the dev server, on
// new-fixture.js's couch ("ZT Survivor 51": alex, riley, jordan and sam; casey on alex's other couch, "ZT Extra") plus
// streaming-fixture.js (seasons watched at your own pace: ZT Severed alex is on 3 of, ZT Fresh Drop sam's, ZT Old Wire a finished
// weekly season jordan watches with a planned night, ZT Done Binge alex finished and riley streams, ZT Coming Soon dropping in
// three days, ZT Alone Binge alex finished alone, ZT Secret Stream sam's private one) and solo-fixture.js (someone on no couch).
//   API:
//   - every season header carries its drop and its listing's service (home shows and couch shows, the space read);
//   - the release model: a streaming season is never on the air (Up next is its drop until then, nothing after; the watch card
//     says aired, never live, even minutes after the drop); a planned night on it is a shared start (the live airing: 409);
//   - privacy: sam's private Secret Stream in nobody else's home; casey sees only what alex (on her couch) streams; members carry
//     how far they are only in what they watch openly (step 15 part 3's Where I am, on by default);
//     On now names riley on Severed for the couch.
//   - part 2, the fold by progress: a message keeps its author's mark only on a season watched at its own pace (Severed, Old
//     Wire; not Survivor's weekly season, nor classic's route there), a watch along's episode when that's further; others' folded
//     while their author had seen past you (no words, the copy's byMark), the airtime fold for a message without one, Show them,
//     the hub's feed folding the same, and the mark never sent; first to finish: finished_at kept by where you are (set, cleared
//     going back) and by a game's reveal, By the numbers' First to finish only for who has finished, counting open follows only.
//   In a real browser at --width (390 by default), as alex: the rail under the guide in the mock's order (Severed's Continue ·
//   Ep 4 with his progress, Fresh Drop's new drop, Old Wire's planned night, Done Binge's "You finished it", Coming Soon's drop
//   day), See all 5 and its sheet, "1 waiting", riley is on now, a ＋ only on what isn't his, no Preview, a couch show hidden from
//   the guide off the rail too; Up next and The couch is
//   watching leave streaming to the rail, posters say the service or the drop day; each show space (the bar, the Streaming tag,
//   the drop plate and its countdown, Plan a watch along for the premiere with no live airing to pick, the phase head at your own
//   pace, You finished it with nothing to plan, the follow card's words, Episodes' ten boxes from Episode 1 with his three seen and
//   the fourth's page not seen yet, and the drop on its first episode's page); the ＋ on a new drop (where you are, then it's his, staying on the hub); a drop minutes old (no
//   On air anywhere, a new drop on the rail); as sam (his private one on his rail only); as casey; as zt_so_alex on the solo hub
//   ("Streaming", just him); part 2: Severed's Chat tab folded "from further along" and Show them, By the numbers' First to
//   finish. Nothing wider than the screen; no page errors. Screenshots go to <outDir>.
//
//   npm run dev                                                  (in another terminal)
//   node scripts/dev-test/check-new-streaming.js <outDir> [--width=390] [--keep] [--api]
//
// --api: the API half only. Brings new-fixture.js, streaming-fixture.js and solo-fixture.js up and takes them down (--keep
// leaves them); touches zt rows only; refuses a non-local database. Prints PASS/FAIL.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const streamingFixture = require("./streaming-fixture");
const soloFixture = require("./solo-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-new-streaming runs against a local database only");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
if (!out) throw new Error("usage: check-new-streaming.js <outDir> [--width=390] [--keep] [--api]");
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const apiOnly = args.includes("--api");
const PASSWORD = fixture.PASSWORD;
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  try {
    const fx = await fixture.up(pool);
    const st = await streamingFixture.up(pool, fx);
    const so = await soloFixture.up(pool);
    const S = st.seasons;
    for (const u of [...Object.values(fx.users), ...Object.values(so.users)]) {
    }
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/survivor.jpg' WHERE slug = 'zt-nd-survivor'`);
    await pool.query(`UPDATE shows SET art_url = '/mock/showcase/art/traitors.jpg' WHERE slug = 'zt-nd-traitors'`);
    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam", "casey"]) as[who] = await api({ user: fixture.username(who), pass: PASSWORD });
    as.solo = await api({ user: soloFixture.username("alex"), pass: soloFixture.PASSWORD });
    const home = async (who) => (await as[who].call("GET", "/api/me/home")).body;
    const all = (h) => [...h.shows, ...h.couchShows];
    const of = (h, id) => all(h).find((s) => s.seasonId === id);
    const couchOf = (h, id) => h.couches.find((c) => c.id === id);

    // ---------- the season header: its drop and its service ----------
    let h = await home("alex");
    const sev = of(h, S.severed);
    check(sev?.release === "binge" && sev.dropAt && Math.abs(Date.parse(sev.dropAt) - (Date.now() - 20 * DAY)) < HOUR && sev.show.network === "Apple TV+", "Severed: a streaming season, its drop and its service on the home read", JSON.stringify({ r: sev?.release, d: sev?.dropAt, n: sev?.show.network }));
    const wire = of(h, S.wire);
    check(wire?.release === "weekly" && wire.dropAt === null && wire.status === "completed" && wire.show.network === "HBO Max", "Old Wire: a finished weekly season, no drop (a couch show for alex)", JSON.stringify(wire));
    const survivor = of(h, fx.seasonId);
    check(survivor && survivor.dropAt === null && survivor.show.network === null, "Survivor (no listing): no drop, no service");
    let r = await as.alex.call("GET", `/api/seasons/${S.soon}/space?couch=${fx.couchId}`);
    check(r.status === 200 && r.body.dropAt === st.dropAt.toISOString() && r.body.show.network === "HBO Max" && r.body.schedule.release === "binge", "the space read carries them too", JSON.stringify({ d: r.body.dropAt, n: r.body.show?.network }));

    // ---------- the release model: never on the air ----------
    check(sev.upNext === null && sev.latestAired === 10, "after the drop: nothing up next, all 10 out", JSON.stringify({ up: sev.upNext, a: sev.latestAired }));
    const soon = of(h, S.soon);
    check(soon?.upNext?.number === 1 && soon.upNext.live === false && soon.upNext.airAt === st.dropAt.toISOString() && soon.latestAired === 0, "before it: Episode 1 at the drop, not on the air", JSON.stringify(soon?.upNext));
    check(soon.week.length === 8 && soon.week.every((e) => e.airAt === st.dropAt.toISOString()), "the guide's week: all 8 at the drop (one card)", String(soon.week.length));
    r = await as.alex.call("GET", `/api/seasons/${S.severed}/watch?couch=${fx.couchId}`);
    check(r.status === 200 && r.body.episode === 4 && r.body.status === "aired", "Severed's watch along: alex's next (4), aired", JSON.stringify({ e: r.body.episode, s: r.body.status }));
    // A drop minutes old: once the old code put Episode 1 "on the air" for its first hour.
    await pool.query(`UPDATE show_seasons SET drop_at = now() - interval '5 minutes', premiere_date = current_date, status = 'completed' WHERE id = $1`, [S.fresh]);
    r = await as.sam.call("GET", `/api/seasons/${S.fresh}/watch?couch=${fx.couchId}`);
    check(r.status === 200 && r.body.episode === 3 && r.body.status === "aired", "five minutes after a drop: sam's next (3) is aired, never live", JSON.stringify({ e: r.body.episode, s: r.body.status }));
    let hs = await home("sam");
    check(of(hs, S.fresh)?.upNext === null && of(hs, S.fresh)?.latestAired === 6, "and nothing's up next or on now for it", JSON.stringify(of(hs, S.fresh)?.upNext));
    r = await as.sam.call("GET", `/api/seasons/${S.fresh}/plans?couch=${fx.couchId}`);
    check(r.status === 200 && r.body.release === "binge" && r.body.episodes.every((e) => !e.live), "the plan sheet's episodes: no live airing", JSON.stringify(r.body.episodes?.slice(0, 2)));
    r = await as.alex.call("POST", `/api/seasons/${S.soon}/plans?couch=${fx.couchId}`, { episode: 1, how: "live", invite: [fx.users.riley] });
    check(r.status === 409 && /no live airing/.test(r.body.error), "a streaming season's live airing: 409", JSON.stringify(r.body));
    const premiere = new Date(st.dropAt.getTime() + HOUR).toISOString();
    r = await as.alex.call("POST", `/api/seasons/${S.soon}/plans?couch=${fx.couchId}`, { episode: 1, how: "start", startsAt: premiere, invite: [fx.users.riley] });
    check(r.status === 200 && r.body.plans.some((p) => p.seasonId === S.soon && p.how === "start"), "the premiere as a shared start an hour after the drop", JSON.stringify(r.body).slice(0, 200));
    const premierePlan = r.body.plans?.find((p) => p.seasonId === S.soon);
    if (premierePlan) await as.alex.call("POST", `/api/plans/${premierePlan.id}`, { cancel: true });
    await pool.query(`UPDATE show_seasons SET drop_at = now() - interval '2 days', premiere_date = current_date - 2 WHERE id = $1`, [S.fresh]);

    // ---------- who streams what, as the guard lets out ----------
    h = await home("alex");
    const couch = couchOf(h, fx.couchId);
    const watching = (name, id) => couch.members.find((m) => m.name === fixture.username(name)).watching.includes(id);
    check(watching("riley", S.severed) && watching("jordan", S.severed) && watching("sam", S.fresh) && watching("jordan", S.wire) && watching("riley", S.soon), "the couch's open follows: riley and jordan on Severed, sam on Fresh Drop, jordan on Old Wire, riley on Coming Soon");
    check(!all(h).some((s) => s.seasonId === S.secret) && !couch.members.some((m) => m.watching.includes(S.secret)), "sam's private Secret Stream: nowhere in alex's home");
    hs = await home("sam");
    check(hs.shows.some((s) => s.seasonId === S.secret && s.private), "but on sam's own shows (privately)");
    const hc = await home("casey");
    const extra = couchOf(hc, fx.extraCouchId);
    check(of(hc, S.severed) && of(hc, S.soon) && !of(hc, S.fresh) && !of(hc, S.wire) && !extra.members.some((m) => m.watching.includes(S.fresh)), "casey (alex's other couch): what alex streams, not what couch A's others do");
    // Since step 15 part 1 each member's face comes too (their chosen colour and picture version); since part 3, how far each is in
    // what they watch openly (`at`: What your couch sees' Where I am, on by default; check-new-sharing.js turns it off), and only that; and
    // which of those they're behind the latest episode of and haven't been on the app since it aired (`away`).
    check(
      couch.members.every((m) => Object.keys(m).sort().join() === "at,away,colour,face,joinedAt,moved,name,picture,role,userId,watching" && Object.keys(m.at).sort().join() === [...m.watching].sort().join() && m.away.every((id) => m.watching.includes(id))),
      "members carry what they watch openly, how far in each (Where I am), and their face: nothing else",
      JSON.stringify(couch.members[0])
    );
    // On now: riley watching along Severed's Episode 6 right now.
    const ws = (
      await pool.query(
        "INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, 6, $2, $3, 'stream', 60000, now()) RETURNING id",
        [S.severed, fx.couchId, fx.users.riley]
      )
    ).rows[0].id;
    await pool.query("INSERT INTO watch_session_people (session_id, user_id) VALUES ($1, $2)", [ws, fx.users.riley]);
    r = await as.alex.call("GET", `/api/couches/${fx.couchId}/now`);
    const rileyOn = r.body.now?.find((w) => w.seasonId === S.severed);
    check(r.status === 200 && rileyOn?.name === fixture.username("riley") && rileyOn.episode === 6 && rileyOn.live === false, "On now: riley watching along Severed's Episode 6 (streaming: never 'live')", JSON.stringify(r.body.now));

    // ---------- part 2: the fold by progress ----------
    const cols = (
      await pool.query(
        `SELECT table_name, column_name FROM information_schema.columns
          WHERE (table_name = 'chat_messages' AND column_name = 'author_seen') OR (table_name = 'show_follows' AND column_name = 'finished_at')`
      )
    ).rows;
    check(cols.length === 2, "migration 0134: chat_messages.author_seen and show_follows.finished_at");
    const say = async (who, seasonId, text) => (await as[who].call("POST", `/api/seasons/${seasonId}/chat?couch=${fx.couchId}`, { text })).body.message;
    const markOf = async (id) => (await pool.query("SELECT author_seen FROM chat_messages WHERE id = $1", [id])).rows[0]?.author_seen;
    const chatOf = async (who, seasonId, q = "") => (await as[who].call("GET", `/api/seasons/${seasonId}/chat?couch=${fx.couchId}${q}`)).body;
    const said = {};
    const lineOf = (c, text) => c.messages.find((m) => m.id === said[text]);
    for (const [who, text] of [["riley", "S-RILEY six"], ["jordan", "S-JORDAN nine"], ["sam", "S-SAM starting"], ["alex", "S-ALEX three"]]) said[text] = (await say(who, S.severed, text)).id;
    const marks = await Promise.all(Object.values(said).map(markOf));
    check(marks.join() === "6,9,0,3", "Severed (a drop): each message keeps its author's mark (riley 6, jordan 9, sam 0, alex 3)", marks.join());
    let c = await chatOf("alex", S.severed);
    const waits = (r, ...ids) => ids.every((id) => !r.messages.some((m) => m.id === id));
    check(
      c.fold?.byMark === true && c.fold.who.length === 2 && waits(c, said["S-RILEY six"], said["S-JORDAN nine"]) && c.fold.episode === 4,
      "alex (on 3): riley's and jordan's folded (they'd seen further), by their marks",
      JSON.stringify(c.fold)
    );
    check(
      !("count" in c.fold) && lineOf(c, "S-SAM starting")?.text === "S-SAM starting" && lineOf(c, "S-ALEX three")?.text === "S-ALEX three",
      "whose, never how many; sam's (on 0) and their own show"
    );
    check(!/author_?seen/i.test(JSON.stringify(c)), "the mark itself is never sent");
    const v1 = c.v;
    c = await chatOf("riley", S.severed);
    check(c.fold?.who.length === 1 && waits(c, said["S-JORDAN nine"]), "riley (on 6): only jordan's folded", JSON.stringify(c.fold));
    c = await chatOf("jordan", S.severed);
    check(!!c.fold && !c.fold.who.length, "jordan (on 9): nothing folded", JSON.stringify(c.fold));
    c = await chatOf("alex", S.severed, "&unfold=6");
    check(c.fold?.who.length === 1 && waits(c, said["S-JORDAN nine"]), "alex's Show them through 6: riley's shows, jordan's (9) still folded");
    c = await chatOf("alex", S.severed, "&unfold=10");
    check(!!c.fold && !c.fold.who.length && lineOf(c, "S-JORDAN nine")?.text === "S-JORDAN nine", "through 10 (the latest): everything shows");
    // A message from before 0134 (no mark) folds by airtime: everything since the drop, for anyone not finished.
    const old = (
      await pool.query(
        `INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, created_at) VALUES ($1, $2, $3, $4, 'message', 'S-OLD no mark', now() - interval '1 day') RETURNING id`,
        [fx.couchId, S.severed, fx.users.sam, fixture.username("sam")]
      )
    ).rows[0].id;
    c = await chatOf("alex", S.severed);
    check(waits(c, old) && c.fold.byMark === false && c.v !== v1, "a message with no mark: the airtime fold (folded since the drop), and the copy says so");
    c = await chatOf("jordan", S.severed);
    check(waits(c, old), "even for jordan on 9 (Episode 10 is out)");
    await pool.query("DELETE FROM chat_messages WHERE id = $1", [old]);
    // A watch along open on Episode 5 (alex is on 3): what he says carries 5.
    const along = (
      await pool.query(
        "INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, 5, $2, $3, 'stream', 600000, now()) RETURNING id",
        [S.severed, fx.couchId, fx.users.alex]
      )
    ).rows[0].id;
    await pool.query("INSERT INTO watch_session_people (session_id, user_id) VALUES ($1, $2)", [along, fx.users.alex]);
    said["S-ALEX along"] = (await say("alex", S.severed, "S-ALEX along")).id;
    check((await markOf(said["S-ALEX along"])) === 5, "watching Episode 5 along: his message carries 5, not his mark of 3");
    await pool.query("DELETE FROM watch_sessions WHERE id = $1", [along]);
    await pool.query("DELETE FROM chat_messages WHERE id = $1", [said["S-ALEX along"]]);
    // Old Wire, a finished weekly season nobody plays (from 2002): its messages carry marks too; alex (not on it) has jordan's folded.
    const wireLine = (await say("jordan", S.wire, "W-JORDAN four")).id;
    check((await markOf(wireLine)) === 4, "Old Wire (finished, no game): jordan's message carries 4");
    c = await chatOf("alex", S.wire);
    check(c.fold?.byMark === true && waits(c, wireLine), "alex (not watching it) has it folded, by its mark", JSON.stringify(c.fold));
    // A weekly season with games: no mark (the airtime fold).
    const weekly = (await say("alex", fx.seasonId, "N-ALEX weekly")).id;
    check(!!weekly && (await markOf(weekly)) === null, "Survivor's weekly season: no mark (the airtime fold)");
    // The hub's feed folds the same.
    r = await as.alex.call("GET", `/api/couches/${fx.couchId}/hub`);
    const feedTexts = (r.body.feed ?? []).filter((i) => i.kind === "said").map((i) => i.text ?? "");
    check(feedTexts.includes("S-SAM starting") && !feedTexts.some((t) => /S-RILEY|S-JORDAN|W-JORDAN/.test(t)), "the hub's feed: sam's line, never riley's, jordan's or Old Wire's", feedTexts.join(" | "));

    // ---------- part 2: first to finish ----------
    const finishedOf = async (who, season) => (await pool.query("SELECT finished_at FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users[who], season])).rows[0]?.finished_at ?? null;
    const firstFinish = async (who) => ((await as[who].call("GET", `/api/couches/${fx.couchId}/hub`)).body.accolades ?? []).find((a) => a.key === "first-finish") ?? null;
    let ff = await firstFinish("alex");
    check(ff?.stat === "First to finish" && ff.who === fixture.username("alex") && ff.line === "ZT Done Binge, in 5 days", "alex (finished Done Binge, which riley watches too): First to finish, him, in 5 days", JSON.stringify(ff));
    check(!(await firstFinish("riley")), "riley (on 2 of 8): no First to finish, not even alex's");
    r = await as.jordan.call("PUT", `/api/me/follows/${S.severed}`, { seenThrough: 10 });
    const jordanAt = await finishedOf("jordan", S.severed);
    check(r.status === 200 && !!jordanAt && Date.now() - new Date(jordanAt).getTime() < 5 * MIN, "jordan reaches Severed's last episode: finished_at kept", String(jordanAt));
    ff = await firstFinish("jordan");
    check(ff?.who === fixture.username("jordan") && ff.line === "ZT Severed, in 20 days", "jordan's By the numbers: first to finish Severed, in 20 days", JSON.stringify(ff));
    check((await firstFinish("alex"))?.line === "ZT Done Binge, in 5 days", "alex (on 3 of Severed) still sees only his Done Binge: nothing about Severed");
    await as.jordan.call("PUT", `/api/me/follows/${S.severed}`, { seenThrough: 9 });
    check((await finishedOf("jordan", S.severed)) === null, "moving back from the end takes it away");
    await as.jordan.call("PUT", `/api/me/follows/${S.severed}`, { seenThrough: 10 });
    check(!!(await finishedOf("jordan", S.severed)), "and reaching it again keeps it again");
    // sam finished it privately, earlier: nobody else counts him; to himself he was first.
    await pool.query(
      `INSERT INTO show_follows (user_id, season_id, seen_through, following, private, finished_at) VALUES ($1, $2, 10, true, true, now() - interval '19 days')`,
      [fx.users.sam, S.severed]
    );
    await as.alex.call("PUT", `/api/me/follows/${S.severed}`, { seenThrough: 10 });
    ff = await firstFinish("alex");
    check(ff?.who === fixture.username("jordan") && ff.line === "ZT Severed, in 20 days", "alex finishes Severed too: jordan was first (the newest first finish; sam's private one not counted)", JSON.stringify(ff));
    ff = await firstFinish("sam");
    check(ff?.who === fixture.username("sam") && ff.line === "ZT Severed, in a day", "sam's own: he was first, in a day", JSON.stringify(ff));
    await as.alex.call("PUT", `/api/me/follows/${S.severed}`, { seenThrough: 3 });
    await as.jordan.call("PUT", `/api/me/follows/${S.severed}`, { seenThrough: 9 });
    await pool.query("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users.sam, S.severed]);
    // A game's reveal (followLeagueProgress) keeps it too: sam (on 3) reveals Survivor's Episode 4, its last for a moment.
    const count0 = (await pool.query("SELECT episode_count FROM show_seasons WHERE id = $1", [fx.seasonId])).rows[0].episode_count;
    await pool.query("UPDATE show_seasons SET episode_count = 4 WHERE id = $1", [fx.seasonId]);
    r = await as.sam.call("POST", `/api/seasons/${fx.seasonId}/reveal`, { episode: 4, couch: fx.couchId });
    const samAt = await finishedOf("sam", fx.seasonId);
    await pool.query("UPDATE show_seasons SET episode_count = $2 WHERE id = $1", [fx.seasonId, count0]);
    check(r.status === 200 && !!samAt, "a game's reveal reaching the last episode keeps finished_at (followLeagueProgress)", `${r.status} ${samAt}`);

    if (!apiOnly) {
      const noBadge = () => {
        document.addEventListener("DOMContentLoaded", () => {
          const s = document.createElement("style");
          s.textContent = "nextjs-portal{display:none!important}";
          document.head.appendChild(s);
        });
      };
      let n = 0;
      const browse = async (user, pass, tag) => {
        const b = await open({ user, pass, width, height: 844, motion: "off" });
        closers.push(b.close);
        await b.page.context().addInitScript(noBadge);
        await b.page.emulateMedia({ reducedMotion: "reduce" });
        let favicon = 0;
        b.page.on("console", (m) => m.type() === "error" && m.location().url.endsWith("/favicon.ico") && favicon++);
        const pg = b.page;
        const shot = async (name) => {
          await Promise.race([b.settle(), pg.waitForTimeout(3000)]);
          await pg.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((ok) => ((i.onload = ok), (i.onerror = ok), setTimeout(ok, 3000))))));
          await pg.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${tag}-${name}.png`) });
        };
        const wide = async (what) => {
          const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          check(over <= 1, `${what}: nothing wider than the screen`, `${over}px`);
        };
        const errors = () => b.errors.filter((e) => !/Failed to load resource/.test(e)).concat(b.errors.filter((e) => /Failed to load resource/.test(e)).slice(favicon));
        const text = async (sel) => ((await pg.locator(sel).first().textContent()) ?? "").replace(/\s+/g, " ").trim();
        const hub = async () => {
          await pg.goto(`${BASE}/home?hub=focus`, { waitUntil: "load" });
          await pg.locator("[data-guide]").waitFor({ timeout: 30_000 });
          await pg.waitForTimeout(800);
        };
        const tonight = async (seasonId, sel = "[data-tab='tonight']") => {
          await pg.goto(`${BASE}/show/${seasonId}/tonight`, { waitUntil: "load" });
          await pg.locator(sel).first().waitFor({ timeout: 30_000 });
          await pg.locator("[data-couch-line]").waitFor({ timeout: 30_000 });
          await pg.waitForTimeout(800);
        };
        const status = () => pg.locator("header").first().locator("span.ml-auto").first().textContent().then((t) => (t ?? "").trim());
        return { pg, shot, wide, errors, text, hub, tonight, status };
      };

      // ---------- alex: the rail ----------
      const A = await browse(fixture.username("alex"), PASSWORD, "alex");
      const { pg } = A;

      // Episodes (first: it needs nothing of the hub's or Tonight's below).
      await pg.goto(`${BASE}/show/${S.severed}/episodes`, { waitUntil: "load" });
      // One at a time, a box an episode (docs/PLAN-episodes-tab.md): all ten are out, so all ten have a page.
      await pg.locator('[data-record="3"]').waitFor({ timeout: 30_000 });
      const boxes = await pg.locator("[data-season-strip] [data-strip-ep]").evaluateAll((xs) => xs.map((x) => ({ n: x.getAttribute("data-strip-ep"), label: x.getAttribute("aria-label") })));
      check(boxes.map((x) => x.n).join() === "1,2,3,4,5,6,7,8,9,10", "Severed's Episodes: all 10 out, a box each from Episode 1", boxes.map((x) => x.n).join());
      check(boxes.filter((x) => !/not seen yet/.test(x.label)).map((x) => x.n).join() === "1,2,3", "alex has seen 3, and it opens on the last of them", JSON.stringify(boxes));
      await A.shot("severed-episodes");
      await pg.locator('[data-strip-ep="4"]').click();
      await pg.locator('[data-not-seen="aired"]').waitFor({ timeout: 10_000 });
      check(/You haven.t seen this one/i.test(await A.text("[data-not-seen]")) && /Watch Episode 4/.test(await A.text("[data-not-seen] [data-watch-next='4']")) && /I.ve seen it/.test(await A.text("[data-not-seen-act]")) && !/Aired /.test(await pg.locator("main").textContent()), "Episode 4's page: not seen yet, Watch it and the way to say he has, no airing told of a drop", await A.text("[data-not-seen]"));
      await A.shot("severed-episode-4");
      await pg.goto(`${BASE}/show/${S.soon}/episodes`, { waitUntil: "load" });
      await pg.locator('[data-not-seen="next"]').waitFor({ timeout: 30_000 });
      check(/Drops \w{3} 9(:00)? PM/i.test(await A.text("[data-not-seen]")) && /In 3 days/i.test(await A.text("[data-not-seen]")) && !/Nothing has aired/.test(await pg.locator("main").textContent()), "Coming Soon's Episodes: when it drops, on its first episode's page", await A.text("[data-not-seen]"));
      await A.shot("soon-episodes");
      await A.wide("Coming Soon's Episodes");

      console.log("SKIP  Home's streaming rail and Tonight's own-pace plates: gone with the redesign");

      // ---------- part 2 in the browser: the fold by progress, first to finish ----------
      await pg.goto(`${BASE}/show/${S.severed}/chat`, { waitUntil: "load" });
      const fold = pg.locator("[data-fold]");
      await fold.waitFor({ timeout: 30_000 });
      await pg.waitForTimeout(800);
      const foldText = ((await fold.textContent()) ?? "").replace(/\s+/g, " ");
      check(
        new RegExp(`${fixture.username("riley")} and ${fixture.username("jordan")} talked from further along`).test(foldText) && /Opens as you catch up/.test(foldText),
        "Severed's Chat: 2 messages from further along, from riley and jordan",
        foldText
      );
      const chatText = await pg.locator("main").textContent();
      check(/S-SAM starting/.test(chatText) && /S-ALEX three/.test(chatText) && !/S-RILEY|S-JORDAN/.test(chatText), "sam's and his own show; riley's and jordan's words aren't on the page");
      await A.shot("severed-chat-fold");
      await A.wide("Severed's Chat");
      await fold.getByRole("button", { name: "Show it" }).click();
      await pg.getByText("S-JORDAN nine").waitFor({ timeout: 15_000 });
      check((await pg.locator("[data-fold]").count()) === 0 && /S-RILEY six/.test(await pg.locator("main").textContent()), "Show them: both show");
      await A.shot("severed-chat-shown");
      await pg.goto(`${BASE}/home?hub=focus&page=numbers`, { waitUntil: "load" });
      const ffRow = pg.locator("[data-couch-page='numbers'] [data-accolade-row='first-finish']");
      await ffRow.waitFor({ timeout: 30_000 });
      await pg.waitForTimeout(800);
      const ffText = ((await ffRow.textContent()) ?? "").replace(/\s+/g, " ");
      check(/First to finish/.test(ffText) && new RegExp(`${fixture.username("alex")} · ZT Done Binge, in 5 days`).test(ffText), "By the numbers: First to finish · alex · ZT Done Binge, in 5 days", ffText);
      await ffRow.scrollIntoViewIfNeeded();
      await A.shot("numbers-first-finish");
      await A.wide("By the numbers");
      check(A.errors().length === 0, "no page errors (alex)", A.errors().join(" | "));
    }
    await pool.query("DELETE FROM watch_sessions WHERE id = $1", [ws]).catch(() => {});
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const c of closers) await c().catch(() => {});
    if (!args.includes("--keep")) {
      await soloFixture.down(pool).catch((e) => console.error(e));
      await streamingFixture.down(pool).catch((e) => console.error(e));
      await fixture.down(pool).catch((e) => console.error(e));
    }
    await pool.end();
    console.log(failures ? `\n${failures} FAILED` : "\nall passed");
    process.exitCode = failures ? 1 : 0;
  }
})();
