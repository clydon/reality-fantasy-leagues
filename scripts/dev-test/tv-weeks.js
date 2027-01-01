// Dev-only: real weeks of American TV, kept on this PC, and what Home's row under "Tonight" makes of each evening of them (docs/design-round/home-below.md, "What's worth it";
// src/lib/game/tv-picks.ts), name by name with the numbers behind it. The list to judge a change of the rule by, before and after.
//
//   node scripts/dev-test/tv-weeks.js fetch <first day>...            each a week, 2026-10-12: seven days of both schedules, and every show in them as TMDB has it
//   node scripts/dev-test/tv-weeks.js rows <first day>... [--with=<another tv-picks.ts>] [--all] [--json=<file>] [--fixture=<file>]
//   node scripts/dev-test/tv-weeks.js home <first day> --out=<folder>     that week and what's trending now as guide-copy.js reads them (--week=<folder> --read), to see it on the real Home
//
// rows      each evening's row; --with: beside what another copy of the rule makes of it (the one that's live: git show <commit>:src/lib/game/tv-picks.ts > <file>);
//           --all: what's left out too, the best known first; --fixture: everything on, as tests/fixtures/tv-week.json has it
//
// Everything fetched is kept in ~/.gys/tv-weeks (never committed) and asked for once. How much a show's looked up is that very day's, from TMDB's daily export (they keep about three
// months); how many have rated it is today's, which moves slowly; and what's trending is only ever today's, so a week gone by has none and says so. TVmaze: a call each 0.7 s, its
// limit being 20 in 10 s. TMDB: TMDB_READ_TOKEN from .env.local, reading only. No database, no server.
process.env.TZ = "America/New_York";
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") }, moduleCache: false });

const KEPT = path.join(os.homedir(), ".gys", "tv-weeks");
const [what, ...rest] = process.argv.slice(2);
const firsts = rest.filter((a) => /^\d{4}-\d\d-\d\d$/.test(a));
const arg = (k) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const daysOf = (first, n = 7) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${first}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());

const file = (name) => path.join(KEPT, name);
const read = (name) => (fs.existsSync(file(name)) ? JSON.parse(fs.readFileSync(file(name), "utf8")) : null);
const write = (name, x) => fs.writeFileSync(file(name), JSON.stringify(x));

let last = 0;
async function maze(p) {
  await wait(Math.max(0, last + 700 - Date.now()));
  last = Date.now();
  const r = await fetch(`https://api.tvmaze.com${p}`);
  if (r.status === 429) return (await wait(10_000), maze(p));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`TVmaze ${p}: ${r.status}`);
  return r.json();
}
async function tmdb(p, again = 3) {
  const r = await fetch(`https://api.themoviedb.org/3${p}`, { headers: { Authorization: `Bearer ${process.env.TMDB_READ_TOKEN}` } }).catch(() => null);
  if (r?.status === 404) return null;
  if (r?.ok) return r.json();
  if (!again) throw new Error(`TMDB ${p}: ${r?.status}`);
  await wait(1500);
  return tmdb(p, again - 1);
}

/** Every show in the schedules, as TMDB has it: `shows.json`, { <TVmaze id>: { id, votes, genres, popularity, last, first, lang, networks } or null }. Found the way tv-fame.ts finds one. */
async function fetchAll() {
  const { scheduleRows } = jiti("../../src/lib/game/tv-listings.ts");
  const plain = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
  const shows = read("shows.json") ?? {};
  const todo = new Map();
  for (const first of firsts)
    for (const day of daysOf(first, 8)) {
      for (const [k, p] of [["us", `/schedule?country=US&date=${day}`], ["web", `/schedule/web?date=${day}`]]) if (!read(`${day}-${k}.json`)) write(`${day}-${k}.json`, await maze(p));
      const got = scheduleRows(day, read(`${day}-us.json`), read(`${day}-web.json`));
      const on = new Set(got.rows.filter((r) => !/^(sports|news)$/i.test(r.type ?? "")).map((r) => r.tvmazeId));
      for (const s of got.shows) if (on.has(s.tvmazeId) && !(s.tvmazeId in shows)) todo.set(s.tvmazeId, s);
      const export_ = `pop-${day}.json`;
      if (day <= today && !read(export_)) {
        const [y, m, d] = day.split("-");
        const r = await fetch(`https://files.tmdb.org/p/exports/tv_series_ids_${m}_${d}_${y}.json.gz`);
        if (r.ok) write(export_, Object.fromEntries(zlib.gunzipSync(Buffer.from(await r.arrayBuffer())).toString("utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((x) => x.popularity >= 1).map((x) => [x.id, Math.round(x.popularity * 10) / 10])));
      }
    }
  const left = [...todo.values()];
  console.log(`${left.length} shows to ask TMDB about`);
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let s = left.shift(); s; s = left.shift()) {
      let hit = null;
      for (const [id, source] of [[s.imdb, "imdb_id"], [s.tvdb, "tvdb_id"]]) if (id && !hit) hit = (await tmdb(`/find/${encodeURIComponent(id)}?external_source=${source}`))?.tv_results?.[0] ?? null;
      if (!hit) {
        const near = (x) => Math.abs((Number((x.first_air_date ?? "").slice(0, 4)) || 0) - (s.year ?? 0));
        hit = ((await tmdb(`/search/tv?query=${encodeURIComponent(s.name)}`))?.results ?? []).filter((x) => plain(x.name ?? "") === plain(s.name)).sort((a, b) => near(a) - near(b))[0] ?? null;
      }
      const x = hit && (await tmdb(`/tv/${hit.id}`));
      shows[s.tvmazeId] = x ? { id: x.id, name: x.name, votes: x.vote_count, popularity: x.popularity, genres: x.genres.map((g) => g.id), first: x.first_air_date, last: x.last_air_date, lang: x.original_language, seasons: x.number_of_seasons } : null;
    }
  }));
  write("shows.json", shows);
  if (!read(`trend-${today}.json`)) {
    const all = [];
    for (let p = 1; p <= 5; p++) for (const x of (await tmdb(`/trending/tv/week?page=${p}`)).results) all.push({ id: x.id, name: x.name, pop: x.popularity, votes: x.vote_count, genres: x.genre_ids, first: x.first_air_date, lang: x.original_language });
    write(`trend-${today}.json`, all);
  }
  console.log(`kept in ${KEPT}: ${Object.keys(shows).length} shows, ${Object.values(shows).filter((x) => !x).length} of them not on TMDB`);
}

/** A week's evenings as Home has them (from 5 PM to 3 AM, and what streams that day), each show once, with what TMDB said of it as the week began. */
function evenings(first) {
  const { scheduleRows, weekListings, alsoOn, dailyStreaming } = jiti("../../src/lib/game/tv-listings.ts");
  const { addLocalDays, startOfLocalDay } = jiti("../../src/lib/game/guide.ts");
  const shows = read("shows.json");
  const days = daysOf(first);
  // (The job reads a week ahead: what a show was looked up on the week's first day is what the row goes by on all of them. A day still to come goes by today.)
  const pop = read(`pop-${first}.json`);
  const trends = fs.readdirSync(KEPT).filter((f) => /^trend-/.test(f)).sort().reverse();
  const trend = first >= addDays(today, -7) && trends.length ? new Map(read(trends[0]).map((x, i) => [x.id, i + 1])) : new Map();
  const fame = new Map(Object.entries(shows).map(([id, x]) => [Number(id), x && { popularity: pop ? (pop[x.id] ?? 0) : x.popularity, votes: x.votes, genres: x.genres, trend: trend.get(x.id) ?? null, aired: x.last }]));
  const listings = weekListings(daysOf(first, 8).flatMap((day) => scheduleRows(day, read(`${day}-us.json`), read(`${day}-web.json`)).rows), fame);
  const daily = dailyStreaming(listings);
  const start = startOfLocalDay(Date.parse(`${first}T12:00:00Z`));
  return alsoOn(listings.filter((l) => !/^(sports|news)$/i.test(l.type ?? "") && !daily.has(l.tvmazeId)), days.map((_, i) => ({ offset: i, start: addLocalDays(start, i) })), { ids: new Set(), names: [] }, 0).map((d, i) => ({
    day: days[i],
    trended: trend.size > 0,
    on: d.all.filter((l, k, xs) => xs.findIndex((x) => x.tvmazeId === l.tvmazeId) === k).map((l) => ({ ...l, fame: fame.get(l.tvmazeId) ?? null })),
  }));
}
/** A week (and the day after it) for guide-copy.js, whose header says the files; each trending show is looked up on TVmaze once. */
async function home() {
  const out = arg("out");
  fs.mkdirSync(out, { recursive: true });
  for (const day of daysOf(firsts[0], 8)) for (const k of ["us", "web"]) fs.copyFileSync(file(`${day}-${k}.json`), path.join(out, `${day}-${k}.json`));
  const trending = read(fs.readdirSync(KEPT).filter((f) => /^trend-/.test(f)).sort().at(-1)).map((x) => ({ w: "week", ...x }));
  const shows = read("shows.json");
  const known = read("maze.json") ?? {};
  for (const x of trending.filter((t) => t.lang === "en").slice(0, 30)) {
    if (x.id in known) continue;
    const ids = (await tmdb(`/tv/${x.id}?append_to_response=external_ids`))?.external_ids ?? {};
    const hit = (ids.imdb_id && (await maze(`/lookup/shows?imdb=${ids.imdb_id}`))) || (ids.tvdb_id && (await maze(`/lookup/shows?thetvdb=${ids.tvdb_id}`)));
    known[x.id] = hit ? await maze(`/shows/${hit.id}?embed=previousepisode`) : null;
  }
  write("maze.json", known);
  const said = (x) => x && { id: x.id, name: x.name, pop: x.popularity, votes: x.votes, genres: x.genres, lang: x.lang, first: x.first };
  fs.writeFileSync(path.join(out, "tmdb-out"), JSON.stringify({ trending, out: Object.fromEntries(Object.entries(shows).map(([id, x]) => [id, said(x)])) }));
  fs.writeFileSync(path.join(out, "trend.json"), JSON.stringify(Object.fromEntries(Object.entries(known).filter(([, x]) => x))));
}
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
module.exports = { evenings, daysOf, read, KEPT };

function rowsOf() {
  const rules = [["now", jiti("../../src/lib/game/tv-picks.ts")], ...(arg("with") ? [["live", jiti(path.resolve(arg("with")))]] : [])].reverse();
  const said = (x) => `${x.name} (${(x.type ?? "?").toLowerCase()}${x.competition ? ", competition" : ""}, ${x.network ?? "?"}${x.numbers.includes(1) ? ", starts" : ""}; ${x.fame ? `${x.fame.popularity} looked up, ${x.fame.votes} rated${x.fame.trend ? `, trending ${x.fame.trend}` : ""}` : "not on TMDB"})`;
  const kept = [];
  for (const first of firsts)
    for (const { day, on, trended } of evenings(first)) {
      console.log(`\n${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}${trended ? "" : " (what was trending isn't known)"}`);
      const one = { day };
      for (const [as, { pickOf, picksIn }] of rules) {
        const row = picksIn(on.map((x) => ({ ...x, pick: pickOf(x, x.fame) })), 6);
        one[as] = row.map((x) => x.name);
        console.log(`  ${as}:${row.length ? "" : " nothing"}`);
        for (const x of row) console.log(`    ${said(x)} [${x.pick.kind}]`);
        if (rest.includes("--all") && as === "now") for (const x of on.filter((y) => !row.some((r) => r.tvmazeId === y.tvmazeId)).sort((a, b) => (b.fame?.popularity ?? 0) - (a.fame?.popularity ?? 0)).slice(0, 25)) console.log(`      - ${said(x)}`);
      }
      kept.push(one);
    }
  if (arg("fixture")) {
    const lean = ({ name, type, competition, season, numbers, weight, airAt, fame }) => ({ name, type, competition, season, numbers, weight, airAt, fame: fame && { ...fame, popularity: Math.round(fame.popularity * 10) / 10 } });
    const week = firsts.flatMap(evenings).map(({ day, on }) => `${JSON.stringify(day)}:[\n${on.map((x) => JSON.stringify(lean(x))).join(",\n")}\n]`);
    fs.writeFileSync(arg("fixture"), `{${week.join(",\n")}}\n`);
  }
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(kept, null, 1));
}

if (require.main === module) {
  if (!firsts.length || !["fetch", "rows", "home"].includes(what) || (what === "home" && !arg("out"))) throw new Error("usage: tv-weeks.js fetch|rows|home <first day>...");
  fs.mkdirSync(KEPT, { recursive: true });
  Promise.resolve({ fetch: fetchAll, rows: rowsOf, home }[what]()).catch((e) => { console.error(e); process.exit(1); });
}
