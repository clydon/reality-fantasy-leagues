// Dev-only check of an award show from Add a show to its nominees (docs/PLAN-award-shows.md, pieces A and B), through the app's own server code, on a database of its own that's made for it and
// dropped after. Every ceremony in it is made up, and so is everybody who answers: the TV listings (fake-listings.js), our bot (fake-bot.js), and Wikipedia, TMDB, Apple and YouTube (below).
//   added       it's a show of its own kind with its rules in, no past hosts, nobody's asked how it works, and its nominees are there from its page and our question together
//   the facts   a film's picture and trailer, an actor's scene and never one that gives a winner away, a song's cover
//   not out     nobody's been named: it waits, says the day, and is asked again that day and not before
//   no bot      our question pasted: another year's list is refused, the right one's in, pasted again it changes what's changed; its page later only adds
//   by hand     what the desk put right stands, whatever anybody says after
//   begun       once it's started nobody goes on or off the list; one that was held before it was added takes its list
//   before this one added as a talk show moves over and its hosts go; with a game going on it, it stays as it is
//   not one     a talk show is got ready as it always was
//
//   node scripts/dev-test/check-award-show.js [--keep]
//
// Needs AUTH_DATABASE_URL (or .env.local) on this machine, only for its server: it makes and drops the database zt_award_show there. Nothing outside this machine is asked.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("check-award-show runs on a local server only");
const dbAt = (db) => Object.assign(new URL(url.toString()), { pathname: `/${db}` }).toString();
const NAME = "zt_award_show";
process.env.AUTH_DATABASE_URL = dbAt(NAME);
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
// (Words for the stand-ins to be asked with: nothing they're sent to is outside this process.)
process.env.LLM_BROWSER_API_KEY = "zt";
process.env.TMDB_READ_TOKEN = "zt";
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const { oneNight, start: startListings } = require("./fake-listings");
const fakeBot = require("./fake-bot");
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));
const errors = [];
console.error = (...a) => void errors.push(a.map(String).join(" "));

let failures = 0;
const check = (ok, what, detail = "") => {
  log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 900)})` : ""}`);
  if (!ok) failures++;
};
const DAY = 86_400_000;
const settle = async () => {
  while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
};

// ---------- whoever's asked, outside ----------

const outside = { pages: new Map(), wikiDown: false, asked: [] };
const fixture = (f) => fs.readFileSync(path.join(root, "tests", "fixtures", "award-pages", f), "utf8");
/** The made-up page, held on `day` ('2027-03-07'). */
const pageOn = (file, day) => ((d) => fixture(file).replace(/^\| date = .*$/m, `| date = {{Start date|${d[0]}|${d[1]}|${d[2]}}}`))(day.split("-").map(Number));
const revs = (p, whole) => ({ revid: p.rev, ...(whole ? { slots: { main: { content: p.text } } } : {}) });
function wiki(q) {
  const whole = /content/.test(q.get("rvprop") || "");
  if (q.get("generator") === "search") {
    const words = q.get("gsrsearch").toLowerCase();
    return { query: { pages: [...outside.pages].filter(([t]) => t.toLowerCase().split(/\s+/).some((w) => w.length > 4 && w !== "awards" && words.includes(w))).map(([title, p], i) => ({ title, index: i + 1, revisions: [revs(p, whole)] })) } };
  }
  if (q.get("prop") === "pageprops") return { query: { pages: q.get("titles").split("|").map((title) => ({ title, ...(title === "The Long Ferry" ? { pageprops: { wikibase_item: "Q1" } } : {}) })) } };
  const p = outside.pages.get(q.get("titles"));
  return { query: { pages: [{ title: q.get("titles"), ...(p ? { revisions: [revs(p, whole)] } : { missing: true }) }] } };
}
const video = (key, type, name) => ({ site: "YouTube", key, type, name, official: true, iso_639_1: "en", published_at: "2026-11-01" });
const FERRY = {
  id: 501, title: "The Long Ferry", release_date: "2026-11-01", runtime: 101, overview: "A boat, mostly.", poster_path: "/ferry.jpg", images: { backdrops: [], logos: [] }, external_ids: { imdb_id: "tt0000501" },
  videos: { results: [video("trailerAAAA", "Trailer", "Official Trailer"), video("speechBBBB1", "Clip", "Edie Frost wins Best Actress"), video("sceneCCCC11", "Clip", "Captain Wren casts off")] },
  credits: { cast: [{ id: 601, name: "Edie Frost", character: "Captain Wren", profile_path: "/edie.jpg", order: 0 }] }, "watch/providers": { results: {} },
};
function tmdb(u) {
  if (u.pathname.endsWith("/movie/501")) return FERRY;
  if (u.pathname.endsWith("/person/601")) return { id: 601, name: "Edie Frost", profile_path: "/edie.jpg", known_for_department: "Acting", external_ids: {}, combined_credits: { cast: [{ id: 502, media_type: "movie", title: "Low Tide", release_date: "2019-01-01", character: "Nell", vote_count: 900, order: 0 }], crew: [] } };
  return { results: [] };
}
const real = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const u = new URL(typeof input === "string" ? input : input.url ?? String(input));
  if (u.hostname === "127.0.0.1" || u.hostname === "localhost") return real(input, init);
  outside.asked.push(u.hostname);
  if (u.hostname === "en.wikipedia.org") return outside.wikiDown ? Response.json({}, { status: 503 }) : Response.json(wiki(u.searchParams));
  if (u.hostname === "www.wikidata.org") return Response.json({ entities: { Q1: { claims: { P4947: [{ mainsnak: { datavalue: { value: "501" } } }] } } } });
  if (u.hostname === "api.themoviedb.org") return Response.json(tmdb(u));
  if (u.hostname === "itunes.apple.com") return Response.json({ results: [{ wrapperType: "track", kind: "song", trackId: 701, trackName: "Row Me Over", collectionName: "The Long Ferry (Original Motion Picture Soundtrack)", artistName: "Ira Stone", artworkUrl100: "https://is1-ssl.mzstatic.com/a/100x100bb.jpg", previewUrl: "https://audio-ssl.itunes.apple.com/a.m4a", trackViewUrl: "https://music.apple.com/us/song/701" }] });
  if (u.hostname === "www.youtube.com") return /sceneCCCC11/.test(u.search) ? Response.json({ title: "Captain Wren casts off", author_name: "ZT Pictures" }) : Response.json({}, { status: 404 });
  throw new Error(`nothing asks ${u.hostname} here`);
};

/** What ChatGPT would answer of the made-up ceremony on `date`. */
const answerOf = (date, change = (a) => a) =>
  JSON.stringify({
    announced: true, ceremony: "12th Lantern Awards", date, starts: "20:00", zone: "ET", channel: "Channel Nine",
    awards: change([
      { award: "Best Actress", goesTo: "person", big: true, onTv: true, nominees: [{ name: "Edie Frost", for: "The Long Ferry", likely: 60, scene: "https://www.youtube.com/watch?v=speechBBBB1" }, { name: "Flo Garnet", for: "Salt: The Movie", likely: 30 }, { name: "Zoë Hale", for: "Hollow Hill", likely: 10 }] },
      { award: "Best Picture", goesTo: "film", big: true, onTv: true, nominees: [{ name: "The Long Ferry", likely: 55 }, { name: "Paper Moons", likely: 25 }, { name: "Salt: The Movie", likely: 15 }, { name: "Hollow Hill", likely: 5 }] },
      { award: "Best Director", goesTo: "person", big: false, onTv: true, nominees: [{ name: "Ada Quill", for: "The Long Ferry", likely: 70 }, { name: "Bo Marsh", for: "Paper Moons", likely: 20 }, { name: "Cy Dunn and Di Dunn", for: "Hollow Hill", likely: 10 }] },
    ]),
    others: [], sources: ["https://example.com/list"],
  });

async function main() {
  const admin = new Pool({ connectionString: dbAt("postgres") });
  await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${NAME}`);
  const own = new Pool({ connectionString: dbAt(NAME) });
  const { getMigrations } = await import("better-auth/db/migration");
  const { username, admin: roles } = await import("better-auth/plugins");
  await (await getMigrations({ database: own, plugins: [username(), roles()] })).runMigrations();
  await require("../../db/migrate.js").migrate(own);
  const q = async (s, p) => (await own.query(s, p)).rows;
  await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ('zt_aw_ann', 'Ann', 'zt_aw_ann@example.com', true, 'zt_aw_ann', 'zt_aw_ann', true, now() - interval '60 days', now())`);
  const ann = { id: "zt_aw_ann", name: "Ann", username: "zt_aw_ann" };

  const now = Date.now();
  const at = (days) => Math.floor((now + days * DAY) / DAY) * DAY + 3_600_000;
  const show = (id, name, days, o = {}) => {
    const s = oneNight(id, name, at(days), { type: "Award Show", season: 12, runtime: 180, ...o });
    s.seasons[0].episodes[0].name = `The 12th ${name}`;
    return { ...s, cast: o.cast };
  };
  const host = (n) => ({ person: { id: 8800 + n, name: `Host ${n}`, image: null }, character: { id: 8900 + n, name: `Host ${n}`, image: null }, self: true, voice: false });
  const tv = await startListings({
    shows: [
      show(990501, "ZT Lantern Awards", 30, { cast: [host(1), host(2)] }), show(990502, "ZT Footlight Awards", 31), show(990503, "ZT Ember Awards", 32), show(990504, "ZT Harbor Awards", -200),
      show(990505, "ZT Older Awards", 40, { cast: [host(3)] }), show(990506, "ZT Oldest Awards", 41, { cast: [host(4)] }), show(990507, "ZT Chat Hour", 1, { type: "Talk Show", cast: [host(5)] }),
    ],
  });
  const bot = await fakeBot.start({ answer: () => "{}" });
  const o = { base: tv.url, bot: bot.url, budgetMs: 200_000 };
  const { addShow } = lib("lib/server/add-show.ts");
  const fills = lib("lib/server/season-fill.ts");
  const A = lib("lib/server/awards.ts");
  const F = lib("lib/server/award-facts.ts");
  const dayOf = async (sid) => (await q("SELECT to_char(premiere_date, 'YYYY-MM-DD') AS d FROM show_seasons WHERE id = $1", [sid]))[0].d;
  const kindOf = async (sid) => (await q("SELECT s.kind, s.castaway_term AS term, s.set_up_at IS NOT NULL AS up, r.kind AS book, (SELECT count(*)::int FROM season_cast c WHERE c.season_id = ss.id) AS n FROM show_seasons ss JOIN shows s ON s.id = ss.show_id LEFT JOIN rulebooks r ON r.id = ss.rulebook_id WHERE ss.id = $1", [sid]))[0];
  const add = async (listing) => {
    const { seasonId } = await addShow(ann.id, { listing }, tv.url);
    await settle();
    return seasonId;
  };
  const ready = async (sid) => {
    await fills.startFill(ann, sid, {}, o);
    await settle();
    return fills.fillState(sid);
  };
  const names = async (sid) => (await A.awardsOf(sid)).map((a) => `${a.name}: ${a.nominees.filter((n) => n.state === "in").map((n) => n.name).join(", ")}`);
  const later = async (sid, days) => q("UPDATE season_fills SET updated_at = updated_at - make_interval(days => $2), created_at = created_at - make_interval(days => $2) WHERE season_id = $1", [sid, days]);

  // ---- added, with its page up and our bot answering ----
  const lan = await add(990501);
  const lanDay = await dayOf(lan);
  outside.pages.set("12th ZT Lantern Awards", { rev: 1, text: pageOn("before.txt", lanDay) });
  bot.answer = () => answerOf(lanDay);
  let s = await ready(lan);
  let k = await kindOf(lan);
  check(k.kind === "awards" && k.term === "Nominee" && k.up && k.book === "talk" && k.n === 0, "added: a kind of its own, its rules in by themselves, and none of its past hosts", k);
  check(bot.asked.length === 1 && /nominee/i.test(bot.asked[0].prompt), "added: our bot's asked one thing, who's nominated", bot.asked.map((a) => a.kind));
  let list = await A.awardsOf(lan);
  check(list.length === 4 && list[0].name.includes("Actress") && list.every((a) => a.nominees.length > 1), "added: the page's four awards, in the order our question's answer has them", await names(lan));
  const song = list.find((a) => /Song/.test(a.name));
  check(song && song.nominees.every((n) => n.likely === null) && list[0].nominees.find((n) => n.name === "Edie Frost").likely === 60, "added: a chance where we've read one, and none where we haven't", song);
  check(s.status === "done" && !s.waits && s.steps.every((x) => x.key !== "cast"), "added: the call sheet's done, with nobody's cast on it", [s.status, s.steps]);
  check((await A.nomineesIn(lan)) === "asked" && (await A.awardProblems(list)).length === 0, "added: nothing wants looking at", await A.awardProblems(list));
  const fact = async (sid, name) => (await q("SELECT n.scene, f.data AS fact, w.data AS work FROM award_nominees n LEFT JOIN award_facts f ON f.key = n.fact LEFT JOIN award_facts w ON w.key = n.work_fact WHERE n.season_id = $1 AND n.name = $2 LIMIT 1", [sid, name]))[0];
  const [edie, ferry, row] = [await fact(lan, "Edie Frost"), await fact(lan, "The Long Ferry"), await fact(lan, "Row Me Over")];
  check(ferry.fact?.picture?.endsWith("/ferry.jpg") && ferry.fact.trailer?.youtube === "trailerAAAA", "the facts: a film has its picture and its trailer", ferry);
  check(edie.scene?.youtube === "sceneCCCC11" && edie.fact?.known?.[0]?.name === "Low Tide", "the facts: an actor has a scene of theirs, never the speech our question's answer pointed at, and what they're known from", edie);
  check(row.fact?.name === "Row Me Over", "the facts: a song has its cover", row);
  check((await F.factsDue()) === null, "the facts: looked up once, and not again a minute later");

  // ---- what it's offered ----
  const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Porch', $1) RETURNING id", [ann.id]);
  await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch.id, ann.id]);
  const gallery = require("../../src/lib/game/start-gallery/index.js");
  const wz = await lib("lib/server/start-spec.ts").wizardOptions(ann, lan, couch.id).catch((e) => ({ said: e.message }));
  log("NOTE  Start a game offers:", wz.wizard ? gallery.galleryFor(wz.wizard.page).filter((g) => g.state === "plays").map((g) => g.id).join(", ") || "nothing" : wz.said ?? wz.blocked);
  const lob = await lib("lib/server/show-lobbies.ts").lobbyPage(lan, null, ann.id).catch((e) => ({ said: e.message }));
  log("NOTE  its lobbies:", lob.lobbies ? lob.lobbies.filter((l) => l.open === true).map((l) => l.kind).join(", ") : lob.said);

  // ---- begun: nobody on or off ----
  await q("UPDATE season_awards SET created_at = now() - interval '10 days' WHERE season_id = $1", [lan]);
  const aired = await q("SELECT air_at FROM season_episodes WHERE season_id = $1", [lan]);
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  await A.pasteNominees(ann, lan, answerOf(lanDay, (a) => (a[1].nominees.pop(), a[1].nominees.push({ name: "Somebody Else’s Film", likely: 5 }), a)));
  list = await A.awardsOf(lan);
  check(list.find((a) => a.name === "Best Picture").nominees.filter((n) => n.state === "in").map((n) => n.name).sort().join() === "Hollow Hill,Paper Moons,Salt: The Movie,The Long Ferry", "begun: an answer that comes in during the show puts nobody on and takes nobody off", await names(lan));
  await q("UPDATE season_episodes SET air_at = $2 WHERE season_id = $1", [lan, aired[0].air_at]);

  // ---- not announced yet ----
  const foot = await add(990502);
  const footDay = await dayOf(foot);
  const due = new Date(now + 5 * DAY).toISOString().slice(0, 10);
  bot.asked.length = 0;
  bot.answer = () => JSON.stringify({ announced: false, when: due });
  s = await ready(foot);
  check(s.status === "done" && s.waits?.includes("The nominees come out") && bot.asked.length === 1, "not out: it waits, and says the day they come out", [s.status, s.waits, s.message]);
  const quiet = (await q("SELECT told_at FROM season_fills WHERE season_id = $1", [foot]))[0];
  check(!!quiet.told_at && (await q("SELECT count(*)::int AS n FROM season_awards WHERE season_id = $1", [foot]))[0].n === 0, "not out: nobody's told it's ready");
  const nextAt = await fills.fillsNextAt();
  check(nextAt && Math.abs(nextAt.getTime() - Date.parse(`${due}T00:00:00Z`)) < 1.5 * DAY, "not out: the clock's asked to come back that day", String(nextAt));
  await fills.runDueFill(o);
  check(bot.asked.length === 1, "not out: nobody's asked before then", bot.asked.length);
  await q("UPDATE award_reads SET due_on = current_date - 1 WHERE season_id = $1 AND source = 'bot'", [foot]);
  await later(foot, 5);
  bot.answer = () => answerOf(footDay);
  await fills.runDueFill(o);
  await settle();
  check(bot.asked.length === 2 && (await A.nomineesIn(foot)) === "asked", "not out: the day after, it's asked again and they're in", [bot.asked.length, await names(foot)]);

  // ---- our bot away, no page: the paste ----
  const ember = await add(990503);
  const emberDay = await dayOf(ember);
  bot.down = true;
  s = await ready(ember);
  check((await kindOf(ember)).up && s.status === "going" && (await A.nomineesIn(ember)) === "none", "no bot: its rules are in and its nominees wait", [s.status, s.message]);
  const { prompt } = await fills.fillPrompt(ann, ember);
  check(/The 12th ZT Ember Awards/.test(prompt), "no bot: the question to paste names the night", prompt.slice(0, 200));
  const no = async (answer) => fills.fillPaste(ann, ember, answer, o).then(() => "taken", (e) => e.message);
  const lastYear = `${Number(emberDay.slice(0, 4)) - 1}${emberDay.slice(4)}`;
  check(/isn't|not this one/.test(await no(answerOf(lastYear))) && (await A.nomineesIn(ember)) === "none", "the paste: another year's list is refused, in words", await no(answerOf(lastYear)));
  check((await no("Sorry, I couldn't find it.")) !== "taken", "the paste: no answer at all is refused");
  check((await no(answerOf(emberDay))) === "taken" && (await A.nomineesIn(ember)) === "asked", "the paste: this year's is in", await names(ember));
  await settle();
  check((await fills.fillState(ember)).status === "done" && !(await fills.fillPrompt(ann, ember).then(() => true, () => false)), "the paste: it's all in, with nothing left to paste", (await fills.fillState(ember)).status);

  // ---- by hand, then everybody again ----
  const act = (await A.awardsOf(ember)).find((a) => a.name === "Best Actress");
  await A.fixAwards(ann, ember, { do: "nominee", award: act.key, nominee: act.nominees.find((n) => n.name === "Flo Garnet").key, name: "Flora Garnet" });
  await A.fixAwards(ann, ember, { do: "add", award: act.key, name: "Lee Moss", for: "Hollow Hill" });
  await A.fixAwards(ann, ember, { do: "order", awards: (await A.awardsOf(ember)).map((a) => a.key).reverse() });
  const byHand = await names(ember);
  outside.pages.set("12th ZT Ember Awards", { rev: 7, text: pageOn("before.txt", emberDay) });
  await A.pasteNominees(ann, ember, answerOf(emberDay));
  await A.awardsDaily();
  const after = await names(ember);
  check(byHand.every((x) => after.includes(x)) && byHand.join("|") === after.filter((x) => byHand.includes(x)).join("|"), "by hand: the name, the one added and the order stand, with the page and the paste both in after", [byHand, after]);
  check(after.some((x) => /Song/.test(x)), "its page, up later: the award our question left out is there the next day", after);
  const desk = await A.deskAwards(ember);
  check(desk.reads.map((r) => r.source).sort().join() === "hand,page,paste" && !JSON.stringify(desk).includes('"likely"'), "the desk: who's said what, and never who's thought likeliest");

  // ---- a ceremony that's been ----
  const harbor = await add(990504);
  const harborDay = await dayOf(harbor);
  outside.pages.set("12th ZT Harbor Awards", { rev: 3, text: pageOn("after.txt", harborDay) });
  s = await ready(harbor);
  check((await A.awardsOf(harbor)).length >= 3, "held already: added after the night, it takes its list from its page", await names(harbor));

  // ---- a page that won't answer stops nothing ----
  outside.wikiDown = true;
  check((await A.readNominations(lan)) === true || (await A.nomineesIn(lan)) === "asked", "a page that won't answer costs nothing that was in");
  outside.wikiDown = false;

  // ---- added before this, as a talk show ----
  const asTalk = async (listing, n) => {
    const sid = await add(listing);
    await q("UPDATE shows SET kind = 'talk', castaway_term = 'Guest', set_up_at = now() WHERE id = (SELECT show_id FROM show_seasons WHERE id = $1)", [sid]);
    for (let i = 1; i <= n; i++) await q("INSERT INTO season_cast (season_id, name) VALUES ($1, $2)", [sid, `Host ${i}`]);
    return sid;
  };
  const [older, oldest] = [await asTalk(990505, 3), await asTalk(990506, 4)];
  const game = async (sid, archived) =>
    (
      await q(
        `INSERT INTO leagues (name, slug, join_code, created_by, state) SELECT 'ZT Night', $2, upper($2), $4, jsonb_build_object('players', '[]'::jsonb, 'castaways', '[]'::jsonb, 'settings', jsonb_build_object('showId', s.slug, 'wikiSeason', ss.season_number::text) || $3::jsonb)
           FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1 RETURNING id`,
        [sid, `zt${Math.random().toString(36).slice(2, 6)}`, archived ? '{"archivedAt":"2026-01-01"}' : "{}", ann.id]
      )
    )[0].id;
  const played = await game(oldest, false);
  check((await A.moveOver()) === 1, "before this: the one nobody's playing moves over");
  let [a1, a2] = [await kindOf(older), await kindOf(oldest)];
  check(a1.kind === "awards" && a1.n === 0 && a1.term === "Nominee", "before this: its hosts go, and it has nominees", a1);
  check(a2.kind === "talk" && a2.n === 4, "before this: one with a game going on it stays as it is, hosts and all", a2);
  await q(`UPDATE leagues SET state = jsonb_set(state, '{settings,archivedAt}', '"2026-01-01"') WHERE id = $1`, [played]);
  await A.moveOver();
  a2 = await kindOf(oldest);
  check(a2.kind === "awards" && a2.n === 4, "before this: that game over, it moves too, and keeps the people the game was played with", a2);

  // ---- a talk show's no award show ----
  bot.down = false;
  bot.asked.length = 0;
  bot.answer = () => "Sorry.";
  const chat = await add(990507);
  s = await ready(chat);
  k = await kindOf(chat);
  check(k.kind === "talk" && bot.asked[0]?.kind === "setup" && s.steps.every((x) => x.key !== "nominees") && (await A.awardsOf(chat)).length === 0, "not one: a talk show is asked how it works, as it was, and has no nominees", [k, bot.asked.map((a) => a.kind), s.steps]);

  const odd = errors.filter((e) => !/page: .*503|didn't answer|season-fill\]|tell/.test(e));
  check(odd.length === 0, "nothing went wrong along the way", odd.slice(0, 5));
  await settle();
  await tv.close();
  await bot.close();
  await lib("lib/server/pool.ts").pool.end();
  await own.end();
  if (!process.argv.includes("--keep")) await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.end();
  log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exit(failures ? 1 : 0);
}
main().catch((e) => {
  log(e);
  log(errors.slice(-10).join("\n"));
  process.exit(1);
});
