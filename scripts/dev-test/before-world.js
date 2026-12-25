// Dev-only test bank: games in the middle of their season as the code BEFORE this one left them, for the look a change to a running game needs: what each
// person meets the first time they open it on the new code. (Made for the replacements, 2026-12-25: a show's games had waiver weeks till then.)
//
//   git worktree add --detach <folder> <the release before>      (its node_modules a junction to this one's: CLAUDE.md's rule for taking it down again)
//   node scripts/dev-test/before-world.js up --before=<folder> [--db=<a local database>] [--airs-in=30] [--ran] [--auto] [--live-season=984]
//        --ran: the live games' last claims have already been taken, and free agents are open till the next episode. --auto: the live games fill a place nobody
//        picked for (left out, it stays empty, as the couch's own Survivor 51 game had it).
//   node scripts/dev-test/before-world.js down [--db=…]
//
// Every episode, week and claim is played by that folder's own engine and waiver clock (its state-logic.js, bot-logic.js, server/waivers.js), a week at a time
// at the hour it would have been; only the rows are written here. Nothing opens a game after that, so whoever does first is the first on the new code.
//
// Sam runs the games; Rose, Mo and Kim play them; Dev is a computer player. All zt-pass-12345: zt_bfsam, zt_bfrose, zt_bfmo, zt_bfkim.
//   zt-bf-live   "Fantasy league"   Survivor 984, airing weekly, seven episodes in, shared teams of five. Brady and Patt went out in Episode 7 and its week is
//                                   open. Sam's claim is in (Kilby for Brady, else Mike); Rose has lost Patt and not claimed; Mo has lost Brady and hasn't watched
//                                   it; Kim has had a place empty since Jenna went out in Episode 4.
//   zt-bf-one    "Couch Cup"        Survivor 983, three episodes in: an Outlast, three each and nobody on two teams. Rose (Patt) and Mo (Rob) both claimed Kilby
//                                   first; Sam has had a place empty since Jenna went out in Episode 2; Kim is on Episode 2.
//   zt-bf-own    "Winter rewatch"   Survivor 982, finished, everybody at their own pace: Sam on Episode 5, Rose on 9, Mo and Kim on 4. Shared, so its weeks had all
//                                   run on the season as it ended, and the app had filled everybody's places as far as the finale.
//   zt-bf-both   "Winter Cup"       The same season, three each and nobody on two teams, so its week waits for the last of them: open after Episode 4, Mo's claim
//                                   in (Mike for Jelly, else Ori), Kim's Eric out and nothing claimed. Sam (on 5) lost Brady in it, and Rose (on 9) lost Patt and
//                                   Lewis: both were told to wait for everyone.
//
// Every row is keyed on the "zt-bf-" slugs, the "zt-before" season names and the zt_bf usernames, so `down` can't touch real data. Local databases only.
require("dotenv").config({ path: ".env.local", quiet: true });
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const R = require("./replace-fixture.js");

const PASSWORD = "zt-pass-12345", TZ = "America/New_York", EPISODES = 13, HOUR = 3600e3;
const LIVE = { season: 984, name: "zt-before-live", through: 7 };
const ONE = { season: 983, name: "zt-before-one", through: 3 };
const OWN = { season: 982, name: "zt-before-own", through: EPISODES };
// [seat, username or null for a computer player]; and how far each has watched, game by game.
const SEATS = [["Sam", "zt_bfsam"], ["Rose", "zt_bfrose"], ["Mo", "zt_bfmo"], ["Kim", "zt_bfkim"], ["Dev", null]];
const NAMES = SEATS.map(([n]) => n);
const GAMES = [
  {
    slug: "zt-bf-live", name: "Fantasy league", code: "BFLIVE", on: LIVE, marks: { Sam: 7, Rose: 7, Mo: 6, Kim: 7 },
    teams: { Sam: ["Brady", "Maggie", "Carter", "Sharonda", "Devin"], Rose: ["Patt", "Sharonda", "Lewis", "Alexis", "Eric"], Mo: ["Brady", "Kristin", "Mike", "Carter", "Jelly"], Kim: ["Jenna", "Kilby", "Thien An", "Devin", "Eric"], Dev: ["Ori", "Mike", "Cristian", "Maggie", "Eric"] },
    out: [["Ana", 1], ["Rob", 2], ["Linnea", 3], ["Jenna", 4], ["Alexis", 5], ["Aaliyah", 6], ["Brady", 7], ["Patt", 7]],
    claims: { 5: { Rose: [["Alexis", "Kristin"]] }, 7: { Sam: [["Brady", "Kilby"], ["Brady", "Mike"]] } },
    settings: { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: 2, benchFill: 1, ownershipMode: "shared", waiverWindows: { schedule: "every", every: 3, swaps: 1 } },
  },
  {
    slug: "zt-bf-one", name: "Couch Cup", code: "BFONEZ", on: ONE, marks: { Sam: 3, Rose: 3, Mo: 3, Kim: 2 },
    teams: { Sam: ["Maggie", "Carter", "Jenna"], Rose: ["Patt", "Sharonda", "Lewis"], Mo: ["Rob", "Jelly", "Devin"], Kim: ["Thien An", "Eric", "Cristian"], Dev: ["Brady", "Alexis", "Aaliyah"] },
    out: [["Ana", 1], ["Jenna", 2], ["Patt", 3], ["Rob", 3]],
    claims: { 3: { Rose: [["Patt", "Kilby"], ["Patt", "Ori"]], Mo: [["Rob", "Kilby"], ["Rob", "Mike"]] } },
    settings: { leagueTypeId: "classic-draft", teamSize: 3, ownershipMode: "exclusive", replenishOrderBy: "leastPoints", waiverWindows: { schedule: "manual", every: 3, swaps: 0 } },
  },
  {
    slug: "zt-bf-own", name: "Winter rewatch", code: "BFOWNZ", on: OWN, marks: { Sam: 5, Rose: 9, Mo: 4, Kim: 4, Dev: 5 }, auto: true,
    teams: R.TEAMS,
    out: [["Ana", 1], ["Rob", 2], ["Linnea", 3], ["Jenna", 4], ["Jelly", 4], ["Brady", 5], ["Patt", 6], ["Aaliyah", 6], ["Lewis", 7], ["Kilby", 8], ["Devin", 9], ["Eric", 10], ["Alexis", 10], ["Sharonda", 11], ["Cristian", 11], ["Carter", 12], ["Ori", 12]],
    settings: { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: 2, benchFill: 1, ownershipMode: "shared", waiverWindows: { schedule: "manual", every: 3, swaps: 0 } },
  },
  {
    slug: "zt-bf-both", name: "Winter Cup", code: "BFBOTH", on: OWN, marks: { Sam: 5, Rose: 9, Mo: 4, Kim: 4, Dev: 5 }, auto: true,
    teams: { Sam: ["Brady", "Maggie", "Thien An"], Rose: ["Patt", "Sharonda", "Lewis"], Mo: ["Rob", "Jelly", "Devin"], Kim: ["Carter", "Eric", "Cristian"], Dev: ["Kristin", "Alexis", "Aaliyah"] },
    out: [["Ana", 1], ["Rob", 2], ["Linnea", 3], ["Jelly", 4], ["Eric", 4], ["Brady", 5], ["Patt", 6], ["Aaliyah", 6], ["Lewis", 7], ["Kilby", 8], ["Devin", 9], ["Jenna", 10], ["Alexis", 10], ["Sharonda", 11], ["Cristian", 11], ["Carter", 12], ["Thien An", 12]],
    claims: { 2: { Mo: [["Rob", "Kilby"]] }, 4: { Mo: [["Jelly", "Mike"], ["Jelly", "Ori"]] } },
    settings: { leagueTypeId: "active-roster", activeSlots: 3, benchSlots: 0, benchFill: 1, ownershipMode: "exclusive", waiverWindows: { schedule: "manual", every: 3, swaps: 0 } },
  },
];
const CAST = ["Brady", "Maggie", "Carter", "Sharonda", "Devin", "Patt", "Lewis", "Eric", "Kristin", "Mike", "Jelly", "Kilby", "Thien An", "Ori", "Cristian", "Alexis", "Aaliyah", "Linnea", "Ana", "Rob", "Jenna"];
const TRIBES = [["Blue", "#5089c9"], ["Orange", "#f2804b"], ["Teal", "#35b5a5"]];
const FORM = { Kristin: 9, Mike: 8, Kilby: 8, "Thien An": 7, Lewis: 7, Eric: 6, Cristian: 6, Jelly: 6, Maggie: 9, Carter: 6, Sharonda: 6, Devin: 7, Brady: 7, Ori: 5, Alexis: 4, Patt: 3, Aaliyah: 3, Linnea: 3, Ana: 1, Rob: 2, Jenna: 2 };
const MOMENTS = ["individualImmunity", "tribeImmunity", "rewardWin", "survivedVotes", "zeroVotesSafe", "idolFound", "wentOnJourney", "chosenForReward", "votedWithMajority"];

const { slugId, pid } = R;
const id = () => Array.from(crypto.randomBytes(24), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const roll = (s) => crypto.createHash("sha1").update(s).digest().readUInt32BE(0) / 2 ** 32;
/** The wall-clock date and time in TZ of an instant, so an episode airs exactly when asked. */
function local(instant) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(instant).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** The code before this one, whole: its engine, its computer players, its waiver clock. */
function codeOf(folder) {
  const root = path.resolve(folder), src = (f) => path.join(root, "src", f);
  const jiti = require("jiti")(path.join(root, "scripts", "x.js"), { alias: { "@db": path.join(root, "db"), "@": path.join(root, "src") } });
  return { S: require(src("lib/game/state-logic.js")), Bots: require(src("lib/game/bot-logic.js")), Waivers: require(src("lib/server/waivers.js")), stampAirTimes: jiti(src("lib/server/air-times.ts")).stampAirTimes };
}

function newState({ S }, g, auto) {
  const own = g.on === OWN, tribes = TRIBES.map(([name, color]) => ({ id: "t-" + name.toLowerCase(), name, color }));
  const state = S.migrateLeagueState({
    settings: { ...g.settings, showId: "survivor", showFormat: "survivor", wikiSeason: g.on.season, startEpisode: 1, setupComplete: true, replaceRule: "always", autoFill: !!(g.auto || auto), waiverFeel: "balanced", waiverProcessHours: 24 },
    players: SEATS.map(([name, username]) => ({ id: pid(name), name, color: "#888", active: true, disabled: false, ...(username ? {} : { automated: true, botLevel: "solid" }) })),
    draftOrder: NAMES.map(pid),
    tribes,
    castaways: CAST.map((name, i) => ({
      id: slugId(name), name, tribeId: tribes[i % 3].id, photoUrl: `/photos/s51/${name.toLowerCase().replace(/ /g, "_")}.jpg`, status: "active", placementOrder: null, exitMethod: null, exitEpisodeId: null,
      acquiredVia: "draft", formerOwnerId: null, departedVia: null, ownerIds: NAMES.filter((who) => g.teams[who].includes(name)).map(pid),
    })),
    episodes: Array.from({ length: own ? EPISODES : 1 }, (_, i) => ({ id: `ep${i + 1}`, number: i + 1, events: [], scoringEvents: [], bets: [], picks: [], lineups: {} })),
  });
  S.WaiverLogic.mirrorLegacy(state);
  state.draftPicksMade = NAMES.length * g.teams.Sam.length;
  if (g.settings.activeSlots) for (const who of NAMES) state.episodes[0].lineups[pid(who)] = g.teams[who].slice(0, 3).map(slugId);
  if (g.settings.ownershipMode === "shared") state.blindDraft = { ...state.blindDraft, lockedPlayerIds: NAMES.map(pid), revealedAt: new Date(Date.now() - 60 * 24 * HOUR).toISOString() };
  return state;
}
const epId = (state, n) => state.episodes.find((e) => e.number === n).id;
function playEpisode({ S }, state, g, n) {
  const ep = epId(state, n);
  for (const c of state.castaways.filter((x) => x.status === "active"))
    for (const what of MOMENTS) if (roll(`${c.name}:${n}:${what}`) < (FORM[c.name] ?? 4) / (what === "individualImmunity" ? 160 : what === "votedWithMajority" ? 16 : 34)) S.addScoringEvent(state, ep, what, c.id);
  for (const [name] of g.out.filter((x) => x[1] === n)) S.addElimination(state, ep, slugId(name), "Voted Out");
}

async function down(pool) {
  await pool.query(`DELETE FROM leagues WHERE slug LIKE 'zt-bf-%'`);
  await pool.query(`DELETE FROM couches WHERE name = 'ZT Before'`);
  await pool.query(`DELETE FROM show_seasons WHERE name = ANY($1)`, [[LIVE.name, ONE.name, OWN.name]]);
  await pool.query(`DELETE FROM "user" WHERE username = ANY($1)`, [SEATS.map((s) => s[1]).filter(Boolean)]);
}

async function up(pool, args = []) {
  const say = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) ?? `--${k}=${d}`).slice(k.length + 3);
  if (!say("before", "")) throw new Error("--before=<a folder with the release before this one checked out>");
  const old = codeOf(say("before", "")), airsIn = Number(say("airs-in", 30)), ran = args.includes("--ran"), auto = args.includes("--auto");
  LIVE.season = Number(say("live-season", 984));
  await down(pool);
  const now = Date.now();
  const { rows: show } = await pool.query(`SELECT id FROM shows WHERE slug = 'survivor'`);
  for (const s of [LIVE, ONE, OWN]) {
    const over = s === OWN, first = over ? EPISODES + 8 : s.through + 1;
    const when = local(new Date(over ? now : now + (ran ? Math.min(airsIn, 20) : airsIn) * HOUR));
    const premiere = new Date(`${when.date}T12:00:00Z`);
    premiere.setUTCDate(premiere.getUTCDate() - 7 * (first - 1));
    s.id = (
      await pool.query(
        `INSERT INTO show_seasons (show_id, season_number, name, status, premiere_date, air_time, air_tz, episode_count, results_by, cast_size${over ? ", finale_date" : ""})
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'leagues', $9${over ? ", ($5::date + 84)" : ""}) RETURNING id`,
        [show[0].id, s.season, s.name, over ? "completed" : "airing", premiere.toISOString().slice(0, 10), when.time, TZ, EPISODES, CAST.length]
      )
    ).rows[0].id;
    await pool.query(`INSERT INTO season_fills (season_id, episodes, done_at) VALUES ($1, false, now()) ON CONFLICT (season_id) DO NOTHING`, [s.id]);
  }
  const { hashPassword } = await import("better-auth/crypto");
  const users = {};
  for (const [seat, username] of SEATS) {
    if (!username) continue;
    users[seat] = id();
    await pool.query(`INSERT INTO "user" (id, name, email, "emailVerified", username, "displayUsername", role, "createdAt", "updatedAt") VALUES ($1, $2, $3, true, $4, $4, 'user', now(), now())`, [users[seat], seat, `${username}@example.invalid`, username]);
    await pool.query(`INSERT INTO account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt") VALUES ($1, $2, 'credential', $2, $3, now(), now())`, [id(), users[seat], await hashPassword(PASSWORD)]);
  }
  const couch = (await pool.query(`INSERT INTO couches (name, created_by) VALUES ('ZT Before', $1) RETURNING id`, [users.Sam])).rows[0].id;
  for (const [seat, userId] of Object.entries(users)) await pool.query(`INSERT INTO couch_members (couch_id, user_id, role) VALUES ($1, $2, $3)`, [couch, userId, seat === "Sam" ? "owner" : "member"]);

  const made = {}, client = await pool.connect();
  try {
    for (const g of GAMES) {
      const { rows } = await client.query(`INSERT INTO leagues (name, slug, join_code, state, created_by, couch_id) VALUES ($1, $2, $3, '{}'::jsonb, $4, $5) RETURNING id`, [g.name, g.slug, g.code, users.Sam, couch]);
      const leagueId = rows[0].id, state = newState(old, g, auto), log = [];
      for (const [seat] of SEATS) {
        if (!users[seat]) continue;
        await client.query(`INSERT INTO league_memberships (league_id, user_id, player_id, role, results_seen_through) VALUES ($1, $2, $3, $4, $5)`, [leagueId, users[seat], pid(seat), seat === "Sam" ? "commissioner" : "member", g.marks[seat]]);
        await client.query(`INSERT INTO show_follows (user_id, season_id, seen_through, following) VALUES ($1, $2, $3, true) ON CONFLICT (user_id, season_id) DO UPDATE SET seen_through = EXCLUDED.seen_through`, [users[seat], g.on.id, g.marks[seat]]);
      }
      // Its waiver clock, as the old code ran it: at `t`.
      const clock = async (t) => {
        await old.stampAirTimes(client, state);
        for (let i = 0; i < 20; i++) {
          const did = await old.Waivers.syncWaivers(client, leagueId, state, t);
          if (!did.length) break;
          log.push(...did.map((e) => `${e.type} ${e.episode}`));
        }
      };
      const claim = async (n) => {
        for (const [who, pairs] of Object.entries(g.claims?.[n] ?? {})) {
          // (Whoever the app put on somebody's team by then, --auto, isn't there to ask for.)
          const free = pairs.filter(([, a]) => g.on === OWN || old.S.MidSeasonLogic.isAvailableFor(state, slugId(a), pid(who), "replace"));
          // (A folder new enough to replace this one as you go has no week to claim in: it's a pick.)
          const A = old.S.AsYouGoLogic;
          if (A?.kind(state)) {
            if (free.length) A.take(state, pid(who), n, slugId(free[0][0]), slugId(free[0][1]), { via: "pick" });
            continue;
          }
          const r = await old.Waivers.saveClaim(client, leagueId, state, pid(who), { pairs: free.map(([o, a]) => ({ dropId: slugId(o), addId: slugId(a) })) }, users[who]);
          if (r.error) throw new Error(`${g.slug} Episode ${n}, ${who}: ${r.error}`);
        }
      };
      if (g.on === OWN) {
        // The season filled in as it is for a couch that adds an old one: an episode's results after another's, minutes apart, with nobody past the first.
        old.S.GhostLogic.paceAll(state, 1);
        const seat = (name) => state.players.find((p) => p.id === pid(name));
        for (const who of NAMES) seat(who).lateJoin = { ...seat(who).lateJoin, startEpisode: 1, catchingUp: true, seenThrough: 0 };
        for (let n = 1; n <= EPISODES; n++) {
          playEpisode(old, state, g, n);
          if (n === EPISODES) for (const [name, method] of [["Mike", "Runner-up"], ["Kristin", "Sole Survivor"]]) old.S.addElimination(state, epId(state, EPISODES), slugId(name), method);
          await clock(now - 30 * 24 * HOUR + n * 2 * 60e3);
        }
        const last = Math.max(...Object.values(g.marks));
        for (let n = 0; n <= last; n++) {
          for (const who of NAMES) {
            const to = Math.min(n, g.marks[who]);
            seat(who).lateJoin = { ...seat(who).lateJoin, startEpisode: 1, catchingUp: true, seenThrough: to };
          }
          await clock(now - (last - n + 1) * HOUR);
          await claim(n);
          await clock(now - (last - n + 0.5) * HOUR);
        }
      } else {
        for (let n = 1; n <= g.on.through; n++) {
          playEpisode(old, state, g, n);
          old.S.ensureNextEpisode(state);
          await old.stampAirTimes(client, state);
          const aired = Date.parse(state.episodes.find((e) => e.number === n + 1).airsAt) - 7 * 24 * HOUR;
          await clock(aired + 14 * HOUR);
          await claim(n);
          if (n < g.on.through) for (const h of [-20, -1, 1]) await clock(aired + (7 * 24 + h) * HOUR);
          else await clock(now);
        }
      }
      await client.query(`UPDATE leagues SET state = $2 WHERE id = $1`, [leagueId, JSON.stringify(state)]);
      const W = old.S.WaiverLogic, p = W.periods(state).slice(-1)[0];
      made[g.slug.slice(6)] = { leagueId, seasonId: g.on.id, week: p ? `${p.phase} after Episode ${p.episode}` : "none", moves: (state.midSeason?.log ?? []).length, log };
    }
  } finally {
    client.release();
  }
  return { couch, users, ...made };
}

if (require.main === module) {
  const url = new URL(process.env.AUTH_DATABASE_URL), db = (process.argv.find((a) => a.startsWith("--db=")) ?? "").slice(5);
  if (!/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error("Local databases only");
  if (db) url.pathname = `/${db}`;
  // (The old code's own pool, where its modules make one, is on the same database.)
  process.env.AUTH_DATABASE_URL = url.href;
  const pool = new Pool({ connectionString: url.href });
  const [cmd, ...args] = process.argv.slice(2);
  (cmd === "up" ? up(pool, args).then((m) => console.log(JSON.stringify(m, null, 1))) : cmd === "down" ? down(pool).then(() => console.log("[zt] down")) : Promise.reject(new Error("usage: up --before=<folder> [--airs-in=H] [--ran] [--auto] | down")))
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}

module.exports = { up, down, GAMES, SEATS, PASSWORD };
