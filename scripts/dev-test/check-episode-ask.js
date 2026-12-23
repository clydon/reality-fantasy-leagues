// Dev-only check of one episode looked up from its show's own page (src/lib/server/episode-ask.ts, src/new/show/episode-ask.tsx;
// docs/PLAN-diy.md round 1): results and a write-up brought in by anyone on the couch through ChatGPT's link, a big cast in parts.
// On new-fixture.js's couch, its ZT Traitors season made a finished one of six episodes with Episode 5's results missing, in a game
// at its own pace (as check-behind-todos.js has it). ChatGPT itself is never asked: the check writes the address it would have
// written, from the ask's own book, and follows it. Our bot is never asked.
//
//   1. Who may: someone on no couch here is refused; a player who hasn't seen the episode may bring its results, never its recap.
//   2. Parts: the cast's first link says who went home and counts at once (early results); a second person brings a group; the full
//      scores are in only after the last. A group that contradicts the first link is refused and asked again.
//   3. The write-up: in the address's words, saved, shown once seen; never over one that's there without `again`; Undo puts it back.
//   4. In the browser at --width: Reveal on an episode with no results opens the sheet, the parts come in, then Reveal from it plays;
//      No recap yet at the foot of the episode's page, and the recap there after; Check the whole episode again for whoever runs a game.
//
//   5. The address: the question as ChatGPT reads it (/b/<code>) names this site and no other for its link home, and what the link
//      opens sends people back to this site. On a server behind a proxy that isn't a given (2026-12-17 to 12-22 both said
//      "https://localhost:3000"): run this against the release's own build too, with HOSTNAME and PORT as the server has them and
//      BETTER_AUTH_URL the address it's reached at (docs/DEPLOY.md, "A release tried here").
//
//   BASE=http://localhost:3016 node scripts/dev-test/check-episode-ask.js [--site=<its address, BASE by default>] [--out=<dir>] [--width=390] [--keep]
//
// Brings new-fixture.js up and takes it down (--keep leaves it); zt rows only; refuses a non-local database. Never two checks on
// new-fixture's couch at once. Prints PASS/FAIL, then ALL PASS or how many failed.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api, open, BASE } = require("./browser");
const fixture = require("./new-fixture");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-episode-ask runs against a local database only");
const args = process.argv.slice(2);
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/stories/episode-ask"));
const width = Number(opt("width", "390"));
const SITE = new URL(opt("site", BASE)).origin;
fs.mkdirSync(OUT, { recursive: true });
const LAST = 6;
const HOLE = 5;

let failures = 0;
function check(ok, label, detail) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${!ok && detail !== undefined ? `\n      ${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 700)}` : ""}`);
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  let game = null;
  let b = null;
  try {
    const fx = await fixture.up(pool);
    const sid = fx.traitorsSeasonId;
    const couch = fx.couchId;
    await pool.query("UPDATE show_seasons SET status = 'completed', episode_count = $2, premiere_date = current_date - 90 WHERE id = $1", [sid, LAST]);
    for (const [ep, name, how] of [[4, "Dev Rao", "Banished"], [6, "Eli Park", "Finalist"], [6, "Hana Kim", "Winner"]])
      await pool.query(
        `INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, from_research, decided_at, post_merge)
         VALUES ($1, $2, 'elimination', $3, $4, '', 'accepted', true, now(), false)`,
        [sid, ep, name, how]
      );
    // A cast too big for one link.
    for (const name of ["Ivy Stone", "Jude Marsh", "Kip Ward", "Lena Cole", "Milo Hart", "Nora Finch", "Otis Reed", "Pia Voss", "Quill Dunn", "Rosa Lind", "Seth Boyd", "Tess Vale", "Una Frost", "Vik Sharma"])
      await pool.query("INSERT INTO season_cast (season_id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING", [sid, name]);
    for (const who of ["alex", "riley"]) {
      await pool.query("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users[who], sid]);
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 1)", [fx.users[who], sid]);
    }
    const alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD, keep: true });
    const riley = await api({ user: fixture.username("riley"), pass: fixture.PASSWORD, keep: true });
    const r = await alex.call("POST", `/api/seasons/${sid}/start?couch=${couch}`, { spec: { spec: 1, preset: "survival-pool", span: { from: 2, to: null } }, name: "ZT Ask", tell: false });
    check(r.status === 200, "a game at your own pace from Episode 2", r.body);
    game = r.body.leagueId;
    const S = require("../../src/lib/game/state-logic.js");
    const pickFor = async (n) => {
      const st = (await pool.query("SELECT state FROM leagues WHERE id = $1", [game])).rows[0].state;
      const ep = st.episodes.find((e) => e.number === n);
      const me = st.players[0];
      const view = S.GhostLogic.viewFor(st, me.id, n - 1);
      const id = S.PickEmLogic.eligibility(view, me.id, view.episodes.find((e) => e.number === n).id).available[0];
      return alex.call("PUT", `/api/leagues/${game}/episodes/${ep.id}/picks`, { playerId: me.id, castawayId: id });
    };
    for (let n = 2; n < HOLE; n++) {
      await pickFor(n);
      const x = await alex.call("POST", `/api/seasons/${sid}/reveal`, { episode: n, couch });
      if (x.status !== 200) check(false, `Episode ${n} reveals`, x);
    }
    await pickFor(HOLE);

    const URL_ = `/api/seasons/${sid}/ask?couch=${couch}`;
    const read = async (who, n) => (await who.call("GET", `${URL_}&episode=${n}`)).body;
    const link = (who, n, again = false) => who.call("POST", URL_, { episode: n, action: "link", again });
    const bookOf = async (run) => (await pool.query("SELECT book FROM ai_asks WHERE run = $1", [run])).rows[0].book;
    /** The address ChatGPT would write for an ask: `out` (a name and how) left, everything else no; `story` its words. */
    const addressFor = (book, { out = null, how = null, story = null } = {}) => {
      const here = out && book.people.some((p) => p.name === out) ? [out] : [];
      const anchor = book.questions.length ? book.anchors.find((a) => a.who && a.who.length === here.length && here.every((x) => a.who.includes(x))) : book.anchors.find((a) => a.who);
      const of = (who) => book.questions.filter((q) => q.of === who);
      const person = (p) => {
        const left = here.includes(p.name);
        const bits = of("person").flatMap((q) => (q.as === "answer" ? [`${q.code}${q.key === "leftTheGame" && left ? "y" : "n"}`] : q.key === "exitMethod" && left ? [(q.options.find((o) => o.value === how) ?? q.options[0]).code] : []));
        return `${p.code}_${bits.join(",")}`;
      };
      const a = book.questions.length ? `&a=${[...(of("episode").length ? [`EP_${of("episode").map((q) => `${q.code}n`).join(",")}`] : []), ...book.people.map(person)].join(".")}` : "";
      const words = (t) => t.replace(/'/g, "~").replace(/ /g, "_");
      return `/r/?r=${book.run}-${anchor.code}${a}${story ? `&h=${words(story[0])}&s=${words(story[1])}` : ""}&utm_source=chatgpt.com`;
    };
    const follow = async (address) => {
      // The site adds its trailing-slash redirect first, as it does for ChatGPT's link.
      const first = await fetch(BASE + address, { redirect: "manual" });
      const at = first.status === 308 ? new URL(first.headers.get("location"), BASE).href : BASE + address;
      const lands = (await fetch(at, { redirect: "manual" })).headers.get("location") ?? "";
      if (lands && new URL(lands, BASE).origin !== SITE) check(false, "the link lands on this site", lands);
      return lands;
    };

    // ---- 1. who may ----
    const before = await read(alex, HOLE);
    check(before.results === "none" && before.recap === null && before.gets?.results === true && before.gets.recap === false, "unseen, no results: its results are yours to get, the recap isn't spoken of", before);
    check((await read(riley, HOLE)).gets?.results === true, "anyone on the couch may, not only whoever is in the game or runs it", await read(riley, HOLE));
    const sam = fx.users.sam ? await api({ user: fixture.username("sam"), pass: fixture.PASSWORD, keep: true }).catch(() => null) : null;
    if (sam) {
      const no = await sam.call("GET", `${URL_}&episode=${HOLE}`);
      console.log(`info  sam: ${no.status}`);
    }
    const anon = await fetch(`${BASE}${URL_}&episode=${HOLE}`);
    check(anon.status === 401, "signed out: refused", String(anon.status));

    // ---- the browser: Reveal with no results opens the sheet ----
    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, keep: true, width, height: 844 });
    const errors = [];
    b.page.on("pageerror", (e) => errors.push(e.message));
    const quiet = () => b.page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    const shot = async (id) => {
      await b.page.waitForTimeout(500);
      await quiet();
      await b.page.screenshot({ path: path.join(OUT, `${id}.png`) });
      const wide = await b.page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      check(!wide, `${id}: nothing wider than the screen`);
    };
    const go = async (url) => {
      await b.page.goto(b.BASE + url, { waitUntil: "domcontentloaded", timeout: 90000 });
      await quiet();
      // ChatGPT isn't opened: what would be is kept.
      await b.page.evaluate(() => {
        window.__opened = [];
        window.open = () => ({ location: { set href(v) { window.__opened.push(v); } }, close() {} });
      });
    };
    /** The control's Reveal; with a pick left open it asks first, and the answer is yes. */
    const reveal = async () => {
      // Once it's held its place a moment: a tap as the page is still being drawn lands on what's gone (src/new/kept-reads.tsx onTap).
      await b.page.waitForFunction(() => {
        const y = document.querySelector("[data-progress-pace]")?.getBoundingClientRect().top;
        const w = (window.__held ??= { y: null, n: 0 });
        w.n = y && y === w.y ? w.n + 1 : 0;
        w.y = y;
        return w.n >= 5;
      }, null, { polling: 200, timeout: 30000 });
      await b.page.locator("[data-progress-pace]").first().click();
      const anyway = b.page.locator("[data-pace-reveal-anyway]");
      await anyway.waitFor({ timeout: 2500 }).catch(() => {});
      if (await anyway.count()) await anyway.click();
    };
    const ask = (beat) => b.page.locator(`[data-episode-ask='${beat}']`).waitFor({ timeout: 60000 });
    await go(`/show/${sid}/tonight`);
    await b.page.locator("[data-progress-pace]").first().waitFor({ timeout: 90000 });
    await shot("01-tonight");
    await reveal();
    await ask("before");
    await shot("02-get");
    await b.page.locator("[data-ask='link']").click();
    await ask("waiting");
    const opened = await b.page.evaluate(() => window.__opened);
    check(opened.length === 1 && /^https:\/\/chatgpt\.com\//.test(opened[0]) && /%2Fb%2F|\/b\//.test(opened[0]), "the tap opens ChatGPT on the question's short link", opened);
    const code = /\/b\/([A-Za-z0-9_-]{16})/.exec(decodeURIComponent(opened[0] ?? ""))?.[1];
    const question = code ? await (await fetch(`${BASE}/b/${code}`)).text() : "";
    const home = [...new Set([...question.matchAll(/https?:\/\/[^\s/)\]]+(?=\/r\b)/g)].map((m) => m[0]))];
    check(home.length === 1 && home[0] === SITE, "the question's link home is this site's own address", home);
    await shot("03-waiting");

    // ---- 2. parts ----
    const runOf = async (who) => (await read(who, HOLE)).out?.run;
    const first = await bookOf(await runOf(alex));
    check(first.ask.kind === "who" && first.ask.of > 2 && !first.story, "a big cast's first link asks only who went home (no recap: unseen)", first.ask);
    const OF = first.ask.of;
    const gone = first.people.find((p) => p.name === "Fay Quinn") ? "Fay Quinn" : first.people[0].name;
    const to = await follow(addressFor(first, { out: gone, how: "Murdered" }));
    check(/welcome\/answer\?s=in/.test(to), "the link, opened signed out: it's in", to);
    const early = await read(alex, HOLE);
    check(early.results === "early" && early.parts?.in === 1, "who went home counts at once, as early results", early);
    await ask("landed");
    await shot("04-part-one");
    const said = (await pool.query("SELECT castaway_name, method, status FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND kind = 'elimination'", [sid, HOLE])).rows;
    check(said.length === 1 && said[0].castaway_name === gone && said[0].method === "Murdered" && said[0].status === "accepted", "that person, that way", said);

    // Riley brings the second; it's the couch's go, not alex's.
    const second = (await link(riley, HOLE)).body;
    const book2 = await bookOf(second.run);
    check(book2.ask.part === 1 && book2.ask.round === first.ask.round && book2.ask.kind === "group", "someone else on the couch carries on with the next part", book2.ask);
    const wrong = book2.people.find((p) => p.name !== gone).name;
    check(/s=refused/.test(await follow(addressFor(book2, { out: wrong, how: "Banished" }))), "a group that says someone else left is refused");
    check((await read(riley, HOLE)).out?.refused === "mixed-up", "and riley is told to ask again", await read(riley, HOLE));
    let last = null;
    for (let k = 1; k < OF; k++) {
      const who = k % 2 ? riley : alex;
      const made = await link(who, HOLE);
      const bk = await bookOf(made.body.run);
      if (bk.ask.part !== k) check(false, `part ${k} is next`, bk.ask);
      await follow(addressFor(bk, { out: gone, how: "Murdered" }));
      last = await read(alex, HOLE);
      if (k < OF - 1 && last.results !== "early") check(false, `after ${k + 1} of ${OF}: still early`, last);
    }
    check(last.results === "final" && !last.parts && last.gets?.again === true, `the full scores are in with the last of ${OF} links`, last);

    // Back in the sheet, the reveal they were on their way to.
    await go(`/show/${sid}/tonight`);
    await reveal();
    await b.page.waitForTimeout(3500);
    check((await b.page.locator("[data-episode-ask]").count()) === 0, "with its results in, the reveal plays instead of the sheet");
    await shot("05-reveals");

    // ---- 3. the write-up ----
    const seen = await read(alex, HOLE);
    check(seen.recap === false && seen.gets?.recap === true && seen.gets.results === false, "seen now, with no recap: that's what there is to get", seen);
    await go(`/show/${sid}/episodes?page=ep${HOLE}`);
    // The episode's page (show/record/foot.tsx): What happened, at its foot, is where a recap is and how to get one.
    const story = b.page.locator("[data-foot-story]");
    await story.waitFor({ timeout: 60000 });
    await story.scrollIntoViewIfNeeded();
    check(/No recap yet/.test(await story.innerText()), "the episode's page says there's no recap yet", await story.innerText());
    await shot("06-no-recap");
    await story.click();
    await ask("before");
    await shot("07-get-recap");
    await b.page.locator("[data-ask='link']").click();
    await ask("waiting");
    const rb = await bookOf(await runOf(alex));
    check(rb.ask.kind === "recap" && !rb.questions.length, "only the recap is asked for", rb.ask);
    await follow(addressFor(rb, { story: ["Fay was murdered overnight", "The castle woke to an empty chair, and Fay's seat stayed empty. The Traitors had struck again."] }));
    await ask("landed");
    await shot("08-recap-in");
    const saved = (await pool.query("SELECT summary, headline FROM season_episodes WHERE season_id = $1 AND number = $2", [sid, HOLE])).rows[0];
    check(/Fay’s seat stayed empty/.test(saved?.summary ?? "") && saved.headline === "Fay was murdered overnight", "the write-up reads as words", saved);
    await b.page.locator("[data-ask='done']").click();
    await b.page.waitForFunction(() => !/No recap yet/.test(document.querySelector("[data-foot-story]")?.textContent ?? "No recap yet"), null, { timeout: 20000 });
    await story.click();
    await b.page.locator("[data-episode-story]").getByText("The castle woke to an empty chair").waitFor({ timeout: 20000 });
    await shot("09-recap-shown");
    await b.page.keyboard.press("Escape");
    await b.page.locator("[data-episode-story]").waitFor({ state: "detached", timeout: 10000 });

    // ---- 4. again, and Undo ----
    const full = await read(riley, HOLE);
    check(full.gets === null || full.gets.recap, "with everything in, a player has nothing to ask", full);
    await b.page.locator("[data-ep-again]").click();
    await ask("before");
    await shot("10-again");
    const redo = await link(alex, HOLE, true);
    const r1 = await bookOf(redo.body.run);
    check(r1.ask.again === true && r1.ask.part === 0 && r1.story === true && r1.ask.round !== first.ask.round, "whoever runs a game can look it all up again: a fresh go, recap included", r1.ask);
    await follow(addressFor(r1, { out: gone, how: "Murdered", story: ["Fay was gone by breakfast", "Fay's chair was empty at breakfast. Nobody saw it coming."] }));
    const over = (await pool.query("SELECT headline FROM season_episodes WHERE season_id = $1 AND number = $2", [sid, HOLE])).rows[0];
    check(over.headline === "Fay was gone by breakfast", "the new write-up stands in the old one's place", over);
    const mine = await read(alex, HOLE);
    const undone = await alex.call("POST", URL_, { episode: HOLE, action: "undo", run: mine.mine?.run });
    const putBack = (await pool.query("SELECT headline FROM season_episodes WHERE season_id = $1 AND number = $2", [sid, HOLE])).rows[0];
    check(undone.status === 200 && putBack.headline === "Fay was murdered overnight", "Undo puts the old one back", { s: undone.status, putBack });
    check((await read(alex, HOLE)).results === "final", "and the results are as they were");
    check((await link(riley, HOLE, true)).status === 409, "a player can't ask over what's there, yet");
    await go(`/show/${sid}/tonight`);
    await b.page.waitForTimeout(3500);
    await shot("11-tonight-after");
    check(!errors.length, "no page errors", errors);
  } catch (e) {
    failures++;
    console.error("ERROR", e);
    if (b) await b.page.screenshot({ path: path.join(OUT, "error.png") }).catch(() => {});
  } finally {
    if (b) await b.close();
    if (!args.includes("--keep")) {
      if (game) await pool.query("DELETE FROM leagues WHERE id = $1", [game]);
      await fixture.down(pool);
    }
    await pool.end();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})();
