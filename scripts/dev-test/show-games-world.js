/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS, like the other scripts */
// Dev-only: the couches a show's Games tab has to work for (docs/design-round/show-games-tab-spec.md), each a made-up one on the real app, its reader always
// zt_nd_jordan ("You" on her own phone):
//   friends  Survivor 51, three friends, three games together, results through Ep 5: Riley, and Sam (zt_nd_alex), who's an episode behind; Casey on the
//            couch and in none of them. She leads Lineup League, Riley Pool Party, Sam Couch Cup.
//            Wednesday 23 December 2026, 7:10 PM, Ep 6 at 8: her pool's pick isn't in and her lineup is one short (forgetful-world.js's `two`)
//   over     the same three when the season's finished and all three have seen it
//   alone    The Traitors, eight out and she's seen three: ten games, every one hers and the bots'. Riley's on the couch, has seen all eight and plays none
//   bots     the same ten, one of them with Riley in it
//   alone1   The Challenge, results through Ep 4: one game, hers and the bots'
//   one      The Challenge, the same: one game, Riley and her
//   none     The Challenge, the same: the three of them watch it and nobody has started a game
// Their games have the long names people give them (18 to 24 letters, a word of 11), and each show its own people.
//
//   node scripts/dev-test/show-games-world.js up --couch=friends        writes .ui-atlas/show-games/world.json and clock.json
//   node scripts/dev-test/show-games-world.js down
//   TRY_CLOCK=.ui-atlas/show-games/clock.json bash scripts/server/try-release.sh up <package> 3155      the app on that clock
//
// Made from forgetful-world.js and game-types-world.js on the zt_nd couch: one at a time, local database and zt rows only, `down` takes it all. The shows'
// pictures are fetched once from TMDB's image address into public/test-art/ (ignored: never in git). A show that isn't Survivor has the front page's own
// cast for it (public/landing/), cropped close where there's a public/test-art/<tag>-<file> of it. What happens to them is the fixture's, made up.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");
const Sim = require("./sim-clock");
Sim.install();
const { Pool } = require("pg");
const S = require("../../src/lib/game/state-logic.js");
const DIR = path.join(".ui-atlas", "show-games");
const CLOCK = path.join(DIR, "clock.json");
const TEN = ["W1", "W2", "W3", "W4", "W6", "W7", "W8", "W10", "W12", "W13"];
const THREE = ["W1", "W2", "W3"];
// Who they are on screen: the league tab's own made-up people. Sam plays the seat the fixture calls alex.
const LOOKS = { jordan: ["Jo", "tiger", "#5089c9"], riley: ["Riley", "panda", "#f2804b"], alex: ["Sam", "frog", "#e86f9a"], casey: ["Casey", "rabbit", "#a76bb0"] };
const ART = {
  Survivor: ["F65oQ5bSG9YLxAE7PG1qOmuF1H", "5tgxUQXBH8ambV5ky77oKtGqvWy"],
  "The Traitors": ["w2lgOXcVF9qDhHqPo0Q1USjdLv7", "gct6WyjPGSsp4m7Brg8jqxIvrS6"],
  "The Challenge": ["gHglz5TlLvHyP4Y680ofcoM8uFc", "kaolHDM9XOnvTTZi9FBLhPS35s3"],
};
/** What people call their games. */
const NAMES = { W1: "Weekly Fantasy Lineup", W2: "Avoid Elimination Streak", W3: "Last Survivor Standing", W4: "Head-to-Head Rivalry", W6: "Pick Two Every Episode", W7: "Nine Lives Survival Pool", W8: "Banishment Predictions", W10: "Weekly Round Table Calls", W12: "Castle Betting Pool", W13: "Confidence Power Ranking" };
const CALLED = { "The Traitors": { W1: "Castle Fantasy League", W3: "Last Player Standing" }, "The Challenge": { W1: "Challenge Fantasy League" } };
/** A show's own cast: public/landing's folder, its crops' tag, and whoever's left out (a name too like another's, or one a file can't spell). */
const CASTS = { "The Traitors": ["the-traitors-us-5", "tr", ["abby-lee"]], "The Challenge": ["the-challenge-37", "ch", ["ct-tamburello", "big-t-fazakerley", "nany-gonza-lez"]] };
const TRAITORS = { show: "The Traitors", season: 5, keep: TEN, at: "2026-12-24T10:00:00-05:00", premiere: "2026-11-04", through: 8, bots: true, ownPace: true, seen: { jordan: 3, riley: 8 } };
const CHALLENGE = { show: "The Challenge", season: 37, keep: ["W1"], at: "2026-12-24T10:00:00-05:00", premiere: "2026-12-02", through: 4, seen: { jordan: 4, riley: 4 } };
const COUCHES = {
  friends: { show: "Survivor", season: 51, keep: THREE, seen: { jordan: 5, riley: 5, alex: 4, casey: 5 } },
  over: { show: "Survivor", season: 51, keep: THREE, at: "2026-12-24T10:00:00-05:00", premiere: "2026-09-23", state: "end", seen: { jordan: 13, riley: 13, alex: 13, casey: 13 } },
  alone: TRAITORS,
  bots: { ...TRAITORS, with: { W3: ["jordan", "riley"] } },
  alone1: { ...CHALLENGE, bots: true },
  one: { ...CHALLENGE, without: ["alex", "casey"] },
  none: { ...CHALLENGE, keep: [], without: ["casey"], seen: { jordan: 4, riley: 4, alex: 3 } },
};

async function edit(pool, id, fn) {
  const { rows } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
  const s = S.migrateLeagueState(rows[0].state);
  const out = fn(s) ?? s;
  await pool.query("UPDATE leagues SET state = $2, updated_at = now() WHERE id = $1", [id, JSON.stringify(out)]);
}

/** A show's poster and backdrop, fetched once. */
async function art(show) {
  const dir = path.join(__dirname, "..", "..", "public", "test-art");
  fs.mkdirSync(dir, { recursive: true });
  const out = [];
  for (const [i, key] of ART[show].entries()) {
    const file = path.join(dir, `${key}.jpg`);
    if (!fs.existsSync(file)) {
      const r = await fetch(`https://image.tmdb.org/t/p/${i ? "w1280" : "w500"}/${key}.jpg`);
      if (!r.ok) throw new Error(`${show}'s picture: ${r.status}`);
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    }
    out.push(`/test-art/${key}.jpg`);
  }
  return out;
}

/** The show's own people where the fixture has Survivor's castaways, in the same order: nobody from one show turns up in another. */
async function itsCast(pool, w, show) {
  if (!CASTS[show]) return;
  const [dir, tag, left] = CASTS[show];
  const pub = path.join(__dirname, "..", "..", "public");
  const files = fs.readdirSync(path.join(pub, "landing", dir)).filter((f) => f.endsWith(".jpg") && !left.includes(f.slice(0, -4)));
  const named = files.map((f) => ({ name: f.slice(0, -4).split("-").map((x) => x[0].toUpperCase() + x.slice(1)).join(" "), photo: fs.existsSync(path.join(pub, "test-art", `${tag}-${f}`)) ? `/test-art/${tag}-${f}` : `/landing/${dir}/${f}` }));
  const { rows } = await pool.query("SELECT id, name FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [w.seasonId]);
  const to = new Map(rows.map((c, i) => [c.name, named[i % named.length]]));
  for (const c of rows) await pool.query("UPDATE season_cast SET name = $2, photo_url = $3, tribe_name = NULL WHERE id = $1", [c.id, to.get(c.name).name, to.get(c.name).photo]);
  for (const [was, now] of to) await pool.query("UPDATE season_decisions SET castaway_name = $3 WHERE season_id = $1 AND castaway_name = $2", [w.seasonId, was, now.name]);
  for (const id of Object.values(w.leagues))
    await edit(pool, id, (s) => {
      for (const c of s.castaways) if (to.has(c.name)) Object.assign(c, { photoUrl: to.get(c.name).photo, name: to.get(c.name).name });
    });
}

/** Somebody gone from every game, and off the couch: the ones left play on as they did. */
async function cut(pool, w, uid, who) {
  const { without } = require("./more-people");
  for (const id of Object.values(w.leagues)) {
    const { rows } = await pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [id, uid[who]]);
    if (!rows[0]) continue;
    const gone = new Set([rows[0].player_id]);
    await edit(pool, id, (s) => {
      const out = without({ ...s, players: [] }, gone);
      out.players = s.players.filter((p) => !gone.has(p.id));
      if (Array.isArray(out.draftLog)) out.draftLog.forEach((e, i) => (e.n = i + 1));
      if (s.draftPicksMade) out.draftPicksMade = out.draftLog?.length || s.draftPicksMade;
      return out;
    });
    await pool.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2", [id, rows[0].player_id]);
    await pool.query("DELETE FROM league_memberships WHERE league_id = $1 AND user_id = $2", [id, uid[who]]);
  }
  await pool.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [w.couchId, uid[who]]);
}

/** Sam a little worse than the fixture has him, so nobody's level: one starter in Ep 4's lineup, and Ep 3's pick is who went home. */
async function apart(pool, w) {
  const seat = (s) => s.players.find((p) => p.name === "Sam").id;
  if (w.leagues.W1) await edit(pool, w.leagues.W1, (s) => {
    const ep = s.episodes.find((e) => e.number === 4);
    ep.lineups[seat(s)] = ep.lineups[seat(s)].slice(-1);
  });
  if (w.leagues.W2) await edit(pool, w.leagues.W2, (s) => {
    const ep = s.episodes.find((e) => e.number === 3);
    ep.picks.find((p) => p.playerId === seat(s)).castawayId = s.castaways.find((c) => c.exitEpisodeId === ep.id).id;
  });
}

/** In these games everybody but `keep` is a bot, by one of the app's own names. */
async function toBots(pool, w, uid, keepIn) {
  const NAMES = ["Max", "Ivy", "Rex"]; // (Rivals has an Ada already)
  for (const [k, id] of Object.entries(w.leagues)) {
    const people = keepIn[k] ?? ["jordan"];
    const { rows } = await pool.query("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1", [id]);
    const stay = new Set(people.map((x) => uid[x]));
    const bots = rows.filter((r) => !stay.has(r.user_id)).map((r) => r.player_id);
    await edit(pool, id, (s) => {
      bots.forEach((pid, i) => Object.assign(s.players.find((p) => p.id === pid), { automated: true, name: NAMES[i] }));
    });
    await pool.query("DELETE FROM league_memberships WHERE league_id = $1 AND player_id = ANY($2::text[])", [id, bots]);
    await pool.query("UPDATE league_memberships SET role = 'commissioner' WHERE league_id = $1 AND user_id = $2", [id, uid.jordan]);
  }
}

/** Every game at each person's own pace, as a game started on episodes already out is (GhostLogic.paceAll): she's seen up to her mark and what comes after is
 *  still hers to make, so nothing of hers is in for it but her teams' lineups; the bots are where the furthest person in the game is. (Never a bot playing
 *  live in the betting pool with a question left open: before release 5.11 one read of that hung the server. In a game of hers and the bots' they're
 *  catching up beside her, which that read leaves alone.) */
async function atOwnPace(pool, w, uid, c) {
  for (const [k, id] of Object.entries(w.leagues)) {
    const { rows } = await pool.query("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1", [id]);
    const markOf = new Map(rows.map((r) => [r.player_id, c.seen[Object.keys(uid).find((x) => uid[x] === r.user_id)]]));
    const furthest = Math.max(...markOf.values());
    const hers = rows.find((r) => r.user_id === uid.jordan).player_id;
    await edit(pool, id, (s) => {
      s.settings.ownPace = true;
      for (const p of s.players) {
        const seen = markOf.get(p.id) ?? furthest;
        p.lateJoin = { startEpisode: 1, catchingUp: seen < c.through, seenThrough: seen };
      }
      for (const e of s.episodes) {
        delete e.lineupsLocked;
        delete e.lockedIn;
        if (e.number <= c.seen.jordan) continue;
        if (e.picks && !(k === "W7" && e.number === c.seen.jordan + 1)) e.picks = e.picks.filter((x) => x.playerId !== hers);
        if (e.lineups && e.number > c.seen.jordan + 1) delete e.lineups[hers];
      }
    });
    if (k !== "W13") await pool.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2 AND episode > $3", [id, hers, c.seen.jordan]);
    else await pool.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2 AND episode > $3", [id, hers, c.seen.jordan + 1]);
  }
}

async function up(pool, which = "friends") {
  const c = COUCHES[which];
  if (!c) throw new Error(`--couch is one of ${Object.keys(COUCHES).join(", ")}`);
  fs.mkdirSync(DIR, { recursive: true });
  let w, at = c.at;
  if (which === "friends") {
    w = await require("./forgetful-world").up(pool, "two", { games: 3, more: true });
    at = w.at;
  } else {
    Sim.set(c.at);
    w = await require("./game-types-world").up(pool, { state: c.state ?? "mid", ...(c.through ? { through: c.through } : {}), bestBall: false, pools: c.keep.length > 3, predict: c.keep.length > 3 });
    const { rows: all } = await pool.query("SELECT id FROM leagues WHERE slug LIKE 'zt-nd-%'");
    w.leagues = Object.fromEntries(c.keep.map((k) => [k, w.leagues[k]]));
    await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [all.map((r) => r.id).filter((id) => !Object.values(w.leagues).includes(id))]);
  }
  const { rows: people } = await pool.query(`SELECT id, username FROM "user" WHERE username LIKE 'zt\\_nd\\_%'`);
  const uid = Object.fromEntries(people.map((p) => [p.username.slice(6), p.id]));
  const ids = Object.values(uid);
  const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src"), "@db": path.join(__dirname, "..", "..", "db") } });
  const { renameEverywhere } = jiti("../../src/lib/server/profile.ts");

  for (const [who, [name, face, colour]] of Object.entries(LOOKS)) {
    await pool.query(`UPDATE "user" SET name = $2 WHERE id = $1`, [uid[who], name]);
    await renameEverywhere(uid[who], name);
    await pool.query("INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3", [uid[who], require("./face-of").faceOf(face), colour]);
  }
  for (const [k, id] of Object.entries(w.leagues)) await pool.query("UPDATE leagues SET name = $2 WHERE id = $1", [id, CALLED[c.show]?.[k] ?? NAMES[k]]);
  await itsCast(pool, w, c.show);
  if (c.bots) await toBots(pool, w, uid, c.with ?? {});
  for (const who of ["sam", ...(c.without ?? [])]) await cut(pool, w, uid, who);
  if (which === "friends" || which === "over") await apart(pool, w);
  if (!c.bots) await pool.query("UPDATE league_memberships SET role = 'commissioner' WHERE league_id = ANY($1::uuid[]) AND user_id = $2", [Object.values(w.leagues), uid.riley]);
  await pool.query("UPDATE couch_members SET role = 'owner' WHERE couch_id = $1 AND user_id = $2", [w.couchId, uid.riley]);
  if (c.bots) for (const who of ["alex", "casey"]) await pool.query("DELETE FROM couch_members WHERE couch_id = $1 AND user_id = $2", [w.couchId, uid[who]]);

  // The show, by the name anybody calls it.
  const [poster, backdrop] = await art(c.show);
  await pool.query("UPDATE shows SET name = $1, art_url = $2, backdrop_url = $3 WHERE slug = 'zt-nd-survivor'", [c.show, poster, backdrop]);
  await pool.query("UPDATE show_seasons SET name = $2, season_number = $3, premiere_date = COALESCE($4::date, premiere_date), status = CASE WHEN $5 THEN 'completed' ELSE status END WHERE id = $1", [w.seasonId, `${c.show} ${c.season}`, c.season, c.premiere ?? null, c.state === "end"]);
  if (c.season !== 51) for (const id of Object.values(w.leagues)) await edit(pool, id, (s) => void (s.settings.wikiSeason = c.season));
  if (c.ownPace) await atOwnPace(pool, w, uid, c);
  await pool.query("DELETE FROM show_follows WHERE season_id <> $1 AND user_id = ANY($2::text[])", [w.seasonId, ids]);
  await pool.query("DELETE FROM couches WHERE id <> $1 AND created_by = ANY($2::text[])", [w.couchId, ids]);
  await pool.query("UPDATE couches SET name = 'Sofa Club' WHERE id = $1", [w.couchId]);

  // Who's seen what.
  for (const [who, n] of Object.entries(c.seen)) {
    await pool.query("UPDATE league_memberships SET results_seen_through = $2 WHERE user_id = $1", [uid[who], n]);
    await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, following) VALUES ($1, $2, $3, true) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = $3, following = true, private = false", [uid[who], w.seasonId, n]);
  }
  await pool.query("DELETE FROM notifications WHERE user_id = ANY($1::text[])", [ids]);
  Sim.reset?.();
  fs.writeFileSync(CLOCK, JSON.stringify({ at, set: Sim.real?.() ?? Date.now() }));
  const out = { couch: which, at, seasonId: w.seasonId, couchId: w.couchId, leagues: w.leagues, reader: "zt_nd_jordan", users: uid };
  fs.writeFileSync(path.join(DIR, "world.json"), JSON.stringify(out, null, 1));
  return out;
}
async function down(pool) {
  await require("./game-types-world").down(pool);
  fs.rmSync(CLOCK, { force: true });
}
module.exports = { up, down, COUCHES, DIR, CLOCK };

if (require.main === module) {
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(process.env.AUTH_DATABASE_URL || "")) throw new Error("show-games-world runs against a local database only");
  const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  (process.argv[2] === "down" ? down(pool).then(() => console.log("[show-games] down")) : up(pool, arg("couch", "friends")).then((w) => console.log(`[show-games] ${w.couch} up: ${w.at}, ${Object.keys(w.leagues).length} games; sign in as ${w.reader}`)))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
