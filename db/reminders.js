// Reminders before an episode airs (db/migrations/0033): about a day before, and again about two
// hours before, push anyone whose lineup, Eliminator Pool pick or a prediction for that episode is
// still open, or who has questions, bets, trivia or calls still to answer (remindSheets). What counts as "open" is the action bar's own rule (src/lib/game/action-items.js), so
// a reminder never says something the app doesn't.
//
// And a draft whose set time has come (openDrafts), and the top scorer's twist still to choose (remindTwist), each below.
//
//   node db/reminders.js          # send whatever is due now
//   node db/reminders.js --dry    # say what would be sent, send and record nothing
//
// An episode whose listing gives its day and no hour (most streaming services': src/lib/game/day-only.js) has one reminder in place of the
// two, on the evening before in the reader's own zone. A game played live closes at midnight as that day begins (air-schedule.js dayLock), and the
// reminder says so: "Set your lineup by midnight tonight". A game that was going before it did hears it once in Recent changes (sayMidnight).
//
// Run hourly by .github/workflows/reminders-waivers.yml, before waivers.js. Each (person,
// league, kind, episode, window) is sent at most once -- reminder_log's primary key -- so running it
// more often only makes it more punctual.
//
// Only leagues following a real season's air schedule: the league's show/season must be in the
// catalog with a schedule and still airing (season-clock.js isSeasonLive), and a catching-up league
// is skipped -- it plays at its own pace, not the broadcast's.
//
// (Commissioners' morning-after push to fill in results went in settings Round 1, C4 and BACKLOG 235: results settle on their
// own since 2026-11-20, so it told runners to copy and paste for nothing.)
//
// And one after an episode airs, for someone a Commissioner lets play at their own pace (docs/PLAN-own-pace-games.md: Backstage ›
// Members' switch, player.ownPace): once its air time has passed, while they haven't watched it and the next hasn't aired, one push
// that its lineup or pick is still theirs to set before they watch (StateLogic.GhostLogic.lateWindow; window 'late' in
// reminder_log, so once an episode). Their mark is their follow's (show_follows.seen_through); someone who sees results as they
// come in, or whose mark moves along by itself (Live), is never behind and hears nothing.
//
// And the players' "Final results are in" (the user, 2026-10-29): at 12:00 noon the day after an episode airs, in the season's
// zone (src/lib/game/final-results.js), to everyone on its games once its results are final, once per person and episode (the
// bell's key final:<season>:<n>, the one push-events.ts writes when final results land after that time instead). Within a day
// of that time, so a job that was down still sends it that afternoon.
require("dotenv").config({ path: ".env.local", quiet: true });
const { Pool } = require("pg");
const Air = require("../src/lib/game/air-schedule.js");
const { dayOnly, dayOf } = require("../src/lib/game/day-only.js");
const StateLogic = require("../src/lib/game/state-logic.js");
const { actionItems } = require("../src/lib/game/action-items.js");
const { sendPush } = require("../src/lib/server/push-core.js");
const { sendOpened } = require("../src/lib/server/draft-pushes.js");
const { remindMessage, shortEp } = require("../src/lib/server/remind-moves.js");
const { loadSeasons, isSeasonLive } = require("./season-clock.js");
const { seasonTail } = require("../src/lib/game/season-name.js");
const SheetDues = require("./sheet-dues.js");
const { finalResultsAt } = require("../src/lib/game/final-results.js");
const { sayOf, who } = require("./job-log.js");

const HOUR = 60 * 60 * 1000;
// Checked nearest-first: inside 2 hours is the "2h" reminder even if the 24h one never went out (the
// job wasn't running, or the lineup was only left open late), so nobody gets two at once.
const WINDOWS = [
  { id: "2h", within: 2 * HOUR },
  { id: "24h", within: 24 * HOUR },
];
// ("pickup": somebody to replace before this one, in a game that replaces as you go. A sport's claim is optional, so nobody's reminded of one.)
const REMINDABLE = new Set(["lineup", "pick", "prediction", "blindDraft", "pickup"]);
// The morning after airtime (9am in the season's zone, at least six hours after it aired): morningAfter, which the final
// results' time is reckoned from.
const MORNING = "09:00";
const MORNING_GAP = 6 * HOUR;
// The final results' push: from its time, for a day.
const FINAL_LASTS = 24 * HOUR;

// The evening before one with no hour said: from 6 PM till 10, so an hour the job missed is made up and nobody's woken.
const EVE = [18, 22];
function windowFor(airAt, now, tz = null) {
  const left = airAt.getTime() - now.getTime();
  if (left <= 0) return null;
  if (dayOnly(airAt.getTime())) {
    const zone = zoneOf(tz);
    const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(now));
    const eve = Air.localDate(now, zone) === Air.addDays(dayOf(airAt.getTime()), -1);
    return eve && hour >= EVE[0] && hour < EVE[1] ? WINDOWS[1] : null;
  }
  return WINDOWS.find((w) => left <= w.within) || null;
}

/** A zone somebody's phone gave, or New York's where it gave none we know. */
function zoneOf(tz) {
  try {
    if (tz) return new Intl.DateTimeFormat("en-US", { timeZone: tz }).resolvedOptions().timeZone;
  } catch {
    // Not a zone.
  }
  return "America/New_York";
}
/** An episode's start, marked where nobody has said its hour, and when a game's moves close for it (src/lib/server/air-times.ts, the same). */
const closesOf = (season, n, state) => (StateLogic.GhostLogic.ownPace(state) ? null : Air.dayLock(season.schedule, n, season.wikiAirDates)) || startOf(season, n);
const startOf = (season, n) => Air.episodeAirTime(season.schedule, n, season.wikiAirDates);

function whenText(airAt, now) {
  const hours = Math.max(1, Math.round((airAt.getTime() - now.getTime()) / HOUR));
  return hours === 1 ? "in about an hour" : `in about ${hours} hours`;
}

/** The first 9am (season time) at least six hours after `airAt`: "the morning after". */
function morningAfter(airAt, tz) {
  let date = Air.localDate(new Date(airAt.getTime() + MORNING_GAP), tz);
  let at = Air.zonedToUtc(date, MORNING, tz);
  if (at.getTime() < airAt.getTime() + MORNING_GAP) {
    const next = new Date(`${date}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    date = next.toISOString().slice(0, 10);
    at = Air.zonedToUtc(date, MORNING, tz);
  }
  return at;
}

/** An athlete as the couch says them: their surname (a suffix kept off: "Cook", never "III"), a team defense its team's
 *  ("Patriots D/ST"). */
function surname(name) {
  const w = String(name || "").trim().split(/\s+/);
  if (/D\/ST$/.test(name)) return w.slice(-2).join(" ");
  const last = w[w.length - 1] || "";
  return /^(Jr\.?|Sr\.?|II|III|IV|V)$/i.test(last) && w.length > 1 ? w[w.length - 2] : last;
}
/** "in 20 minutes" under the hour (to the five), else as the reminders say it ("in about 2 hours"). */
function soonText(at, now) {
  const mins = (at.getTime() - now.getTime()) / 60000;
  return mins < 55 ? `in ${Math.max(5, Math.round(mins / 5) * 5)} minutes` : whenText(at, now);
}
const andList = (xs) => (xs.length <= 1 ? xs[0] || "" : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * BACKLOG 471 (the e3x review: "nothing before kickoff"): a sport's draft whose whole team counts (the Game-night draft: nothing to
 * set after it) tells each seat, in the two hours before its game, who they've got: "Bills at Patriots kicks off in about an hour ·
 * Your team: Allen, Henry and Shakir", with the captain where the game has one ("Allen is your captain: change it until kickoff").
 * Once per person and game (the bell's key). Reminders before an episode, as the others are (the person's switch).
 */
async function remindKickoff(pool, leagues, now, opts) {
  let sent = 0;
  for (const league of leagues) {
    try {
      const st = league.state;
      if (!StateLogic.StatsLogic.wholeTeam(st) || !(st.castaways || []).some((c) => (c.ownerIds || []).length)) continue;
      const settings = st.settings || {};
      const { rows } = await pool.query(
        `SELECT ss.id AS season_id, e.number, e.air_at, e.title FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
           JOIN season_episodes e ON e.season_id = ss.id
          WHERE s.slug = $1 AND ss.season_number::text = $2 AND e.air_at > $3 AND e.air_at <= $4 ORDER BY e.number LIMIT 1`,
        [settings.showId, String(settings.wikiSeason), now, new Date(now.getTime() + 2 * HOUR)]
      );
      const game = rows[0];
      if (!game) continue;
      const ep = (st.episodes || []).find((e) => e.number === game.number);
      if (ep && StateLogic.episodeHasResults(ep)) continue;
      const { rows: seats } = await pool.query("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL AND player_id IS NOT NULL", [league.id]);
      const times = StateLogic.ActiveRosterLogic.captainTimes(st);
      const what = game.title ? String(game.title).replace(/^(.*) at (.*)$/, (_, a, b) => `${surname(a)} at ${surname(b)}`) : league.name;
      for (const seat of seats) {
        // In the order they picked them, however they picked (PickOrder: a private draft's own order too).
        const n = new Map(StateLogic.PickOrder.of(st, seat.player_id).map((id, i) => [id, i]));
        const team = (st.castaways || []).filter((c) => (c.ownerIds || []).includes(seat.player_id)).sort((a, b) => (n.get(a.id) ?? 99) - (n.get(b.id) ?? 99));
        if (!team.length) continue;
        const cap = times && ep ? StateLogic.ActiveRosterLogic.captainFor(st, ep.id, seat.player_id) : null;
        const capName = cap ? surname(team.find((c) => c.id === cap)?.name) : null;
        const words = {
          title: `${what} kicks off ${soonText(new Date(game.air_at), now)}`,
          body: `Your team: ${andList(team.map((c) => surname(c.name)))}${capName ? `. ${capName} is your captain: change it until kickoff` : ""}.`,
          next: `/show/${game.season_id}/game/${league.id}`,
          tag: `kickoff-${league.id}-${game.number}`,
          key: `kickoff:${league.id}:${game.number}`,
          seasonId: game.season_id,
        };
        sayOf(`[reminders] ${opts.dry ? "(dry) " : ""}kickoff: ${league.name}, ${seat.user_id}: ${words.title} · ${words.body}`);
        if (!opts.dry) await sendPush(pool, [seat.user_id], "reminder", words, { seasonId: game.season_id });
        sent++;
      }
    } catch (e) {
      console.error(`[reminders] kickoff, league ${league.id}:`, e.message);
    }
  }
  return sent;
}

/**
 * Drafts whose set time has come with nobody looking since (lane 7 part 19): opened under the game's row lock, as the first read opens
 * them (league-read.ts settleStamped), so whichever gets there first tells its people, once. Any season: a draft is before the premiere.
 */
async function openDrafts(pool, now, opts) {
  const only = Array.isArray(opts.leagueIds) && opts.leagueIds.length ? opts.leagueIds : null;
  const { rows } = await pool.query(
    `SELECT id, name, state FROM leagues WHERE deleted_at IS NULL AND COALESCE(state->'settings'->>'archivedAt', '') = '' AND state->'settings'->>'draftScheduledAt' IS NOT NULL
        AND state->>'draftStartedAt' IS NULL AND COALESCE((state->>'draftPicksMade')::int, 0) = 0${only ? " AND id = ANY($1::uuid[])" : ""}`,
    only ? [only] : []
  );
  let sent = 0;
  for (const { id, name, state: seen } of rows) {
    if (!StateLogic.DraftLogic.openDue(seen, now.getTime())) continue;
    const client = await pool.connect();
    let state = null;
    try {
      await client.query("BEGIN");
      const { rows: r } = await client.query("SELECT state FROM leagues WHERE id = $1 FOR UPDATE", [id]);
      const s = r[0] && r[0].state;
      if (s && StateLogic.DraftLogic.openByTime(s, now.getTime())) {
        state = s;
        if (!opts.dry) await client.query("UPDATE leagues SET state = $1, updated_at = now() WHERE id = $2", [JSON.stringify(s), id]);
      }
      await client.query(state && !opts.dry ? "COMMIT" : "ROLLBACK");
    } catch (e) {
      await client.query("ROLLBACK").catch(() => {});
      state = null;
      console.error(`[reminders] opening the draft of ${id}:`, e.message);
    } finally {
      client.release();
    }
    if (!state) continue;
    const { rows: ss } = await pool.query("SELECT ss.id, sh.kind FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id WHERE sh.slug = $1 AND ss.season_number::text = $2", [state.settings.showId, String(state.settings.wikiSeason)]);
    sent += await sendOpened(pool, state, { id, name, seasonId: ss[0]?.id ?? null, sport: ss[0]?.kind === "sport" }, { dry: opts.dry, log: (l) => sayOf(`[reminders] ${opts.dry ? "(dry) " : ""}draft open: ${l}`) });
  }
  return sent;
}

/**
 * The top scorer's twist, still to choose (lane 7 part 19): a day and two hours before it closes (hours before the episode airs, so the
 * episode's own reminder would come too late), to its chooser alone, once they've watched the episode that made it theirs: until then it
 * would tell them who scored most.
 */
async function remindTwist(pool, league, seasons, now, opts) {
  const T = StateLogic.TwistLogic;
  const settings = league.state.settings || {};
  const season = seasons.get(`${settings.showId}|${settings.wikiSeason}`);
  if (!season || !T.of(league.state) || StateLogic.RevealLogic.isCatchingUp(league.state)) return 0;
  const state = JSON.parse(JSON.stringify(league.state));
  for (const ep of state.episodes || []) {
    const at = closesOf(season, ep.number, state);
    if (at) ep.airsAt = at.toISOString();
  }
  const { rows } = await pool.query(`SELECT episode, player_id AS "playerId", twist, filed, how FROM twist_choices WHERE league_id = $1`, [league.id]);
  for (const r of rows) {
    const ep = r.filed && state.episodes.find((e) => e.number === r.episode);
    if (ep) ep.twist = { id: r.twist, by: r.playerId, how: r.how || "fallback" };
  }
  const { rows: members } = await pool.query(
    `SELECT m.user_id, m.player_id, f.seen_through, COALESCE(CASE WHEN f.results IS NOT NULL THEN f.results = 'now' END, us.show_results_immediately, false) AS immediate
       FROM league_memberships m
       LEFT JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = $2
       LEFT JOIN user_settings us ON us.user_id = m.user_id
      WHERE m.league_id = $1 AND m.player_id IS NOT NULL AND m.user_id IS NOT NULL`,
    [league.id, season.id]
  );
  let sent = 0;
  for (const m of members) {
    const it = actionItems(state, m.player_id, m.immediate ? null : (m.seen_through ?? 0), { twists: rows, now: now.getTime() }).find((x) => x.kind === "twist");
    const closes = it && it.deadline ? new Date(it.deadline) : null;
    const win = closes && windowFor(closes, now);
    if (!win) continue;
    if (!opts.dry) {
      const { rowCount } = await pool.query("INSERT INTO reminder_log (user_id, league_id, kind, episode_number, reminder_window) VALUES ($1,$2,'twist',$3,$4) ON CONFLICT DO NOTHING", [m.user_id, league.id, it.episode, win.id]);
      if (!rowCount) continue;
    }
    const w = await seasonWords(pool, season);
    const words = {
      title: `${w.ep} ${it.episode}'s twist is yours to choose`,
      body: `${league.name} · ${it.detail} · closes ${whenText(closes, now)}`,
      next: `/show/${season.id}/game/${league.id}`,
      tag: `twist-${league.id}`,
      // The bell drops it once it has closed (notify-prefs.ts reminderHolds) or their choice is in (readNotes).
      key: `twist:${league.id}:${it.episode}:${win.id}:${closes.getTime()}`,
      seasonId: season.id,
      // Moved back behind that episode since, the bell says nothing of who scored most.
      spoils: it.episode - 1,
      safe: { title: `${w.label}: a move is waiting`, body: `${league.name} · watch ${w.ep} ${it.episode - 1} first` },
    };
    sayOf(`[reminders] ${opts.dry ? "(dry) " : ""}${m.user_id} -- ${words.title}: ${words.body}`);
    if (!opts.dry) await sendPush(pool, [m.user_id], "reminder", words, { seasonId: season.id });
    sent++;
  }
  return sent;
}

/** Games made before this were told their moves lock at airtime; from it on, that's how a game on such a show begins. */
const MIDNIGHT_SINCE = "2026-12-27T05:00:00Z";
/**
 * A live game that was going when shows with no hour began to close at midnight (the user, 2026-12-25) hears it once, in Recent changes: nobody's doing,
 * so nobody's name. Only where it's still to matter to it, an episode with a day to come.
 */
async function sayMidnight(pool, airing, now, opts) {
  const shut = [...airing.values()].filter((s) => Object.keys(s.wikiAirDates).some((n) => (Air.dayLock(s.schedule, Number(n), s.wikiAirDates) || 0) > now));
  if (!shut.length) return;
  const { rows } = await pool.query(
    `SELECT l.id, l.name, l.state->'settings'->>'showId' AS slug, l.state->'settings'->>'wikiSeason' AS season FROM leagues l
      WHERE l.deleted_at IS NULL AND l.created_at < $1 AND COALESCE(l.state->'settings'->>'archivedAt', '') = '' AND COALESCE((l.state->'settings'->>'ownPace')::boolean, false) = false
        AND (l.state->'settings'->>'showId', l.state->'settings'->>'wikiSeason') IN (SELECT * FROM unnest($2::text[], $3::text[]))
        AND NOT EXISTS (SELECT 1 FROM league_changes c WHERE c.league_id = l.id AND c.kind = 'lock.midnight')`,
    [MIDNIGHT_SINCE, shut.map((s) => s.slug), shut.map((s) => String(s.season_number))]
  );
  for (const l of rows) {
    if (Array.isArray(opts.leagueIds) && opts.leagueIds.length && !opts.leagueIds.includes(l.id)) continue;
    sayOf(`[reminders] ${opts.dry ? "(dry) " : ""}midnight: ${l.name} is told in Recent changes`);
    if (!opts.dry) await pool.query("INSERT INTO league_changes (batch, league_id, user_id, kind, tier, text) VALUES (gen_random_uuid(), $1, NULL, 'lock.midnight', 1, $2)", [l.id, MIDNIGHT_SAID]);
  }
}
const MIDNIGHT_SAID = "Moves now lock at midnight, as each episode’s day begins: nobody says what time it’s out";

async function runReminders(pool, opts = {}) {
  const now = opts.now || new Date();
  const opened = await openDrafts(pool, now, opts);
  // A sport's draft's kickoff push (BACKLOG 471) first: its season needn't be one the clock below calls airing.
  const onlyK = Array.isArray(opts.leagueIds) && opts.leagueIds.length ? opts.leagueIds : null;
  const { rows: sportLeagues } = await pool.query(
    `SELECT id, name, state FROM leagues WHERE deleted_at IS NULL AND COALESCE(state->'settings'->>'archivedAt', '') = '' AND state->'settings' ? 'statScoring'${onlyK ? " AND id = ANY($1::uuid[])" : ""}`,
    onlyK ? [onlyK] : []
  );
  const kicked = opened + (await remindKickoff(pool, sportLeagues, now, opts));
  const key = (s) => `${s.slug}|${s.season_number}`;
  // Every airing season, for both the players' reminders and the commissioners' results nudge (see the top of the file). The
  // players' went only to seasons with auto-research's switch on until that switch went with paid research; the user chose
  // every airing season (2026-10-29, BACKLOG 23). Each person's own switches still decide what reaches them (push-core.js).
  const airing = new Map((await loadSeasons(pool, "ss.status = 'airing'")).filter((s) => isSeasonLive(s, now)).map((s) => [key(s), s]));
  if (!airing.size && !(await pool.query("SELECT 1 FROM show_seasons WHERE status = 'completed' AND finale_date >= current_date - 3 LIMIT 1")).rows.length) return { sent: kicked };

  // A deleted or archived game (step 10 part 2b) hears nothing.
  // `leagueIds` (a test's own games only: E3's driver, scripts/dev-test/e2e-play.js) keeps the job off every other league.
  const only = Array.isArray(opts.leagueIds) && opts.leagueIds.length ? opts.leagueIds : null;
  const { rows: leagues } = await pool.query(`SELECT id, name, state FROM leagues WHERE deleted_at IS NULL AND COALESCE(state->'settings'->>'archivedAt', '') = ''${only ? " AND id = ANY($1::uuid[])" : ""} ORDER BY name`, only ? [only] : []);
  await sayMidnight(pool, airing, now, opts).catch((e) => console.error("[reminders] midnight:", e.message));
  let sent = kicked;
  // (By name, as Home lists them, so the push opens the move the app puts first.)
  // The players' reminders are gathered across leagues first, then sent one per person, show and episode (the design round's
  // step 8: three linked games are one push, not three), worded by remind-moves.js like a friend's Nudge.
  const queue = new Map();
  for (const league of leagues) {
    try {
      await remindLeague(pool, league, airing, now, opts, queue);
      await remindLate(pool, league, airing, now, opts, queue);
      sent += await remindTwist(pool, league, airing, now, opts);
    } catch (e) {
      // One league's bad state mustn't cost every other league its reminders.
      console.error(`[reminders] league ${league.id}:`, e.message);
    }
  }
  // Never in the way of the lineups and picks gathered above: whatever goes wrong here, those go out, and the log says what was left out.
  try {
    await remindSheets(pool, leagues, airing, now, opts, queue);
  } catch (e) {
    leftOut(`nobody was reminded about questions, bets, trivia or calls this hour (lineups and picks still were): ${e.message}`);
  }
  sent += await sendQueued(pool, queue, now, opts);
  // A season that's ended since (its finale's results final in the morning) still gets its noon push: airing, or completed with
  // its finale in the last few days. Each is cheap unless an episode's final time came in the last day.
  for (const season of await loadSeasons(pool, "ss.status = 'airing' OR (ss.status = 'completed' AND ss.finale_date >= current_date - 3)")) {
    try {
      sent += await finalResults(pool, season, leagues.filter((l) => key({ slug: l.state.settings?.showId, season_number: l.state.settings?.wikiSeason }) === key(season)), now, opts);
    } catch (e) {
      console.error(`[reminders] final results, season ${season.id}:`, e.message);
    }
  }
  return { sent };
}

// The players' final results for one season: each episode whose final time came in the last day, to everyone on a game of it
// whose results for it are final, once each. Worded as push-events.ts words it: no names (who went home was the early push's),
// and for someone who has seen the episode, the reveal again with the final results (Watch the final results: the show's
// ?page=reveal&ep=N). A result still waiting on its sources at that time isn't final yet: push-events.ts tells them when it is.
async function finalResults(pool, season, leagues, now, opts) {
  const tz = season.schedule.airTz || "America/New_York";
  const due = new Map();
  for (const league of leagues) {
    const state = league.state;
    const end = StateLogic.endEpisode(state);
    for (const ep of state.episodes || []) {
      if (StateLogic.resultsStage(ep) !== "final" || (end !== null && ep.number > end)) continue;
      const at = finalResultsAt(Air.episodeAirTime(season.schedule, ep.number, season.wikiAirDates), tz);
      const since = at ? now.getTime() - at.getTime() : -1;
      if (since < 0 || since >= FINAL_LASTS) continue;
      if (!due.has(ep.number)) due.set(ep.number, []);
      due.get(ep.number).push(league.id);
    }
  }
  if (!due.size) return 0;
  const { rows: names } = await pool.query("SELECT name FROM shows WHERE id = $1", [season.show_id]);
  const label = `${names[0]?.name ?? "Your show"}${await tailOf(pool, season)}`;
  let sent = 0;
  for (const [n, leagueIds] of due) {
    // Who the other results pushes reach (push-targets.ts leagueMemberUserIds, ghosts too): not someone still catching up.
    const { rows: seats } = await pool.query("SELECT league_id, user_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[]) AND user_id IS NOT NULL", [leagueIds]);
    const stateOf = new Map(leagues.map((l) => [l.id, l.state]));
    const members = seats.filter((m) => !(m.player_id && StateLogic.GhostLogic.isCatchingUp(stateOf.get(m.league_id), m.player_id)));
    // Each reader's own game, for classic's link.
    const gameOf = new Map(members.map((m) => [m.user_id, m.league_id]));
    const R = `results:${season.id}:${n}`;
    const F = `final:${season.id}:${n}`;
    const message = async (reader) => {
      const { rows: told } = await pool.query("SELECT key FROM notifications WHERE user_id = $1 AND key = ANY($2::text[])", [reader.userId, [R, F]]);
      if (told.some((t) => t.key === F)) return null;
      const { rows: m } = await pool.query(
        // When results show: the season's own choice (settings Round 2, A7), else the account's.
        `SELECT (SELECT seen_through FROM show_follows WHERE user_id = $1 AND season_id = $2) AS mark,
                COALESCE((SELECT results = 'now' FROM show_follows WHERE user_id = $1 AND season_id = $2 AND results IS NOT NULL),
                         (SELECT show_results_immediately FROM user_settings WHERE user_id = $1), false) AS immediate`,
        [reader.userId, season.id]
      );
      const sees = !!m[0]?.immediate || (Number.isInteger(m[0]?.mark) && m[0].mark >= n);
      return {
        title: `Ep ${n} final results are in`,
        body: `${label} · ${sees ? "Every point's in. Watch the final results." : "Reveal when you've watched."}`,
        next: sees ? `/show/${season.id}/tonight?page=reveal&ep=${n}` : `/show/${season.id}/tonight`,
        tag: `results-${season.id}-${n}`,
        key: F,
        seasonId: season.id,
        // Never told it was in at all (results that came final at once): either moment of theirs lets it through.
        ...(told.some((t) => t.key === R) ? {} : { anyOf: ["episodeResults", "finalScores"] }),
      };
    };
    const userIds = [...gameOf.keys()];
    console.log(`[reminders] ${opts.dry ? "(dry) " : ""}final results: ${label} Episode ${n}, ${userIds.length} on its games`);
    if (!opts.dry) await sendPush(pool, userIds, "finalScores", message, { seasonId: season.id });
    sent += userIds.length;
  }
  return sent;
}

/** The after-airtime push for seats playing at their own pace (see the top of the file). */
async function remindLate(pool, league, seasons, now, opts, queue = null) {
  const G = StateLogic.GhostLogic;
  const settings = league.state.settings || {};
  const season = seasons.get(`${settings.showId}|${settings.wikiSeason}`);
  if (!season || StateLogic.RevealLogic.isCatchingUp(league.state)) return 0;
  if (!(league.state.players || []).some((p) => G.playsOwnPace(league.state, p.id))) return 0;
  // The league with its air times from the season's schedule, as the app stamps them (air-times.ts).
  const state = JSON.parse(JSON.stringify(league.state));
  for (const ep of state.episodes || []) {
    const at = closesOf(season, ep.number, state);
    if (at) ep.airsAt = at.toISOString();
  }
  const { rows: members } = await pool.query(
    `SELECT m.user_id, m.player_id, f.seen_through, f.keep_up, COALESCE(CASE WHEN f.results IS NOT NULL THEN f.results = 'now' END, us.show_results_immediately, false) AS immediate
       FROM league_memberships m
       LEFT JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = $2
       LEFT JOIN user_settings us ON us.user_id = m.user_id
      WHERE m.league_id = $1 AND m.player_id IS NOT NULL`,
    [league.id, season.id]
  );
  let sent = 0;
  for (const m of members) {
    if (!G.playsOwnPace(state, m.player_id) || m.immediate || m.keep_up === "auto") continue;
    const mark = Number.isInteger(m.seen_through) ? m.seen_through : 0;
    const w = G.lateWindow(state, m.player_id, mark, now.getTime());
    if (!w || mark !== w.episode - 1) continue;
    // (Its moves shut as its day begins, where nobody has said its hour: it isn't out till that evening, so nobody's told it is before.)
    const airAt = startOf(season, w.episode);
    if (airAt && airAt > now) continue;
    // Only something missing is due: a full lineup carried in from last week is set, as before airtime (the user, 2026-11-19; the
    // app's due move says the same). Locked in (the strip's Lock in) there's no window, so nothing to remind.
    const due = actionItems(G.lateCopy(state, w.episode), m.player_id, mark).filter((it) => (it.kind === "lineup" || it.kind === "pick") && it.episode === w.episode);
    if (!due.length) continue;
    if (!opts.dry) {
      const { rowCount } = await pool.query(
        `INSERT INTO reminder_log (user_id, league_id, kind, episode_number, reminder_window) VALUES ($1,$2,$3,$4,'late') ON CONFLICT DO NOTHING`,
        [m.user_id, league.id, due[0].kind, w.episode]
      );
      if (!rowCount) continue;
    }
    const moves = due.map((it) => ({ leagueId: league.id, leagueName: league.name, text: it.text, kind: it.kind, episode: w.episode, ownPace: true }));
    if (queue) enqueue(queue, { userId: m.user_id, season, episode: w.episode, airAt, window: "late", moves });
    else await sendOne(pool, { userId: m.user_id, season, episode: w.episode, airAt, window: "late", moves }, now, opts);
    sent++;
  }
  return sent;
}

async function remindLeague(pool, league, seasons, now, opts, queue = null) {
  const state = league.state;
  const settings = state.settings || {};
  const season = seasons.get(`${settings.showId}|${settings.wikiSeason}`);
  if (!season || StateLogic.RevealLogic.isCatchingUp(state)) return 0;
  const ep = StateLogic.currentEpisode(state);
  if (!ep) return 0;
  const airAt = closesOf(season, ep.number, state);
  // (With no hour said, it's each reader's own evening before: asked of each below.)
  const out = startOf(season, ep.number);
  const eve = !!out && dayOnly(out.getTime()) && airAt > now;
  const all = airAt && !eve && windowFor(airAt, now);
  if (!all && !eve) return 0;

  let sent = 0;
  // Each at their own mark, as Home reads it (due-moves.ts): read without one, someone two behind was told "1 empty slot", which says one
  // of theirs went home in an episode they haven't watched (the due check, 2026-12-23).
  const { rows: members } = await pool.query(
    `SELECT m.user_id, m.player_id, COALESCE(m.results_seen_through, f.seen_through, 0) AS seen, COALESCE(CASE WHEN f.results IS NOT NULL THEN f.results = 'now' END, us.show_results_immediately, false) AS immediate, us.tz
       FROM league_memberships m
       LEFT JOIN show_follows f ON f.user_id = m.user_id AND f.season_id = $2
       LEFT JOIN user_settings us ON us.user_id = m.user_id
      WHERE m.league_id = $1`,
    [league.id, season.id]
  );
  for (const m of members) {
    if (!m.player_id) continue;
    const win = all || windowFor(out, now, m.tz || season.schedule.airTz);
    if (!win) continue;
    // Behind at their own pace, the next one isn't theirs to make until they've watched the one before it (Home leaves it out: due-moves.ts):
    // one behind hears to watch first; further back it waits for them, and nothing's said (the walk, 2026-12-23).
    const G = StateLogic.GhostLogic;
    const ownPace = !!G.playsOwnPace(state, m.player_id);
    const back = m.immediate || G.isCatchingUp(state, m.player_id) || G.kicksOff(state) ? 0 : Math.max(0, ep.number - 1 - m.seen);
    if (ownPace && back > 1) continue;
    const due = actionItems(state, m.player_id, m.immediate || StateLogic.GhostLogic.isCatchingUp(state, m.player_id) ? null : m.seen).filter((it) => REMINDABLE.has(it.kind) && it.episode === ep.number);
    // Record first, push only what was newly recorded: a rerun can't repeat a reminder.
    const fresh = [];
    for (const it of due) {
      if (opts.dry) {
        fresh.push(it);
        continue;
      }
      const { rowCount } = await pool.query(
        `INSERT INTO reminder_log (user_id, league_id, kind, episode_number, reminder_window)
         VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
        [m.user_id, league.id, it.kind, ep.number, win.id]
      );
      if (rowCount) fresh.push(it);
    }
    if (!fresh.length) continue;
    // Everything still open, gathered with their other games on the show (sendQueued sends one push for them all). Someone at
    // their own pace locks as they watch, so their reminder says when it airs rather than when it locks.
    const weekly = (it) => it.kind === "lineup" || it.kind === "pick";
    // A live game says the time it airs, as the app's strip does; only one at your own pace waits for you to start.
    const moves = fresh.map((it) => ({ leagueId: league.id, leagueName: league.name, text: it.remind || it.text, kind: it.kind, episode: ep.number, ownPace: ownPace && !!G.ownPace(state), ...(back && weekly(it) ? (ownPace ? { after: ep.number - 1 } : { page: true }) : {}) }));
    if (queue) enqueue(queue, { userId: m.user_id, season, episode: ep.number, airAt, window: win.id, moves });
    else await sendOne(pool, { userId: m.user_id, season, episode: ep.number, airAt, window: win.id, moves }, now, opts);
    sent++;
  }
  return sent;
}

/**
 * What's still to answer before an episode (BACKLOG 860): a sheet of questions, bets, a round of trivia, Weekly Calls, in the same windows and
 * the same push as a lineup or a pick, by the app's own reading of them (db/sheet-dues.js). Only for the episode about to air, and only what
 * closes with it: a sport's picks lock game by game, and somebody behind has an episode to watch before there's anything to answer.
 */
const leftOut = (what) => console.error(`${process.env.GITHUB_ACTIONS ? "::warning::" : ""}[reminders] ${what}`);
async function remindSheets(pool, leagues, seasons, now, opts, queue) {
  const due = [];
  for (const league of leagues) {
    const st = league.state;
    if (!StateLogic.piecesOf(st).hasCalls && !StateLogic.AnswerLogic.questions(st).length) continue;
    const season = seasons.get(`${(st.settings || {}).showId}|${(st.settings || {}).wikiSeason}`);
    const ep = StateLogic.currentEpisode(st);
    if (!season || !ep || StateLogic.RevealLogic.isCatchingUp(st) || StateLogic.GhostLogic.kicksOff(st) || StateLogic.gameOver(st)) continue;
    const airAt = closesOf(season, ep.number, st);
    const out = startOf(season, ep.number);
    const eve = !!out && dayOnly(out.getTime()) && airAt > now;
    const win = airAt && !eve && windowFor(airAt, now);
    if (win || eve) due.push({ league, season, episode: ep.number, airAt, out, win });
  }
  if (!due.length) return;
  // The app's own code, loaded only now. If it won't load here nobody's sheet can be read: said once, by the caller.
  const read = opts.sheetDues || SheetDues.reader();
  const { rows: seats } = await pool.query("SELECT m.league_id, m.user_id, us.tz FROM league_memberships m LEFT JOIN user_settings us ON us.user_id = m.user_id WHERE m.league_id = ANY($1::uuid[]) AND m.user_id IS NOT NULL AND m.player_id IS NOT NULL", [due.map((d) => d.league.id)]);
  for (const userId of new Set(seats.map((s) => s.user_id))) {
    const tz = seats.find((s) => s.user_id === userId).tz;
    const mine = due
      .filter((d) => seats.some((s) => s.user_id === userId && s.league_id === d.league.id))
      .map((d) => ({ ...d, win: d.win || windowFor(d.out, now, tz || d.season.schedule.airTz) }))
      .filter((d) => d.win);
    if (!mine.length) continue;
    // One person's that can't be read costs nobody else theirs; nothing's written down for them, so the next hour tries again.
    const items = await Promise.resolve(read(userId, mine.map((d) => ({ leagueId: d.league.id, name: d.league.name, seasonId: d.season.id })), new Map(mine.map((d) => [d.league.id, d.league.state])), now)).catch((e) => (leftOut(`${who(userId)}'s questions and calls couldn't be read: ${e.message}`), []));
    for (const it of items) {
      const d = mine.find((x) => x.league.id === it.leagueId);
      if (!d || it.late || it.nextLock || (it.episode != null && it.episode !== d.episode)) continue;
      if (it.deadline && Date.parse(it.deadline) > d.airAt.getTime()) continue;
      if (!opts.dry) {
        const { rowCount } = await pool.query("INSERT INTO reminder_log (user_id, league_id, kind, episode_number, reminder_window) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING", [userId, it.leagueId, it.kind, d.episode, d.win.id]);
        if (!rowCount) continue;
      }
      const moves = [{ leagueId: it.leagueId, leagueName: d.league.name, text: it.text, kind: it.kind, episode: d.episode, ownPace: !!StateLogic.GhostLogic.ownPace(d.league.state) }];
      enqueue(queue, { userId, season: d.season, episode: d.episode, airAt: d.airAt, window: d.win.id, moves });
    }
  }
}

/** Adds a person's moves on one show's episode to the run's queue (one push each, sendQueued). */
function enqueue(queue, r) {
  const k = `${r.userId}|${r.season.id}|${r.episode}|${r.window}`;
  const had = queue.get(k);
  if (had) {
    had.moves.push(...r.moves);
    // (A live game's midnight before the same show's at your own pace: the title says the first of them.)
    if (r.airAt && (!had.airAt || r.airAt < had.airAt)) had.airAt = r.airAt;
  }
  else queue.set(k, { ...r, moves: [...r.moves] });
}

const showNames = new Map();
/** A season's name after its show's (" 51"; what its network calls it, where that's something else: src/lib/game/season-name.js). */
async function tailOf(pool, season) {
  const { rows } = await pool.query("SELECT called FROM show_seasons WHERE id = $1", [season.id]);
  return seasonTail({ seasonNumber: season.season_number, seasonCalled: rows[0]?.called ?? null });
}
/** "Survivor 51" and its short word for an episode ("Ep"; a sport's "Wk", "G"...). */
async function seasonWords(pool, season) {
  if (!showNames.has(season.show_id)) {
    const row = (await pool.query("SELECT name, episode_term FROM shows WHERE id = $1", [season.show_id])).rows[0];
    showNames.set(season.show_id, { name: row?.name ?? "Your show", ep: shortEp(row?.episode_term) });
  }
  const w = showNames.get(season.show_id);
  return { label: `${String(w.name).replace(/\s*\([^)]*\)\s*$/, "").replace(/^The /, "")}${await tailOf(pool, season)}`, ep: w.ep };
}

/** One person's reminder for one show's episode: remind-moves.js's words, the bell's key saying which episode it's about. */
async function sendOne(pool, r, now, opts) {
  const season = { id: r.season.id, tz: r.season.schedule.airTz || null, ...(await seasonWords(pool, r.season)) };
  const say = (tz) => remindMessage(r.moves, season, { number: r.episode, airAt: r.airAt ? r.airAt.toISOString() : null, out: (startOf(r.season, r.episode) || r.airAt)?.toISOString() ?? null }, null, now, undefined, tz);
  const message = say(null);
  if (!message) return 0;
  // The bell drops it once that episode has locked for them (notify-prefs.ts readNotes): "before" ones once it airs or they've
  // watched it, an "aired" one once they've watched it.
  const full = { ...message, key: `remind:${r.season.id}:${r.episode}:${r.window === "late" ? "aired" : "before"}:${r.window}`, seasonId: r.season.id };
  sayOf(`[reminders] ${opts.dry ? "(dry) " : ""}${r.userId} -- ${full.title}: ${full.body}`);
  // In the reader's own time zone: the app's "by 8 PM tonight" is the push's.
  if (!opts.dry) await sendPush(pool, [r.userId], "reminder", (reader) => ({ ...full, ...say(reader.tz) }), { seasonId: r.season.id });
  return 1;
}

async function sendQueued(pool, queue, now, opts) {
  let sent = 0;
  for (const r of queue.values()) {
    // Told in the same run to set the one they're on: what comes after it can wait.
    if (r.moves.every((m) => m.after) && [...queue.values()].some((x) => x.userId === r.userId && x.season.id === r.season.id && x.window === "late")) continue;
    try {
      sent += await sendOne(pool, r, now, opts);
    } catch (e) {
      console.error(`[reminders] ${who(r.userId)} on season ${r.season.id}:`, e.message);
    }
  }
  return sent;
}

module.exports = { runReminders, windowFor, sayMidnight, morningAfter, finalResults, remindLate, remindKickoff, remindTwist, openDrafts, surname };

if (require.main === module) {
  const pool = new Pool({ connectionString: process.env.AUTH_DATABASE_URL });
  runReminders(pool, { dry: process.argv.includes("--dry") })
    .then(({ sent }) => console.log(`[reminders] ${sent} reminder${sent === 1 ? "" : "s"} ${process.argv.includes("--dry") ? "due" : "sent"}`))
    .catch((e) => {
      console.error("[reminders] failed:", e);
      process.exitCode = 1;
    })
    .finally(() => Promise.all([pool.end(), SheetDues.close()]));
}
