// Dev-only: the bot's clock (/api/cron/bot-research) run through the days ahead on a copy of production, to see just what it would ask, in what
// order and when, before a release changes what it asks. The real route, called in this process by the bot machine's own rules (llm-browser-api
// deploy/tick.py: when it's told to, every six hours besides, back to back while there's a `job`, five minutes later when it's told "now" with
// nothing run), with a stand-in for the bot (fake-bot.js) and both clocks, this process's and the copy's, moved along (sim-clock.js, db-clock.js).
//
//   node scripts/restore-leagues.js <backup> --into=restore_clock
//   AUTH_DATABASE_URL=<that database> node scripts/dev-test/bot-clock-through.js --from=2026-12-23T02:00:00Z [--days=3]
//        [--say="below-deck 13 6:nobody,found"] ... [--reveal]
//   (then drop the database: its clock is changed for good, and what the stand-in said is made up)
//
//   --say      how a question is answered, by the show's address, season and episode, each time it's asked (the last one again after):
//              found (someone leaves, and moments of every kind the show asks about), nobody (no to everything), blank ("unknown" to
//              everything) or fails. found when it isn't said
//   --reveal   then everyone at their own pace in a game with an episode that came in reveals up to it, as the app does it
//
// Prints each call that asked something, and what it was told: seasons, episodes and times, never a name. Then checks:
//   - the bot is never told a time that's gone, nor "now" with nothing asked, nor a time later than a plan made afresh would say
//   - each of the clock's own look-ups (watched-results.ts) moves that episode's results and no other's, that episode in its season's games and no
//     other, and nothing anyone playing has been shown: every seat's view of its games (season-games.ts, what the Games tab reads) before and after
// A question takes the clock on by what one really takes (a full research two and a half minutes). Never the real bot, nothing outside this
// machine, no push. A restore_ database on this machine only. Exits 1 on a failure.
process.env.NODE_ENV = "development"; // the stand-in bot's header, as `next dev` reads it (ask-bot.ts botFor)
require("dotenv").config({ path: ".env.local", quiet: true });
const Clock = require("./sim-clock");
Clock.install();
const path = require("path");
const DbClock = require("./db-clock");
const fakeBot = require("./fake-bot");
const { whole, moved } = require("./settle-copy");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/^\/restore_\w+$/.test(new URL(DB).pathname)) throw new Error("AUTH_DATABASE_URL must be a restore_ database: a copy that's dropped after");
if (!process.env.CRON_SECRET) throw new Error("CRON_SECRET isn't in .env.local");
const args = process.argv.slice(2);
const arg = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const from = Date.parse(arg("from", ""));
if (!Number.isFinite(from)) throw new Error("--from=<an ISO time>");
const until = from + Number(arg("days", "3")) * 24 * 3600_000;
const says = new Map(args.filter((a) => a.startsWith("--say=")).map((a) => a.slice(6).split(":")).map(([k, v]) => [k, v.split(",")]));
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
const realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => (/^(127\.0\.0\.1|localhost)$/.test(new URL(typeof u === "string" ? u : u.url).hostname) ? realFetch(u, o) : Promise.reject(new Error("nothing outside this machine")));
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));

const MIN = 60_000;
/** How long each kind of question takes the real bot. */
const TAKES = { full: 150_000, recaps: 120_000, names: 60_000 };
// The bot machine's (tick.py).
const CHECK_IN = 6 * 3600_000;
const BACK_OFF = 5 * MIN;
const BACK_TO_BACK = 15 * MIN;

let failures = 0;
const check = (ok, what, detail) => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || detail === undefined ? "" : `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 900)})`}`);
};
const utc = (t) => (t == null ? "never" : new Date(t).toISOString().slice(0, 16).replace("T", " ") + "Z");
const eastern = (t) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(t));
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
/** Where two values differ: the keys down to each, never what's there. */
function differ(a, b, at = "", out = []) {
  if (out.length > 40 || JSON.stringify(sorted(a)) === JSON.stringify(sorted(b))) return out;
  if (a && b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b)) for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differ(a[k], b[k], at ? `${at}.${k}` : k, out);
  else out.push(at);
  return out;
}
/** The app's own lines, kept off this one's: they're long, and some have names. */
const quietly = async (fn) => {
  const { log, warn, error } = console;
  console.log = console.warn = console.error = () => {};
  try {
    return await fn();
  } finally {
    Object.assign(console, { log, warn, error });
  }
};

/** The full research's answer from its own skeleton (see --say). */
function answer(prompt, how, n, method) {
  const at = prompt.indexOf("Start from this skeleton");
  const a = JSON.parse(prompt.slice(prompt.indexOf("{", at), prompt.lastIndexOf("}") + 1));
  const people = a.castaways;
  for (const c of people) Object.assign(c, { sources: ["https://example.invalid/recap"], confidence: how === "blank" ? "low" : "high" });
  if (how !== "blank") for (const c of people) for (const k of Object.keys(c)) if (c[k] === "unknown") c[k] = "no";
  if (how === "found") {
    const gone = people[n % people.length];
    const asked = Object.keys(gone).filter((k) => gone[k] === "no" && k !== "leftTheGame");
    for (const [i, c] of people.entries()) for (const [j, k] of asked.entries()) if (c !== gone && (i + j) % 5 === 0) c[k] = "yes";
    if ("leftTheGame" in gone && method) Object.assign(gone, { leftTheGame: "yes", exitMethod: method });
  }
  a.summary = `Episode ${n}.`;
  return "```json\n" + JSON.stringify(a) + "\n```";
}

(async () => {
  const db = await DbClock.install(DB);
  await db.set(from);
  const { pool } = lib("lib/server/db.ts");
  const q = async (s, p) => (await pool.query(s, p)).rows;
  const seasons = new Map((await q("SELECT ss.id::text AS id, s.slug, ss.season_number AS n, s.name FROM show_seasons ss JOIN shows s ON s.id = ss.show_id")).map((s) => [s.id, s]));
  const label = (id) => (seasons.has(id) ? `${seasons.get(id).slug} ${seasons.get(id).n}` : id);
  const { seasonFormat } = require("../../db/season-rule-changes.js");
  const { seasonGames } = lib("lib/server/season-games.ts");
  const { GET, POST } = lib("app/api/cron/bot-research/route.ts");

  // ---------- the stand-in ----------
  let going = null; // the run being asked about, read from its own row
  const times = new Map();
  const bot = await fakeBot.start({
    answer: async (prompt, kind) => {
      if (/Search the web for what happened in each/.test(prompt)) {
        await db.pass(TAKES.recaps);
        // About somebody in it: one that names nobody we asked about is another show's (episode-recaps.ts aboutOthers).
        const who = (prompt.match(/^Who's in this season: ([^,(\n]+)/m) || [, "Somebody"])[1].trim();
        return JSON.stringify({ episodes: [...prompt.matchAll(/^- \D*?(\d+)/gm)].map((m) => ({ number: Number(m[1]), headline: `${who} has a night`, summary: `${who} had a night to remember in ${m[1]}.` })) });
      }
      if (kind === "names") {
        await db.pass(TAKES.names);
        const list = [...prompt.matchAll(/^- (.+)$/gm)].map((m) => m[1]);
        return JSON.stringify(Object.fromEntries(list.map((n) => [n, { goesBy: "", says: "" }])));
      }
      await db.pass(TAKES.full);
      going = (await q("SELECT season_id::text AS id, episode_number AS n, slot, kind FROM bot_research_runs WHERE finished_at IS NULL ORDER BY started_at DESC LIMIT 1"))[0];
      if (kind !== "full" || !going) throw new Error(`the stand-in has no answer for a ${kind} question`);
      const key = `${label(going.id)} ${going.n}`;
      const k = times.get(key) ?? 0;
      times.set(key, k + 1);
      const how = says.get(key)?.[Math.min(k, says.get(key).length - 1)] ?? "found";
      if (how === "fails") throw new Error("the stand-in can't find it");
      const { data } = await seasonFormat(pool, going.id);
      return answer(prompt, how, going.n, data.exitMethods?.[0] ?? null);
    },
  });
  const headers = { authorization: `Bearer ${process.env.CRON_SECRET}`, "x-gys-bot": bot.url };
  /** What the app does once it has answered (after()): done before anything else is looked at. */
  const settled = async () => {
    while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
  };
  const call = async (method) => {
    const r = await quietly(async () => {
      const res = await (method === "POST" ? POST : GET)(new Request("http://localhost/api/cron/bot-research", { method, headers }), { params: Promise.resolve({}) });
      await settled();
      return res;
    });
    const body = await r.json();
    if (r.status !== 200) throw new Error(`the clock: ${r.status} ${JSON.stringify(body)}`);
    return body;
  };

  // ---------- what everyone playing has been shown ----------
  const playing = async (seasonId) =>
    q(`SELECT DISTINCT u.id, u.name, u.username, u.role FROM league_memberships m JOIN "user" u ON u.id = m.user_id JOIN leagues l ON l.id = m.league_id
         JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
        WHERE ss.id = $1 AND l.deleted_at IS NULL ORDER BY u.id`, [seasonId]);
  const shown = async (seasonId) => {
    const out = [];
    for (const user of await playing(seasonId)) out.push(await quietly(() => seasonGames(user, seasonId, null)));
    return out;
  };
  const look = async (seasonId) => ({
    all: await whole(q),
    games: new Map((await q("SELECT l.id, l.state FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE ss.id = $1 AND l.deleted_at IS NULL", [seasonId])).map((l) => [l.id, l.state])),
    shown: await shown(seasonId),
  });
  const byEpisode = (st) => new Map((st.episodes ?? []).map((e) => [e.number, e]));

  // ---------- the bot machine ----------
  const own = []; // the clock's own look-ups
  const bad = { past: [], idle: [], late: [] };
  const came = new Map(); // season -> episodes that came in
  const oneCall = async (why) => {
    const { rows: last } = await pool.query("SELECT value FROM app_settings WHERE key = 'listings'");
    // The day's TV listings are another job's, and need the outside: done for today.
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    await pool.query("INSERT INTO app_settings (key, value) VALUES ('listings', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ ...last[0]?.value, day, v: 99, ok: true, done: true })]);
    const at = Date.now();
    const plan = await call("GET");
    const mine = !plan.due.length && plan.lookUps[0];
    const was = mine ? await look(mine.seasonId) : null;
    // Reading all that took real time the bot's machine wouldn't: the clock goes back to when it called.
    await db.set(at);
    const r = await call("POST");
    const after = Date.now();
    const next = r.next ? Date.parse(r.next) : null;
    // How many of an answer's results went in ("4 of 5 result(s) in every league": the rest wait for another answer).
    const count = (r.message ?? "").match(/(\d+ of \d+) result/)?.[1];
    const asked = r.job ? `${label(r.job.seasonId)} Ep ${r.job.episode} (${r.job.slot}): ${r.ok ? `${count ? `${count} ` : ""}in` : "not found"}` : r.recaps ? `write-ups, ${label(r.recaps.season)}: ${r.recaps.filled ?? "none"}${r.recaps.error ? " (it failed)" : ""}` : r.names ? `what they go by, ${label(r.names.season)}` : r.fill || r.catchup?.length || r.fix ? "another job" : null;
    if (next !== null && next < at) bad.past.push(`${utc(at)}: ${utc(next)}`);
    if (!asked && next !== null && next <= after) bad.idle.push(`${utc(at)}: ${utc(next)}`);
    const fresh = (await call("GET")).next;
    if (fresh && (next === null || next - Date.parse(fresh) > MIN)) bad.late.push(`${utc(at)}: told ${utc(next)}, due ${utc(Date.parse(fresh))}`);
    await db.set(after);
    console.log(`${utc(at)}  ${eastern(at).padEnd(12)}  ${why.padEnd(18)}  ${(asked ?? "nothing due").padEnd(52)}  next ${next !== null && next <= after ? "now" : utc(next)}`);
    if (r.job?.slot === "watched") {
      const { seasonId, episode } = r.job;
      own.push({ key: `${label(seasonId)} Ep ${episode}`, at, ok: r.ok });
      if (r.ok) came.set(seasonId, [...(came.get(seasonId) ?? []), episode]);
      if (!mine || mine.seasonId !== seasonId || mine.episode !== episode) check(false, `it asked what the plan said it would (${label(seasonId)} Ep ${episode})`, mine);
      else {
        const now = await look(seasonId);
        const m = moved(was.all, now.all);
        const only = `${label(seasonId)} Ep ${episode} `;
        const lines = Object.keys(m.lines).filter((l) => !l.startsWith(only));
        const eps = new Set();
        for (const id of m.games) {
          const [x, y] = [byEpisode(was.games.get(id) ?? {}), byEpisode(now.games.get(id) ?? {})];
          for (const n of new Set([...x.keys(), ...y.keys()])) if (JSON.stringify(sorted(x.get(n))) !== JSON.stringify(sorted(y.get(n)))) eps.add(now.games.has(id) ? n : `another season's ${n}`);
        }
        const views = differ(was.shown, now.shown);
        const ok = !lines.length && [...eps].every((n) => n === episode) && !views.length && !m.flags;
        const n = Object.values(m.lines).reduce((t, x) => t + x, 0);
        check(ok, `  only Episode ${episode} moved: ${n} results, ${m.games.length} of ${now.games.size} games on the season (${m.totals.length} with other totals once it's seen); ${now.shown.length} people's view of theirs as it was`, { lines, eps: [...eps], views, flags: m.flags });
      }
      await db.set(after);
    }
    return { r, at, after, next };
  };

  const state = { next: null, checked: null };
  let calls = 0;
  await db.set(from);
  for (;;) {
    const now = Date.now();
    const why = state.checked === null ? "first run" : state.next !== null && now >= state.next ? "due" : now - state.checked >= CHECK_IN ? "check-in" : null;
    if (!why) {
      const to = Math.min(state.next ?? Infinity, state.checked + CHECK_IN);
      // The timer's next minute.
      const at = Math.ceil(to / MIN) * MIN;
      if (at >= until) break;
      await db.set(at);
      continue;
    }
    let reason = why;
    for (const started = now; ; reason = "back to back") {
      if (++calls > 600) throw new Error("the clock never settled");
      const { r, after, next } = await oneCall(reason);
      state.next = next !== null && next <= after && !r.job ? after + BACK_OFF : next;
      state.checked = after;
      if (!(r.job && state.next !== null && state.next <= Date.now() && Date.now() - started < BACK_TO_BACK)) break;
    }
    // The timer fires once a minute, and never while a tick is still going.
    await db.set(Math.ceil((Date.now() + 1) / MIN) * MIN);
  }

  console.log(`\nIts own look-ups, ${utc(from)} to ${utc(until)}: ${own.length}, in ${calls} calls`);
  for (const o of own) console.log(`  ${utc(o.at)}  ${eastern(o.at).padEnd(12)}  ${o.key}${o.ok ? "" : "  (not found)"}`);
  console.log("");
  check(!bad.past.length, "the bot was never told a time that's gone", bad.past);
  check(!bad.idle.length, "nor \"now\" with nothing asked", bad.idle);
  check(!bad.late.length, "nor a time later than what was due", bad.late);

  // ---------- then they get to it ----------
  if (args.includes("--reveal")) {
    const { catchUpRevealMany } = lib("lib/server/season-episodes.ts");
    for (const [seasonId, eps] of came) {
      for (const user of await playing(seasonId)) {
        const games = (await quietly(() => seasonGames(user, seasonId, null))).games.filter((g) => g.catchUp);
        const couches = new Map((await q("SELECT id, couch_id FROM leagues WHERE id = ANY($1::uuid[])", [games.map((g) => g.leagueId)])).map((l) => [l.id, l.couch_id]));
        const last = Math.max(...eps);
        const of = {};
        for (const couch of new Set(couches.values())) {
          const ids = games.filter((g) => couches.get(g.leagueId) === couch).map((g) => g.leagueId);
          const start = Math.min(...games.filter((g) => ids.includes(g.leagueId)).map((g) => g.catchUp.week));
          for (let n = start; n <= last; n++) {
            const at = games.filter((g) => ids.includes(g.leagueId) && g.catchUp.week <= n).map((g) => g.leagueId);
            const x = await quietly(() => catchUpRevealMany(user, seasonId, couch, at, n)).catch((e) => ({ reveals: [], failed: [{ error: e.message }] }));
            of[n] = `${(of[n] ? Number(of[n].split(" of ")[0]) : 0) + x.reveals.length} of ${(of[n] ? Number(of[n].split(" of ")[1]) : 0) + at.length}`;
            if (x.failed.length) check(false, `${label(seasonId)}: someone reveals Episode ${n}`, x.failed.map((f) => f.error));
          }
        }
        if (games.length) check(eps.every((n) => of[n] && of[n].split(" of ")[0] === of[n].split(" of ")[1]), `${label(seasonId)}: someone at their own pace reveals on to Episode ${last}: ${Object.entries(of).map(([n, v]) => `Ep ${n} in ${v} games`).join(", ")}`, of);
      }
    }
  }
  await quietly(settled);
  await bot.close();
  await pool.end();
  await db.end();
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
