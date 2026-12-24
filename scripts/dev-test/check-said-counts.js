/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: what's counted of what was said (src/lib/server/said.ts LINES_COUNTED: Couch points, By the numbers), and a line changed after it was
// said. A count never moves with a line somebody may not read: on an episode past their game at its own pace, though the show's mark is further on;
// and it does with one they may, on a sport's game whose score they've shown. One of Home's ready questions says nothing of its episode; in other
// words it might, so it's held as a line typed now, by whoever of its writer and its editor has seen the most.
//
//   node scripts/dev-test/check-said-counts.js
//
// No server (in-process.js). Needs .env.local's local database, migrated; brings new-fixture.js's couch up and takes it down. Exit 1 on a failure.
const path = require("path");
const { app } = require("./in-process");
const { up, down, PASSWORD } = require("./new-fixture");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 500)})`}`);
  if (!ok) failed++;
};

(async () => {
  const w = await up(pool);
  const { users, couchId: couch, seasonId: season, traitorsSeasonId: traitors } = w;
  const root = process.env.IN_PROCESS_ROOT ? path.resolve(process.env.IN_PROCESS_ROOT) : path.join(__dirname, "..", "..");
  const load = require("jiti")(__filename, { interopDefault: true, alias: { "@db": path.join(root, "db"), "@": path.join(root, "src") } });
  const { couchPointCounts } = load(path.join(root, "src/lib/server/couch-points.ts"));
  const lines = async (who, marks) =>
    (await couchPointCounts(couch, Object.values(users), users[who], new Map(Object.entries(marks)))).counts.filter((c) => c.userId === users.riley && c.kind === "chat").reduce((n, c) => n + c.all, 0);
  const say = (o) =>
    q(
      `INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, episode, author_seen, said_in, sports_league, sports_event, sports_event_at, created_at)
       VALUES ($1, $2, $3, 'zt', 'message', $4, $5, $5, $6, $7, $8, $9, now()) RETURNING id`,
      [couch, o.season ?? null, users[o.who ?? "riley"], o.text ?? "zt", o.on ?? null, o.where ?? (o.season ? "show" : null), o.event ? "basketball/nba" : null, o.event ?? null, o.event ? new Date(Date.now() - 3_600_000) : null]
    ).then((r) => r[0].id);
  await q("UPDATE couch_members SET joined_at = now() - interval '1 year' WHERE couch_id = $1", [couch]);
  await q("DELETE FROM chat_messages WHERE couch_id = $1 OR season_id = $2", [couch, season]);
  await q("UPDATE show_follows SET seen_through = 5 WHERE season_id = $1 AND user_id = ANY($2::text[])", [season, [users.sam, users.riley]]);
  await q("INSERT INTO user_settings (user_id, hide_sports_scores) VALUES ($1, true) ON CONFLICT (user_id) DO UPDATE SET hide_sports_scores = true", [users.sam]);

  console.log("\n-- behind the show, in a game at their own pace --");
  await say({ season, on: 3 });
  const [low, high] = [await lines("sam", { [season]: 3 }), await lines("sam", { [season]: 5 })];
  await say({ season, on: 5 });
  check((await lines("sam", { [season]: 3 })) === low, "on Episode 3 there: a line on Episode 5 moves nothing, though the show's mark is 5", [low, await lines("sam", { [season]: 3 })]);
  check((await lines("sam", { [season]: 5 })) === high + 1, "on Episode 5: it's counted", [high, await lines("sam", { [season]: 5 })]);
  check((await lines("sam", {})) === high + 1, "with nothing said of the season, it goes by the show's mark");
  await say({ season, on: 6 });
  check((await lines("sam", { [season]: Infinity })) === high + 1, "and a mark of everything is never further on than the show's own");

  console.log("\n-- a sport's game --");
  const was = await lines("sam", {});
  await say({ event: "zt9009" });
  check((await lines("sam", {})) === was, "one that may be keeping its score: not counted");
  await q("INSERT INTO sports_shown (user_id, league, event_id) VALUES ($1, 'basketball/nba', 'zt9009')", [users.sam]);
  check((await lines("sam", {})) === was + 1, "its score shown: counted at once, not eight days on", [was, await lines("sam", {})]);

  console.log("\n-- a ready question, in other words --");
  const open = app();
  const riley = await open.signIn("zt_nd_riley", PASSWORD);
  const sam = await open.signIn("zt_nd_sam", PASSWORD);
  const S = `/api/seasons/${season}/chat`;
  const C = `couch=${couch}`;
  await q("UPDATE show_follows SET seen_through = 4 WHERE season_id = $1 AND user_id = $2", [season, users.sam]);
  const ready = "Sam, what did you think of Episode 4?";
  const ask = await say({ season, on: 4, where: "episode", text: ready });
  const talk = await say({ season, on: 4, where: "episode", text: "zt on Four" });
  const at = async (id) => (await q("SELECT episode, author_seen, said_in FROM chat_messages WHERE id = $1", [id]))[0];
  check((await sam("GET", `${S}?${C}`)).text.includes(ready), "sam, on Episode 4, reads it");
  for (const id of [ask, talk]) {
    const r = await riley("PATCH", `${S}/${id}?${C}`, { text: `zqxfive she left on Five ${id}` });
    check(r.status === 200, "riley, on Episode 5, changes it", [r.status, r.text]);
  }
  const now = await at(ask);
  check(now.said_in === "show" && now.episode === 5, "the question's a line like any other now, on Episode 5", now);
  check(!(await sam("GET", `${S}?${C}`)).text.includes(`zqxfive she left on Five ${ask}`), "and sam has none of it");
  check((await at(talk)).said_in === "episode" && (await at(talk)).episode === 4, "a line said on an episode stays on it, as its writer put it", await at(talk));
  const same = await say({ season, on: 4, where: "episode", text: ready });
  await riley("PATCH", `${S}/${same}?${C}`, { text: ready });
  check((await at(same)).said_in === "episode", "saved as it was: nothing moves", await at(same));

  console.log("\n-- changed by somebody further on than its writer --");
  // On a season everybody watches at their own pace, sam on Episode 1 and riley, an admin, who may change anybody's, on 3.
  for (const [who, seen] of [["sam", 1], ["riley", 3]])
    await q("INSERT INTO show_follows (user_id, season_id, following, seen_through) VALUES ($1, $2, true, $3) ON CONFLICT (user_id, season_id) DO UPDATE SET following = true, private = false, seen_through = $3", [users[who], traitors, seen]);
  const theirs = await say({ season: traitors, who: "sam", on: 1, text: "zt sam's, on One" });
  await q(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [users.riley]);
  const boss = await open.signIn("zt_nd_riley", PASSWORD);
  const r = await boss("PATCH", `/api/seasons/${traitors}/chat/${theirs}?${C}`, { text: "zt he left on Three" });
  await q(`UPDATE "user" SET role = 'user' WHERE id = $1`, [users.riley]);
  check(r.status === 200 && (await at(theirs)).episode === 3, "sam's line in riley's words is on Episode 3, where riley is", [r.status, r.text, await at(theirs)]);
  await open.close();
})()
  .catch((e) => {
    console.error(e);
    failed++;
  })
  .finally(async () => {
    await down(pool).catch((e) => console.error(e));
    await pool.end();
    console.log(failed ? `\n${failed} failed` : "\nWhat's counted is what may be read.");
    process.exit(failed ? 1 : 0);
  });
