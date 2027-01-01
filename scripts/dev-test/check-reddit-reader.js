// Dev-only check of how a Reddit thread is found and read (src/lib/server/reddit.ts, lib/sports/game-threads.ts), each case as it went
// wrong on real threads (2026-12-22), against the stand-in for Reddit (fake-reddit.js: its ids and its lists as Reddit's really are) and
// the kept copy's real tables. No server and no browser:
//   grows    a thread read to its end while its game's on, then grown: someone who gets there later has all of it, and only what
//            wasn't kept is asked for
//   hole     kept only now and then by people watching live: the stretches between are read as someone behind comes to them
//   before   threads as they were kept before 2026-12-22: marked whole at half past the start, and part read out of order (Reddit's
//            lists aren't in posting order): both heal as somebody asks, with no migration
//   whole    asked for after its end, a thread is never asked for again; one still going never says it's whole
//   middle   someone who opens a long thread in its middle has their moment in the first answer, and nothing ahead of it
//   quiet    a quiet thread costs a few asks a game, not one a comment
//   guards   one reader a thread at a time, no asks for a minute after a failure (what came before it kept), none when Reddit's
//            allowance is nearly spent (live still read), nothing while nobody asks
//   counter  ids as they were until this autumn (a plain counter): read in order from the start
//   live     someone live costs one ask and three trips to the database a read, as before
//   recap    each part of a long game has its most upvoted comment at once; a show's history fills from your mark back
//   opening  coming in: one ask has all said up to your moment, a game's too; nothing said yet, when the first is; Reddit not answering
//   finder   GDT, posted 13 hours before, yesterday's against the same team, a doubleheader, codes, no word for a thread, two at once,
//            the front page alone, Reddit not answering; and a subreddit's likely threads, the busiest first
//
//   node scripts/dev-test/check-reddit-reader.js [--only=grows,finder]
//
// Needs the local database, migrated (refused otherwise); .env.local. Rows: reddit_threads 'zt%' and their comments, removed after
// (also at the start, for a run that died).
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(root, "db", "after-now.js") } });
const fakeReddit = require("./fake-reddit");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-reddit-reader runs against a local database only");
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
const MIN = 60_000;
const H = 60 * MIN;

const R = jiti("../../src/lib/server/reddit.ts");
const { pool } = jiti("../../src/lib/server/pool.ts");
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failed++;
};
const down = () => pool.query("DELETE FROM reddit_threads WHERE id LIKE 'zt%'");
// The app's own trips, counted (the pool's and a checked-out connection's).
let trips = 0;
const countTrips = (o) => {
  const q = o.query.bind(o);
  o.query = (...a) => (trips++, q(...a));
};
countTrips(pool);

/** A thread, `perMin` comments a minute from `from` to `to` (ms), each worth k % 13 votes. */
let made = 0;
function threadOf(from, to, perMin, title = "Game Thread: ZT Eagles at ZT Texans") {
  const id = `ztrd${++made}`;
  const list = [];
  for (let t = from, k = 0; t < to; t += MIN / perMin, k++) list.push({ id: `${id}c${k}`, at: Math.round(t), score: k % 13, body: `ZT ${k}` });
  return { t: { sub: "zt_reader", id, title, url: `https://www.reddit.com/r/zt_reader/comments/${id}` }, list };
}
const start = (threads, more = {}) =>
  fakeReddit.start({ threads: threads.map((x) => ({ sub: x.t.sub, id: x.t.id, title: x.t.title, created: x.list[0]?.at ?? Date.now() })), comments: Object.fromEntries(threads.map((x) => [x.t.id, x.list])), ...more });
/** What someone at `moment` asks for (data.ts redditWindow). */
const win = (m) => [Math.floor((m - 5 * MIN) / MIN) * MIN, Math.ceil((m + MIN) / MIN) * MIN];
const row = async (id) => (await pool.query("SELECT cardinality(more_ids) AS unread, extract(epoch FROM read_to) * 1000 AS looked, backfilled_at IS NOT NULL AS whole, (SELECT count(*)::int FROM reddit_comments WHERE thread_id = $1) AS kept FROM reddit_threads WHERE id = $1", [id])).rows[0];
/** The comments between two moments that someone asking there gets, after `asks` requests (the phone's, every 20 s). */
async function at(t, moment, base, asks = 3) {
  let got = [];
  for (let i = 0; i < asks; i++) got = await R.windowComments(t, ...win(moment), base);
  return got;
}
const inWin = (list, m) => ((w) => list.filter((c) => c.at >= w[0] && c.at <= w[1]))(win(m));
/** Everything in the window is there (up to what one answers with), and nothing past it. */
const all = (got, list, m) => got.length === Math.min(400, inWin(list, m).length) && got.every((c) => c.at <= win(m)[1]);
/** Keep these as a live read would have: the newest 100 as of `when`. */
const liveRead = (t, list, when) =>
  pool.query("INSERT INTO reddit_comments (thread_id, id, at, score, body, url) SELECT $1, x.id, to_timestamp(x.at / 1000.0), 1, 'ZT kept', '' FROM unnest($2::text[], $3::float8[]) AS x(id, at) ON CONFLICT DO NOTHING", [
    t.id,
    ...[(c) => c.id, (c) => c.at].map((f) => list.filter((c) => c.at <= when).slice(-100).map(f)),
  ]);

const cases = {
  async grows() {
    const now = Date.now();
    const S = now - 100 * MIN;
    const x = threadOf(S - 10 * MIN, now, 20);
    let upTo = S + 30 * MIN;
    const r = await start([x], { upTo: () => upTo });
    // Half an hour in: someone eight minutes behind reads all there is.
    const early = await at(x.t, upTo - 8 * MIN, r.url);
    const then = await row(x.t.id);
    check(all(early, x.list, upTo - 8 * MIN) && !then.whole, `grows: half an hour in, all there at their moment (${early.length}), and the thread isn't marked whole`);
    // As it would be then: its ids were last asked for at that moment.
    await pool.query("UPDATE reddit_threads SET read_to = to_timestamp($2 / 1000.0) WHERE id = $1", [x.t.id, upTo]);
    upTo = now;
    const kept = new Set((await pool.query("SELECT id FROM reddit_comments WHERE thread_id = $1", [x.t.id])).rows.map((c) => c.id));
    r.read.length = 0;
    let good = 0;
    const marks = [35, 45, 55, 65, 75, 85, 90];
    for (const m of marks) good += all(await at(x.t, S + m * MIN, r.url), x.list, S + m * MIN) ? 1 : 0;
    check(good === marks.length, `grows: an hour on, everything's there at each of ${marks.length} moments (${good})`);
    check(!r.read.some((id) => kept.has(id)), `grows: only what wasn't kept was asked for (${r.read.length} asked, ${r.read.filter((id) => kept.has(id)).length} of them had)`);
    check(new Set(r.read).size === r.read.length, "grows: none asked for twice");
    return r;
  },
  async hole() {
    const now = Date.now();
    const S = now - 120 * MIN;
    const x = threadOf(S, now, 20);
    let upTo = S + 20 * MIN;
    const r = await start([x], { upTo: () => upTo });
    await at(x.t, S + 5 * MIN, r.url);
    await pool.query("UPDATE reddit_threads SET read_to = to_timestamp($2 / 1000.0) WHERE id = $1", [x.t.id, upTo]);
    upTo = now;
    // Looked at live at 40 and at 70 minutes: the newest 100 each time (five minutes' worth), nothing between.
    for (const m of [40, 70]) await liveRead(x.t, x.list, S + m * MIN);
    const had = (await row(x.t.id)).kept;
    r.read.length = 0;
    r.asked.length = 0;
    let good = 0;
    const marks = [25, 33, 40, 48, 60, 70, 80];
    for (const m of marks) good += all(await at(x.t, S + m * MIN, r.url), x.list, S + m * MIN) ? 1 : 0;
    check(good === marks.length, `hole: someone watching through both has everything at each of ${marks.length} moments (${good}; ${had} kept before, ${(await row(x.t.id)).kept} after)`);
    check(!r.read.some((id) => x.list.find((c) => c.id === id && c.at > S + 35 * MIN && c.at <= S + 40 * MIN - MIN)), "hole: what the live looks kept isn't asked for again");
    check(r.asked.filter((p) => p.startsWith("/comments/")).length === 1, `hole: its ids asked for once (${r.asked.filter((p) => p.startsWith("/comments/")).length}), the rest by id in ${r.asked.filter((p) => p === "/api/morechildren").length} asks`);
    return r;
  },
  async before() {
    const now = Date.now();
    const S = now - 3 * H;
    // r/detroitlions on Sunday: read to its end early in the game and marked whole; after that the newest 100 at a few looks.
    const x = threadOf(S - 10 * MIN, S + 150 * MIN, 45);
    const y = threadOf(S - 10 * MIN, S + 150 * MIN, 45);
    const r = await start([x, y]);
    const keepAll = (t, list) => pool.query("INSERT INTO reddit_comments (thread_id, id, at, score, body, url) SELECT $1, x.id, to_timestamp(x.at / 1000.0), 1, 'ZT kept', '' FROM unnest($2::text[], $3::float8[]) AS x(id, at)", [t.id, list.map((c) => c.id), list.map((c) => c.at)]);
    const early = x.list.filter((c) => c.at <= S + 10 * MIN);
    await pool.query("INSERT INTO reddit_threads (id, sub, title, more_ids, read_to, backfilled_at) VALUES ($1, 'zt_reader', 'ZT', '{}', to_timestamp($2 / 1000.0), to_timestamp($2 / 1000.0))", [x.t.id, early.at(-1).at]);
    await keepAll(x.t, early);
    for (const m of [60, 140]) await liveRead(x.t, x.list, S + m * MIN);
    const was = (await row(x.t.id)).kept;
    let good = 0;
    const marks = [12, 40, 60, 90, 120, 139];
    for (const m of marks) good += all(await at(x.t, S + m * MIN, r.url), x.list, S + m * MIN) ? 1 : 0;
    check(good === marks.length, `before: marked whole ten minutes in with ${was} of ${x.list.length} kept, it's all there at each of ${marks.length} moments now (${good})`);
    // Part read in the order Reddit lists them: two pieces from all over the next hour, and "read up to" the newest of them.
    const [, l] = await (await fetch(`${r.url}/comments/${y.t.id}?sort=old&limit=500`)).json();
    const rest = l.data.children.find((c) => c.kind === "more").data.children;
    const first = l.data.children.filter((c) => c.kind === "t1").map((c) => c.data.id);
    const read = y.list.filter((c) => first.includes(c.id) || rest.slice(0, 200).includes(c.id));
    const to = Math.max(...read.map((c) => c.at));
    await pool.query("INSERT INTO reddit_threads (id, sub, title, more_ids, read_to) VALUES ($1, 'zt_reader', 'ZT', $2, to_timestamp($3 / 1000.0))", [y.t.id, rest.slice(200), to]);
    await keepAll(y.t, read);
    const m = S + 10 * MIN;
    const thin = inWin(read, m).length;
    const got = await at(y.t, m, r.url);
    check(all(got, y.list, m) && to > m + 30 * MIN, `before: "read" to ${Math.round((to - S) / MIN)} minutes with ${thin} of ${inWin(y.list, m).length} at minute 10, all of them there now (${got.length})`);
    return r;
  },
  async whole() {
    const now = Date.now();
    const S = now - 9 * H;
    const x = threadOf(S, S + 2 * H, 4);
    const r = await start([x]);
    for (let m = 5; m < 120; m += 10) await at(x.t, S + m * MIN, r.url, 1);
    const a = await row(x.t.id);
    const asked = r.asked.length;
    for (let m = 5; m < 120; m += 10) await at(x.t, S + m * MIN, r.url, 1);
    check(a.whole && a.unread === 0 && a.kept === x.list.length, `whole: a finished thread read through is whole (${a.kept} of ${x.list.length})`);
    check(r.asked.length === asked, `whole: watched again, Reddit's asked nothing (${asked} asks the first time, ${r.asked.length - asked} the second)`);
    return r;
  },
  async middle() {
    const now = Date.now();
    const S = now - 4 * H;
    const x = threadOf(S, S + 3 * H, 45);
    const r = await start([x]);
    const m = S + 110 * MIN;
    const got = await R.windowComments(x.t, ...win(m), r.url);
    const near = got.filter((c) => c.at > m - 2 * MIN && c.at <= m).length;
    check(near >= 2 * 45 - 1 && got.every((c) => c.at <= win(m)[1]), `middle: opened at 110 minutes of a ${x.list.length} comment thread, the two minutes up to it are in the first answer (${near} of 90), nothing past it`);
    check(r.asked.filter((p) => p !== "/api/v1/access_token").length === 3, `middle: in ${r.asked.filter((p) => p !== "/api/v1/access_token").length} asks`);
    check(all(await at(x.t, m, r.url, 2), x.list, m), "middle: and the whole window by the third");
    return r;
  },
  async quiet() {
    const now = Date.now();
    const S = now - 4 * H;
    const x = threadOf(S, S + 3 * H, 1);
    const r = await start([x]);
    let good = 0;
    let n = 0;
    for (let m = 1; m < 180; m++) {
      n++;
      good += all(await at(x.t, S + m * MIN, r.url, 1), x.list, S + m * MIN) ? 1 : 0;
    }
    const asks = r.asked.filter((p) => p !== "/api/v1/access_token").length;
    check(good === n && asks <= 4, `quiet: ${x.list.length} comments in three hours, all there at every minute (${good} of ${n}), in ${asks} asks`);
    return r;
  },
  async guards() {
    const now = Date.now();
    const S = now - 3 * H;
    const [a, b, c, d] = [1, 2, 3, 4].map(() => threadOf(S, S + 2 * H, 30));
    const r = await start([a, b, c, d]);
    // One reader a thread at a time: five people at once, one read.
    await Promise.all([1, 2, 3, 4, 5].map(() => R.windowComments(a.t, ...win(S + 60 * MIN), r.url)));
    check(r.asked.filter((p) => p === `/comments/${a.t.id}`).length === 1 && r.read.length === new Set(r.read).size, `guards: five at once, one reader (${r.asked.filter((p) => p === `/comments/${a.t.id}`).length} ask for its ids)`);
    // The third ask fails: the piece before it is kept, and nothing's asked for a while.
    let n = 0;
    r.fail = (p) => (p.startsWith("/api/morechildren") && ++n === 2 ? 429 : 0);
    const quiet = console.error;
    console.error = () => {};
    await R.windowComments(b.t, ...win(S + 60 * MIN), r.url);
    const had = (await row(b.t.id)).kept;
    r.asked.length = 0;
    await R.windowComments(b.t, ...win(S + 60 * MIN), r.url);
    console.error = quiet;
    r.fail = () => 0;
    check(had === 100 && r.asked.length === 0, `guards: after a 429 the piece before it is kept (${had}) and Reddit isn't asked again (${r.asked.length})`);
    // Reddit's allowance nearly spent: people behind get what's kept, someone live is still read for.
    r.left = 150;
    await R.newestComments(c.t, r.url);
    r.asked.length = 0;
    await R.windowComments(c.t, ...win(S + 60 * MIN), r.url);
    const behind = r.asked.length;
    await R.newestComments(d.t, r.url);
    check(behind === 0 && r.asked.length === 1, `guards: with 150 asks left, none for someone behind (${behind}), one for someone live (${r.asked.length - behind})`);
    r.left = 900;
    await R.newestComments(b.t, r.url);
    // Nobody asking: nothing read.
    r.asked.length = 0;
    await new Promise((ok) => setTimeout(ok, 3000));
    check(r.asked.length === 0, "guards: nothing's read while nobody asks");
    return r;
  },
  async counter() {
    const now = Date.now();
    const S = now - 5 * H;
    const x = threadOf(S, S + 2 * H, 6);
    x.list.forEach((c, k) => (c.id = (parseInt("p1abc00", 36) + k * 7).toString(36)));
    const r = await start([x], { plainIds: true });
    const m = S + 20 * MIN;
    const got = await at(x.t, m, r.url, 2);
    check(all(got, x.list, m), `counter: ids that don't say their time, read in order from the start (${got.length} at minute 20)`);
    for (let i = 0; i < 4; i++) await at(x.t, S + 100 * MIN, r.url, 1);
    check((await row(x.t.id)).kept === x.list.length, "counter: to the end, as people get there");
    return r;
  },
  async live() {
    const now = Date.now();
    const x = threadOf(now - 40 * MIN, now, 50);
    const r = await start([x]);
    await R.newestComments(x.t, r.url);
    r.asked.length = 0;
    const y = threadOf(now - 40 * MIN, now, 50);
    r.threads.push({ sub: y.t.sub, id: y.t.id, title: y.t.title, created: y.list[0].at });
    r.comments[y.t.id] = y.list;
    const random = Math.random;
    Math.random = () => 0.5; // not the read that clears out old threads
    trips = 0;
    const got = await R.newestComments(y.t, r.url);
    Math.random = random;
    check(got.length === 100 && r.asked.length === 1 && trips === 2, `live: a read is one ask (${r.asked.length}) and two trips to the database (${trips})`);
    return r;
  },
  async recap() {
    const now = Date.now();
    const S = now - 6 * H;
    const x = threadOf(S, S + 3 * H, 40);
    // The best of each quarter hour, deep in the thread.
    const best = Array.from({ length: 12 }, (_, i) => x.list.find((c) => c.at >= S + (i * 15 + 7) * MIN));
    best.forEach((c, i) => (c.score = 500 + i));
    const y = threadOf(S, S + 3 * H, 20);
    const r = await start([x, y]);
    const parts = best.map((_, i) => ({ from: S + i * 15 * MIN, to: S + (i + 1) * 15 * MIN }));
    const got = await R.bestComments(x.t, parts, r.url);
    check(got.length === 12 && got.every((c, i) => c.id === best[i].id), `recap: each of 12 parts of a ${x.list.length} comment thread has its best at the first ask (${got.filter((c, i) => c.id === best[i].id).length})`);
    // A show opened at 100 minutes: the hour before it, newest first; every comment, and nothing past it.
    const upto = S + 100 * MIN;
    const one = await R.historyComments(y.t, upto, "all", r.url);
    const due = y.list.filter((c) => c.at < upto && c.score > -3);
    const near = due.filter((c) => c.at > upto - 20 * MIN).length;
    check(one.filling && one.list.filter((c) => c.at > upto - 20 * MIN).length === near && one.list.every((c) => c.at <= upto), `recap: a history's last 20 minutes are whole at the first answer (${near}), still filling`);
    let h = one;
    let n = 1;
    for (; h.filling && n < 20; n++) h = await R.historyComments(y.t, upto, "all", r.url);
    check(!h.filling && h.list.length === Math.min(1500, due.length), `recap: and all of it after ${n} (${h.list.length} of ${due.length})`);
    return r;
  },
  async opening() {
    // Coming in (note 1199): one ask has what was said up to there, the best of each minute, what's around it, and where nothing has been said yet, when the first is.
    const now = Date.now();
    const S = now - 6 * H;
    const x = threadOf(S, S + 3 * H, 10);
    const quiet = threadOf(S + 54_000, S + H, 10);
    const r = await start([x, quiet]);
    const upto = S + 24 * MIN;
    const show = await R.openComments(x.t, { upto, begins: S, pace: 5, whole: true, again: false }, r.url);
    check(show.history.length > 0 && show.history.every((c) => c.at <= upto) && show.comments.some((c) => c.at > upto) && show.comments.every((c) => c.at <= upto + 2 * MIN), `opening: up to your moment in the history (${show.history.length}), and what's next in the rest (${show.comments.length})`);
    check(Math.max(...show.history.map((c) => c.at)) > upto - MIN, "opening: right up to it, the newest first");
    const asked = r.asked.length;
    let again = show;
    for (let i = 0; again.filling && i < 12; i++) again = await R.openComments(x.t, { upto, begins: S, pace: 5, whole: true, again: true }, r.url);
    check(!again.filling && Math.min(...again.history.map((c) => c.at)) < S + 2 * MIN, `opening: asked again, back to its start (${r.asked.length - asked} asks)`);
    const first = await R.openComments(quiet.t, { upto: S, begins: S, pace: 5, whole: true, again: true }, r.url);
    const due = Math.min(...quiet.list.filter((c) => c.at >= S && c.score > -3).map((c) => c.at));
    check(!first.history.length && Math.abs(first.next - due) < 1000, `opening: nothing said yet, and the first is ${Math.round((first.next - S) / 1000)} s in (${Math.round((due - S) / 1000)})`);
    // A game, behind: what was said before you came is there, and its thread is never read whole for it.
    const g = threadOf(S, S + 3 * H, 20);
    r.threads.push({ sub: g.t.sub, id: g.t.id, title: g.t.title, created: S });
    r.comments[g.t.id] = g.list;
    const was = r.asked.length;
    const game = await R.openComments(g.t, { upto: S + 75 * MIN, begins: S, pace: 3, whole: false, again: false }, r.url);
    check(game.history.length > 20 && game.history.every((c) => c.at <= S + 75 * MIN) && r.asked.length - was <= 5, `opening: a game at 75 minutes has ${game.history.length} from before, in ${r.asked.length - was} asks`);
    r.fail = () => 503;
    const other = threadOf(S, S + H, 5);
    const away = await R.openComments(other.t, { upto, begins: S, pace: 5, whole: true, again: false }, r.url);
    check(away.away === true && !away.filling, "opening: Reddit doesn't answer, and it says so (never that there's nothing)");
    return r;
  },
  async finder() {
    const S = Date.parse("2026-12-23T00:00:00Z") + Math.round((Date.now() - Date.parse("2026-12-23T00:00:00Z")) / (24 * H)) * 24 * H - 24 * H;
    const day = (ms) => new Date(ms - 5 * H).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
    const nhl = (teams, startsAt = S) => ({ league: "hockey/zt-nhl", teams, startsAt });
    const mlb = (teams, startsAt) => ({ league: "baseball/zt-mlb", teams, startsAt });
    const r = await fakeReddit.start({
      threads: [
        // r/BostonBruins: GDT, and no word for a thread.
        { sub: "zt_bos", id: "ztb1", title: `GDT: Boston Bruins at New York Islanders - ${day(S)} - 7PM`, created: S - 46 * MIN, comments: 595 },
        { sub: "zt_bos", id: "ztb2", title: `PGT: Philadelphia Flyers 4, Boston Bruins 1 - ${day(S - 48 * H)}`, created: S - 51 * H, comments: 186 },
        { sub: "zt_bos", id: "ztb3", title: "WAKE UP!!! IT'S GAME DAY!!! BRUINS AT ISLANDERS", created: S - 10 * H, comments: 47 },
        // r/NewYorkIslanders: up at 6 in the morning.
        { sub: "zt_nyi", id: "ztn1", title: `Game Thread: Boston Bruins (19-16-1) @ New York Islanders (17-12-7) ${day(S)} 7:00 PM EST`, created: S - 13 * H, comments: 230 },
        { sub: "zt_nyi", id: "ztn0", title: `Game Thread: New York Rangers (18-16-2) @ New York Islanders (16-12-7) ${day(S - 48 * H)} 7:00 PM EST`, created: S - 61 * H, comments: 533 },
        // Yesterday's against the same team, with today's not up yet: by its date, and with none by when it went up.
        { sub: "zt_yes", id: "zty1", title: `Game Thread: Boston Bruins at New York Islanders - ${day(S - 24 * H)} - 7:00PM EST`, created: S - 25 * H, comments: 900 },
        { sub: "zt_yes2", id: "zty2", title: "GAME THREAD: Bruins (18-16) @ Islanders (17-11) - 7:00 PM", created: S - 24 * H, comments: 900 },
        // Codes alone; only a title naming both teams; no word for a thread at all, found by neither the search's words nor the front page.
        { sub: "zt_ana", id: "zta1", title: "Game Thread: BOS @ NYI", created: S - 90 * MIN, comments: 3 },
        { sub: "zt_stl", id: "zts1", title: "Game 162: St. Louis Cardinals (77-84) @ Milwaukee Brewers (102-59) [2:10 PM CT]", created: S - 2 * H, comments: 206, needs: /title:"Cardinals" AND title:"Brewers"/, unlisted: true },
        // Two at once: a fan's copy nobody's in, and the day's thread beside the game's own.
        { sub: "zt_two", id: "ztt1", title: "[Official] Game Thread: Boston Bruins at New York Islanders", created: S - 4 * MIN, comments: 9149 },
        { sub: "zt_two", id: "ztt2", title: "Game Thread: Boston Bruins @ New York Islanders - 7:00 PM EST", created: S - 25 * MIN, comments: 0 },
        { sub: "zt_day", id: "ztd1", title: `GDT: Bruins (14-12) @ Islanders (5-22) | ${day(S)} - 7:00 PM`, created: S - 12 * H, comments: 874 },
        { sub: "zt_day", id: "ztd2", title: `GAME THREAD: Bruins (14-12) @ Islanders (5-22) | ${day(S)} - 7:00 PM`, created: S - H, comments: 657 },
        // Up a minute ago: on the front page (pinned), not in the search yet.
        { sub: "zt_new", id: "ztw1", title: "Game Thread: Bruins at Islanders", created: S - MIN, comments: 1, pinned: true, unsearched: true },
        // A doubleheader, as r/NYYankees and the bots title them.
        { sub: "zt_dh", id: "ztg1", title: "Game Thread: New York Yankees vs Baltimore Orioles (Game 1) - 4:05 PM EST", created: S - 13 * H, comments: 954 },
        { sub: "zt_dh", id: "ztg2", title: "Game Thread: New York Yankees vs Baltimore Orioles (Game 2) - TBD", created: S - 13 * H, comments: 776 },
        { sub: "zt_dh", id: "ztg0", title: "Pre Game Thread: New York Yankees vs Baltimore Orioles", created: S - 5 * H, comments: 90 },
      ],
      comments: {},
    });
    const find = async (sub, game) => (await R.findThread(sub, game, r.url))?.id ?? null;
    const two = ["BOS", "NYI"];
    check((await find("zt_bos", nhl(two))) === "ztb1", "finder: a thread titled GDT (never the PGT, nor a fan's GAME DAY)");
    check((await find("zt_nyi", nhl(two))) === "ztn1", "finder: one posted 13 hours before the start");
    check((await find("zt_yes", nhl(two))) === null, "finder: yesterday's against the same team, by its date: none yet");
    check((await find("zt_yes2", nhl(two))) === null, "finder: yesterday's with no date in its title: none yet");
    check((await find("zt_nyi", nhl(["NYR", "NYI"]))) === null, "finder: never the wrong opponent's");
    check((await find("zt_ana", nhl(two))) === "zta1", "finder: teams by code (BOS @ NYI)");
    check((await find("zt_stl", mlb(["STL", "MIL"], S))) === "zts1", "finder: no word for a thread at all, by both teams' names");
    check((await find("zt_two", nhl(two))) === "ztt1", "finder: two at once, the one people are in");
    check((await find("zt_day", nhl(two))) === "ztd2", "finder: the day's GDT and the game's own thread, the game's");
    check((await find("zt_new", nhl(two))) === "ztw1", "finder: one Reddit's search doesn't have yet, from the front page");
    // On a game that's on, ten minutes on: its search failing and off the front page, the thread in use stays. Reddit answering without
    // it: gone.
    const real = Date.now;
    const on = { sub: "zt_on", id: "zto1", title: "Game Thread: Bruins at Islanders", created: real() - 2 * H, comments: 300 };
    r.threads.push(on);
    const startsAt = real() - H;
    await find("zt_on", nhl(two, startsAt));
    on.unlisted = true;
    r.fail = (p) => (p.includes("/search") ? 503 : 0);
    Date.now = () => real() + 11 * MIN;
    const stays = await find("zt_on", nhl(two, startsAt));
    r.fail = () => 0;
    on.unsearched = true;
    Date.now = () => real() + 22 * MIN;
    // (The one in use is had at once while it's looked for again: nobody coming in waits for that, and the next read has the answer.)
    const still = await find("zt_on", nhl(two, startsAt));
    await new Promise((ok) => setTimeout(ok, 300));
    const gone = await find("zt_on", nhl(two, startsAt));
    check(still === "zto1", "finder: looked for again, nobody waits for it");
    Date.now = real;
    check(stays === "zto1" && gone === null, `finder: a thread in use stays while Reddit's search fails (${stays}), and goes once Reddit answers without it (${gone})`);
    // 4:05 PM and 7:30 PM Eastern on S's day (S is 7 PM there).
    const [g1, g2] = [await find("zt_dh", mlb(["BAL", "NYY"], S - 175 * MIN)), await find("zt_dh", mlb(["BAL", "NYY"], S + 30 * MIN))];
    check(g1 === "ztg1" && g2 === "ztg2", `finder: a doubleheader, each game its own (${g1}, ${g2})`);
    const list = await R.likelyThreads("zt_day", S, false, r.url);
    check(list.map((x) => x.id).join() === "ztd1,ztd2" && list[0].comments === 874 && list[0].at === S - 12 * H, `finder: a subreddit's likely threads, the busiest first (${list.map((x) => `${x.comments}`).join(", ")})`);
    return r;
  },
};

(async () => {
  await down();
  // A checked-out connection's trips too, while it's out (the pool's own query takes one by callback: counted already).
  const connect = pool.connect.bind(pool);
  pool.connect = (cb) => {
    if (cb) return connect(cb);
    return connect().then((c) => {
      countTrips(c);
      const release = c.release;
      c.release = (...a) => (delete c.query, release.apply(c, a));
      return c;
    });
  };
  try {
    for (const [name, run] of Object.entries(cases)) {
      if (ONLY.length && !ONLY.includes(name)) continue;
      const r = await run().catch((e) => (check(false, `${name}: ${e.stack}`), null));
      await r?.close();
    }
  } finally {
    await down();
    await pool.end();
  }
  console.log(failed ? `${failed} failed` : "all passed");
  process.exit(failed ? 1 : 0);
})();
