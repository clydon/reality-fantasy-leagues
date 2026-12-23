// Dev-only story stills for the live view's results and Score it (docs/PLAN-community-scoring.md slice 3; BACKLOG 278): real
// renders at --width (390 by default) of new-fixture.js's couch ("ZT Survivor 51") on Episode 6, put on air 30 minutes ago,
// with results the couch scored through the real routes: riley's Reward (Savu), alex's chosen for Reward, jordan's Immunity (Toka), alex's Immunity (Dina,
// a second answer: a split), and at Tribal jordan's two votes read for one castaway and who went home.
// Shoots alex's watch along at 28:00: the live view; Reveal all; Score it's first question; the votes; the tribes; Savu landing; his own result
// tapped (its picker, his lit); jordan's tapped (marked, Hide jordan's for me); the room; the clock. Then checks the controls
// it moved (a comment from the reactions sheet, -10s from the clock sheet, End). --phase names the files
// (before: run against the old screen; after: this one). Puts back what it changed: the results, the clock, the air time.
//
// Tonight first: alex's Start card on air (riley watching live, jordan 12:40 in, each a session through the real route), sam's
// three behind; with --tonight, then alex's one behind (the airing put 2 hours back) and early (10 minutes ahead), and stops.
//
//   node scripts/dev-test/story-live-view.js <outDir> [--width=390] [--phase=after] [--keep] [--tonight] [--full] [--cast] [--plain]
//
// --chat: the split's chat (docs/PLAN-watch-along-split.md W1, the mock's first phone) instead of the rest: alex at 14:00 with the
// couch's lines (jordan's, riley's), riley's open call on Immunity and a stand-in Reddit thread (fake-reddit.js; r/zt_survivor, put
// back after) paced in; the call's line tapped, the filter, typing (the GIF chip turns into send), sent, the seam dragged up.
// --fold: the top folded (docs/PLAN-watch-along-split.md W2, the mock's first phone, Folding as things change and Motion), from
// --chat's setup: riley's open call opened and outlined with the games as lines; a game's line opened and folded; the call answered
// (it folds); then jordan scores Immunity for the tribe alex called, alex reaches it and reveals it with motion on: the call opens
// itself ("Just now") while the game that moved says it on its line, stills along the way, and both fold back after 8 s. Then
// the seam (the chip in its own room) at the default split and dragged both ways.
// --cast: the cast card (live-cast-card.tsx, docs/PLAN-watch-along-split.md W3) instead of the rest: the rail (swiped to its end, a
// face's sheet); jordan's vote-out revealed with motion on (the card opens itself, the face lifts, greys and heads Out, it folds back:
// stills along the way); opened by hand (Faces, Out), then Stats' calm top (Tribal Council, Who with a group, When, Tonight, a wide
// chip) and a row's sheet. --plain: the season's cast without groups or photos while it runs (any show's case), put back after.
// --stages: Score it by stage (docs/PLAN-watch-along-split.md W4, the mock's Score it by stage) instead of the rest, with the spoiler
// rules checked as it goes: alex at 28:00 scores Reward first (nobody had); the stages row (Reward seen, Immunity's cover giving no
// tick or time, next on Immunity); Vote out covered (jordan's and riley's marks, no name, no count), its time changed on the slider,
// a short press that shows nothing, the hold, Not quite, That's it; Vote out again (jordan's second vote-out at 40:00 is ahead of
// him: hidden); at 41:00 the second vote covered, held; Other moments; then two at one vote and nobody out, each its own couch state.
// The airing is put 55 minutes back so 40:00 has aired. On a phase=before run (today's screen) it shoots the pill's sheet instead.
// --covered: covered until you say (docs/PLAN-watch-along-split.md W5, the mock's Covered until you say) instead of the rest, with
// the spoiler rules checked: jordan's Immunity at 31:05 reaches alex (31:40) covered: Tonight's Tap to reveal names nothing, the
// chat says "31:05 · a result · covered" and holds everything after it (the couch's and r/zt_survivor's, never alex's own), the pin
// is hollow, his games don't move; the chat's line opens it in Tonight (Immunity's result, who marked it), Not yet covers it again,
// a short press shows nothing, the hold shows it and the chat comes through; then riley's Immunity at 2:00, far earlier than this
// couch's marks on Episodes 3 to 5 put it (about 31:00): the red Heads up. The airing is put 55 minutes back.
// --outlast: the Outlast card ("Couch Cup") instead of the rest, walked as a person does: swiped to, read whole, someone tapped,
// folded, Reveal all (tonight's vote on it), a face tapped, Back.
//
// Needs the local database and the dev server (BASE, http://localhost:3000 by default) running this checkout.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fixture = require("./new-fixture");
const { ensureSeasonRulebook } = require("../../db/rulebooks.js");

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
if (!out) throw new Error("usage: story-live-view.js <outDir> [--width=390] [--phase=after] [--keep]");
const width = Number(arg("width", "390"));
const phase = arg("phase", "after");
const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("story-live-view runs against a local database only");
const MIN = 60_000;
// --full: Tonight's stills the whole page long (for an inventory of what it shows), not the first view.
const FULL = args.includes("--full");
// --chat: the split's chat (W1), as the mock's first phone has it (the stand-in Reddit, the couch's lines, riley's open call).
const FOLD = args.includes("--fold");
const CHAT = args.includes("--chat") || FOLD;
const STAGES = args.includes("--stages");
// --marks: W6, marks for everyone behind across couches: --covered's evening with research's results in, the marks made on
// another couch (ZT Extra, casey) instead of this one, so alex's covered results are research's, "marked by someone".
const MARKS = args.includes("--marks");
const COVERED = args.includes("--covered") || MARKS;
const fakeReddit = require("./fake-reddit");
let redditStub = null;
let subWas = null;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const pool = new Pool({ connectionString: DB });
  const fx = await fixture.up(pool);
  const sid = fx.seasonId;
  const couch = fx.couchId;
  const { rows: was } = await pool.query("SELECT premiere_date, air_time FROM show_seasons WHERE id = $1", [sid]);
  const PLAIN = args.includes("--plain");
  const { rows: castWas } = await pool.query("SELECT id, tribe_name, photo_url FROM season_cast WHERE season_id = $1", [sid]);
  const closers = [];
  const sessions = [];
  // --marks: research's results made up for Episode 6 (deleted after), and who goes home at casey's mark.
  const madeDecisions = [];
  let goneD = null;
  const as = {};
  let n = 0;
  try {
    await ensureSeasonRulebook(pool, sid);
    await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
    const ago = STAGES || COVERED ? "55 minutes" : "30 minutes";
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) - interval '${ago}')::date - 35, air_time = ((now() AT TIME ZONE air_tz) - interval '${ago}')::time WHERE id = $1`,
      [sid]
    );
    const { rows: toka } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND tribe_name = 'Toka' AND NOT EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = season_cast.season_id AND d.kind = 'elimination' AND d.castaway_name = season_cast.name) ORDER BY sort_order LIMIT 2", [sid]);
    const out1 = toka[0].name;
    const out2 = toka[1].name;
    for (const who of ["alex", "riley", "jordan", ...(MARKS ? ["casey"] : [])]) as[who] = await api({ user: fixture.username(who), pass: fixture.PASSWORD });
    const add = async (who, body) => {
      const r = await as[who].call("POST", `/api/seasons/${sid}/watch/6/results?couch=${couch}`, { mode: "stream", ...body });
      if (r.status !== 200) throw new Error(`${who} ${JSON.stringify(body)}: ${r.status} ${JSON.stringify(r.body)}`);
      return r.body.id;
    };
    // Score it by stage: its own couch (below); Reward is alex's to score first.
    const stagesUp = async () => {
      await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
      await add("jordan", { entry: "immunityChallengeGroup", group: "Toka", at: 17 * MIN + 40_000 });
      await add("jordan", { entry: "tribalCouncil", out: true, people: [out1], at: 26 * MIN });
      await add("riley", { entry: "tribalCouncil", out: true, people: [out1], at: 26 * MIN + 10_000 });
      await add("jordan", { entry: "tribalCouncil", out: true, people: [out2], vote: 2, at: 40 * MIN });
    };
    if (STAGES) await stagesUp();
    if (!STAGES && !COVERED) await add("riley", { entry: "rewardChallenge", group: "Savu", at: 8 * MIN });
    let airAt = 0;
    // W6 (--marks): who marks is casey, on another couch; research's results for the episode go in after (and come out after). With
    // --phase=before casey marks nothing: today's code then does what it did before W6 (research's results wait for the episode's
    // end, a stage offers them untimed at any moment, the usual time is this couch's alone), the story's before frames.
    const markCouch = MARKS ? fx.extraCouchId : couch;
    const marker = MARKS ? "casey" : "jordan";
    const MARKS_BEFORE = MARKS && phase === "before";
    if (COVERED) {
      if (MARKS_BEFORE) {
        // nobody on another couch has marked anything
      } else if (MARKS) {
        const r = await as.casey.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${markCouch}`, { mode: "stream", entry: "immunityChallengeGroup", group: "Toka", at: 31 * MIN + 5000 });
        if (r.status !== 200) throw new Error(`casey's Immunity: ${r.status} ${JSON.stringify(r.body)}`);
      } else await add("jordan", { entry: "immunityChallengeGroup", group: "Toka", at: 31 * MIN + 5000 });
      const say = (who, at, text) => as[who].call("POST", `/api/seasons/${sid}/watch/6?couch=${couch}`, { at, kind: "text", text });
      await say("jordan", 24 * MIN + 10_000, "zt: this challenge is brutal");
      await say("riley", 29 * MIN + 48_000, "zt: Mike is flying on the puzzle");
      await say("riley", 31 * MIN + 6000, "zt: Toka takes it");
      await say("jordan", 31 * MIN + 8000, "zt: called it");
      await say("alex", 31 * MIN + 30_000, "zt: no spoilers please");
      // This couch's Immunity on Episodes 3 to 5, around 31:00 (rows of their own: those episodes are past); with --marks, the
      // other couch's (the usual comes from every couch's marks).
      for (const [ep, at] of MARKS_BEFORE ? [] : [[3, 30 * MIN + 40_000], [4, 31 * MIN + 10_000], [5, 31 * MIN + 30_000]]) {
        const { rows } = await pool.query(
          `INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people, segment, slot, group_name)
           VALUES ($1, $2, $3, 'immunityChallengeGroup', 'event', 'tribeImmunity', '{}', 'immunityChallenge', 'immunityChallengeGroup:immunityChallengeGroupWon', 'Toka') RETURNING id`,
          [sid, ep, markCouch]
        );
        await pool.query("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, $3, 'stream')", [rows[0].id, fx.users[marker], at]);
      }
      if (MARKS) {
        // casey (ZT Extra) marks the vote-out at 41:00; then research's results are in: Toka's tribe Immunity and that vote-out.
        const { rows: dina } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND tribe_name = 'Dina' AND NOT EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = season_cast.season_id AND d.kind = 'elimination' AND d.castaway_name = season_cast.name) ORDER BY sort_order LIMIT 1", [sid]);
        goneD = dina[0].name;
        if (!MARKS_BEFORE) {
          const r = await as.casey.call("POST", `/api/seasons/${sid}/watch/6/results?couch=${markCouch}`, { mode: "stream", entry: "tribalCouncil", out: true, people: [goneD], at: 41 * MIN });
          if (r.status !== 200) throw new Error(`casey's vote-out: ${r.status} ${JSON.stringify(r.body)}`);
        }
        const { rows: tokaIn } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND tribe_name = 'Toka' AND NOT EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = season_cast.season_id AND d.kind = 'elimination' AND d.castaway_name = season_cast.name)", [sid]);
        const facts = [...tokaIn.map((t) => ["event", t.name, "", "tribeImmunity"]), ["elimination", goneD, "Voted Out", ""]];
        for (const [kind, name, method, type] of facts) {
          const { rows: ins } = await pool.query(
            `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, status, decided_at)
             VALUES ($1, 6, false, $2, $3, $4, $5, 'accepted', now()) RETURNING id`,
            [sid, kind, name, method, type]
          );
          madeDecisions.push(ins[0].id);
        }
      }
      // r/zt_survivor's episode thread on a stand-in Reddit, a comment every 40 s from airtime.
      const { rows: sub } = await pool.query("SELECT sh.id, sh.subreddit FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [sid]);
      subWas = sub[0];
      await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = $1", [subWas.id]);
      const { rows: air } = await pool.query("SELECT date_trunc('minute', now() - interval '55 minutes') AS t");
      airAt = new Date(air[0].t).getTime();
      const comments = [];
      for (let t = airAt, k = 0; t < Date.now(); t += 40_000, k++) comments.push({ id: `ztcv${k}`, at: t, score: 3, body: `ZT thread ${k}` });
      redditStub = await fakeReddit.start({ threads: [{ sub: "zt_survivor", id: "ztcovered", title: "ZT Survivor 51 | E6 | Eastern Time Discussion", created: airAt - 15 * 60_000 }], comments: { ztcovered: comments }, upTo: () => Date.now() });
    }
    const { rows: savu } = await pool.query("SELECT name FROM season_cast WHERE season_id = $1 AND tribe_name = 'Dina' AND NOT EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = season_cast.season_id AND d.kind = 'elimination' AND d.castaway_name = season_cast.name) ORDER BY sort_order LIMIT 1", [sid]);
    if (!STAGES && !COVERED) await add("alex", { entry: "chosenForReward", people: [savu[0].name], at: 9 * MIN });
    // --chat stops at 14:00, before them: riley's call on Immunity is open.
    if (!CHAT && !STAGES && !COVERED) {
      await add("jordan", { entry: "immunityChallengeGroup", group: "Toka", at: 17 * MIN + 40_000 });
      await add("alex", { entry: "immunityChallengeGroup", group: "Dina", at: 18 * MIN + 20_000 });
      const v1 = await add("jordan", { entry: "tribalCouncil", people: [out1], votes: 1, at: 25 * MIN });
      await add("jordan", { entry: "tribalCouncil", people: [out1], votes: 2, at: 25 * MIN + 15_000, replaces: v1 });
      await add("jordan", { entry: "tribalCouncil", out: true, people: [out1], at: 26 * MIN });
    }
    // Riley says something at 27:00 (the line above the thumb, Round 2n).
    await as.riley.call("POST", `/api/seasons/${sid}/watch/6?couch=${couch}`, { at: 27 * MIN, kind: "text", text: "zt: Savu all the way" });

    if (PLAIN) await pool.query("UPDATE season_cast SET tribe_name = NULL, photo_url = NULL WHERE season_id = $1", [sid]);
    if (CHAT) {
      // What the mock's first phone has: the couch's lines before 14:00, riley's call on Immunity (made at her 13:30, open five
      // minutes, past its Undo), and r/zt_survivor's episode thread on a stand-in Reddit (a line every 40 s from airtime).
      await as.jordan.call("POST", `/api/seasons/${sid}/watch/6?couch=${couch}`, { at: 12 * MIN + 10_000, kind: "text", text: "zt: no way he keeps that a secret" });
      await as.riley.call("POST", `/api/seasons/${sid}/watch/6?couch=${couch}`, { at: 13 * MIN, kind: "text", text: "zt: Savu has the momentum" });
      await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
      const offers = (await as.riley.call("GET", `/api/seasons/${sid}/watch/6/calls?couch=${couch}&at=${13 * MIN + 30_000}`)).body?.offers ?? [];
      const offer = offers.find((o) => /^wins:/.test(o.id) && /immunity/i.test(o.question)) ?? offers.find((o) => /^wins:/.test(o.id)) ?? offers[0];
      if (offer) {
        const made = await as.riley.call("POST", `/api/seasons/${sid}/watch/6/calls?couch=${couch}`, { offer: offer.id, at: 13 * MIN + 30_000, span: 5 });
        await pool.query("UPDATE show_calls SET created_at = now() - interval '15 seconds' WHERE id = $1", [made.body?.id]);
      }
      const { rows: sub } = await pool.query("SELECT sh.id, sh.subreddit FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE ss.id = $1", [sid]);
      subWas = sub[0];
      await pool.query("UPDATE shows SET subreddit = 'zt_survivor' WHERE id = $1", [subWas.id]);
      const { rows: air } = await pool.query("SELECT date_trunc('minute', now() - interval '30 minutes') AS t");
      const airAt = new Date(air[0].t).getTime();
      const said = ["He found it in the bag?? Production really wants him to have it", "Toka cannot lose another one", "Savu eating good tonight", "the edit on Kristin is wild", "Jelly is playing chess", "that clue was NOT hidden", "who is cutting this episode lol"];
      const comments = [];
      for (let t = airAt, k = 0; t < Date.now(); t += 40_000, k++) comments.push({ id: `ztsl${k}`, at: t, score: (k % 5) + 2, body: `ZT ${said[k % said.length]}` });
      redditStub = await fakeReddit.start({ threads: [{ sub: "zt_survivor", id: "ztsplit", title: "ZT Survivor 51 | E6 | Eastern Time Discussion", created: airAt - 15 * 60_000 }], comments: { ztsplit: comments }, upTo: () => Date.now() });
    }
    const b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844, motion: "off", ...(redditStub ? { headers: { "x-gys-reddit": redditStub.url } } : {}) });
    closers.push(b.close);
    const pg = b.page;
    await pg.emulateMedia({ reducedMotion: "reduce" });
    // Next's dev badge sits over the thumb: not the screen's.
    await pg.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "nextjs-portal{display:none!important}";
      document.head.appendChild(st);
    }));
    const shot = async (name) => {
      await Promise.race([b.settle(), pg.waitForTimeout(2500)]);
      await pg.waitForTimeout(400);
      await pg.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${phase}-${name}.png`), fullPage: FULL });
    };
    const sheet = () => pg.locator("[role=dialog][data-open]").last();
    // Closing a sheet hands focus back to what opened it (the clock): a phone shows no ring for it, so neither do the stills.
    // Covered until you say (W5): a covered line opens on a tap (its part, who marked it) and shows on a hold, one at a time.
    const revealCovered = async (max = 6, settle = 1200) => {
      for (let k = 0; k < max && (await pg.locator("[data-result-cover]").count()); k++) {
        await pg.locator("[data-result-cover]").first().click();
        const hold = pg.locator("[data-covered-open] [data-hold]:not([disabled])").first();
        await hold.waitFor({ timeout: 6000 });
        await hold.scrollIntoViewIfNeeded();
        const box = await hold.boundingBox();
        await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await pg.mouse.down();
        await pg.waitForTimeout(1000);
        await pg.mouse.up();
        await pg.waitForTimeout(settle);
      }
    };
    const closeSheet = async () => {
      await pg.keyboard.press("Escape");
      await pg.waitForTimeout(500);
      await pg.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    };
    // Tonight, as alex (Episode 6 on air) and as sam (three behind), before the watch along. Riley's watching it live and jordan
    // is 12:40 into it (the Start card's line).
    for (const [who, body] of [["riley", { at: 30 * MIN, mode: "live", running: true, ad: false }], ["jordan", { at: 12 * MIN + 40_000, mode: "stream", running: false, ad: false }]]) {
      const r = await as[who].call("POST", `/api/seasons/${sid}/watch/6/session?couch=${couch}`, body);
      if (r.status === 200) sessions.push(who);
    }
    await pg.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load" });
    await pg.waitForTimeout(3500);
    await shot("tonight");
    {
      const sb = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width, height: 844, motion: "off" });
      closers.push(sb.close);
      await sb.page.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(st);
      }));
      await sb.page.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load" });
      await sb.page.waitForTimeout(3500);
      await sb.page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${phase}-tonight-behind.png`), fullPage: FULL });
    }
    if (args.includes("--tonight")) {
      // One behind: Episode 6 aired two hours ago (over), alex through 5. Then early: it airs in 10 minutes.
      for (const [name, shift] of [["tonight-one", "- interval '120 minutes'"], ["tonight-early", "+ interval '10 minutes'"]]) {
        await pool.query(
          `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) ${shift})::date - 35, air_time = ((now() AT TIME ZONE air_tz) ${shift})::time WHERE id = $1`,
          [sid]
        );
        await pg.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load" });
        await pg.waitForTimeout(3500);
        await shot(name);
        if (name === "tonight-one" && (await pg.locator("[data-start-seen]").count())) {
          await pg.locator("[data-start-seen]").click();
          await pg.waitForTimeout(900);
          await shot("tonight-one-alt");
          await closeSheet();
        }
        if (name === "tonight-one") {
          // Sam, three behind with the results in: Watch Episode 4, or I've seen up to… (the picker first).
          const sb = await open({ user: fixture.username("sam"), pass: fixture.PASSWORD, width, height: 844, motion: "off" });
          closers.push(sb.close);
          await sb.page.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
            const st = document.createElement("style");
            st.textContent = "nextjs-portal{display:none!important}";
            document.head.appendChild(st);
          }));
          await sb.page.goto(`${BASE}/show/${sid}/tonight`, { waitUntil: "load" });
          await sb.page.waitForTimeout(3500);
          await sb.page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${phase}-tonight-several.png`), fullPage: FULL });
          if (await sb.page.locator("[data-start-upto]").count()) {
            await sb.page.locator("[data-start-upto]").click();
            await sb.page.waitForTimeout(900);
            await sb.page.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${phase}-tonight-upto.png`) });
          }
        }
      }
      return;
    }
    await pg.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=6`, { waitUntil: "load" });
    await pg.locator("[data-watch-along] [data-watch-start]").waitFor({ timeout: 30_000 });
    await pg.waitForTimeout(1500);
    await shot("start");
    // Already watching? Set where you are (Round 2k): 28:00 on his clock, then paused, so every still is the same moment.
    await pg.locator('[data-start="set"]').click();
    await pg.locator("[data-watch-start]").waitFor({ state: "detached", timeout: 5000 });
    await sheet().locator("[data-watch-time]").fill("28:00");
    await sheet().getByRole("button", { name: "Set" }).click();
    await pg.waitForTimeout(800);
    await closeSheet();
    await pg.locator("[data-watch-pause]").first().click();
    await pg.waitForTimeout(2500);
    await shot("live");
    if (STAGES && phase === "before") {
      // Today's Score it from the pill: its first question.
      await pg.locator("[data-score-it]").click();
      await pg.waitForTimeout(900);
      await shot("score-what");
      await closeSheet();
      return;
    }
    if (MARKS_BEFORE) {
      // Before W6, the same evening: research's results are in and another couch has marked nothing. At 31:40 nothing's covered
      // (research's wait for the episode's end); Vote out offers research's untimed at any moment ("In the results."); riley's
      // Immunity at 2:00 gets no Heads up (this couch has no marks of its own on earlier episodes).
      const setAt = async (t) => {
        await pg.locator('[data-watch-nudge="time"]').first().click();
        await sheet().locator("[data-watch-time]").fill(t);
        await sheet().getByRole("button", { name: "Set" }).click();
        await pg.waitForTimeout(800);
        await closeSheet();
        await pg.waitForTimeout(2500);
      };
      await setAt("31:40");
      await pg.waitForTimeout(20_000);
      await shot("marks-first");
      await pg.locator("[data-score-it]").click();
      await pg.locator("[data-stages]").waitFor({ timeout: 5000 });
      await pg.locator('[data-stages] [data-stage="tribalCouncil"]').click();
      await sheet().locator("[data-stage-view]:not([data-stage-view=loading])").waitFor({ timeout: 8000 });
      await pg.waitForTimeout(400);
      await shot("marks-stage-early");
      await closeSheet();
      await add("riley", { entry: "immunityChallengeGroup", group: "Dina", at: 2 * MIN });
      await setAt("2:40");
      await pg.locator("[data-live-top] [data-result-cover]").first().click();
      await pg.locator("[data-covered-open] [data-covered-part]").waitFor({ timeout: 6000 }).catch(() => {});
      await pg.waitForTimeout(1500);
      await shot("marks-heads-up");
      return;
    }
    if (phase === "before") return;
    if (STAGES) {
      let fails = 0;
      const check = (ok, what) => {
        console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
        if (!ok) fails++;
      };
      const setAt = async (t) => {
        await pg.locator('[data-watch-nudge="time"]').first().click();
        await sheet().locator("[data-watch-time]").fill(t);
        await sheet().getByRole("button", { name: "Set" }).click();
        await pg.waitForTimeout(800);
        await closeSheet();
        await pg.waitForTimeout(2500);
      };
      const first = (name) => name.split(" ")[0];
      const has = (text, name) => text.includes(first(name)) || text.includes(first(name).toUpperCase());
      const tile = (id) => pg.locator(`[data-stages] [data-stage="${id}"]`);
      const openStages = async () => {
        await pg.locator("[data-score-it]").click();
        await pg.locator("[data-stages]").waitFor({ timeout: 5000 });
        await pg.waitForTimeout(300);
      };
      const stage = async (id, view) => {
        await tile(id).click();
        await sheet().locator(`[data-stage-view="${view}"]`).waitFor({ timeout: 8000 });
        await pg.waitForTimeout(400);
      };
      const hold = async (ms) => {
        const box = await sheet().locator("[data-hold]").boundingBox();
        await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await pg.mouse.down();
        await pg.waitForTimeout(ms);
        await pg.mouse.up();
        await pg.waitForTimeout(1200);
      };
      const sheetText = () => sheet().innerText();
      // ph12: first to score. Nobody's scored Reward: pick the tribe, Score it. (The start's "Locked in" toast clears first.)
      await pg.locator("[data-toast].visible").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
      await pg.waitForTimeout(1500);
      check((await pg.locator("[data-score-next]").innerText()).trim() === "next: Reward", "the bar names the next stage as the row does (next: Reward)");
      await openStages();
      await shot("stages-first");
      await stage("rewardChallenge", "first");
      check(/nobody's scored it yet/.test(await sheetText()), "first to score: nobody's scored it yet");
      await sheet().locator('[data-group="Savu"]').click();
      await shot("stage-first-picked");
      await sheet().locator('[data-stage-action="go"]').click();
      await pg.waitForTimeout(2500);
      // ph3: the stages, Reward seen; jordan's Immunity covered, so no tick or time; next is Immunity (a cover names nothing).
      check((await pg.locator("[data-score-next]").innerText()).trim() === "next: Immunity", "Reward scored: next: Immunity");
      await openStages();
      check((await tile("rewardChallenge").getAttribute("data-seen")) === "1", "Reward: seen, with its time");
      check((await tile("immunityChallenge").getAttribute("data-seen")) === null && !/\d:\d\d/.test(await tile("immunityChallenge").innerText()), "Immunity, covered: no tick, no time");
      check((await tile("tribalCouncil").getAttribute("data-seen")) === null && !/\d:\d\d/.test(await tile("tribalCouncil").innerText()), "Vote out, marked ahead of your seeing it: no tick, no time");
      check((await tile("immunityChallenge").getAttribute("data-next")) === "1", "next: Immunity, never skipped for its cover");
      await shot("stages-row");
      // ph4: Vote out, results in: covered, who scored it, no name, no count.
      await stage("tribalCouncil", "covered");
      const cov = await sheetText();
      check(!has(cov, out1) && !has(cov, out2), "covered: names nobody");
      check(!/\btwo\b|\b2 (people|went)/i.test(cov), "covered: never says how many");
      check(/Marked by .+ and 1 more/.test(cov), "covered: who marked it (jordan and 1 more)");
      const startMs = Number(await pg.locator("[data-watch-clock]").first().getAttribute("data-watch-clock")) * 1000;
      const mmss = (ms) => `${Math.floor(ms / MIN)}:${String(Math.floor((ms % MIN) / 1000)).padStart(2, "0")}`;
      check(cov.replace(/\s+/g, " ").includes(`Saves at ${mmss(startMs)} when you started`), `the save's time: when you started (${mmss(startMs)})`);
      await shot("stage-covered");
      // A press let go early shows nothing.
      await hold(300);
      check(!!(await sheet().locator('[data-stage-view="covered"]').count()), "let go early: still covered");
      // ph6: Change, the slider in place; -10 s twice.
      await sheet().locator("[data-save-change]").click();
      await sheet().locator('[data-step="-10"]').click();
      await sheet().locator('[data-step="-10"]').click();
      check((await sheet().locator("[data-save-at]").innerText()) === mmss(startMs - 20_000) && /as you set it/.test(await sheetText()), "-10 s twice: 20 s earlier, as you set it");
      await shot("stage-change");
      await sheet().locator("[data-save-change]").click();
      // ph5: held, it shows; only the first vote's.
      await hold(1100);
      await sheet().locator('[data-stage-view="shown"]').waitFor({ timeout: 5000 });
      const shown = await sheetText();
      check(has(shown, out1), "held: who went home at the first vote");
      check(!has(shown, out2), "held: never the second vote's (its mark is ahead of you)");
      await shot("stage-shown");
      // ph10: Replace (BACKLOG 569; it was Not quite): the results' pick ticked, add anyone, or nobody.
      await sheet().locator('[data-stage-action="fix"]').click();
      await sheet().locator('[data-stage-view="change"]').waitFor();
      check((await sheet().locator(`[data-face="${out1}"]`).getAttribute("aria-pressed")) === "true", "Replace: their pick ticked");
      await shot("stage-not-quite");
      await sheet().locator("[data-sheet-back]").click();
      await pg.waitForTimeout(400);
      // That's it: marked at 27:40; Tonight says it, the stage ticks.
      await sheet().locator('[data-stage-action="thats-it"]').click();
      await pg.waitForTimeout(2500);
      await shot("stage-thats-it");
      // ph8, early: Vote out again at 28:00. Jordan's second (40:00) is ahead: nothing known, so it's the first to score the next vote.
      await openStages();
      check((await tile("tribalCouncil").getAttribute("data-seen")) === "1", "Vote out: seen, ticked");
      // Answered once: yours, then Another vote (the 2nd tonight) or Replace, said before the tap (BACKLOG 569).
      await stage("tribalCouncil", "yours");
      await sheet().locator('[data-stage-action="add"]').click();
      await sheet().locator('[data-stage-view="another"]').waitFor();
      const early = await sheetText();
      check(!(await sheet().locator("[data-name-tag-covered], [data-name-tag]").count()), "a later mark stays hidden: no cover, no tag");
      check(!(await sheet().locator(`[data-face="${out1}"]`).count()), "the next vote's faces leave out who went home at the first");
      check(/2nd vote/.test(early) && early.includes(`✓ ${first(out1)}`), "the next vote: the 2nd vote, with the first's ✓");
      await shot("stage-second-early");
      await closeSheet();
      // ph8: at 41:00 the second vote has reached him, covered; held, only the second.
      await setAt("41:00");
      await openStages();
      await stage("tribalCouncil", "covered");
      check(!has(await sheetText(), out2), "the second vote: covered");
      await shot("stage-second-covered");
      await hold(1100);
      await sheet().locator('[data-stage-view="shown"]').waitFor({ timeout: 5000 });
      check(has(await sheetText(), out2), "held: the second vote's");
      await shot("stage-second-shown");
      await closeSheet();
      // ph11: Other moments, every kind, never covered.
      await openStages();
      await tile("other").click();
      await sheet().locator("[data-other-moments]").waitFor();
      check(!(await sheet().locator("[data-name-tag-covered]").count()), "Other moments: no covers");
      await shot("stage-other");
      await sheet().locator("[data-other]").first().click();
      await pg.waitForTimeout(500);
      await shot("stage-other-who");
      await closeSheet();
      // ph7 and ph9: two at one vote, then nobody, each a couch state of its own (alex back at 28:00, nothing of his).
      for (const [name, body] of [["stage-two-out", { entry: "tribalCouncil", out: true, people: [out1, out2], at: 26 * MIN }], ["stage-nobody", { entry: "tribalCouncil", out: true, nobody: true, at: 26 * MIN }]]) {
        await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
        await add("jordan", body);
        await setAt("28:00");
        await openStages();
        await stage("tribalCouncil", "covered");
        const c = await sheetText();
        check(!has(c, out1) && !has(c, out2) && !/\bnobody\b/i.test(c), `${name}: the cover says nothing`);
        await hold(1100);
        await sheet().locator('[data-stage-view="shown"]').waitFor({ timeout: 5000 });
        const t = await sheetText();
        if (name === "stage-two-out") check((await sheet().locator("[data-name-tag]").count()) === 2 && /Two went home tonight/.test(t), "two at one vote: both tags, Two went home tonight");
        else check(/Nobody/i.test(t) && /no one went home/i.test(t), "nobody out: said in words");
        await shot(name);
        await closeSheet();
      }
      const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(over <= 1, "nothing wider than the phone");
      if (b.errors.length) console.log("page errors:", b.errors.slice(0, 5));
      if (fails) process.exitCode = 1;
      return;
    }
    if (COVERED) {
      // Covered until you say (W5; the mock's ph13 to ph16), with the spoiler rules checked: jordan's Immunity (Toka) at 31:05, alex at
      // 31:40. The couch said things on both sides of it (riley 29:48 before; riley 31:06 and jordan 31:08 after: each reaches him 30 s on), alex at 31:30, and
      // r/zt_survivor's thread runs all episode. This couch's marks on Episodes 3 to 5 put Immunity around 31:00 (the Heads up's).
      let fails = 0;
      const check = (ok, what) => {
        console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
        if (!ok) fails++;
      };
      const setAt = async (t) => {
        await pg.locator('[data-watch-nudge="time"]').first().click();
        await sheet().locator("[data-watch-time]").fill(t);
        await sheet().getByRole("button", { name: "Set" }).click();
        await pg.waitForTimeout(800);
        await closeSheet();
        await pg.waitForTimeout(2500);
      };
      const chatText = () => pg.locator("[data-watch-chat]").innerText();
      const games = () => pg.locator("[data-live-top] [data-game-line]").allInnerTexts();
      const holdIt = async () => {
        const hold = pg.locator("[data-covered-open] [data-hold]:not([disabled])").first();
        await hold.waitFor({ timeout: 6000 });
        await hold.scrollIntoViewIfNeeded();
        const box = await hold.boundingBox();
        await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await pg.mouse.down();
        await pg.waitForTimeout(1000);
        await pg.mouse.up();
        await pg.waitForTimeout(2500);
      };
      if (MARKS) {
        // W6: casey, on ZT Extra, marked Immunity at 31:05 and the vote-out at 41:00; research's results are in. alex, on this couch
        // (nobody on it scored tonight), gets research's results timed by those marks: "someone", never casey, never how many.
        const noName = (t) => !/casey|zt_nd_/i.test(t);
        await setAt("31:40");
        await pg.waitForTimeout(20_000);
        const before = await games();
        const chat = await chatText();
        const covers = pg.locator("[data-live-top] [data-result-cover]");
        check((await covers.count()) === 1 && (await covers.first().innerText()).trim() === "Tap to reveal", "31:40: one cover in Tonight (Immunity, marked at 31:05 on another couch), Tap to reveal; the vote-out at 41:00 stays hidden");
        check(/31:05\s*·\s*a result\s*·\s*covered/.test(chat) && /messages? after it (is|are) held/.test(chat), "the chat: 31:05 · a result · covered, and what's after it held");
        check(!/Toka|Dina|Savu/.test(await pg.locator("[data-live-top] [data-result-feed]").innerText()), "Tonight names no tribe");
        await shot("marks-first");
        await pg.locator("[data-chat-covered] button").click();
        await pg.locator("[data-covered-open] [data-covered-part]").waitFor({ timeout: 5000 });
        await pg.waitForTimeout(800);
        const second = (await pg.locator("[data-covered-open]").innerText()).replace(/\s+/g, " ");
        check(/Immunity's result/.test(second) && /Seen who won it yet\? Marked at 31:05 by someone\./.test(second), "tapped: Immunity's result, Seen who won it yet? Marked at 31:05 by someone.");
        check(!/casey/i.test(await pg.locator("body").innerText()) && noName(second) && !/Toka/.test(second), "never who marked it (no casey anywhere on the screen), nor what");
        check(!(await pg.locator("[data-covered-open] [data-heads-up]").count()), "31:05 is when Immunity usually comes by the other couch's marks: no Heads up");
        check(JSON.stringify(await games()) === JSON.stringify(before), "your games haven't moved while it's covered");
        await shot("marks-tapped");
        await holdIt();
        check(/Toka/.test(await pg.locator("[data-live-top] [data-result-feed]").innerText()), "held: Tonight says it (Toka)");
        check(!(await pg.locator("[data-chat-held]").count()), "held: the chat after it comes through");
        check(JSON.stringify(await games()) !== JSON.stringify(before) || !before.length, "held: your games play their change");
        await shot("marks-held");
        // Vote out: casey's mark at 41:00 is ahead of alex at 31:40, so the stage knows nothing yet; at 41:40 it's covered, by someone.
        const sheetText = () => sheet().innerText();
        const openStage = async (id, view) => {
          await pg.locator("[data-score-it]").click();
          await pg.locator("[data-stages]").waitFor({ timeout: 5000 });
          await pg.waitForTimeout(300);
          await pg.locator(`[data-stages] [data-stage="${id}"]`).click();
          await sheet().locator(`[data-stage-view="${view}"]`).waitFor({ timeout: 8000 });
          await pg.waitForTimeout(400);
        };
        await openStage("tribalCouncil", "first");
        check(!(await sheet().locator("[data-name-tag-covered], [data-name-tag]").count()) && /nobody's scored it yet/.test(await sheetText()), "31:40, Vote out: the other couch's mark at 41:00 stays hidden (nothing known yet)");
        await shot("marks-stage-early");
        await closeSheet();
        await setAt("41:40");
        await openStage("tribalCouncil", "covered");
        const cov = (await sheetText()).replace(/\s+/g, " ");
        check(/Marked by someone\./.test(cov) && noName(cov) && !cov.includes(goneD.split(" ")[0]), "41:40, Vote out: covered, Marked by someone., naming nobody");
        await shot("marks-stage-covered");
        await closeSheet();
        // The Heads up from every couch's marks: riley's Immunity at 2:00 on this couch, when ZT Extra's marks on Episodes 3 to 5 put
        // it around 31:00 (this couch has none of its own).
        await add("riley", { entry: "immunityChallengeGroup", group: "Dina", at: 2 * MIN });
        await setAt("2:40");
        await pg.locator("[data-live-top] [data-result-cover]").first().click();
        await pg.locator("[data-covered-open] [data-heads-up]").waitFor({ timeout: 6000 }).catch(() => {});
        const warn = (await pg.locator("[data-covered-open]").innerText().catch(() => "")).replace(/\s+/g, " ");
        check(/Heads up: Immunity usually ends around 3\d:\d\d in this show\. You're at 2:40\./.test(warn) && /Marked at 2:00 by zt_nd_riley/.test(warn), "Heads up from the other couch's marks: around 31:00; riley's own couch's mark still names her");
        await shot("marks-heads-up");
        const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        check(over <= 1, "nothing wider than the phone");
        if (b.errors.length) console.log("page errors:", b.errors.slice(0, 5));
        if (fails) process.exitCode = 1;
        return;
      }
      await setAt("31:40");
      // Reddit paces in up to his moment.
      await pg.waitForTimeout(20_000);
      const before = await games();
      const chat = await chatText();
      const cover = pg.locator("[data-live-top] [data-result-cover]").first();
      check((await cover.count()) === 1 && !(await cover.locator("img, [data-avatar]").count()) && (await cover.innerText()).trim() === "Tap to reveal", "Tonight: Tap to reveal, naming nothing (no face, no name)");
      check(!/Toka|Dina|Savu/.test(await pg.locator("[data-live-top] [data-result-feed]").innerText()), "Tonight names no tribe for the covered result");
      check(/31:05\s*·\s*a result\s*·\s*covered/.test(chat), "the chat: 31:05 · a result · covered");
      check(/messages? after it (is|are) held/.test(chat), `the chat: the held line (${(await pg.locator("[data-chat-held]").getAttribute("data-chat-held").catch(() => "?"))} held)`);
      check(chat.includes("zt: Mike is flying") && !chat.includes("zt: Toka takes it") && !chat.includes("zt: called it"), "the couch's lines before it show; after it, held (riley's and jordan's)");
      check(chat.includes("zt: no spoilers please"), "your own line after it still shows");
      const late = await pg.locator("[data-watch-chat] [data-chat-reddit]").evaluateAll((els, at) => els.filter((e) => Number(e.getAttribute("data-reddit-at")) > at).length, airAt + 31 * MIN + 5000);
      check(late === 0, "Reddit after it: held");
      check(!!(await pg.locator('[data-pin]').evaluateAll((els) => els.some((e) => /outline-muted-foreground/.test(e.className)))), "the progress bar's pin: hollow");
      await shot("covered-first");
      // The chat's line opens it in Tonight: the part first, then who marked it; nothing of what it is.
      await pg.locator("[data-chat-covered] button").click();
      await pg.locator("[data-covered-open] [data-covered-part]").waitFor({ timeout: 5000 });
      await pg.waitForTimeout(800);
      const second = await pg.locator("[data-covered-open]").innerText();
      check(/Immunity's result/.test(second) && /Seen who won it yet\?/.test(second) && /Marked at 31:05 by/.test(second), "tapped: Immunity's result, Seen who won it yet?, marked at 31:05 by jordan");
      check(!/Toka|Dina|Savu|Mike/.test(second), "tapped: still nothing of who won");
      check(!(await pg.locator("[data-covered-open] [data-heads-up]").count()), "31:05 is when Immunity usually comes: no Heads up");
      check(JSON.stringify(await games()) === JSON.stringify(before), "your games haven't moved while it's covered");
      await shot("covered-tapped");
      await pg.locator("[data-covered-not-yet]").click();
      await pg.waitForTimeout(500);
      check((await pg.locator("[data-live-top] [data-result-cover]").count()) === 1 && !(await pg.locator("[data-covered-open]").count()), "Not yet: covered again");
      // A press let go early shows nothing; the hold shows it, the chat comes through, the games play their change.
      await pg.locator("[data-live-top] [data-result-cover]").first().click();
      const hold = pg.locator("[data-covered-open] [data-hold]:not([disabled])").first();
      await hold.waitFor({ timeout: 6000 });
      const box = await hold.boundingBox();
      await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await pg.mouse.down();
      await pg.waitForTimeout(300);
      await pg.mouse.up();
      await pg.waitForTimeout(800);
      check(!!(await pg.locator("[data-covered-open]").count()) && !/Toka/.test(await pg.locator("[data-live-top] [data-result-feed]").innerText()), "let go early: still covered");
      await holdIt();
      const after = await chatText();
      check(/Toka/.test(await pg.locator("[data-live-top] [data-result-feed]").innerText()), "held: Tonight says it (Toka)");
      check(after.includes("zt: Toka takes it") && after.includes("zt: called it") && !(await pg.locator("[data-chat-held]").count()), "held: the chat after it comes through");
      check(JSON.stringify(await games()) !== JSON.stringify(before), "held: your games play their change");
      await shot("covered-held");
      // The second gate's Heads up: riley's Immunity at 2:00, when this couch's marks put it around 31:00.
      await pool.query("DELETE FROM live_results WHERE season_id = $1 AND episode = 6", [sid]);
      await add("riley", { entry: "immunityChallengeGroup", group: "Dina", at: 2 * MIN });
      await setAt("2:40");
      await pg.locator("[data-live-top] [data-result-cover]").first().click();
      await pg.locator("[data-covered-open] [data-heads-up]").waitFor({ timeout: 6000 }).catch(() => {});
      const warn = await pg.locator("[data-covered-open]").innerText().catch(() => "");
      check(/Heads up: Immunity usually ends around 3\d:\d\d in this show\. You're at 2:40\./.test(warn.replace(/\s+/g, " ")), "Heads up, in red, before the hold: usually around 31:00, you're at 2:40");
      check(!/Dina|Toka|Savu/.test(warn), "the Heads up names nothing either");
      await shot("covered-heads-up");
      const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(over <= 1, "nothing wider than the phone");
      if (b.errors.length) console.log("page errors:", b.errors.slice(0, 5));
      if (fails) process.exitCode = 1;
      return;
    }
    if (FOLD) {
      await pg.locator('[data-watch-nudge="time"]').first().click();
      await sheet().locator("[data-watch-time]").fill("14:00");
      await sheet().getByRole("button", { name: "Set" }).click();
      await pg.waitForTimeout(800);
      await closeSheet();
      await pg.evaluate(() => localStorage.removeItem("gys-folds"));
      await pg.waitForTimeout(8000);
      // The mock's first phone: the call waiting on alex open and outlined, the games as lines.
      await shot("fold-first");
      const top = pg.locator("[data-live-top]");
      const game = pg.locator("[data-game-line]").first();
      await game.locator("[data-fold-line]").click();
      await pg.waitForTimeout(600);
      await game.evaluate((el) => el.scrollIntoView({ block: "nearest" }));
      await shot("fold-game-opened");
      await game.locator("[data-fold-close]").click();
      await pg.waitForTimeout(600);
      // Answered, the call folds and every game is in view.
      const call = pg.locator("[data-call-line]").first();
      const answer = call.locator("[data-call-answer]").first();
      const called = await answer.getAttribute("data-call-answer");
      await answer.click();
      await pg.waitForTimeout(2500);
      await top.evaluate((el) => el.scrollTo({ top: 0 }));
      await shot("fold-answered");
      // A change: Immunity for the tribe alex called, scored at 14:20 through the real route (alex's own, so it's never covered: covers
      // are W5's), reaching him as he moves to 14:40 with motion on. What's covered before it (riley's Reward) is revealed first,
      // still, and its own changes left to fold.
      await revealCovered(4, 1500);
      await pg.waitForTimeout(9500);
      await add("alex", { entry: "immunityChallengeGroup", group: called, at: 14 * MIN + 20_000 });
      await pg.emulateMedia({ reducedMotion: "no-preference" });
      await pg.evaluate(() => document.querySelectorAll("style").forEach((el) => el.textContent.includes("animation-duration:0s!important") && el.remove()));
      await pg.locator('[data-watch-nudge="time"]').first().click();
      await sheet().locator("[data-watch-time]").fill("14:40");
      await sheet().getByRole("button", { name: "Set" }).click();
      await pg.waitForTimeout(400);
      await closeSheet();
      await top.evaluate((el) => el.scrollTo({ top: 0 }));
      const still = async (name, ms) => {
        await pg.waitForTimeout(ms);
        await pg.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${phase}-${name}.png`) });
      };
      // The line plays first (the sweep, the chip), then the card opens itself.
      await pg.locator("[data-fold-chip], [data-fold] [data-fold-just]").first().waitFor({ timeout: 20_000 });
      await still("fold-change-line", 0);
      await still("fold-change-open", 1900);
      await top.evaluate((el) => el.scrollTo({ top: 0 }));
      await still("fold-change-folded", 9000);
      await pg.emulateMedia({ reducedMotion: "reduce" });
      // The seam: its chip in its own room, at the default split and dragged both ways.
      await pg.evaluate(() => localStorage.removeItem("gys-live-split"));
      const seam = await pg.locator("[data-live-split]").boundingBox();
      await shot("seam-default");
      for (const [name, dy] of [["seam-up", -170], ["seam-down", 340]]) {
        const at = await pg.locator("[data-live-split]").boundingBox();
        await pg.mouse.move(width / 2, at.y + 6);
        await pg.mouse.down();
        await pg.mouse.move(width / 2, at.y + 6 + dy, { steps: 8 });
        await pg.mouse.up();
        await pg.waitForTimeout(500);
        await shot(name);
      }
      void seam;
      await pg.evaluate(() => localStorage.removeItem("gys-live-split"));
      return;
    }
    if (CHAT) {
      // The mock's first phone (docs/PLAN-watch-along-split.md W1): alex at 14:00 (Reward scored, Immunity not yet), the couch's
      // lines, riley's open call on Immunity, Reddit's thread paced into the chat around his moment.
      await pg.locator('[data-watch-nudge="time"]').first().click();
      await sheet().locator("[data-watch-time]").fill("14:00");
      await sheet().getByRole("button", { name: "Set" }).click();
      await pg.waitForTimeout(800);
      await closeSheet();
      // Reddit paces a comment every 6 to 10 s from the three minutes up to his moment.
      await pg.waitForTimeout(26_000);
      await shot("chat-split");
      const line = pg.locator("[data-watch-chat] [data-call-chat-line]").first();
      if (await line.count()) {
        await line.click();
        await pg.waitForTimeout(900);
        await shot("chat-call-line");
      }
      await pg.locator("[data-chat-filter]").first().click();
      await pg.waitForTimeout(500);
      await shot("chat-filter");
      await pg.mouse.click(width / 2, 200);
      await pg.locator("[data-chat-filter-panel]").waitFor({ state: "detached", timeout: 3000 }).catch(() => {});
      await pg.locator("[data-watch-say]").fill("zt: Savu has this");
      await pg.waitForTimeout(300);
      await shot("chat-typing");
      await pg.locator("[data-watch-send]").click();
      await pg.locator('[data-watch-chat] [data-chat-mine]:has-text("zt: Savu has this")').waitFor({ timeout: 5000 }).catch(() => {});
      await pg.waitForTimeout(600);
      await shot("chat-sent");
      // Dragged up: more chat.
      const seam = await pg.locator("[data-live-split]").boundingBox();
      await pg.mouse.move(width / 2, seam.y + seam.height / 2);
      await pg.mouse.down();
      await pg.mouse.move(width / 2, seam.y - 170, { steps: 8 });
      await pg.mouse.up();
      await pg.waitForTimeout(500);
      await shot("chat-dragged");
      await pg.evaluate(() => localStorage.removeItem("gys-live-split"));
      return;
    }
    if (args.includes("--outlast")) {
      // The Outlast card (the fixture's "Couch Cup": three castaways each, scored by how long they last), walked as a person does:
      // open its line (W2: the games stack as fold lines), read it, tap someone (the compare), Reveal all (tonight's vote lands on
      // it), a face, Back.
      const line = pg.locator("[data-game-line]", { hasText: "Couch Cup" });
      const card = pg.locator("[data-game-card]", { hasText: "Couch Cup" });
      const toCard = async () => {
        if ((await line.getAttribute("data-fold-open")) !== "1") await line.locator("[data-fold-line]").click();
        await pg.waitForTimeout(700);
        await card.evaluate((el) => el.scrollIntoView({ block: "nearest" }));
      };
      await toCard();
      await shot("outlast");
      await card.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await shot("outlast-whole");
      // Outlast's card has no compare and no table fold since 2026-12-02 (the whole card folds now, W2).
      await revealCovered(6, 1500);
      await toCard();
      await card.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await shot("outlast-revealed");
      const face = card.locator("[data-compare-face], [data-outlast-face]").first();
      if (await face.count()) {
        await face.click();
        await pg.waitForTimeout(1200);
        await shot("outlast-face");
        await pg.goBack();
        await pg.waitForTimeout(1200);
        await shot("outlast-back");
      }
      return;
    }
    if (args.includes("--cast")) {
      // The cast card (docs/PLAN-watch-along-split.md W3; the mock's ph1, ph17, ph18, ph21 to ph25): the rail first, swiped and a
      // face tapped; jordan's vote-out revealed with motion on (the card opens itself, the face lifts and greys and moves to the head
      // of Out, it folds back); then opened by hand, Faces, and Stats with its calm top (Who, When, Tonight, a wide chip).
      await pg.locator("[data-cast-rail]").waitFor({ timeout: 20_000 });
      const top = pg.locator("[data-live-top]");
      const rail = pg.locator("[data-cast-rail] ul");
      const card = pg.locator("[data-cast-card]");
      const still = async (name, ms = 0) => {
        await pg.waitForTimeout(ms);
        await pg.screenshot({ path: path.join(out, `${String(++n).padStart(2, "0")}-${phase}-${name}.png`) });
      };
      await shot("cast-rail");
      const before = await rail.evaluate((el) => ({ w: el.scrollWidth, c: el.clientWidth }));
      console.log(`[cast] the rail is ${before.w}px of faces in ${before.c}px (${before.w > before.c ? "swipes" : "fits"})`);
      await rail.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
      await shot("cast-rail-end");
      await rail.evaluate((el) => el.scrollTo({ left: 0 }));
      await pg.locator("[data-cast-rail] [data-cast-face]").nth(1).click();
      await pg.waitForTimeout(1500);
      await shot("cast-rail-face");
      await closeSheet();
      // Someone goes home, once seen: jordan's vote-out at 26:00 is covered for alex until he reveals it.
      await pg.emulateMedia({ reducedMotion: "no-preference" });
      await pg.evaluate(() => document.querySelectorAll("style").forEach((el) => el.textContent.includes("animation-duration:0s!important") && el.remove()));
      await revealCovered(6, 400);
      // (No scroll of our own here: the card scrolls the top to their group and Out once it opens.)
      await card.waitFor({ timeout: 8000 }).catch(() => console.log("[cast] FAIL the card didn't open itself"));
      await pg.locator('[data-cast-going="lift"]').waitFor({ timeout: 4000 }).catch(() => console.log("[cast] FAIL no lift"));
      await still("cast-going-lift", 650);
      console.log(`[cast] ${(await top.evaluate((el) => el.scrollTop)) > 0 ? "ok  " : "FAIL"} the top scrolled to their group and Out`);
      await pg.locator('[data-cast-going="move"]').waitFor({ timeout: 4000 }).catch(() => {});
      await still("cast-going-move", 200);
      await still("cast-going-out", 1300);
      const outFirst = await card.locator("[data-cast-group=out] [data-cast-face]").first().getAttribute("data-out").catch(() => null);
      console.log(`[cast] ${outFirst === "tonight" ? "ok  " : "FAIL"} tonight's leaver heads Out`);
      await pg.locator("[data-cast-rail]").waitFor({ timeout: 12_000 }).catch(() => console.log("[cast] FAIL it didn't fold back"));
      await top.evaluate((el) => el.scrollTo({ top: 0 }));
      await still("cast-going-folded", 600);
      await pg.emulateMedia({ reducedMotion: "reduce" });
      // Opened by hand: Faces (the mock's ph17), then Stats.
      await pg.locator("[data-cast-rail] [data-fold-opener]").click();
      await pg.waitForTimeout(700);
      await top.evaluate((el) => el.scrollTo({ top: 0 }));
      await shot("cast-open");
      await card.locator("[data-cast-group=out]").evaluate((el) => el.scrollIntoView({ block: "end" }));
      await shot("cast-open-out");
      await card.locator('[data-two-way="stats"]').click();
      await card.locator("[data-calm]").waitFor({ timeout: 15_000 });
      await top.evaluate((el) => el.scrollTo({ top: 0 }));
      await shot("cast-stats");
      const tribal = card.locator("[data-stat-chip]", { hasText: /tribal/i }).first();
      if (await tribal.count()) await tribal.click();
      await card.locator('[data-calm-button="who"]').click();
      await shot("cast-stats-who");
      const grp = card.locator("[data-stat-group]:not([data-stat-group=all])").nth(1);
      if (await grp.count()) await grp.click();
      await pg.waitForTimeout(300);
      await card.locator('[data-calm-button="who"]').click();
      await card.locator('[data-calm-button="when"]').click();
      await shot("cast-stats-when");
      await card.locator('[data-span-preset="Tonight"]').click();
      await pg.waitForTimeout(600);
      await card.locator('[data-calm-button="when"]').click();
      await shot("cast-stats-tonight");
      const imm = card.locator("[data-stat-chip]", { hasText: /immunity/i }).first();
      if (await imm.count()) await imm.click();
      await card.locator('[data-calm-button="when"]').click();
      await card.locator('[data-span-preset="Season so far"]').click();
      await card.locator('[data-calm-button="when"]').click();
      await card.locator('[data-calm-button="who"]').click();
      await card.locator("[data-stat-group=all]").click();
      await card.locator('[data-calm-button="who"]').click();
      await pg.waitForTimeout(600);
      await shot("cast-stats-wide");
      await card.locator("[data-cast-open]").first().click();
      await pg.waitForTimeout(1500);
      await shot("cast-stats-row");
      await closeSheet();
      return;
    }
    // The game lines (W2): each opened in turn (a lineup's: tap someone to compare), then folded by its chevron.
    const lines = pg.locator("[data-game-line]");
    for (let i = 0; i < (await lines.count()); i++) {
      const line = lines.nth(i);
      await line.locator("[data-fold-line]").click();
      await pg.waitForTimeout(600);
      await line.evaluate((el) => el.scrollIntoView({ block: "start" }));
      const compare = line.locator('[data-row]:not([data-you]):not([data-vs])').first();
      if (await line.locator("[data-compare]").count() && (await compare.count())) {
        await compare.click();
        await pg.waitForTimeout(500);
      }
      await shot(`card-${i + 1}`);
      await line.locator("[data-fold-close]").click();
      await pg.waitForTimeout(500);
    }
    await shot("cards-folded");
    await cards.first().evaluate((el) => el.scrollIntoView({ inline: "start", block: "nearest" }));
    await pg.waitForTimeout(400);

    await revealCovered(6, 1500);
    await shot("revealed");
    await pg.locator("[data-score-it]").click();
    await pg.waitForTimeout(700);
    await shot("score-what");
    await sheet().locator("[data-score-segments] [role=tab]", { hasText: "Tribal" }).click();
    await sheet().locator('[data-tile="tribalCouncil"]').click();
    await pg.waitForTimeout(600);
    await shot("score-votes");
    await closeSheet();
    await pg.locator("[data-score-it]").click();
    await pg.waitForTimeout(500);
    await sheet().locator('[data-score-segments] [role=tab]', { hasText: "Immunity" }).click();
    await sheet().locator('[data-tile="immunityChallengeGroup"]').click();
    await pg.waitForTimeout(600);
    await shot("score-tribes");
    // Alex changes his to Savu: it lands (the line lit, the toast at the thumb, Another tribe won too).
    await sheet().locator('[data-group="Savu"]').click();
    await pg.locator("[data-landed]").waitFor({ timeout: 5000 });
    // The board moves, then its bars and numbers (about 1.5 s).
    await pg.waitForTimeout(1600);
    await shot("landed");
    await pg.locator("[data-landed]").waitFor({ state: "detached", timeout: 6000 }).catch(() => {});
    await pg.locator('[data-result][data-mine="1"] button').first().click();
    await pg.waitForTimeout(700);
    await shot("tap-yours");
    await closeSheet();
    await pg.locator('[data-result][data-mine="0"] button').first().click();
    await pg.waitForTimeout(700);
    await shot("tap-theirs");
    await closeSheet();
    await pg.locator('[data-watch-nudge="time"]').first().click();
    await pg.waitForTimeout(600);
    await shot("clock");
    // The controls still work: a comment from the chat bar (the room sheet went with the split, W1), -10s from the clock sheet, End.
    await closeSheet();
    let fails = 0;
    const check = (ok, what) => {
      console.log(`${ok ? "PASS" : "FAIL"} ${what}`);
      if (!ok) fails++;
    };
    await pg.locator("[data-watch-say]").fill("zt: from the live view");
    await pg.locator("[data-watch-send]").click({ timeout: 5000 });
    check(await pg.locator('[data-watch-chat] [data-chat-mine]:has-text("zt: from the live view")').waitFor({ timeout: 5000 }).then(() => true, () => false), "a comment from the chat bar lands in the chat");
    const clockOf = async () => Number(await pg.locator("[data-watch-clock]").getAttribute("data-watch-clock"));
    const before = await clockOf();
    await pg.locator('[data-watch-nudge="time"]').first().click();
    await sheet().locator("[data-watch-back]").click();
    await pg.waitForTimeout(400);
    check((await clockOf()) === before - 10, `-10s from the clock sheet (${before} to ${await clockOf()})`);
    await sheet().locator('[data-watch-nudge="end"]').click();
    check(await pg.locator("[data-watch-end]").waitFor({ timeout: 5000 }).then(() => true, () => false), "End the episode: the end");
    await shot("end");
    // Before it airs (Round 2k): Episode 6 at five minutes from now; Start counts down with you.
    await pool.query(
      `UPDATE show_seasons SET premiere_date = ((now() AT TIME ZONE air_tz) + interval '5 minutes')::date - 35, air_time = ((now() AT TIME ZONE air_tz) + interval '5 minutes')::time WHERE id = $1`,
      [sid]
    );
    await pg.goto(`${BASE}/show/${sid}/tonight?page=watch&ep=6`, { waitUntil: "load" });
    await pg.locator('[data-start="soon"]').waitFor({ timeout: 30_000 });
    await pg.locator('[data-start="soon"]').click();
    check(await pg.locator("[data-watch-early]").waitFor({ timeout: 5000 }).then(() => true, () => false), "before it airs: the countdown");
    await shot("early");
    if (fails) process.exitCode = 1;
    const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) console.log(`WIDE: ${over}px wider than the screen`);
    if (b.errors.length) console.log("page errors:", b.errors.slice(0, 5));
  } finally {
    for (const c of closers) await c().catch(() => {});
    await redditStub?.close().catch(() => {});
    if (madeDecisions.length) await pool.query("DELETE FROM season_decisions WHERE id = ANY($1::uuid[])", [madeDecisions]);
    if (MARKS) await pool.query("DELETE FROM live_research_marks WHERE season_id = $1", [sid]);
    if (subWas) await pool.query("UPDATE shows SET subreddit = $2 WHERE id = $1", [subWas.id, subWas.subreddit]);
    if (CHAT || COVERED) {
      await pool.query("DELETE FROM show_calls WHERE season_id = $1", [sid]);
      await pool.query("DELETE FROM watch_reactions WHERE season_id = $1 AND episode = 6 AND text LIKE 'zt:%'", [sid]);
      await pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'").catch(() => {});
    }
    for (const who of sessions) await as[who].call("POST", `/api/seasons/${sid}/watch/6/session?couch=${couch}`, { at: 0, leave: true }).catch(() => {});
    if (!args.includes("--keep")) {
      await pool.query("DELETE FROM live_results WHERE season_id = $1", [sid]);
      if (was[0]) await pool.query("UPDATE show_seasons SET premiere_date = $2, air_time = $3 WHERE id = $1", [sid, was[0].premiere_date, was[0].air_time]);
    }
    if (PLAIN) {
      for (const c of castWas) await pool.query("UPDATE season_cast SET tribe_name = $2, photo_url = $3 WHERE id = $1", [c.id, c.tribe_name, c.photo_url]);
    }
    await pool.end();
  }
  console.log(`[story] ${n || ""} stills in ${out}`);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
