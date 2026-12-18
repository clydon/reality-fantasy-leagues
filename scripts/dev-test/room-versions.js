// Migration 0479's room versions (docs/PLAN-settle-once.md step 4a; src/lib/server/night.ts), checked on any database inside one
// transaction its caller opens and rolls back: what's said, called (a call, its answers, what was said of it), scored (a result, its
// taps and marks), said in the show's chat and who's on (a session, a person joining and leaving, the clock moving) move a couch's
// room; a heartbeat, touching a session, a solo watcher's line or call and a league's chat don't; research's results move the
// season's own room, and so does scoring once research is in. Everything it writes is its own world of zt- rows (version-world.js:
// a season with research's result on it, a couch, a person, a game), made inside the transaction, and it checks that it wrote nothing
// else.
//
// Used by tests/night.test.js (the local database) and check-room-versions.js (a Neon branch, from scripts/rehearse-migrations.js).
//   await client.query("BEGIN"); await checkRooms(client, check); await client.query("ROLLBACK");
// `check(ok, what, detail)` records each; `note(line)` says what it couldn't check.
const { versionWorld, strayWrites } = require("./version-world");

const SEASON_ROOM = "00000000-0000-0000-0000-000000000000";

async function checkRooms(c, check, note = () => {}) {
  if (!(await c.query("SELECT to_regclass('room_versions') AS t")).rows[0].t) {
    note("migration 0479 not applied here");
    return false;
  }
  const w = await versionWorld(c);
  const { season: s, couch, user: u } = w;
  const room = async (cid = couch) => Number((await c.query("SELECT v FROM room_versions WHERE season_id = $1 AND couch_id = $2", [s, cid])).rows[0]?.v ?? 0);
  const season = () => room(SEASON_ROOM);
  const moves = async (what, fn, by = 1, of = room) => {
    const before = await of();
    await fn();
    const moved = (await of()) - before;
    check(moved === by, `${what}: ${by ? "moves" : "doesn't move"} ${of === season ? "the season's room" : "the couch's room"}`, `moved ${moved}`);
  };

  await moves("a line said on the couch", () => c.query("INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text) VALUES ($1, 1, 60000, $2, $3, 'text', 'zt')", [s, u, couch]));
  await moves("a solo line", () => c.query("INSERT INTO watch_reactions (season_id, episode, runtime_ms, user_id, couch_id, kind, text) VALUES ($1, 1, 60000, $2, NULL, 'text', 'zt')", [s, u]), 0);
  await moves("a line taken back", () => c.query("DELETE FROM watch_reactions WHERE season_id = $1 AND couch_id = $2 AND text = 'zt'", [s, couch]));

  const session = (await c.query("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, mode, clock_ms) VALUES ($1, 1, $2, $3, 'stream', 0) RETURNING id", [s, couch, u])).rows[0].id;
  await moves("someone joining", () => c.query("INSERT INTO watch_session_people (session_id, user_id) VALUES ($1, $2)", [session, u]));
  await moves("a heartbeat", () => c.query("UPDATE watch_session_people SET seen_at = now() + interval '1 second' WHERE session_id = $1", [session]), 0);
  await moves("touching the session", () => c.query("UPDATE watch_sessions SET updated_at = now() WHERE id = $1", [session]), 0);
  await moves("the clock starting", () => c.query("UPDATE watch_sessions SET running_since = now() WHERE id = $1", [session]));
  await moves("the clock moved", () => c.query("UPDATE watch_sessions SET clock_ms = 90000 WHERE id = $1", [session]));
  await moves("together's version", () => c.query("UPDATE watch_sessions SET version = version + 1 WHERE id = $1", [session]));
  await moves("someone leaving", () => c.query("UPDATE watch_session_people SET left_at = now() WHERE session_id = $1", [session]));
  await moves("coming back", () => c.query("UPDATE watch_session_people SET left_at = NULL WHERE session_id = $1", [session]));

  const call = (await c.query(`INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode) VALUES ($1, 1, $2, $3, '{}', '{}', 60000, 60000, 'stream') RETURNING id`, [s, couch, u])).rows[0].id;
  await moves("a call answered", () => c.query("INSERT INTO show_call_answers (call_id, who, user_id, answer) VALUES ($1, $2, $2, 'Yes')", [call, u]));
  await moves("an answer taken back", () => c.query("UPDATE show_call_answers SET taken_back_at = now() WHERE call_id = $1", [call]));
  await moves("what happened, said", () => c.query("INSERT INTO show_call_said (call_id, user_id, answer, at_ms) VALUES ($1, $2, 'Yes', 70000)", [call, u]));
  await moves("a call ended", () => c.query("UPDATE show_calls SET ended_at = now() WHERE id = $1", [call]));
  await moves("a solo call", () => c.query(`INSERT INTO show_calls (season_id, episode, couch_id, made_by, ask, anchor, made_at_ms, span_ms, mode) VALUES ($1, 1, NULL, $2, '{}', '{}', 60000, 60000, 'stream')`, [s, u]), 0);

  await moves("a show chat line", () => c.query("INSERT INTO chat_messages (league_id, user_id, author_name, type, text, couch_id, season_id) VALUES (NULL, $1, 'zt', 'message', 'zt', $2, $3)", [u, couch, s]));
  await moves("a league's chat line", () => c.query("INSERT INTO chat_messages (league_id, user_id, author_name, type, text) VALUES ($1, $2, 'zt', 'message', 'zt')", [w.league, u]), 0);

  // Scoring on an episode research hasn't reached: the couch's room only.
  const ep = 99;
  await c.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number = $2", [s, ep]);
  const result = (await c.query(`INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people) VALUES ($1, $2, $3, 'zt', 'event', 'zt', '{"zt"}') RETURNING id`, [s, ep, couch])).rows[0].id;
  await moves("a tap", () => c.query("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, 61000, 'stream')", [result, u]));
  await moves("a tap before research is in", () => c.query("UPDATE live_result_taps SET taken_back_at = now() WHERE result_id = $1", [result]), 0, season);
  await moves("a mark", () => c.query("INSERT INTO live_result_marks (result_id, user_id, revealed_at) VALUES ($1, $2, now())", [result, u]));

  // Research's results: the season's room; and then scoring moves the season's too.
  const decision = (await c.query("SELECT id, episode_number FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind IN ('event', 'elimination', 'noexit') LIMIT 1", [s])).rows[0];
  if (decision) {
    await moves("research's result touched", () => c.query("UPDATE season_decisions SET status = status WHERE id = $1", [decision.id]), 1, season);
    const after = (await c.query(`INSERT INTO live_results (season_id, episode, couch_id, entry, kind, moment, people) VALUES ($1, $2, $3, 'zt', 'event', 'zt', '{"zt2"}') RETURNING id`, [s, decision.episode_number, couch])).rows[0].id;
    await moves("a tap once research is in", () => c.query("INSERT INTO live_result_taps (result_id, user_id, runtime_ms, mode) VALUES ($1, $2, 62000, 'stream')", [after, u]), 1, season);
  } else note("no research results on this season: the season's room not checked");

  const stray = await strayWrites(c, w);
  check(!stray.length, "touches nothing outside its own zt- rows", `${stray.length} rows outside: ${stray.slice(0, 5).join(", ")}`);
  return true;
}

module.exports = { checkRooms, SEASON_ROOM };
