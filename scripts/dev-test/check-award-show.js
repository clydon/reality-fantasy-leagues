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

  // ---- what its night's called ----
  {
    const named = (await (await lib("lib/server/sports/game-names.ts")).sportsGameNames([lan])).get(lan)?.[1];
    const [{ name }] = await q("SELECT s.name FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [lan]);
    check(named?.long === "the show" && named.of === name, "its night is the show, of its own name, never Episode 1", named);
    const head = (await (await lib("lib/server/show-space.ts")).seasonHeaders([lan])).get(lan);
    check(head?.awards === 4 && head.gameNames?.[1]?.of === name, "and its page knows both: its name, and that its awards are in", [head?.awards, head?.gameNames]);
  }

  // ---- what it's offered ----
  const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Porch', $1) RETURNING id", [ann.id]);
  await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch.id, ann.id]);
  const gallery = require("../../src/lib/game/start-gallery/index.js");
  const wz = await lib("lib/server/start-spec.ts").wizardOptions(ann, lan, couch.id).catch((e) => ({ said: e.message }));
  log("NOTE  Start a game offers:", wz.wizard ? gallery.galleryFor(wz.wizard.page).filter((g) => g.state === "plays").map((g) => g.id).join(", ") || "nothing" : wz.said ?? wz.blocked);
  const lob = await lib("lib/server/show-lobbies.ts").lobbyPage(lan, null, ann.id).catch((e) => ({ said: e.message }));
  log("NOTE  its lobbies:", lob.lobbies ? lob.lobbies.filter((l) => l.open === true).map((l) => l.kind).join(", ") : lob.said);

  // ---- the smaller questions: how likely, the short words, and when it starts ----
  const W = lib("lib/server/award-asks.ts");
  const likely = async (name) => (await A.awardsOf(lan)).find((x) => x.name === name).nominees.map((n) => n.likely);
  const coded = (text, part = text) => [...part.matchAll(/^([B-DF-HJ-NP-TV-XZ]{3}) (.+)$/gm)].map((m) => [m[1], m[2]]);
  const copied = (text) => /Copy this exactly: (\S+)/.exec(text)?.[1];
  bot.asked.length = 0;
  bot.answer = (text) => {
    if (/out of 100/.test(text)) return `Checked it.\n${copied(text)}&a=${coded(text).map(([c], i) => `${c}${[70, 30][i] ?? 0}`).join(",")}`;
    // (Salt's a dash: nothing true to say of it.)
    if (/Write one line on each/.test(text)) return coded(text).map(([c, what]) => `${c} | ${/^Salt/.test(what) ? "—" : "A widow takes a job on a river ferry."}`).join("\n");
    const [front, people] = text.split(/^THE PEOPLE/m);
    const [aw, songs] = front.split(/^THE SONGS/m);
    return [...coded(text, aw).map(([c], i) => `${c} | Long ${i} | Short ${i} | What it is for | ${4 - (i % 4)}`), ...coded(text, songs ?? "").map(([c]) => `${c} | Ira Stone`), ...coded(text, people ?? "").map(([c]) => `${c} | Low Tide`)].join("\n");
  };
  const had = await likely("Best Picture");
  check((await W.awardAskDue())?.ask === "chances", "how likely: asked by itself, for the award that has none", await W.awardAskDue());
  await fills.runDueFill(o);
  check(bot.asked.length === 1 && !/Best Picture/.test(bot.asked[0].prompt) && (await likely(song.name)).join() === "70,30" && (await likely("Best Picture")).join() === had.join(), "how likely: it's in, and the others are as they were", await likely(song.name));
  await fills.runDueFill(o);
  const again = () => q("SELECT facts_at FROM award_nominees WHERE season_id = $1 AND award_key = $2 AND for_what <> ''", [lan, song.key]);
  const words = await W.awardWords(lan);
  check(words.awards.size === 4 && words.awards.get(list[0].key).known === 4 && words.works.size === 0 && words.people.get("edie frost") === "Low Tide", "the short words: an award's, a person's", [[...words.awards], [...words.works], [...words.people]]);
  check((await W.awardAskDue())?.ask === "lines", "the films' lines: asked by themselves, after the words", await W.awardAskDue());
  await fills.runDueFill(o);
  const lined = (await W.awardWords(lan)).works;
  const dashes = [...lined].filter(([, x]) => !x).map(([k]) => k);
  check(lined.get("long ferry") === "A widow takes a job on a river ferry." && dashes.length === 1 && (await W.awardAskDue())?.ask !== "lines", "the films' lines: one each, and a dash isn't asked again tomorrow", [...lined]);
  const weekOn = () => q("UPDATE award_words SET said_at = now() - interval '8 days' WHERE season_id = $1", [lan]).then(() => q("UPDATE award_reads SET tried_at = now() - interval '8 days' WHERE season_id = $1 AND source = 'lines'", [lan]));
  await weekOn();
  const second = await W.awardAskDue();
  await fills.runDueFill(o);
  const reasked = bot.asked[bot.asked.length - 1].prompt;
  check(second?.ask === "lines" && coded(reasked).length === 1, "the films' lines: a week on a dash is asked about once more, by itself", [second, coded(reasked)]);
  await weekOn();
  check((await W.awardAskDue())?.ask !== "lines", "the films' lines: and never a third time", await W.awardAskDue());
  const sung = await again();
  check(words.songs.size > 0 && [...words.songs.values()].every((x) => x === "Ira Stone") && sung.length > 0 && sung.every((x) => x.facts_at == null), "who sings a film's song: told, and its picture is looked up again by them", [[...words.songs], sung]);
  const was = (await q("SELECT air_at, runtime_min, title FROM season_episodes WHERE season_id = $1", [lan]))[0];
  await q("UPDATE season_episodes SET air_at = now() + interval '2 days' WHERE season_id = $1", [lan]);
  const due0 = await W.awardAskDue();
  check(due0?.ask === "starts" && due0.at < Date.now(), "when it starts: asked in the last days", due0);
  await q("UPDATE season_episodes SET air_at = $2 WHERE season_id = $1", [lan, was.air_at]);
  const listed = { number: 1, airAt: was.air_at.toISOString(), at: was.air_at.getTime(), day: null, runtimeMin: was.runtime_min, title: was.title };
  const early30 = new Date(was.air_at.getTime() - 30 * 60_000);
  await A.saidStart(lan, "bot", early30);
  const airs = async () => (await q("SELECT air_at, runtime_min FROM season_episodes WHERE season_id = $1", [lan]))[0];
  check((await airs()).air_at.getTime() === early30.getTime() && (await airs()).runtime_min === was.runtime_min + 30, "when it starts: half an hour earlier than its listing says, it's that, and it ends when it did", await airs());
  await lib("lib/server/air-hours.ts").writeListed({ query: (...x) => own.query(...x) }, lan, [listed], new Date());
  check((await airs()).air_at.getTime() === early30.getTime(), "when it starts: the listing read again the next day doesn't put it back", await airs());
  await A.saidStart(lan, "bot", new Date(was.air_at.getTime() + 30 * 60_000));
  await lib("lib/server/air-hours.ts").writeListed({ query: (...x) => own.query(...x) }, lan, [listed], new Date());
  check((await airs()).air_at.getTime() === was.air_at.getTime(), "when it starts: said later than the listing, the listing's stands", await airs());

  // ---- a ballot, started as the app starts one ----
  const one = { spec: 1, span: { from: 1, to: 1 }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: "Pick the winners", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1, awards: true }] };
  const begun = await lib("lib/server/start-spec.ts").startFromSpec(ann, lan, couch.id, { spec: one, pace: "own", tell: false }).catch((e) => ({ said: e.message }));
  const [kept] = begun.leagueId ? await q("SELECT state->'settings' AS s FROM leagues WHERE id = $1", [begun.leagueId]) : [];
  check(kept && !kept.s.ownPace, "a ballot started at your own pace still locks when the show starts", begun);
  const wide = JSON.stringify(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`${i}-best-performance-by-a-female-actor-in-a-limited-series-o`, `${i}-somebody-with-a-long-name`])));
  const fits = begun.leagueId && (await q("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, 'wide', 'see', 1, $2::jsonb) RETURNING 1", [begun.leagueId, wide]).then(() => true, (e) => e.message));
  check(fits === true && wide.length > 2000, "a ballot of thirty awards with long names can be saved", fits);
  await settle();
  if (begun.leagueId) await q("DELETE FROM leagues WHERE id = $1", [begun.leagueId]);

  // ---- one night: nobody's told of an episode, and its bingo isn't a weekly one ----
  const EPISODE = /\b(episode|ep \d|finale|premiere|season|weekly)\b/i;
  const card = { spec: 1, span: { from: 1, to: 1 }, get: { by: "card" }, score: { by: "lines" }, rank: { by: "total" } };
  const night = await lib("lib/server/start-spec.ts").startFromSpec(ann, lan, couch.id, { spec: card, name: "Weekly Bingo", pace: "live", tell: true }).catch((e) => ({ said: e.message }));
  const Push = lib("lib/server/push-events.ts");
  Push.notifyPlanned({ planId: crypto.randomUUID(), userIds: [ann.id], seasonId: lan, host: "Bo", episode: 1, live: true, at: Date.now() + 86_400_000 });
  await settle();
  const stood = night.leagueId ? await lib("lib/server/couch-hub.ts").gameWordsAt(ann.id, night.leagueId, 0) : null;
  const told = (await q("SELECT title, body, safe FROM notifications WHERE season_id = $1", [lan])).flatMap((n) => [n.title, n.body, ...Object.values(n.safe ?? {})].filter((x) => typeof x === "string"));
  check(night.name === "Bingo", "one night: a game on it goes by what it is, with no other night to tell it from", night);
  check(!!stood && !/^Starts|\bEp\b|pisode/.test(stood.glance.line), "one night: a game's line says what it is, never an episode it starts on", stood?.glance);
  check(told.some((x) => /the show/i.test(x)) && !told.some((x) => EPISODE.test(x)), "one night: nobody's told of an episode", told);
  if (night.leagueId) await q("DELETE FROM leagues WHERE id = $1", [night.leagueId]);
  await q("DELETE FROM notifications WHERE season_id = $1", [lan]);

  // ---- begun: nobody on or off ----
  await q("UPDATE season_awards SET created_at = now() - interval '10 days' WHERE season_id = $1", [lan]);
  const aired = await q("SELECT air_at FROM season_episodes WHERE season_id = $1", [lan]);
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  await A.pasteNominees(ann, lan, answerOf(lanDay, (a) => (a[1].nominees.pop(), a[1].nominees.push({ name: "Somebody Else’s Film", likely: 5 }), a)));
  list = await A.awardsOf(lan);
  check(list.find((a) => a.name === "Best Picture").nominees.filter((n) => n.state === "in").map((n) => n.name).sort().join() === "Hollow Hill,Paper Moons,Salt: The Movie,The Long Ferry", "begun: an answer that comes in during the show puts nobody on and takes nobody off", await names(lan));

  // ---- who won, while it's on ----
  const N = lib("lib/server/award-night.ts");
  const bo = { id: "zt_aw_bo", name: "Bo", username: "zt_aw_bo" };
  await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ('zt_aw_bo', 'Bo', 'zt_aw_bo@example.com', true, 'zt_aw_bo', 'zt_aw_bo', true, now() - interval '60 days', now())`);
  const [other] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Cellar', $1) RETURNING id", [bo.id]);
  await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2), ($3, $2)", [other.id, bo.id, couch.id]);
  const keyOf = (name) => list.find((a) => a.name === name).key;
  const nom = (name, who) => list.find((a) => a.name === name).nominees.find((n) => n.name === who).key;
  const [actress, picture, director] = [keyOf("Best Actress"), keyOf("Best Picture"), keyOf("Best Director")];
  const refused = (p) => p.then(() => null, (e) => e.status ?? e.message);
  await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
  check((await refused(N.sayWon(ann, lan, couch.id, actress, [nom("Best Actress", "Edie Frost")]))) === 409, "the night: nobody says who won before it's begun");
  check((await N.nightsOn()).on.length === 0 && Math.abs((await N.nightsOn()).next - Date.now() - 3_600_000) < 60_000, "the night: the reader waits for it to start", await N.nightsOn());
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  let won = await N.sayWon(ann, lan, couch.id, actress, [nom("Best Actress", "Zoë Hale")]);
  check(won?.winners.length === 1 && !won.final && (await N.wonOf(lan, other.id)).size === 0 && (await N.wonOf(lan, null)).size === 0, "a tap: it counts for that couch at once, and nobody else hears of it", won);
  check((await refused(N.sayWon(ann, lan, couch.id, actress, ["nobody"]))) === 400, "a tap: only somebody who's up for it");
  outside.pages.set("12th ZT Lantern Awards", { rev: 2, text: pageOn("after.txt", lanDay) });
  check((await N.readNight(lan)) && (await N.wonOf(lan, null)).size === 0, "the page: said once, it's nobody's yet");
  // (Ann's tap was five minutes ago, and the page has said its own for one.)
  await q("UPDATE award_voices SET since = since - CASE WHEN source = 'page' THEN interval '1 minute' ELSE interval '5 minutes' END WHERE season_id = $1", [lan]);
  await N.lookAtNights();
  won = await N.wonOf(lan, null);
  check(won.size === 3 && !won.get(picture).final && won.get(actress).winners.length === 2, "the page: said again a minute on, by a page nobody's touched, it counts for everybody as one source so far; a tie's both", [...won]);
  won = await N.wonOf(lan, couch.id);
  check(won.get(actress).against.length === 1 && won.get(director).by.join() === "page", "the page and the couch differ: the later one counts, and both are there", [...won]);
  check((await N.toldTo(bo.id, lan)).size === 0 && [...(await N.toldTo(ann.id, lan))].join() === actress, "told: only the one she said herself, and nobody else of it");

  // (Long shots pay more and what's left goes to the favorite; the way a ballot comes, a plain count with guesses, is checked on its own below.)
  const plainAsk = { id: "see", ask: "Pick the winners", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1, awards: true };
  const ask = { ...plainAsk, longShots: true, left: "favorite" };
  const S = require("../../src/lib/game/state-logic.js");
  const st = S.defaultState();
  S.ensureNextEpisode(st);
  const [slug] = await q("SELECT s.slug, ss.season_number AS n FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [lan]);
  S.updateSettings(st, "showId", slug.slug);
  S.updateSettings(st, "wikiSeason", slug.n);
  st.players = [{ id: "p-ann", name: "Ann", color: "#000" }, { id: "p-bo", name: "Bo", color: "#111" }];
  S.updateSettings(st, "setupComplete", true);
  const problems = S.setGame(st, { spec: 1, span: { from: 1, to: 1 }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [ask] }, { ctx: { moments: [], results: false, winner: false, roles: [], grouped: false } });
  const [ballot] = await q("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ('ZT Ballot', 'zt-ballot', 'ZTBALL', $1, $2, $3) RETURNING id", [JSON.stringify(st), ann.id, couch.id]);
  await q("INSERT INTO league_memberships (league_id, user_id, role, player_id) VALUES ($1, $2, 'commissioner', 'p-ann'), ($1, $3, 'member', 'p-bo')", [ballot.id, ann.id, bo.id]);
  const picks = (o) => JSON.stringify(o);
  await q("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1, 'p-ann', 'see', 1, $2), ($1, 'p-bo', 'see', 1, $3)", [
    ballot.id, picks({ [actress]: nom("Best Actress", "Zoë Hale"), [picture]: nom("Best Picture", "The Long Ferry") }), picks({ [actress]: nom("Best Actress", "Edie Frost"), [picture]: nom("Best Picture", "Paper Moons") }),
  ]);
  await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
  check((await A.picked(lan)) && (await W.setChances(lan, { [picture]: { [nom("Best Picture", "Hollow Hill")]: 90 } })) === 0 && (await W.awardAskDue())?.ask !== "chances", "somebody's picked: what a pick's worth never moves again");
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  const P = lib("lib/server/answer-points.ts");
  const tableOf = async (playerId, mark) => {
    const w = await P.walked({ leagueId: ballot.id, state: st, playerId, mark });
    const Sp = require("../../src/lib/game/game-spec/index.js");
    const out = Sp.pointsFor(ask, Sp.verdictOf(ask, 1, w.facts), w.rows.map((r) => ({ playerId: r.playerId, answer: r.answer })), w.facts);
    return ["p-ann", "p-bo"].map((p) => out.get(p) ?? 0);
  };
  check(problems.length === 0, "the ballot: a game on a show with no cast", problems);
  // (Zoë Hale's at 10 in 100: 10 points. Edie Frost's at 60: 2. Paper Moons' at 25: 4.)
  const [whole, hers, his] = [await tableOf("p-ann", null), await tableOf("p-ann", 0), await tableOf("p-bo", 0)];
  // (Neither of them picked Best Director, and its favorite won it: a point each.)
  check(whole.join() === "11,7", "the ballot: everybody right at each pick's own worth, both halves of a tie whole", whole);
  check(hers.join() === "10,2" && his.join() === "0,0", "the ballot: everybody's picks, over the awards each of them has been told", [hers, his]);
  check((await N.openAwards(bo, lan, couch.id, picture)).join() === picture && (await tableOf("p-bo", 0)).join() === "0,4", "told: tapped open, that award's in his table and no other");
  // (As if the page had only just begun to say it.)
  await q("UPDATE award_voices SET since = since + interval '1 minute', last = last + interval '1 minute' WHERE season_id = $1 AND source = 'page'", [lan]);
  const inBy = async (at) => N.ready(await N.wonOf(lan, couch.id, bo.id), at).sort().join();
  check((await inBy(Date.now() - 3_600_000)) === "" && (await inBy(Date.now() + 60_000)) === "", "a clock that's behind is told of nothing, nor one at the very second", await inBy(Date.now()));
  await q("UPDATE award_voices SET since = since - interval '2 minutes' WHERE season_id = $1", [lan]);
  check((await inBy(Date.now())) === [actress, director, picture].sort().join() && [...(await N.toldTo(bo.id, lan))].join() === picture, "one that's gone past them: there's a winner to open, and he's told none of them", [await inBy(Date.now()), ...(await N.toldTo(bo.id, lan))]);
  await N.answerSaid(lan, "bot", { [picture]: [nom("Best Picture", "Paper Moons")] });
  check((await N.wonOf(lan, null)).get(picture).final, "two that agree: settled");
  // (The morning after: what the page alone says is asked about, and only that.)
  await q("UPDATE season_episodes SET air_at = now() - interval '12 hours' WHERE season_id = $1", [lan]);
  await q("INSERT INTO show_follows (user_id, season_id, following) VALUES ($1, $2, true) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true", [ann.id, lan]);
  bot.asked.length = 0;
  bot.answer = (text) => {
    // As ChatGPT would write it: the address it's told to copy, with the code written beside each winner.
    const copy = /Copy this exactly: (\S+)/.exec(text)?.[1];
    return `Checked it.\n\`${copy}&a=${/^([A-Z]{3}) Ada Quill/m.exec(text)?.[1]}\``;
  };
  const dueNow = await N.winnersDue();
  await fills.runDueFill(o);
  const asked = bot.asked.find((a) => /Ada Quill/.test(a.prompt));
  check(dueNow?.seasonId === lan && asked && /^Best Actress$/m.test(asked.prompt) && !/^Best Picture$/m.test(asked.prompt), "the morning after: our bot's asked only about what isn't settled", [dueNow, bot.asked.map((a) => a.prompt.slice(-700))]);
  check((await N.wonOf(lan, null)).get(director)?.final, "the morning after: its answer and the page's agree, and that's settled", [...(await N.wonOf(lan, null))]);
  check((await N.winnersDue())?.at > Date.now() + 19 * 3_600_000, "the morning after: it isn't asked again till tomorrow", await N.winnersDue());
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  await N.answerSaid(lan, "desk", { [picture]: [nom("Best Picture", "Hollow Hill")] }, ann.id);
  check((await N.wonOf(lan, null)).get(picture).winners[0] === nom("Best Picture", "Hollow Hill") && (await tableOf("p-ann", null)).join() === "11,3", "put right at the desk: it's over everybody, and the points follow");
  await N.deskUnsaid(lan, picture);
  await N.sayWon(bo, lan, couch.id, actress, []);
  check((await N.wonOf(lan, couch.id)).get(actress).against.length === 0, "a tap taken back, by anybody on the couch: the page's word stands alone");
  outside.pages.set("12th ZT Lantern Awards", { rev: 4, text: pageOn("before.txt", lanDay) });
  await N.readNight(lan);
  check((await N.wonOf(lan, null)).size === 3, "a page that empties says nothing: nothing changes");
  await q("DELETE FROM leagues WHERE id = $1", [ballot.id]);

  // ---- the ballot's own page ----
  const B = lib("lib/server/ballot.ts");
  await q("DELETE FROM award_told WHERE season_id = $1", [lan]);
  await q("DELETE FROM award_voices WHERE season_id = $1", [lan]);
  await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
  const [two] = await q("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ('ZT Ballot', 'zt-ballot2', 'ZTBAL2', $1, $2, $3) RETURNING id", [JSON.stringify(st), ann.id, couch.id]);
  await q("INSERT INTO league_memberships (league_id, user_id, role, player_id) VALUES ($1, $2, 'commissioner', 'p-ann'), ($1, $3, 'member', 'p-bo')", [two.id, ann.id, bo.id]);
  const page = (u, at) => B.ballotPage(u, lan, two.id, at);
  const award = async (u, k, at) => (await page(u, at)).awards.find((x) => x.key === k);
  const pick = (u, k, n, more) => B.pickAward(u, lan, { league: two.id, award: k, pick: n, ...more });
  let p = await page(ann);
  check(p.awards.length === 4 && p.open && !p.guest && p.people.length === 2 && p.awards.every((x) => x.pick === null && x.on === null && !x.covered && !x.won), "the page, nothing picked: every award, and nothing of anybody's", p.awards.map((x) => [x.key, x.pick, x.on]));
  check(p.awards[3].key === actress && p.awards.find((x) => x.key === picture).short === "Short 1" && p.awards[3].nominees.find((n) => n.name === "Edie Frost").line === "Low Tide" && p.awards[3].nominees.find((n) => n.name === "Edie Frost").favorite, "the page: the one everybody waits for last of the first five, its short words, and the favorite", p.awards.map((x) => [x.key, x.short]));
  // Every one tapped at once, as quick thumbs do.
  await Promise.all([pick(ann, actress, nom("Best Actress", "Edie Frost")), pick(ann, picture, nom("Best Picture", "Paper Moons")), pick(ann, director, p.awards.find((x) => x.key === director).nominees[0].key)]);
  await pick(bo, actress, nom("Best Actress", "Edie Frost"));
  p = await page(ann);
  check(p.people.find((x) => x.you).picked === 3 && p.awards.find((x) => x.key === actress).on[nom("Best Actress", "Edie Frost")].length === 2, "three picks at once: all three are kept, and who's with you is there", p.people);
  const unseen = await award(bo, picture);
  check(unseen.picked === 1 && unseen.on === null && !JSON.stringify(unseen).includes("p-ann"), "a friend's pick: how many, and not which, till you've picked that one", unseen.on);
  check(p.people.find((x) => x.id === "p-bo").same === 1 && p.people.find((x) => x.id === "p-bo").both === 1, "how alike: one of one", p.people);
  await pick(ann, director, null);
  check((await page(ann)).people.find((x) => x.you).picked === 2 && (await refused(pick(ann, actress, "nobody"))) === 400, "a pick taken back; and only somebody who's up for it");
  const two2 = (u, seat) => B.ballotBeside(u, lan, two.id, seat);
  const near = await two2(bo, "p-ann");
  const rowOf = (x, k) => x.awards.find((y) => y.award === k);
  check(rowOf(near, actress).is === "same" && rowOf(near, picture).is === "hidden" && rowOf(near, picture).theirs === null && !JSON.stringify(near).includes(nom("Best Picture", "Paper Moons")) && near.awards.every((x) => !x.won && !x.deserved), "side by side: the same where it's the same, and what you haven't picked yet stays hidden", near.awards);
  check((await refused(two2(bo, "p-bo"))) === 404 && (await refused(two2(bo, "nobody"))) === 404, "side by side: with somebody who's in it, and not yourself");
  const should = (u, k, n) => B.sayDeserved(u, lan, { league: two.id, award: k, pick: n });
  check((await refused(should(ann, actress, nom("Best Actress", "Flo Garnet")))) === 409, "who deserved it: not before anybody's won it");
  // Somebody with no phone.
  const gran = await B.addHere(ann, lan, two.id, "  Gran ");
  await pick(ann, actress, nom("Best Actress", "Zoë Hale"), { seat: gran.id });
  p = await page(bo);
  check(p.people.find((x) => x.id === gran.id)?.phone === "Ann" && !p.people.find((x) => x.id === gran.id).yours && p.people.find((x) => x.id === gran.id).picked === 1, "no phone: they're in it, and everybody sees whose phone they're on", p.people);
  check((await refused(pick(bo, actress, nom("Best Actress", "Zoë Hale"), { seat: gran.id }))) === 403 && (await refused(B.dropHere(bo, lan, two.id, gran.id))) === 404 && (await refused(B.addHere(ann, lan, two.id, "gran"))) === 409, "no phone: nobody else picks for them or takes them off, and a name's one person's");
  // The phone in her hands: the page is hers, her pick and nobody's of theirs she hasn't matched, and no way onto it from any other phone.
  const onLoan = await B.ballotPage(ann, lan, two.id, null, gran.id);
  check(onLoan.you === gran.id && onLoan.holder === (await page(ann)).you && onLoan.awards.find((a) => a.key === actress).pick === nom("Best Actress", "Zoë Hale") && onLoan.awards.find((a) => a.key === picture).pick === null && onLoan.awards.find((a) => a.key === picture).on === null, "no phone: with the phone in their hands, the ballot's theirs", onLoan.people);
  check((await refused(B.ballotPage(bo, lan, two.id, null, gran.id))) === 404, "no phone: and only on the phone they're on");
  const hersNow = await pick(ann, picture, nom("Best Picture", "Paper Moons"), { seat: gran.id });
  check(hersNow.pick === nom("Best Picture", "Paper Moons") && hersNow.on?.[hersNow.pick]?.includes(gran.id), "no phone: what comes back of a pick is theirs", hersNow);
  await pick(ann, picture, null, { seat: gran.id });
  for (const n of ["Gus", "Flo", "Dot", "Abe"]) await B.addHere(ann, lan, two.id, n);
  check((await refused(B.addHere(ann, lan, two.id, "Una"))) === 409, "no phone: five on one phone is the most");
  await B.dropHere(ann, lan, two.id, (await page(ann)).people.find((x) => x.name === "Abe").id);
  check((await page(ann)).people.length === 6, "no phone: taken off again");
  // A guest: in the game by its link, and not on the couch.
  const cy = { id: "zt_aw_cy", name: "Cy", username: "zt_aw_cy" };
  await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ('zt_aw_cy', 'Cy', 'zt_aw_cy@example.com', true, 'zt_aw_cy', 'zt_aw_cy', true, now() - interval '60 days', now())`);
  await q("UPDATE leagues SET state = jsonb_set(state, '{players}', (state->'players') || '[{\"id\":\"p-cy\",\"name\":\"Cy\",\"color\":\"#222\",\"active\":true}]'::jsonb) WHERE id = $1", [two.id]);
  await q("INSERT INTO league_memberships (league_id, user_id, role, player_id) VALUES ($1, $2, 'member', 'p-cy')", [two.id, cy.id]);
  await pick(cy, actress, nom("Best Actress", "Zoë Hale"));
  check((await refused(B.sayAward(cy, lan, { league: two.id, award: actress, winners: [nom("Best Actress", "Zoë Hale")] }))) === 409, "before it starts: nobody says who won");
  const before = await page(bo);
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  check((await refused(pick(ann, actress, nom("Best Actress", "Zoë Hale")))) === 409 && (await refused(B.dropHere(ann, lan, two.id, gran.id))) === 409 && (await refused(pick(ann, actress, nom("Best Actress", "Flo Garnet"), { seat: gran.id }))) === 409 && !(await page(ann)).open, "begun: nothing's picked or changed, for anybody");
  check((await award(bo, picture)).on !== null, "begun: everybody's picks are there, picked or not");
  // One tapped before it started, on a phone with no signal, that gets here once it has: it counts, and nothing else on the ballot moves. Tapped after the start, it doesn't.
  {
    const MIN = 60_000, onPhone = () => `zt-aw-phone-1.${Date.now()}`;
    await q("DELETE FROM phone_clocks WHERE user_id = $1", [bo.id]);
    await q("INSERT INTO phone_clocks (user_id, phone, off_ms, since, seen_at) VALUES ($1, 'zt-aw-phone-1', 0, now() - interval '1 day', now() - interval '1 hour')", [bo.id]);
    await q("UPDATE season_episodes SET air_at = now() - interval '3 minutes' WHERE season_id = $1", [lan]);
    const mineOf = async () => Object.fromEntries((await page(bo)).awards.map((a) => [a.key, a.pick]));
    const had = await mineOf(), other = (await award(bo, picture)).nominees.find((n) => n.key !== had[picture]).key;
    const late = (ago, n) => pick(bo, picture, n, { tapped: Date.now() - ago, wall: Date.now() - ago, phone: onPhone() });
    const no = await refused(late(2 * MIN, other));
    check(no >= 400 && JSON.stringify(await mineOf()) === JSON.stringify(had), "no signal: tapped after it started, it isn't taken", [no, had, await mineOf()]);
    const r = await late(4 * MIN, other).catch((e) => e.message);
    check(r.pick === other && JSON.stringify(await mineOf()) === JSON.stringify({ ...had, [picture]: other }), "no signal: tapped before it started and here three minutes after, it counts, and no other pick moves", [r, had, await mineOf()]);
    await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
    await pick(bo, picture, had[picture]);
    await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  }
  // The same picks as a ballot comes: a point each, nobody called the favorite, and what somebody left is a guess of their own.
  const Ballot = require("../../src/lib/game/awards/ballot.js");
  const way = async (o) => {
    const [{ state }] = await q("SELECT state FROM leagues WHERE id = $1", [two.id]);
    const wrong = S.setGame(state, { ...S.gameOf(state), ask: [{ ...plainAsk, ...o }] }, { ctx: { moments: [], results: false, winner: false, roles: [], grouped: false } });
    if (wrong?.length) throw new Error(JSON.stringify(wrong));
    await q("UPDATE leagues SET state = $2 WHERE id = $1", [two.id, JSON.stringify(state)]);
  };
  const inAll = (x, f) => x.awards.every((a) => a.nominees.every(f));
  const shown = await page(bo);
  check(shown.longShots && shown.leaves === "favorite" && !inAll(shown, (n) => n.worth === 1) && !inAll(shown, (n) => !n.favorite), "long shots pay more: what each is worth, and the favorite marked", [shown.longShots, shown.leaves]);
  await way({});
  const count = await page(bo);
  check(!count.longShots && count.leaves === "guess" && inAll(count, (n) => n.worth === 1 && !n.favorite) && count.awards.every((a) => a.flat) && !/likely|draw|chance/.test(JSON.stringify(count)), "a plain count: a point each, no favorite, and nothing of who's likely", [count.longShots, count.leaves]);
  // Who's likely never reaches a phone before that award's uncovered on it: everything a phone can ask for, with the chances turned upside down, comes back letter for letter the same. (What's been guessed
  // for somebody is drawn by the chances, so it's left out of this: one draw apiece says nothing of who's ahead.)
  const QA = lib("lib/server/answers.ts");
  const GUESSED = new Set(["guess", "guesses", "leftOn", "left", "filled"]);
  const everything = async (u, friend, k = []) => {
    const all = await page(u);
    const out = { all, beside: await two2(u, friend), questions: await QA.gameQuestions(u, lan, two.id).catch((e) => e.message), more: [] };
    for (const a of all.awards) for (const n of a.nominees) out.more.push(await B.nomineeMore(u, lan, two.id, a.key, n.key));
    for (const a of k) out.more.push(await pick(u, a, all.awards.find((x) => x.key === a).pick).catch((e) => e.message));
    return JSON.stringify(out, (key, v) => (GUESSED.has(key) ? undefined : v));
  };
  const turned = async (but, f) => {
    const was = await q("SELECT award_key, key, likely FROM award_nominees WHERE season_id = $1 AND likely IS NOT NULL AND NOT (award_key = ANY($2))", [lan, but]);
    for (const a of new Set(was.map((n) => n.award_key))) {
      const of = was.filter((n) => n.award_key === a).sort((x, y) => x.likely - y.likely);
      for (const [i, n] of of.entries()) await q("UPDATE award_nominees SET likely = $4 WHERE season_id = $1 AND award_key = $2 AND key = $3", [lan, a, n.key, of[of.length - 1 - i].likely]);
    }
    const r = await f();
    for (const n of was) await q("UPDATE award_nominees SET likely = $4 WHERE season_id = $1 AND award_key = $2 AND key = $3", [lan, n.award_key, n.key, n.likely]);
    return r;
  };
  const apartAt = (x, y) => (x === y ? null : ((i) => [x.slice(Math.max(0, i - 60), i + 60), y.slice(Math.max(0, i - 60), i + 60)])([...x].findIndex((c, i) => c !== y[i])));
  const silent = async (u, friend, k, but = []) => ((x) => apartAt(x[0], x[1]))([await everything(u, friend, k), await turned(but, () => everything(u, friend, k))]);
  check((await silent(bo, "p-ann", [])) === null, "who's likely: with picks shut, nothing that reaches a phone says", await silent(bo, "p-ann", []));
  await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
  check((await silent(ann, "p-bo", [actress, picture])) === null && (await silent(bo, "p-ann", [actress])) === null, "who's likely: with picks open, nothing that reaches a phone says", await silent(ann, "p-bo", [actress, picture]));
  await way({ longShots: true });
  check((await silent(ann, "p-bo", [])) !== null, "who's likely: where long shots pay more it does say, so the check above would notice");
  await way({});
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  // At the results: one that's uncovered says whether the favorite had it, to whoever's uncovered it and nobody else.
  const favoriteIs = async (k) => (await q("SELECT key FROM award_nominees WHERE season_id = $1 AND award_key = $2 AND state = 'in' ORDER BY likely DESC LIMIT 1", [lan, k]))[0].key;
  const [starFav, filmFav] = [await favoriteIs(actress), await favoriteIs(picture)];
  const notThem = (x, k, not) => x.awards.find((a) => a.key === k).nominees.find((n) => n.key !== not).key;
  const upset = notThem(count, picture, filmFav);
  check(!/"favorites?":(?!false|null)/.test(JSON.stringify(count)), "the favorite, at the results: nothing of it while nothing's uncovered");
  const nightA = await B.sayAward(ann, lan, { league: two.id, award: actress, winners: [starFav] });
  const nightB = await B.sayAward(ann, lan, { league: two.id, award: picture, winners: [upset] });
  check(nightA.awards[0].won.favorite === starFav && nightB.awards[0].won.favorite === filmFav && (await award(ann, picture)).won.favorite === filmFav, "the favorite, at the results: it says who most expected, whether they won it or not", [nightA.awards[0].won, nightB.awards[0].won]);
  check(nightB.favorites === null && (await page(ann)).favorites === null, "the favorites' count: not till the last one's uncovered");
  await q("UPDATE award_voices SET since = since - interval '2 minutes' WHERE season_id = $1", [lan]);
  check((await award(bo, actress)).covered && (await silent(bo, "p-ann", [])) === null, "the favorite: a winner that's in and still covered says nothing of it", await silent(bo, "p-ann", []));
  await B.openAward(bo, lan, { league: two.id, award: actress });
  check((await award(bo, actress)).won.favorite === starFav && (await silent(bo, "p-ann", [], [actress])) === null, "the favorite: uncovering one says nothing of the others'", await silent(bo, "p-ann", [], [actress]));
  // Nobody at 40, and nobody's chances known: nothing's said of a favorite.
  const starred = await q("SELECT key, likely FROM award_nominees WHERE season_id = $1 AND award_key = $2", [lan, actress]);
  await q("UPDATE award_nominees SET likely = 30 WHERE season_id = $1 AND award_key = $2", [lan, actress]);
  check((await award(ann, actress)).won.favorite === null, "the favorite: where nobody was at 40, nothing's said of one");
  await q("UPDATE award_nominees SET likely = NULL WHERE season_id = $1 AND award_key = $2", [lan, actress]);
  check((await award(ann, actress)).won.favorite === null, "the favorite: where nobody said how likely, nothing's said of one");
  for (const n of starred) await q("UPDATE award_nominees SET likely = $4 WHERE season_id = $1 AND award_key = $2 AND key = $3", [lan, actress, n.key, n.likely]);
  // Every one uncovered: how the favorites did, and whoever had more of the same ones right.
  const rest = count.awards.filter((a) => ![actress, picture].includes(a.key)).map((a) => a.key);
  for (const k of rest) await B.sayAward(ann, lan, { league: two.id, award: k, winners: [await favoriteIs(k)] });
  const ended = await page(ann);
  const hadOne = ended.awards.filter((a) => a.won.favorite);
  check(ended.ended && ended.favorites && ended.favorites.of === hadOne.length && ended.favorites.right === hadOne.filter((a) => a.won.winners.includes(a.won.favorite)).length, "the favorites' count, once every one's uncovered: how many they had, of those that had one", [ended.ended, ended.favorites]);
  check(ended.favorites.beat.every(({ id }) => ended.people.some((x) => x.id === id && x.playing)) && (await page(bo)).favorites === null, "the favorites' count: whoever beat them is in the game, and a friend who hasn't uncovered them all isn't told", ended.favorites);
  for (const k of count.awards.map((a) => a.key)) await B.sayAward(ann, lan, { league: two.id, award: k, winners: [] });
  await q("DELETE FROM award_told WHERE season_id = $1", [lan]);
  await q("DELETE FROM award_voices WHERE season_id = $1", [lan]);
  const said2 = lib("lib/server/outside-numbers.ts").chancesSaid;
  const were = await q("SELECT award_key, key, likely FROM award_nominees WHERE season_id = $1", [lan]);
  const withThem = await said2(lan);
  await q("UPDATE award_nominees SET likely = NULL WHERE season_id = $1", [lan]);
  const longOne = { ...one, ask: [{ ...plainAsk, longShots: true }] };
  const refusedLong = await lib("lib/server/start-spec.ts").startFromSpec(ann, lan, couch.id, { spec: longOne, tell: false }).then(() => "started", (e) => e.message);
  check(withThem === true && (await said2(lan)) === false && /said how likely/.test(refusedLong), "long shots pay more: only where somebody's said how likely they are", [withThem, refusedLong]);
  for (const n of were) await q("UPDATE award_nominees SET likely = $4 WHERE season_id = $1 AND award_key = $2 AND key = $3", [lan, n.award_key, n.key, n.likely]);
  const theirs = (x, id) => Object.fromEntries(x.awards.flatMap((a) => Object.entries(a.leftOn).flatMap(([k, ids]) => (ids.includes(id) ? [[a.key, k]] : []))));
  const drawn = Object.fromEntries(Ballot.ballotOf(await A.askableAwards(lan)).filter((a) => a.id !== actress).map((a) => [a.id, Ballot.guessOf(a, "p-bo")]));
  check(Object.keys(drawn).length === 3 && JSON.stringify(Object.entries(theirs(count, "p-bo")).sort()) === JSON.stringify(Object.entries(drawn).sort()) && JSON.stringify(theirs(await page(ann), "p-bo")) === JSON.stringify(theirs(count, "p-bo")), "guessed: every award somebody left, the same whoever looks and whenever", [theirs(count, "p-bo"), drawn]);
  await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
  const open2 = await page(bo);
  check(open2.awards.every((a) => !a.left && !Object.keys(a.leftOn).length && a.guess === (drawn[a.key] ?? null)) && (await page(ann)).awards.every((a) => !Object.keys(a.leftOn).length), "guessed: before it starts, yours are there for you to change, and nobody else's are said", open2.awards.map((a) => [a.key, a.guess]));
  const another = open2.awards.find((a) => a.key === picture).nominees.find((n) => n.key !== drawn[picture]).key;
  const changed = await pick(bo, picture, another);
  check(changed.pick === another && !(picture in changed.guesses) && changed.guesses[director] === drawn[director] && (await award(bo, picture)).guess === null, "guessed: yours to change till it starts, and the rest stay as they were", changed);
  const back = await pick(bo, picture, null);
  check(back.guesses[picture] === drawn[picture], "guessed: taken back, it's the same guess again", back);
  const none = (await page(ann)).people.find((x) => x.name === "Gus");
  check((await pick(ann, actress, null, { seat: none.id })).guesses && !Object.keys((await pick(ann, actress, null, { seat: none.id })).guesses).length, "guessed: nothing for somebody who's picked nothing");
  await q("UPDATE season_episodes SET air_at = now() - interval '20 minutes' WHERE season_id = $1", [lan]);
  // Everything read out: a point for each, picked or guessed, by the page and by the app's own table.
  const bp = await P.walked({ leagueId: two.id, state: (await q("SELECT state FROM leagues WHERE id = $1", [two.id]))[0].state, playerId: null, mark: null });
  const Sp2 = require("../../src/lib/game/game-spec/index.js");
  const see = new Map([[1, Ballot.ballotOf(await A.askableAwards(lan), Object.fromEntries(Object.entries({ ...drawn, [actress]: nom("Best Actress", "Zoë Hale") }).map(([k, v]) => [k, [v]])))]]);
  const got = Sp2.pointsFor(plainAsk, Sp2.verdictOf(plainAsk, 1, { ...bp.facts, see }), bp.rows.map((r) => ({ playerId: r.playerId, answer: r.answer })), { ...bp.facts, see });
  check((got.get("p-bo") ?? 0) === 3 && bp.facts.see.get(1).every((x) => x.left === "guess" && Object.values(x.worth).every((n) => n === 1)), "a plain count, by the app: his three guesses won and the one he picked didn't, a point each", [...got]);
  const beside2 = rowOf(await two2(bo, "p-ann"), picture);
  check(beside2.left.yours === drawn[picture] && beside2.yours === null && beside2.is !== "same" && beside2.is !== "split", "guessed: side by side, it's said as left, and it's no split", beside2);
  await way({ longShots: true, left: "favorite" });
  // What somebody left goes to the favorite, now it's shut; and before, nothing was said of it.
  const unlikely = await q("SELECT key, likely FROM award_nominees WHERE season_id = $1 AND award_key = $2", [lan, keyOf("Best Original Song")]);
  await q("UPDATE award_nominees SET likely = NULL WHERE season_id = $1 AND award_key = $2", [lan, keyOf("Best Original Song")]);
  const fav = Object.fromEntries(Ballot.ballotOf(await A.askableAwards(lan), {}, {}, { longShots: true, left: "favorite" }).map((x) => [x.id, x.fill]));
  const leftBy = (x) => Object.values(x.leftOn).flat();
  const written = async () => JSON.stringify(await q("SELECT player_id, answer FROM game_answers WHERE league_id = $1 ORDER BY 1", [two.id]));
  const wrote = await written();
  let shutNow = await page(bo);
  const seatOf = (x, id) => x.people.find((y) => y.id === id);
  const named = Object.values(fav).filter(Boolean).length;
  check(before.awards.every((x) => !x.left && !leftBy(x).length) && before.people.every((x) => x.left === 0), "left: nothing's said of it while it can still be picked", before.people);
  check(named === 3 && Object.keys(fav).length === 4 && seatOf(shutNow, "p-bo").picked === 1 && seatOf(shutNow, "p-bo").left === named - 1 && seatOf(shutNow, "p-ann").picked === 2 && seatOf(shutNow, "p-ann").left === named - 2, "left: every award they didn't pick goes to its favorite, apart from what they picked; one nobody has chances for stays empty", [fav, shutNow.people]);
  let mineNow = shutNow.awards.find((x) => x.key === picture);
  check(mineNow.left && mineNow.pick === null && mineNow.guess === nom("Best Picture", "The Long Ferry") && mineNow.leftOn[mineNow.guess].includes("p-bo") && !leftBy(mineNow).includes("p-ann") && !Object.values(mineNow.on).flat().includes("p-bo"), "left: said as left, and never among those who picked it", mineNow);
  const gus = shutNow.people.find((x) => x.name === "Gus");
  check(!gus.playing && gus.place === null && gus.left === 0 && gus.points === 0 && shutNow.people.findIndex((x) => !x.playing) >= shutNow.people.filter((x) => x.playing).length && !shutNow.awards.some((x) => leftBy(x).includes(gus.id)), "left: somebody who's picked nothing isn't playing: no favorites, no place, and last in the list", gus);
  const alike = seatOf(shutNow, "p-ann");
  check(alike.both === 1 && alike.same === 1 && seatOf(shutNow, "p-cy").both === 1, "left: how alike you are is by what each of you picked, however many you both left", shutNow.people);
  const apartNow = rowOf(await two2(bo, "p-ann"), picture);
  check(apartNow.left.yours === fav[picture] && apartNow.left.theirs === null && apartNow.yours === null && apartNow.is !== "same" && apartNow.is !== "split", "left: side by side, it's said as yours by default, and it's no split", apartNow);
  // A person at the desk takes the favorite out, with the show on: what's shut stays as it is, and nobody takes its place.
  const [held] = await q("SELECT state, out_at FROM award_nominees WHERE season_id = $1 AND award_key = $2 AND key = $3", [lan, picture, fav[picture]]);
  await A.fixAwards(ann, lan, { do: "nominee", award: picture, nominee: fav[picture], state: "out" });
  mineNow = (await page(bo)).awards.find((x) => x.key === picture);
  check(held.state === "in" && held.out_at === null && mineNow.guess === null && !mineNow.left && leftBy(mineNow).length === 0, "left: the favorite's taken out once it's begun: that one's empty, and goes to nobody else", mineNow);
  await A.fixAwards(ann, lan, { do: "nominee", award: picture, nominee: fav[picture], state: "in" });
  shutNow = await page(bo);
  check(shutNow.awards.find((x) => x.key === picture).guess === fav[picture] && (await written()) === wrote && !JSON.parse(wrote).find((x) => x.player_id === "p-bo").answer[picture], "left: put back, it's the favorite again; and nothing of any of it was written into what anybody said");
  for (const n of unlikely) await q("UPDATE award_nominees SET likely = $4 WHERE season_id = $1 AND award_key = $2 AND key = $3", [lan, keyOf("Best Original Song"), n.key, n.likely]);
  let said = await B.sayAward(cy, lan, { league: two.id, award: actress, winners: [nom("Best Actress", "Zoë Hale")] });
  check(said.awards[0].won?.mine && said.awards[0].won.paid === 10 && said.people.find((x) => x.you).points === 10, "a guest says who won: it's on their own screen, points and all", said);
  check(!(await award(ann, actress)).covered && !(await award(ann, actress)).won && (await N.wonOf(lan, couch.id)).size === 0, "a guest says who won: nobody else hears of it");
  said = await B.sayAward(ann, lan, { league: two.id, award: actress, winners: [nom("Best Actress", "Edie Frost")] });
  check(said.awards[0].won?.ours && said.awards[0].won.right && said.people[0].points === 2 && said.people.filter((x) => x.place === 1).length === 2, "somebody on the couch says who won: right, what it paid, and two level share the place", said);
  check((await award(cy, actress)).won.winners[0] === nom("Best Actress", "Zoë Hale") && (await award(cy, actress)).won.disputed, "the guest's own stands on their screen, and it says somebody has it otherwise");
  // Who should have: after the winner, for no points, and a friend's only once you've been told and said.
  const tableThen = JSON.stringify((await page(ann)).people);
  const annSaid = await should(ann, actress, nom("Best Actress", "Flo Garnet"));
  check(annSaid.deserved.mine === nom("Best Actress", "Flo Garnet") && annSaid.deserved.said === 1 && annSaid.deserved.same === false && JSON.stringify((await page(ann)).people) === tableThen, "who deserved it: said, and nobody's points move", annSaid);
  check((await refused(should(bo, actress, nom("Best Actress", "Edie Frost")))) === 409 && (await award(bo, actress)).deserved === null && rowOf(await two2(bo, "p-ann"), actress).deserved === null, "who deserved it: a friend who hasn't opened that one can't say, and isn't told anybody has");
  await q("UPDATE award_voices SET since = since - interval '2 minutes' WHERE season_id = $1", [lan]);
  const his2 = await page(bo);
  check(his2.awards.find((x) => x.key === actress).covered && !his2.awards.find((x) => x.key === actress).won && his2.people.every((x) => x.points === 0), "a friend: there's a winner in, still covered, and nobody's points move", his2.people);
  check(!(await award(bo, actress, Date.now() - 600_000)).covered, "a friend ten minutes behind: nothing's in yet");
  said = await B.openAward(bo, lan, { league: two.id, award: "all" });
  check(said.awards.length === 1 && said.awards[0].won.right && said.people.find((x) => x.you).points === 2, "opened: who won, and his points", said);
  check(said.awards[0].deserved.said === 1 && said.awards[0].deserved.on === null && !JSON.stringify(said.awards[0].deserved).includes(nom("Best Actress", "Flo Garnet")) && (await page(bo)).couchAwards.length === 0, "who deserved it: opened, and it says one of you has said, not who or whom", said.awards[0].deserved);
  const bothSaid = (await should(bo, actress, nom("Best Actress", "Flo Garnet"))).deserved;
  check(bothSaid.on[nom("Best Actress", "Flo Garnet")].join() === "p-ann,p-bo" && (await page(bo)).couchAwards.map((x) => [x.award, x.gave[0], x.got[0], x.same].join()).join() === [actress, nom("Best Actress", "Flo Garnet"), nom("Best Actress", "Edie Frost"), false].join(), "who deserved it: he says, and there's hers, and the award as the couch would have given it beside who got it", bothSaid);
  const facing = await two2(bo, gran.id);
  check(rowOf(facing, actress).is === "split" && facing.splits.yours === 2 && facing.splits.theirs === 0 && rowOf(facing, actress).deserved.theirs === null && rowOf(await two2(bo, "p-ann"), actress).deserved.theirs === nom("Best Actress", "Flo Garnet"), "side by side: where you split, and what it paid each of you", facing.awards);
  check((await should(bo, actress, null)).deserved.on === null && (await refused(should(bo, actress, "nobody"))) === 400, "who deserved it: taken back, his own is gone and hers is hidden again");
  await should(bo, actress, nom("Best Actress", "Edie Frost"));
  await B.sayAward(bo, lan, { league: two.id, award: actress, winners: [] });
  check(!(await award(bo, actress)).won && !(await award(ann, actress)).won && (await award(cy, actress)).won, "taken back, by anybody on the couch: it's gone from everybody's, and the guest's own stays");
  check((await award(ann, actress)).deserved === null && (await page(ann)).couchAwards.length === 0 && (await award(cy, actress)).deserved.said === 2, "taken back: who deserved it is covered with it, and is still there for whoever's been told");
  await B.sayAward(cy, lan, { league: two.id, award: actress, winners: [] });
  check(!(await award(cy, actress)).won, "the guest's taken back by the guest");
  await B.sayAward(ann, lan, { league: two.id, award: actress, winners: [nom("Best Actress", "Zoë Hale")] });
  check((await award(ann, actress)).deserved.mine === nom("Best Actress", "Flo Garnet") && (await award(ann, actress)).deserved.gave.length === 2, "said again, somebody else this time: what you thought of it is still what you thought", (await award(ann, actress)).deserved);
  await B.sayAward(ann, lan, { league: two.id, award: actress, winners: [] });
  const more = await B.nomineeMore(ann, lan, two.id, actress, nom("Best Actress", "Edie Frost"));
  check("person" in more && "work" in more && (await refused(B.nomineeMore(ann, lan, two.id, actress, "nobody"))) === 404, "more about one of them", more);
  check((await refused(B.ballotPage({ id: "zt_aw_nobody", name: "No", username: "no" }, lan, two.id))) === 404, "somebody who's in neither: no such game");
  // At your own pace, after the night: an award's open till you've opened it.
  await q("UPDATE leagues SET state = jsonb_set(state, '{settings,ownPace}', 'true') WHERE id = $1", [two.id]);
  await N.answerSaid(lan, "bot", { [actress]: [nom("Best Actress", "Zoë Hale")], [picture]: [nom("Best Picture", "Paper Moons")] });
  await q("UPDATE award_voices SET since = since - interval '2 minutes' WHERE season_id = $1", [lan]);
  await pick(bo, picture, nom("Best Picture", "Hollow Hill"));
  await B.openAward(bo, lan, { league: two.id, award: picture });
  const An = lib("lib/server/answers.ts");
  await An.answerQuestions(bo, lan, two.id, { answers: { see: { [picture]: nom("Best Picture", "Paper Moons"), [actress]: nom("Best Actress", "Zoë Hale") } } }).catch((e) => e);
  const late = await page(bo);
  check((await refused(pick(bo, picture, nom("Best Picture", "Paper Moons")))) === 409 && late.awards.find((x) => x.key === picture).pick === nom("Best Picture", "Hollow Hill"), "your own pace: one you've opened can't be picked again, by either way in", late.awards.map((x) => [x.key, x.pick]));
  check(late.open && late.awards.find((x) => x.key === actress).pick === nom("Best Actress", "Zoë Hale"), "your own pace: the rest stay open", late.awards.map((x) => [x.key, x.pick]));
  await q("UPDATE leagues SET state = state #- '{settings,ownPace}' WHERE id = $1", [two.id]);
  // ---- once it's been: they can say they've seen it, with a game on it, though no results ever come for an award show ----
  const E = lib("lib/server/season-episodes.ts");
  const Air = lib("lib/server/air-times.ts");
  const stamped = async () => {
    const [{ state }] = await q("SELECT state FROM leagues WHERE id = $1", [two.id]);
    await Air.stampAirTimes(lib("lib/server/pool.ts").pool, state, two.id);
    return { been: state.episodes.some((e) => e.been), over: S.gameOver(state) };
  };
  await q("UPDATE season_episodes SET air_at = now() - interval '1 hours' WHERE season_id = $1", [lan]);
  check(!(await stamped()).been && (await refused(E.revealSeason(bo, lan, null, 1))) === 400, "it's on: nobody has seen it all yet", await stamped());
  await q("UPDATE season_episodes SET air_at = now() - interval '9 hours' WHERE season_id = $1", [lan]);
  const isOn = await stamped();
  check(isOn.been && !isOn.over, "it's been, with awards nobody's said yet: nobody's won the ballot", isOn);
  const seen1 = await E.revealSeason(bo, lan, null, 1).catch((e) => e);
  check(seen1?.episode === 1 && !(seen1.out ?? []).length && (await N.toldTo(bo.id, lan)) === "all" && (await N.toldTo(ann.id, lan)) !== "all", "I've seen it: told everything, and only them", seen1?.message ?? seen1);
  await N.answerSaid(lan, "desk", Object.fromEntries((await A.askableAwards(lan)).map((a) => [a.key, [a.nominees[0].key]])), ann.id);
  check((await stamped()).over, "every award has a winner: the ballot's over", await stamped());
  {
    const end = await page(bo);
    check(end.ended && (end.settledBy === null || end.awards.some((x) => x.key === end.settledBy)), "ended: what settled it is one of the awards, by its key", [end.ended, end.settledBy]);
  }
  // ---- a party: in by the game's link with only a name ----
  await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
  const G = lib("lib/server/game-guest.ts");
  const { code } = await lib("lib/server/game-invites.ts").gameCode(ann, couch.id, two.id);
  const wifi = new Headers({ "x-forwarded-for": "203.0.113.9" });
  const come = (name) => G.comeByName({ code, name }, wifi).then((x) => x, (e) => ({ said: e.message, status: e.status }));
  const dad = await come("Dad");
  const [dadIs] = await q(`SELECT u.id, n.way, (SELECT count(*)::int FROM couch_members m WHERE m.user_id = u.id) AS couches, (SELECT count(*)::int FROM league_memberships m WHERE m.user_id = u.id AND m.league_id = $1) AS seats FROM "user" u JOIN new_accounts n ON n.user_id = u.id WHERE u.name = 'Dad'`, [two.id]);
  check(dad.cookies?.length > 0 && dadIs?.way === "game" && dadIs.couches === 0 && dadIs.seats === 1, "a party: a name is enough, and they're in the game and on nobody's couch", [dad, dadIs]);
  check((await come("dad")).status === 409 && (await come("")).status === 400, "a party: a name somebody has already, and none");
  const more12 = [];
  for (let i = 0; i < 12; i++) more12.push(await come(`Guest${String.fromCharCode(65 + i)}`));
  check(more12.every((x) => x.cookies), "a party: thirteen from one Wi-Fi all get in", more12.filter((x) => !x.cookies));
  check((await page(ann)).people.some((x) => x.name === "GuestL"), "a party: and they're on everybody's ballot");
  await q("DELETE FROM leagues WHERE id = $1", [two.id]);

  // ---- out of a hat: everybody's dealt films, once, and a film of yours winning is a point ----
  {
    const Db = lib("lib/server/db.ts");
    /** A game of it for Ann and Bo, or for only Ann. */
    const hat = async (slug, code, n = 2) => {
      const s = JSON.parse(JSON.stringify(st));
      s.players = s.players.slice(0, n);
      const no = S.setGame(s, { spec: 1, span: { from: 1, to: 1 }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ ...plainAsk, ask: "Out of a hat", films: "hat" }] }, { ctx: { moments: [], results: false, winner: false, roles: [], grouped: false } });
      if (no?.length) throw new Error(JSON.stringify(no));
      const [l] = await q("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ('ZT Hat', $4, $5, $1, $2, $3) RETURNING id", [JSON.stringify(s), ann.id, couch.id, slug, code]);
      await q("INSERT INTO league_memberships (league_id, user_id, role, player_id) SELECT $1, x.u, 'member', x.p FROM (VALUES ($2, 'p-ann'), ($3, 'p-bo')) x(u, p) LIMIT $4", [l.id, ann.id, bo.id, n]);
      return l.id;
    };
    await q("DELETE FROM award_told WHERE season_id = $1", [lan]);
    await q("DELETE FROM award_voices WHERE season_id = $1", [lan]);
    await q("DELETE FROM award_deserved WHERE season_id = $1", [lan]);
    await q("UPDATE show_follows SET seen_through = 0 WHERE season_id = $1", [lan]);
    const alone = await hat("zt-hat0", "ZTHAT0", 1);
    check((await refused(B.dealHands(ann, lan, alone))) === 409, "out of a hat: it takes two");
    const game = await hat("zt-hat1", "ZTHAT1");
    const see = (u) => B.ballotPage(u, lan, game);
    let f = await see(ann);
    check(f.films && !f.films.dealt && !f.open && !Object.keys(f.films.hands).length && f.films.list.length > 2 && f.awards.every((x) => x.pick === null && x.guess === null), "out of a hat: nothing's dealt till somebody deals, and nobody picks", f.films);
    check(f.films.list.some((x) => x.favorite.length), "out of a hat: what's the favorite is said from the start", f.films.list.map((x) => [x.key, x.up, x.favorite]));
    check((await refused(B.pickAward(ann, lan, { league: game, award: actress, pick: nom("Best Actress", "Edie Frost") }))) === 409 && (await refused(B.dealHands({ id: "zt_aw_nobody", name: "No", username: "no" }, lan, game))) === 404, "out of a hat: a pick's refused, and a deal from somebody who isn't in it");
    const both = await Promise.all([B.dealHands(ann, lan, game), B.dealHands(bo, lan, game)]);
    f = await see(bo);
    const hands = JSON.stringify(f.films.hands);
    const all = Object.values(f.films.hands).flat();
    check(both.map((x) => x.dealt).sort().join() === "0,2" && f.films.dealt && f.films.hands["p-ann"].length === f.films.hands["p-bo"].length && new Set(all).size === all.length && !Object.keys(f.films.from).length, "out of a hat: dealt by both of them at once it's dealt once, the same number each and none twice", [both, f.films.hands]);
    await B.dealHands(ann, lan, game);
    check(JSON.stringify((await see(ann)).films.hands) === hands, "out of a hat: dealt again, everybody has what they had");
    // A winner.
    await q("UPDATE season_episodes SET air_at = now() - interval '1 hour' WHERE season_id = $1", [lan]);
    const mine = f.films.hands["p-ann"].map((k) => f.films.list.find((x) => x.key === k)).find((x) => x.up.length);
    const prize = mine.up[0];
    const winner = f.awards.find((x) => x.key === prize).nominees.find((n) => n.films?.includes(mine.key)).key;
    await B.sayAward(ann, lan, { league: game, award: prize, winners: [winner] });
    await q("UPDATE award_voices SET since = since - interval '2 minutes' WHERE season_id = $1", [lan]);
    const [hers, his] = [await see(ann), await see(bo)];
    const pts = (p) => Object.fromEntries(p.people.map((x) => [x.id, x.points]));
    check(hers.awards.find((x) => x.key === prize).won?.winners[0] === winner && pts(hers)["p-ann"] === 1 && pts(hers)["p-bo"] === 0, "out of a hat: a film of yours wins an award, and it's a point", [pts(hers), hers.awards.find((x) => x.key === prize).won]);
    check(!his.awards.some((x) => x.won) && his.awards.find((x) => x.key === prize).covered && pts(his)["p-ann"] === 0, "out of a hat: and whoever hasn't uncovered it sees neither who won nor a point of it", [pts(his), his.awards.map((x) => [x.key, x.covered, x.won])]);
    // Somebody late.
    const lateId = "p-late";
    await Db.withLeagueLock(game, async (s) => void s.players.push({ id: lateId, name: "Late", color: "#222" }));
    const late3 = await see(ann);
    check(late3.films.hands[lateId]?.length > 0 && late3.films.from[lateId] > 0 && JSON.stringify([late3.films.hands["p-ann"], late3.films.hands["p-bo"]]) === JSON.stringify([f.films.hands["p-ann"], f.films.hands["p-bo"]]) && pts(late3)[lateId] === 0, "out of a hat: somebody who comes once it's on is dealt some too, and nothing that was out before them is theirs", [late3.films.hands, late3.films.from, pts(late3)]);
    // Nobody pressed it.
    const own2 = await hat("zt-hat2", "ZTHAT2");
    await q("UPDATE leagues SET created_at = now() - interval '1 day' WHERE id = $1", [own2]);
    const dueNow = async () => lib("lib/server/award-hands.ts").handsDue(lib("lib/server/pool.ts").pool, own2, (await q("SELECT state FROM leagues WHERE id = $1", [own2]))[0].state);
    await q("UPDATE season_episodes SET air_at = now() + interval '1 hour' WHERE season_id = $1", [lan]);
    const before = await dueNow();
    await q("UPDATE season_episodes SET air_at = now() - interval '1 minute' WHERE season_id = $1", [lan]);
    const after = await dueNow();
    await Db.withLeagueLock(own2, async () => undefined);
    const dealtIt = (await B.ballotPage(bo, lan, own2)).films;
    check(!before && after && dealtIt.dealt && !Object.keys(dealtIt.from).length && !(await dueNow()), "out of a hat: nobody dealt, and as the show starts they're dealt", [before, after, dealtIt.hands, dealtIt.from]);
    await q("DELETE FROM leagues WHERE id = ANY($1)", [[alone, game, own2]]);
  }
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
  // ---- the desk's page of it ----
  {
    const at = async () => (await A.deskAwards(ember)).awards.find((x) => x.key === act.key).nominees.find((x) => x.name === "Flora Garnet");
    await q("INSERT INTO award_facts (key, data) VALUES ('tmdb:person:990999', '{\"name\":\"Flora Garnet\",\"picture\":\"https://image.tmdb.org/t/p/h632/zt.jpg\",\"more\":{\"picture\":[\"https://image.tmdb.org/t/p/h632/zt.jpg\",\"https://image.tmdb.org/t/p/h632/zt2.jpg\"]}}') ON CONFLICT DO NOTHING");
    await q("UPDATE award_nominees SET fact = 'tmdb:person:990999', facts_at = now() WHERE season_id = $1 AND award_key = $2 AND name = 'Flora Garnet'", [ember, act.key]);
    const flora = await at();
    check(/zt\.jpg$/.test(flora.own?.picture), "the desk: a nominee with their picture", flora);
    const not = async (o = {}) => (await A.fixAwards(ann, ember, { do: "picture", award: act.key, nominee: flora.key, of: "own", ...o }), (await at()).own);
    const [second, none, back] = [await not(), await not(), await not({ back: true })];
    check(/zt2\.jpg$/.test(second.picture) && none.picture === null && none.no === 2 && /zt\.jpg$/.test(back.picture) && back.no === 0, "the desk: Not this one brings the next picture, then none, and they can come back", [second, none, back]);
    await A.fixAwards(ann, ember, { do: "card", award: act.key, nominee: flora.key, wrong: true });
    await F.fillAwardFacts(ember);
    await A.pasteNominees(ann, ember, answerOf(emberDay));
    const bare = await at();
    check(!bare.own && bare.taken, "the desk: somebody else's card is taken off and no look-up or answer puts it back", bare);
    await A.fixAwards(ann, ember, { do: "card", award: act.key, nominee: flora.key, wrong: false });
    check(!(await at()).taken, "the desk: and it can be looked for again");
    const item = async () => (await A.awardsInboxItems()).find((x) => x.href.includes(ember));
    await q("UPDATE award_nominees SET state = 'ask' WHERE season_id = $1 AND award_key = $2 AND key = $3", [ember, act.key, flora.key]);
    check(/1 name to check/.test((await A.awardsRow(ember)).line) && (await item())?.href === `/desk/season/${ember}/awards`, "the desk: somebody only one source has is in the Inbox", [await A.awardsRow(ember), await item()]);
    await A.fixAwards(ann, ember, { do: "nominee", award: act.key, nominee: flora.key, state: "in" });
    check(!(await A.awardsRow(ember)).line.includes("to check"), "the desk: answered, it's gone", await A.awardsRow(ember));
  }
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
