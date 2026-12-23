// Dev-only world: a tennis bracket on the zt_nd couch (lane 6 part 24, S8: the catalog's `bracket` module; tools/game-types/catalog.cjs).
// The recorded 2026 US Open's men's singles (tests/fixtures/espn/atp-189-2026.json: its 128-player main draw, qualifying left out)
// served as a stand-in ESPN's board (fake-espn.js `boards`, by the x-gys-sports header: the real ESPN is never asked) under a ZT tour
// ("tennis/zt-atp": tennis's reader, sportOf's stand-in league), its dates moved so the draw's state is the phase's:
//   before   the draw out, its first match in 3 hours, nothing played (the brackets are made then, in every phase)
//   today    (the default) rounds 1 to 3 played, the round of 16 on: 3 of its 8 done, one on now (in its 2nd set, begun 40 minutes
//            ago), 4 later today; the quarterfinals not listed yet
//   over     every round played, the final 2 days ago
// One season of one event (the ZT Tennis Tour's US Open: its episode 1 the event), its people the draw's 128 (season_cast by
// ESPN's id, ESPN's headshots by URL: real pictures, local only, never committed), and the tennis default `bracket` game
// (src/lib/sports/defaults/tennis.json specs.bracket: every round's winners of the men's singles, doubling a round) started by
// alex through the real route (POST /api/seasons/<id>/start), riley, jordan and sam joining by its code, everyone's bracket saved
// through the answers route before the first match. The brackets are made from the real results, each person right on a match
// with their own odds (alex 0.8, riley 0.6, jordan 0.7, sam 0.5) and otherwise taking the other side, every round from their own
// picks before it in the draw's order, so champions differ: some still in, some out early.
//
//   node scripts/dev-test/tennis-bracket-world.js up [--phase=before|today|over] [--shown=alex,...] [--out=.ui-atlas/tennis-bracket/world.json]
//        --shown: these people show the event (POST /api/sports/shown, as their Show the score does); everyone else holds it (the
//        shield's default). Leaves the stand-in running until Ctrl+C (the browser's requests carry its x-gys-sports header: the
//        file says it).
//   node scripts/dev-test/tennis-bracket-world.js down       the tennis rows and the football stand-in's (new-fixture's couch stays)
//   const tb = require("./tennis-bracket-world"); const w = await tb.up(pool, { phase }); ... await w.down();
//
// Built on pickem-week-world.js (new-fixture's zt_nd couch; its football week too, untouched here). Needs the app (BASE, the lane's
// dev server) and the local database; zt rows only; refuses a non-local database. One check at a time on the zt_nd couch. Sign in
// as zt_nd_<who>, password zt-pass-12345.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const Ways = require("./game-ways");
const pw = require("./pickem-week-world");
const rp = require("./real-pictures");
const world = require("./check-sports-couch");

const DB = process.env.AUTH_DATABASE_URL || "";
const LG = "tennis/zt-atp";
const EVENT = "189-2026";
const PEOPLE = ["alex", "riley", "jordan", "sam"];
const ODDS = { alex: 0.8, riley: 0.6, jordan: 0.7, sam: 0.5 };
const PHASES = ["before", "today", "over"];
const MIN = 60_000;
const HR = 60 * MIN;

/** A stable 0..1 from a string (each person's luck on a match). */
function luck(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/** The men's singles main draw as played: each match with its round's distance from the final (7 the first round), its two
 *  athletes, its winner and the two matches that fed it (the draw's tree, from who played whom). */
function drawTree() {
  const rec = require("../../tests/fixtures/espn/atp-189-2026.json");
  const g = rec.board.groupings.find((x) => x.grouping.slug === "mens-singles");
  const main = g.competitions.filter((c) => Number(c.round.id) >= 1 && Number(c.round.id) <= 7);
  const node = (c) => ({ c, k: 8 - Number(c.round.id), sides: c.competitors.map((x) => x.id), winner: c.competitors.find((x) => x.winner)?.id ?? null, from: [] });
  const nodes = main.map(node);
  const byRound = (k) => nodes.filter((n) => n.k === k);
  for (let k = 6; k >= 1; k--)
    for (const n of byRound(k)) n.from = n.sides.map((id) => byRound(k + 1).find((m) => m.winner === id) ?? null);
  const final = byRound(1)[0];
  // The draw's order: the tree read left to right from the final.
  const order = [];
  const walk = (n) => {
    if (!n) return;
    if (n.k === 7) order.push(n);
    else n.from.forEach(walk);
  };
  walk(final);
  const ranked = {};
  for (const c of main) for (const x of c.competitors) if (x.curatedRank?.current) ranked[x.id] = x.curatedRank.current;
  const names = {};
  for (const c of main) for (const x of c.competitors) names[x.id] = { name: x.athlete.displayName, flag: x.athlete.flag?.alt ?? null };
  return { rec, g, nodes, final, first: order, ranked, names };
}

/** Who a person has winning it all, so the views show champions alive and out: alex the real champion, sam the runner-up, jordan
 *  a quarterfinalist who loses there, riley the top seed out in round 3 (or before). */
function championOf(who, t) {
  const final = t.final;
  const qf = t.nodes.filter((n) => n.k === 3).sort((a, b) => a.c.id.localeCompare(b.c.id));
  const loser = (n) => n.sides.find((x) => x !== n.winner);
  if (who === "alex") return final.winner;
  if (who === "sam") return loser(final);
  if (who === "jordan") return loser(qf.find((n) => n.sides.every((x) => x !== final.winner && x !== loser(final))) ?? qf[0]);
  const early = t.nodes.filter((n) => n.k >= 5).map(loser).sort((a, b) => (t.ranked[a] ?? 99) - (t.ranked[b] ?? 99));
  return early[0];
}

/** A person's bracket: each round's winners by its distance from the final, in the draw's order, from their own picks. */
function bracketFor(who, t) {
  const pick = new Map();
  const champ = championOf(who, t);
  const at = (n) => {
    if (pick.has(n)) return pick.get(n);
    const sides = n.k === 7 ? n.sides : n.from.map(at);
    // Their champion wins every match they're in; otherwise right with their odds when the real winner is one of theirs here, else
    // the better seeded of their two.
    if (sides.includes(champ)) {
      pick.set(n, champ);
      return champ;
    }
    const real = sides.includes(n.winner) ? n.winner : null;
    const other = sides.find((x) => x !== real) ?? sides[0];
    const seed = (id) => t.ranked[id] ?? 99;
    const p = real && luck(`${who}:${n.c.id}`) < ODDS[who] ? real : real ? other : seed(sides[0]) <= seed(sides[1]) ? sides[0] : sides[1];
    pick.set(n, p);
    return p;
  };
  at(t.final);
  const out = {};
  const walk = (n) => {
    if (!n) return;
    if (n.k < 7) n.from.forEach(walk);
    (out[n.k] = out[n.k] || []).push(pick.get(n));
  };
  walk(t.final);
  return out;
}

/** The board as ESPN would answer it in a phase, its dates moved by `shift` ms: matches past `cut` to come (no score), the
 *  rounds after it not listed. */
function boardFor(t, phase, shift) {
  const at = (iso) => new Date(Date.parse(iso) + shift).toISOString().replace(/:\d\d\.\d{3}Z$/, "Z");
  const pre = (c) => ({ ...c, status: { period: 0, type: { state: "pre", name: "STATUS_SCHEDULED", completed: false } }, notes: [], competitors: c.competitors.map(({ winner, linescores, ...x }) => x) });
  const r16 = t.nodes.filter((n) => n.k === 4).sort((a, b) => Date.parse(a.c.date) - Date.parse(b.c.date));
  const competitions = [];
  for (const n of t.nodes) {
    let c = { ...n.c, date: at(n.c.date) };
    if (phase === "before") {
      if (n.k !== 7) continue;
      c = pre(c);
    } else if (phase === "today") {
      if (n.k < 4) continue;
      if (n.k === 4) {
        const i = r16.indexOf(n);
        if (i === 3) {
          // On now: its 1st set done, the 2nd under way.
          const ls = (x) => (x.linescores ?? []).slice(0, 2).map((s, j) => (j === 1 ? { value: Math.min(s.value, 3) } : s));
          c = { ...c, status: { period: 2, type: { state: "in", name: "STATUS_IN_PROGRESS", completed: false } }, notes: [], competitors: c.competitors.map(({ winner, ...x }) => ({ ...x, linescores: ls(x) })) };
        } else if (i > 3) c = pre(c);
      }
    }
    competitions.push(c);
  }
  const b = t.rec.board;
  return {
    id: EVENT,
    name: b.name,
    date: at(b.date),
    endDate: at(b.endDate),
    major: true,
    groupings: [{ grouping: t.g.grouping, competitions }],
  };
}

async function cleanup(pool) {
  const { rows: shows } = await pool.query("SELECT id, slug FROM shows WHERE sports_league LIKE $1", [`%:${LG}`]);
  if (shows.length) {
    await pool.query("DELETE FROM leagues WHERE state->'settings'->>'showId' = ANY($1::text[])", [shows.map((s) => s.slug)]);
    await pool.query("DELETE FROM season_events WHERE league = $1", [LG]);
    await pool.query("DELETE FROM shows WHERE id = ANY($1::uuid[])", [shows.map((s) => s.id)]);
  }
  for (const tb of ["sports_events", "sports_shown", "sports_links", "sports_watching", "chat_messages", "league_chat_reads"])
    await pool.query(`DELETE FROM ${tb} WHERE ${tb === "chat_messages" ? "sports_league" : "league"} = $1`, [LG]).catch(() => {});
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");
}

async function up(pool, o = {}) {
  const phase = o.phase ?? "today";
  if (!PHASES.includes(phase)) throw new Error(`--phase is one of ${PHASES.join(", ")}`);
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("tennis-bracket-world runs against a local database only");
  await cleanup(pool);
  const w = await pw.up(pool, { pictures: rp.load, fixture: true });
  const notes = [];
  const t = drawTree();
  const r16 = t.nodes.filter((n) => n.k === 4).sort((a, b) => Date.parse(a.c.date) - Date.parse(b.c.date));
  const firstAt = Math.min(...t.first.map((n) => Date.parse(n.c.date)));
  // The phase's clock: `before` the first match in 3 hours; `today` the round of 16's 4th match begun 40 minutes ago; `over` the
  // final 2 days ago. The brackets are always made with the draw `before`.
  const shiftOf = (p) => (p === "before" ? Date.now() + 3 * HR - firstAt : p === "today" ? Date.now() - 40 * MIN - Date.parse(r16[3].c.date) : Date.now() - 2 * 24 * HR - Date.parse(t.final.c.date));
  w.espn.boards[LG] = { [EVENT]: boardFor(t, "before", shiftOf("before")) };

  // The tour's show, its season of one event, the draw's people.
  const { pool: appPool } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } })("../../src/lib/server/db.ts");
  const { leagueShow } = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } })("../../src/lib/server/sports/matchup.ts");
  const showId = await leagueShow(appPool, "espn", LG, "", null, { name: "ZT Tennis Tour", short: "ZTT" });
  const startsAt = new Date(firstAt + shiftOf("before"));
  const one = async (q, a) => (await pool.query(q, a)).rows[0];
  const seasonId = (await one(`INSERT INTO show_seasons (show_id, season_number, episode_count, name) VALUES ($1, 2026, 1, 'US Open') RETURNING id`, [showId])).id;
  await pool.query(`INSERT INTO season_episodes (season_id, number, air_at, title) VALUES ($1, 1, $2, 'US Open')`, [seasonId, startsAt]);
  await pool.query(`INSERT INTO season_events (season_id, episode, provider, league, event_id, name, starts_at) VALUES ($1, 1, 'espn', $2, $3, 'US Open', $4)`, [seasonId, LG, EVENT, startsAt]);
  await pool.query(`INSERT INTO sports_links (season_id, provider, league, linked, checked_at, next_at) VALUES ($1, 'espn', $2, 1, now(), now() + interval '30 days')`, [seasonId, LG]);
  const ids = Object.keys(t.names).filter((id) => t.first.some((n) => n.sides.includes(id)));
  for (const [i, id] of ids.entries())
    await pool.query(
      `INSERT INTO season_cast (season_id, name, role, provider_ids, photo_url, sort_order, props) VALUES ($1, $2, 'MS', $3, $4, $5, $6)`,
      [seasonId, t.names[id].name, JSON.stringify({ espn: id }), `https://a.espncdn.com/i/headshots/tennis/players/full/${id}.png`, i, JSON.stringify(t.names[id].flag ? { country: t.names[id].flag } : {})]
    );
  for (const who of PEOPLE)
    await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through) SELECT id, $2, 0 FROM "user" WHERE username = $1 ON CONFLICT DO NOTHING`, [`zt_nd_${who}`, seasonId]);

  // alex's bracket game, the tennis default's, everyone in and their brackets saved before the first match.
  const spec = require("../../src/lib/sports/defaults/tennis.json").specs.bracket.spec;
  const started = await (await w.call("alex")).call("POST", `/api/seasons/${seasonId}/start?couch=${w.couch}`, { spec: { ...spec, span: { from: 1, to: 1 } }, tell: false });
  if (started.status !== 200) throw new Error(`the bracket didn't start: ${started.status} ${JSON.stringify(started.body).slice(0, 300)}`);
  const leagueId = started.body.leagueId ?? started.body.id;
  const { rows: codes } = await pool.query("SELECT join_code FROM leagues WHERE id = $1", [leagueId]);
  for (const who of PEOPLE.slice(1)) {
    const j = await Ways.join((await w.call(who)), { code: codes[0].join_code });
    if (j.status !== 200) notes.push(`${who} didn't join: ${j.status} ${JSON.stringify(j.body).slice(0, 160)}`);
  }
  const url = `/api/seasons/${seasonId}/answers?league=${leagueId}`;
  const brackets = {};
  for (const who of PEOPLE) {
    const me = await w.call(who);
    const q = (await me.call("GET", url)).body.questions?.find((x) => x.answer === "bracket");
    if (!q?.draw) {
      notes.push(`no bracket with a draw for ${who}`);
      continue;
    }
    const face = new Map(q.draw.entrants.map((e) => [e.name, e.id]));
    const mine = bracketFor(who, t);
    const value = Object.fromEntries(Object.entries(mine).map(([k, list]) => [k, list.map((id) => face.get(t.names[id].name)).filter(Boolean)]));
    const a = await me.call("POST", url, { answers: { [q.id]: value } });
    if (a.status !== 200) notes.push(`${who}'s bracket didn't save: ${a.status} ${JSON.stringify(a.body).slice(0, 200)}`);
    brackets[who] = { champion: t.names[mine[1][0]].name };
  }

  // The phase's clock: the board, the event's start, the stand-in's cache.
  const shift = shiftOf(phase);
  w.espn.boards[LG] = { [EVENT]: boardFor(t, phase, shift) };
  const moved = new Date(firstAt + shift);
  await pool.query("UPDATE season_events SET starts_at = $2 WHERE league = $1", [LG, moved]);
  await pool.query("UPDATE season_episodes SET air_at = $2 WHERE season_id = $1", [seasonId, moved]);
  await pool.query("DELETE FROM sports_cache WHERE key LIKE 'zt-standin:%'");

  // Over: the event kept final as the hourly job keeps it (finals.ts saveFinals through the stand-in), so its final push can be told.
  if (phase === "over") {
    const J = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
    const { sportsProviders } = J("../../src/lib/server/sports/index.ts");
    const { saveFinals } = J("../../src/lib/server/sports/finals.ts");
    await pool.query("INSERT INTO sports_events (provider, league, event_id, starts_at, state, final, final_at) VALUES ('espn', $1, $2, $3, 'post', true, now()) ON CONFLICT DO NOTHING", [LG, EVENT, moved]).catch((e) => notes.push(`the event's row: ${e.message}`));
    const f = await saveFinals({ providers: sportsProviders({ base: w.espn.url }), only: [{ provider: "espn", league: LG, event: EVENT }] });
    if (f.errors.length) notes.push(`finals: ${f.errors.join("; ")}`);
    const { rows: kept } = await pool.query("SELECT final FROM sports_events WHERE league = $1 AND event_id = $2", [LG, EVENT]);
    if (!kept[0]?.final) notes.push("the event wasn't kept final");
  }

  for (const who of o.shown ?? []) {
    const r = await (await w.call(who)).call("POST", "/api/sports/shown", { league: LG, event: EVENT });
    if (r.status !== 200) notes.push(`${who} didn't show the event: ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
  }

  const down = w.down;
  return {
    ...w,
    phase,
    league: LG,
    event: EVENT,
    seasonId,
    leagueId,
    brackets,
    notes,
    formPath: `/show/${seasonId}/game/${leagueId}`,
    async down({ keep = false } = {}) {
      if (!keep) await cleanup(pool);
      await down({ keep });
    },
  };
}

module.exports = { up, cleanup, drawTree, bracketFor, championOf, boardFor, LG, EVENT };

if (require.main === module) {
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: DB });
  const args = process.argv.slice(2);
  const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
  (async () => {
    if (args[0] === "down") {
      await cleanup(pool);
      await rp.down(pool);
      await world.cleanup(pool);
      await pool.end();
      return;
    }
    const w = await up(pool, { phase: arg("phase", "today"), shown: arg("shown", "").split(",").filter(Boolean) });
    const out = arg("out", path.join(".ui-atlas", "tennis-bracket", "world.json"));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const info = { at: new Date().toISOString(), phase: w.phase, headers: w.headers, couch: w.couch, seasonId: w.seasonId, leagueId: w.leagueId, page: w.formPath, games: { bracket: { leagueId: w.leagueId, seasonId: w.seasonId, name: "US Open bracket" } }, brackets: w.brackets, people: Object.fromEntries(PEOPLE.map((p) => [p, `zt_nd_${p}`])), password: "zt-pass-12345", notes: w.notes };
    fs.writeFileSync(out, JSON.stringify(info, null, 2));
    console.log(JSON.stringify(info, null, 2));
    console.log(`Up (${out}). Ctrl+C ends the stand-in (rows stay until \`down\`).`);
  })().catch(async (e) => {
    console.error(e);
    await pool.end();
    process.exit(1);
  });
}
