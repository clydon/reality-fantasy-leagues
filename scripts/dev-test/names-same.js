// Dev-only, a proof on a copy of production (docs/PLAN-show-library.md, "Names"): every season's name on what each person reads is what it was,
// but for the season whose network calls it something else. The app's own reads are called on two builds, each on a copy of the same backup
// (route-worker.js: no server up), as each person in it, and every string that differs is told.
//
//   node scripts/dev-test/names-same.js --a=<folder of the build before>:restore_<name> --b=<folder of this one>:restore_<name> [--renamed=<slug>:<number>]
//
//   reads      Home, the catalog, the bell, their profile, each couch's hub, and for each season they follow or play: its page, its games, its
//              episodes, what a new game on it would say, how it works, its stats, its trivia
//   --renamed  the season on --b's copy that's been given its network's name: every difference has to be about it, and there has to be one
//
// The two copies must be the same but for that (CREATE DATABASE ... TEMPLATE). It writes sessions to both, and what a read settles; drop them
// after. Prints where, and the show's and season's name only: never a person's, a couch's or a game's. Exits 1 on a difference that isn't the
// renamed season's, or on a read that fails on one and not the other.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
"use strict";
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;

async function side(spec) {
  const [, root, db] = /^(.+):([^:]*)$/.exec(spec) ?? [];
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_\w+$/.test(db ?? "")) throw new Error("--a and --b are <folder>:restore_<name>, on this machine");
  url.pathname = `/${db}`;
  const pool = new Pool({ connectionString: url.toString() });
  const worker = await require("./route-worker").start({ root, db: url.toString() });
  const cookies = new Map();
  return {
    pool,
    async read(user, path) {
      if (!cookies.has(user)) {
        const token = crypto.randomBytes(24).toString("base64url");
        await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, user]);
        cookies.set(user, `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
      }
      const r = await worker.call("GET", path, undefined, { cookie: cookies.get(user) });
      let body = null;
      try {
        body = JSON.parse(r.text);
      } catch {
        /* not JSON: its status says enough */
      }
      return { status: r.status, body };
    },
    end: async () => (await worker.end(), pool.end()),
  };
}

/** Every string in an answer, by where it is. */
function strings(x, at = "", out = new Map()) {
  if (typeof x === "string") out.set(at, x);
  else if (Array.isArray(x)) x.forEach((v, i) => strings(v, `${at}[${i}]`, out));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) strings(v, `${at}.${k}`, out);
  return out;
}
const TIME = /^\d{4}-\d{2}-\d{2}T/;
/** What nobody reads: ids a read makes afresh as it settles, and the code words two rows level with each other can come in either order by. */
const CODE = /\.(id|kind|key)$/;

(async () => {
  const [a, b] = [await side(arg("a")), await side(arg("b"))];
  const [slug, number] = arg("renamed").split(":");
  const renamed = slug ? (await b.pool.query("SELECT ss.id, s.name, ss.called FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number = $2", [slug, Number(number)])).rows[0] : null;
  if (slug && !renamed?.called) throw new Error("--renamed's season has no name of its own on --b's copy");
  const people = (await a.pool.query('SELECT id FROM "user" ORDER BY id')).rows.map((r) => r.id);
  let [reads, same, bad, about] = [0, 0, 0, 0];
  const told = new Map();
  for (const [i, u] of people.entries()) {
    const seasons = (
      await a.pool.query(
        `SELECT DISTINCT ss.id, s.slug, ss.season_number AS n FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
          WHERE EXISTS (SELECT 1 FROM show_follows f WHERE f.season_id = ss.id AND f.user_id = $1)
             OR EXISTS (SELECT 1 FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text)`,
        [u]
      )
    ).rows;
    const couches = (await a.pool.query("SELECT couch_id AS id FROM couch_members WHERE user_id = $1", [u])).rows.map((r) => r.id);
    const paths = ["/api/me/home", "/api/catalog", "/api/me/notifications", "/api/me/profile", ...couches.map((c) => `/api/couches/${c}`), ...couches.map((c) => `/api/couches/${c}/hub`)];
    for (const s of seasons) for (const p of ["space", "games", "episodes", "start", "how-it-works", "stats", "trivia", "plans", "pool"]) for (const c of couches.length ? couches : [null]) paths.push(`/api/seasons/${s.id}/${p}${c ? `?couch=${c}` : ""}`);
    for (const p of paths) {
      const [x, y] = [await a.read(u, p), await b.read(u, p)];
      if (x.status === 0 && y.status === 0) continue; // no such route
      reads++;
      const where = p.replace(/[0-9a-f-]{36}/g, (id) => seasons.find((s) => s.id === id)?.slug ?? "…");
      if (x.status !== y.status) {
        bad++;
        console.log(`FAIL  person ${i + 1} ${where}: ${x.status} before, ${y.status} now`);
        continue;
      }
      const [p1, p2] = [strings(x.body), strings(y.body)];
      let off = 0;
      for (const at of new Set([...p1.keys(), ...p2.keys()])) {
        const [m, n] = [p1.get(at), p2.get(at)];
        if (m === n || CODE.test(at) || (TIME.test(m ?? "") && TIME.test(n ?? ""))) continue;
        if (m === undefined && ((/\.seasonCalled$/.test(at) && n === renamed?.called) || /\.shelf$/.test(at))) continue; // new since the build before: its name, and which shelf
        off++;
        const itsName = renamed && n?.includes(renamed.called) && m?.replace(/\s\d+\b|Season \d+/, "~") !== n;
        const place = `${where} ${at.replace(/\[\d+\]/g, "[]")}`;
        if (itsName) {
          about++;
          told.set(place, `"${m}" is now "${n}"`);
        } else {
          bad++;
          if (!told.has(place)) console.log(`FAIL  person ${i + 1} ${place}: ${m === undefined ? "nothing before" : n === undefined ? "nothing now" : "differs"}`);
          told.set(place, "");
        }
      }
      if (!off) same++;
    }
  }
  for (const [place, line] of told) if (line) console.log(`  ${place}: ${line}`);
  console.log(`${people.length} people, ${reads} reads: ${same} the same in every word${renamed ? `, ${about} words about the renamed season` : ""}${bad ? `, ${bad} that shouldn't differ` : ""}`);
  if (renamed && !about) {
    bad++;
    console.log("FAIL  nothing says its new name");
  }
  await a.end();
  await b.end();
  console.log(bad ? "FAILED" : "ALL PASS");
  process.exit(bad ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
