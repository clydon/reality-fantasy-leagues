/* eslint-disable @typescript-eslint/no-require-imports */
// Dev-only: the couch's week for the hub's design round (docs/design-round/hub-r2-*.md; src/new/dev/home-lab/): a zt couch following
// real seasons as they really went (real-season.js: casts, photos, exits, headlines, air dates from a local copy of the show research),
// at a real moment of November or December 2026, one situation of the round's at a time:
//   a       Sunday 15 November, 4:10 PM. A couch of three: Alex and Jordan play Survivor 51 (two moves due by Wednesday), Casey only
//           watches. Survivor 51 through Ep 8 (Casey on 6), The Traitors 5 through Ep 10 (Alex on 9), Below Deck 13 through Ep 5 (Jordan
//           on 3), The Amazing Race 39 through Ep 8 (Casey 8, Jordan 7; Alex doesn't follow it). Situation C is Casey's own view of it.
//   b       Wednesday 18 November, 7:20 PM: Survivor's Ep 9 in 40 minutes, Jordan and Casey in its watch along, one move left (Alex's)
//   d       Sunday 20 December, 4:10 PM: Survivor 51 and The Traitors 5 over, all seen; nothing of Alex's on. Jordan is partway through
//           The Traitors Australia 3, Casey and Jordan watch Below Deck, Casey follows The Traitors 6 (14 January)
//   new     a's moment: a couch of two, Riley just joined Jordan's, one show, nothing seen
//   link    a's moment: Sam's account is new, made from a friend's game (Survivor's), and follows nothing
//   twelve  a's moment: twelve people, six shows, people everywhere on them
//   hidden  a, with Jordan not sharing where they are
//   sports  a, with Alex following the Chiefs and watching a game now (the real Sunday's games, from ESPN through the app): Alex's
//           page has the scores, Casey's only that Alex is watching
//
//   node scripts/dev-test/hub-round-world.js up --scene=a [--source=<a local copy of the show research, on the same Postgres>] [--fill=.ui-atlas/ti/s51-fill.json]
//   node scripts/dev-test/hub-round-world.js down
//   GYS_CLOCK_FILE=.ui-atlas/ti/clock.json NODE_OPTIONS="--require $PWD/scripts/dev-test/fake-clock.cjs" npx next dev -p 3033
//
// On new-fixture.js's zt_nd people (sign in as zt_nd_alex, zt_nd_casey, ...; password zt-pass-12345): local database, zt rows and zt
// shows only, one world at a time. The shows are zt copies wearing the real ones' names and art. The couch's lines are this fixture's,
// each about what the research says happened in its episode. Real casts and pictures are read from the local copy and never committed.
// Writes .ui-atlas/ti/world.json { scene, at, couchId, seasons: { survivor, ... }, users }. Shots: hub-round-shots.js.
require("dotenv").config({ path: ".env.local", quiet: true });
const fs = require("fs");
const path = require("path");

const SUNDAY = "2026-11-15T16:10:00-05:00";
const SCENES = {
  a: { at: SUNDAY, through: 8 },
  hidden: { at: SUNDAY, through: 8 },
  sports: { at: SUNDAY, through: 8 },
  b: { at: "2026-11-18T19:20:00-05:00", through: 8 },
  d: { at: "2026-12-20T16:10:00-05:00", through: 13 },
  new: { at: SUNDAY, through: 8 },
  link: { at: SUNDAY, through: 8 },
  twelve: { at: SUNDAY, through: 8 },
  // Round 3 (hub-r3-*.md). A: Thursday 22 October 2026, 5:30 PM: The Traitors at 8 and the Patriots at Chicago at 8:15, both with a pick
  // due; Survivor's Ep 5 out since last night; Jordan finished The Challenge's Ep 13 twenty minutes ago. G: Sunday 18 October, 2 PM: the
  // Patriots leading the Jets 7-3 in the second quarter, six other games on, Survivor's Ep 4 still to watch.
  r3a: { at: "2026-10-22T17:30:00-04:00", through: 5 },
  r3g: { at: "2026-10-18T14:00:00-04:00", through: 4 },
  // The Patriots as the one next thing: that Sunday at 11, the pick due by 1. And the quiet week: Thursday 17 December, the day after
  // Survivor's finale, the Patriots not on until Monday.
  r3s: { at: "2026-10-18T11:00:00-04:00", through: 4 },
  r3d: { at: "2026-12-17T16:10:00-05:00", through: 13 },
};
const DIR = path.join(".ui-atlas", "ti");
const CLOCK = path.join(DIR, "clock.json");
const args = process.argv.slice(2);
const arg = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || "").slice(k.length + 3) || d;
const scene = arg("scene", "a");
fs.mkdirSync(DIR, { recursive: true });
if (args[0] === "up") {
  if (!SCENES[scene]) throw new Error(`--scene is one of ${Object.keys(SCENES).join(", ")}`);
  // Written on the scene's clock too (locks and waiver weeks are set from now), so the clock moves first.
  fs.writeFileSync(CLOCK, JSON.stringify({ at: SCENES[scene].at, set: Date.now() }));
  process.env.GYS_CLOCK_FILE = CLOCK;
  require("./fake-clock.cjs");
}
const { Pool } = require("pg");
const nf = require("./new-fixture");
const rp = require("./real-pictures");
const real = require("./real-season");

/** The seasons beside Survivor 51: the research's own, on a zt show each. */
const SEASONS = {
  traitors: { show: "the-traitors", season: 5, slug: "zt-nd-traitors", name: "The Traitors", once: true },
  belowdeck: { show: "below-deck", season: 13, slug: "zt-nd-below-deck", name: "Below Deck" },
  race: { show: "the-amazing-race", season: 39, slug: "zt-nd-amazing-race", name: "The Amazing Race" },
  challenge: { show: "the-challenge", season: 42, slug: "zt-nd-challenge", name: "The Challenge" },
  australia: { show: "the-traitors-2", season: 3, slug: "zt-nd-traitors-au", name: "The Traitors Australia" },
  traitors6: { show: "the-traitors", season: 6, slug: "zt-nd-traitors-next", name: "The Traitors" },
};

/** Who follows what, and how far they are (nobody's mark is past what's aired at the scene's moment). */
const MARKS = {
  a: { survivor: { alex: 8, jordan: 8, casey: 6 }, traitors: { alex: 9, jordan: 10, casey: 10 }, belowdeck: { alex: 5, jordan: 3, casey: 5 }, race: { jordan: 7, casey: 8 } },
  b: { survivor: { alex: 8, jordan: 8, casey: 8 }, traitors: { alex: 10, jordan: 10, casey: 10 }, belowdeck: { alex: 6, jordan: 3, casey: 6 }, race: { jordan: 7, casey: 8 } },
  d: { survivor: { alex: 13, jordan: 13, casey: 13 }, traitors: { alex: 12, jordan: 12, casey: 12 }, australia: { jordan: 4 }, belowdeck: { jordan: 8, casey: 10 }, traitors6: { casey: 0 } },
  new: { survivor: { riley: 0, jordan: 8 }, traitors: { jordan: 10 } },
  link: { survivor: { alex: 8, jordan: 8 }, traitors: { alex: 9, jordan: 10 } },
  twelve: {
    survivor: { alex: 8, jordan: 8, casey: 6, riley: 8, sam: 5, morgan: 8, priya: 8, dominic: 7, theo: 3, bea: 8, christopher: 8 },
    traitors: { alex: 9, jordan: 10, casey: 10, riley: 10, morgan: 6, priya: 10, bea: 9, nadia: 10 },
    belowdeck: { alex: 5, jordan: 3, casey: 5, nadia: 5, theo: 2 },
    race: { alex: 7, jordan: 7, casey: 8, sam: 8, dominic: 8, christopher: 4 },
    challenge: { alex: 11, riley: 14, dominic: 14, morgan: 9, nadia: 14 },
    australia: { alex: 12, jordan: 4, priya: 12, bea: 12, riley: 7 },
  },
};
MARKS.hidden = MARKS.sports = MARKS.a;
MARKS.r3a = { traitors: { alex: 6, jordan: 6, casey: 5 }, challenge: { alex: 13, jordan: 13, casey: 11 }, survivor: { alex: 4, jordan: 5, casey: 5 }, belowdeck: { alex: 2 }, race: { jordan: 5, casey: 4 } };
MARKS.r3g = { traitors: { alex: 6, jordan: 6, casey: 5 }, challenge: { alex: 12, jordan: 11, casey: 11 }, survivor: { alex: 3, jordan: 4, casey: 4 }, belowdeck: { alex: 1, casey: 1 }, race: { jordan: 4, casey: 3 } };
MARKS.r3s = MARKS.r3g;
MARKS.r3d = MARKS.d;
/** Round 3's words, each about its episode. */
const SAID_3 = [
  ["challenge", 12, "jordan", "Leti sent Justin home, I did NOT see that coming", 3],
  ["traitors", 6, "casey", "Michael with votes all over the table", 2],
  ["traitors", 6, "jordan", "8 to 3 to 3 to 1. Nobody at that table agrees on anything", 3],
  ["survivor", 4, "casey", "4 to 1 straight after a swap. Poor Jenna", 1],
  ["survivor", 5, "jordan", "TWO tie votes before Linnea went", 1],
  ["survivor", 5, "casey", "I need to talk about this one", 2],
];

/** The couch's words: [season, episode, who, text, hours after it aired]. Each is about what the research says happened. */
const SAID = [
  ["survivor", 6, "casey", "Playing the Shot in the Dark and still going home. Poor Ori.", 90],
  ["survivor", 7, "jordan", "Live grubs for a seat at the merge feast. I'd have gone hungry", 1],
  ["survivor", 8, "jordan", "Jelly's idol cancelled EIGHT votes", 1],
  ["survivor", 8, "alex", "Kristin and Kilby out on one single vote. I rewound it twice", 2],
  ["traitors", 9, "casey", "A poisoned chalice, at a party. Cold", 2],
  ["traitors", 9, "alex", "I'd have swapped drinks", 40],
  ["traitors", 10, "casey", "JOE. I said it in week two", 2],
  ["traitors", 10, "jordan", "And then they got Ben the same night", 3],
  ["traitors", 10, "casey", "Shane as the new Traitor though", 20],
  ["belowdeck", 3, "jordan", "Whoever wrote those preference sheets should pay double", 60],
  ["belowdeck", 5, "casey", "Chef Moe stepping in for the whole crew. Give that chef a raise", 2],
  ["race", 7, "jordan", "I could never do this show with either of you", 30],
];
const SAID_D = [
  ["traitors", 12, "jordan", "Shane let Abbey and Wyatt think they'd won. Ruthless", 2],
  ["survivor", 13, "casey", "They had to start the fire all over again, I couldn't look", 3],
  ["survivor", 13, "jordan", "Sharonda! Right winner", 3.2],
  ["belowdeck", 10, "casey", "Matt had it coming", 2],
];
const SAID_12 = [
  ["survivor", 8, "bea", "Two people on ONE vote", 1.5],
  ["survivor", 8, "christopher", "Cristian's Shot in the Dark actually worked, I screamed", 2.5],
  ["belowdeck", 5, "nadia", "Matt and Alex can't share a boat", 3],
];
/** Three of KLIPY's GIFs this repo already names (tools/ui-atlas/mocks/tonight-assets/provenance.json). */
const GIF = {
  fall: { id: "zt-fall", url: "https://static.klipy.com/ii/35ccce3d852f7995dd2da910f2abd795/77/6b/ZuakiCL7.gif", w: 498, h: 498, title: "Gaming Chair Fall" },
  sad: { id: "zt-sad", url: "https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c1619/ce/d6/P1UD5mURRZYgCHe.gif", w: 320, h: 320, title: "Triste" },
  yippee: { id: "zt-yippee", url: "https://static.klipy.com/ii/4493325008d34b7bf8cd6813cd5c1619/2a/02/rJIGwNoK1RxCPq7X.gif", w: 498, h: 498, title: "Big Eyes Yippee" },
};
const GIFS = [["survivor", 8, "jordan", GIF.fall], ["traitors", 9, "casey", GIF.sad], ["belowdeck", 5, "casey", GIF.yippee], ["survivor", 13, "casey", GIF.yippee], ["traitors", 12, "jordan", GIF.fall]];

const MORE = { morgan: ["lion", "#cfc8bb"], priya: ["rabbit", "#a76bb0"], dominic: ["bear", "#5089c9"], theo: ["frog", "#8db85e"], bea: ["cat", "#e86f9a"], christopher: ["wolf", "#f2804b"], nadia: ["dog", "#cfc8bb"] };
const COUCH = { new: ["Jordan's couch", ["jordan", "riley"]], link: ["The Sunday Couch", ["alex", "jordan", "sam"]], twelve: ["The Office Couch", ["alex", "jordan", "casey", "riley", "sam", ...Object.keys(MORE)]] };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

async function extraPeople(pool) {
  const { rows: [like] } = await pool.query(`SELECT password FROM account a JOIN "user" u ON u.id = a."userId" WHERE u.username = 'zt_nd_alex'`);
  const out = {};
  for (const who of Object.keys(MORE)) {
    const id = `ztnd${who}${Math.random().toString(36).slice(2, 12)}`;
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, now(), now())`, [id, cap(who), `zt_nd_${who}@example.invalid`, `zt_nd_${who}`]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [`a${id}`, id, like.password]);
    out[who] = id;
  }
  return out;
}

async function up(pool) {
  const s = SCENES[scene];
  const now = Date.parse(s.at);
  const source = arg("source", "hub_r2_source");
  const season = await real.load({ source, fill: arg("fill", path.join(DIR, "s51-fill.json")), photos: undefined });
  season.chat = {};
  // The research holds an empty fourteenth row; the season had thirteen.
  season.episodes = 13;
  season.recaps = season.recaps.slice(0, 13);
  const marks = MARKS[scene];
  const made = await nf.up(pool, { art: true, episodes: 13, through: s.through, real: season, seen: { alex: s.through, riley: s.through, jordan: s.through, sam: s.through } });
  const users = { ...made.users };
  // Two games of the couch's own on Survivor, between the people who play; the fixture's three (and its second couch) go.
  const players = scene === "link" ? ["alex", "jordan", "sam"] : scene === "new" ? null : scene === "twelve" ? ["alex", "jordan", "riley", "sam"] : ["alex", "jordan"];
  const games = players
    ? await nf.moreGames(pool, [
        { slug: "zt-nd-hub-lineup", name: "Lineup League", type: "active-roster", players, commissioner: "alex" },
        { slug: "zt-nd-hub-pool", name: "Pool Party", type: "pickem", players, commissioner: "alex" },
      ])
    : [];
  // What's due by the next episode: Alex's lineup has a slot open, and on the show night (b) the pick is already in.
  for (const id of s.through < 13 ? games : []) {
    const { rows: [l] } = await pool.query("SELECT state FROM leagues WHERE id = $1", [id]);
    const ep = l.state.episodes.find((e) => e.number === s.through + 1);
    const alex = l.state.players.find((p) => /^alex$/i.test(p.name))?.id;
    if (ep?.lineups?.[alex]) ep.lineups[alex] = ep.lineups[alex].slice(0, 2);
    if (scene === "b" && l.state.settings.leagueTypeId === "pickem") {
      const used = new Set(l.state.episodes.flatMap((e) => (e.picks ?? []).filter((x) => x.playerId === alex).map((x) => x.castawayId)));
      const free = l.state.castaways.find((c) => c.status !== "eliminated" && !used.has(c.id));
      ep.picks = [...(ep.picks ?? []), { playerId: alex, castawayId: free.id }];
    }
    await pool.query("UPDATE leagues SET state = $2 WHERE id = $1", [id, JSON.stringify(l.state)]);
  }
  await pool.query("DELETE FROM leagues WHERE id = ANY($1::uuid[])", [Object.values(made.leagues)]);
  await pool.query("DELETE FROM couches WHERE id = $1", [made.extraCouchId]);
  await nf.linkCast(pool, made.seasonId);
  if (scene === "twelve") Object.assign(users, await extraPeople(pool));
  await rp.load(pool, made.couchId);
  for (const [who, [face, colour]] of Object.entries(MORE)) if (users[who]) await pool.query(`INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = $3`, [users[who], `animal:${face}`, colour]);

  // The other seasons, each on its own zt show in the real one's art.
  const seasons = { survivor: made.seasonId };
  for (const key of Object.keys(marks).filter((k) => k !== "survivor")) {
    const c = await real.copySeason(pool, { source, ...SEASONS[key], by: users.alex ?? users.jordan });
    seasons[key] = c.seasonId;
  }
  // Who voted for whom, where the research says (a bounty's record, on a game and in a replay: vote-records.ts, play-wall.ts).
  await copyVotes(pool, source, { survivor: { show: "survivor", season: 51 }, ...SEASONS }, seasons);
  await pool.query("UPDATE shows SET name = 'Survivor', network = 'CBS' WHERE slug = 'zt-nd-survivor'").catch(() => pool.query("UPDATE shows SET name = 'Survivor' WHERE slug = 'zt-nd-survivor'"));
  await pool.query("UPDATE show_seasons SET name = 'Survivor 51' WHERE id = $1", [seasons.survivor]);
  // Each season as it stood that day: what hadn't aired hadn't been written up, and a season is over only once its last has aired.
  for (const [key, id] of Object.entries(seasons)) {
    const at = key === "survivor" ? null : (await pool.query("SELECT min(air_at) AS first, max(air_at) AS last FROM season_episodes WHERE season_id = $1 AND air_at IS NOT NULL", [id])).rows[0];
    const status = key === "survivor" ? (s.through === 13 ? "completed" : "airing") : new Date(at.first) > now ? "upcoming" : new Date(at.last) < now ? "completed" : "airing";
    await pool.query("UPDATE show_seasons SET status = $2, status_held_at = now() WHERE id = $1", [id, status]).catch(() => pool.query("UPDATE show_seasons SET status = $2 WHERE id = $1", [id, status]));
  }

  // The couch: its name, its people, all of them on it since September (nobody's new but whoever the scene is about).
  const [name, on] = COUCH[scene] ?? ["The Sunday Couch", ["alex", "jordan", "casey"]];
  await pool.query("UPDATE couches SET name = $2, created_at = '2026-09-01' WHERE id = $1", [made.couchId, name]);
  await pool.query("DELETE FROM couch_members WHERE couch_id = $1", [made.couchId]);
  const fresh = scene === "new" ? "riley" : scene === "link" ? "sam" : null;
  for (const [i, who] of on.entries())
    await pool.query("INSERT INTO couch_members (couch_id, user_id, role, joined_at) VALUES ($1, $2, $3, $4)", [made.couchId, users[who], i ? "member" : "owner", who === fresh ? new Date(now - 20 * 60_000) : new Date(Date.parse("2026-09-01") + i * 60_000)]);
  await pool.query("DELETE FROM show_follows WHERE user_id = ANY($1::text[])", [Object.values(users)]);
  for (const [key, by] of Object.entries(marks))
    for (const [who, seen] of Object.entries(by))
      await pool.query("INSERT INTO show_follows (user_id, season_id, seen_through, created_at, updated_at) VALUES ($1, $2, $3, '2026-09-02', now())", [users[who], seasons[key], seen]);
  if (scene === "link") await pool.query("UPDATE league_memberships SET results_seen_through = 0 WHERE user_id = $1", [users.sam]);
  if (scene === "twelve") await pool.query("UPDATE league_memberships m SET results_seen_through = LEAST(results_seen_through, f.seen_through) FROM show_follows f WHERE f.user_id = m.user_id AND f.season_id = $1", [seasons.survivor]);
  // On the app today, so nobody reads as away.
  for (const id of Object.values(users)) await pool.query("INSERT INTO user_last_seen (user_id, last_seen_at) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET last_seen_at = $2", [id, new Date(now - 3600_000)]);
  if (scene === "hidden") await pool.query("INSERT INTO user_settings (user_id, share_where) VALUES ($1, false) ON CONFLICT (user_id) DO UPDATE SET share_where = false", [users.jordan]);

  // What the couch said and sent, at its time after each airing.
  await pool.query("DELETE FROM chat_messages WHERE couch_id = $1", [made.couchId]);
  const airAt = async (key, n) => (key === "survivor" ? Date.parse(season.premiere + "T20:00:00-04:00") + (n - 1) * 7 * 864e5 + (n > 6 ? 3600_000 : 0) : new Date((await pool.query("SELECT air_at FROM season_episodes WHERE season_id = $1 AND number = $2", [seasons[key], n])).rows[0].air_at).getTime());
  const lines = /^r3[ags]/.test(scene) ? SAID_3 : /d$/.test(scene) ? SAID_D : scene === "twelve" ? [...SAID, ...SAID_12] : SAID;
  for (const [key, n, who, text, hours] of lines) {
    if (!seasons[key] || !on.includes(who) || (marks[key][who] ?? -1) < n) continue;
    const at = Math.min((await airAt(key, n)) + hours * 3600_000, now - 30 * 60_000);
    await pool.query("INSERT INTO chat_messages (couch_id, season_id, user_id, author_name, type, text, created_at, author_seen) VALUES ($1, $2, $3, $4, 'message', $5, $6, $7)", [made.couchId, seasons[key], users[who], cap(who), text, new Date(at), n]);
  }
  for (const [key, n, who, gif] of GIFS)
    if (seasons[key] && on.includes(who) && (marks[key][who] ?? -1) >= n)
      await pool.query("INSERT INTO episode_gifs (user_id, season_id, episode, gif, created_at) VALUES ($1, $2, $3, $4, $5)", [users[who], seasons[key], n, JSON.stringify(gif), new Date(now - 864e5)]);

  if (scene === "b") {
    // Tonight: Jordan and Casey have Ep 9's watch along open (their heartbeat set ahead, so it holds while the frames are taken), and
    // Alex's pick is in: the lineup is the one move left.
    for (const who of ["jordan", "casey"]) {
      const { rows: [w] } = await pool.query("INSERT INTO watch_sessions (season_id, episode, couch_id, started_by, together, mode) VALUES ($1, 9, $2, $3, false, 'live') RETURNING id", [seasons.survivor, made.couchId, users[who]]);
      await pool.query("INSERT INTO watch_session_people (session_id, user_id, seen_at) VALUES ($1, $2, now() + interval '30 days')", [w.id, users[who]]);
    }
  }
  if (scene === "sports") {
    await pool.query("INSERT INTO team_follows (user_id, league, team_id, name, short, abbreviation, color, my_team) VALUES ($1, 'football/nfl', '12', 'Kansas City Chiefs', 'Chiefs', 'KC', 'e31837', true) ON CONFLICT DO NOTHING", [users.alex]);
    await pool.query("INSERT INTO sports_watching (couch_id, game_id, user_id, league) VALUES ($1, '401873062', $2, 'football/nfl') ON CONFLICT DO NOTHING", [made.couchId, users.alex]);
  }
  // Two of the couch wear a photo, as two of the real three do: stock portraits made for mockups (randomuser.me), kept in .ui-atlas.
  for (const who of ["jordan", "casey"]) {
    const file = path.join(".ui-atlas", "hub-r3", "photos", `${who}.jpg`);
    if (users[who] && fs.existsSync(file)) await pool.query("INSERT INTO user_pictures (user_id, picture, type, updated_at) VALUES ($1, $2, 'image/jpeg', now()) ON CONFLICT (user_id) DO UPDATE SET picture = $2, type = 'image/jpeg', updated_at = now()", [users[who], fs.readFileSync(file)]);
  }
  drawn(scene, { seasons, users, now });
  const out = { scene, at: s.at, couchId: made.couchId, seasons, games, users };
  fs.writeFileSync(path.join(DIR, "world.json"), JSON.stringify(out, null, 2));
  return out;
}

/** Each season's votes, from the source's research onto its zt show: nothing else of what the research said. */
async function copyVotes(pool, source, from, seasons) {
  const src = new Pool({ connectionString: process.env.AUTH_DATABASE_URL.replace(/\/[^/?]+(\?|$)/, `/${source}$1`) });
  try {
    for (const [key, id] of Object.entries(seasons)) {
      if (!from[key]) continue;
      const { rows } = await src.query("SELECT r.episode_number AS n, r.payload->'castaways' AS people FROM episode_research r JOIN shows s ON s.id = r.show_id WHERE s.slug = $1 AND r.season_number = $2 AND r.source = 'combined'", [from[key].show, from[key].season]);
      for (const { n, people } of rows) {
        const castaways = (people ?? []).map((c) => Object.fromEntries(Object.entries(c).filter(([k]) => /^(name|leftTheGame|exitMethod)$|[vV]ote(dFor|sReceived)$/.test(k))));
        await pool.query("INSERT INTO episode_research (show_id, season_number, episode_number, source, payload, provenance) SELECT show_id, season_number, $2, 'combined', $3, '{}' FROM show_seasons WHERE id = $1", [id, n, JSON.stringify({ castaways })]);
      }
    }
  } finally {
    await src.end();
  }
}

/**
 * What round 3 draws that today's reads don't send, in one file the lab's page reads (.ui-atlas/hub-r3/overlay.json; dev only): each
 * season's own poster, backdrop and title (the database has them: show_seasons.art_url, shows.backdrop_url and logo_url), who moved on
 * what since you were last here (show_follows.updated_at has it), the picks due on The Traitors and the Patriots (drawn: the world's real
 * games are Survivor's), and the Patriots' game (ESPN's own, recorded: .ui-atlas/hub-r3/*.json). `hadSeen`: what this phone showed last time.
 */
function drawn(scene, { seasons, users, now }) {
  const R3 = path.join(".ui-atlas", "hub-r3");
  fs.mkdirSync(R3, { recursive: true });
  const has = (key, kind) => (fs.existsSync(path.join("public", "test-art", "hub-r3", `${key}-${kind}`)) ? `/test-art/hub-r3/${key}-${kind}` : null);
  const art = Object.fromEntries(
    Object.entries(seasons).map(([key, id]) => {
      // The next season has no poster yet: the show's own.
      const k = key === "traitors6" ? "traitors" : key;
      return [id, { key, poster: key === "survivor" || key === "traitors6" ? has(k, "poster.jpg") : (has(k, "season.jpg") ?? has(k, "poster.jpg")), back: has(k, "back.jpg"), logo: has(k, "logo.png") }];
    })
  );
  const team = (abbr, id, name, city, color, alt) => ({ id, abbr, name, city, color, alt, logo: `/test-art/hub-r3/logo-${abbr.toLowerCase()}.png` });
  const NE = team("NE", "17", "Patriots", "New England", "002a5c", "c60c30");
  const nfl = (event, at, network, line, away, home, more = {}) => ({ league: "football/nfl", event, away, home, mine: NE.id, at, network, line, with: [users.jordan], live: null, ...more });
  const jets = (live) => nfl("401873001", "2026-10-18T13:00:00-04:00", "CBS", "Patriots by 7.5", { ...team("NYJ", "20", "Jets", "New York", "115740", "ffffff"), record: "2-3" }, { ...NE, record: "3-2" }, { live });
  const chargers = nfl("401873093", "2026-11-29T16:05:00-05:00", "CBS", "CBS", { ...NE, record: "5-5" }, { ...team("LAC", "24", "Chargers", "Los Angeles", "0080c6", "ffc20e"), record: "1-9" });
  const moved = (who, key, from, to, ms) => (users[who] && seasons[key] ? [{ who: users[who], season: seasons[key], from, to, at: now - ms }] : []);
  const MIN = 60_000, HOUR = 60 * MIN;
  const pick = (title, by) => [{ who: users.alex, team: true, title, by, game: "Pick'em" }];
  // Each scene's own; a scene not here has the week after the bye, and nothing moved.
  const SCENE = {
    r3a: {
      moved: moved("jordan", "challenge", 12, 13, 20 * MIN),
      hadSeen: { [seasons.survivor]: { latest: 4 } },
      moves: [{ who: users.alex, season: seasons.traitors, title: "Pick who stays", by: "2026-10-22T20:00:00-04:00", game: "Pool Party" }, ...pick("Pick a winner", "2026-10-22T20:15:00-04:00")],
      team: nfl("401873010", "2026-10-22T20:15:00-04:00", "Prime Video", "Bears by 3", { ...NE, record: "4-2" }, { ...team("CHI", "3", "Bears", "Chicago", "0b1c3a", "e64100"), record: "4-2" }),
      league: { name: "NFL", week: "Week 7", on: 0, next: "13 more this week" },
    },
    r3g: { moved: moved("casey", "survivor", 3, 4, 14 * HOUR), team: jets(plays(path.join(R3, "nyj.json"), "2026-10-18T14:00:00-04:00")), league: { name: "NFL", week: "Week 6", on: 6, scores: board(path.join(R3, "oct18.json")) }, watching: [users.jordan] },
    r3s: { moved: moved("casey", "survivor", 3, 4, 11 * HOUR), moves: pick("Pick a winner", "2026-10-18T13:00:00-04:00"), team: { ...jets(null), with: [] }, league: { name: "NFL", week: "Week 6", on: 0, next: "First at 1 PM" } },
    r3d: {
      moved: moved("jordan", "australia", 3, 4, 35 * MIN),
      team: nfl("401873139", "2026-12-21T20:15:00-05:00", "ESPN", "ESPN", { ...NE, record: "7-6" }, { ...team("KC", "12", "Chiefs", "Kansas City", "e31837", "ffb612"), record: "9-4" }),
      league: { name: "NFL", week: "Week 15", on: 0, next: "Tonight 8:15 PM" },
    },
    twelve: { moved: [...moved("nadia", "challenge", 13, 14, 25 * MIN), ...moved("bea", "survivor", 7, 8, 16 * HOUR)], league: { name: "NFL", week: "Week 10", on: 2, scores: board(path.join(R3, "nov15.json"), "T21:05") } },
    b: { league: { name: "NFL", week: "Week 11", on: 0, next: "Tomorrow 8:15 PM" } },
  };
  // A game nobody's in yet has nobody at it: "with" is who's there now.
  const out = { art, moved: [], hadSeen: {}, moves: [], fans: [users.alex, users.jordan].filter(Boolean), watching: [], team: { ...chargers, with: [] }, league: null, ...SCENE[scene] };
  if (!out.team.live) out.team.with = scene === "r3a" ? [users.jordan] : [];
  fs.writeFileSync(path.join(R3, "overlay.json"), JSON.stringify(out, null, 1));
}
/** A recorded game's plays from a moment on: the score, the clock and the words at each, as they happened. */
function plays(file, from) {
  if (!fs.existsSync(file)) return null;
  const d = JSON.parse(fs.readFileSync(file, "utf8"));
  const all = d.drives.previous.flatMap((x) => x.plays.map((p) => ({ at: Date.parse(p.wallclock), q: p.period.number, clock: p.clock.displayValue, away: p.awayScore, home: p.homeScore, down: p.end?.shortDownDistanceText ?? null, spot: p.end?.possessionText ?? null, ball: p.end?.team?.id ?? null, text: p.text, scored: !!p.scoringPlay }))).filter((p) => p.at);
  const t = Date.parse(from);
  const i = Math.max(0, all.findLastIndex((p) => p.at <= t));
  return all.slice(i, i + 24);
}
/** The league's other games on at that hour, by their two teams (no score kept: it's the held rule's to show). */
function board(file, hour = "T17:00") {
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf8")).events.filter((e) => e.date.includes(hour) && !/\bNE\b/.test(e.shortName)).map((e) => ({ name: e.shortName, teams: e.competitions[0].competitors.map((c) => ({ abbr: c.team.abbreviation, color: c.team.color })) }));
}

(async () => {
  const DB = process.env.AUTH_DATABASE_URL || "";
  if (!/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(DB)) throw new Error("a local database only");
  const pool = new Pool({ connectionString: DB });
  try {
    if (args[0] === "up") {
      const w = await up(pool);
      console.log(`[hub-world] ${scene} up at ${w.at}: ${Object.keys(w.seasons).join(", ")}`);
    } else if (args[0] === "down") {
      await rp.down(pool).catch(() => {});
      await nf.down(pool);
      fs.rmSync(CLOCK, { force: true });
      console.log("[hub-world] down; the clock is now");
    } else throw new Error("usage: up --scene=a|b|d|new|link|twelve|hidden|sports, or down");
  } finally {
    await pool.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
