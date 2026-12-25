/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: what the talk's reads ask of the database (docs/HOSTING.md): each one's queries, how many of them in a row, and the size of its answer,
// asked twice so the second is what a poll costs. No server (in-process.js); brings new-fixture.js's couch up and takes it down.
//   node scripts/dev-test/said-cost.js
//   IN_PROCESS_ROOT=.ui-atlas/before node scripts/dev-test/said-cost.js     the same of another commit (git archive <commit> src db, there)
const { app } = require("./in-process");
const { up, down, PASSWORD } = require("./new-fixture");
const { Pool } = require("pg");

(async () => {
  const db = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const w = await up(db);
  await require("./said-lines").sayOnNight(db, { seasonId: w.seasonId, episode: 3, ms: 600000, userId: w.users.riley, couchId: w.couchId, text: "zt a night" });
  await db.query("INSERT INTO chat_messages (couch_id, user_id, author_name, type, text, sports_league, sports_event, sports_event_at) VALUES ($1, $2, 'riley', 'message', 'zt', 'basketball/nba', 'zt1', now() - interval '1 hour')", [w.couchId, w.users.riley]);
  const a = app();
  const sam = await a.signIn("zt_nd_sam", PASSWORD);
  // A trip: queries that were out at the same time count once. Every pool of the app's, by the driver itself (never this script's own).
  let [n, out, trips] = [0, 0, 0];
  const query = Pool.prototype.query;
  Pool.prototype.query = function (...x) {
    const p = query.apply(this, x);
    if (this === db || !p?.finally) return p;
    n++;
    if (!out++) trips++;
    p.finally(() => out--).catch(() => {});
    return p;
  };
  const S = `/api/seasons/${w.seasonId}`;
  const C = `couch=${w.couchId}`;
  const L = `league=basketball%2Fnba&${C}`;
  for (const [what, url, poll] of [
    ["the page before the one Chat, opened", `${S}/chat?${C}`, (r) => `${S}/chat?${C}&v=${r.v}`],
    ["Chat, opened", `/api/couches/${w.couchId}/chat`, (r) => `/api/couches/${w.couchId}/chat?v=${r.v}`],
    ["Chat on one show, opened", `/api/couches/${w.couchId}/chat?season=${w.seasonId}`, (r) => `/api/couches/${w.couchId}/chat?season=${w.seasonId}&v=${r.v}`],
    ["Chat's badge", `${S}/chat/unread?${C}`],
    ["a league's Chat, opened", `/api/sports/league/chat?${L}`, (r) => `/api/sports/league/chat?${L}&v=${r.v}`],
    ["its badge", `/api/sports/league/chat/unread?${L}`],
    ["the watch along, a poll", `${S}/watch/4?${C}&at=1200000&since=1100000&rv=`],
    ["Home's couch", `/api/couches/${w.couchId}/hub`],
    ["an episode's page, what was said on it", `${S}/talk/3?${C}`],
    ["the same, of one not seen", `${S}/talk/5?${C}`],
  ]) {
    await sam("GET", url);
    [n, trips] = [0, 0];
    const r = await sam("GET", url);
    console.log(`${what}: ${r.status}, ${n} queries in ${trips} trips, ${r.text.length} characters`);
    if (!poll) continue;
    [n, trips] = [0, 0];
    const p = await sam("GET", poll(r.json));
    console.log(`  its poll, nothing new: ${n} queries in ${trips} trips, ${p.text.length} characters`);
  }
  await a.close();
  await down(db);
  await db.end();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
