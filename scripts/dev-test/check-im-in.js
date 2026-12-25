/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
// Dev-only check: "I'm in" on the night's card of a show's Games tab (src/lib/server/watch-plans.ts markIn; docs/design-round/show-games-tab-spec.md, 8), on
// new-fixture.js's couch, whose Episode 6 airs in three days. The app's own routes, in this process (in-process.js): no server, no browser, no push sent.
//   first      nobody's planned it: the first I'm in plans it for the couch, and nobody's told (no push, nothing in the bell, the chat or the feed)
//   the rest   the same night, not a second; three at the same moment too
//   taken back as if they'd never said; the night is the next one's in it, and with nobody left it's off
//   asked      a night somebody planned the usual way, with people asked to it: yours is an answer, taken back you're asked still, and whoever asked can't
//              slip out of it here
//   refused    an episode that's aired, and somebody who isn't on the couch
// Prints PASS/FAIL.
//
//   node scripts/dev-test/check-im-in.js [--keep]
//
// Needs the local database. It is new-fixture's couch, brought up and taken down: don't run it beside another check on it.
const { app: make } = require("./in-process");
const fixture = require("./new-fixture");
const { Pool } = require("pg");

let failures = 0;
const check = (yes, what, detail = "") => {
  console.log(`${yes ? "PASS" : "FAIL"}  ${what}${!yes && detail !== "" ? `  (${typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500)})` : ""}`);
  if (!yes) failures++;
};

(async () => {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  const app = make();
  try {
    const fx = await fixture.up(pool);
    const at = `/api/seasons/${fx.seasonId}/plans?couch=${fx.couchId}`;
    const as = {};
    for (const who of ["alex", "riley", "jordan", "sam"]) as[who] = await app.signIn(fixture.username(who), fixture.PASSWORD);
    const mark = async (who, on, episode = 6) => {
      const r = await as[who]("POST", at, { episode, in: on });
      await app.settled();
      return r;
    };
    const people = (p) => (p ? p.people.filter((x) => x.answer === "in").map((x) => Object.entries(fx.users).find(([, u]) => (u.id ?? u) === x.userId)?.[0] ?? x.userId) : null);
    const said = async () => {
      const one = async (sql, args) => (await pool.query(sql, args)).rows[0].n;
      return { bell: await one("SELECT count(*)::int AS n FROM notifications WHERE user_id = ANY($1::text[])", [Object.values(fx.users).map((u) => u.id ?? u)]), chat: await one("SELECT count(*)::int AS n FROM chat_messages WHERE couch_id = $1", [fx.couchId]), plans: await one("SELECT count(*)::int AS n FROM watch_plans WHERE season_id = $1 AND episode = 6 AND cancelled_at IS NULL", [fx.seasonId]) };
    };
    const before = await said();
    const pushes = app.pushes.length;

    // ---- first ----
    let r = await mark("alex", true);
    check(r.status === 200 && r.json.plan?.how === "live" && r.json.plan.you === "host" && r.json.plan.episode === 6, "nobody's planned it: the first I'm in plans its live airing", r.json);
    check(r.json.plans.length === 1 && people(r.json.plan).join() === "alex", "with just them in it");
    // ---- the rest ----
    r = await mark("riley", true);
    check(r.json.plan?.you === "in" && people(r.json.plan).join() === "alex,riley", "the next is in the same night", people(r.json.plan));
    await mark("riley", false);
    await mark("alex", false);
    const all = await Promise.all(["alex", "riley", "jordan"].map((who) => mark(who, true)));
    let now = await said();
    check(all.every((x) => x.status === 200) && now.plans === 1, "three at the same moment are in one night", { status: all.map((x) => x.status), plans: now.plans });
    r = await mark("jordan", true);
    check([...people(r.json.plan)].sort().join() === "alex,jordan,riley", "all three of them, and saying it twice changes nothing", people(r.json.plan));
    // ---- taken back ----
    const host = Object.entries(fx.users).find(([, u]) => (u.id ?? u) === r.json.plan.host.userId)[0];
    r = await mark(host, false);
    check(r.json.plan && r.json.plan.you === null && !people(r.json.plan).includes(host) && people(r.json.plan).length === 2, "whoever began it takes it back: the night is the next one's in it", { host: r.json.plan?.host, people: people(r.json.plan) });
    for (const who of ["alex", "riley", "jordan"].filter((w) => w !== host)) r = await mark(who, false);
    now = await said();
    check(r.json.plan === null && now.plans === 0, "nobody left in it: it's off", now);
    r = await mark("sam", false);
    check(r.status === 200 && r.json.plan === null, "taking back what you never said is nothing");
    check(app.pushes.length === pushes && now.bell === before.bell && now.chat === before.chat, "and through all of it nobody was told anything", { pushes: app.pushes.length - pushes, before, now });
    // ---- asked ----
    const sam = fx.users.sam.id ?? fx.users.sam;
    r = await as.alex("POST", at, { episode: 6, how: "live", invite: [sam] });
    check(r.status === 200, "alex plans it the usual way, and asks sam", r.json);
    r = await mark("sam", true);
    check(r.json.plan?.you === "in", "sam's I'm in is an answer to it");
    r = await mark("sam", false);
    check(r.json.plan?.you === "invited", "taken back, he's asked still", r.json.plan?.you);
    r = await mark("alex", false);
    check(r.status === 409, "whoever asked people calls it off on its own sheet, never here", `${r.status}`);
    // ---- refused ----
    r = await mark("riley", true, 5);
    check(r.status === 409 && /aired/.test(r.text), "an episode that's aired is refused", r.text);
    const out = await as.riley("POST", `/api/seasons/${fx.seasonId}/plans?couch=00000000-0000-4000-8000-000000000000`, { episode: 6, in: true });
    check(out.status === 403 || out.status === 404, "and a couch you aren't on", `${out.status}`);
  } finally {
    if (!process.argv.includes("--keep")) await fixture.down(pool);
    await pool.end();
    await app.close();
  }
  console.log(failures ? `\n${failures} FAILED` : "\nALL PASS");
  process.exit(failures ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
