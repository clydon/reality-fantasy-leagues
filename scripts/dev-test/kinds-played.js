// Dev-only: games as Start a game makes them today, part way through, for looking at their pages, the Games tab and your moves with two, six or twelve people: on a season every-show-world.js
// made (`on`), each kind asked for, each size, started at Episode 2 and played by everybody up to where its season has got to. What each person picks is anybody's guess (seeded), and alex
// hasn't made the next episode's yet, so their game asks for it.
//
//   AUTH_DATABASE_URL=.../restore_small_... node scripts/dev-test/kinds-played.js up --on=survivor,challenge --kinds=picks,coop --people=2,6,12
//     --from=next    not played yet: it starts with the next episode, and nobody's in a place
//     --from=last    begun on the last episode that's been; with --nobody, nobody has made a pick, so it's begun and nothing's counted
//     --lives=9      All together with that many
//     --forgets=2    alex, and every other one after, left the last two episodes that have been (a guess goes in for them where the game guesses)
//   node scripts/dev-test/kinds-played.js down
//
// zt rows only: leagues called zt-es-kp-*, and the people past the couch's own four (zt_es_p5 ... zt_es_p12); a local database only. Sign in as zt_es_alex (zt-pass-12345).
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
require("dotenv").config({ path: ".env.local", quiet: true });
const crypto = require("crypto");
const fs = require("fs");
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const C = require("../../src/lib/game/start-gallery/index.js");
const G = require("../../src/lib/game/game-spec/index.js");

const DB = process.env.AUTH_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const FOUR = ["alex", "riley", "jordan", "sam"];
const MORE = ["Christopher", "Priya", "Jo", "Maximilian", "Dana", "Theo", "Nina", "Omar"];
const text = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const some = (a, n) => { const b = [...a], out = []; while (b.length && out.length < n) out.push(b.splice(Math.floor(rnd() * b.length), 1)[0]); return out; };

async function down(pool) {
  await pool.query("DELETE FROM leagues WHERE slug LIKE 'zt-es-kp-%'");
  await pool.query(`DELETE FROM "user" WHERE username ~ '^zt_es_p[0-9]+$'`);
}

/** The first `n` people: the couch's four, then more made for this. */
async function people(pool, n, couch, season, through) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const username = i < 4 ? `zt_es_${FOUR[i]}` : `zt_es_p${i + 1}`, name = i < 4 ? FOUR[i][0].toUpperCase() + FOUR[i].slice(1) : MORE[i - 4];
    let row = (await pool.query(`SELECT id FROM "user" WHERE username = $1`, [username])).rows[0];
    if (!row) row = (await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now()) RETURNING id`, [text(), name, `${username}@example.invalid`, username])).rows[0];
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING", [couch, row.id]);
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [row.id, season, through]);
    out.push({ id: row.id, name, seen: (await pool.query("SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2", [row.id, season])).rows[0]?.seen_through ?? through });
  }
  return out;
}

async function up(pool, app) {
  const { syncSeasonLeagues } = app.load("src/lib/server/season-decisions.ts");
  const { contextOf } = app.load("src/lib/game/question-choices.ts");
  const { oftenOn } = app.load("src/lib/server/show-often.ts");
  const answers = app.load("src/lib/server/answers.ts");
  const world = JSON.parse(fs.readFileSync(".ui-atlas/every-show/world.json", "utf8"));
  for (const key of arg("on", "survivor").split(",")) {
    const w = world[key].on, next = w.through + 1, from = { next, last: w.through }[arg("from", "")] ?? 2, nobody = process.argv.includes("--nobody");
    const had = (await pool.query("SELECT state FROM leagues WHERE id = $1", [w.leagues.lineup])).rows[0].state;
    const cast = (await pool.query("SELECT id, name, tribe_name, photo_url, goes_by FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [w.seasonId])).rows;
    const book = await answers.questionBook(w.seasonId, null, w.through);
    for (const n of arg("people", "6").split(",").map(Number)) {
      const who = await people(pool, n, w.couchId, w.seasonId, w.through);
      const ctx = { ...contextOf(book), often: await oftenOn(w.seasonId, w.through) };
      const pg = C.pageFacts({ ctx: { ...ctx, show: w.name, couch: n }, pack: { cast: cast.map((c) => ({ id: c.id, name: c.name })), stillIn: cast.length, episodes: { aired: from - 1, next: { number: from }, total: w.episodes } } });
      for (const kind of arg("kinds", "picks").split(",")) {
        const base = C.baseById(kind), spec = C.baseSpec(base, { from, to: null }, pg);
        if (kind === "coop" && arg("lives", "")) spec.score.lives = Number(arg("lives"));
        const st = S.defaultState();
        st.players = [];
        st.draftOrder = [];
        for (const p of who) S.addPlayer(st, p.name);
        Object.assign(st.settings, { ...had.settings, game: undefined, leagueTypeId: G.madeAs(G.typeOf(spec)), ownershipMode: spec.get?.own ?? "shared", startsAtEpisode: from });
        S.applyCastImport(st, { tribes: [...new Set(cast.map((c) => c.tribe_name).filter(Boolean))].map((name) => ({ name })), castaways: cast.map((c) => ({ id: c.id, name: c.name, photoUrl: c.photo_url, tribeName: c.tribe_name, goesBy: c.goes_by })) });
        const wrong = S.setGame(st, JSON.parse(JSON.stringify(spec)), { ctx });
        if (wrong.length) { console.log(`${key} ${kind} ${n}: not here, ${wrong[0].problem}`); continue; }
        const pid = (i) => st.players[i].id, each = Math.min(spec.get?.each ?? 0, 9);
        if (["draft", "deal", "auction"].includes(spec.get?.by) || each > 1) {
          const mix = some(st.castaways, 99);
          st.players.forEach((p, i) => { for (let j = 0; j < each; j++) { const c = mix[(i + j * n) % mix.length]; if (!c.ownerIds?.includes(p.id)) (c.ownerIds ??= []).push(p.id); } });
          Object.assign(st, { draftForceStarted: true, draftPicksMade: 99, blindDraft: { lockedPlayerIds: [], revealedAt: null } });
        }
        const slug = `zt-es-kp-${key}-${kind}-${n}${from === next ? "-new" : ""}${nobody ? "-none" : ""}`;
        await pool.query("DELETE FROM leagues WHERE slug = $1", [slug]);
        const state = S.migrateLeagueState(st);
        const league = (await pool.query("INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [base.name, slug, text().slice(0, 6).toUpperCase(), JSON.stringify(state), who[0].id, w.couchId])).rows[0].id;
        const on = await require("../../db/rulebooks.js").syncLeagueRulebook(pool, league, state.settings, { on: true });
        if (!on.written) console.log(`${slug}: not on its rulebook, ${on.reason ?? on.mismatch}`);
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [league, JSON.stringify(state)]);
        for (const [i, p] of who.entries()) await pool.query("INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)", [league, p.id, pid(i), i ? "member" : "commissioner", p.seen]);
        for (const r of await syncSeasonLeagues(w.seasonId, null, { quiet: true })) if (r.leagueId === league && (r.error || r.skipped?.length)) console.log(`${slug}: ${r.error ?? JSON.stringify(r.skipped).slice(0, 300)}`);

        // Everybody's moves, as they'd have made them: from who was still in going into each episode.
        const now = (await pool.query("SELECT state FROM leagues WHERE id = $1", [league])).rows[0].state;
        S.ensureEpisodeNumber(now, next, false);
        // (What went in for everybody as the results did is a guess: each has theirs below, and only whoever forgot keeps one.)
        const left = (i, e) => nobody || (i % 2 === 0 && e < next && e >= next - Number(arg("forgets", "0")));
        for (const ep of now.episodes) if (ep.picks) ep.picks = ep.picks.filter((k) => !k.guessed || left(st.players.findIndex((p) => p.id === k.playerId), ep.number));
        const outAt = new Map(now.episodes.flatMap((e) => (e.events ?? []).filter((x) => !x.type || x.type === "elimination").map((x) => [x.castawayId, e.number])));
        for (let e = from; e <= next && !nobody; e++) {
          const here = now.castaways.filter((c) => (outAt.get(c.id) ?? 99) >= e).map((c) => c.id), ep = now.episodes.find((x) => x.number === e);
          for (const [i] of who.entries()) {
            if ((e === next && (i === 0 || i % 3 === 2)) || left(i, e)) continue;
            if (spec.get?.by === "pick") {
              const used = new Set(spec.get.repeat === "never" || spec.get.repeat === "cycle" ? now.episodes.filter((x) => x.number < e).flatMap((x) => (x.picks ?? []).filter((k) => k.playerId === pid(i)).flatMap((k) => [k.castawayId, ...(k.more ?? [])])) : []);
              const free = here.filter((c) => !used.has(c));
              // (Written as it's kept: the app takes no pick for an episode that's over.)
              const [first, ...more] = some(free.length ? free : here, spec.get.each ?? 1);
              (ep.picks ??= []).push({ playerId: pid(i), castawayId: first, ...(more.length ? { more } : {}) });
            }
            for (const q of S.AnswerLogic.questions(now).filter((x) => x.asked === "each" && ["person", "group", "confidence", "yesNo"].includes(x.answer) && S.AnswerLogic.opensAt(now, x, e))) {
              const said = q.answer === "group" ? some([...new Set(now.castaways.filter((c) => here.includes(c.id) && c.tribeId).map((c) => c.tribeId))], 1)[0] : q.answer === "yesNo" ? some(["yes", "no"], 1)[0] : q.pick > 1 ? some(here, q.pick) : some(here, 1)[0];
              const a = q.wager !== undefined ? { answer: said, stake: 10 * (1 + Math.floor(rnd() * 6)) } : said;
              await pool.query("INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, late, changes) VALUES ($1, $2, $3, $4, $5::jsonb, $6, 0, 0) ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = EXCLUDED.answer, answered_by = EXCLUDED.answered_by, guessed = false", [league, pid(i), q.id, e, JSON.stringify(a), who[i].id]);
            }
          }
        }
        await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [league, JSON.stringify(now)]);
        console.log(`${key} ${kind} ${n}: ${league}`);
      }
    }
  }
}

(async () => {
  const pool = new Pool({ connectionString: DB });
  if (process.argv[2] === "down") { await down(pool); await pool.end(); return console.log("down"); }
  if (process.argv[2] !== "up") throw new Error("up or down");
  const app = require("./in-process").app({ whole: true });
  try { await up(pool, app); } finally { await app.settled(1500); await pool.end(); await app.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
