// Dev-only: many people making an account at the same moment, and somebody else opening their Home meanwhile (src/lib/server/pool.ts: with one pool for everything, ten at once hung the site for good).
//
//   BASE=http://localhost:3987 node scripts/dev-test/check-rush.js [--at=5,12,30] [--same=30]
//
//   --at     this many at once, each from a connection of their own
//   --same   and this many from the one connection: ten of them let in, the rest told no in words
//
// Needs a server of this checkout on a local database (AUTH_DATABASE_URL, the same one). Only true over HTTP: called in one process they come one after another. Everybody's zt_rush_*, and out again as it ends.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const BASE = process.env.BASE;
const DB = process.env.AUTH_DATABASE_URL || "";
if (!BASE || !/^http:\/\/(localhost|127\.0\.0\.1):/.test(BASE) || !/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local server (BASE) and its local database");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
let bad = 0;
const say = (ok, what, detail) => (ok || bad++, console.log(`${ok ? "PASS" : "FAIL"}  ${what}  ${detail ?? ""}`));
const run = Date.now().toString(36);
let n = 0;
const ask = async (method, path, { body, cookie, from, wait = 25_000 } = {}) => {
  const t = Date.now();
  const r = await fetch(BASE + path, { method, signal: AbortSignal.timeout(wait), headers: { origin: BASE, "x-gys-sports": "http://127.0.0.1:59999", "x-forwarded-for": from, ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }).catch((e) => ({ status: 0, text: async () => e.name, headers: new Headers() }));
  return { status: r.status, text: await r.text(), ms: Date.now() - t, cookie: r.headers.getSetCookie?.().map((c) => c.split(";")[0]).join("; ") };
};
const signUp = (from) => {
  const name = `zt_rush_${run}_${++n}`;
  return ask("POST", "/api/auth/sign-up/email", { from, body: { name: "Zt", username: name, email: `${name}@example.com`, password: "zt-a-good-one" } });
};

(async () => {
  const db = new Pool({ connectionString: DB });
  try {
    const me = await signUp("10.81.0.1");
    if (me.status !== 200) throw new Error(`no account to look with: ${me.status} ${me.text}`);
    // (Let in, whatever the day's count of new people is in this copy, and on a dozen shows, so it's a Home with something to read.)
    await db.query(`UPDATE "user" SET approved = true WHERE username LIKE $1`, [`zt\\_rush\\_${run}%`]);
    await db.query(`INSERT INTO show_follows (user_id, season_id, following, seen_through) SELECT u.id, x.id, true, 1 FROM "user" u, (SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.kind <> 'sport' AND ss.status IN ('airing', 'completed') ORDER BY ss.status, ss.id LIMIT 12) x WHERE u.username LIKE $1`, [`zt\\_rush\\_${run}%`]);
    const home = () => ask("GET", "/api/me/home", { cookie: me.cookie, from: "10.81.0.1" });
    await home();
    const quiet = (await home()).ms;
    const rush = async (many, fromOf) => {
      const t = Date.now();
      const all = Promise.all(Array.from({ length: many }, (_, i) => signUp(fromOf(i))));
      const looks = [];
      let over = false;
      all.then(() => (over = true));
      while (!over && Date.now() - t < 30_000) looks.push(await home());
      const got = await all;
      return { got, took: Date.now() - t, looks, slowest: Math.max(0, ...looks.map((l) => l.ms)), after: await home() };
    };
    for (const many of arg("at", "5,12,30").split(",").map(Number)) {
      const r = await rush(many, (i) => `10.82.${many}.${i + 1}`);
      say(r.got.every((x) => x.status === 200) && r.took < 10_000, `${many} accounts at once, each from a connection of their own: all made`, `in ${r.took} ms (${[...new Set(r.got.map((x) => x.status))]})`);
      say(r.looks.every((l) => l.status === 200) && r.after.status === 200 && r.slowest < 5_000, "  and somebody else's Home meanwhile is answered every time", `${r.looks.length} looks (${[...new Set(r.looks.map((l) => l.status))]}), the slowest ${r.slowest} ms; ${quiet} when it's quiet, ${r.after.ms} after`);
    }
    const same = Number(arg("same", 30));
    const r = await rush(same, () => "10.83.0.1");
    const [inn, no] = [r.got.filter((x) => x.status === 200), r.got.filter((x) => x.status === 429)];
    say(inn.length === 10 && no.length === same - 10 && no.every((x) => /one place/.test(x.text)), `${same} at once from the one connection: ten in, and the rest told why not`, `${inn.length} in, ${no.length} no, in ${r.took} ms; ${no[0]?.text ?? r.got.find((x) => ![200, 429].includes(x.status))?.text ?? ""}`);
    say(r.looks.every((l) => l.status === 200) && r.slowest < 5_000, "  and Home's answered through that", `slowest ${r.slowest} ms`);
  } finally {
    await db.query(`DELETE FROM "user" WHERE username LIKE $1`, [`zt\\_rush\\_%`]);
    await db.end();
  }
  console.log(bad ? `${bad} to look at` : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
