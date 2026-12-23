// Dev-only: do a show's new reads (the Episodes tab's record and fixes, every stat) say anything past someone's mark, on real seasons? Each
// season on a throwaway copy of production is read at every mark (0 to one before its last) three ways: every episode number in the read is
// at or before the mark; what tells a secret role is said only of someone who has left by then; and the read is word for word the same once
// everything after the mark has been taken out of the season's results and out of every game (so nothing of it was worked in by any road).
//
//   node scripts/restore-leagues.js <backup> --into=restore_fix_<name>
//   the server on that copy, cards off (CARDS_HOME=off and the rest), pushes, AI keys, the bot and outside services blank
//   BASE=http://localhost:<port> node scripts/dev-test/marks-copy.js --db=restore_fix_<name> --seasons=survivor:51,the-traitors:5 [--page]
//
//   --page   Tonight too, drawn: each seen episode's box on the strip (who left, or the night's moment, or who its write-up is about) and Last time's
//            cards say the same with everything after the mark gone, its write-ups with it
//
// It empties the copy's later results as it goes, so it refuses any database but restore_fix_<name> on this machine, dropped after. Prints
// marks and paths, never a person's name. Exits 1 on a failure.
"use strict";
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const BASE = process.env.BASE || "http://localhost:3000";
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname) || !/^restore_fix_\w+$/.test(arg("db"))) throw new Error("--db=restore_fix_<name>, on this machine");
url.pathname = `/${arg("db")}`;
let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 700)})`}`);
};
const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
const paths = (a, b, at = "") => (JSON.stringify(a) === JSON.stringify(b) ? [] : !a || !b || typeof a !== "object" || typeof b !== "object" ? [at] : [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => paths(a[k], b[k], `${at}.${k}`)));

(async () => {
  const pool = new Pool({ connectionString: url.toString() });
  const q = async (s, p) => (await pool.query(s, p)).rows;
  const user = (await q(`SELECT id FROM "user" WHERE role = 'admin' ORDER BY "createdAt" LIMIT 1`))[0].id;
  const token = crypto.randomBytes(24).toString("base64url");
  await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), token, user]);
  const cookie = `better-auth.session_token=${encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`)}`;
  const { page, quiet, close } = process.argv.includes("--page") ? await require("./browser").open({ width: 390, height: 844, motion: "reduce" }) : {};
  if (page) await page.context().addCookies([{ name: "better-auth.session_token", value: cookie.split("=")[1], url: BASE }]);
  /** What Tonight says of the nights up to `m`. */
  const tonight = async (season, m) => {
    if (!m) return null;
    await page.goto(`${BASE}/show/${season}/tonight`, { waitUntil: "load" });
    await page.locator("[data-season-strip]").first().waitFor({ timeout: 60000 });
    await quiet(500, 15000);
    await page.waitForTimeout(400);
    return page.evaluate((m) => ({
      boxes: Object.fromEntries([...document.querySelectorAll("[data-season-strip] [data-ep]")].filter((e) => Number(e.dataset.ep) <= m).map((e) => [e.dataset.ep, [e.innerText.replace(/\s+/g, " "), e.querySelector("[data-box]")?.getAttribute("aria-label") ?? ""]])),
      cards: [...document.querySelectorAll("[data-recap-pager] article")].map((e) => e.innerText.replace(/\s+/g, " ")),
    }), m);
  };
  for (const one of arg("seasons").split(",")) {
    const [slug, n] = one.split(":");
    const season = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2", [slug, n]))[0]?.id;
    if (!season) {
      check(false, `${one}: not on the copy`);
      continue;
    }
    const last = (await q("SELECT max(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted'", [season]))[0].n;
    const games = await q("SELECT id, couch_id FROM leagues WHERE settings->>'showId' = $1 AND settings->>'wikiSeason' = $2 AND deleted_at IS NULL", [slug, n]);
    const couch = games[0]?.couch_id;
    await pool.query("INSERT INTO show_follows (user_id, season_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [user, season]);
    const left = new Map((await q("SELECT COALESCE(applied->>'castawayName', castaway_name) AS name, min(episode_number)::int AS ep FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted' GROUP BY 1", [season])).map((r) => [r.name, r.ep]));
    const roles = new Set((await q("SELECT castaway_name AS name FROM season_decisions WHERE season_id = $1 AND kind = 'role' AND status = 'accepted'", [season])).map((r) => r.name));
    // What only people with a secret role are ever recorded with, on this season: a telling one.
    const kinds = await q("SELECT COALESCE(applied->>'eventType', event_type) AS type, array_agg(DISTINCT castaway_name) AS who, count(*)::int AS n FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status = 'accepted' GROUP BY 1", [season]);
    const telling = new Set(roles.size ? kinds.filter((k) => k.n >= 3 && k.who.every((w) => roles.has(w))).map((k) => k.type) : []);
    const mark = async (m) => {
      await pool.query("UPDATE show_follows SET seen_through = $3, keep_up = 'off', results = NULL WHERE user_id = $1 AND season_id = $2", [user, season, m]);
      await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [user, games.map((g) => g.id), m]);
    };
    const tail = couch ? `?couch=${couch}` : "";
    const read = async (m) => {
      const o = {};
      if (page) o.page = await tonight(season, m);
      for (const p of ["record", "every-stat", "fixes"]) {
        const r = await fetch(`${BASE}/api/seasons/${season}/${p}${tail}`, { headers: { cookie } });
        o[p] = r.status === 200 ? sorted(await r.json()) : { status: r.status };
      }
      return o;
    };
    const whole = [];
    for (let m = 0; m <= last; m++) {
      await mark(m);
      whole.push(await read(m));
    }
    let facts = 0;
    for (let m = 0; m < last; m++) {
      const { record: r, "every-stat": e } = whole[m];
      if (r.status || e.status) {
        check(false, `${one} at ${m}: answers`, [r.status, e.status]);
        continue;
      }
      facts += r.facts.length + e.did.length;
      const nights = Object.entries(r.game?.nights ?? {});
      const late = [...r.facts.map((f) => f.ep), ...nights.map(([k]) => Number(k)), ...r.nobody, ...[e.did, e.left].flat().map((d) => d[0]), ...e.votes.map((v) => v.ep), ...e.games.flatMap((g) => g.nights.map((x) => x[0]))].filter((ep) => ep > m);
      const gone = (name) => left.get(name) <= m;
      const out = e.people.filter((p) => (p.out !== null || p.finish !== null) && !gone(p.name)).length;
      const secrets = [
        ...r.facts.filter((f) => telling.has(f.type) && !gone(f.name)).map((f) => f.type),
        ...nights.flatMap(([, x]) => x.lines).filter(([name, type]) => telling.has(type) && !gone(name)).map((l) => l[1]),
        ...e.did.filter((d) => telling.has(d[2]) && !gone(e.people[d[1]].name)).map((d) => d[2]),
      ];
      if (late.length || out || secrets.length || r.mark > m || e.mark > m) check(false, `${one} at ${m}: nothing past the mark`, { late, out, secrets, marks: [r.mark, e.mark] });
    }
    // Everything after a mark taken out, from the end back: the same words.
    let differ = 0;
    for (let m = last - 1; m >= 0; m--) {
      await pool.query("DELETE FROM season_decisions WHERE season_id = $1 AND episode_number > $2", [season, m]);
      if (page) await pool.query("UPDATE season_episodes SET summary = NULL, headline = NULL WHERE season_id = $1 AND number > $2", [season, m]);
      await pool.query("DELETE FROM episode_research WHERE episode_number > $2 AND (show_id, season_number) = (SELECT show_id, season_number FROM show_seasons WHERE id = $1)", [season, m]);
      for (const g of games) {
        const [{ state }] = await q("SELECT state FROM leagues WHERE id = $1", [g.id]);
        const after = new Set(state.episodes.filter((x) => x.number > m).map((x) => x.id));
        for (const x of state.episodes) if (x.number > m) Object.assign(x, { events: [], scoringEvents: [], groups: [], exiled: [], roles: [] });
        for (const c of state.castaways) if (after.has(c.exitEpisodeId)) Object.assign(c, { status: "active", exitEpisodeId: null, exitMethod: null, placementOrder: null });
        await pool.query("UPDATE leagues SET state = $2::jsonb, updated_at = now() WHERE id = $1", [g.id, JSON.stringify(state)]);
      }
      await mark(m);
      const d = paths(whole[m], await read(m));
      if (d.length && ++differ <= 4) check(false, `${one} at ${m}: the same with everything after it gone`, [...new Set(d.map((p) => p.replace(/\.\d+/g, "[]")))].slice(0, 12));
    }
    // (That taking results out shows at all: at the last mark the read is another one.)
    await mark(last);
    const moved = paths(whole[last], await read(last)).length > 0;
    check(moved && facts > 0 && !differ, `${one}: ${last} marks, ${facts} results and counts read${telling.size ? `, ${telling.size} kinds that tell a secret role` : ""}; nothing past any mark`, { moved, facts, differ });
  }
  if (close) await close();
  await pool.query("DELETE FROM session WHERE token = $1", [token]);
  await pool.end();
  console.log(bad ? `\n${bad} failed` : "\neverything passes");
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
