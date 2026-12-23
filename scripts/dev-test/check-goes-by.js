// Dev-only check: our bot looks up what a season's people go by, with nobody doing anything (src/lib/server/goes-by.ts, migration 0494;
// docs/design-round/decisions.md, "One name a person"), through the bot's own clock (POST /api/cron/bot-research) on a running dev server.
// The bot is a stand-in (fake-bot.js, the dev-only x-gys-bot header), never a real one. The ZT GN Show's Season 1, ten in its cast, all of
// them in one game (jo's, ZT GN Game), Brady on a team:
//   Danny Kilby, Thien An Nguyen     the show says Kilby and Thien An (the second answer alone finds her)
//   Brady Booker                     the two answers disagree: neither
//   Ana Sani                         a name whose sentence doesn't have it: neither
//   Chris “CT” Tamburello            a nickname in quotes in the name itself: never asked about
//   Jenna Doore                      named by hand on the desk ("Doore"): stays, never asked about
//   Mike Pinsky                      named by hand, then taken off by hand: never filled in again, never asked about
//   Aaliyah, Devin, Eric             their first names
//   1. The clock: with nothing else due, one call asks two questions, the same words, naming only who's open; it fills in two, and says so
//      (`names`). The next call asks nothing.
//   2. What's kept: the names in the cast and in the game; each change with its sentence, in nobody's name; one line in the season's
//      History; nothing in the Inbox.
//   3. Episode 2's results in: asked once more, only about who's still blank; then never again. A hand-set name is as it was.
//   4. A fix to a result, sent by what the show calls someone ("Kilby"), is Danny Kilby's; our bot's question and the one carried to
//      ChatGPT both name him "Danny Kilby (the show says Kilby)".
//   5. In the browser at --width: Danny's page on the desk (Goes by, and why in his History), the Cast page, and jo's Castaways tab saying
//      KILBY and CT. Nothing wider than the screen, no page errors.
// Every other season's turn at the clock's last three jobs is put off while this runs, and put back after.
//
//   (a dev server at BASE, its AI keys blank; .env.local needs CRON_SECRET and that server's own database)
//   BASE=http://localhost:3041 node scripts/dev-test/check-goes-by.js <outDir> [--width=390] [--keep]
//   node scripts/dev-test/check-goes-by.js --down
//
// up/down: zt_gn_ accounts, the ZT GN Show and what hangs off it; --keep leaves it up. Refuses a non-local database, and stops when a
// research run is due on a season of its own. Screenshots go to <outDir>. Prints PASS/FAIL; exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api, BASE } = require("./browser");
const fakeBot = require("./fake-bot");
const { cutIn } = require("./overlaps");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { buildDemoState } = jiti("../../src/lib/game/demo-season-builder.ts");
const S = require("../../src/lib/game/state-logic.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-goes-by runs against a local database only");
const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--"));
const width = Number((args.find((a) => a.startsWith("--width=")) || "--width=390").slice(8));
const onlyDown = args.includes("--down");
if (!out && !onlyDown) throw new Error("usage: check-goes-by.js <outDir> [--width=390] [--keep] | --down");
if (!onlyDown && !process.env.CRON_SECRET) throw new Error("CRON_SECRET isn't in .env.local");

const PASSWORD = "zt-pass-12345";
const U = (k) => `zt_gn_${k}`;
const SHOW = "zt-gn-show";
const NAME = "ZT GN Show";
const HELD = "zt-gn-held";
const PHOTO = (slug) => `/mock/showcase/img/survivor-51/${slug}.jpg`;
const CAST = [
  ["Aaliyah Puglia", "aaliyah-puglia"], ["Danny Kilby", "danny-kilby"], ["Thien An Nguyen", null], ["Brady Booker", "brady-booker"], ["Ana Sani", "ana-sani"],
  ["Chris “CT” Tamburello", null], ["Jenna Doore", "jenna-doore"], ["Mike Pinsky", "mike-pinsky"], ["Devin Way", "devin-way"], ["Eric Macksoud", "eric-macksoud"],
];
const ASKED = ["Aaliyah Puglia", "Danny Kilby", "Thien An Nguyen", "Brady Booker", "Ana Sani", "Devin Way", "Eric Macksoud"];
const SAYS = { "Danny Kilby": "Toka selects Kilby for the journey.", "Thien An Nguyen": "Being on the show is Thien An’s childhood dream." };
/** An answer as a chat gives it: everyone asked about, a name and its sentence for some. */
const answer = (some) => "```json\n" + JSON.stringify(Object.fromEntries(ASKED.map((n) => [n, some[n] ? { goesBy: some[n][0], says: some[n][1] } : { goesBy: "", says: "" }])), null, 1) + "\n```";
const FIRST = answer({ "Danny Kilby": ["Kilby", SAYS["Danny Kilby"]], "Brady Booker": ["Booker", "Booker wins it."], "Ana Sani": ["Sani", "Ana wins it."] });
const SECOND = answer({ "Danny Kilby": ["Kilby", "Kilby finds an idol."], "Thien An Nguyen": ["Thien An", SAYS["Thien An Nguyen"]], "Brady Booker": ["Book", "Book is on the block."] });

let failures = 0;
function check(ok, what, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

async function down(pool) {
  await release(pool, null);
  const ids = (await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_gn\\_%'`)).rows.map((u) => u.id);
  await pool.query(
    `DELETE FROM admin_changes WHERE user_id = ANY($1::text[]) OR entity_id IN (
       SELECT ss.id::text FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $2
       UNION SELECT sc.id::text FROM season_cast sc JOIN show_seasons ss ON ss.id = sc.season_id JOIN shows s ON s.id = ss.show_id WHERE s.slug = $2)`,
    [ids, SHOW]
  );
  // A question carried to ChatGPT, and what each ask cost, outlive the season and the person.
  await pool.query("DELETE FROM ai_briefs WHERE created_by = ANY($1::text[])", [ids]);
  await pool.query("DELETE FROM ai_usage WHERE season_id IN (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1)", [SHOW]);
  await pool.query("DELETE FROM leagues WHERE slug LIKE 'zt-gn-%'");
  await pool.query("DELETE FROM couches WHERE name = 'ZT GN Couch'");
  await pool.query("DELETE FROM shows WHERE slug = $1", [SHOW]); // its seasons, casts, changes and asks go with it
  await pool.query(`DELETE FROM "user" WHERE username LIKE 'zt\\_gn\\_%'`);
}

/** Every other season's turns put off: the write-ups' (episode_fills), the names' (season_name_asks) and the results' (a run of ours). What was there comes
 *  back in release(); rows of ours carry HELD, so a run that died leaves nothing `--down` can't find. */
async function hold(pool, mine) {
  const kept = {
    fills: (await pool.query("SELECT season_id, updated_at, asking_at, message FROM episode_fills WHERE season_id <> $1", [mine])).rows,
    asks: (await pool.query("SELECT season_id, stage, done_at FROM season_name_asks WHERE season_id <> $1", [mine])).rows,
  };
  await pool.query("UPDATE episode_fills SET updated_at = now(), asking_at = NULL WHERE season_id <> $1", [mine]);
  await pool.query("INSERT INTO episode_fills (season_id, updated_at, message) SELECT id, now(), $2 FROM show_seasons WHERE id <> $1 ON CONFLICT (season_id) DO NOTHING", [mine, HELD]);
  await pool.query("UPDATE season_name_asks SET done_at = COALESCE(done_at, now()) WHERE season_id <> $1", [mine]);
  await pool.query("INSERT INTO season_name_asks (season_id, stage, done_at, message) SELECT id, s, now(), $2 FROM show_seasons, unnest(ARRAY['cast', 'aired']) s WHERE id <> $1 ON CONFLICT (season_id, stage) DO NOTHING", [mine, HELD]);
  // The clock's own look-ups of results (watched-results.ts) start none beside one that's going: a run on this season's, that goes with it.
  await pool.query("INSERT INTO bot_research_runs (season_id, episode_number, slot, kind, started_at) VALUES ($1, 99, 'watched', 'full', now() + interval '2 hours')", [mine]);
  return kept;
}
async function release(pool, kept) {
  await pool.query("DELETE FROM episode_fills WHERE message = $1", [HELD]);
  await pool.query("DELETE FROM season_name_asks WHERE message = $1", [HELD]);
  for (const f of kept?.fills ?? []) await pool.query("UPDATE episode_fills SET updated_at = $2, asking_at = $3, message = $4 WHERE season_id = $1", [f.season_id, f.updated_at, f.asking_at, f.message]);
  for (const a of kept?.asks ?? []) await pool.query("UPDATE season_name_asks SET done_at = $3 WHERE season_id = $1 AND stage = $2", [a.season_id, a.stage, a.done_at]);
}

async function up(pool) {
  await down(pool);
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const ids = {};
  for (const [k, role] of [["desk", "admin"], ["jo", null]]) {
    ids[k] = `zt-gn-${k}-${crypto.randomUUID().slice(0, 8)}`;
    await pool.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, approved, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $2, $2, $4, true, now() - interval '10 days', now())`,
      [ids[k], U(k), `${U(k)}@zt-gn.example.com`, role]
    );
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [crypto.randomUUID(), ids[k], hash]);
  }
  ids.show = (await one("INSERT INTO shows (slug, name, kind, created_by, set_up_at, castaway_term, tribe_term) VALUES ($1, $2, 'competition', $3, now(), 'Castaway', 'Tribe') RETURNING id", [SHOW, NAME, ids.desk])).id;
  ids.season = (await one(
    `INSERT INTO show_seasons (show_id, season_number, status, premiere_date, air_time, air_tz, release, episode_count, cast_approved_at, cast_approved_by)
     VALUES ($1, 1, 'upcoming', current_date + 5, '20:00', 'America/New_York', 'weekly', 10, now() - interval '20 days', $2) RETURNING id`,
    [ids.show, ids.desk]
  )).id;
  ids.cast = {};
  for (const [i, [name, slug]] of CAST.entries())
    ids.cast[name] = (await one("INSERT INTO season_cast (season_id, name, tribe_name, photo_url, sort_order, created_at) VALUES ($1, $2, $3, $4, $5, now() - interval '3 hours') RETURNING id", [ids.season, name, i % 2 ? "Savu" : "Toka", slug && PHOTO(slug), i])).id;
  ids.couch = (await one("INSERT INTO couches (name, created_by) VALUES ('ZT GN Couch', $1) RETURNING id", [ids.jo])).id;
  const state = JSON.parse(JSON.stringify(buildDemoState({
    id: "zt-gn", showId: SHOW, showName: NAME, seasonName: `${NAME} 1`, episodeCount: 10,
    players: [{ key: "jo", name: "jo", color: "#888" }, { key: "sam", name: "sam", color: "#888" }],
    groups: [{ key: "toka", name: "Toka", color: "#e0b23a" }, { key: "savu", name: "Savu", color: "#9b6bd0" }],
    castaways: CAST.map(([name, slug], i) => ({ key: `k${i}`, name, placement: i + 1, photoUrl: slug && PHOTO(slug), groupKey: i % 2 ? "savu" : "toka" })),
  }, "pickem", 1)));
  S.migrateLeagueState(state);
  state.settings.showId = SHOW;
  state.settings.wikiSeason = 1;
  for (const c of state.castaways) c.seasonCastId = ids.cast[c.name];
  ids.league = (await one("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ('ZT GN Game', 'zt-gn-game', 'ZTGNGM', $1, $2, $3) RETURNING id", [JSON.stringify(state), ids.jo, ids.couch])).id;
  await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role) VALUES ($1, $2, $3, 'commissioner')", [ids.league, ids.jo, state.players[0].id]);
  await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'owner')", [ids.couch, ids.jo]);
  return ids;
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  if (onlyDown) {
    await down(pool);
    await pool.end();
    return console.log("zt_gn_ fixture down");
  }
  fs.mkdirSync(out, { recursive: true });
  const closers = [];
  let kept = null;
  try {
    const ids = await up(pool);
    kept = await hold(pool, ids.season);
    const answers = [];
    const bot = await fakeBot.start({
      answer: (prompt, kind) => {
        // A fix's question (4): an answer nobody can read leaves it being checked, to carry to ChatGPT.
        if (/say whether each statement below is true/.test(prompt)) return "I'm not sure.";
        if (kind !== "names") throw new Error(`only what people go by is asked here, not ${kind}`);
        return answers.shift() ?? answer({});
      },
    });
    closers.push(bot.close);
    const desk = await api({ user: U("desk"), pass: PASSWORD });
    const clock = async (method = "POST") => {
      const r = await fetch(`${BASE}/api/cron/bot-research${method === "GET" ? "?dry=1" : ""}`, { method, headers: { authorization: `Bearer ${process.env.CRON_SECRET}`, "x-gys-bot": bot.url } });
      return { status: r.status, body: await r.json() };
    };
    const castRow = async (name) => (await pool.query("SELECT goes_by FROM season_cast WHERE id = $1", [ids.cast[name]])).rows[0].goes_by;
    const names = async () => Object.fromEntries((await pool.query("SELECT name, goes_by FROM season_cast WHERE season_id = $1 AND goes_by IS NOT NULL ORDER BY sort_order", [ids.season])).rows.map((r) => [r.name, r.goes_by]));
    const inGame = async () => Object.fromEntries((await pool.query("SELECT state FROM leagues WHERE id = $1", [ids.league])).rows[0].state.castaways.filter((c) => c.goesBy).map((c) => [c.name, c.goesBy]));
    const history = async () => (await desk.call("GET", `/api/desk/seasons/${ids.season}/cast`)).body.history.map((h) => h.text);
    const inbox = async () => (await desk.call("GET", "/api/desk/inbox")).body.items.filter((i) => /ZT GN/.test(i.title));
    const by = (name, value) => desk.call("POST", `/api/desk/castaways/${ids.cast[name]}`, { field: "goesBy", value });

    // A hand first: Jenna named, Mike named and then not.
    const hand = [await by("Jenna Doore", "Doore"), await by("Mike Pinsky", "Pinsky"), await by("Mike Pinsky", "Mike")];
    check(hand.every((r) => r.status === 200), "named by hand on the desk: Doore; Pinsky, and then his first name again", hand.map((r) => `${r.status} ${r.body.error ?? ""}`).join(", "));
    const before = await inbox();

    // ---- 1. the clock ----
    const dry = await clock("GET");
    if (dry.status !== 200 || dry.body.due.length) throw new Error(`the clock isn't clear: ${JSON.stringify(dry.body).slice(0, 300)}`);
    check(new Date(dry.body.next).getTime() <= Date.now(), "the clock says something is due now", dry.body.next);
    answers.push(FIRST, SECOND);
    let r = await clock();
    check(r.status === 200 && r.body.job === null && r.body.names?.season === ids.season && r.body.names.stage === "cast" && r.body.names.filled === 2, "one call: this season's first asking, two filled in", JSON.stringify(r.body));
    const asked = bot.asked.map((a) => a.prompt);
    check(asked.length === 2 && asked[0] === asked[1], "two questions, the same words", `${asked.length} asked`);
    const listed = (asked[0] ?? "").split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    check(JSON.stringify(listed) === JSON.stringify(ASKED), "about the seven nobody has named: never CT, Jenna or Mike", listed.join(", "));
    // (Another season's write-up may be next, put off by hold(): hours away, never now, or the machine would call every five minutes.)
    const quiet = (next) => next === null || Date.parse(next) > Date.now() + 60 * 60_000;
    check(quiet(r.body.next), "and nothing more is due", String(r.body.next));
    r = await clock();
    check(r.body.names === null && bot.asked.length === 2, "the next call asks nothing", JSON.stringify(r.body.names));

    // ---- 2. what's kept ----
    const want = { "Danny Kilby": "Kilby", "Thien An Nguyen": "Thien An", "Jenna Doore": "Doore" };
    const got = await names();
    check(JSON.stringify(Object.entries(got).sort()) === JSON.stringify(Object.entries(want).sort()), "the cast: Kilby, Thien An, and Doore by hand; Brady and Ana as they were", JSON.stringify(got));
    const gameHas = await inGame();
    check(JSON.stringify(Object.entries(gameHas).sort()) === JSON.stringify(Object.entries(want).sort()), "the game has them too", JSON.stringify(gameHas));
    const { rows: changes } = await pool.query("SELECT season_cast_id AS id, before, after, changed_by, why FROM season_cast_changes WHERE season_id = $1 AND field = 'goesBy' AND changed_by IS NULL ORDER BY after", [ids.season]);
    check(JSON.stringify(changes.map((c) => [c.after, c.why])) === JSON.stringify([["Kilby", SAYS["Danny Kilby"]], ["Thien An", SAYS["Thien An Nguyen"]]]), "each change with its sentence, in nobody's name", JSON.stringify(changes));
    const said = (await history())[0];
    check(said === "Our bot looked up what the show calls them: Danny Kilby is Kilby, Thien An Nguyen is Thien An", "one line in the season's History", said);
    check((await inbox()).length === before.length, "nothing in the Inbox");

    // ---- 3. episode 2's results ----
    await pool.query("INSERT INTO season_decisions (season_id, episode_number, kind, castaway_name, method, event_type, status, fact_status, from_research, decided_at) VALUES ($1, 2, 'elimination', 'Eric Macksoud', 'Voted Out', '', 'accepted', 'confirmed', true, now())", [ids.season]);
    const late = answer({ "Ana Sani": ["Sani", "Sani wins the reward."] });
    answers.push(late, late);
    r = await clock();
    check(r.body.names?.stage === "aired" && r.body.names.filled === 1 && bot.asked.length === 4, "the second episode's results are in: asked once more", JSON.stringify(r.body.names));
    const again = (bot.asked[2]?.prompt ?? "").split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    check(!again.includes("Danny Kilby") && !again.includes("Thien An Nguyen") && again.includes("Ana Sani") && again.length === 5, "only about who's still blank", again.join(", "));
    r = await clock();
    check(r.body.names === null && quiet(r.body.next) && bot.asked.length === 4, "and never again", JSON.stringify({ names: r.body.names, next: r.body.next }));
    check((await castRow("Jenna Doore")) === "Doore" && (await castRow("Mike Pinsky")) === null && (await castRow("Ana Sani")) === "Sani", "Doore stands, Mike stays Mike, Ana is Sani now");

    // ---- 4. a fix about them ----
    const jo = await api({ user: U("jo"), pass: PASSWORD, headers: { "x-gys-bot": bot.url } });
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, 2) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = 2", [ids.jo, ids.season]);
    const fixes = `/api/seasons/${ids.season}/fixes?couch=${ids.couch}`;
    const sent = await jo.call("POST", fixes, { action: "send", episode: 2, verb: "add", about: { type: "idolPlayed" }, takes: [], puts: [{ name: "kilby", type: "idolPlayed" }, { name: "CT", type: "idolPlayed" }] });
    const fix = (await jo.call("GET", fixes)).body.fixes?.[0];
    check(sent.status === 200 && JSON.stringify(fix?.puts.map((p) => p.name)) === JSON.stringify(["Danny Kilby", "Chris “CT” Tamburello"]), "a fix sent for kilby and CT is Danny Kilby's and Chris's", JSON.stringify(fix ?? sent.body));
    const stranger = await jo.call("POST", fixes, { action: "send", episode: 2, verb: "add", takes: [], puts: [{ name: "Krull", type: "idolPlayed" }] });
    check(stranger.status === 400 && /Krull isn't in this season's cast/.test(stranger.body.error), "and one for nobody in the cast is refused", JSON.stringify(stranger.body));
    for (let i = 0; i < 40 && bot.asked.length < 5; i++) await new Promise((ok) => setTimeout(ok, 250));
    const lines = ['Danny Kilby (the show says Kilby): "', 'Chris “CT” Tamburello: "'];
    const q = bot.asked[4]?.prompt ?? "";
    check(lines.every((l) => q.includes(l)), "our bot's question names him as the show does, and CT by his own name", q.slice(-400));
    // Still being checked, with the bot's go at it over: carried by hand.
    let link = null;
    for (let i = 0; i < 20 && link?.status !== 200; i++) {
      await new Promise((ok) => setTimeout(ok, 250));
      link = await jo.call("POST", fixes, { action: "link", id: fix?.id });
    }
    const brief = link?.status === 200 ? await (await fetch(`${BASE}/b/${link.body.code}`)).text() : "";
    check(lines.every((l) => brief.includes(l)), "and so does the one carried to ChatGPT", JSON.stringify(link?.body).slice(0, 200));

    // ---- 5. in the browser ----
    const pages = async (user, list) => {
      const b = await open({ user: U(user), pass: PASSWORD, width, height: 844 });
      closers.push(b.close);
      for (const [name, url, sel, words] of list) {
        await b.page.goto(BASE + url, { waitUntil: "load" });
        await b.page.locator(sel).first().waitFor({ timeout: 60000 });
        await b.page.waitForTimeout(1500);
        const t = await b.page.locator("body").innerText();
        check(words.every((w) => w.test(t)), `${name}: ${words.map((w) => w.source).join(", ")}`, t.slice(0, 200).replace(/\s+/g, " "));
        check((await b.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${name}: nothing wider than the screen`);
        const cuts = await cutIn(b.page, ["Kilby", "Thien An", "CT", "Doore", "Sani"]);
        check(!cuts.length, `${name}: every name whole`, JSON.stringify(cuts));
        await b.page.screenshot({ path: path.join(out, `${name}-${width}.png`), fullPage: true });
      }
      check(!b.errors.length, `${user}: no page errors`, b.errors.slice(0, 3).join(" | "));
    };
    await pages("desk", [
      ["desk-danny", `/desk/season/${ids.season}/c/${ids.cast["Danny Kilby"]}`, "[data-desk-castaway]", [/Goes by/i, /Kilby/, /Toka selects Kilby for the journey/]],
      ["desk-ct", `/desk/season/${ids.season}/c/${ids.cast["Chris “CT” Tamburello"]}`, "[data-desk-castaway]", [/Goes by/i, /CT · the nickname in their name/]],
      ["desk-cast", `/desk/season/${ids.season}/cast`, "[data-desk-cast]", [/Our bot looked up what the show calls them/, /KILBY/i]],
    ]);
    await pages("jo", [["castaways", `/show/${ids.season}/cast`, "[data-face-wall]", [/KILBY/i, /THIEN AN/i, /CT/]]]);
    console.log(failures ? `\n${failures} failed` : "\nall good");
  } catch (e) {
    console.error(e);
    failures++;
  } finally {
    for (const c of closers) await Promise.resolve(c()).catch(() => {});
    if (kept) await release(pool, kept);
    if (!args.includes("--keep")) await down(pool);
    await pool.end();
    process.exitCode = failures ? 1 : 0;
  }
})();
