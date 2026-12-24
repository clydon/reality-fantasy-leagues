// Every kind of game started by two checkouts' own code, each on a copy of its own, and what they made laid side by side: the game as it's stored, who's in
// it and how, their follows, the couch's line, its rulebook, what it's linked to, the answer the phone gets and each refusal's words. For a change to how a
// game starts that should change nothing that's made (the reads asked once and side by side, 2026-12-24).
//
//   git worktree add --detach .session-loop/r5/old <before>        (under this checkout, so it finds node_modules)
//   node scripts/dev-test/starts-same.js run --db=restore_<a> --root=.session-loop/r5/old --out=a.json [--shows=4] [--only=shows|sports]
//   node scripts/dev-test/starts-same.js run --db=restore_<b> --out=b.json
//   node scripts/dev-test/starts-same.js diff a.json b.json
//
// As the person on the biggest couch who plays the most: on the shows their couch plays, every game in the gallery (with two computer players, then as they
// are), at your own pace where the season's over; on their sports, every game of the rail, alone and on a week, a call made, changed and taken back, by two
// people. Chance is dealt from a seed. restore_ copies on this machine alone (two of one backup: CREATE DATABASE ... TEMPLATE): it writes games, answers and
// sessions there. Prints counts and paths that differ: nobody's name.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the rest of the test bank */
require("dotenv").config({ path: require("path").join(__dirname, "..", "..", ".env.local"), quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const [cmd, ...files] = process.argv.slice(2).filter((a) => !a.startsWith("--"));

/** Chance from a seed, the same for both runs, dealt anew for each start. */
function deal(seed) {
  let s = seed >>> 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ids by the order they come in, and moments of making gone: two runs' own. */
function plain(x) {
  const ids = new Map();
  const id = (v) => ids.get(v) ?? ids.set(v, `#${ids.size + 1}`).get(v);
  return JSON.parse(
    JSON.stringify(x)
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, id)
      .replace(/\b([a-z]{1,6}_)[a-z0-9]{8,}\b/g, id)
      .replace(/"20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z?"/g, (t) => (Math.abs(Date.parse(t.slice(1, -1)) - Date.now()) < 3600_000 ? '"now"' : t))
      .replace(/:(17\d{11})\b/g, (m, t) => (Math.abs(Number(t) - Date.now()) < 3600_000 ? ':"now"' : m))
  );
}

async function run() {
  const url = new URL(process.env.AUTH_DATABASE_URL);
  if (!/^restore_\w+$/.test(opt("db", "")) || !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("--db=restore_<name>, on this machine");
  url.pathname = `/${opt("db")}`;
  const root = path.resolve(opt("root", path.join(__dirname, "..", "..")));
  const { pool, get, send, cookieOf, load } = require("./route-here").on(url.toString(), root);
  const G = load("src/lib/game/start-gallery/index.js");
  const { railFor } = load("src/lib/server/sports/start.ts");
  const out = {};
  const rows = async (q, p) => (await pool.query(q, p)).rows;
  const [{ couch_id: couch }] = await rows("SELECT couch_id FROM couch_members GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 1");
  const people = await rows("SELECT cm.user_id AS id FROM couch_members cm JOIN league_memberships m ON m.user_id = cm.user_id WHERE cm.couch_id = $1 GROUP BY 1 ORDER BY count(*) DESC, 1 LIMIT 2", [couch]);
  for (const p of people) {
    p.token = crypto.randomBytes(24).toString("base64url");
    await pool.query(`INSERT INTO session (id, token, "userId", "expiresAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, now() + interval '3 hours', now(), now())`, [crypto.randomUUID(), p.token, p.id]);
  }
  const post = async (at, body, who = 0) => {
    const res = await send("POST", at, cookieOf(people[who].token), body);
    return { status: res.status, body: await res.json().catch(() => null) };
  };
  /** What was made, as it stands in the database. */
  const madeOf = async (id) => {
    const [g] = await rows(
      "SELECT l.name, l.state, l.solo, l.couch_id IS NOT NULL AS on_couch, l.rulebook_id, l.group_id IS NOT NULL AS linked, l.deleted_at IS NOT NULL AS gone, (SELECT count(*)::int FROM leagues o WHERE o.group_id = l.group_id) AS beside FROM leagues l WHERE l.id = $1",
      [id]
    );
    return {
      ...g,
      members: await rows("SELECT player_id, role, results_seen_through FROM league_memberships WHERE league_id = $1 ORDER BY user_id", [id]),
      follows: await rows("SELECT f.seen_through, f.keep_up, f.following, f.finished_at IS NOT NULL AS finished FROM show_follows f WHERE (f.user_id, f.season_id) IN (SELECT m.user_id, ss.id FROM league_memberships m JOIN leagues l ON l.id = m.league_id JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason' WHERE l.id = $1) ORDER BY f.user_id", [id]),
      changes: await rows("SELECT kind, tier, episode, text, detail FROM league_changes WHERE league_id = $1 ORDER BY kind, text", [id]),
      answers: await rows("SELECT player_id, question, episode, answer, late, changes FROM game_answers WHERE league_id = $1 ORDER BY 1, 2, 3", [id]),
      applied: (await rows("SELECT count(*)::int AS n FROM league_applied_decisions WHERE league_id = $1", [id]))[0].n,
    };
  };
  let seed = 100;
  const started = async (what, at, body, who) => {
    deal(seed++);
    const r = await post(at, body, who);
    const id = r.body?.leagueId ?? r.body?.game?.leagueId;
    out[what] = plain({ status: r.status, body: r.body, made: id ? await madeOf(id) : null });
    // Gone again, so the next is started on the couch as it was.
    if (id && !/^call/.test(what)) await pool.query("UPDATE leagues SET deleted_at = now() WHERE id = $1", [id]);
    process.stdout.write(r.status === 200 ? "." : "x");
    return r;
  };

  try {
    if (opt("only", "shows") === "shows") {
      const seasons = await rows(
        `SELECT ss.id, count(*) AS n FROM leagues l JOIN shows s ON s.slug = l.settings->>'showId' JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
          WHERE l.couch_id = $1 AND l.deleted_at IS NULL AND s.kind <> 'sport' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT $2`,
        [couch, Number(opt("shows", "4"))]
      );
      for (const [i, s] of seasons.entries()) {
        const page = await (await get(`/api/seasons/${s.id}/start?couch=${couch}&wizard=1`, cookieOf(people[0].token))).json();
        const pg = G.pageFacts(page);
        out[`show ${i + 1}, what can start`] = plain(page);
        for (const b of G.BASES) {
          const next = b.len === "1 episode";
          const spec = G.baseSpec(b, { from: pg.from, to: next ? pg.from : null }, pg);
          if (!spec) continue;
          const body = { spec, name: b.name, tell: false, made: { base: b.id, about: "As it's said.", unchanged: true }, another: true };
          await started(`show ${i + 1}, ${b.id}`, `/api/seasons/${s.id}/start?couch=${couch}`, body);
          await started(`show ${i + 1}, ${b.id}, two computer players`, `/api/seasons/${s.id}/start?couch=${couch}`, { ...body, bots: 2 });
        }
        for (const game of ["survivalPool", "weeklyLineup", "outlast", "questions"]) await started(`show ${i + 1}, by its name: ${game}`, `/api/seasons/${s.id}/start?couch=${couch}`, { game, tell: false });
      }
    }
    if (opt("only", "sports") === "sports") {
      const events = await rows(
        `SELECT DISTINCT ON (e.league) e.league, e.event_id AS event, e.teams->1->>'id' AS home, e.teams->0->>'id' AS away FROM season_events e JOIN show_seasons ss ON ss.id = e.season_id JOIN shows s ON s.id = ss.show_id
          WHERE e.starts_at > now() + interval '3 hours' AND jsonb_array_length(e.teams) = 2 AND EXISTS (SELECT 1 FROM leagues l WHERE l.couch_id = $1 AND l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text)
          ORDER BY e.league, e.starts_at, 2`,
        [couch]
      );
      for (const e of events) {
        const at = `/api/sports/start?couch=${couch}`;
        for (const g of railFor(e.league, 1, false)) await started(`${e.league}, one game, ${g.id}`, at, { league: e.league, team: e.home, games: [e.event], game: g.id, tell: false, another: true });
        for (const g of railFor(e.league, 8, false)) await started(`${e.league}, the season, ${g.id}`, at, { league: e.league, team: e.home, whole: "season", game: g.id, tell: false, another: true, bots: 1 });
        for (const g of railFor(e.league, 8, true)) await started(`${e.league}, this week, ${g.id}`, at, { league: e.league, slate: {}, game: g.id, only: true, tell: false, another: true });
        const call = `/api/sports/call?couch=${couch}`;
        const say = (side) => ({ league: e.league, event: e.event, team: e.home, side });
        await started(`call, ${e.league}, made`, call, say(e.home));
        await started(`call, ${e.league}, changed`, call, say(e.away));
        await started(`call, ${e.league}, a friend's`, call, say(e.home), 1);
        await started(`call, ${e.league}, a side that isn't playing`, call, say("nobody"));
        await started(`call, ${e.league}, taken back`, call, say(null));
        await started(`call, ${e.league}, the last taken back`, call, say(null), 1);
        const read = await (await get(`/api/sports/calls?couch=${couch}&league=${e.league}`, cookieOf(people[0].token))).json();
        out[`${e.league}, the couch's calls`] = plain(read);
      }
    }
  } finally {
    await pool.query("DELETE FROM session WHERE token = ANY($1::text[])", [people.map((p) => p.token)]);
  }
  fs.writeFileSync(opt("out", "starts.json"), JSON.stringify(out));
  const all = Object.values(out);
  console.log(`\n${all.length} asked, ${all.filter((x) => x.made).length} games made`);
  process.exit(0);
}

function diff() {
  const [a, b] = files.map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const paths = (x, y, at = "", got = []) => {
    if (got.length > 5 || JSON.stringify(x) === JSON.stringify(y)) return got;
    if (x && y && typeof x === "object" && typeof y === "object") for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) paths(x[k], y[k], `${at}.${k}`, got);
    else got.push(at);
    return got;
  };
  let off = 0;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const p = paths(a[k], b[k]);
    if (p.length) {
      off++;
      console.log(`differs: ${k}: ${p.join(", ")}`);
    }
  }
  console.log(`${Object.keys(a).length} and ${Object.keys(b).length} asked, ${off} differ`);
  process.exitCode = off ? 1 : 0;
}

if (cmd === "run") run().catch((e) => (console.error(e), process.exit(1)));
else if (cmd === "diff" && files.length === 2) diff();
else console.error("run or diff");
