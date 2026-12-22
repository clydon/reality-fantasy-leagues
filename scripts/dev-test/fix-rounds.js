// Fixes to an episode's results against real games, on the real routes of a throwaway copy of production: what fix-proof.js (one fix, through the
// screen) and check-result-fixes.js (every path, on the zt world) don't ask. Each round starts and ends with a picture of the whole copy: every
// game's own state, its totals and places, every result and house ruling. "Exactly as it was" is that picture.
//
//   undo      a result taken out, put in and changed, one at a time: only this season's games move, and Undo brings every state back
//   add       every moment and way out the page lists, put in on someone still in: it lands, each game scores as its own state does with that one
//             moment in it (as research brings it), and Undo takes it out again; and one research brought, taken out and put in by hand
//   others    on every episode, two unrelated moments put in, one taken out after them, then each undone: nothing changes but those (an episode
//             filled in after it was final had all its one-source results held back by the second)
//   doubted   a result the answers disagree on, held out of the games: put in, then undone, it's out again
//   exit      someone else went home on the last episode with results, whoever is on the most teams (a lineup, a pool pick or a waiver week still
//             open for the next one): no error, no team left broken, and Undo brings back every lineup, team and pick
//   behind    a fix on an episode someone hasn't seen: every read of theirs (Home, the show, its record, stats, fixes, games) is the same
//             before and after, their bell has nothing, and nothing they read names it
//   twice     two fixes to one result: undone newest first, and oldest first; the same one sent by two people at once; one settled twice at once
//   couch     a second couch plays the season (a copy of its first game): whoever runs the first couch's games changes theirs only, and its Undo
//
// It writes real people's rows on the copy, so (as fix-proof.js) it refuses any database but restore_fix_<name> on this machine, dropped after. It
// prints game ids, seats and points only, never a name of a person or a game.
//
//   node scripts/restore-leagues.js <backup> --into=restore_fix_<name>
//   the server on that copy, pushes, the AI keys, the bot's address and outside services blank (mid-season: on the season's clock, fake-clock.cjs)
//   BASE=http://localhost:<port> node scripts/dev-test/fix-rounds.js --db=restore_fix_<name> --show=survivor --season=51 [--episode=9] [--only=undo,twice] [--detail]
//
// Exits 1 on a failure.
"use strict";
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");

const arg = (k, d = "") => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const only = arg("only").split(",").filter(Boolean);
const DETAIL = process.argv.includes("--detail");
const BASE = process.env.BASE || "http://localhost:3000";
const url = new URL(process.env.AUTH_DATABASE_URL);
if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("fix-rounds.js runs on a database on this machine only");
if (!/^restore_fix_\w+$/.test(arg("db"))) throw new Error("--db must be a throwaway copy made for this run (restore_fix_<name>)");
url.pathname = `/${arg("db")}`;

let bad = 0;
const check = (ok, what, more) => {
  if (!ok) bad++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}${ok || more === undefined ? "" : `  (${JSON.stringify(more).slice(0, 900)})`}`);
  return ok;
};
const round = (n) => Math.round(Number(n) * 100) / 100;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function paths(a, b, at = "") {
  if (a === b || same(a, b)) return [];
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return [at || "(top)"];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => paths(a[k], b[k], at ? `${at}.${k}` : k));
}
/** A state as it's compared: its keys in one order, and an episode's results without their ids or their order (a result put back is filed afresh, last).
 *  `endsAt` is worked out from the air time by the first sync after a release, not by a fix. */
const LISTS = new Set(["scoringEvents", "events", "groups", "exiled", "roles"]);
const sorted = (x, at = "") => {
  if (Array.isArray(x)) {
    const list = x.map((v) => sorted(v));
    if (!LISTS.has(at)) return list;
    for (const v of list) if (v?.castawayId) delete v.id;
    return list.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  return x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().filter((k) => k !== "endsAt").map((k) => [k, sorted(x[k], k)])) : x;
};
function tableOf(state) {
  const s = S.migrateLeagueState(JSON.parse(JSON.stringify(state)));
  const rows = S.computeScores(s).map((r) => ({ id: r.playerId, total: round(r.total), key: S.rankKey(s, r) }));
  return Object.fromEntries(s.players.map((p, i) => {
    const r = rows.find((x) => x.id === p.id);
    return [i, r ? [r.total, 1 + rows.filter((x) => S.PickEmScoringStrategy.compareKeys(x.key, r.key) > 0).length] : null];
  }));
}

(async () => {
  const pool = new Pool({ connectionString: url.toString() });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const season = (await q("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug = $1 AND ss.season_number::text = $2", [arg("show"), arg("season")]))[0]?.id;
  if (!season) throw new Error("no such season on the copy");
  const gamesOn = () => q("SELECT id, couch_id FROM leagues WHERE settings->>'showId' = $1 AND settings->>'wikiSeason' = $2 AND deleted_at IS NULL ORDER BY id", [arg("show"), arg("season")]);
  const games = await gamesOn();
  const couch = games[0].couch_id;
  const seats = await q("SELECT league_id, user_id, player_id, role FROM league_memberships WHERE league_id = ANY($1::uuid[])", [games.map((g) => g.id)]);
  const admin = (await q(`SELECT id FROM "user" WHERE role = 'admin' ORDER BY "createdAt" LIMIT 1`))[0].id;
  const others = [...new Set(seats.filter((s) => s.user_id !== admin && s.player_id).map((s) => s.user_id))];
  const last = (await q("SELECT max(episode_number) AS n FROM season_decisions WHERE season_id = $1 AND status = 'accepted' AND kind = 'elimination'", [season]))[0].n;
  const EP = Number(arg("episode", String(last - 1)));
  console.log(`${games.length} games on the season, results through Episode ${last}; fixing Episode ${EP}`);

  const tokens = [];
  const asker = async (user) => {
    const token = crypto.randomBytes(24).toString("base64url");
    await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '6 hours', now(), now())`, [crypto.randomUUID(), token, user]);
    tokens.push(token);
    const cookie = encodeURIComponent(`${token}.${crypto.createHmac("sha256", process.env.BETTER_AUTH_SECRET).update(token).digest("base64")}`);
    return async (method, p, body) => {
      const r = await fetch(BASE + p, { method, headers: { cookie: `better-auth.session_token=${cookie}`, origin: BASE, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body) });
      const text = await r.text();
      try { return { status: r.status, body: JSON.parse(text) }; } catch { return { status: r.status, body: text.slice(0, 200) }; }
    };
  };
  // A game with a secret role whose deal the backup hasn't got (secret_role_deals) is dealt again by the first write on the copy: left out.
  const dealt = (await q("SELECT id FROM leagues WHERE state->'settings'->'secretRoles' IS NOT NULL AND id NOT IN (SELECT league_id FROM secret_role_deals)")).map((r) => r.id);
  if (dealt.length) console.log(`${dealt.length} game left out: its secret role's deal isn't in the backup`);
  const picture = async () => {
    const leagues = (await q("SELECT id, state FROM leagues WHERE jsonb_typeof(state->'episodes') = 'array' ORDER BY id")).filter((l) => !dealt.includes(l.id));
    return {
      states: Object.fromEntries(leagues.map((l) => [l.id, sorted(l.state)])),
      tables: Object.fromEntries(leagues.map((l) => { try { return [l.id, tableOf(l.state)]; } catch (e) { return [l.id, `can't be scored: ${e.message}`]; } })),
      results: Object.fromEntries((await q("SELECT id, status, applied, units, method, event_type, castaway_name FROM season_decisions WHERE status = 'accepted' ORDER BY id")).map(({ id, ...r }) => [id, r])),
      rulings: Object.fromEntries((await q("SELECT league_id, decision_id, keeps FROM league_rulings ORDER BY 1, 2")).map((r) => [`${r.league_id}:${r.decision_id}`, r.keeps])),
      claims: await q("SELECT * FROM waiver_claims ORDER BY 1, 2, 3"),
    };
  };
  const moved = (a, b) => Object.keys(b.tables).flatMap((g) => (typeof b.tables[g] === "string" ? (same(a.tables[g], b.tables[g]) ? [] : [`${g} ${b.tables[g]}`]) : Object.keys(b.tables[g]).filter((i) => !same(a.tables[g][i], b.tables[g][i])).map((i) => `${g.slice(0, 8)} seat ${i} ${round((b.tables[g][i]?.[0] ?? 0) - (a.tables[g][i]?.[0] ?? 0))}`)));
  /** What a game's state still shows of it, as paths with their numbers left out. */
  const leftOf = (a, b) => [...new Set(Object.keys(b.states).flatMap((g) => paths(a.states[g], b.states[g]).map((p) => `${g.slice(0, 8)} ${DETAIL ? p : p.replace(/\.\d+/g, "[]")}`)))];
  const asItWas = async (was, what) => {
    const now = await picture();
    check(same(was.tables, now.tables), `${what}: every total and place in ${Object.keys(now.tables).length} games is what it was`, moved(was, now));
    check(same(was.results, now.results) && same(was.rulings, now.rulings), `${what}: every result and house ruling too`, [paths(was.results, now.results), paths(was.rulings, now.rulings)]);
    const left = leftOf(was, now);
    check(!left.length, `${what}: and every game's own state, whole, with ${now.claims.length} waiver claims`, left);
    if (!same(was.claims, now.claims)) check(false, `${what}: every waiver claim as it was`, paths(was.claims, now.claims));
    return now;
  };
  const inSeason = (a, b) => Object.keys(b.tables).filter((g) => !same(a.states[g], b.states[g])).every((g) => games.some((x) => x.id === g));

  const boss = await asker(admin);
  const fixes = `/api/seasons/${season}/fixes?couch=${couch}`;
  const by = (ask) => (body) => ask("POST", fixes, body);
  const run = by(boss);
  const facts = async (ep) => q("SELECT id, kind, castaway_name AS name, CASE WHEN kind = 'elimination' THEN 'out:' || COALESCE(applied->>'method', method) ELSE COALESCE(applied->>'eventType', event_type) END AS type FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted' AND kind IN ('event', 'elimination') AND NOT COALESCE(applied, '{}'::jsonb) ? 'castawayName' ORDER BY id", [season, ep]);
  const row = async (id) => (await q("SELECT state, moved, change_id FROM result_fixes WHERE id = $1", [id]))[0];
  const hand = async (body) => {
    const r = await run({ action: "send", hand: true, ...body });
    if (r.status !== 200) throw new Error(`a fix by hand was refused: ${r.status} ${JSON.stringify(r.body)}`);
    return r.body.id;
  };
  const back = (id) => run({ action: "overrule", id, to: "back" });
  const seen = (await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [admin, season]))[0];
  if (seen && seen.seen_through < last) throw new Error("whoever runs it hasn't seen the last episode");

  const section = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    console.log(`\n${name}`);
    try { await fn(); } catch (e) { check(false, `${name}: ${e.message}`, DETAIL ? e.stack?.split("\n").slice(1, 4) : undefined); }
  };

  // An older copy's games take what a release adds to them at their first sync: one fix and its Undo first, which may move no total either.
  {
    const was = await picture();
    const f = (await facts(EP)).find((x) => x.kind === "event");
    await back(await hand({ episode: EP, verb: "remove", about: { type: f.type, names: [f.name] }, takes: [{ id: f.id, name: f.name, type: f.type }], puts: [] }));
    const now = await picture();
    check(same(was.tables, now.tables) && same(was.results, now.results), "the first fix on this copy, undone: every total, place and result is what it was", moved(was, now));
    const left = leftOf(was, now);
    if (left.length) console.log(`      its first sync also wrote: ${[...new Set(left.map((x) => x.split(" ")[1]))].join(", ").slice(0, 300)}`);
  }

  await section("undo", async () => {
    const was = await picture();
    const list = await facts(EP);
    // The events that score most for these games, one of each kind, then one put in and one way out changed.
    const kinds = [...new Map(list.filter((f) => f.kind === "event").map((f) => [f.type, f])).values()];
    let hit = 0;
    for (const f of kinds) {
      const id = await hand({ episode: EP, verb: "remove", about: { type: f.type, names: [f.name] }, takes: [{ id: f.id, name: f.name, type: f.type }], puts: [] });
      const mid = await picture();
      const m = moved(was, mid);
      if (m.length) hit++;
      check(inSeason(was, mid), `take out ${f.type}: only this season's games changed (${m.join("; ") || "no points"})`);
      const b = await back(id);
      if (b.status !== 200) check(false, `take out ${f.type}: put back`, b);
      const now = await picture();
      if (!same(was.tables, now.tables) || leftOf(was, now).length || !same(was.results, now.results)) check(false, `take out ${f.type}: back as it was`, [moved(was, now), leftOf(was, now), paths(was.results, now.results)]);
    }
    check(hit > 0, `${hit} of ${kinds.length} kinds of result moved somebody's points`);
    const cast = (await q("SELECT name FROM season_cast WHERE season_id = $1", [season])).map((c) => c.name);
    const gone = new Set((await q("SELECT castaway_name AS name FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted' AND episode_number < $2", [season, EP])).map((r) => r.name));
    for (const type of kinds.map((x) => x.type)) {
      const who = cast.find((n) => !gone.has(n) && !list.some((f) => f.name === n && f.type === type));
      if (!who) continue;
      const id = await hand({ episode: EP, verb: "add", about: { type, names: [who] }, takes: [], puts: [{ name: who, type }] }).catch((e) => (console.log(`      ${type} can't be put in: ${e.message.slice(0, 160)}`), null));
      if (!id) continue;
      const mid = await picture();
      if (!inSeason(was, mid)) check(false, `put in ${type}: only this season's games changed`);
      await back(id);
      const now = await picture();
      if (!same(was.tables, now.tables) || leftOf(was, now).length || !same(was.results, now.results)) check(false, `put in ${type}: back as it was`, [moved(was, now), leftOf(was, now), paths(was.results, now.results)]);
    }
    const out = list.find((f) => f.kind === "elimination");
    if (out) {
      const id = await hand({ episode: EP, verb: "moment", about: { type: out.type, names: [out.name] }, takes: [{ id: out.id, name: out.name, type: out.type }], puts: [{ name: out.name, type: "out:Quit" }] }).catch((e) => (check(false, "how they left changed", e.message), null));
      if (id) await back(id);
    }
    await asItWas(was, `${kinds.length} taken out, ${kinds.length} put in, one changed, each undone`);
  });

  await section("add", async () => {
    const was = await picture();
    const sc = (await boss("GET", `/api/seasons/${season}/record/${EP}`)).body;
    const on = await facts(EP);
    const gone = new Set((await q("SELECT castaway_name AS name FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted' AND episode_number <= $2", [season, EP])).map((r) => r.name));
    const cast = (await q("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [season])).map((c) => c.name).filter((n) => !gone.has(n));
    const raw = Object.fromEntries((await q("SELECT id, state FROM leagues WHERE id = ANY($1::uuid[])", [games.map((g) => g.id)])).map((r) => [r.id, r.state]));
    let landed = 0;
    let scored = 0;
    const refused = [];
    const kinds = [...new Set([...Object.keys(sc.labels), ...arg("types").split(",").filter(Boolean)])];
    const exits = (sc.waysOut ?? []).map((w) => `out:${sc.labels[w] ?? w}`);
    for (const type of [...kinds, ...exits]) {
      const who = cast.find((n) => !on.some((f) => f.name === n && f.type === type));
      const r = await run({ action: "send", hand: true, episode: EP, verb: "add", about: { type, names: [who] }, takes: [], puts: [{ name: who, type }] });
      if (r.status !== 200) { refused.push(`${type}: ${r.status} ${r.body.error ?? ""}`); continue; }
      landed++;
      const now = await picture();
      const m = moved(was, now);
      if (m.length) scored++;
      const wrong = type.startsWith("out:") ? [] : games.filter((g) => !dealt.includes(g.id)).filter((g) => {
        const s = JSON.parse(JSON.stringify(raw[g.id]));
        const e = s.episodes.find((x) => x.number === EP);
        const c = s.castaways.find((x) => x.name === who);
        const known = s.settings.format?.events?.some((x) => x.id === type) ?? true;
        if (e && c && known && !(S.startEpisode(s) > EP)) e.scoringEvents.push({ id: "x", castawayId: c.id, type });
        return !same(tableOf(s), now.tables[g.id]);
      }).map((g) => g.id.slice(0, 8));
      if (wrong.length || !inSeason(was, now)) check(false, `${type}: each game scores as it does with that one moment in it`, { wrong, m });
      if (DETAIL) console.log(`      ${type}: ${m.join("; ") || "no points"}`);
      const b = await back(r.body.id);
      const end = await picture();
      if (b.status !== 200 || !same(was.tables, end.tables) || !same(was.results, end.results)) check(false, `${type}: undone, it's out again`, [b.status, moved(was, end)]);
    }
    check(landed > 0, `${landed} of ${kinds.length + exits.length} kinds and ways out landed, ${scored} of them moved somebody's points`);
    for (const x of refused) console.log(`      refused: ${x}`);
    const mine = new Set((await q("SELECT DISTINCT COALESCE(applied->>'eventType', event_type) AS t FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status = 'accepted'", [season])).map((r) => r.t));
    check(!refused.some((x) => mine.has(x.split(":")[0])), "none of them is a kind the season has results of");
    // One research brought: out, then in by hand, and every game is where it was.
    for (const f of [...new Map(on.filter((x) => x.kind === "event").map((x) => [x.type, x])).values()]) {
      const a = await hand({ episode: EP, verb: "remove", about: { type: f.type, names: [f.name] }, takes: [{ id: f.id, name: f.name, type: f.type }], puts: [] });
      const b = await hand({ episode: EP, verb: "add", about: { type: f.type, names: [f.name] }, takes: [], puts: [{ name: f.name, type: f.type }] });
      const now = await picture();
      if (!same(was.tables, now.tables)) check(false, `${f.type}: put in by hand, it scores as research's did`, moved(was, now));
      await back(b);
      await back(a);
    }
    await asItWas(was, "each kind the episode has, out and put in by hand scores as research's did; all undone");
  });

  await section("others", async () => {
    const was = await picture();
    const cast = (await q("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name DESC", [season])).map((c) => c.name);
    let ran = 0;
    const behind = [];
    for (let ep = 1; ep <= last; ep++) {
      const on = await facts(ep);
      const types = [...new Set(on.filter((f) => f.kind === "event").map((f) => f.type))].sort();
      const touched = new Set();
      const ids = [];
      let no = null;
      for (const type of types) {
        if (ids.length === 2 || no) break;
        const name = cast.find((n) => !on.some((f) => f.name === n && f.type === type));
        if (!name) continue;
        const r = await run({ action: "send", hand: true, episode: ep, verb: "add", about: { type, names: [name] }, takes: [], puts: [{ name, type }] });
        if (r.status !== 200) { if (r.status === 403) no = r; continue; }
        ids.push(r.body.id);
        touched.add(`${name}|${type}`);
      }
      if (no) { behind.push(ep); continue; }
      if (ids.length < 2) continue;
      ran++;
      const f = on.find((x) => x.kind === "event");
      const third = await hand({ episode: ep, verb: "remove", about: { type: f.type, names: [f.name] }, takes: [{ id: f.id, name: f.name, type: f.type }], puts: [] }).catch((e) => (check(false, `Episode ${ep}: a third after two`, e.message), null));
      if (third) ids.push(third);
      touched.add(`${f.name}|${f.type}`);
      const others = (a, b) => [...new Set([...Object.keys(a.results), ...Object.keys(b.results)])].filter((id) => !same(a.results[id], b.results[id])).filter((id) => { const x = b.results[id] ?? a.results[id]; return !touched.has(`${x.castaway_name}|${x.event_type}`); });
      const bad3 = others(was, await picture());
      if (bad3.length) check(false, `Episode ${ep}: three fixes change three results`, { others: bad3.length, of: on.length });
      // Each undone in turn: what's left standing is still all that's changed.
      while (ids.length) {
        const r = await back(ids.pop());
        const o = others(was, await picture());
        if (r.status !== 200 || o.length) check(false, `Episode ${ep}: undone, with ${ids.length} still standing, nothing else changes`, { status: r.status, others: o.length });
      }
      const now = await picture();
      if (!same(was.results, now.results) || !same(was.tables, now.tables)) check(false, `Episode ${ep}: all undone, every result and total is what it was`, { results: paths(was.results, now.results).length, points: moved(was, now) });
    }
    check(ran > 0, `${ran} of ${last} episodes: two put in and one taken out, each undone${behind.length ? ` (still behind on ${behind.join(", ")}, an own-pace game)` : ""}`);
  });

  await section("doubted", async () => {
    // One waiting as "reported" (older copies have them) can come in with whatever next settles its episode, a fix or not, and stay (BACKLOG): those
    // first, so what's asked below is only the fix's own doing.
    const waiting = await q("SELECT episode_number AS ep, count(*)::int AS n FROM season_decisions WHERE season_id = $1 AND status = 'pending' AND fact_status = 'reported' AND episode_number <= $2 GROUP BY 1 ORDER BY 1", [season, last]);
    for (const w of waiting) {
      const f = (await facts(w.ep)).find((x) => x.kind === "event");
      const who = (await q("SELECT name FROM season_cast WHERE season_id = $1 ORDER BY name", [season])).map((c) => c.name);
      const on = await facts(w.ep);
      const name = f && who.find((n) => !on.some((x) => x.name === n && x.type === f.type));
      if (name) await hand({ episode: w.ep, verb: "add", about: { type: f.type, names: [name] }, takes: [], puts: [{ name, type: f.type }] }).then(back).catch(() => {});
    }
    if (waiting.length) console.log(`      ${waiting.reduce((t, w) => t + w.n, 0)} results were waiting as reported; ${(await q("SELECT count(*)::int AS n FROM season_decisions WHERE season_id = $1 AND status = 'pending' AND fact_status = 'reported' AND episode_number <= $2", [season, last]))[0].n} still are`);
    const was = await picture();
    const list = await q("SELECT DISTINCT ON (event_type, fact_status) castaway_name AS name, event_type AS type, episode_number AS ep, status, fact_status FROM season_decisions WHERE season_id = $1 AND kind = 'event' AND status <> 'accepted' AND episode_number <= $2 ORDER BY event_type, fact_status, episode_number DESC", [season, last]);
    let n = 0;
    for (const f of list) {
      const id = await hand({ episode: f.ep, verb: "add", about: { type: f.type, names: [f.name] }, takes: [], puts: [{ name: f.name, type: f.type }] }).catch(() => null);
      if (!id) continue;
      n++;
      const mid = await picture();
      await back(id);
      const now = await picture();
      check(same(was.tables, now.tables) && same(was.results, now.results), `Episode ${f.ep}, ${f.type} (${f.status}, ${f.fact_status}): put in (${moved(was, mid).join("; ") || "no points"}) and undone, it's out again`, { still: moved(was, now), results: paths(was.results, now.results) });
      // For the next one: out by hand, where the Undo left it in.
      for (const x of paths(was.results, now.results)) { const [r] = await q("SELECT castaway_name AS name, event_type AS type, episode_number AS ep FROM season_decisions WHERE id::text = $1", [x.split(".")[0]]); if (r) await hand({ episode: r.ep, verb: "remove", about: { type: r.type, names: [r.name] }, takes: [{ id: x.split(".")[0], name: r.name, type: r.type }], puts: [] }); }
    }
    console.log(`      ${n} of ${list.length} kinds the answers disagree on could be put in`);
  });

  await section("exit", async () => {
    const was = await picture();
    const out = (await facts(last)).find((f) => f.kind === "elimination");
    const gone = new Set((await q("SELECT castaway_name AS name FROM season_decisions WHERE season_id = $1 AND kind = 'elimination' AND status = 'accepted'", [season])).map((r) => r.name));
    // Whoever is on the most teams, lineups and picks for what's next.
    const held = new Map();
    for (const g of games) {
      const s = was.states[g.id];
      if (!s) continue;
      const name = new Map(s.castaways.map((c) => [c.id, c.name]));
      const text = JSON.stringify([s.players, s.episodes.at(-1)]);
      for (const [id, n] of name) if (!gone.has(n)) held.set(n, (held.get(n) ?? 0) + (text.split(id).length - 1));
    }
    const who = [...held].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!who) return console.log("      nobody is still in: the season is over");
    const next = games.map((g) => was.states[g.id]?.episodes.at(-1)).filter((e) => e && !S.EpisodeLogic.resultsStage(e)).length;
    console.log(`      ${next} of ${games.length} games have an episode still to come; the person put out is held ${held.get(who)} times`);
    for (const [what, puts] of [["someone else went home", [{ name: who, type: out.type }]], ["nobody went home", []]]) {
      const body = { episode: last, verb: puts.length ? "person" : "remove", about: { type: out.type, names: [out.name] }, takes: [{ id: out.id, name: out.name, type: out.type }], puts };
      const t = await run({ action: "try", ...body });
      check(t.status === 200, `${what}: it can be tried`, t.body);
      const tried = await picture();
      check(same(was.states, tried.states) && same(was.results, tried.results), `${what}: trying it wrote nothing`);
      const id = await hand(body);
      const mid = await picture();
      check(inSeason(was, mid), `${what}: only this season's games changed (${moved(was, mid).join("; ") || "no points"})`);
      console.log(`      in the games: ${leftOf(was, mid).join(", ").slice(0, 900)}`);
      for (const u of [admin, ...others]) {
        const ask = await asker(u);
        for (const p of [`/api/me/home`, `/api/seasons/${season}/games?couch=${couch}&running=1`, `/api/seasons/${season}/episodes?couch=${couch}`, `/api/seasons/${season}/waivers?couch=${couch}`]) {
          const r = await ask("GET", p);
          if (r.status >= 500) check(false, `${what}: ${p.replace(season, "…")} answers`, r);
        }
      }
      await back(id);
      await asItWas(was, `${what}, undone`);
    }
  });

  await section("behind", async () => {
    const who = others[0];
    const ask = await asker(who);
    const follows = await q("SELECT seen_through, keep_up, results FROM show_follows WHERE user_id = $1 AND season_id = $2", [who, season]);
    const marks = await q("SELECT league_id, player_id, results_seen_through FROM league_memberships WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [who, games.map((g) => g.id)]);
    await pool.query("UPDATE show_follows SET seen_through = $3, keep_up = 'off', results = NULL WHERE user_id = $1 AND season_id = $2", [who, season, EP - 1]);
    await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [who, games.map((g) => g.id), EP - 1]);
    try {
      const reads = [
        "/api/me/home", "/api/me/notifications", `/api/couches/${couch}/hub`,
        ...["record", "every-stat", "fixes", "episodes", "stats", "waivers", "recaps", "archive"].map((r) => `/api/seasons/${season}/${r}?couch=${couch}`),
        `/api/seasons/${season}/games?couch=${couch}&running=1`, `/api/seasons/${season}/record/${EP}`, `/api/seasons/${season}/results/${EP}?couch=${couch}`,
        ...games.filter((g) => marks.some((m) => m.league_id === g.id)).map((g) => `/api/seasons/${season}/games?couch=${couch}&only=${g.id}`),
      ];
      const clean = (b) => JSON.stringify(sorted(b)).replace(/"\d{4}-\d\d-\d\dT[\d:.]+Z"/g, '"T"');
      const all = async () => { const o = {}; for (const p of reads) { const r = await ask("GET", p); o[p] = [r.status, clean(r.body)]; } return o; };
      await all();
      const [one, two] = [await all(), await all()];
      const steady = reads.filter((p) => same(one[p], two[p]));
      console.log(`      ${steady.length} of ${reads.length} reads say the same asked twice${steady.length < reads.length ? `; not: ${reads.filter((p) => !steady.includes(p)).map((p) => p.replace(season, "…")).join(", ")}` : ""}`);
      const statuses = reads.filter((p) => two[p][0] !== 200).map((p) => `${two[p][0]} ${p.replace(season, "…").split("?")[0]}`);
      console.log(`      not 200 for them: ${statuses.join(", ") || "none"}`);
      const was = await picture();
      const list = (await facts(EP)).filter((f) => f.kind === "event");
      const since = (await q("SELECT now() AS at"))[0].at;
      // Every event of one kind, so somebody's points move whoever they hold; then who went home.
      let hits = 0;
      const mine = (m) => marks.some((x) => x.player_id && (m?.[x.league_id]?.points?.[x.player_id] || m?.[x.league_id]?.places?.[x.player_id]));
      const out = (await facts(EP)).filter((f) => f.kind === "elimination");
      const goes = [list, ...(out.length ? [out] : [])];
      for (const go of goes) {
        const id = await hand({ episode: EP, verb: "remove", about: { type: go[0].type, names: [go[0].name] }, takes: go.slice(0, 60).map((f) => ({ id: f.id, name: f.name, type: f.type })), puts: [] });
        await wait(12500); // told by hand after ten seconds
        const m = (await row(id)).moved;
        if (mine(m)) hits++;
        const now = await all();
        const differ = steady.filter((p) => !same(two[p], now[p]));
        check(!differ.length, `${go.length} results of Episode ${EP} out (theirs ${mine(m) ? "moved" : "didn't move"}): all ${steady.length} of their reads say what they did`, differ.map((p) => [p.replace(season, "…"), paths(JSON.parse(two[p][1]), JSON.parse(now[p][1])).slice(0, 6)]));
        const rows = await q("SELECT type, key FROM notifications WHERE user_id = $1 AND created_at >= $2", [who, since]);
        check(!rows.length, "nothing in their bell", rows);
        check(![...reads].some((p) => now[p][1].includes(id)), "nothing they read names the fix");
        const no = await ask("POST", fixes, { action: "send", episode: EP, verb: "add", about: {}, takes: [], puts: [{ name: list[0].name, type: list[0].type }] });
        check(no.status === 403, "nor may they send one there", no);
        const op = await by(boss)({ action: "ask", episode: EP, type: list[0].type, name: list[0].name, of: who });
        check(op.status === 409, "nor be asked for a second opinion on it", op);
        await back(id);
        await wait(1500);
      }
      check(hits > 0, "(their points did move, so the lines above say something)");
      check(!(await q("SELECT 1 FROM notifications WHERE user_id = $1 AND created_at >= $2", [who, since])).length, "undone: still nothing in their bell");
      const end = await all();
      check(steady.every((p) => same(two[p], end[p])), "undone: their reads are what they were", steady.filter((p) => !same(two[p], end[p])).map((p) => p.replace(season, "…")));
      await asItWas(was, "undone");
    } finally {
      for (const f of follows) await pool.query("UPDATE show_follows SET seen_through = $3, keep_up = $4, results = $5 WHERE user_id = $1 AND season_id = $2", [who, season, f.seen_through, f.keep_up, f.results]);
      for (const m of marks) await pool.query("UPDATE league_memberships SET results_seen_through = $3 WHERE user_id = $1 AND league_id = $2", [who, m.league_id, m.results_seen_through]);
    }
  });

  await section("twice", async () => {
    const was = await picture();
    const list = (await facts(EP)).filter((f) => f.kind === "event");
    const f = list[0];
    const take = async (x) => hand({ episode: EP, verb: "remove", about: { type: x.type, names: [x.name] }, takes: [{ id: x.id, name: x.name, type: x.type }], puts: [] });
    const give = async (x) => hand({ episode: EP, verb: "add", about: { type: x.type, names: [x.name] }, takes: [], puts: [{ name: x.name, type: x.type }] });
    // The same result out by one fix and in by another.
    let a = await take(f);
    let b = await give(f);
    let now = await picture();
    check(same(was.tables, now.tables), "out by one fix and in by another: every total as it was", moved(was, now));
    check((await back(b)).status === 200 && (await back(a)).status === 200, "both undone, newest first");
    await asItWas(was, "newest first");
    // How they left, changed twice.
    const out = (await facts(EP)).find((x) => x.kind === "elimination");
    if (out) {
      const start = await picture();
      const to = async (type, from) => hand({ episode: EP, verb: "moment", about: { type: from, names: [out.name] }, takes: [{ id: out.id, name: out.name, type: from }], puts: [{ name: out.name, type }] });
      a = await to("out:Quit", out.type);
      b = await to("out:Medically Evacuated", "out:Quit").catch(async () => to("out:Removed", "out:Quit"));
      await back(b); await back(a);
      await asItWas(start, "how they left changed twice, undone newest first");
    }
    // At once.
    const g = list.find((x) => x.type !== f.type) ?? list[1];
    const start = await picture();
    const them = by(await asker(others[0]));
    const seenBy = await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [others[0], season]);
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [others[0], season, last]);
    const body = { action: "send", episode: EP, verb: "remove", about: { type: g.type, names: [g.name] }, takes: [{ id: g.id, name: g.name, type: g.type }], puts: [] };
    const two = await Promise.all([run(body), them(body), run(body), them(body)]);
    check(two.every((r) => r.status === 200) && new Set(two.map((r) => r.body.id)).size === 1, "sent four times at once by two people: one fix", two.map((r) => [r.status, r.body.id ?? r.body]));
    const id = two[0].body.id;
    const over = await Promise.all([1, 2, 3].map(() => run({ action: "overrule", id, to: "fixed" })));
    check(over.filter((r) => r.status === 200).length === 1 && over.filter((r) => r.status === 409).length === 2, "settled three times at once: once", over.map((r) => r.status));
    check((await q("SELECT count(*)::int AS n FROM admin_changes WHERE undo->>'fixId' = $1", [id]))[0].n === 1, "one line in the desk's History");
    const undo = await Promise.all([1, 2, 3].map(() => back(id)));
    console.log(`      undone three times at once: ${undo.map((r) => r.status).join(", ")}`);
    check(undo.some((r) => r.status === 200) && undo.every((r) => r.status < 500), "undone three times at once: no error");
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [others[0], season, seenBy[0]?.seen_through ?? 0]);
    await asItWas(start, "after all of it at once");
    // Oldest first: the older fix put back what it found, over the newer one's.
    const put = await picture();
    a = await take(f);
    b = await give(f);
    const [x, y] = [await back(a), await back(b)];
    now = await picture();
    if (x.status !== 200) { check(x.status === 409, "the older of two can't be undone first", x); await back(a); await asItWas(put, "then newest first"); }
    else if (!check(same(put.tables, now.tables) && same(put.results, now.results), "out and in again, undone oldest first: every total and result is what it was", { undo: [x.status, y.status], points: moved(put, now), gone: paths(put.results, now.results), fixes: [(await row(a)).state, (await row(b)).state] })) await give(f);
    if (out) {
      const start2 = await picture();
      a = await hand({ episode: EP, verb: "moment", about: { type: out.type, names: [out.name] }, takes: [{ id: out.id, name: out.name, type: out.type }], puts: [{ name: out.name, type: "out:Quit" }] });
      b = await hand({ episode: EP, verb: "moment", about: { type: "out:Quit", names: [out.name] }, takes: [{ id: out.id, name: out.name, type: "out:Quit" }], puts: [{ name: out.name, type: "out:Medically Evacuated" }] });
      const [v, w] = [await back(a), await back(b)];
      const n = await picture();
      if (v.status !== 200) { check(v.status === 409, "nor of two changes to how they left", v); await back(a); await asItWas(start2, "then newest first"); }
      else if (!check(same(start2.tables, n.tables) && same(start2.results, n.results), "how they left changed twice, undone oldest first: every total and result is what it was", { undo: [v.status, w.status], points: moved(start2, n), was: start2.results[out.id].applied ?? start2.results[out.id].method, now: n.results[out.id].applied })) await hand({ episode: EP, verb: "moment", about: { type: "out:Quit", names: [out.name] }, takes: [{ id: out.id, name: out.name, type: "out:Quit" }], puts: [{ name: out.name, type: out.type }] });
    }
  });

  await section("couch", async () => {
    const runner = others[0];
    const [nd, nl] = [crypto.randomUUID(), crypto.randomUUID()];
    const copy = async (table, id, to, set) => {
      const cols = (await q("SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND table_schema = 'public' AND is_generated = 'NEVER'", [table])).map((c) => c.column_name);
      const keys = Object.keys(set);
      await pool.query(`INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(", ")}) SELECT ${cols.map((c) => (c === "id" ? "$2" : keys.includes(c) ? `$${keys.indexOf(c) + 3}` : `"${c}"`)).join(", ")} FROM ${table} WHERE id = $1`, [id, to, ...Object.values(set)]);
    };
    const whole = (await picture()).states;
    const model = games.find((g) => !dealt.includes(g.id) && S.piecesOf(S.migrateLeagueState(JSON.parse(JSON.stringify(whole[g.id])))).scores === "moments") ?? games[0];
    await copy("couches", couch, nd, {});
    await copy("leagues", model.id, nl, { couch_id: nd, slug: `zt-${nl.slice(0, 8)}`, join_code: `zt-${nl.slice(0, 8)}` });
    // What of it came from the season (else its results would read as its own, and a fix leaves those alone).
    const led = (await q("SELECT column_name FROM information_schema.columns WHERE table_name = 'league_applied_decisions' AND column_name NOT IN ('id', 'league_id')")).map((c) => `"${c.column_name}"`).join(", ");
    await pool.query(`INSERT INTO league_applied_decisions (league_id, ${led}) SELECT $2, ${led} FROM league_applied_decisions WHERE league_id = $1`, [model.id, nl]);
    for (const u of [admin, ...others.slice(1)]) await pool.query("INSERT INTO couch_members (couch_id, user_id) VALUES ($1, $2)", [nd, u]).catch((e) => { throw new Error(`couch_members: ${e.message}`); });
    // The first couch's games are run by someone who isn't the site's admin.
    const roles = await q("SELECT league_id, player_id, role FROM league_memberships WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [runner, games.map((g) => g.id)]);
    await pool.query("UPDATE league_memberships SET role = 'commissioner' WHERE user_id = $1 AND league_id = ANY($2::uuid[])", [runner, games.map((g) => g.id)]);
    const mark = (await q("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [runner, season]))[0]?.seen_through;
    await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [runner, season, last]);
    try {
      const mine = by(await asker(runner));
      const me = await (await asker(runner))("GET", fixes);
      check(me.status === 200 && me.body.hand === "couch", "with a second couch on the season, whoever runs the first settles its own games only", me.body?.hand ?? me);
      const was = await picture();
      check(!!was.tables[nl], "the second couch's game is in the picture");
      const list = (await facts(EP)).filter((f) => f.kind === "event");
      const takes = list.slice(0, 60).map((f) => ({ id: f.id, name: f.name, type: f.type }));
      const s = await mine({ action: "send", hand: true, episode: EP, verb: "remove", about: { type: list[0].type, names: [list[0].name] }, takes, puts: [] });
      check(s.status === 200 && !!s.body.batch, "they settle it by hand", s);
      const now = await picture();
      const m = moved(was, now);
      check(m.length > 0 && same(was.states[nl], now.states[nl]) && Object.keys(now.states).filter((g) => !same(was.states[g], now.states[g])).every((g) => games.some((x) => x.id === g)), `their games moved (${m.join("; ")}); the second couch's and every other season's didn't`);
      check(same(was.results, now.results), "the season's results are untouched");
      check((await row(s.body.id)).state === "checking", "and it waits for a second couch or the bot");
      const u = await (await asker(runner))("POST", `/api/seasons/${season}/changes/${s.body.batch}/undo?couch=${couch}`, {});
      check(u.status === 200, "undone from Recent changes", u);
      await asItWas(was, "their own fix undone");
      const t = await mine({ action: "back", id: s.body.id });
      check(t.status === 200, "and taken back", t);
      // Only in one game.
      const h = await mine({ action: "here", episode: EP, verb: "remove", about: { type: list[0].type, names: [list[0].name] }, takes, puts: [], only: [model.id] });
      const one = await picture();
      check(h.status === 200 && Object.keys(one.states).filter((g) => !same(was.states[g], one.states[g])).every((g) => g === model.id), `only in one game: only it moved (${moved(was, one).join("; ")})`, h);
      await (await asker(runner))("POST", `/api/seasons/${season}/changes/${h.body.batch}/undo?couch=${couch}`, {});
      await asItWas(was, "only in one game, undone");
      // The site's admin settles it for everyone, and both couches follow.
      const id = await hand({ episode: EP, verb: "remove", about: { type: list[0].type, names: [list[0].name] }, takes, puts: [] });
      const both = await picture();
      check(!same(was.tables[nl], both.tables[nl]) && games.some((g) => !same(was.tables[g.id], both.tables[g.id])), "settled for everyone, both couches move");
      await back(id);
      await asItWas(was, "for everyone, undone");
    } finally {
      for (const r of roles) await pool.query("UPDATE league_memberships SET role = $4 WHERE user_id = $1 AND league_id = $2 AND player_id IS NOT DISTINCT FROM $3", [runner, r.league_id, r.player_id, r.role]);
      if (mark !== undefined) await pool.query("UPDATE show_follows SET seen_through = $3 WHERE user_id = $1 AND season_id = $2", [runner, season, mark]);
      await pool.query("DELETE FROM leagues WHERE id = $1", [nl]);
      await pool.query("DELETE FROM couches WHERE id = $1", [nd]);
    }
  });

  if (tokens.length) await pool.query("DELETE FROM session WHERE token = ANY($1::text[])", [tokens]);
  await pool.end();
  console.log(bad ? `\n${bad} failed` : "\neverything passes");
  process.exitCode = bad ? 1 : 0;
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
