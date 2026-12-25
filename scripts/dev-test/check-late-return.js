// Dev-only check of two things together (docs/PLAN-lost-signal.md, docs/PLAN-returns.md): a "who goes home" call answered in time and sent late, about
// somebody who has left and come back. Through the app's own server code, on a database of its own that's made for it and dropped after: the made-up season of
// check-returns.js (library-fixture.js's ZT Big House), its sixth night on the air, two people on a couch.
//   back before      somebody out in 1 and back in 3 is one of its answers; tapped with no signal, it counts, is marked late, and is right when they go again
//   back that night  somebody voted out and back in the same night is still who went home
//   out for good     somebody who never came back isn't one of its answers, late or not
//   set back         a clock put back past an outcome they'd been shown doesn't open it, whoever it's about
//
//   node scripts/dev-test/check-late-return.js [--keep]
//
// Needs AUTH_DATABASE_URL on this machine, only for its server: it makes and drops the database zt_late_return there. Nothing outside this machine.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const { Pool } = require("pg");

const url = new URL(process.env.AUTH_DATABASE_URL || "postgres://none");
if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname)) throw new Error("check-late-return runs on a local server only");
const dbAt = (db) => Object.assign(new URL(url.toString()), { pathname: `/${db}` }).toString();
const NAME = "zt_late_return";
process.env.AUTH_DATABASE_URL = dbAt(NAME);
for (const k of ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "OPENAI_API_KEY", "XAI_API_KEY", "LLM_BROWSER_API_URL", "LLM_BROWSER_API_KEY", "TMDB_READ_TOKEN", "VAPID_PRIVATE_KEY", "RESEND_API_KEY"]) process.env[k] = "";
globalThis.fetch = () => Promise.reject(new Error("nothing outside this machine"));
globalThis.__afterPending = [];
const root = path.join(__dirname, "..", "..");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(root, "src"), "@db": path.join(root, "db"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const lib = (p) => jiti(path.join(root, "src", p));
const log = console.log;
console.log = (...a) => (/^\[/.test(String(a[0])) ? undefined : log(...a));

let failures = 0;
const check = (ok, what, detail = "") => {
  log(`${ok ? "PASS" : "FAIL"}  ${what}${!ok && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 700)})` : ""}`);
  if (!ok) failures++;
};
const { day, CAST, fileOf } = require("./library-fixture");
const [ada, bea, cal, dot] = CAST;
const MIN = 60_000;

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

  // ---- the season: Ada out in 1 and back in 3, Bea out in 2 for good, and its sixth night on for 45 minutes ----
  const file = fileOf({ episodes: [] });
  const air = [3, 10, 17, 24, 31, 38];
  file.season.tv = { ...file.season.tv, episodeOrder: 6, premiereDate: day(air[0]), endDate: day(air[5]) };
  file.season.episodes = air.map((d, i) => ({ id: 9900100 + i, season: 3, number: i + 1, type: "regular", name: `Night ${i + 1}`, airdate: day(d), airstamp: `${day(d)}T01:00:00Z`, runtime: 60 }));
  file.rules.answer.twists = [...(file.rules.answer.twists ?? []), { id: "wayBack", name: "The way back", summary: "Viewers vote somebody who left back in.", type: "comeback", who: "peopleWhoLeft", how: "viewersVote" }];
  const put = await lib("lib/server/library/import.ts").importSeason(file, { go: true });
  if (!put.kept) throw new Error(`the season didn't go in: ${put.problems.join("; ")}`);
  const sid = put.seasonId;
  const people = [];
  for (const name of ["Ann", "Bob"]) {
    const id = `zt_lr_${name.toLowerCase()}`;
    await q(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", approved, "createdAt", "updatedAt") VALUES ($1, $2, $1 || '@example.com', true, $1, $1, true, now() - interval '60 days', now())`, [id, name]);
    people.push({ id, name, username: id });
  }
  const [ann, bob] = people;
  const [couch] = await q("INSERT INTO couches (name, created_by) VALUES ('ZT Porch', $1) RETURNING id", [ann.id]);
  for (const p of people) {
    await q("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [couch.id, p.id]);
    await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, 5) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, seen_through = 5", [p.id, sid]);
  }
  await q("UPDATE season_episodes SET air_at = now() - interval '45 minutes' - make_interval(days => (6 - number) * 7) WHERE season_id = $1", [sid]);
  const decide = (n, kind, name, method, type) =>
    q(
      `INSERT INTO season_decisions (season_id, episode_number, post_merge, kind, castaway_name, method, event_type, confidence, from_research, status, decided_at, created_at)
       VALUES ($1, $2, false, $3, $4, $5, $6, 'high', false, 'accepted', clock_timestamp(), clock_timestamp())`,
      [sid, n, kind, name, method, type]
    );
  const OUT = "Evicted by House Vote";
  await decide(1, "elimination", ada, OUT, "");
  await decide(2, "elimination", bea, OUT, "");
  await decide(3, "event", ada, "", "wayBackCameBack");

  const { makeCall, callsRead, actOnCall } = lib("lib/server/show-calls.ts");
  const { addLiveResult } = lib("lib/server/live-results-write.ts");
  let k = 0;
  /** A call of Ann's on who goes home, from 10:00 on her clock, open two minutes; Bob's clock ran past its close `ago` ms back, with nothing heard from
   *  him since a minute before. */
  const call = async (ago) => {
    const at = 10 * MIN + 1000 * k++;
    const { offers } = await callsRead(ann, sid, couch.id, 6, { at });
    const offer = offers.find((o) => o.form === "leaves");
    if (!offer) throw new Error(`nobody's asked who goes home: ${offers.map((o) => o.id).join(", ")}`);
    const { id } = await makeCall(ann, sid, couch.id, 6, { offer: offer.id, at, span: 2, mode: "live" });
    await q("UPDATE show_calls SET created_at = now() - interval '1 minute' WHERE id = $1", [id]);
    const closes = at + 2 * MIN;
    await q("DELETE FROM watch_sessions WHERE started_by = $1", [bob.id]);
    await q(
      `WITH s AS (INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms, running_since) VALUES ($1, 6, $2, $3, 'live', $4::int - 60000, now() - make_interval(secs => ($5::float8 + 60000) / 1000)) RETURNING id)
       INSERT INTO watch_session_people (session_id, user_id, seen_at, far_ms, far_at) SELECT id, $3, now() - make_interval(secs => ($5::float8 + 60000) / 1000), $4::int - 60000, now() - make_interval(secs => ($5::float8 + 60000) / 1000) FROM s`,
      [sid, couch.id, bob.id, closes, ago]
    );
    return { id, closes, offer };
  };
  const say = (c, answer, tappedAgo, at = c.closes - 5_000) => actOnCall(bob, sid, couch.id, 6, c.id, { answer, at, tapped: Date.now() - tappedAgo }).then(() => "in", (e) => e.message);
  const kept = async (c) => (await q("SELECT answer, late_at IS NOT NULL AS late FROM show_call_answers WHERE call_id = $1 AND user_id = $2 AND taken_back_at IS NULL", [c.id, bob.id]))[0] ?? null;
  const view = async (who, c, at = 40 * MIN) => {
    const r = await callsRead(who, sid, couch.id, 6, { at });
    return { v: r.calls.find((x) => x.id === c.id), points: r.tally.find((t) => t.who === bob.id)?.points ?? 0 };
  };
  const score = (c, name, at) => addLiveResult(ann, sid, couch.id, 6, { entry: c.offer.entry, out: true, people: [name], call: c.id, at });

  // ---- back before tonight ----
  const a = await call(3 * MIN);
  let r = await view(ann, a);
  check(r.v.options.includes(ada) && !r.v.options.includes(bea), "back before: Ada, out in 1 and back in 3, can be who goes home; Bea, out for good, can't", r.v.options);
  check(/isn't one of its answers/.test(await say(a, bea, 3 * MIN + 5_000)) && !(await kept(a)), "out for good: Bea isn't taken, late or not");
  let said = await say(a, ada, 3 * MIN + 5_000);
  let mine = await kept(a);
  check(said === "in" && mine?.answer === ada && mine.late, "back before: Bob said Ada in time, with no signal, and it got here three minutes after: it counts, and it's late", [said, mine]);
  await score(a, ada, 20 * MIN);
  r = await view(ann, a);
  check(r.v.decision?.answer === ada && r.points === 1 && r.v.called?.some((x) => x.name === "Bob" && x.late && x.answer === ada), "back before: Ada goes again: he called it, and the card says his came late", [r.v.decision, r.points, r.v.called]);

  // ---- voted out and back the same night ----
  const b = await call(3 * MIN);
  said = await say(b, cal, 3 * MIN + 5_000);
  await score(b, cal, 21 * MIN);
  const back = (name, at) => addLiveResult(ann, sid, couch.id, 6, { entry: "wayBackCameBack", moment: "wayBackCameBack", people: [name], at }).then(() => "in", (e) => e.message);
  const again = await back(cal, 25 * MIN);
  r = await view(ann, b);
  check(said === "in" && again === "in" && (await kept(b)).late && r.v.decision?.answer === cal, "back that night: Cal's voted out, and back before it's over: he's still who went home, and Bob's late one is right", [said, again, r.v.decision]);

  // ---- back earlier tonight, before the call ----
  const soon = await back(bea, 5 * MIN);
  const g = await call(3 * MIN);
  r = await view(ann, g);
  log(`NOTE  back earlier tonight (${soon}): Bea ${r.v.options.includes(bea) ? "can" : "can't"} be said to go home by a call made after it`);

  // ---- the rule itself, about somebody who came back ----
  const c = await call(3 * MIN);
  check(/closed by then/.test(await say(c, ada, 60_000)) && !(await kept(c)), "tapped two minutes after it closed: no, whoever it's about");
  const d = await call(6 * MIN);
  check(/Too long ago/.test(await say(d, ada, 6 * MIN + 5_000)), "six minutes after: too long ago");

  // ---- the clock put back, having been shown who went ----
  const e = await call(-60_000);
  await score(e, dot, 22 * MIN);
  await q("UPDATE watch_session_people SET far_ms = $2, far_at = now(), seen_at = now() WHERE user_id = $1", [bob.id, 30 * MIN]);
  check(/closed by then/.test(await say(e, dot, 0)) && !(await kept(e)), "set back: he'd been to 30:00, where Dot's going was scored: her call stays closed to him");
  const f = await call(-60_000);
  await q("UPDATE watch_session_people SET far_ms = $2, far_at = now(), seen_at = now() WHERE user_id = $1", [bob.id, 15 * MIN]);
  said = await say(f, ada, 0);
  check(said === "in" && !(await kept(f)).late, "set back: he'd been past the close, and nothing had been scored on it by where he'd got to: open, and not late", said);

  while (globalThis.__afterPending.length) await globalThis.__afterPending.shift();
  await lib("lib/server/pool.ts").pool.end();
  await own.end();
  if (!process.argv.includes("--keep")) await admin.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
  await admin.end();
  log(failures ? `${failures} FAILED` : "ALL PASS");
  process.exit(failures ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
