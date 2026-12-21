// Dev-only regression check: an invite link (/join/<code>) lands you in the game (the live test, 2026-12-20: every invite link's
// Join threw "useMe outside the signed-in layout", ca25b2c6). For a show couch's game and a sports couch's game:
//   signed out   the invite page draws (never "This page couldn't load"), names the game, and its way in asks for an account
//   signed in    someone not on the couch opens the link, taps the couch's Join, the game's Join, then the join sheet's Join:
//                they're on the couch and a seat in the game, and the page they land on is the game's
//   in place     someone on the couch in no game opens the sports game's page (where the Games sheet's "join" row lands) and joins
//                there (BACKLOG 558's JoinStart on a sports page)
//
//   node scripts/dev-test/check-invite-join.js up --event=<an ESPN event still to come> [--league=football/nfl] [--show=survivor]
//   node scripts/dev-test/check-invite-join.js run [--shots=.ui-atlas/invite-join]
//   node scripts/dev-test/check-invite-join.js down
//   (or `all --event=<id>`: up, run, down)
//
// up: two people, zt_ij_maker and zt_ij_joiner (password zt-pass-12345), a couch "ZT Invite check" with the maker alone on it, a
// survival pool on the show's airing season (POST /api/seasons/<id>/start) and Squares on the event (POST /api/sports/start), both the
// maker's; state in .ui-atlas/invite-join/state.json. down: the zt_ij people, their couch and games. Needs the app at BASE and the
// local database (refuses any other). zt_ij rows only; never a real account.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { open, api: signIn, BASE } = require("./browser");

const DB = process.env.AUTH_DATABASE_URL || "";
const PASSWORD = "zt-pass-12345";
const name = (who) => `zt_ij_${who}`;
const STATE = path.join(".ui-atlas", "invite-join", "state.json");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=").slice(1).join("=") || d;
let failed = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${detail ? ` (${detail})` : ""}`);
};

async function down(pool) {
  const { rows } = await pool.query(`SELECT id FROM "user" WHERE username LIKE 'zt\\_ij\\_%'`);
  const ids = rows.map((u) => u.id);
  if (!ids.length) return;
  const { rows: groups } = await pool.query(`SELECT DISTINCT group_id FROM leagues WHERE created_by = ANY($1::text[]) AND group_id IS NOT NULL`, [ids]);
  await pool.query(`DELETE FROM leagues WHERE created_by = ANY($1::text[])`, [ids]);
  if (groups.length) await pool.query(`DELETE FROM league_groups WHERE id = ANY($1::uuid[]) AND NOT EXISTS (SELECT 1 FROM leagues l WHERE l.group_id = league_groups.id)`, [groups.map((g) => g.group_id)]);
  await pool.query(`DELETE FROM couches WHERE created_by = ANY($1::text[])`, [ids]);
  await pool.query(`DELETE FROM "user" WHERE id = ANY($1::text[])`, [ids]);
}

async function up(pool) {
  const league = arg("league", "football/nfl");
  const event = arg("event", "");
  if (!/^\d+$/.test(event)) throw new Error("up: --event=<an ESPN event still to come>");
  await down(pool);
  const crypto = require("crypto");
  const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
  const { hashPassword } = await import("better-auth/crypto");
  const hash = await hashPassword(PASSWORD);
  const users = {};
  for (const who of ["maker", "joiner", "member"]) {
    users[who] = id();
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [
      users[who], { maker: "Morgan", joiner: "Jesse", member: "Robin" }[who], `${name(who)}@example.invalid`, name(who),
    ]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), users[who], hash]);
  }
  const couch = (await pool.query(`INSERT INTO couches (name, created_by) VALUES ('ZT Invite check', $1) RETURNING id`, [users.maker])).rows[0].id;
  await pool.query(`INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'owner', 'game')`, [couch, users.maker]);
  // On the couch already, in no game: joins the sports game from its own page (the Games sheet's "join" row lands there).
  await pool.query(`INSERT INTO couch_members (couch_id, user_id, role, via) VALUES ($1, $2, 'member', 'game')`, [couch, users.member]);
  const maker = await signIn({ user: name("maker"), pass: PASSWORD });
  const games = {};
  // The show's game: a survival pool on its airing season (the show's own slug; Survivor by default: a show made a game, with a rulebook).
  const season = (await pool.query(`SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.status = 'airing' ORDER BY ss.season_number DESC LIMIT 1`, [arg("show", "survivor")])).rows[0]?.id;
  if (!season) throw new Error(`up: no airing season of ${arg("show", "survivor")} here`);
  let r = await maker.call("POST", `/api/seasons/${season}/start?couch=${couch}`, { game: "survivalPool", tell: false });
  if (r.status !== 200) throw new Error(`up: the show game didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  games.show = { seasonId: season, leagueId: r.body.leagueId };
  r = await maker.call("POST", `/api/sports/start?couch=${couch}`, { league, team: (await eventTeam(league, event)), games: [event], game: "squares", tell: false, another: true });
  if (r.status !== 200) throw new Error(`up: the sports game didn't start: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
  games.sports = { seasonId: r.body.seasonId, leagueId: r.body.leagueId };
  for (const g of Object.values(games)) g.code = (await pool.query("SELECT join_code FROM leagues WHERE id = $1", [g.leagueId])).rows[0].join_code;
  const state = { couch, games, people: { maker: name("maker"), joiner: name("joiner"), member: name("member") } };
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
  console.log(`up: couch ${couch}; show game ${games.show.code}, sports game ${games.sports.code}`);
  return state;
}
/** The event's home team (ESPN's public summary): what a sports start is made from. */
async function eventTeam(league, event) {
  const j = await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/${league}/summary?event=${event}`)).json();
  const c = j.header.competitions[0];
  if (c.status.type.state !== "pre") throw new Error(`up: ${event} has begun: an invite's game must be still to come`);
  return String(c.competitors.find((x) => x.homeAway === "home").team.id);
}

async function run(pool) {
  const state = JSON.parse(fs.readFileSync(STATE, "utf8"));
  const shots = arg("shots", path.join(".ui-atlas", "invite-join"));
  fs.mkdirSync(shots, { recursive: true });
  const broken = (p) => p.getByText(/This page couldn.t load/i).count();
  for (const [kind, g] of Object.entries(state.games)) {
    // Signed out: the page draws and its way in asks for an account.
    {
      const { page: p, close } = await open({ width: 390, height: 844 });
      try {
        await p.goto(`${BASE}/join/${g.code}`, { waitUntil: "load" });
        await p.waitForTimeout(4000);
        check(!(await broken(p)), `${kind}: signed out, the invite page draws`);
        check((await p.locator("[data-join-button], a, button").filter({ hasText: /join|sign|account|continue/i }).count()) > 0, `${kind}: signed out, it offers a way in`);
        await p.screenshot({ path: path.join(shots, `${kind}-signed-out.png`) });
      } finally {
        await close();
      }
    }
    // Signed in, not on the couch: the game's Join, the sheet's Join, a seat.
    const { page: p, close } = await open({ user: state.people.joiner, pass: PASSWORD, width: 390, height: 844 });
    try {
      await p.goto(`${BASE}/join/${g.code}`, { waitUntil: "load" });
      await p.waitForTimeout(4000);
      check(!(await broken(p)), `${kind}: signed in, the invite page draws`);
      // Not on the couch yet: the couch's own Join first ("Join <couch>"), then each game has its Join.
      const couchJoin = p.locator("[data-join-couch]:visible").first();
      if (await couchJoin.count()) {
        await couchJoin.click({ timeout: 5000 }).catch(() => {});
        await p.waitForTimeout(4000);
        check(!(await broken(p)), `${kind}: the couch's Join, the page draws`);
      }
      // This game's row (the page lists every game on the couch): by its name, as the page writes it.
      const opener = p.locator("[data-join-game]").filter({ hasText: kind === "show" ? /survival pool/i : /squares/i }).locator("[data-join-button]:visible").first();
      check((await opener.count()) > 0, `${kind}: a Join on the invite page`);
      await opener.click({ timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(2500);
      check(!(await broken(p)), `${kind}: the join sheet draws (no crash)`);
      await p.screenshot({ path: path.join(shots, `${kind}-sheet.png`) });
      const join = p.locator("[data-start=join]:visible, [data-start]:visible").first();
      if (await join.count()) await join.click({ timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(5000);
      check(!(await broken(p)), `${kind}: after Join, the page draws`);
      await p.screenshot({ path: path.join(shots, `${kind}-joined.png`) });
      const seat = (await pool.query(`SELECT 1 FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [g.leagueId, state.people.joiner])).rows.length;
      check(seat === 1, `${kind}: the joiner is a seat in the game`);
      check(/\/show\/|\/league\//.test(p.url()), `${kind}: lands on the game or its show`, p.url().replace(BASE, ""));
    } finally {
      await close();
    }
  }
  // On the couch, in no game: the sports game's own page has the join in place (the live test: it had no way in).
  {
    const g = state.games.sports;
    const { page: p, close } = await open({ user: state.people.member, pass: PASSWORD, width: 390, height: 844 });
    try {
      await p.goto(`${BASE}/show/${g.seasonId}/game/${g.leagueId}`, { waitUntil: "load" });
      await p.waitForTimeout(5000);
      const join = p.locator(`[data-join-here] [data-start=join]:visible`).first();
      check((await join.count()) > 0, "sports: the game's page has a Join for a couch member not in it");
      await p.screenshot({ path: path.join(shots, "sports-page-join.png") });
      await join.click({ timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(5000);
      check(!(await broken(p)), "sports: after the page's Join, the page draws");
      await p.screenshot({ path: path.join(shots, "sports-page-joined.png") });
      const seat = (await pool.query(`SELECT 1 FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND u.username = $2`, [g.leagueId, state.people.member])).rows.length;
      check(seat === 1, "sports: the member is a seat in the game, joined in place");
    } finally {
      await close();
    }
  }
  const onCouch = (await pool.query(`SELECT 1 FROM couch_members m JOIN "user" u ON u.id = m.user_id WHERE m.couch_id = $1 AND u.username = $2`, [state.couch, state.people.joiner])).rows.length;
  check(onCouch === 1, "the joiner is on the couch");
}

(async () => {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("check-invite-join runs against a local database only");
  const pool = new Pool({ connectionString: DB });
  try {
    const cmd = process.argv[2];
    if (cmd === "up" || cmd === "all") await up(pool);
    if (cmd === "run" || cmd === "all") await run(pool);
    if (cmd === "down" || cmd === "all") await down(pool);
    if (!["up", "run", "down", "all"].includes(cmd)) throw new Error("up | run | down | all");
  } finally {
    await pool.end();
  }
  if (failed) {
    console.log(`${failed} failed`);
    process.exit(1);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
