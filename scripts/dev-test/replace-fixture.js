// Dev-only test bank: games that replace as you go (StateLogic.AsYouGoLogic; docs/design-round/replacements-build.md), at the moment somebody's out: for
// check-replace.js, and for a picture. A made-up couch on three throwaway Survivor seasons, with Survivor 51's people and points nobody really scored.
//
//   node scripts/dev-test/replace-fixture.js up [--airs-in=HOURS] [--swaps] [--two] [--merge] [--db=<a local database>] [--live-season=51] [--own-season=51] [--one-season=51]
//        --airs-in: the live ones' next episode, default 30 hours (48 for the one-of-a-kind one, so whoever goes first still has their day); negative: it aired
//        that long ago. --live-season and the rest: a season by a number people know, for a picture.
//   node scripts/dev-test/replace-fixture.js down
//
// Sam runs the games; Rose, Mo and Kim play them; Dev is a computer player. All zt-pass-12345: zt_rpsam, zt_rprose, zt_rpmo, zt_rpkim. Five each, shared, three play.
//   zt-rp-live   "Fantasy league"   Survivor 987, airing weekly, seven episodes in, Brady and Patt out in Episode 7. Sam (Brady) and Rose (Patt) have watched it and
//                                   not picked; Mo (Brady) and Kim (Brady and Patt) are on Episode 6. --swaps: one swap each every three episodes.
//   zt-rp-own    "Winter rewatch"   Survivor 986, finished, everybody at their own pace: Sam on Episode 5 (Alexis out in it), Rose on 9, Mo and Kim on 4.
//   zt-rp-one    "Couch Cup"        Survivor 985, airing weekly, three episodes in: an Outlast, three each and nobody on two teams, whoever's behind going first.
//                                   Patt (Rose's) and Rob (Mo's) out in Episode 3, Rose with fewer points; both have watched it and not picked, and so has Sam;
//                                   Kim's on Episode 2. Four people free. --two: Devin's out too, so Mo has two places. --swaps: one swap each every three.
//   zt-rp-both   "Winter Cup"       Survivor 986 again, at everybody's own pace: three each and nobody drafted on two teams. Sam on 5 (Brady out in it) and not
//                                   picked; Mo, on 4, picked Kilby at 2; Rose, on 9, picked Mike at 6. So Sam sees that Mo has Kilby, and nothing of Rose's.
//   --merge                         the two live ones wait for the merge instead, and it's just been: "Fantasy league" in Episode 7, "Couch Cup" in 3, with nobody
//                                   replaced till now. Shared, Sam has three places to fill, Rose and Kim two and Mo one; one of a kind, Rose two, Sam and Mo one.
//                                   One swap each, only then. --merge=later: it hasn't been yet, so there's nothing to do.
//
// Every row is keyed on the "zt-rp-" slugs, the "zt-replace" season names and the zt_rp usernames, so `down` can't touch real data. Local databases only.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const jiti = require("jiti")(__filename, { alias: { "@": path.join(__dirname, "..", "..", "src") } });
const { stampAirTimes } = jiti("../../src/lib/server/air-times.ts");
const S = require("../../src/lib/game/state-logic.js");
const Bots = require("../../src/lib/game/bot-logic.js");

const PASSWORD = "zt-pass-12345";
const TZ = "America/New_York";
const EPISODES = 13;
const LIVE = { season: 987, name: "zt-replace-live", through: 7 };
const OWN = { season: 986, name: "zt-replace-own", through: EPISODES };
const ONE = { season: 985, name: "zt-replace-one", through: 3 };
// [seat, username or null for a computer player, how far they've watched: the live game, the one at their own pace, the one-of-a-kind one]
const SEATS = [
  ["Sam", "zt_rpsam", 7, 5, 3],
  ["Rose", "zt_rprose", 7, 9, 3],
  ["Mo", "zt_rpmo", 6, 4, 3],
  ["Kim", "zt_rpkim", 6, 4, 2],
  ["Dev", null, null, null, null],
];
// One of a kind: Linnea, Kilby, Ori and Mike are nobody's.
const ONES = {
  Sam: ["Maggie", "Carter", "Kristin"],
  Rose: ["Patt", "Sharonda", "Lewis"],
  Mo: ["Rob", "Jelly", "Devin"],
  Kim: ["Thien An", "Eric", "Cristian"],
  Dev: ["Brady", "Alexis", "Aaliyah"],
};
const TEAMS = {
  Sam: ["Brady", "Maggie", "Carter", "Sharonda", "Devin"],
  Rose: ["Patt", "Sharonda", "Lewis", "Maggie", "Eric"],
  Mo: ["Brady", "Kristin", "Mike", "Carter", "Jelly"],
  Kim: ["Patt", "Brady", "Kilby", "Thien An", "Devin"],
  Dev: ["Ori", "Mike", "Cristian", "Maggie", "Eric"],
};
// The same at their own pace: Kilby, Mike and Ori are nobody's, and Linnea till she goes.
const BOTHS = {
  Sam: ["Brady", "Maggie", "Thien An"],
  Rose: ["Patt", "Sharonda", "Lewis"],
  Mo: ["Rob", "Jelly", "Devin"],
  Kim: ["Carter", "Eric", "Cristian"],
  Dev: ["Kristin", "Alexis", "Aaliyah"],
};
// For the merge: some of them out long before it, and nobody in for them yet.
const TEAMS_MERGE = {
  Sam: ["Ana", "Jenna", "Brady", "Carter", "Devin"],
  Rose: ["Rob", "Patt", "Lewis", "Maggie", "Eric"],
  Mo: ["Linnea", "Kristin", "Mike", "Carter", "Jelly"],
  Kim: ["Alexis", "Aaliyah", "Kilby", "Thien An", "Devin"],
  Dev: ["Ori", "Mike", "Cristian", "Maggie", "Eric"],
};
const ONES_MERGE = {
  Sam: ["Ana", "Carter", "Kristin"],
  Rose: ["Jenna", "Patt", "Lewis"],
  Mo: ["Rob", "Jelly", "Devin"],
  Kim: ["Thien An", "Eric", "Cristian"],
  Dev: ["Brady", "Alexis", "Aaliyah"],
};
const CAST = ["Brady", "Maggie", "Carter", "Sharonda", "Devin", "Patt", "Lewis", "Eric", "Kristin", "Mike", "Jelly", "Kilby", "Thien An", "Ori", "Cristian", "Alexis", "Aaliyah", "Linnea", "Ana", "Rob", "Jenna"];
const TRIBES = [["Blue", "#5089c9"], ["Orange", "#f2804b"], ["Teal", "#35b5a5"]];
// Who's out, by episode. The live one's, and a season that went on to its end.
const OUT_ONE = [["Ana", 1], ["Jenna", 2], ["Patt", 3], ["Rob", 3]];
const OUT_LIVE = [["Ana", 1], ["Rob", 2], ["Linnea", 3], ["Jenna", 4], ["Alexis", 5], ["Aaliyah", 6], ["Brady", 7], ["Patt", 7]];
const OUT_OWN = [["Ana", 1], ["Rob", 2], ["Linnea", 3], ["Jenna", 4], ["Brady", 5], ["Patt", 6], ["Aaliyah", 6], ["Lewis", 7], ["Kilby", 8], ["Devin", 9], ["Eric", 10], ["Alexis", 10], ["Jelly", 11], ["Cristian", 11], ["Carter", 12], ["Ori", 12]];
/** How well each does, so somebody's always worth more than somebody else. */
const FORM = { Kristin: 9, Mike: 8, Kilby: 8, "Thien An": 7, Lewis: 7, Eric: 6, Cristian: 6, Jelly: 6, Maggie: 9, Carter: 6, Sharonda: 6, Devin: 7, Brady: 7, Ori: 5, Alexis: 4, Patt: 3, Aaliyah: 3, Linnea: 3, Ana: 1, Rob: 2, Jenna: 2 };
const MOMENTS = ["individualImmunity", "tribeImmunity", "rewardWin", "survivedVotes", "zeroVotesSafe", "idolFound", "wentOnJourney", "chosenForReward", "votedWithMajority"];

const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const slugId = (name) => "c-" + name.toLowerCase().replace(/\W+/g, "-");
const pid = (name) => "p-" + name.toLowerCase();
/** The same numbers every time: 0 up to 1. */
const roll = (s) => crypto.createHash("sha1").update(s).digest().readUInt32BE(0) / 2 ** 32;

/** The wall-clock date and time in TZ of an instant, so an episode airs exactly when asked. */
function local(instant) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(instant).map((x) => [x.type, x.value])
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

function buildState(season, { own = false, swaps = false, two = false, both = false, merge = null }) {
  // One of a kind: an Outlast, in turn, whoever's behind first; at their own pace, three who all play.
  const one = season === ONE, waits = !own && !!merge, teams = one ? (waits ? ONES_MERGE : ONES) : both ? BOTHS : waits ? TEAMS_MERGE : TEAMS, each = one || both ? 3 : 5;
  const tribes = TRIBES.map(([name, color]) => ({ id: "t-" + name.toLowerCase(), name, color }));
  const state = S.migrateLeagueState({
    settings: {
      ...(one ? { leagueTypeId: "classic-draft", teamSize: 3, replenishOrderBy: "leastPoints" } : { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: both ? 0 : 2, benchFill: 1 }),
      showId: "survivor", showFormat: "survivor", wikiSeason: season.season, ownershipMode: one || both ? "exclusive" : "shared", startEpisode: 1,
      setupComplete: true, replaceRule: waits ? "never" : "always", waiverWindows: { schedule: waits ? "manual" : "every", every: 3, swaps: swaps || waits ? 1 : 0 }, autoFill: true, waiverFeel: "balanced",
      ...(waits ? { waiverStartPhase: "merged" } : {}),
    },
    players: SEATS.map(([name, username]) => ({ id: pid(name), name, color: "#888", active: true, disabled: false, ...(username ? {} : { automated: true, botLevel: "solid" }) })),
    draftOrder: SEATS.map(([name]) => pid(name)),
    tribes,
    castaways: CAST.map((name, i) => ({
      id: slugId(name), name, tribeId: tribes[i % 3].id, photoUrl: `/photos/s51/${name.toLowerCase().replace(/ /g, "_")}.jpg`, status: "active", placementOrder: null, exitMethod: null, exitEpisodeId: null,
      acquiredVia: "draft", formerOwnerId: null, departedVia: null, ownerIds: Object.keys(teams).filter((who) => teams[who].includes(name)).map(pid),
    })),
    episodes: Array.from({ length: own ? EPISODES : season.through + 1 }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
  if (waits) state.phaseStarts = merge === "later" ? {} : { merged: season.through };
  // (As the server's clock would have, from its first write: it's gone as you go all season.)
  S.AsYouGoLogic.keepSince(state);
  S.WaiverLogic.mirrorLegacy(state);
  state.draftPicksMade = SEATS.length * each;
  // Drafted in secret, as a game with shared teams is: everybody's in, and it's been revealed. (One of a kind, by turns, and it's done.)
  if (both) for (const who of Object.keys(BOTHS)) state.episodes[0].lineups[pid(who)] = BOTHS[who].map(slugId);
  else if (!one) {
    state.blindDraft = { ...state.blindDraft, lockedPlayerIds: SEATS.map(([name]) => pid(name)), revealedAt: new Date(Date.now() - 60 * 24 * 3600e3).toISOString() };
    for (const who of Object.keys(teams)) state.episodes[0].lineups[pid(who)] = teams[who].slice(0, 3).map(slugId);
  }
  const out = own ? OUT_OWN : one ? [...OUT_ONE, ...(two ? [["Devin", 3]] : [])] : OUT_LIVE;
  for (let n = 1; n <= season.through; n++) {
    for (const c of state.castaways.filter((x) => x.status === "active"))
      for (const what of MOMENTS) if (roll(`${c.name}:${n}:${what}`) < (FORM[c.name] ?? 4) / (what === "individualImmunity" ? 160 : what === "votedWithMajority" ? 16 : 34)) S.addScoringEvent(state, `ep${n}`, what, c.id);
    for (const [name] of out.filter((x) => x[1] === n)) S.addElimination(state, `ep${n}`, slugId(name), "Voted Out");
  }
  if (own) {
    for (const [name, method] of [["Mike", "Runner-up"], ["Kristin", "Sole Survivor"]]) S.addElimination(state, `ep${EPISODES}`, slugId(name), method);
    S.GhostLogic.paceAll(state, 1);
    const marks = Object.fromEntries(SEATS.map(([name, , , mark]) => [name, mark ?? 4])), seat = (name) => state.players.find((p) => p.id === pid(name));
    for (const name of Object.keys(marks)) seat(name).lateJoin = { startEpisode: 1, catchingUp: true, seenThrough: both ? 0 : marks[name] };
    // Each as they'd have got there: who they picked, and the app for whatever they left.
    if (both)
      for (const [name, mark] of Object.entries(marks))
        for (let n = 1; n <= mark; n++) {
          seat(name).lateJoin.seenThrough = n;
          const mine = { Mo: [2, "Rob", "Kilby"], Rose: [6, "Patt", "Mike"] }[name];
          if (mine && mine[0] === n) S.AsYouGoLogic.take(state, pid(name), n, slugId(mine[1]), slugId(mine[2]));
          if (n < mark) S.AsYouGoLogic.moveOn(state, pid(name), n, n + 1);
        }
  } else S.ensureNextEpisode(state);
  return state;
}

async function down(pool) {
  await pool.query(`DELETE FROM leagues WHERE slug LIKE 'zt-rp-%'`);
  await pool.query(`DELETE FROM couches WHERE name = 'ZT Replace'`);
  await pool.query(`DELETE FROM show_seasons WHERE name = ANY($1)`, [[LIVE.name, OWN.name, ONE.name]]);
  await pool.query(`DELETE FROM "user" WHERE username = ANY($1)`, [SEATS.map((s) => s[1]).filter(Boolean)]);
}

async function up(pool, args = []) {
  const num = (k, d) => Number((args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3));
  const airsIn = num("airs-in", 30), oneIn = num("airs-in", 48);
  // For a picture, on a database of your own with no such season: the season by a number people know.
  LIVE.season = num("live-season", 987);
  OWN.season = num("own-season", 986);
  ONE.season = num("one-season", 985);
  await down(pool);
  const now = Date.now();
  const { rows: show } = await pool.query(`SELECT id FROM shows WHERE slug = 'survivor'`);
  const seasonOf = async (s, firstUnaired, at) => {
    const when = local(new Date(at));
    const premiere = new Date(`${when.date}T12:00:00Z`);
    premiere.setUTCDate(premiere.getUTCDate() - 7 * (firstUnaired - 1));
    const over = s === OWN;
    const { rows } = await pool.query(
      `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_count, results_by, cast_size${over ? ", finale_date" : ""})
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'leagues', $9${over ? ", ($5::date + 84)" : ""}) RETURNING id`,
      [show[0].id, s.season, s.name, over ? "completed" : "airing", premiere.toISOString().slice(0, 10), when.time, TZ, EPISODES, CAST.length]
    );
    // (As a season that's been set up, so its pages don't say they're getting it ready.)
    await pool.query(`INSERT INTO season_fills (season_id, episodes, done_at) VALUES ($1, false, now()) ON CONFLICT (season_id) DO NOTHING`, [rows[0].id]);
    return rows[0].id;
  };
  const live = await seasonOf(LIVE, LIVE.through + 1, now + airsIn * 3600e3);
  const own = await seasonOf(OWN, EPISODES + 8, now); // its finale eight weeks ago
  const one = await seasonOf(ONE, ONE.through + 1, now + oneIn * 3600e3);

  const { hashPassword } = await import("better-auth/crypto");
  const users = {};
  for (const [seat, username] of SEATS) {
    if (!username) continue;
    users[seat] = id();
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, 'user', now(), now())`, [users[seat], seat, `${username}@example.invalid`, username]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), users[seat], await hashPassword(PASSWORD)]);
  }
  const couch = (await pool.query(`INSERT INTO couches (name, created_by) VALUES ('ZT Replace', $1) RETURNING id`, [users.Sam])).rows[0].id;
  for (const [seat, userId] of Object.entries(users)) await pool.query(`INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)`, [couch, userId, seat === "Sam" ? "owner" : "member"]);

  const made = {};
  for (const [slug, name, season, seasonId, code] of [["zt-rp-live", "Fantasy league", LIVE, live, "RPLIVE"], ["zt-rp-own", "Winter rewatch", OWN, own, "RPOWNZ"], ["zt-rp-one", "Couch Cup", ONE, one, "RPONEZ"], ["zt-rp-both", "Winter Cup", OWN, own, "RPBOTH"]]) {
    const isOwn = season === OWN;
    const state = buildState(season, { own: isOwn, swaps: args.includes("--swaps"), two: args.includes("--two"), both: slug === "zt-rp-both", merge: args.includes("--merge=later") ? "later" : args.includes("--merge") ? "now" : null });
    // The computer player as it would be: picked as it got there.
    await stampAirTimes(pool, state);
    if (isOwn) Bots.catchUpTo(state, 5);
    else Bots.run(state);
    // (Its results came the morning after the last one aired, so that's how long whoever goes first has had.)
    if (season === ONE) S.AsYouGoLogic.lineUp(state, now + (oneIn - 6.5 * 24) * 3600e3);
    const { rows } = await pool.query(`INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`, [name, slug, code, JSON.stringify(state), users.Sam, couch]);
    made[slug] = { leagueId: rows[0].id, seasonId };
    for (const [seat, , liveMark, ownMark, oneMark] of SEATS) {
      if (!users[seat]) continue;
      const mark = isOwn ? ownMark : season === ONE ? oneMark : liveMark;
      await pool.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)`, [rows[0].id, users[seat], pid(seat), seat === "Sam" ? "commissioner" : "member", mark]);
      await pool.query(`INSERT INTO show_follows (user_id, season_id, seen_through, following) VALUES ($1, $2, $3, true) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = EXCLUDED.seen_through`, [users[seat], seasonId, mark]);
    }
  }
  return { couch, users, live: made["zt-rp-live"], own: made["zt-rp-own"], one: made["zt-rp-one"], both: made["zt-rp-both"] };
}

if (require.main === module) {
  const url = new URL(process.env.AUTH_DATABASE_URL);
  const db = (process.argv.find((a) => a.startsWith("--db=")) ?? "").slice(5);
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("Local databases only");
  if (db) url.pathname = `/${db}`;
  const pool = new Pool({ connectionString: url.href });
  const [cmd, ...args] = process.argv.slice(2);
  (cmd === "up" ? up(pool, args).then((m) => console.log(JSON.stringify(m))) : cmd === "down" ? down(pool).then(() => console.log("[zt] down")) : Promise.reject(new Error("usage: up [--airs-in=H] [--swaps] [--two] [--merge[=later]] | down")))
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { up, down, slugId, pid, PASSWORD, SEATS, TEAMS, ONES, LIVE, OWN, ONE };
