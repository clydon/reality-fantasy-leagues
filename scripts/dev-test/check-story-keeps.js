// Dev-only: what a story keeps of its people (docs/PLAN-story-games.md; src/lib/game/formats/story-moments.js), on story-fixture.js's ZT Clinic with rules written the old way: eight small moments
// more, compiled in, and results that have them. Over the real routes:
//   - none of them is in the stats, every stat, the episode's record or its results, what's offered to score, what a game can be started on, or what our bot is asked; what's stored has them all still;
//   - what every recap says is there: together, written out; and a person's own moment added by hand;
//   - its people are told in words, from the episodes each reader has seen and no other: read again with everything after their mark gone, every read is the same to the letter;
//   - a game made before, scored by those moments, keeps its rules and its points, through a newer version of the show's rules too; a new one starts without them.
//
//   BASE=http://localhost:3152 node scripts/dev-test/check-story-keeps.js [--shots=<dir>] [--real=<season id>] [--keep]
//
//   --shots   pictures at 412 x 760 of Characters, two people's cards, an episode's page and Tonight. With --real, of a season on this copy too, as the copy's first admin at the mark they're at
//             (its results up to there counted as accepted for as long as it looks, then put back). The watch along of Episode 4 too, and with --other=<season id>:<episode> another show's.
//
// Needs the dev server on BASE running this checkout with no bot, and the same database (refuses one that isn't on this PC). Cleans up after itself.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open } = require("./browser");
const fixture = require("./story-fixture");
const Rulebooks = require("../../db/rulebooks.js");

const opt = (k, d = null) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
let failures = 0;
const check = (ok, what, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `  ${String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 900)}`}`);
  if (!ok) failures++;
};
const GONE = ["patientSaved", "medicalMistake", "characterInDangerSurvives", "secretDiscovered", "friendshipBegins", "argument"];
const GONE_WORDS = /Saved a patient|medical mistake|in danger and survived|Discovered a secret|Began a friendship|in an argument/i;
const none = (x) => { const s = JSON.stringify(x); return !GONE.some((g) => s.includes(`"${g}"`)) && !GONE_WORDS.test(s); };
const LINEUP = { spec: 1, span: { from: 1, to: null }, ...require("../../src/lib/game/start-gallery/bases.json").bases.find((b) => b.id === "few").spec };

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const fx = await fixture.up(pool, { old: true });
  const S = `/api/seasons/${fx.seasonId}`;
  const mark = (who, n) => q("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [fx.users[who], fx.seasonId, n]);
  const undo = [];
  try {
    const as = Object.fromEntries(await Promise.all(fixture.PEOPLE.map(async (who) => [who, await api({ user: fixture.username(who), pass: fixture.PASSWORD })])));
    await mark("ada", 2);
    await mark("rose", 3);
    const reads = async (who, n) => {
      const get = async (u) => { const r = await as[who].call("GET", `${S}${u}`); if (r.status !== 200) check(false, `${who} reads ${u}`, r); return r.body; };
      const c = `couch=${fx.couchId}`;
      return { stats: await get(`/stats?${c}`), every: await get(`/every-stat?${c}`), record: await get(`/record?${c}`), shapes: await get(`/record/${n}`), results: await get(`/results/${n}?${c}`), episodes: await get(`/episodes?${c}`) };
    };
    // ---------- what's gone ----------
    const [book] = await q("SELECT r.id, r.blocks, r.compiled FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id WHERE ss.id = $1", [fx.seasonId]);
    check(GONE.every((g) => book.compiled.events.some((e) => e.id === g) && book.blocks.customMoments.some((m) => m.id === g)), "what our AI once said is stored, all of it");
    const ada = await reads("ada", 2);
    const rose = await reads("rose", 3);
    for (const [k, v] of Object.entries(ada)) check(none(v), `nothing of it in ${k}`, v);
    check(rose.stats.cast.find((c) => c.name === "Nora Vane").out === 3 && rose.stats.cast.filter((c) => c.events.some((e) => e[1] === "gotTogether")).length === 2, "what every recap says is: Nora's gone, two are together", rose.stats.cast.map((c) => [c.name, c.out, c.events]));
    check(ada.stats.cast.find((c) => c.name === "Nora Vane").out === null && !/Nora takes|letter in her locker|Written Out"[^}]*3/.test(JSON.stringify(ada.every)), "and Ada, at Episode 2, isn't told Nora goes");
    const format = (await Rulebooks.seasonResearchRulebook(pool, fx.seasonId, { formatId: "made-zt-st-clinic" })).format;
    const keys = format.data.research.checklist.map((f) => f.key);
    check(keys.includes("gotTogether") && keys.includes("brokeUp") && !keys.some((k) => GONE.includes(k)) && none(format.data.research), "our bot's asked who left, who got together and who broke up, and none of the rest", keys);
    const start = await as.ada.call("GET", `${S}/start?couch=${fx.couchId}`);
    check(start.status === 200 && none(start.body) && !start.body.games.some((g) => g.key === "weeklyLineup" && g.fits), "nothing to start a game on, and no lineup of what its people did", start.body.games ?? start);

    const { tiebreakQuestions } = require("../../db/bot-research.js");
    await q("UPDATE season_decisions SET fact_status = 'disputed' WHERE season_id = $1 AND event_type = 'argument' AND episode_number = 1", [fx.seasonId]);
    if (tiebreakQuestions) check(!(await tiebreakQuestions(pool, fx.seasonId)).length, "a split over one of them isn't a question for our bot");

    // ---------- told in words, as far as each has seen ----------
    const words = (r, name) => r.every.story.told.filter((t) => t.who.includes(r.every.people.findIndex((p) => p.name === name))).map((t) => [t.ep, t.words]);
    check(words(ada, "Turner Case").length === 1 && /stuck in the lift.*holding hands/.test(words(ada, "Turner Case")[0][1]), "Turner: the sentence that names him, with the one that leans on it", words(ada, "Turner Case"));
    check(ada.every.story.told.every((t) => t.ep <= 2) && rose.every.story.told.some((t) => t.ep === 3) && rose.every.story.told.every((t) => t.ep <= 3), "Ada's stop at Episode 2, Rose's at 3");
    check(!/ZT AHEAD/.test(JSON.stringify([ada, rose])), "nothing of an episode nobody's seen");

    // ---------- a person's own ----------
    const own = await as.ada.call("GET", `${S}/scoring`);
    if (own.status === 200 && own.body.editable) {
      const r = await as.ada.call("POST", `${S}/scoring`, { add: [{ label: "Argued", counted: "eachTime", points: 1 }] });
      check(r.status === 200 && JSON.stringify(r.body).includes('"Argued"') && none(r.body), "a moment somebody adds by hand is there, beside none of ours", r);
      const [after] = await q("SELECT blocks, compiled FROM rulebooks WHERE id = $1", [book.id]);
      check(GONE.every((g) => after.blocks.customMoments.some((m) => m.id === g)) && after.compiled.events.some((e) => e.id === "argued") && !after.compiled.events.some((e) => GONE.includes(e.id)), "saving it keeps what was said and compiles none of it", after.compiled.events.map((e) => e.id));
      const back = await as.ada.call("POST", `${S}/scoring`, { remove: ["argued"] });
      check(back.status === 200 && !JSON.stringify(back.body).includes('"Argued"'), "and taken out again", back);
    } else check(false, "Ada, who made it, can change its scoring", own);

    // ---------- a game made before ----------
    const made = await as.ada.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: LINEUP, name: "ZT Old rules", tell: false });
    check(made.status === 200 && made.body.leagueId, "a game scored by what its people do, made by its rules", made);
    if (made.body.leagueId) {
      const L = made.body.leagueId;
      const stateOf = async () => (await q("SELECT state FROM leagues WHERE id = $1", [L]))[0].state;
      const st = await stateOf();
      check(!st.settings.rulebook.data.events.some((e) => GONE.includes(e.id)), "started now, it has none of them", st.settings.rulebook.data.events.map((e) => e.id));
      // As it was made before today: its own copy of the rules whole.
      st.settings.rulebook = { ...st.settings.rulebook, version: 1, data: book.compiled };
      await q("UPDATE leagues SET state = $2 WHERE id = $1", [L, JSON.stringify(st)]);
      await Rulebooks.syncLeagueRow(pool, L);
      const kept = (await stateOf()).settings.rulebook;
      check(GONE.every((g) => kept.data.events.some((e) => e.id === g)) && kept.version > 1, "one made before keeps every one of them, through a newer version of the show's rules", [kept.version, kept.data.events.map((e) => e.id)]);
      const theirs = await Rulebooks.rulebookForLeague(pool, { leagueId: L, settings: (await stateOf()).settings });
      check(GONE.every((g) => theirs.compiled.events.some((e) => e.id === g)), "and its own pages read them whole");
      await mark("ada", 2);
      const again = await reads("ada", 2);
      check(none({ stats: again.stats, every: { ...again.every, games: [] }, record: { ...again.record, game: null } }), "the show's own pages still have none, with that game on them");
      await q("DELETE FROM leagues WHERE id = $1", [L]);
      await mark("ada", 2);
    }

    // ---------- counted by whoever watches ----------
    {
      const C = (who, n, o = {}) => as[who].call("POST", `${S}/counts?couch=${fx.couchId}`, { episode: 2, what: "patientSaved", who: "Ellie Rudd", n, ...o });
      const read = async (who) => (await as[who].call("GET", `${S}/counts?couch=${fx.couchId}`)).body;
      const first = await read("ada");
      check(first.watch?.length === 3 && first.watch[0].label === "Saved a patient" && !first.couch.length && !first.mine.length, "three things to count, out of what our AI once thought of, and all of them blank", first);
      await mark("rose", 2);
      await mark("mo", 2);
      await C("ada", 2);
      check((await read("rose")).couch.some((c) => c[2] === "Ellie Rudd" && c[3] === 2), "one person's count is the couch's, till somebody else counts");
      await C("rose", 9);
      await C("mo", 3);
      check((await read("ada")).couch.find((c) => c[2] === "Ellie Rudd")?.[3] === 3, "three people's: the middle one, so nobody runs it up", (await read("ada")).couch);
      await C("mo", 0);
      check((await read("ada")).couch.find((c) => c[2] === "Ellie Rudd")?.[3] === 2, "taken back, it's as if Mo never counted: the middle of two is the lower");
      check((await C("ada", 1, { what: "argument" })).status === 400 && (await C("ada", 100)).status === 400 && (await C("ada", 1, { who: "Nobody" })).status === 404 && (await C("ada", 1, { episode: 7 })).status === 409, "nothing that isn't counted here, no silly number, nobody else, and no episode that isn't out");
      check((await as.lee.call("GET", `${S}/counts?couch=${fx.couchId}`)).status === 403 || (await as.lee.call("GET", `${S}/counts?couch=${fx.couchId}`)).status === 404, "somebody off the couch can't read it");
      await mark("rose", 4);
      await C("rose", 5, { episode: 4 });
      await C("ada", 1, { episode: 3 });
      const ahead = await read("ada");
      check(ahead.mine.some((m) => m[0] === 3) && !ahead.couch.some((c) => c[0] > 2) && ahead.mine.every((m) => m[0] <= 3), "of an episode she hasn't seen, Ada has her own and nobody else's", ahead);
      const st = await reads("ada", 2);
      check(none(st), "and no count is in the stats, or anywhere our AI's are");
      await q("DELETE FROM story_counts WHERE season_id = $1", [fx.seasonId]);
      await mark("rose", 3);
      await mark("mo", 0);
    }

    // ---------- the pictures ----------
    const OUT = opt("shots");
    if (OUT) {
      fs.mkdirSync(OUT, { recursive: true });
      const look = async (cookie, seasonId, tag, people, ep) => {
        const p = await open({ ...(cookie ? {} : { user: fixture.username("rose"), pass: fixture.PASSWORD }), width: 412, height: 760, dark: true });
        try {
          if (cookie) await p.page.context().addCookies([{ name: "better-auth.session_token", value: cookie, url: process.env.BASE }]);
          p.page.on("console", (m) => m.type() === "error" && !/favicon|DevTools|net::ERR/.test(m.text()) && console.log("console:", m.text().slice(0, 300)));
          const go = async (to) => { await p.page.goto(`${process.env.BASE}/show/${seasonId}/${to}`, { waitUntil: "load" }); await p.quiet(900, 40000); await p.page.waitForTimeout(900); };
          const shot = (name, full) => p.page.screenshot({ path: path.join(OUT, `${tag}-${name}.png`), fullPage: !!full });
          await go("cast");
          await p.page.locator("[data-characters]").waitFor({ timeout: 60000 });
          await p.page.waitForTimeout(1500);
          await shot("characters");
          await shot("characters-whole", true);
          check(!/Nobody has these|As a table|Find a stat/.test(await p.page.innerText("body")), `${tag}: Characters has no page of stats`);
          for (const who of people) {
            await go(`cast?who=${encodeURIComponent(who)}`);
            await shot(`card-${who.split(" ").pop().toLowerCase()}`);
          }
          await go(`episodes?page=ep${ep}`);
          await p.page.waitForTimeout(1500);
          await shot("episode");
          await shot("episode-whole", true);
          await go("tonight");
          await p.page.locator("[data-season-strip]").first().waitFor({ timeout: 60000 });
          await p.page.waitForTimeout(1500);
          await shot("tonight");
          await shot("tonight-whole", true);
        } finally {
          await p.close();
        }
      };
      await look(null, fx.seasonId, "clinic", ["Turner Case", "Nora Vane", "The Porter"], 3);
      // The watch along of Episode 4: with no game of it, only the characters' door; with "What happens next?", its own beside it.
      const along = async (o, to, name, doors) => {
        const p = await open({ width: 412, height: 760, dark: true, ...o });
        try {
          if (o.cookie) await p.page.context().addCookies([{ name: "better-auth.session_token", value: o.cookie, url: process.env.BASE }]);
          await p.page.goto(`${process.env.BASE}${to}`, { waitUntil: "load" });
          const start = p.page.locator("[data-start]").first();
          if (await start.waitFor({ timeout: 30000 }).then(() => true, () => false)) await start.click();
          await p.page.locator("form[data-watch-bar]").waitFor({ timeout: 40000 });
          await p.quiet(900, 30000);
          await p.page.waitForTimeout(2500);
          await p.page.screenshot({ path: path.join(OUT, `${name}.png`) });
          const pill = await p.page.locator("[data-score-it]").count();
          const said = pill ? await p.page.evaluate(() => { const s = document.querySelector("[data-score-next] span"); return s ? [s.textContent, s.offsetWidth <= s.parentElement.clientWidth] : null; }) : null;
          const text = (await p.page.locator("[data-watch-along], [data-layer], [role=dialog]").first().innerText().catch(() => "")) || (await p.page.innerText("body"));
          if (doors) check(!/Not scored/i.test(text) && !pill, `${name}: nothing says it isn't scored, and no button to score it`, text.slice(0, 500));
          else check(!said || said[1], `${name}: the yellow button's words are whole`, said);
          console.log(name, "pill:", said);
        } finally {
          await p.close();
        }
      };
      const rose = { user: fixture.username("rose"), pass: fixture.PASSWORD };
      await along(rose, `/show/${fx.seasonId}/tonight?page=watch&ep=4`, "clinic-watch", true);
      const SEE = { spec: 1, span: { from: 4, to: null }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "What happens next?", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1 }] };
      const game = await as.rose.call("POST", `${S}/start?couch=${fx.couchId}`, { spec: SEE, name: "What’ll happen?", tell: false });
      check(game.status === 200, "Rose starts What happens next? from Episode 4", game);
      const five = (await as.rose.call("GET", `${S}/story?league=${game.body.leagueId}&episode=4`)).body.items ?? [];
      await as.rose.call("POST", `${S}/answers?league=${game.body.leagueId}`, { episode: 4, answers: { see: Object.fromEntries(five.map((x, i) => [x.id, i % 2 ? "no" : "yes"])) } });
      await along(rose, `/show/${fx.seasonId}/tonight?page=watch&ep=4`, "clinic-watch-game", true);
      const real = opt("real");
      if (real) {
        const [who] = await q(`SELECT u.id, f.seen_through AS seen FROM "user" u JOIN show_follows f ON f.user_id = u.id AND f.season_id = $1 WHERE u.role = 'admin' ORDER BY u."createdAt" LIMIT 1`, [real]);
        const token = crypto.randomBytes(24).toString("base64url");
        const sid = crypto.randomUUID();
        await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [sid, token, who.id]);
        undo.push(() => q("DELETE FROM session WHERE id = $1", [sid]));
        const moved = (await q("UPDATE season_decisions SET status = 'accepted' WHERE season_id = $1 AND episode_number <= $2 AND status = 'pending' RETURNING id", [real, who.seen])).map((r) => r.id);
        undo.push(() => q("UPDATE season_decisions SET status = 'pending' WHERE id = ANY($1::uuid[])", [moved]));
        console.log(`real season: at Episode ${who.seen}, ${moved.length} results counted for the look`);
        const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
        // (Another show's, for the yellow button it does have: --other=<season id>:<episode>.)
        const [other, ep] = (opt("other") ?? "").split(":");
        if (other) for (const width of [412, 320]) await along({ cookie, width }, `/show/${other}/tonight?page=watch&ep=${ep}`, `other-watch-${width}`, false);
        await look(cookie, real, "real", (opt("people") ?? "").split(",").filter(Boolean), who.seen);
      }
    }

    // ---------- nothing past the mark, by any road ----------
    const before = await reads("ada", 2);
    await q("UPDATE season_episodes SET summary = NULL, headline = NULL WHERE season_id = $1 AND number > 2", [fx.seasonId]);
    await q("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > 2", [fx.seasonId]);
    const after = await reads("ada", 2);
    const paths = (a, b, at = "") => (JSON.stringify(a) === JSON.stringify(b) ? [] : !a || !b || typeof a !== "object" || typeof b !== "object" ? [at] : [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => paths(a[k], b[k], `${at}.${k}`)));
    // (The table says "as far as you've watched" only while there's more in: that there is, never what.)
    for (const k of Object.keys(before)) check(!paths(before[k], after[k]).filter((x) => x !== ".table.through").length, `${k}: the same to the letter with everything after her mark gone`, paths(before[k], after[k]));
  } finally {
    for (const u of undo.reverse()) await u().catch((e) => { failures++; console.error("couldn't put back:", e.message); });
    if (!process.argv.includes("--keep")) await fixture.down(pool);
    await pool.end();
  }
  console.log(failures ? `${failures} failed` : "all passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
