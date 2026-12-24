// Dev-only: Who's won (docs/design-round/whos-won.md) on a local copy of production, against each game's own standings, as each person on the biggest couch
// (whos-won-proof.js says how): where everybody came, whether it's over for them, who won it, and everybody's wins counted again from the games' own pages.
//
//   node scripts/dev-test/whos-won-copy.js --db=restore_<name> [--who=1,2] [--cards]
//
// Asks the app's routes in this process (in-process.js), no server. Only a restore_ database on this machine; it writes a session for each person and
// takes it out again (and, with --cards, the cards a look keeps). Prints people by number and games by theirs, never a name. Exit 1 when anything differs.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const arg = (k, d) => (process.argv.slice(2).find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const DB = arg("db", "");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^restore_\w+$/.test(DB) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
url.pathname = `/${DB}`;
process.env.AUTH_DATABASE_URL = url.toString();
const CARDS = process.argv.includes("--cards");
for (const f of ["CARDS_HUB", "CARDS_GAMES", "CARDS_PAGE"]) process.env[f] = CARDS ? "on" : "off";
const WHO = arg("who", "").split(",").filter(Boolean).map(Number);
const { app } = require("./in-process");
const { prover } = require("./whos-won-proof");


(async () => {
  const a = app({ whole: true });
  const { pool } = a.load("src/lib/server/pool.ts");
  const q = async (s, p) => (await pool.query(s, p)).rows;
  const [{ couch_id: couch }] = await q("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const proof = prover({ load: a.load, q, couch });
  const { people, leagues, no } = await proof.ready();
  const tokens = [];
  try {
    for (const [k, id] of people.entries()) {
      if (WHO.length && !WHO.includes(k + 1)) continue;
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '1 hour', now(), now())`, [crypto.randomUUID(), token, id]);
      tokens.push(token);
      const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
      const get = async (p) => ((r) => (r.status === 200 ? r.json : Promise.reject(new Error(`${r.status} ${p.replace(/[0-9a-f-]{36}/g, "…")}`))))(await a.ask("GET", p, undefined, { cookie }));
      const { over, on, skipped, wins: s } = await proof.prove(get, id);
      console.log(`${no(id)}: ${over} over, ${on} still on, ${skipped} not counted yet; wins ${s.rows.map((r) => `${no(r.id)} ${r.won} of ${r.of}`).join(", ") || "none"}${s.gone.length ? `, and ${s.gone.map((g) => `${g.gone === "bot" ? "bots" : "gone"} ${g.won}`).join(", ")}` : ""}`);
    }
  } finally {
    if (tokens.length) await q("DELETE FROM session WHERE token = ANY($1)", [tokens]);
    await a.close();
  }
  console.log(proof.differs() ? `${proof.differs()} of ${proof.looked()} differ` : `all ${proof.looked()} the same, ${leagues.length} games`);
  process.exit(proof.differs() ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
