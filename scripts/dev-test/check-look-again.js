// Dev-only check of an episode looked up again (docs/design-round/look-again-shape.md; the user, 2026-12-15: "we build it so we can
// properly include or exclude or changes things"): the new answer changes nothing by itself, its differences are shown from the show's
// own page, and only what's chosen goes in, comes out or changes; Undo puts it all back.
// On new-fixture.js's couch, its ZT Traitors season (a big cast, so five links a go). ChatGPT is never asked: the check writes the
// address it would have written, from the ask's own book, and follows it.
//
//   1. A first lookup fills Episode 5: someone murdered, two shields, a seer.
//   2. Looked up again by an admin: the same person banished instead, one shield on somebody else, the other not spoken of, and one link
//      that contradicts itself about who left. Nothing changes as the links come in.
//   3. The comparison: differs, missed, wrong, not mentioned, and the contradiction for the person to decide; the write-up beside the old.
//   4. In the browser at --width: the last link opens it, a row unticked, Correct; what's in is what was chosen; Undo. Then again, with
//      Keep it all as it was; and an answer with nothing new.
//   5. Someone who isn't an admin can't compare, and their first lookup still counts at once.
//
//   BASE=http://localhost:3025 node scripts/dev-test/check-look-again.js [--out=<dir>] [--width=390] [--keep]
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
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-look-again runs against a local database only");
const args = process.argv.slice(2);
const opt = (n, d) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const OUT = path.resolve(opt("out", ".ui-atlas/stories/look-again"));
const width = Number(opt("width", "390"));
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
    // A cast too big for one link. --dress: a real season's people and their photos instead (the local database's The Traitors US 5; what
    // they do is made up), for judging the faces.
    const real = args.includes("--dress") ? (await pool.query("SELECT c.name, c.photo_url FROM season_cast c JOIN show_seasons ss ON ss.id = c.season_id JOIN shows s ON s.id = ss.show_id WHERE s.slug = 'the-traitors-us' AND c.photo_url IS NOT NULL ORDER BY c.sort_order LIMIT 14")).rows : [];
    const added = real.length ? real.map((x) => x.name) : ["Ivy Stone", "Jude Marsh", "Kip Ward", "Lena Cole", "Milo Hart", "Nora Finch", "Otis Reed", "Pia Voss", "Quill Dunn", "Rosa Lind", "Seth Boyd", "Tess Vale", "Una Frost", "Vik Sharma"];
    for (const name of added)
      await pool.query("INSERT INTO season_cast (season_id, name, photo_url) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [sid, name, real.find((x) => x.name === name)?.photo_url ?? null]);
    for (const who of ["alex", "riley"]) {
      await pool.query("DELETE FROM show_follows WHERE user_id = $1 AND season_id = $2", [fx.users[who], sid]);
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 1)", [fx.users[who], sid]);
    }
    let alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    let riley = await api({ user: fixture.username("riley"), pass: fixture.PASSWORD });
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
    /** The address ChatGPT would write: `out` { name: how } left, `yes` { key: [names] } said yes, `mute` { key: [names] } couldn't tell,
     *  everything else no; `clash`: a name its first half says left and its second half says didn't. */
    const addressFor = (book, { out = {}, yes = {}, mute = {}, clash = null, story = null } = {}) => {
      const here = [...Object.keys(out), ...(clash ? [clash] : [])].filter((x) => book.people.some((p) => p.name === x));
      const anchor = book.anchors.find((a) => a.who && a.who.length === here.length && here.every((x) => a.who.includes(x)));
      const of = (who) => book.questions.filter((q) => q.of === who);
      const person = (p) => {
        const bits = of("person").flatMap((q) =>
          q.key === "leftTheGame" ? [`${q.code}${out[p.name] ? "y" : "n"}`]
          : q.key === "exitMethod" ? (out[p.name] ? [q.options.find((o) => o.value === out[p.name]).code] : [])
          : q.as === "answer" ? [`${q.code}${yes[q.key]?.includes(p.name) ? "y" : mute[q.key]?.includes(p.name) ? "u" : "n"}`] : []
        );
        return `${p.code}_${bits.join(",")}`;
      };
      const a = `&a=${[...(of("episode").length ? [`EP_${of("episode").filter((q) => q.as === "answer").map((q) => `${q.code}n`).join(",")}`] : []), ...book.people.map(person)].join(".")}`;
      const words = (t) => t.replace(/'/g, "~").replace(/ /g, "_");
      return `/r/?r=${book.run}-${anchor.code}${a}${story && book.story ? `&h=${words(story[0])}&s=${words(story[1])}` : ""}&utm_source=chatgpt.com`;
    };
    const follow = async (address) => {
      // The site adds its trailing-slash redirect first, as it does for ChatGPT's link.
      const first = await fetch(BASE + address, { redirect: "manual" });
      const at = first.status === 308 ? new URL(first.headers.get("location"), BASE).href : BASE + address;
      return (await fetch(at, { redirect: "manual" })).headers.get("location") ?? "";
    };

    /** One whole go at the episode by `who`, every link answered `say`. */
    const goAt = async (who, again, say, stop = 0) => {
      let k = 0, of = 1, to = "", books = [];
      do {
        const made = await link(who, HOLE, again && k === 0);
        if (made.status !== 200) { check(false, `link ${k + 1}`, made.body); return { to, of, books }; }
        const bk = await bookOf(made.body.run);
        of = bk.ask.of;
        books.push(bk);
        to = await follow(addressFor(bk, typeof say === "function" ? say(k, bk) : say));
        if (!/s=in/.test(to)) { check(false, `link ${k + 1} of ${of} comes in`, to); return { to, of, books }; }
        k++;
      } while (k < of - stop);
      return { to, of, books };
    };
    const decisions = async () =>
      (await pool.query("SELECT kind, castaway_name AS who, COALESCE(applied->>'method', method) AS how, event_type AS what FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' ORDER BY 1, 2, 3, 4", [sid, HOLE])).rows.map((d) => `${d.kind}:${d.who}:${d.how}:${d.what}`);
    const summary = async () => (await pool.query("SELECT summary FROM season_episodes WHERE season_id = $1 AND number = $2", [sid, HOLE])).rows[0]?.summary ?? null;
    const CHECK = `/api/desk/seasons/${sid}/episodes/${HOLE}/check`;

    // ---- 1. the first lookup ----
    const [A, , B, C, , , , D, GONE] = added;
    const f = (name) => name.split(" ")[0].replace(/[^A-Za-z]/g, "");
    const says2 = (x, y) => new RegExp(`${f(x)} and ${f(y)}`);
    const key = (who, what) => `event|${who.toLowerCase()}|${what}`;
    const first = { out: { [GONE]: "Murdered" }, yes: { wonShield: [A, B] }, story: [`${f(GONE)} was murdered`, `${f(GONE)} was murdered overnight. ${f(A)} and ${f(B)} each left the mission with a shield.`] };
    const one = await goAt(alex, false, first);
    const base = await decisions();
    console.log(`info  ${one.of} links; in: ${base.join(" | ")}`);
    check(base.includes(`elimination:${GONE}:Murdered:`) && base.filter((x) => /shield/i.test(x)).length === 2, "the first lookup counts at once, as before", base);
    const seenIt = await alex.call("POST", `/api/seasons/${sid}/reveal`, { episode: HOLE, couch });
    check(seenIt.status === 200, "revealed", seenIt.body);
    const rec = await bookOf((await link(alex, HOLE)).body.run);
    await follow(`/r/?r=${rec.run}-${rec.anchors.find((x) => x.who).code}&h=${f(GONE)}_was_murdered&s=${f(GONE)}_was_murdered_overnight._${f(A)}_and_${f(B)}_each_left_the_mission_with_a_shield.`);
    check(says2(A, B).test((await summary()) ?? ""), "its write-up too, once seen");
    check((await read(alex, HOLE)).compares === false && (await alex.call("GET", `${CHECK}?again=bot`)).status === 403, "someone who isn't an admin can't compare");

    // ---- 2. looked up again ----
    await pool.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [fx.users.alex]);
    alex = await api({ user: fixture.username("alex"), pass: fixture.PASSWORD });
    check((await read(alex, HOLE)).compares === true, "an admin compares first");
    const second = (k, bk) => ({ out: { [GONE]: "Banished" }, yes: { wonShield: [A, C] }, mute: { wonShield: [A] }, clash: bk.ask.kind === "group" && bk.people.some((p) => p.name === D) ? D : null, story: [`${f(GONE)} was banished`, `${f(GONE)} was banished at the Round Table. ${f(A)} and ${f(C)} each took a shield.`] });
    second.mute = null;
    const says = (k, bk) => { const s = second(k, bk); s.yes = { wonShield: [C] }; s.mute = { wonShield: [A] }; return s; };
    const two = await goAt(alex, true, says, 1);
    check(JSON.stringify(await decisions()) === JSON.stringify(base) && says2(A, B).test(await summary()), "nothing changes as the links come in");
    const mid = await read(alex, HOLE);
    check(mid.parts?.again === true && mid.parts.in === two.of - 1 && !mid.review, "one link to go", mid);

    b = await open({ user: fixture.username("alex"), pass: fixture.PASSWORD, width, height: 844 });
    const errors = [];
    b.page.on("pageerror", (e) => errors.push(e.message));
    const quiet = () => b.page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    const shot = async (id) => {
      await b.page.waitForTimeout(600);
      await quiet();
      await b.page.screenshot({ path: path.join(OUT, `${id}.png`) });
      check(!(await b.page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${id}: nothing wider than the screen`);
    };
    const go = async (url) => {
      await b.page.goto(b.BASE + url, { waitUntil: "domcontentloaded", timeout: 90000 });
      await quiet();
      await b.page.evaluate(() => { window.open = () => ({ location: {}, close() {} }); });
    };
    // (A page that comes ready drawn has its button before it can be pressed: pressed till its sheet is up.)
    const again = async () => {
      for (let i = 0; i < 8 && !(await b.page.locator("[data-episode-ask]").count()); i++) {
        await b.page.locator("[data-ep-again]").click({ timeout: 90000 }).catch(() => {});
        await b.page.locator("[data-episode-ask]").waitFor({ timeout: 4000 }).catch(() => {});
      }
    };
    const ask = (beat) => b.page.locator(`[data-episode-ask='${beat}']`).waitFor({ timeout: 90000 });
    const found = (state = "found") => b.page.locator(`[data-check-state='${state}']`).waitFor({ timeout: 90000 });
    await go(`/show/${sid}/episodes?page=ep${HOLE}`);
    await again();
    await ask("before");
    await shot("01-one-to-go");
    const lastMade = await link(alex, HOLE, false);
    const lastBook = await bookOf(lastMade.body.run);
    check(lastBook.ask.part === two.of - 1 && lastBook.ask.round === two.books[0].ask.round, "opened from anywhere, it carries on the same go", lastBook.ask);
    await follow(addressFor(lastBook, says(0, lastBook)));
    const whole = await read(alex, HOLE);
    check(/^round:/.test(whole.review ?? ""), "the last link in: it waits to be compared", whole);
    check(JSON.stringify(await decisions()) === JSON.stringify(base), "and still nothing has changed");

    // ---- 3. the comparison ----
    const cmp = (await alex.call("GET", `${CHECK}?again=${encodeURIComponent(whole.review)}`)).body;
    const all = (cmp.people ?? []).flatMap((p) => p.moments);
    const at = (who, kind, like = /./) => all.find((m) => m.name === who && m.kind === kind && like.test(`${m.label}${m.eventType}`));
    const told = all.filter((m) => !["ok"].includes(m.mark)).map((m) => `${m.name} ${m.label} ${m.mark}${m.pick ? "+" : ""}`);
    check(at(GONE, "elimination")?.mark === "differs" && at(GONE, "elimination")?.theirMethod === "Banished" && !at(GONE, "elimination").pick, "how Fay left differs, what's in the games standing till somebody says otherwise", told);
    check(at(C, "event", /shield/i)?.mark === "missed" && at(C, "event", /shield/i).pick, "The new shield is missed, ticked", told);
    check(at(B, "event", /shield/i)?.mark === "wrong" && !at(B, "event", /shield/i).pick, "What's only in the old answer: never ticked by itself", told);
    check(at(A, "event", /shield/i)?.mark === "unchecked", "Ivy's isn't spoken of, so it stays", told);
    const d = all.filter((m) => m.clash);
    check(d.length === 1 && d[0].name === D && d[0].mark === "split" && !d[0].pick, "Pia, said both ways, is never ticked by itself", { d, told });
    check(new RegExp(f(B)).test(cmp.recap?.was ?? "") && new RegExp(f(C)).test(cmp.recap?.now ?? ""), "the new write-up beside the old", cmp.recap);

    // ---- 4. in the browser: ChatGPT's link brings them back, straight to it ----
    if (args.includes("--debug")) { b.page.on("request", (r) => /desk|ask\?/.test(r.url()) && console.log("req", r.method(), r.url().slice(-90))); b.page.on("response", (r) => /desk/.test(r.url()) && console.log("res", r.status())); b.page.on("console", (m) => m.type() === "error" && console.log("console", m.text().slice(0, 300))); }
    await go(`/show/${sid}/episodes?get=${HOLE}`);
    if (args.includes("--debug")) for (let i = 0; i < 8; i++) { await b.page.waitForTimeout(1500); console.log(i, await b.page.evaluate(() => [...document.querySelectorAll("[role=dialog]")].map((d) => d.innerText.slice(0, 120)))); }
    await found();
    await shot("02-different");
    const line1 = (k) => b.page.locator(`[data-check-state='found'] [data-line="${k}"]`);
    const ticked = async (k) => (await line1(k).getAttribute("aria-checked")) === "true";
    const crossed = async (k) => (await line1(k).locator("s").count()) === 1;
    const out1 = `elimination|${GONE.toLowerCase()}|`, pia = `elimination|${D.toLowerCase()}|`;
    const save = () => b.page.locator("[data-check-correct]").innerText();
    // One rule: ticked counts, crossed out doesn't, whichever answer it came from.
    const rule = async (label) => {
      const bad = await b.page.evaluate(() => [...document.querySelectorAll("[data-compare] [data-line]")].filter((x) => !x.dataset.line.startsWith("recap") && (x.getAttribute("aria-checked") === "true") === !!x.querySelector("s")).map((x) => x.innerText));
      check(!bad.length, `${label}: every ticked line stands and every other is crossed out`, bad);
    };
    await rule("as it opens");
    check((await ticked(key(C, "shieldWon"))) && (await ticked(key(B, "shieldWon"))), "the new shield and the one only the old answer has both start ticked");
    check((await ticked(`${out1}|old`)) && !(await ticked(`${out1}|new`)), "how they left is two lines, the old one picked");
    check((await b.page.locator("[data-tell]").count()) === 0 || (await b.page.locator("[data-tell]").getAttribute("data-tell")) === "off", "Tell players starts off");
    const times = async (who) => (await b.page.locator("[data-compare-section='conflicting']").innerText()).toLowerCase().split(who.toLowerCase()).length - 1;
    check((await times(GONE)) === 1 && (await times(D)) === 1, "each of them is asked about once", [await times(GONE), await times(D)]);
    check(!(await ticked(pia)) && /not sure/i.test(await line1(pia).innerText()), "someone the new answer isn't sure about isn't ticked, and it says why");
    check((await save()) === "Save", "one button: Save", await save());
    const text = await b.page.locator("[data-check-state='found']").innerText();
    check(!/wrong|differs|old only|in the games|missed/i.test(text), "plain words only", text);
    // (A cast with no photos has an initial in place of each face: one word more.)
    const longest = await b.page.evaluate(() => Math.max(...[...document.querySelectorAll("[data-compare] [data-line]")].filter((x) => !x.dataset.line.startsWith("recap")).map((x) => x.innerText.split(/\s+/).length)));
    check(longest <= 8, "no line needs a sentence", longest);
    await b.page.locator("[data-compare-recap]").scrollIntoViewIfNeeded();
    await shot("03-recap");
    const under = async (id) => (await b.page.locator(`[data-compare-section="${id}"]`).innerText().catch(() => "")).toLowerCase();
    const [conflict, isNew, notNew] = [await under("conflicting"), await under("new"), await under("old")];
    const has = (t, who) => t.includes(who.toLowerCase());
    check(has(conflict, GONE) && has(conflict, D) && !has(isNew, GONE), "Conflicting results: how they left, the one it isn't sure of, and the write-up", conflict);
    check(has(isNew, C) && !has(isNew, B), "New results: only what the new answer adds", isNew);
    check(has(notNew, B) && !has(notNew, A) && !has(notNew, C), "Not in the new results: only what it says didn't happen, never what it couldn't tell", notNew);
    await b.page.locator("[data-compare-section='old']").scrollIntoViewIfNeeded();
    await shot("05-not-in-the-new");
    // Everything turned the other way, then back by the same taps.
    for (const k of [key(B, "shieldWon"), key(C, "shieldWon"), `${out1}|old`, "recap|old"]) await line1(k).click();
    await rule("turned round");
    check((await save()) === "Save", "one taken out is still something to save", await save());
    await line1(key(C, "shieldWon")).scrollIntoViewIfNeeded();
    await shot("06-turned-round");
    await line1(key(B, "shieldWon")).click();
    check((await save()) === "Keep as it is", "all as it was: the button keeps it");
    await shot("06b-as-it-was");
    for (const k of [key(C, "shieldWon"), `${out1}|new`, "recap|new"]) await line1(k).click();
    check((await save()) === "Save", "and back again");
    await b.page.locator("[data-check-correct]").click();
    await b.page.locator("[data-check-state]").waitFor({ state: "detached", timeout: 60000 });
    await shot("07-corrected");
    const now = await decisions();
    const shields = now.filter((x) => /shield/i.test(x)).map((x) => x.split(":")[1]).sort();
    check(now.includes(`elimination:${GONE}:Banished:`) && !now.includes(`elimination:${GONE}:Murdered:`), "how Fay left is changed", now);
    check(JSON.stringify(shields) === JSON.stringify([A, B, C].sort()), "The new shield in, Kip's and Ivy's kept", shields);
    check(says2(A, C).test(await summary()), "the new write-up is in");
    const states = (await pool.query("SELECT state FROM leagues WHERE id = $1", [game])).rows[0].state;
    const out = states.castaways.find((c) => c.name === GONE);
    check(/Banished/.test(JSON.stringify(states.episodes.find((e) => e.number === HOLE)) + JSON.stringify(out)), "the couch's game follows", out);
    check((await read(alex, HOLE)).review === null, "nothing waits any more");
    const line = (await pool.query("SELECT id, text FROM admin_changes WHERE undo->>'type' = 'fix' ORDER BY created_at DESC LIMIT 1")).rows[0];
    check(/1 added, 1 changed, a new recap/.test(line.text), "one line in History says what was done", line.text);
    const undo = await alex.call("POST", `/api/desk/changes/${line.id}/undo`, {});
    check(undo.status === 200 && JSON.stringify(await decisions()) === JSON.stringify(base) && says2(A, B).test(await summary()), "Undo puts every result and the write-up back", { s: undo.body, now: await decisions() });

    // Again: kept as it was.
    await goAt(alex, true, says);
    await go(`/show/${sid}/episodes?page=ep${HOLE}`);
    await again();
    await ask("review");
    await shot("08-waiting-to-compare");
    await b.page.locator("[data-ask='compare']").click();
    await found();
    for (const k of [key(C, "shieldWon"), `${out1}|old`, "recap|old"]) await line1(k).click();
    await b.page.locator("[data-check-correct]").click();
    await b.page.locator("[data-check-state]").waitFor({ state: "detached", timeout: 60000 });
    check(JSON.stringify(await decisions()) === JSON.stringify(base) && (await read(alex, HOLE)).review === null, "Keep as it is: nothing changed, nothing waits");

    // The two answers name different people.
    await goAt(alex, true, { ...first, out: { [B]: "Murdered" } });
    await go(`/show/${sid}/episodes?get=${HOLE}`);
    await found();
    const who = b.page.locator("[data-compare-left] [data-line]");
    check((await who.count()) === 2 && (await ticked(out1)) && !(await ticked(`elimination|${B.toLowerCase()}|`)), "Who left? is asked, what's there now ticked and the other not", await who.allInnerTexts());
    await rule("who left");
    await shot("11-who-left");
    for (const k of ["recap|old"]) if (await line1(k).count()) await line1(k).click();
    await b.page.locator("[data-check-correct]").click();
    await b.page.locator("[data-check-state]").waitFor({ state: "detached", timeout: 60000 });

    // The same thing for several people is one row, opened to see each.
    const many = added.slice(9, 14);
    await goAt(alex, true, { ...first, yes: { wonShield: [A, B], wonPower: many } });
    await go(`/show/${sid}/episodes?get=${HOLE}`);
    await found();
    const bunch = b.page.locator("[data-bunch]");
    check((await bunch.count()) === 1 && (await bunch.getAttribute("data-bunch")) === String(many.length), "the same moment for several people is one row", await bunch.count());
    await shot("12-several");
    await bunch.locator("[data-line]").click();
    check((await save()) === "Keep as it is" || (await ticked("recap|new").catch(() => false)), "one tap takes all of them off");
    await b.page.locator("[data-bunch-open]").click();
    check((await b.page.locator("[data-compare-section='new'] [data-line]").count()) === many.length, "opened, each has a tick");
    for (const k of ["recap|old"]) if (await line1(k).count()) await line1(k).click();
    await b.page.locator("[data-check-correct]").click();
    await b.page.locator("[data-check-state]").waitFor({ state: "detached", timeout: 60000 });

    // A link with a space in it: cut short, and what to say to get the same one.
    const cutMade = await link(alex, HOLE, true);
    const cutBook = await bookOf(cutMade.body.run);
    await follow(addressFor(cutBook, first).slice(0, 60));
    await go(`/show/${sid}/episodes?get=${HOLE}`);
    await b.page.locator("[data-ask='paste']").waitFor({ timeout: 60000 });
    await shot("13-broken-link");
    const copied = (t) => b.page.evaluate((x) => { navigator.clipboard.readText = async () => x; }, t);
    await copied("something else");
    await b.page.locator("[data-ask='paste']").click();
    await b.page.getByText("That isn't ChatGPT's answer").waitFor({ timeout: 20000 });
    const addr = `https://www.gameyourshow.com${addressFor(cutBook, first)}`;
    await copied(`Found it.\n\n[Tap here to send the results back to Game Your Show](${addr.slice(0, 70)} ${addr.slice(70, 200)}\n${addr.slice(200)})`);
    await b.page.locator("[data-ask='paste']").click();
    await ask("landed");
    check((await read(alex, HOLE)).parts?.in === 1, "the copied reply is mended and taken, nothing asked again");

    // The same answer as what's in.
    for (let k = 1; k < one.of; k++) await follow(addressFor(await bookOf((await link(alex, HOLE)).body.run), first));
    await go(`/show/${sid}/episodes?get=${HOLE}`);
    await found("nothing");
    await shot("09-nothing-different");
    await b.page.locator("[data-check-again]").click();
    await b.page.waitForTimeout(1500);
    check((await read(alex, HOLE)).review === null, "nothing different: done with");

    // Unseen: counts, no names (riley, on the couch, an admin who has seen Episode 1).
    await pool.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [fx.users.riley]);
    riley = await api({ user: fixture.username("riley"), pass: fixture.PASSWORD });
    await goAt(riley, true, says);
    await b.close();
    b = await open({ user: fixture.username("riley"), pass: fixture.PASSWORD, width, height: 844 });
    await go(`/show/${sid}/episodes?get=${HOLE}`);
    await found();
    const hidden = await b.page.locator("[data-check-state]").innerText();
    check(![GONE, A, B, C, D].some((x) => hidden.includes(f(x))) && (await b.page.locator("[data-check-hidden]").count()) === 1, "someone who hasn't seen it is told nothing about it", hidden);
    await shot("10-unseen");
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
