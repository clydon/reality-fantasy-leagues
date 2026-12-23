/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the number that surprises (docs/PLAN-hub.md slice 7; src/lib/server/season-number.ts), over the API, for everyone on the world
// hub-i-world.js has up (any stage; A3 has the most):
//   made after a look and never on one (the first says none), once a season a mark, and not again while nothing has moved;
//   what it says is the season's own stat at that person's mark, and no season says more than somebody at that mark may know;
//   a mark that goes on reads another row; a result put in makes it again, no oftener than every quarter of an hour.
//   BASE=http://localhost:3035 node scripts/dev-test/check-hub-number.js
// Needs the app at BASE on the world's database, a local one: it empties season_numbers for the world's seasons first. Exit 1 on a failure.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { api } = require("./browser");

const WORLD = JSON.parse(fs.readFileSync(path.join(".ui-atlas", "hub-i", "world.json"), "utf8"));
const url = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url)) throw new Error("a local database only");
const pool = new Pool({ connectionString: url });
const q = (sql, v) => pool.query(sql, v).then((r) => r.rows);
const wait = (ms) => new Promise((f) => setTimeout(f, ms));
let failed = 0;
const check = (ok, what, got) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || got === undefined ? "" : `  (${JSON.stringify(got).slice(0, 400)})`}`);
  if (!ok) failed++;
};

(async () => {
  const ids = Object.values(WORLD.seasons).map((s) => s.seasonId);
  await q("DELETE FROM season_numbers WHERE season_id = ANY($1::uuid[])", [ids]);
  const kept = () => q("SELECT season_id, mark, numbers, made_at::text AS at FROM season_numbers WHERE season_id = ANY($1::uuid[]) ORDER BY season_id, mark", [ids]);
  /** Until nothing more is being made. */
  const settle = async () => {
    for (let n = -1, k = 0; k < 40; k++) {
      await wait(1000);
      const now = (await kept()).length;
      if (now === n && k > 3) return;
      n = now;
    }
  };
  for (const who of Object.keys(WORLD.users).slice(0, 4)) {
    const me = await api({ user: `zt_hi_${who}`, pass: "zt-pass-12345" });
    const ask = async () => (await me.call("GET", "/api/me/number")).body.number;
    const before = await kept();
    const t = Date.now();
    const first = await ask();
    const marks = await q("SELECT season_id, seen_through AS n FROM show_follows WHERE user_id = $1 AND season_id = ANY($2::uuid[]) AND seen_through >= 4", [WORLD.users[who], ids]);
    const missing = marks.filter((m) => !before.some((r) => r.season_id === m.season_id && r.mark === m.n));
    if (missing.length === marks.length) check(first === null, `${who}: a first look says none, and waits for nothing (${Date.now() - t} ms)`, first);
    await settle();
    const rows = await kept();
    check(marks.slice(0, 4).every((m) => rows.some((r) => r.season_id === m.season_id && r.mark === m.n)), `${who}: made after it, a row a season at their mark`, [marks, rows.map((r) => [r.season_id, r.mark])]);
    const x = await ask();
    console.log(`      ${x ? `${x.goes}, ${x.name}: ${x.n}. ${x.why}` : "no number"}`);
    if (x) {
      const m = marks.find((y) => y.season_id === x.seasonId);
      const st = (await me.call("GET", `/api/seasons/${x.seasonId}/stats`)).body;
      const of = (st.cast ?? []).map((c) => ({ goes: c.goesBy ?? c.first, n: c.counts[x.key] ?? 0 })).sort((a, b) => b.n - a.n);
      check(st.through <= m.n && of[0]?.n === x.n && of[0].goes === x.goes && of[1]?.n !== x.n, `${who}: it's what the season's stats say, up to Episode ${m.n}`, [x, of.slice(0, 3), st.through]);
    }
    await ask();
    await settle();
    check(JSON.stringify((await kept()).map((r) => r.at)) === JSON.stringify(rows.map((r) => r.at)), `${who}: looked at again, nothing's made again`);
  }
  // Moved since, and made lately: left. Made a while ago: made again.
  const [r] = await kept();
  if (r) {
    const who = (await q("SELECT user_id FROM show_follows WHERE season_id = $1 AND seen_through = $2 AND user_id = ANY($3::text[]) LIMIT 1", [r.season_id, r.mark, Object.values(WORLD.users)]))[0]?.user_id;
    const me = await api({ user: `zt_hi_${Object.entries(WORLD.users).find(([, id]) => id === who)[0]}`, pass: "zt-pass-12345" });
    const at = async () => (await q("SELECT made_at::text AS at FROM season_numbers WHERE season_id = $1 AND mark = $2", [r.season_id, r.mark]))[0].at;
    await q("UPDATE season_versions SET v = v + 1 WHERE season_id = $1", [r.season_id]);
    const was = await at();
    await me.call("GET", "/api/me/number");
    await wait(4000);
    check((await at()) === was, "the season's moved since, minutes ago: left a while");
    await q("UPDATE season_numbers SET made_at = now() - interval '1 hour' WHERE season_id = $1 AND mark = $2", [r.season_id, r.mark]);
    const old = await at();
    await me.call("GET", "/api/me/number");
    await settle();
    check((await at()) !== old, "and an hour on, made again");
  }
  await pool.end();
  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
