// Dev-only: which SQL a server read runs, and how many times (BACKLOG 475: a hub read is ~150 round trips on a seat with three games;
// on production each is a cross-region hop). Loads the app's TypeScript as playtest.js does, wraps the pool, calls the read as the
// route would, and prints each query's first 90 characters with its count, most first. Local database only; a zt account.
//   node scripts/dev-test/query-count.js hub <zt-username> <couchId>
//   node scripts/dev-test/query-count.js home <zt-username>
//   node scripts/dev-test/query-count.js results <zt-username> <league>
//   node scripts/dev-test/query-count.js mine <zt-username>
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
const path = require("path");
require("dotenv").config({ path: ".env.local", quiet: true });
const ROOT = path.join(__dirname, "..", "..");
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("local database only");
const jiti = require("jiti")(__filename, { alias: { "@db": path.join(ROOT, "db"), "@": path.join(ROOT, "src"), "next/server": path.join(__dirname, "next-after-stub.js") } });
const ts = (f) => jiti(path.join(ROOT, "src", `${f}.ts`));
const [what, username, arg] = process.argv.slice(2);
if (!/^zt/.test(username || "")) throw new Error("a zt account");
(async () => {
  const { pool } = ts("lib/server/pool");
  const counts = new Map();
  let total = 0;
  const wrap = (obj) => {
    const q = obj.query.bind(obj);
    obj.query = (...a) => {
      let text = (typeof a[0] === "string" ? a[0] : a[0]?.text || "?").replace(/\s+/g, " ").trim().slice(0, 90);
      // A cache read says its key (which provider answer a read reaches for).
      if (/sports_cache WHERE key/.test(text)) text += `  key=${String((Array.isArray(a[1]) ? a[1][0] : a[0]?.values?.[0]) ?? "?").slice(0, 60)}`;
      counts.set(text, (counts.get(text) || 0) + 1);
      total++;
      return q(...a);
    };
  };
  wrap(pool);
  const origConnect = pool.connect.bind(pool);
  // pool.connect takes a callback or returns a client: both ways get a counted client.
  pool.connect = (...a) => {
    const cb = typeof a[a.length - 1] === "function" ? a.pop() : null;
    const count = (c) => { if (c && !c.__wrapped) { wrap(c); c.__wrapped = true; } return c; };
    if (cb) return origConnect(...a, (err, c, done) => cb(err, count(c), done));
    return origConnect(...a).then(count);
  };
  const { rows } = await pool.query('SELECT id, name, role FROM "user" WHERE username = $1', [username]);
  if (!rows[0]) throw new Error("no such user");
  const user = { id: rows[0].id, name: rows[0].name, role: rows[0].role, isSuperAdmin: false };
  // Twice: the first call pays for loading the code (jiti) and a cold cache; the second is the read as a warm function has it.
  for (let pass = 0; pass < 2; pass++) {
  counts.clear(); total = 0;
  const t0 = Date.now();
  if (what === "hub") await ts("lib/server/couch-hub").couchHub(user, arg);
  else if (what === "results") await ts("lib/server/sports/results").sportsResults(user, arg);
  else if (what === "mine") { const m = ts("lib/server/sports/mine"); await Promise.all([m.myGames(user.id), m.mySportSeasons(user.id), m.myGameTimes(user.id)]); }
  else if (what === "home") {
    // The route itself (its handler), with a stand-in request and session.
    const route = ts("app/api/me/home/route");
    const { auth } = ts("lib/auth");
    const session = { user: { ...rows[0], role: rows[0].role }, session: {} };
    auth.api.getSession = async () => session;
    const req = new Request(`http://localhost/api/me/home?tz=America%2FNew_York`, { headers: { cookie: "" } });
    await route.GET(req, { params: Promise.resolve({}) });
  } else throw new Error("hub | home | results | mine");
  console.log(`${what} (pass ${pass + 1}): ${total / 2} queries in ${Date.now() - t0} ms`);
  if (pass === 1) for (const [text, n] of [...counts].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${String(n / 2).padStart(4)}  ${text}`);
  }
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
