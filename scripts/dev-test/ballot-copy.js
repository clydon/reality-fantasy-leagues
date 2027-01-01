// A ballot to look at, on a throwaway copy of the database: an award show with a whole ceremony's nominees and how likely each is, and "Pick the winners" games on it with 2, 3, 6, 12 made-up people
// whose ballots are as far along as you say. For the pages' pictures, and for walking them by hand.
//
//   DB=<a copy's address> node scripts/dev-test/ballot-copy.js ceremony --season=<id> --list=<json> --facts=<json> [--words=<json>] [--flat]
//   DB=...                node scripts/dev-test/ballot-copy.js game --season=<id> --people=6 [--way=right|long|hat [--dealt=1]] [--mine=none|five|all|<n>] [--bots=1] [--pace=live|own] [--none=1: no game yet]
//   DB=...                node scripts/dev-test/ballot-copy.js night --season=<id> --at=before|on|over [--given=12]      when it starts, and how many winners are in (who won is made up: the favorite 6 in 10)
//   DB=...                node scripts/dev-test/ballot-copy.js told --season=<id> [--opened=10]                          how many of those everybody here has uncovered
//   DB=...                node scripts/dev-test/ballot-copy.js bare --season=<id> [--long=1]                           no pictures of anything; and every film and show by one of the longest names there've been
//   DB=...                node scripts/dev-test/ballot-copy.js down                                                     the made-up people, their couch and games
//
// --list: { awards: [{ id, name, big, onTv, nominees: [{ id, name, kind, with, chance }] }] } (chance 0 to 1, or null). --facts: { works, people, nominee, songs } with pictures as file names ("img/x-w780.jpg").
// --words: { names, short, what, line, order, sings, knownFirst }. Every picture's address is TMDB's with the file's own name after it, so a browser handed the folder (browser.js route) asks nobody for one.
// `game` prints { leagueId, you }. Nobody in it is real: ids start zt_bal. Only a database called restore_small_... or zt_... is ever written to.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");

const arg = (k, d = "") => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=").slice(1).join("=");
const url = new URL(process.env.DB || "postgres://none");
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^\/(restore_small_|zt_)/.test(url.pathname)) throw new Error("ballot-copy is for a throwaway copy on this machine");
process.env.AUTH_DATABASE_URL = url.toString();
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const { plain } = require("../../src/lib/game/awards/names.js");
const pool = new Pool({ connectionString: url.toString() });
const q = async (s, p) => (await pool.query(s, p)).rows;
const season = arg("season");
const IMG = "https://image.tmdb.org/t/p/";
const NAMES = ["Riley", "Kim", "Marcus", "Dee", "Priya", "Jonah", "Tess", "Omar", "Lena", "Gus", "Nadia", "Theo", "Wren", "Cal", "Ines", "Rob"];
/** The same number for the same words, 0 to 1. */
const luck = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

async function ceremony() {
  const list = JSON.parse(fs.readFileSync(arg("list"), "utf8"));
  const f = JSON.parse(fs.readFileSync(arg("facts"), "utf8"));
  const w = arg("words") ? JSON.parse(fs.readFileSync(arg("words"), "utf8")) : {};
  const flat = process.argv.includes("--flat");
  const pic = (p, size) => (p ? (/^https:/.test(p) ? p : `${IMG}${size}/${path.basename(p)}`) : null);
  const facts = new Map();
  const tm = (id) => `tmdb:${String(id).replace("-", ":")}`;
  const person = (id) => f.people[id];
  const work = (x, id) => ({
    is: /^tv/.test(x.tmdb) ? "show" : "film", tmdb: Number(x.tmdb.split("-")[1]), name: x.title, year: Number(x.year) || null, minutes: x.minutes || null, line: x.tagline, about: x.about, picture: pic(x.poster, "w500"), still: pic(x.stills?.[0], "w1280"), lettering: pic(x.lettering, "w500"),
    trailer: x.trailer ? { youtube: x.trailer.youtube, title: x.trailer.name } : null, more: { picture: [], still: (x.stills ?? []).slice(1).map((s) => pic(s, "w1280")) },
    cast: (x.cast ?? []).slice(0, 12).map((c) => ({ id: person(c.person)?.id ?? 0, name: c.name, part: c.as ?? null, picture: pic(person(c.person)?.face, "w185") })),
    watch: { from: "JustWatch", ...Object.fromEntries(["stream", "free", "rent"].map((k) => [k, (x.watch?.[k] ?? []).map((p) => ({ name: p.name, logo: pic(p.logo, "w92") }))])), link: null }, imdb: x.imdb ? `https://www.imdb.com/title/${x.imdb}/` : null, link: `https://www.themoviedb.org/${id}`,
  });
  const human = (x) => ({ is: "person", tmdb: x.id, name: x.name, picture: pic(x.faceLarge ?? x.face, "h632"), does: x.does, from: x.from, known: (x.known ?? []).map((k) => ({ id: k.id.replace("-", ":"), name: k.title, year: Number(k.year) || null, part: k.as ?? null, picture: pic(k.poster, "w185") })), imdb: x.imdb ? `https://www.imdb.com/name/${x.imdb}/` : null });
  const order = w.order?.[f.ceremony] ?? [];
  await q("DELETE FROM season_awards WHERE season_id = $1", [season]);
  await q("DELETE FROM award_words WHERE season_id = $1", [season]);
  const said = (what, key, words, called = "", about = "", known = null) => q("INSERT INTO award_words (season_id, what, key, words, called, about, known) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING", [season, what, key, words, called, about, known]);
  let at = 0;
  for (const a of list.awards) {
    const kind = a.nominees.every((n) => n.kind === "person") ? "person" : a.nominees[0].kind === "song" ? "song" : /podcast/i.test(a.name) ? "podcast" : a.nominees.every((n) => /^tv/.test(f.works[n.film]?.tmdb ?? "")) ? "show" : "film";
    await q("INSERT INTO season_awards (season_id, key, position, name, kind, big, on_tv, said_by, state) VALUES ($1,$2,$3,$4,$5,$6,$7,ARRAY['page'],'in')", [season, a.id.slice(0, 60), at++, a.name, kind, !!a.big, a.onTv ?? true]);
    const place = order.indexOf(a.id);
    await said("award", a.id.slice(0, 60), w.short?.[a.id] ?? a.name.replace(/^Best /, ""), w.names?.[a.id] ?? a.name, w.what?.[a.id] ?? "", place < 0 ? null : place < 5 ? 4 : place < 13 ? 3 : 2);
    for (const n of a.nominees) {
      const k = (n.id.startsWith(`${a.id}-`) ? n.id.slice(a.id.length + 1) : n.id).slice(0, 60);
      const song = f.songs?.find((s) => s.id === n.id);
      const x = f.works[n.film];
      const p = f.nominee?.[n.name] && person(f.nominee[n.name]);
      const own = kind === "person" ? (p ? `tmdb:person:${p.id}` : null) : song ? `apple:${n.id}` : x ? tm(x.tmdb) : null;
      const film = x ? tm(x.tmdb) : null;
      if (own && kind === "person") facts.set(own, human(p));
      if (song) facts.set(own, { is: "song", name: song.name, artist: song.artist, picture: song.cover, play: song.preview, link: song.apple, courtesy: "iTunes" });
      if (film) facts.set(film, work(x, n.film));
      await q("INSERT INTO award_nominees (season_id, award_key, key, name, for_what, who, likely, fact, work_fact, facts_at, said_by, state) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now(),ARRAY['page'],'in')", [season, a.id.slice(0, 60), k, n.name, n.with ?? "", song?.artist ?? n.who ?? "", flat || n.chance === null ? null : n.chance * 100, null, null]);
      if (own || film) await q("UPDATE award_nominees SET fact = $4, work_fact = $5 WHERE season_id = $1 AND award_key = $2 AND key = $3", [season, a.id.slice(0, 60), k, own, film]).catch(() => undefined);
      if (song) await said("song", plain(n.name), song.artist);
      if (w.knownFirst?.[n.name]) await said("person", plain(n.name), w.knownFirst[n.name]);
      if (kind !== "person" && x && w.line?.[x.imdb]) await said("work", plain(n.name), w.line[x.imdb]);
    }
  }
  for (const [key, data] of facts) await q("INSERT INTO award_facts (key, data, fetched_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET data = $2, fetched_at = now()", [key, data]);
  for (const a of await q("SELECT key FROM season_awards WHERE season_id = $1", [season])) {
    const ns = await q("SELECT key, likely, state FROM award_nominees WHERE season_id = $1 AND award_key = $2", [season, a.key]);
    require("../../src/lib/game/awards/ballot.js").settleChances(ns);
    for (const n of ns) await q("UPDATE award_nominees SET likely = $4 WHERE season_id = $1 AND award_key = $2 AND key = $3", [season, a.key, n.key, n.likely]);
  }
  console.log(JSON.stringify({ awards: at, facts: facts.size }));
}

async function game() {
  const people = Number(arg("people", 6));
  const bots = Number(arg("bots", 0));
  const who = ["You", ...NAMES].slice(0, people - bots).map((name, i) => ({ id: i ? `zt_bal_${name.toLowerCase()}` : "zt_bal_you", name: i ? name : "Joss" }));
  for (const p of who) await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1,$2,$3,true,$1,$1,true,now() - interval '60 days',now()) ON CONFLICT DO NOTHING`, [p.id, p.name, `${p.id}@example.com`]);
  const couch = (await q("INSERT INTO couches (name, created_by) VALUES ($1, 'zt_bal_you') RETURNING id", ["Willow Street"]))[0].id;
  for (const p of who) await q("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)", [couch, p.id, p.id === "zt_bal_you" ? "owner" : "member"]);
  for (const p of who) await q("INSERT INTO show_follows (user_id, season_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [p.id, season]);
  // --none=1: they all follow it, and nobody's started a game.
  if (arg("none")) return console.log(JSON.stringify({ leagueId: null, couch, you: "zt_bal_you", people }));
  const way = arg("way", "right");
  const spec = { spec: 1, span: { from: 1, to: 1 }, get: { by: "none" }, score: { by: "answers" }, rank: { by: "total" }, ask: [{ id: "see", ask: way === "hat" ? "Out of a hat" : "Pick the winners", answer: "see", settle: { by: "see" }, asked: "each", closes: "start", points: 1, awards: true, ...(way === "long" ? { longShots: true } : way === "hat" ? { films: "hat" } : {}) }] };
  const before = (await q("SELECT air_at FROM season_episodes WHERE season_id = $1", [season]))[0]?.air_at;
  await q("UPDATE season_episodes SET air_at = now() + interval '9 days' WHERE season_id = $1", [season]);
  const made = await lib("lib/server/start-spec.ts").startFromSpec({ id: "zt_bal_you", name: "Joss", username: "zt_bal_you" }, season, couch, { spec, name: spec.ask[0].ask, pace: arg("pace", "live"), tell: false, another: true, ...(bots ? { bots } : {}) });
  // (Whoever starts it has a seat; everybody else taps in, as they would.)
  for (const p of who.slice(1)) await lib("lib/server/couch-joins.ts").joinGame({ id: p.id, name: p.name, username: p.id }, couch, made.leagueId, {}, { quiet: true });
  while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
  await q("UPDATE season_episodes SET air_at = $2 WHERE season_id = $1", [season, before]);
  // (Dealt by somebody else, so you've yet to see it.)
  if (way === "hat") {
    const by = who[1] ?? who[0];
    if (arg("dealt")) await lib("lib/server/ballot.ts").dealHands({ id: by.id, name: by.name, username: by.id }, season, made.leagueId);
    return console.log(JSON.stringify({ leagueId: made.leagueId, couch, you: "zt_bal_you", people, way }));
  }
  const awards = await sheet();
  const seats = await q("SELECT m.player_id, m.user_id FROM league_memberships m WHERE m.league_id = $1", [made.leagueId]);
  for (const s of seats) {
    const mine = s.user_id === "zt_bal_you";
    const far = mine ? { none: 0, five: 5, all: awards.length }[arg("mine", "none")] ?? Number(arg("mine")) : luck(`${s.user_id} far`) < 0.55 ? awards.length : luck(`${s.user_id} far`) < 0.9 ? 5 + Math.round(luck(s.user_id) * 12) : 0;
    const picks = Object.fromEntries(awards.slice(0, far).map((a) => [a.key, drawn(a.nominees, `${s.user_id} ${a.key}`).key]));
    if (far) await q("INSERT INTO game_answers (league_id, player_id, question, episode, answer) VALUES ($1,$2,'see',1,$3) ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = $3", [made.leagueId, s.player_id, picks]);
  }
  console.log(JSON.stringify({ leagueId: made.leagueId, couch, you: "zt_bal_you", people, way, mine: arg("mine", "none") }));
}
/** The awards in the order the ballot has them. */
async function sheet() {
  const A = lib("lib/server/awards.ts");
  const words = await lib("lib/server/award-asks.ts").awardWords(season);
  return require("../../src/lib/game/awards/ballot.js").sheetOrder(await A.askableAwards(season), new Map([...words.awards].map(([k, w]) => [k, w.known])));
}
/** One of them by how likely each is, a friend's own way of seeing it. */
function drawn(ns, seed) {
  const sum = ns.reduce((t, n) => t + Math.sqrt(n.likely ?? 10), 0);
  let r = luck(seed) * sum;
  return ns.find((n) => (r -= Math.sqrt(n.likely ?? 10)) < 0) ?? ns[0];
}

async function night() {
  const at = arg("at", "before");
  const started = { before: "now() + interval '9 days'", on: "now() - interval '50 minutes'", over: "now() - interval '11 hours'" }[at];
  await q(`UPDATE season_episodes SET air_at = ${started} WHERE season_id = $1`, [season]);
  await q(`UPDATE show_seasons SET premiere_date = (${started})::date WHERE id = $1`, [season]);
  await q("DELETE FROM award_voices WHERE season_id = $1", [season]);
  await q("DELETE FROM award_told WHERE season_id = $1", [season]);
  await q("DELETE FROM award_deserved WHERE season_id = $1", [season]);
  const awards = (await lib("lib/server/awards.ts").askableAwards(season)).slice(0, Number(arg("given", at === "over" ? 999 : 0)));
  for (const [i, a] of awards.entries()) {
    const top = [...a.nominees].sort((x, y) => (y.likely ?? 0) - (x.likely ?? 0))[0];
    const won = luck(`won ${a.key}`) < 0.6 ? top : drawn(a.nominees, `who won ${a.key}`);
    for (const source of ["page", "site"]) await q(`INSERT INTO award_voices (season_id, award_key, source, keys, since, last) VALUES ($1,$2,$3,ARRAY[$4],${started} + $5 * interval '4 minutes',now())`, [season, a.key, source, won.key, i + 1]).catch((e) => i || console.log(source, e.message));
  }
  console.log(JSON.stringify({ at, given: awards.length }));
}
async function told() {
  const awards = await q("SELECT award_key, min(since) AS at FROM award_voices WHERE season_id = $1 GROUP BY 1 ORDER BY 2 LIMIT $2", [season, Number(arg("opened", 999))]);
  await q("DELETE FROM award_told WHERE season_id = $1 AND user_id LIKE 'zt\\_bal%'", [season]);
  for (const a of awards) await q(`INSERT INTO award_told (user_id, season_id, award_key) SELECT id, $1, $2 FROM "user" WHERE id LIKE 'zt\\_bal%' ON CONFLICT DO NOTHING`, [season, a.award_key]);
  // --deserved=N: everybody's said who should have had each of the first N, most of them the one who did.
  const said = (await lib("lib/server/awards.ts").askableAwards(season)).slice(0, Number(arg("deserved", 0)));
  const people = said.length ? await q("SELECT id FROM \"user\" WHERE id LIKE 'zt\\_bal%' ORDER BY id LIMIT 6") : [];
  for (const a of said) for (const p of people) { const to = drawn(a.nominees.slice(0, 3), `deserved ${a.key} ${p.id}`); await q("INSERT INTO award_deserved (user_id, season_id, award_key, key) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING", [p.id, season, a.key, to.key]); }
  console.log(JSON.stringify({ told: awards.length, deserved: said.length }));
}
/** The longest there have been, as they were printed. */
const LONG = ["Summer of Soul (...Or, When the Revolution Could Not Be Televised)", "The 100-Year-Old Man Who Climbed out the Window and Disappeared", "An Ostrich Told Me the World Is Fake and I Think I Believe It", "Only Murders in the Building", "Everything Everywhere All at Once", "Three Billboards outside Ebbing, Missouri", "The Only Living Pickpocket in New York", "Shang-Chi and the Legend of the Ten Rings", "The Boy, the Mole, the Fox and the Horse", "Springsteen: Deliver Me from Nowhere", "Teenage Sex and Death at Camp Miasma", "Last Week Tonight with John Oliver", "The Unbreakable Boy"];
/** Nobody and nothing has a picture (an award show nobody's looked up yet), and with --long=1 every film and show has one of the longest names there have been. `ceremony` again puts it right. */
async function bare() {
  await q("UPDATE award_nominees SET fact = NULL, work_fact = NULL WHERE season_id = $1", [season]);
  if (arg("long")) for (const a of await q("SELECT key FROM season_awards WHERE season_id = $1 AND kind IN ('film', 'show') ORDER BY position", [season])) for (const [i, n] of (await q("SELECT key FROM award_nominees WHERE season_id = $1 AND award_key = $2 ORDER BY key", [season, a.key])).entries()) await q("UPDATE award_nominees SET name = $4 WHERE season_id = $1 AND award_key = $2 AND key = $3", [season, a.key, n.key, LONG[(i + Math.floor(luck(a.key) * LONG.length)) % LONG.length]]);
  console.log(JSON.stringify({ bare: true, long: !!arg("long") }));
}
async function down() {
  await q("DELETE FROM leagues WHERE couch_id IN (SELECT id FROM couches WHERE created_by = 'zt_bal_you')");
  await q("DELETE FROM couches WHERE created_by = 'zt_bal_you'");
  await q(`DELETE FROM "user" WHERE id LIKE 'zt\\_bal%'`);
}
({ ceremony, game, night, told, bare, down })[process.argv[2]]()
  .then(() => pool.end())
  .then(() => process.exit(0))
  .catch((e) => (console.error(e), process.exit(1)));
