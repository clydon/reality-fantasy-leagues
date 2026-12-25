/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: a question somebody types themselves in a show's watch along (src/lib/server/show-calls.ts; docs/PLAN-talk.md, "The one guard"): its words
// are theirs, as a line's are. Riley asks one at 41:00 of an episode; every way it could get out is asked for by somebody who hasn't started it,
// somebody at 20:00 and somebody at 42:00, and the push is caught. A ready question, which says nothing of what's happened, still goes to all of them.
// Then the same from somebody watching privately, and on a show that isn't on their shows: theirs alone, and nobody's told.
//
//   node scripts/dev-test/check-own-questions.js
//
// No server (in-process.js). Needs .env.local's local database, migrated; brings new-fixture.js's couch up and takes it down. Exit 1 on a failure.
const { app, phone, unphone } = require("./in-process");
const { up, down, PASSWORD } = require("./new-fixture");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 500)})`}`);
  if (!ok) failed++;
};
const min = (m) => m * 60_000;

(async () => {
  const w = await up(pool);
  const { users, couchId: couch, seasonId: season } = w;
  const N = 5;
  await require("../../db/rulebooks.js").ensureSeasonRulebook(pool, season);
  // Sam and jordan have seen the one before; alex this one.
  await q("UPDATE show_follows SET seen_through = $3 WHERE season_id = $1 AND user_id = ANY($2::text[])", [season, [users.sam, users.jordan], N - 1]);
  for (const who of ["sam", "jordan", "alex"]) await phone(pool, users[who], who);
  const open = app();
  const as = {};
  for (const who of ["riley", "sam", "jordan", "alex"]) as[who] = await open.signIn(`zt_nd_${who}`, PASSWORD);
  const URL = `/api/seasons/${season}/watch/${N}/calls`;
  const make = async (who, body) => {
    open.pushes.length = 0;
    const r = await as[who]("POST", `${URL}?couch=${couch}`, body);
    if (r.status !== 200) throw new Error(`not made: ${r.status} ${r.text}`);
    // Its Undo passes, and whoever's told is.
    await q("UPDATE show_calls SET created_at = now() - interval '20 seconds' WHERE id = $1", [r.json.id]);
    await open.settled(11_500);
    return { id: r.json.id, pushes: [...open.pushes] };
  };
  const read = (who, at) => as[who]("GET", `${URL}?couch=${couch}${at === null ? "" : `&at=${at}`}`);
  const own = { offer: "own", question: "zqxown did he just give him the idol", choices: ["zqxyes", "zqxno"], at: min(41), span: 5 };

  console.log("\n-- a question of riley's own, at 41:00 --");
  const mine = await make("riley", own);
  check(mine.pushes.length === 3 && !/zqx/.test(JSON.stringify(mine.pushes)), "everybody's told, and never a word of it", mine.pushes);
  check(mine.pushes.every((p) => /riley/i.test(JSON.stringify(p)) && /Ep(isode)? 5/.test(p.body)), "but who asked, and in which episode", mine.pushes);
  const bell = await q("SELECT title, body FROM notifications WHERE key = $1", [`show-call:${mine.id}`]);
  check(!/zqx/.test(JSON.stringify(bell)), "nor in the bell", bell);
  check(!/zqx/.test((await read("sam", null)).text), "sam, who hasn't started it: nothing of it on Tonight");
  check(!/zqx/.test((await read("jordan", min(20))).text), "jordan, at 20:00: nothing");
  check(!/zqx/.test((await read("jordan", min(40) + 59_000)).text), "nor a second before");
  // (Started it, and asked with no clock: a phone's next look at Tonight.)
  await as.jordan("POST", `/api/seasons/${season}/watch/${N}/session?couch=${couch}`, { at: min(20), mode: "stream", running: true });
  check(!/zqx/.test((await read("jordan", null)).text), "nor with no clock at all, having started it");
  check(/zqxown/.test((await read("jordan", min(42))).text), "at 42:00: there it is");
  check(/zqxown/.test((await read("alex", null)).text), "alex, who's seen the episode, has it");
  const early = await as.sam("POST", `${URL}/${mine.id}?couch=${couch}`, { answer: "zqxyes", before: true });
  const none = await as.sam("POST", `${URL}/00000000-0000-4000-8000-000000000000?couch=${couch}`, { answer: "zqxyes", before: true });
  check(early.status === 404 && early.text === none.text, "answered by its id before it's been heard: as one that isn't there", [early.status, early.text]);
  const late = await as.jordan("POST", `${URL}/${mine.id}?couch=${couch}`, { answer: "zqxyes", at: min(42) });
  check(late.status === 200, "answered at 42:00: taken", [late.status, late.text]);

  console.log("\n-- a ready one --");
  const offers = (await read("riley", min(41))).json.offers;
  const ready = offers.find((o) => o.form !== "own" && o.form !== "ou" && o.form !== "h2h");
  check(!!ready, "there's one to make", offers.map((o) => o.id));
  const there = await make("riley", { offer: ready.id, at: min(41), span: 5 });
  check(there.pushes.length === 2 && there.pushes.every((p) => p.body.includes(ready.question)), "it goes to whoever isn't watching now, with its question", there.pushes);
  check((await read("sam", null)).json.calls.some((c) => c.id === there.id), "and is there to answer before starting");

  console.log("\n-- what riley asks watching privately, or off their shows --");
  for (const [what, set] of [["watching privately", "private = true"], ["on a show that isn't on their shows", "following = false, private = false"]]) {
    await q(`UPDATE show_follows SET ${set} WHERE user_id = $1 AND season_id = $2`, [users.riley, season]);
    for (const [kind, body] of [["their own", own], ["a ready one", { offer: ready.id, at: min(43), span: 5 }]]) {
      const c = await make("riley", body);
      const [row] = await q("SELECT couch_id FROM show_calls WHERE id = $1", [c.id]);
      check(row.couch_id === null && !c.pushes.length, `${what}, ${kind}: on no couch, and nobody's told`, { row, pushes: c.pushes });
      const theirs = (await read("riley", min(44))).json.calls.find((x) => x.id === c.id);
      check(!!theirs?.maker.you, "it's there for riley");
      const heard = await Promise.all([read("jordan", min(50)), read("alex", null), read("sam", null)]);
      check(!heard.some((r) => r.text.includes(c.id)), "and for nobody else");
      const said = await as.riley("POST", `${URL}/${c.id}?couch=${couch}`, { answer: kind === "their own" ? "zqxno" : ready.options[0] ?? (await read("riley", min(44))).json.people[0], at: min(44) });
      check(said.status === 200, "riley answers it", [said.status, said.text]);
      check((await as.alex("POST", `${URL}/${c.id}?couch=${couch}`, { answer: "zqxno", at: min(44) })).status === 404, "alex can't");
      check((await as.riley("DELETE", `${URL}/${c.id}?couch=${couch}&at=${min(44)}`)).status === 200, "and riley can take it out");
    }
  }

  console.log("\n-- what riley answers watching privately, on the couch's --");
  await q("UPDATE show_follows SET following = true, private = false WHERE user_id = $1 AND season_id = $2", [users.riley, season]);
  const asked = await make("alex", { offer: ready.id, at: min(45), span: 5 });
  const pick = ready.options[0] ?? (await read("alex", min(46))).json.people[0];
  check((await as.jordan("POST", `${URL}/${asked.id}?couch=${couch}`, { answer: pick, at: min(46) })).status === 200, "jordan, watching with them, answers");
  const seenBy = async (who) => (await read(who, min(60))).json.calls.find((x) => x.id === asked.id);
  const before = [await seenBy("alex"), await seenBy("jordan")];
  await q("UPDATE show_follows SET private = true WHERE user_id = $1 AND season_id = $2", [users.riley, season]);
  check((await as.riley("POST", `${URL}/${asked.id}?couch=${couch}`, { answer: pick, at: min(46) })).status === 200, "riley, privately, does too");
  const after = [await seenBy("alex"), await seenBy("jordan")];
  check(JSON.stringify(after) === JSON.stringify(before), "nobody else has it: not named, and not in the count", { before, after });
  const theirs = await seenBy("riley");
  check(theirs.count === before[0].count + 1, "it counts for riley, who has it", theirs);
  await open.close();
})()
  .catch((e) => {
    console.error(e);
    failed++;
  })
  .finally(async () => {
    await unphone(pool).catch(() => {});
    await down(pool).catch((e) => console.error(e));
    await pool.end();
    console.log(failed ? `\n${failed} failed` : "\nA question of your own is yours to be heard at its moment.");
    process.exit(failed ? 1 : 0);
  });
