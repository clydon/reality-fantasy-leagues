// Dev-only test bank: every address the older design had (src/lib/old-addresses.ts, src/app/was), opened on a phone (390 px) signed out and
// signed in, and where it lands: the page it should (the same forwardOld, asked here with the person's games from the database), drawn, with
// no error and never "not found" or an address of the old design.
//
//   BASE=http://localhost:3036 node scripts/dev-test/check-old-addresses.js                     a made-up couch (new-fixture.js), up and down again
//   node scripts/dev-test/check-old-addresses.js --db=restore_<name> --port=3036 [--who=1,2,3]  real people on a local copy of a backup
//                                                 [--shots=<dir>]                                a picture of each landing (a copy's stay on this machine)
//
// Needs the server up on that database. On a copy people are named by number, games not at all. Exit 1 on a finding.
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { Client, Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { forwardOld, OLD_PAGES } = jiti("../../src/lib/old-addresses.ts");
const { open } = require("./browser");

const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
const copy = arg("db", "");
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("a local database only");
if (copy && !/^restore_\w+$/.test(copy)) throw new Error("--db=restore_<name>");
if (copy) url.pathname = `/${copy}`;
const AT = arg("port", "") ? `http://localhost:${arg("port", "")}` : process.env.BASE || "http://localhost:3000";
const SHOTS = arg("shots", "");
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); };
const short = (s) => s.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "#").replace(/(scoreboard\/|who=)[^?&]+/g, "$1#");

/** Where the server sends an address, before any screen runs. */
async function sent(address, cookie) {
  const r = await fetch(AT + address, { redirect: "manual", headers: { cookie: cookie ?? "", "sec-fetch-dest": "document", accept: "text/html" } });
  const to = r.headers.get("location");
  return { status: r.status, to: to ? to.replace(AT, "") : null, kept: r.headers.get("cache-control") };
}

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const q = async (sql, p) => (await c.query(sql, p)).rows;
  const tokens = [];
  let fixture, pool;
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  try {
    if (!copy) {
      fixture = require("./new-fixture");
      pool = new Pool({ connectionString: url.toString() });
      await fixture.up(pool);
    }
    const signIn = async (id) => {
      const token = crypto.randomBytes(24).toString("base64url");
      await q(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, id]);
      tokens.push(token);
      return `${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
    };
    const everyone = copy
      ? await q(`SELECT u.id, u.role FROM "user" u WHERE EXISTS (SELECT 1 FROM league_memberships m WHERE m.user_id = u.id) ORDER BY (SELECT count(*) FROM league_memberships m WHERE m.user_id = u.id) DESC, u.id LIMIT 12`)
      : await q(`SELECT id, role, username AS name FROM "user" WHERE username LIKE 'zt_nd_%' ORDER BY username`);
    const whom = arg("who", "").split(",").filter(Boolean).map(Number);

    /** Opens each address on one phone, and says where it landed. `want` answers the address it should be. */
    async function walk(who, cookie, addresses, want) {
      const b = await open({ width: 390, height: 844, motion: "reduce" });
      const ctx = b.page.context();
      await ctx.addCookies([{ name: "gys_tour", value: "off", url: AT }, ...(cookie ? [{ name: "better-auth.session_token", value: cookie, url: AT }] : [])]);
      for (const [i, address] of addresses.entries()) {
        const to = want(address);
        const first = await sent(address, cookie && `better-auth.session_token=${cookie}`);
        const same = first.to === to && (first.status === 307 || first.status === 308);
        b.errors.length = 0;
        const res = await b.page.goto(AT + address, { waitUntil: "domcontentloaded", timeout: 60000 });
        await b.quiet(400, 15000);
        await b.page.waitForFunction(() => document.body.innerText.trim().length > 25, null, { timeout: 15000 }).catch(() => {});
        const words = await b.page.evaluate(() => document.body.innerText);
        const at = new URL(b.page.url()).pathname;
        const lost = /isn't here|not found|could not be found|application error/i.test(words) || (res && res.status() >= 400);
        const old = OLD_PAGES.some((p) => at === `/${p}` || at.startsWith(`/${p}/`));
        const wide = await b.page.evaluate(() => document.documentElement.scrollWidth);
        const errors = b.errors.filter((e) => !/blocked by CORS policy|net::ERR_|image\.tmdb\.org|_next\/image/.test(e) && !(!cookie && /40[13]/.test(e)));
        if (SHOTS) await b.page.screenshot({ path: path.join(SHOTS, `${who.replace(/\W+/g, "-")}-${String(i + 1).padStart(2, "0")}.png`) });
        const ok = same && !lost && !old && words.trim().length > 25 && wide <= 390 && !errors.length;
        say(ok, `${who}: ${short(address)} -> ${short(first.to ?? `nowhere (${first.status})`)}${same ? "" : `, should be ${short(to)}`}${lost ? ", and it says it isn't there" : ""}${old ? `, still at ${at}` : ""}${words.trim().length > 25 ? "" : ", and nothing is drawn"}${wide > 390 ? `, ${wide} px wide` : ""}${errors.length ? `, ${short(errors[0]).slice(0, 200)}` : ""}`);
      }
      await b.close();
    }

    const parts = (address) => { const p = new URL(address, "http://x").pathname.split("/").filter(Boolean); return p.length ? p : ["overview"]; };
    const league = (address) => new URL(address, "http://x").searchParams.get("league");
    const plain = OLD_PAGES.map((p) => `/${p}`);

    // Signed out: to signing in, and back to the same address after.
    await walk("signed out", null, [...plain, "/episodes/7", "/reveal/7", "/setup/rules", "/?league=nobody"], (a) => forwardOld(parts(a), league(a), null));

    for (const [i, p] of everyone.entries()) {
      if (whom.length && !whom.includes(i + 1)) continue;
      const mine = (await q(
        `SELECT l.id AS "leagueId", ss.id AS "seasonId", m.role IN ('owner', 'admin', 'co-commissioner', 'commissioner') AS runs, m.role, COALESCE(l.settings->>'archivedAt', '') <> '' AS away
           FROM league_memberships m JOIN leagues l ON l.id = m.league_id JOIN shows s ON s.slug = l.settings->>'showId'
           JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
          WHERE m.user_id = $1 AND l.deleted_at IS NULL AND l.solo IS DISTINCT FROM 'public' ORDER BY l.created_at, l.id`, [p.id]));
      const gone = (await q(`SELECT l.id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.deleted_at IS NOT NULL LIMIT 1`, [p.id]))[0]?.id;
      const notMine = (await q(`SELECT l.id FROM leagues l WHERE l.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM league_memberships m WHERE m.league_id = l.id AND m.user_id = $1) LIMIT 1`, [p.id]))[0]?.id;
      // Named: a game they run, one they only play, one put away; one that's gone and one that's somebody else's.
      const games = [mine.find((g) => g.runs && !g.away), mine.find((g) => !g.runs && !g.away), mine.find((g) => g.away)].filter(Boolean).map((g) => g.leagueId);
      const someone = games[0] ? (await q(`SELECT m.player_id AS id FROM league_memberships m WHERE m.league_id = $1 AND m.user_id <> $2 AND m.player_id IS NOT NULL ORDER BY 1 LIMIT 1`, [games[0], p.id]))[0]?.id : null;
      const named = games.flatMap((g, k) => (k ? ["/", "/episodes/2", "/waivers/results/2", "/setup"] : ["/", "/episodes", "/episodes/2", "/episodes/2/research", "/reveal/2", "/scoreboard", ...(someone ? [`/scoreboard/${someone}`] : []), "/lineup", "/pick", "/team", "/draft", "/waivers", "/waivers/results/2", "/mid-season", "/research", "/cast", "/chat", "/setup", "/setup/rules", "/setup/members", "/late-join"]).map((a) => `${a}?league=${g}`));
      const addresses = [...plain, "/episodes/7", ...named, ...(gone ? [`/chat?league=${gone}`] : []), ...(notMine ? [`/?league=${notMine}`] : [])];
      const admin = p.role === "admin" || p.role === "super_admin";
      await walk(copy ? `person ${i + 1}` : p.name, await signIn(p.id), addresses, (a) => (parts(a)[0] === "reports" && !admin ? "/home" : forwardOld(parts(a), league(a), mine)));
    }

    // Home and the front, which aren't old pages: "/" is Home with somebody signed in; /dashboard was forwarded for good long ago.
    const me = await signIn(everyone[0].id);
    for (const [address, cookie, to] of [["/", me, "/home"], ["/dashboard", me, "/home"]]) {
      const r = await sent(address, `better-auth.session_token=${cookie}`);
      say(r.to === to, `signed in: ${address} -> ${r.to}`);
    }
    const front = await fetch(`${AT}/`, { headers: { accept: "text/html" } });
    say(front.status === 200 && /^\/welcome|^\/$/.test(new URL(front.url).pathname), `signed out: / is the front page (${new URL(front.url).pathname}, ${front.status})`);
  } finally {
    if (tokens.length) await q("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
    if (fixture) await fixture.down(pool);
    await pool?.end();
    await c.end();
  }
  console.log(bad ? `${bad} finding${bad === 1 ? "" : "s"}` : "all good");
  process.exitCode = bad ? 1 : 0;
})();
