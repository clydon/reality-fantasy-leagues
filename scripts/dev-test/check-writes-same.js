// Dev-only: what each write changes, read the same way by two builds (docs/PLAN-speed.md step 3: game states shared by a request's reads
// and by every later read, never copied for those that only look). On new-fixture.js's couch: a write sent to one server, then every read
// of the show asked of both, as the writer and as someone else on the couch, before the next write. A state one read changed and the next
// one saw would differ from the other build's, or, with the new server run under ONCE_FREEZE=1, fail there (its log says a TypeError).
//
//   node scripts/dev-test/check-writes-same.js --with=<old port> --port=<new port>
//        (two servers on this lane's own database, .env.local's: production builds, or next dev)
//
//   the writes: a lineup set and changed, a pick, a pick taken back, an episode's results watched (sam, two behind, reveals Episode 4,
//   then 5), a show's mark moved on and back (riley's Traitors), scores held and shown, a game readied by a look in between; a fix to a result
//   sent, settled, undone, two to one result undone out of turn and in, one in these games only and back. Each to one server, the next to the other.
// Exit 1 on a difference or a refused write. The fixture goes when it ends.
"use strict";
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const { up, down } = require("./new-fixture");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const NEW = arg("port", "3134");
const OLD = arg("with", "3135");

const differences = (a, b, at = "", out = []) => {
  if (out.length >= 4 || JSON.stringify(a) === JSON.stringify(b)) return out;
  if (a && b && typeof a === "object" && typeof b === "object") for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[k], b[k], `${at}.${k}`, out);
  else out.push(`${at}: ${JSON.stringify(a)?.slice(0, 70)} -> ${JSON.stringify(b)?.slice(0, 70)}`);
  return out;
};

(async () => {
  const c = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  let failed = 0;
  let asked = 0;
  try {
    const w = await up(c);
    const cookies = new Map();
    for (const [name, u] of Object.entries(w.users)) {
      const token = crypto.randomBytes(24).toString("base64url");
      await c.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '2 hours', now(), now())`, [crypto.randomUUID(), token, u.id ?? u]);
      cookies.set(name, `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`);
    }
    const ask = async (port, who, method, path, body) => {
      const res = await fetch(`http://localhost:${port}${path}`, { method, headers: { cookie: cookies.get(who), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
      const text = await res.text();
      let json = text;
      try {
        json = JSON.parse(text);
      } catch {
        // as it came
      }
      return { status: res.status, body: json };
    };
    const S = `/api/seasons/${w.seasonId}`;
    const T = `/api/seasons/${w.traitorsSeasonId}`;
    const q = `couch=${w.couchId}`;
    const reads = [
      "/api/me/home",
      `/api/couches/${w.couchId}/hub`,
      `/api/couches/${w.couchId}/games`,
      ...[S, T].flatMap((s) => [`${s}/games?running=1&${q}`, `${s}/episodes?${q}`, `${s}/waivers?${q}`, `${s}/stats?${q}`, `${s}/space?${q}`, `${s}/how-it-works?${q}`, `${s}/moment-votes?${q}`]),
      `${S}/backstage?${q}`,
      `${S}/games?others=1&over=1&${q}`,
      `${S}/archive?record=1&${q}`,
      ...[S, T].flatMap((s) => [`${s}/record?${q}`, `${s}/every-stat?${q}`, `${s}/fixes?${q}`]),
      ...[3, 5].flatMap((n) => [`${S}/record/${n}`, `${S}/results/${n}?${q}`]),
    ];
    const screen = `/api/screen?${reads.map((p) => `p=${encodeURIComponent(p)}`).join("&")}`;
    const compare = async (after) => {
      const seen = [];
      for (const who of ["alex", "sam", "riley"]) {
        // The page's whole call first (its parts share what they read), then each read alone, twice on the new server. (An episode's
        // results aren't one of a page's parts.)
        const parts = await ask(NEW, who, "GET", screen);
        const alone = new Map(((parts.body.parts ?? [])).map(([p, status, body]) => [p, { status, body }]));
        for (const p of reads) {
          const a = await ask(OLD, who, "GET", p);
          for (const b of [...(/\/results\/\d/.test(p) ? [] : [alone.get(p)]), await ask(NEW, who, "GET", p), await ask(NEW, who, "GET", p)]) {
            asked++;
            // `hidden` is new, `settled` says who settled a game first, and a show nobody plays names its people afresh on every read.
            const clean = (x) => ({ status: x?.status, body: JSON.parse(JSON.stringify(x?.body ?? null, (k, v) => (k === "hidden" || k === "settled" ? undefined : v)).replace(p.startsWith(T) ? /"c_[a-z0-9]{6,8}"/g : /(?!)/, '"c_*"')) });
            const d = differences(clean(a), clean(b));
            if (d.length) seen.push(`${who} ${p.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, "*")}\n        ${d.join("\n        ")}`);
          }
        }
      }
      if (seen.length) failed++;
      console.log(`${seen.length ? "FAIL" : "ok  "} ${after}${seen.length ? `\n      ${[...new Set(seen)].slice(0, 6).join("\n      ")}` : ""}`);
    };
    const write = async (words, who, port, method, path, body) => {
      const r = await ask(port, who, method, path, body);
      if (r.status >= 300) {
        failed++;
        console.log(`FAIL ${words}: refused ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
      }
      await compare(words);
    };
    await compare("as it starts");
    const views = (await ask(OLD, "alex", "GET", `${S}/games?running=1&${q}`)).body.games;
    const lineup = views.find((g) => g.leagueId === w.leagues.lineup);
    const pool = views.find((g) => g.leagueId === w.leagues.pool);
    const L = lineup.lineup;
    const team = (L.team ?? L.roster ?? lineup.team ?? []).map((x) => x.id ?? x);
    const { rows: [st] } = await c.query("SELECT state FROM leagues WHERE id = $1", [w.leagues.lineup]);
    const seat = (await c.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [w.leagues.lineup, w.users.alex.id ?? w.users.alex])).rows[0].player_id;
    const mine = st.state.castaways.filter((x) => x.ownerIds.includes(seat) && x.status === "active").map((x) => x.id);
    void team;
    const at = L.epId;
    const count = (L.need ?? L.size ?? 3) > mine.length ? mine.length : (L.need ?? L.size ?? 3);
    const lineupAt = `/api/leagues/${w.leagues.lineup}/episodes/${at}/lineups/${seat}?quiet`;
    await write("a lineup set (the new server)", "alex", NEW, "PUT", lineupAt, { castawayIds: mine.slice(0, count) });
    await write("the lineup changed (the old one)", "alex", OLD, "PUT", lineupAt, { castawayIds: mine.slice(-count) });
    const poolSeat = (await c.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [w.leagues.pool, w.users.alex.id ?? w.users.alex])).rows[0].player_id;
    const can = (pool.pick?.available ?? pool.pick?.options ?? []).map((x) => x.id ?? x);
    const pickAt = `/api/leagues/${w.leagues.pool}/episodes/${pool.pick.epId}/picks`;
    const { rows: [ps] } = await c.query("SELECT state FROM leagues WHERE id = $1", [w.leagues.pool]);
    const faces = can.length ? can : ps.state.castaways.filter((x) => x.status === "active").map((x) => x.id);
    let picked = null;
    for (const id of faces) {
      const r = await ask(NEW, "alex", "PUT", `${pickAt}?quiet`, { playerId: poolSeat, castawayId: id });
      if (r.status < 300) {
        picked = id;
        break;
      }
    }
    if (!picked) failed++;
    await compare(`a pick made (the new server)${picked ? "" : ": none it would take"}`);
    await write("the pick taken back (the old one)", "alex", OLD, "DELETE", `${pickAt}/${poolSeat}?quiet`);
    await write("sam reveals Episode 4 (the new server)", "sam", NEW, "POST", `${S}/reveal`, { episode: 4, couch: w.couchId });
    await write("and Episode 5 (the old one)", "sam", OLD, "POST", `${S}/reveal`, { episode: 5, couch: w.couchId });
    const follow = `/api/me/follows/${w.traitorsSeasonId}`;
    await write("riley's mark on the Traitors moved on (the new server)", "riley", NEW, "PUT", follow, { seenThrough: 3 });
    await write("and back two episodes (the new server)", "riley", NEW, "PUT", follow, { seenThrough: 1 });
    await write("and back to where it was (the old one)", "riley", OLD, "PUT", follow, { seenThrough: 2 });
    await c.query(`UPDATE show_follows SET results = 'now' WHERE user_id = $1 AND season_id = $2`, [w.users.sam.id ?? w.users.sam, w.seasonId]);
    await compare("sam's results shown straight away");
    await c.query(`UPDATE show_follows SET results = 'wait', seen_through = 3 WHERE user_id = $1 AND season_id = $2`, [w.users.sam.id ?? w.users.sam, w.seasonId]);
    await c.query(`UPDATE league_memberships SET results_seen_through = 3 WHERE user_id = $1`, [w.users.sam.id ?? w.users.sam]);
    await compare("and held again, two episodes back");

    // Fixes to Episode 3's results (alex runs these games). The other couch's game on the season is out of the way, so alex's word is everyone's.
    const others = (on) => c.query("UPDATE leagues SET deleted_at = CASE WHEN $2 THEN NULL ELSE now() END WHERE id = $1", [w.leagues.extra, on]);
    await others(false);
    const { rows: list } = await c.query("SELECT id, castaway_name AS name, event_type AS type FROM season_decisions WHERE season_id = $1 AND episode_number = 3 AND kind = 'event' AND status = 'accepted' ORDER BY id", [w.seasonId]);
    const out = (f) => ({ episode: 3, verb: "remove", about: { type: f.type, names: [f.name] }, takes: [{ id: f.id, name: f.name, type: f.type }], puts: [] });
    const back = (f) => ({ episode: 3, verb: "add", about: { type: f.type, names: [f.name] }, takes: [], puts: [{ name: f.name, type: f.type }] });
    const fix = async (words, port, body, code = 200) => {
      const r = await ask(port, "alex", "POST", `${S}/fixes?${q}`, body);
      if (r.status !== code) {
        failed++;
        console.log(`FAIL ${words}: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
      }
      // (Our bot, asked as one is sent, isn't there: it has said so by now.)
      await new Promise((ok) => setTimeout(ok, 1500));
      await compare(words);
      return r.body;
    };
    await fix("a fix tried (the new server)", NEW, { action: "try", ...out(list[0]) });
    const sent = await fix("sent, and being checked (the new server)", NEW, { action: "send", ...out(list[0]) });
    await fix("settled by whoever runs it (the old one)", OLD, { action: "overrule", id: sent.id, to: "fixed" });
    await fix("undone (the new server)", NEW, { action: "overrule", id: sent.id, to: "back" });
    const a = await fix("another settled as it's sent (the new server)", NEW, { action: "send", hand: true, ...out(list[1]) });
    const b = await fix("and put in again by a third (the old one)", OLD, { action: "send", hand: true, ...back(list[1]) });
    await fix("the older of the two undone first: refused (the new server)", NEW, { action: "overrule", id: a.id, to: "back" }, 409);
    await fix("the newer undone (the new server)", NEW, { action: "overrule", id: b.id, to: "back" });
    await fix("then the older (the old one)", OLD, { action: "overrule", id: a.id, to: "back" });
    const here = await fix("a result changed in these games only (the new server)", NEW, { action: "here", ...out(list[0]) });
    await write("and that undone (the new server)", "alex", NEW, "POST", `${S}/changes/${here.batch}/undo?${q}`, {});
    await others(true);
    await fix("beside another couch, theirs only and waiting for a second word (the new server)", NEW, { action: "send", hand: true, ...out(list[2]) });
    console.log(`${asked} answers compared, ${failed} steps failed`);
  } finally {
    await down(c).catch((e) => console.error(e));
    await c.end();
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
