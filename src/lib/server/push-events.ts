import { dayOnly } from "@/lib/game/day-only";
import { calledOf } from "@/lib/game/cast-name.js";
import StateLogic from "@/lib/game/state-logic.js";
import type { Castaway, LeagueState } from "@/lib/game/types";
import { byAuthorMark } from "@/lib/game/chat-fold";
import { mayRead } from "@/lib/game/said";
import { restToCome } from "@/lib/season-fill";
import { surname } from "@/lib/sports/matchup-game";
import { stampCastProps } from "./cast-props";
import { pool } from "./db";
import { draftOn, draftPickLine, sendOpened } from "./draft-pushes";
import { notifyAfter, userIdsForPlayers, leagueMemberUserIds, leagueName, leftOutOfBroadcasts } from "./push-targets";
import { sendPush, type PushMessage, type PushReader } from "./push-core";
import { groupLeagueIds } from "./league-groups";
import { hiddenFromGroup } from "./late-join";
import { EVERYTHING, seenThrough, shares } from "./guard";
import { whoHears } from "./who-hears";
import { gameReaders, lineToTell, seasonReader } from "./said";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { finalAtOf, seasonSchedules } from "./schedule";
import { finalWhen } from "@/lib/game/final-results.js";
import { after } from "next/server";
import { resultsLine, sendWindow, type WindowSnapshot } from "./waiver-pushes";
import { epName, inShowWords, showWords } from "@/lib/game/show-words";
import type { GameLabel } from "@/lib/game/show-words";
import { sportsGameNames } from "./sports/game-names";
import { waitsFor } from "./sports/places";
import { ONLY_IN } from "./sports/watching";
import { isTurnPicks, sportsGameName } from "@/lib/sports/play-name";
import { games } from "./show-space";
import { accountsOn, stillToWatch } from "./still-to-watch";
import { tableOf } from "@/lib/game/game-view";
import { bellNight, benchHadIt, eveWords } from "@/lib/game/bell-night";
import { exitLine } from "@/lib/game/exits";
import { PERSON_NAME_SQL, personName } from "./person-name";
import { endNotice, finaleNotice, joinedNotice, placeWords } from "@/lib/game/modules";
import { fixNotice, opinionAnswered, opinionAsked, whatOf, yoursWords, type Names, type SettledFix } from "@/lib/game/fix-words";
import { arrivedWords, someNamed } from "@/lib/game/people-named";
import { planAsk } from "@/lib/game/plan-words";
import { sayTime } from "@/lib/game/due-words.js";
import { seasonTail } from "@/lib/game/season-name.js";
import { pointChanges, standingsOf } from "@/lib/game/scoring-sets";
import { backNotice, changedNotice } from "@/lib/game/scoring-words";
import type { SetSaid } from "@/lib/game/scoring-worth";
import { seatMark } from "./seat-mark";

// One function per pushable event, so each route's trigger is a single line and all the "who gets this, and what does it say"
// decisions live together in one reviewable place.
//
// All of these must be called AFTER the route's write has committed (notifyAfter's rule). Each takes the actor's user id where
// relevant, so nobody is pushed about something they just did themselves.
//
// Notifications by moment (docs/PLAN-new-design.md step 15 part 2): each push is worded per reader. What it may say about an
// episode is what the spoiler guard lets out for that reader (guard.ts seenThrough: their mark on the season, or everything if
// they see results straight away), never one audience split in two; a time is in the reader's own zone (kept from their
// phone); and it opens the page it's about (`next`). Everyone it's
// for gets it in the bell, whatever their switches say.

function truncate(text: string, max = 120) {
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

const plain = (name: string) => name.replace(/\s*\([^)]*\)\s*$/, "").trim() || name;
const DEFAULT_TZ = "America/New_York";

/** An episode's own page on its show (the Episodes tab). */
const episodePage = (seasonId: string, n: number, more = "") => `/show/${seasonId}/episodes?page=ep${n}${more}`;

/** "Survivor 51": a season the way pushes name it. */
export function seasonLabel(r: { show_name: string; season_number: number | null; called: string | null }): string {
  return `${plain(r.show_name).replace(/^The /, "")}${seasonTail({ seasonNumber: r.season_number, seasonCalled: r.called })}`;
}

interface LeagueSeason {
  seasonId: string | null;
  label: string;
  leagueName: string;
  couchId: string | null;
  airTz: string;
  /** A sport's season: its games may have names (gameNames). */
  sport: boolean;
}

/** The season a league plays, as pushes need it (null season: a league not in the catalog, which classic still has). */
export async function leagueSeason(leagueId: string): Promise<LeagueSeason> {
  const { rows } = await pool.query(
    `SELECT l.name, l.couch_id, ss.id AS season_id, ss.season_number, ss.called, ss.air_tz, s.name AS show_name, s.kind
       FROM leagues l LEFT JOIN shows s ON s.slug = l.settings->>'showId'
       LEFT JOIN show_seasons ss ON ss.show_id = s.id AND ss.season_number::text = l.settings->>'wikiSeason'
      WHERE l.id = $1`,
    [leagueId]
  );
  const r = rows[0];
  return {
    seasonId: (r?.season_id as string) ?? null,
    label: r?.show_name ? seasonLabel(r) : (r?.name ?? "your league"),
    leagueName: r?.name ?? "your league",
    couchId: (r?.couch_id as string) ?? null,
    airTz: (r?.air_tz as string) || DEFAULT_TZ,
    sport: r?.kind === "sport",
  };
}

/** A season's label and time zone. */
export async function seasonInfo(seasonId: string): Promise<{ label: string; airTz: string; showId: string; sport: boolean } | null> {
  const { rows } = await pool.query(
    "SELECT s.id AS show_id, s.name AS show_name, s.kind, ss.season_number, ss.called, ss.air_tz FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1",
    [seasonId]
  );
  return rows[0] ? { label: seasonLabel(rows[0]), airTz: rows[0].air_tz || DEFAULT_TZ, showId: rows[0].show_id, sport: rows[0].kind === "sport" } : null;
}

/** A team's season's game names (sports/game-names.ts), and an award show's one night; null for any other show. */
async function gameNames(seasonId: string | null | undefined): Promise<Record<number, GameLabel> | null> {
  return seasonId ? ((await sportsGameNames([seasonId])).get(seasonId) ?? null) : null;
}

/** An episode in a push (epName): "Episode 6", "Ep 6" as ever; a team's game by its name ("Chiefs at Bills, Week 12", "KC @ BUF"). */
const pushEp = (names: Record<number, GameLabel> | null, n: number, form: "long" | "tag" = "long") => epName({ episode: "Episode", ep: "Ep", names }, n, form);

/**
 * How far someone may be told about on a season (the guard's mark), or on a league with no season (its own mark, everything
 * when they see results straight away). Fails closed: no mark is episode 0.
 */
async function markOf(userId: string, seasonId: string | null, leagueId: string | null): Promise<number> {
  if (seasonId) return seenThrough(userId, seasonId);
  if (!leagueId) return 0;
  const { rows } = await pool.query(
    `SELECT m.results_seen_through, COALESCE(s.show_results_immediately, false) AS immediate
       FROM league_memberships m LEFT JOIN user_settings s ON s.user_id = m.user_id WHERE m.league_id = $1 AND m.user_id = $2`,
    [leagueId, userId]
  );
  if (!rows.length) return 0;
  if (rows[0].immediate) return EVERYTHING;
  return Number.isInteger(rows[0].results_seen_through) ? rows[0].results_seen_through : 0;
}

/** A time still to come, as the app says one ("Sun 8 PM", "8 PM tonight", past a week "Sun, Jan 3, 8 PM": due-words.js): on the reader's own clock,
 *  else the season's with its zone. A plan ten days off read as the coming Sunday. */
function readerWhen(at: number, reader: PushReader, seasonTz: string): string {
  if (reader.tz || dayOnly(at)) return sayTime(at, Date.now(), reader.tz || seasonTz);
  const zone = new Intl.DateTimeFormat("en-US", { timeZone: seasonTz, timeZoneName: "short" }).formatToParts(new Date(at)).find((p) => p.type === "timeZoneName")?.value;
  return [sayTime(at, Date.now(), seasonTz), zone].filter(Boolean).join(" ");
}

/** Which of these keys someone has in their bell already (told before). */
async function keysOf(userId: string, keys: string[]): Promise<Set<string>> {
  const { rows } = await pool.query("SELECT key FROM notifications WHERE user_id = $1 AND key = ANY($2::text[])", [userId, keys]);
  return new Set(rows.map((r) => r.key as string));
}

const andList = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

// ---------- the draft ----------

/** Draft started, or a pick moved the draft on: tell whoever is now on the clock. */
export function notifyDraftTurn(leagueId: string, state: LeagueState, actorUserId: string | null) {
  notifyAfter("draftTurn", async () => {
    if (!StateLogic.isDraftStarted(state)) return null;
    const turn = StateLogic.currentDraftTurn(state);
    // Its last pick is in: everyone hears who they have, not that it's anyone's turn.
    if (turn?.isComplete) notifyDraftDone(leagueId, state, actorUserId);
    // Blind (shared-ownership) drafts have no turn order, and a finished draft has no one up.
    if (!turn || turn.isComplete || !turn.playerId) return null;
    const userIds = (await userIdsForPlayers(leagueId, [turn.playerId])).filter((id) => id !== actorUserId);
    if (!userIds.length) return null;
    const ls = await leagueSeason(leagueId);
    return {
      userIds,
      seasonId: ls.seasonId,
      message: {
        // One grammar for the draft's turn in every view (l1-views-shape.md §5: the lock screen leads with the news); which pick it
        // is in the body (BACKLOG 471, 11: a 3-round draft sent the same words three times), "pick 2 of 5" of your team's size.
        title: "Your turn in the draft",
        body: draftPickLine(ls.leagueName, turn.personalPickNumber ?? null, StateLogic.GhostLogic.teamSize(state)),
        next: ls.seasonId ? `/show/${ls.seasonId}/draft?game=${leagueId}` : "/home",
        tag: `draft-${leagueId}`,
        // Its pick (lane 6 part 21): the bell drops the turn once that pick is made (notify-prefs.ts readNotes), never "Your turn"
        // for a pick long gone.
        ...(turn.overallPickNumber ? { key: `dturn:${leagueId}:${turn.overallPickNumber}` } : {}),
        seasonId: ls.seasonId,
      },
    };
  });
}

/** Runs a send after the response, logging what it couldn't do. */
function sendLater(what: string, send: () => Promise<unknown>) {
  const safe = () => send().catch((e) => console.error(`[push] ${what}:`, e));
  try {
    after(safe);
  } catch {
    void safe();
  }
}

/** A draft has opened, by whoever runs it (lane 7 part 15) or by its set time (part 19: league-read.ts; db/reminders.js where nobody has
 *  looked): everyone in it but whoever pressed Start hears, in draft-pushes.js's words. "Auction League: the bidding is open" / "$100 for a
 *  team of 4"; "Couch Cup: the draft has started" / "Riley picks first · you're 3rd"; a sport's one game, "The draft is open" / "Pacers at
 *  Lakers · pick your 3 in secret". */
export function notifyDraftOpen(leagueId: string, state: LeagueState, actorUserId: string | null) {
  sendLater("draft open", async () => {
    const ls = await leagueSeason(leagueId);
    await sendOpened(pool, state, { id: leagueId, name: ls.leagueName, seasonId: ls.seasonId, sport: ls.sport }, { skip: (_, userId) => userId === actorUserId });
  });
}

/** The people of a season that hasn't started are announced: whoever's in a game that was waiting to draft them hears, once, however many of
 *  their games were ("The queens are announced" / "RuPaul's Drag Race 19 · Outlast can draft now"). Nobody else: the season's page shows them. */
export function notifyCastIn(seasonId: string, leagueIds: string[]) {
  sendLater("cast in", async () => {
    const { rows } = await pool.query(
      "SELECT s.name AS show_name, s.castaway_term, s.castaway_plural, ss.season_number, ss.called FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1 AND ss.status = 'upcoming'",
      [seasonId]
    );
    if (!rows[0]) return;
    const { rows: games } = await pool.query<{ id: string; name: string; state: LeagueState }>("SELECT id, name, state FROM leagues WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL ORDER BY created_at", [leagueIds]);
    const theirs = new Map<string, { id: string; name: string; picks: boolean }[]>();
    for (const g of games) {
      // (Three people for $100 has no draft: a first team to pick, where it starts with the first episode. Later, and it's picked after the one before.)
      const paid = StateLogic.PaidLogic.on(g.state);
      if (StateLogic.gameOf(g.state).get?.by !== "draft" || (paid ? (StateLogic.startEpisode(g.state) ?? 1) > 1 : StateLogic.isDraftStarted(g.state))) continue;
      for (const u of await leagueMemberUserIds(g.id)) theirs.set(u, [...(theirs.get(u) ?? []), { id: g.id, name: g.name, picks: paid }]);
    }
    const w = showWords({ castaway: rows[0].castaway_term, people: rows[0].castaway_plural });
    for (const [userId, gs] of theirs) {
      const names = gs.length > 2 ? `Your ${gs.length} games` : gs.map((g) => g.name).join(" and ");
      await sendPush(pool, [userId], "gameStarted", { title: `The ${w.people.toLowerCase()} are announced`, body: `${seasonLabel(rows[0])} · ${gs.some((g) => g.picks) ? `Pick your team${gs.length > 1 ? "s" : ""} in ${gs.length > 2 ? names.toLowerCase() : names}` : `${names} can draft now`}`, url: "/", next: gs.length === 1 ? `/show/${seasonId}/game/${gs[0].id}` : `/show/${seasonId}/games`, tag: `cast-${seasonId}`, key: `castin:${seasonId}`, seasonId } as Parameters<typeof sendPush>[3], { seasonId });
    }
  });
}

/** Whether a game's teams are set by a draft of any kind that's over: a snake's last pick in, a blind draft revealed, an auction settled, a
 *  draw made. */
export const draftOver = (state: LeagueState): boolean =>
  StateLogic.BlindDraftLogic.on(state) ? StateLogic.BlindDraftLogic.isRevealed(state) : StateLogic.AuctionLogic.on(state) ? StateLogic.AuctionLogic.settled(state) : StateLogic.DrawLogic.on(state) ? StateLogic.DrawLogic.drawn(state) : StateLogic.isDraftStarted(state) && !!StateLogic.currentDraftTurn(state)?.isComplete;

/** The draft's over (lane 7 part 14): who you came out of it with, once, to everyone but whoever's pick ended it ("Couch Cup is drafted" /
 *  "You have Jenna, Ori and Mike"). A draft can take days, and one made in private says nothing to anybody until its last sheet is in. */
export function notifyDraftDone(leagueId: string, state: LeagueState, actorUserId: string | null) {
  // (Where what you paid holds nobody drafts: each team was its own person's to pick, and it's no news to them as the first episode starts.)
  if (!draftOver(state) || StateLogic.PaidLogic.on(state)) return;
  const send = async () => {
    const [ls, { rows }] = await Promise.all([leagueSeason(leagueId), pool.query<{ user_id: string; player_id: string }>("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL AND player_id IS NOT NULL", [leagueId])]);
    // An athlete's last name is the roster's (castLast), which a write's own state doesn't carry.
    const named = ls.sport ? await stampCastProps({ ...state }).catch(() => state) : state;
    for (const r of rows) {
      if (r.user_id === actorUserId) continue;
      const line = draftedLine(named, r.player_id, ls.sport);
      if (!line) continue;
      await sendPush(pool, [r.user_id], "gameStarted", { ...draftedWords(ls.leagueName, line, ls.sport), next: ls.seasonId ? `/show/${ls.seasonId}/game/${leagueId}` : "/home", tag: `draft-${leagueId}`, key: `ddone:${leagueId}`, seasonId: ls.seasonId } as Parameters<typeof sendPush>[3], { seasonId: ls.seasonId });
    }
  };
  sendLater("draft done", send);
}

/** The drafted notice: "Couch Cup is drafted" / "You have Jenna, Ori and Mike"; a sport's for one game in its room's words, "The draft is
 *  set" / "Pacers at Lakers · you have Brown, Huff and Jackson" (never "A draft · Pacers at Lakers, Mon, Dec 21 is drafted"). */
export function draftedWords(name: string, line: string, sport: boolean): { title: string; body: string } {
  const on = sport ? draftOn(name) : null;
  return on ? { title: `${on.what} is set`, body: `${on.game} · ${line.charAt(0).toLowerCase()}${line.slice(1)}` } : { title: `${name} is drafted`, body: line };
}

/** "You have Jenna, Ori and Mike", in the order they were picked; past four, "You have Jenna, Ori, Mike and 11 more". */
export function draftedLine(state: LeagueState, playerId: string, sport: boolean = StateLogic.StatsLogic.on(state)): string | null {
  const nth = new Map((state.draftLog ?? []).map((e) => [e.castawayId, e.n]));
  // An athlete by the roster's last name, as every sports list has them ("St. Brown", "Patriots D/ST"); a castaway by what they go by
  // (cast-name.js).
  const lasts = (state as { castLast?: Record<string, string> }).castLast;
  const short = (c: Castaway) => (!sport ? calledOf(c) : / D\/ST$/.test(c.name) ? c.name.split(" ").slice(-2).join(" ") : surname(c.name, lasts?.[c.id]));
  const mine = (state.castaways ?? []).filter((c) => c.ownerIds?.includes(playerId)).sort((a, b) => (nth.get(a.id) ?? 999) - (nth.get(b.id) ?? 999)).map(short);
  if (!mine.length) return null;
  return `You have ${mine.length > 4 ? `${mine.slice(0, 3).join(", ")} and ${mine.length - 3} more` : andList(mine)}`;
}

/** Whoever runs the game nudged the player on the clock (the draft room's Nudge): one push to them. False: no account. */
export async function notifyDraftNudge(leagueId: string, playerId: string, byName: string, pick: number | null = null): Promise<boolean> {
  const userIds = await userIdsForPlayers(leagueId, [playerId]);
  if (!userIds.length) return false;
  const ls = await leagueSeason(leagueId);
  notifyAfter("draftTurn", async () => ({
    userIds,
    seasonId: ls.seasonId,
    message: {
      title: "Your turn in the draft",
      body: `${ls.leagueName} · ${byName} nudged you`,
      next: ls.seasonId ? `/show/${ls.seasonId}/draft?game=${leagueId}` : "/home",
      tag: `draft-${leagueId}`,
      // Its pick, as the turn's (lane 6 part 26): the bell drops the nudge once that pick is made (notify-prefs.ts readNotes).
      ...(pick ? { key: `dturn:${leagueId}:${pick}:nudge` } : {}),
      seasonId: ls.seasonId,
    },
  }));
  return true;
}

// ---------- results ----------

/**
 * An episode's results came in (or moved on): the season's moments, Early results are in and Final results are in, once per
 * person however many of their games play the season (three linked games' results are one notice: the bell's keys
 * results:<season>:<n> and final:<season>:<n>). Early: who went home is in, and when the final results come; final: the full
 * results, said at their time (the user, 2026-10-29: 12:00 noon the day after it airs, the season's zone, final-results.js).
 * Final results that land before that time say nothing new to anyone told already (the hourly job, db/reminders.js, says
 * they're in at that time) and are the early notice to anyone not; after it, they're told at once, as they settle. Results
 * that arrive final at once after that time are both, in one notice.
 *
 * The words are the guard's for each reader: someone who has seen the episode (or sees results straight away) hears who went
 * home; anyone else only that results are in, to reveal when they've watched. In a waivers league both end with when the week
 * these results opened processes ("Waivers process Tue 5:00 PM PDT."): every week, to everyone, in the reader's own zone.
 *
 * `reached`: results nobody asked for (the clock's own look-up of an old episode, watched-results.ts), told only to people who have come to
 * it: they've revealed the one before it.
 */
export function notifyEpisodeResults(leagueId: string, state: LeagueState, epId: string, actorUserId: string | null, { reached }: { reached?: boolean } = {}) {
  const ep = state.episodes.find((e) => e.id === epId);
  const stage = ep ? StateLogic.resultsStage(ep) : null;
  if (!ep || !stage) return;
  // A game over a span has nothing to say about an episode after its last (another game on the season tells them).
  const end = StateLogic.endEpisode(state);
  if (end !== null && ep.number > end) return;
  const n = ep.number;
  notifyAfter(stage === "early" ? "episodeResults" : "finalScores", async () => {
    const userIds = await leagueMemberUserIds(leagueId, actorUserId, { ghosts: true });
    if (!userIds.length) return null;
    const ls = await leagueSeason(leagueId);
    const scope = ls.seasonId ?? leagueId;
    const epTag = pushEp(await gameNames(ls.seasonId), n, "tag");
    const R = `results:${scope}:${n}`;
    const F = `final:${scope}:${n}`;
    // Who went home, by name as the league holds them; at the end the winner won, and a finalist never went home (lib/game/exits.ts).
    const exits = exitLine(state, ep);
    const finalAt = ls.seasonId ? finalAtOf((await seasonSchedules([ls.seasonId])).get(ls.seasonId))(n) : null;
    const now = Date.now();
    // Before the final time, final results are only the early notice: the final one goes at that time.
    const early = stage === "early" || (finalAt !== null && Date.parse(finalAt) > now);
    // What the early notice says about the final results, in the reader's own zone.
    const finalNote = (reader: PushReader) =>
      finalAt === null ? "Final results to follow." : Date.parse(finalAt) > now ? `Final results by ${finalWhen(finalAt, now, reader.tz || ls.airTz)}.` : "Final results soon.";
    const message = async (reader: PushReader): Promise<PushMessage | null> => {
      const told = await keysOf(reader.userId, [R, F]);
      const kind = early ? (told.size ? null : "early") : told.has(F) ? null : told.has(R) ? "final" : "both";
      if (!kind) return null;
      const mark = await markOf(reader.userId, ls.seasonId, leagueId);
      if (reached && mark < n - 1) return null;
      const sees = mark >= n;
      const waiver = kind === "final" ? "" : await resultsLine(pool, state, n, reader.tz);
      // "Ep 6", number first: a phone cuts a notification's title after a dozen letters or so (the user, 2026-11-01). Before your
      // reveal nothing spoils (the game-type plan's rule `held`): that results are ready, and in how many of your games.
      const mine = ls.seasonId ? await gamesOnSeason(reader.userId, ls.seasonId) : 1;
      const safe = {
        title: `${epTag} ${kind === "final" ? "final results are ready" : "results are ready"}`,
        // The show, then how many games (l1-views-shape.md §5: "3 games · reveal when you've watched"): the title says no show.
        body: `${ls.label}${mine > 1 ? ` · ${mine} games` : ""} · reveal when you've watched.${waiver}`,
      };
      const named = kind !== "final" && sees;
      const words = named
        ? { title: `${epTag}: ${exits}`, body: `${ls.label} · ${kind === "both" ? "Final results are in." : finalNote(reader)}${waiver}` }
        : kind === "final" && sees
          ? { title: safe.title, body: `${ls.label} · See where you stand.` }
          : safe;
      return {
        ...words,
        next: ls.seasonId ? `/show/${ls.seasonId}/tonight` : "/home",
        tag: `results-${scope}-${n}`,
        key: kind === "early" ? R : F,
        seasonId: ls.seasonId,
        ...(named ? { spoils: n, safe } : {}),
        ...(kind === "both" ? { anyOf: ["episodeResults", "finalScores"] } : {}),
      } satisfies PushMessage;
    };
    return { userIds, seasonId: ls.seasonId, message, type: early ? "episodeResults" : "finalScores" };
  });
  // Final, after its early results: what a reveal in between held back is told now, first (so an end there isn't pushed as well).
  const held = async () => {
    if (stage === "final") await tellHeld(leagueId, state, n).catch((err) => console.error("[push] held for the final results:", err));
  };
  // The game's last results: whoever sees results straight away hears how it ended now (everyone else at their reveal: markRevealed).
  if (StateLogic.gameOver(state) && (StateLogic.lastEpisode(state) ?? n) <= n)
    after(async () => {
      await held();
      const { rows } = await pool.query<{ user_id: string }>("SELECT user_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL", [leagueId]);
      for (const r of rows) if ((await markOf(r.user_id, (await leagueSeason(leagueId)).seasonId, leagueId)) >= n) await notifyGameEnded(r.user_id, leagueId, n, true);
    });
  // The finale next: whoever sees results straight away hears where they stand going in now (everyone else at their reveal).
  else
    after(async () => {
      await held();
      const { rows } = await pool.query<{ user_id: string }>("SELECT user_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL", [leagueId]);
      for (const r of rows) if ((await markOf(r.user_id, (await leagueSeason(leagueId)).seasonId, leagueId)) >= n) await notifyFinaleNext(r.user_id, leagueId, n, true);
    });
}

/** How many of a person's games are on a season (the held results line's "3 games"), archived ones aside. */
async function gamesOnSeason(userId: string, seasonId: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
      WHERE m.user_id = $1 AND ss.id = $2 AND l.deleted_at IS NULL AND COALESCE(l.settings->>'archivedAt', '') = ''`,
    [userId, seasonId]
  );
  return rows[0]?.n ?? 1;
}

/** Whether an episode counts more in a game than its early results say (who went home): a lineup's and best ball's points, answers, calls, a
 *  side bet on it. A whole team or a pool that counts who left is settled by them. */
function countsMore(state: LeagueState, n: number): boolean {
  const p = StateLogic.piecesOf(state);
  const byExits = ["place", "survive"].includes(String((StateLogic.gameOf(state).score as { by?: string }).by)) && !(p.hasWeeklyPicks && StateLogic.PickEmLogic.byMoments(state));
  const bets = !!StateLogic.betsOn(state) && !!state.episodes.find((e) => e.number === n)?.bets?.length;
  return !byExits || !!p.hasQuestions || !!p.hasCalls || !!p.hasDraftQuestions || bets;
}

/** While only episode n's early results are in, such a game's night isn't told: its row is written once, so "No points" that night stood
 *  after the points came (release 2's review). tellHeld tells it with the final results. */
export function waitsForFinal(state: LeagueState, n: number): boolean {
  const ep = state.episodes.find((e) => e.number === n);
  return !!ep && StateLogic.resultsStage(ep) === "early" && countsMore(state, n);
}

/** Episode n's final results after its early ones: a game that waited for them says how the night went (or how it ended) to each person
 *  told of the early ones and past the episode already. The bell only. Never whoever sees results straight away: they reveal nothing, so
 *  no night of theirs was held back (the results' own notice and the game's end are told them as ever), and a row past the mark they'd
 *  have if they hid scores again has no safe words (check-new-notify). One game at a time: a season's games hear of its results together,
 *  and the same news in several of them (one lineup, three games) is said once here too, as at a reveal (notifyReveal). */
export function tellHeld(leagueId: string, state: LeagueState, n: number): Promise<void> {
  const next = holding.then(() => tellHeldNow(leagueId, state, n));
  holding = next.catch(() => {});
  return next;
}
let holding: Promise<unknown> = Promise.resolve();
async function tellHeldNow(leagueId: string, state: LeagueState, n: number): Promise<void> {
  if (!countsMore(state, n)) return;
  const { seasonId } = await leagueSeason(leagueId);
  const { rows } = await pool.query<{ user_id: string; player_id: string }>("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL AND player_id IS NOT NULL", [leagueId]);
  for (const r of rows) {
    // A seat still catching up in this game hears of it at its own reveal here, wherever the season has them.
    const late = StateLogic.GhostLogic.lateJoinOf(state, r.player_id);
    if (late?.catchingUp && (late.seenThrough ?? 0) < n) continue;
    const mark = await markOf(r.user_id, seasonId, leagueId);
    if (mark < n || mark === EVERYTHING || !(await keysOf(r.user_id, [`results:${seasonId ?? leagueId}:${n}`])).size) continue;
    const end = await gameEndRow(r.user_id, leagueId, n, n - 1);
    const row = end ?? (await gameNightRow(r.user_id, leagueId, n));
    if (row?.same && row.alt && (await saidThatNight(r.user_id, seasonId, n, row.same))) row.message = { ...row.message, title: row.alt.title, body: row.alt.body };
    if (row) await sendRow(r.user_id, row, false);
  }
}

/** Whether the bell has said this news of episode n already, for another of their games on the season. */
async function saidThatNight(userId: string, seasonId: string | null, n: number, news: string): Promise<boolean> {
  const { rows } = await pool.query(
    "SELECT 1 FROM notifications WHERE user_id = $1 AND season_id = $2 AND key LIKE 'night:%' AND split_part(key, ':', 3) = $3 AND right(title, char_length($4::text) + 2) = ': ' || $4::text LIMIT 1",
    [userId, seasonId, String(n), news]
  );
  return rows.length > 0;
}

/** A reveal's rows for one person (lane 7 part 12: one can write fourteen, and the bell lists the newest first), written from the least
 *  about them to the most, so a game they won is on top and a place that only held at the foot. A game is one row
 *  a reveal: its night and its finale next together (onEve). One that can't be made costs only itself. `before`: each
 *  revealed game's mark before it (a linked game carried along goes by the lowest of them), so an end within it isn't told again. */
export async function notifyReveal(userId: string, leagueIds: string[], seen: number, before?: ReadonlyMap<string, number>): Promise<void> {
  const made: Row[] = [];
  const was = (id: string) => before?.get(id) ?? (before?.size ? Math.min(...before.values()) : null);
  const row = (make: typeof gameEndRow, id: string) =>
    make(userId, id, seen, was(id)).catch((err) => {
      console.error(`[reveal] ${make.name} for ${id}:`, err);
      return null;
    });
  for (const id of leagueIds) {
    const [end, finale, night] = [await row(gameEndRow, id), await row(finaleRow, id), await row(gameNightRow, id)];
    made.push(...[end ?? (finale ? onEve(finale, night, finale.game ?? "") : night)].filter((r): r is Row => !!r));
  }
  made.sort((a, b) => a.weight - b.weight || (b.place ?? 0) - (a.place ?? 0));
  // From the top: the same news in several games (one lineup, three games: "Maggie scored 5") is the first one's, and the rest say their own;
  // the finale's next is said once, by the first game going into it.
  const said = new Set<string>();
  let finale = false;
  for (const r of [...made].reverse()) {
    if (r.rest && finale) r.message = { ...r.message, body: r.rest };
    finale ||= !!r.rest;
    if (r.same && said.has(r.same) && r.alt) r.message = { ...r.message, title: r.alt.title, ...(r.rest ? {} : { body: r.alt.body }) };
    if (r.same) said.add(r.same);
  }
  for (const r of made) await sendRow(userId, r, false).catch((err) => console.error("[reveal] bell row:", err));
  // A game played as each of you watches ends for everyone with its last seat (stillToPlay): whoever got there first hears now.
  for (const id of leagueIds) await tellTheOthers(userId, id, seen, was(id)).catch((err) => console.error("[reveal] the others' end:", err));
}

/** The night before a game's finale as one row (bell-night.ts eveWords): the night's news, then the finale next and where you stand. */
function onEve(finale: Row, night: Row | null, game: string): Row {
  const w = eveWords(game, night && { head: night.head ?? "", first: night.first, last: night.last }, finale.message.body, finale.counts ?? null);
  return { ...finale, weight: night?.weight ?? 2, ...(night?.same ? { same: night.same, alt: night.alt } : {}), rest: w.rest, message: { ...finale.message, title: w.title, body: w.body } };
}

/** Whether a game's end can still move after one person has seen it (still-to-watch.ts, the rule its page and Home wait by), while anyone
 *  with a seat has episodes of it to watch. Told then, the first to finish would keep a winner that changed (lane 7 part 12: "By 9 lines",
 *  then 8 once Riley had watched). */
async function stillToPlay(state: LeagueState, leagueId: string, end: number): Promise<boolean> {
  const { seasonId } = await leagueSeason(leagueId);
  return (await stillToWatch({ full: state, view: StateLogic.spanView(state), through: end, seasonId, accounts: () => accountsOn(leagueId) })).length > 0;
}
const playedAsYouWatch = (state: LeagueState) => StateLogic.GhostLogic.ownPace(state) || StateLogic.GhostLogic.anyCatchingUp(state) || StateLogic.piecesOf(state).hasBingo;

/** Whether the sports job says how a sport's game's weeks went (sports/game-pushes.ts), held there until you've shown their scores: every
 *  game's but a season of picks', whose weeks only your reveal tells. Head to head on picks, and one week's or one game's, are the job's. */
export function jobTells(state: LeagueState): boolean {
  if (!StateLogic.piecesOf(state).hasQuestions || StateLogic.MatchupLogic.on(state)) return true;
  const end = StateLogic.endEpisode(state);
  return end !== null && end === (StateLogic.startEpisode(state) ?? 1);
}

/** The end of a game played as each of you watches, to everyone else in it who has seen it, once the last of you has (each once: the
 *  row's key). They're not in the app, so it's a push too. */
async function tellTheOthers(userId: string, leagueId: string, seen: number, was: number | null): Promise<void> {
  const { rows } = await pool.query<{ state: LeagueState | null }>("SELECT state FROM leagues WHERE id = $1 AND deleted_at IS NULL", [leagueId]);
  if (!rows[0]?.state || !playedAsYouWatch(StateLogic.migrateLeagueState(structuredClone(rows[0].state)))) return;
  if (!(await gameEndRow(userId, leagueId, seen, was))) return;
  const { rows: others } = await pool.query<{ user_id: string }>("SELECT user_id FROM league_memberships WHERE league_id = $1 AND user_id IS NOT NULL AND user_id <> $2", [leagueId, userId]);
  const { seasonId } = await leagueSeason(leagueId);
  for (const o of others) await notifyGameEnded(o.user_id, leagueId, await markOf(o.user_id, seasonId, leagueId), true);
}

/** One row of the bell, made before it's written. */
interface Row {
  type: "episodeResults" | "finalScores";
  /** How much it's about you: 6 a game you won or are out of, 5 one that ended, 4 what else you won or lost, 3 a place that moved, 2 news, 1 a
   *  place that held. */
  weight: 1 | 2 | 3 | 4 | 5 | 6;
  /** Where you finished, so a run of endings reads best first. */
  place?: number;
  /** bell-night.ts: news another of your games may say too, and this one's words when it does; what the finale's eve is made of. */
  same?: string;
  alt?: { title: string; body: string };
  head?: string;
  first?: string;
  last?: string;
  /** The finale's eve: its game's name, and its body once a row above has said the finale's next. */
  game?: string;
  /** Its finale's points count more ("Finale counts double"). */
  counts?: string | null;
  rest?: string;
  message: PushMessage;
}
const sendRow = (userId: string, r: Row, push: boolean) => sendPush(pool, [userId], r.type, r.message as Parameters<typeof sendPush>[3], { seasonId: r.message.seasonId, push });

/**
 * A game's end, said once to one person after they've seen it: at their reveal of its last episode (the bell only, they're in the app:
 * notifyReveal), or at the results for someone who sees them straight away (`push`). Nothing before: a finale's "You won" would say who
 * won the show.
 */
export async function notifyGameEnded(userId: string, leagueId: string, seen: number, push: boolean): Promise<void> {
  const r = await gameEndRow(userId, leagueId, seen);
  if (r) await sendRow(userId, r, push);
}

/** Its row (lane 7 part 12, l7-p12-end-shape.md A5): "Jordan won Lineup League" / "By 8 points · you were 3rd", from the standing Home
 *  reads (couch-hub.ts gameWordsAt), so a game of questions, Weekly Calls, Bingo and a game in stages are told as the rest are. `was`:
 *  their mark before this reveal. An end within it is no news (the bell drops a row after 30 days, its key too, so it was told again). */
async function gameEndRow(userId: string, leagueId: string, seen: number, was: number | null = null): Promise<Row | null> {
  const { rows } = await pool.query<{ state: LeagueState; name: string; player_id: string | null }>(
    "SELECT l.state, l.name, m.player_id FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 WHERE l.id = $1 AND l.deleted_at IS NULL",
    [leagueId, userId]
  );
  const r = rows[0];
  if (!r?.player_id || !r.state || (r.state.settings as { archivedAt?: string } | undefined)?.archivedAt) return null;
  const state = StateLogic.migrateLeagueState(structuredClone(r.state));
  // A stage of a game in stages (lane 7 part 1): its end is a night of a game still going, never a trophy or "final results"
  // ("Cut & Redraft: Jordan won the Guillotine" / "You were 4th · New draft from Ep 5"); the game's own end says how it ended.
  const stageOf = (state.settings as { stageOf?: string }).stageOf;
  if (stageOf) {
    const end = StateLogic.lastEpisode(state) ?? (StateLogic.seasonEnded(state) ? StateLogic.SpoilerLogic.latestWithResults(state) : null);
    if (!StateLogic.gameOver(state) || end == null || end > seen || (was !== null && end <= was)) return null;
    const table = tableOf(StateLogic.spanView(state), r.player_id, () => null);
    const me = table.find((x) => x.you) ?? null;
    const { rows: fam } = await pool.query<{ id: string; name: string; state: LeagueState; stage_of: string | null }>(
      "SELECT id, name, state, stage_of FROM leagues WHERE (id = $1 OR stage_of = $1) AND deleted_at IS NULL",
      [stageOf]
    );
    const parent = fam.find((x) => x.id === stageOf);
    if (!parent?.state) return null;
    const whole = StateLogic.migrateLeagueState(structuredClone(parent.state));
    if (StateLogic.gameOver(whole) && (StateLogic.lastEpisode(whole) ?? end) <= end) return null;
    const own = (name: string) => name.split(" · ").slice(1).join(" · ") || name;
    const next = fam
      .filter((x) => x.stage_of === stageOf && x.id !== leagueId && x.state)
      .map((x) => ({ name: own(x.name), from: StateLogic.startEpisode(StateLogic.migrateLeagueState(structuredClone(x.state))) as number | null }))
      .filter((x) => x.from != null && x.from > end)
      .sort((a, b) => a.from! - b.from!)[0];
    // Seen past where the next stage starts (someone catching up, several episodes at once): the game has moved on, so its end is no news.
    if (next && next.from! <= seen) return null;
    const winners = table.filter((x) => x.place === 1);
    const youWon = !!me && me.place === 1;
    const others = winners.filter((x) => !x.you).map((x) => x.name.split(" ")[0]);
    const who = youWon ? (others.length ? `${someNamed(["you", ...others])} tied` : "you won") : others.length > 1 ? `${someNamed(others)} tied` : `${others[0] ?? "Someone"} won`;
    const stage = own(r.name);
    const head = who.endsWith("tied") ? `${who} in the ${stage}` : `${who} the ${stage}`;
    const tail = next ? `${next.name} starts Ep ${next.from}` : "The game goes on";
    const body = youWon ? tail : me ? `You were ${placeWords(me.place, table.some((x) => x !== me && x.place === me.place)).toLowerCase()} · ${tail}` : tail;
    const ls = await leagueSeason(leagueId);
    return {
      type: "episodeResults",
      weight: youWon ? 4 : 2,
      message: { title: `${parent.name}: ${head}`, body, next: ls.seasonId ? `/show/${ls.seasonId}/game/${stageOf}` : "/home", tag: `stage-${leagueId}`, key: `stage:${leagueId}`, seasonId: ls.seasonId },
    };
  }
  // Most games say they're over themselves; one of questions, calls or bingo, or in stages, only its standing does.
  const pieces = StateLogic.piecesOf(state);
  if (!pieces.hasQuestions && !pieces.hasCalls && !pieces.hasBingo && !StateLogic.StageLogic.on(state) && !StateLogic.gameOver(state)) return null;
  // A sport's final is said once, by the sports job (sports/game-pushes.ts: held there until it's shown): one week's or one game's picks
  // are always its to tell; any other of a sport's games, where the bell has it already (tellWeek).
  if (pieces.hasQuestions && StateLogic.StatsLogic.readsGames(state) && StateLogic.endEpisode(state) !== null && StateLogic.endEpisode(state) === StateLogic.startEpisode(state)) return null;
  const over = StateLogic.lastEpisode(state) ?? (StateLogic.seasonEnded(state) ? StateLogic.SpoilerLogic.latestWithResults(state) : null);
  if (over != null && (await pool.query("SELECT 1 FROM notifications WHERE user_id = $1 AND key = $2", [userId, `sportsweek:${leagueId}:${over}`])).rows.length) return null;
  const { gameWordsAt } = await import("./couch-hub");
  const w = await gameWordsAt(userId, leagueId, seen);
  if (!w?.end || (was !== null && w.standing.through <= was)) return null;
  // Answers and calls the final results still settle can change who won (tellHeld tells it then).
  if ((pieces.hasQuestions || pieces.hasCalls) && waitsForFinal(state, w.standing.through)) return null;
  if (await stillToPlay(state, leagueId, w.standing.through)) return null;
  // 2nd by less than your bench scored all season (lane 7 part 14): said in the margin's place, in a game of points and lineups.
  const bench = benchHadIt(StateLogic.GhostLogic.viewFor(state, r.player_id, seen), r.player_id);
  const words = endNotice(r.name, { ...w.end, ...(bench ? { bench } : {}) });
  const ls = await leagueSeason(leagueId);
  return {
    type: "finalScores",
    // Yours: a win or a tie for one, your team's, the couch's either way.
    weight: w.end.you?.won && !w.end.coop ? 6 : 5,
    place: w.end.you?.place,
    message: { title: words.title, body: words.body, next: ls.seasonId ? `/show/${ls.seasonId}/game/${leagueId}` : "/home", tag: `end-${leagueId}`, key: `end:${leagueId}`, seasonId: ls.seasonId },
  };
}

/**
 * The finale next, said once to one person after they've seen the episode before it (lane 2, l2-shape.md §F: "Finale next in Lineup
 * League" / "2nd · 2 points behind Jordan", "Final · Jordan next"): at their reveal of it (the bell only), or at its results for someone
 * who sees them straight away (`push`). Nobody is told they're out of it (out of the playoffs, out of a pool): no news to act on.
 */
export async function notifyFinaleNext(userId: string, leagueId: string, seen: number, push: boolean): Promise<void> {
  const r = await finaleRow(userId, leagueId, seen);
  if (r) await sendRow(userId, r, push);
}

/** Its row, where you stand from the standing Home reads (gameWordsAt), every kind of game's (lane 7 part 12). */
async function finaleRow(userId: string, leagueId: string, seen: number): Promise<Row | null> {
  const { rows } = await pool.query<{ state: LeagueState; name: string; player_id: string | null; episodes: number | null; kind: string | null }>(
    `SELECT l.state, l.name, m.player_id, ss.episode_count AS episodes, s.kind
       FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 ${LEAGUE_SEASON_JOIN}
      WHERE l.id = $1 AND l.deleted_at IS NULL`,
    [leagueId, userId]
  );
  const r = rows[0];
  if (!r?.player_id || !r.state || (r.state.settings as { archivedAt?: string; stageOf?: string } | undefined)?.archivedAt) return null;
  // A sport has weeks, never a finale: its week's own notice says whom you play next, the championship by its name (sports/game-pushes.ts).
  if (r.kind === "sport") return null;
  const state = StateLogic.migrateLeagueState(structuredClone(r.state));
  // A stage's last night is its game's to say.
  if ((state.settings as { stageOf?: string }).stageOf) return null;
  const last = StateLogic.endEpisode(state) ?? (Number.isInteger(r.episodes) ? r.episodes : null);
  if (last == null || seen !== last - 1 || StateLogic.gameOver(state)) return null;
  const pieces = StateLogic.piecesOf(state);
  // Its night's results are in (Weekly Calls and Bingo keep none of their own).
  if (!pieces.hasCalls && !pieces.hasBingo && !StateLogic.StageLogic.on(state) && StateLogic.SpoilerLogic.latestWithResults(StateLogic.GhostLogic.viewFor(state, r.player_id, seen)) < seen) return null;
  const { gameWordsAt } = await import("./couch-hub");
  const w = await gameWordsAt(userId, leagueId, seen);
  if (!w || w.end || w.out || w.glance.life !== "final") return null;
  const ls = await leagueSeason(leagueId);
  // Nobody has a place before anyone has scored (Long Game, every call waiting on the finale): the row's own words then.
  const n = finaleNotice(r.name, w.glance.chip ? w.lead : (w.glance.fact ?? w.lead));
  return {
    // A night of a game still going: the eye, as its nights have. The trophy says a game is over, and nothing else (lane 7 part 1).
    type: "episodeResults",
    weight: 2,
    game: r.name,
    counts: w.glance.counts ?? null,
    message: { title: n.title, body: n.body, next: ls.seasonId ? `/show/${ls.seasonId}/game/${leagueId}` : "/home", tag: `finale-${leagueId}`, key: `finale:${leagueId}`, seasonId: ls.seasonId },
  };
}

/**
 * A game's night, said once to one person at their reveal of it, the bell only (they've just seen it; whoever sees results straight away
 * already has the results push): what happened, then where it left you ("Called It: 3 of 4 right" / "Up to 2nd · 6 points behind Riley").
 * Nothing on a night with nothing of yours, a stage's (its game says it), the game's last night (its end notice says it), one that waits
 * for its final results (waitsForFinal), or one after you were cut (told the night it happened, never every night after: bell-night.ts).
 * Nor on a week the sports job tells (below).
 */
async function gameNightRow(userId: string, leagueId: string, seen: number): Promise<Row | null> {
  const { rows } = await pool.query<{ state: LeagueState; name: string; player_id: string | null; kind: string | null; term: string | null }>(
    `SELECT l.state, l.name, m.player_id, s.kind, s.episode_term AS term
       FROM leagues l JOIN league_memberships m ON m.league_id = l.id AND m.user_id = $2 LEFT JOIN shows s ON s.slug = l.settings->>'showId'
      WHERE l.id = $1`,
    [leagueId, userId]
  );
  const r = rows[0];
  if (!r?.player_id || !r.state || (r.state.settings as { archivedAt?: string } | undefined)?.archivedAt) return null;
  const state = StateLogic.migrateLeagueState(structuredClone(r.state));
  if (waitsForFinal(state, seen)) return null;
  const pieces = StateLogic.piecesOf(state);
  // A sport's week is told once, by the sports job at its last final, held as its results are ("Week 12 · You beat Sam"). A season of
  // picks' weeks aren't its to tell (jobTells): they're said here, in the sport's word for a week.
  const sport = r.kind === "sport";
  if (sport && jobTells(state)) return null;
  if ((state.settings as { stageOf?: string }).stageOf || !StateLogic.inPlay(state, seen) || (StateLogic.gameOver(state) && (StateLogic.lastEpisode(state) ?? seen) <= seen)) return null;
  // Co-op (lane 4, A27): the couch's night, the same for everyone ("Together: the couch kept its lives" / "2 lives left · saved by Riley and Sam";
  // "the couch lost a life" / "1 left"); a night with nothing to answer for, nothing; the game's last night, its end notice.
  if (pieces.hasCoop) {
    const view = StateLogic.GhostLogic.viewFor(state, r.player_id, seen);
    if (StateLogic.SpoilerLogic.latestWithResults(view) < seen) return null;
    const answers = (
      await pool.query<{ player_id: string; question: string; episode: number; answer: unknown; late: number; changes: number; guessed: boolean }>("SELECT player_id, question, episode, answer, late, changes, guessed FROM game_answers WHERE league_id = $1", [leagueId])
    ).rows.map((a) => ({ playerId: a.player_id, question: a.question, episode: a.episode, answer: a.answer, late: a.late, changes: a.changes, ...(a.guessed ? { guessed: true as const } : {}) }));
    const c = StateLogic.AnswerLogic.walk(view, answers, StateLogic.AnswerLogic.facts(view))?.coop;
    const night = c?.nights?.find((x) => x.episode === seen);
    if (!c || !night || !night.answers.length) return null;
    const first = (id: string) => (id === r.player_id ? "you" : ((view.players ?? []).find((p) => p.id === id)?.name ?? "someone").split(" ")[0]);
    // (A guess put in for somebody who left it can save the night, and isn't credited to them.)
    const right = night.answers.filter((a) => a.right && !a.guessed).map((a) => first(a.seat)).sort((a, b) => Number(b === "you") - Number(a === "you"));
    const left = `${c.lives} ${c.lives === 1 ? "life" : "lives"} left`;
    const [head, body] = night.saved ? ["the couch kept its lives", right.length ? `${left} · saved by ${someNamed(right, night.answers.length)}` : left] : ["the couch lost a life", left];
    const ls = await leagueSeason(leagueId);
    return { type: "episodeResults", weight: night.saved ? 2 : 4, head, message: { title: `${r.name}: ${head}`, body, next: ls.seasonId ? `/show/${ls.seasonId}/game/${leagueId}` : "/home", tag: `night-${leagueId}-${seen}`, key: `night:${leagueId}:${seen}`, seasonId: ls.seasonId } };
  }
  // Every other game (lane 7 part 14): the night as the reveal's own slide has it, in the bell's grammar (bell-night.ts).
  const ls = await leagueSeason(leagueId);
  if (!ls.seasonId) return null;
  const { nightPart } = await import("./season-episodes");
  const at = await nightPart({ id: userId } as Parameters<typeof nightPart>[0], ls.seasonId, leagueId, seen);
  const night = at && bellNight(at.part, at.view, at.playerId, seen);
  if (!night) return null;
  const say = (x: string) => (r.kind === "awards" ? inShowWords(x, showWords({ episode: r.term })) : sport ? x.replace(/\bEp (\d+)\b/g, (_, k: string) => epName(showWords({ episode: r.term && r.term !== "Game" ? r.term : "Week" }), Number(k))) : x);
  const { weight, same, alt, first, last } = night;
  const [head, body] = [say(night.head), say(night.body)];
  return {
    type: "episodeResults",
    weight,
    head,
    first,
    last,
    ...(same && alt ? { same, alt: { title: `${r.name}: ${alt.head}`, body: alt.body } } : {}),
    message: { title: `${r.name}: ${head}`, body, next: `/show/${ls.seasonId}/game/${leagueId}`, tag: `night-${leagueId}-${seen}`, key: `night:${leagueId}:${seen}`, seasonId: ls.seasonId },
  };
}

// ---------- waivers ----------

/**
 * The commissioner opened, changed or turned off a waiver window: the rotation hears the window's no-names line, anyone whose
 * claim it trimmed hears that instead (waiver-pushes.js windowMessages). `before` is windowSnapshot from inside the lock,
 * before the change.
 */
export function notifyWaiverWindow(leagueId: string, state: LeagueState, before: WindowSnapshot | null, periodId: string, trimmed: string[], actorUserId: string | null) {
  after(() => sendWindow(pool, leagueId, state, before, periodId, trimmed, { actorUserId }));
}

// ---------- predictions ----------

// ---------- the couch chat ----------

interface ChatPosted {
  messageId: string;
  authorId: string;
  authorName: string;
  text: string;
  /** Posted into a game's chat (classic's league chat, or the new design's couch chat with a game on the season). */
  leagueId?: string | null;
  /** Posted on a show the couch only watches. */
  couchId?: string | null;
  seasonId?: string | null;
  /** Said to the couch on no show (`seasonId`: the one it's held to, null for nobody), or on an episode, and which. Neither: in the show's Chat. */
  saidIn?: "couch" | "episode";
  episode?: number;
}

/**
 * A message in a couch's chat about a show: everyone on the couch who plays there or follows it hears, worded as the chat would show it to them
 * (step 15 part 2; couch-chat.ts). Only the couch: a seat in one of its games is no place in its conversation (a guest's: docs/PLAN-ways-in.md).
 * It went to everybody with a seat till December 2026, words and all.
 *
 * Said to the couch on no show (docs/PLAN-talk.md slice 4), everyone on it hears, and somebody who doesn't watch the show it's held to reads it
 * at once. It opens where it's read: the couch's Chat, the show's, or the episode it's on.
 *
 * Waiting for someone (said.ts: past where they are) it says who wrote, never what; with Couch chat on Skip possible
 * spoilers (the recommended one) one that waits isn't pushed at all, and Never sends nothing; each couch can have its own. One notification per
 * conversation on a device, kept up to date. Never in the bell (the Chat tab has its own count).
 */
export function notifyCouchChat(posted: ChatPosted) {
  notifyAfter("chat", async () => {
    let couchId = posted.couchId ?? null;
    let seasonId = posted.seasonId ?? null;
    let label = "";
    let leagueIds: string[] = [];
    const everyone = posted.saidIn === "couch";
    if (posted.leagueId) {
      const ls = await leagueSeason(posted.leagueId);
      couchId = ls.couchId;
      seasonId = ls.seasonId;
      label = ls.label;
      // The couch's games on the season, and the league's linked group (classic's conversation): one and the same today.
      const { rows } = couchId && seasonId
        ? await pool.query(
            `SELECT l.id FROM leagues l ${LEAGUE_SEASON_JOIN} WHERE l.couch_id = $1 AND ss.id = $2 AND l.deleted_at IS NULL AND l.solo IS NULL`,
            [couchId, seasonId]
          )
        : { rows: [] as { id: string }[] };
      leagueIds = [...new Set([...rows.map((r) => r.id as string), ...(await groupLeagueIds(posted.leagueId))])];
    } else if (seasonId) {
      const info = await seasonInfo(seasonId);
      label = info?.label ?? "";
      if (everyone) {
        const { rows } = await pool.query(`SELECT l.id FROM leagues l ${LEAGUE_SEASON_JOIN} WHERE l.couch_id = $1 AND ss.id = $2 AND l.deleted_at IS NULL AND l.solo IS NULL`, [couchId, seasonId]);
        leagueIds = rows.map((r) => r.id as string);
      }
    }
    if (!couchId && !leagueIds.length) return null;

    const [{ rows: players }, { rows: followers }, message, couch, { rows: members }] = await Promise.all([
      pool.query(
        `SELECT DISTINCT m.user_id FROM league_memberships m
          WHERE m.league_id = ANY($1::uuid[]) AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = $2 AND cm.user_id = m.user_id))`,
        [leagueIds, couchId]
      ),
      couchId && seasonId
        ? pool.query(
            `SELECT cm.user_id FROM couch_members cm JOIN show_follows f ON f.user_id = cm.user_id AND f.season_id = $2 AND f.following
              WHERE cm.couch_id = $1`,
            [couchId, seasonId]
          )
        : Promise.resolve({ rows: [] as { user_id: string }[] }),
      lineToTell(posted.messageId, couchId ?? posted.leagueId!),
      couchId ? pool.query("SELECT name FROM couches WHERE id = $1", [couchId]) : Promise.resolve({ rows: [] as { name: string }[] }),
      everyone ? pool.query("SELECT user_id FROM couch_members WHERE couch_id = $1", [couchId]) : Promise.resolve({ rows: [] as { user_id: string }[] }),
    ]);
    if (!message) return null;
    // Out of the conversation: a ghost the games can't see.
    const ghosts = leagueIds.length ? await hiddenFromGroup(leagueIds) : new Set<string>();
    const watch = new Set([...players.map((p) => p.user_id as string), ...followers.map((f) => f.user_id as string)]);
    const userIds = [...new Set([...watch, ...members.map((m) => m.user_id as string)])].filter((id) => id !== posted.authorId && !ghosts.has(id));
    if (!userIds.length) return null;
    // "Survivor 51 · Couch Council" (a couch named for the show says it once).
    const title = [...new Set([everyone ? "" : label, couch.rows[0]?.name].filter(Boolean))].join(" · ") || (posted.leagueId ? await leagueName(posted.leagueId) : "Couch chat");
    const tag = everyone ? `chat-${couchId}` : `chat-${couchId ?? posted.leagueId}-${seasonId ?? ""}`;
    const next = everyone ? `/chat?couch=${couchId}` : !seasonId ? "/home" : posted.saidIn === "episode" ? `/show/${seasonId}/episodes?page=ep${posted.episode}` : `/show/${seasonId}/chat`;
    // A team's games' names, read once and only when one that waits needs one.
    let names: Promise<Record<number, GameLabel> | null> | null = null;
    const namesNow = () => (names ??= gameNames(seasonId));
    return {
      userIds,
      // (A show kept quiet is that show's: what's said to the couch isn't on it.)
      seasonId: everyone ? null : seasonId,
      // The couch's own chat choice applies (settings Round 1, A9): reader.chat is it, when they've set one there.
      couchId,
      bell: false,
      message: async (reader: PushReader): Promise<PushMessage | null> => {
        const as = { ...(await seasonReader(reader.userId, seasonId)), off: !watch.has(reader.userId) };
        const waits = !mayRead(message, as);
        if (waits && reader.chat === "quiet") return null;
        return {
          title,
          body: waits
            ? everyone
              ? `${posted.authorName} said something to the couch. It's there once you've seen ${label}, ${pushEp(await namesNow(), message.episode ?? as.mark + 1)}.`
              : byAuthorMark(message)
              ? `${posted.authorName} sent a message from further along. Catch up to read it.`
              : `${posted.authorName} sent a message. It may be about ${pushEp(await namesNow(), as.fold?.episode ?? as.mark + 1)}: catch up when you reveal.`
            : truncate(`${posted.authorName}: ${posted.text}`),
          next,
          tag,
          seasonId: everyone ? null : seasonId,
        };
      },
    };
  });
}

/** Of these people, those behind on a game live, on their own clock or watching it as if live, and who haven't shown its score: its final waits
 *  for them (sports/places.ts waitsFor), and so does what's said of it meanwhile. */
async function waitingOn(userIds: string[], event: string): Promise<Set<string>> {
  const waits = await Promise.all(userIds.map(async (id) => ((await waitsFor(id, [event])) ? id : null)));
  return new Set(waits.filter((id): id is string => !!id));
}

/** A message in a league's room (league-chat.ts), in its game's thread when `event` names one ("Eagles at Jets": `eventName`). */
interface LeagueChatPosted {
  messageId: string;
  authorId: string;
  authorName: string;
  text: string;
  couchId: string;
  league: string;
  event: string | null;
  eventName: string | null;
}

/**
 * A message in a league's room (docs/PLAN-sports-couch.md B1 session 5): the couch's members who follow the league (league_follows:
 * a team followed follows its league too), not its author. A thread's message holds its words back from anyone they wait for in its Chat
 * (said.ts: hiding the game's score, watching it as if live, or behind on it on their own clock: "TOUCHDOWN" reached somebody a
 * quarter behind): "Riley wrote in Eagles at Jets"; with Couch chat on Skip possible spoilers it
 * isn't pushed to them at all. One notification per room on a device; never in the bell (the tab has its count).
 */
export function notifyLeagueChat(posted: LeagueChatPosted) {
  notifyAfter("chat", async () => {
    const [{ rows: members }, { rows: couch }, line] = await Promise.all([
      pool.query("SELECT cm.user_id FROM couch_members cm JOIN league_follows lf ON lf.user_id = cm.user_id AND lf.league = $2 WHERE cm.couch_id = $1", [posted.couchId, posted.league]),
      pool.query("SELECT name FROM couches WHERE id = $1", [posted.couchId]),
      lineToTell(posted.messageId, posted.couchId),
    ]);
    const userIds = members.map((m) => m.user_id as string).filter((id) => id !== posted.authorId);
    if (!line || !userIds.length) return null;
    // Each as they are on the game: holding its score, watching it as if live, or on a clock of their own.
    const readers = await gameReaders(userIds, posted.league, posted.event ? { event: posted.event, at: line.sports_event_at ?? null } : null);
    const leagueWord = posted.league.split("/").pop()!.toUpperCase();
    const title = [leagueWord, couch[0]?.name].filter(Boolean).join(" · ");
    const next = `/league/${posted.league}/chat${posted.event ? `?thread=${encodeURIComponent(posted.event)}` : ""}`;
    return {
      userIds,
      couchId: posted.couchId,
      bell: false,
      message: async (reader: PushReader): Promise<PushMessage | null> => {
        const as = readers.get(reader.userId);
        const hold = !as || !mayRead(line, as);
        if (hold && reader.chat === "quiet") return null;
        return {
          title,
          body: hold
            ? `${posted.authorName} wrote in ${posted.eventName ?? "a game's thread"}. Show the score to read it.`
            : truncate(`${posted.authorName}${posted.eventName ? ` in ${posted.eventName}` : ""}: ${posted.text}`),
          next,
          tag: `chat-${posted.couchId}-${posted.league}`,
        };
      },
    };
  });
}

// ---------- joining ----------

/** How long somebody's arrival on a couch waits, so the game they came for, which its link puts them in a moment later, is said with it: one person coming is
 *  one notice, wherever they came to. */
const ARRIVAL_MS = 20_000;
type SeasonOfGame = Awaited<ReturnType<typeof leagueSeason>>;
/** A sports game's name as its lists' names are worked out from it. */
const sportsLeague = (ls: SeasonOfGame) => ({ name: ls.leagueName, gameName: ls.leagueName, on: / · (.+)$/.test(ls.leagueName) ? { what: ls.leagueName.replace(/^.* · /, "") } : null });
/** A sports game by the one name every list gives it ("Week 12 picks", never "Pick'em · Week 12": the main session, lane 6 part 6). */
const joinedAs = (ls: SeasonOfGame): string => (ls.sport ? sportsGameName({ name: ls.leagueName, on: sportsLeague(ls).on }) : ls.leagueName);

/** Someone joined (or came back to) a league: everyone already in it, not the person joining. */
export function notifyMemberJoined(leagueId: string, joinerUserId: string, joinerName: string, returning: boolean, hold?: { ms: number }) {
  notifyAfter("memberJoined", async () => {
    // A join's Undo (BACKLOG 558): wait out its toast, then tell nobody if they've gone back out meanwhile.
    if (hold) {
      await new Promise((r) => setTimeout(r, hold.ms));
      const { rows } = await pool.query("SELECT 1 FROM league_memberships WHERE league_id = $1 AND user_id = $2", [leagueId, joinerUserId]);
      if (!rows.length) return null;
    }
    const userIds = await leagueMemberUserIds(leagueId, joinerUserId);
    if (!userIds.length) return null;
    // Come to the couch this minute, by its code or this game's link: the couch's own notice says both.
    const { rows: arriving } = await pool.query("SELECT 1 FROM leagues l JOIN couch_members m ON m.couch_id = l.couch_id AND m.user_id = $2 WHERE l.id = $1 AND m.via = 'couch' AND m.joined_at > now() - make_interval(secs => $3)", [leagueId, joinerUserId, (ARRIVAL_MS + (hold?.ms ?? 0)) / 1000]);
    if (arriving.length) return null;
    const ls = await leagueSeason(leagueId);
    const gameName = joinedAs(ls);
    // Each person as the app names them (person-name.ts: their first name, else their username), never a seat's own name, which is
    // often the username (release 1: "zt_nd_sam joined Week 15 picks.").
    const { rows: me } = await pool.query(`SELECT ${PERSON_NAME_SQL("u")} AS name FROM "user" u WHERE u.id = $1`, [joinerUserId]).catch(() => ({ rows: [] as { name: string }[] }));
    const joinerFirst: string = me[0]?.name || joinerName;
    // A week's picks are everybody's, and being on them is picking (sports/week-picks.ts): who's there is on the league's Games tab, never a push. But for
    // somebody who came by the game's own link (docs/PLAN-ways-in.md): whoever sent it hears that they're in, and nobody else does.
    if (ls.sport && isTurnPicks(sportsLeague(ls))) {
      const { rows: sent } = await pool.query(
        `SELECT m.invited_by AS by FROM league_memberships m JOIN leagues l ON l.id = m.league_id
          WHERE m.league_id = $1 AND m.user_id = $2 AND m.invited_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM couch_members cm WHERE cm.couch_id = l.couch_id AND cm.user_id = m.user_id)`,
        [leagueId, joinerUserId]
      );
      if (!sent.length) return null;
      return {
        userIds: [sent[0].by as string],
        seasonId: ls.seasonId,
        message: {
          ...joinedNotice([joinerFirst], gameName, returning),
          next: ls.seasonId ? `/show/${ls.seasonId}/game/${leagueId}` : "/home",
          tag: `joined-${leagueId}`,
          key: `joined:${leagueId}:${joinerUserId}`,
          seasonId: ls.seasonId,
        },
      };
    }
    // BACKLOG 471 (the e3x review: three "joined" notices to the maker in a minute): everyone who joined today, but the reader, in one
    // notice that gathers (push-core.js keep's fold): "Fan, Drive-by and Forgetter joined Game-night draft".
    if (!returning) {
      const { rows } = await pool.query(
        `SELECT m.user_id, ${PERSON_NAME_SQL("u")} AS name
           FROM league_memberships m JOIN "user" u ON u.id = m.user_id
          WHERE m.league_id = $1 AND m.player_id IS NOT NULL AND m.created_at > now() - interval '24 hours' AND m.role <> 'commissioner'
          ORDER BY m.created_at`,
        [leagueId]
      ).catch(() => ({ rows: [] as { user_id: string; name: string | null }[] }));
      const seen = rows.filter((r) => !!r.name) as { user_id: string; name: string }[];
      const joined = seen.some((r) => r.user_id === joinerUserId) ? seen : [...seen, { user_id: joinerUserId, name: joinerFirst }];
      const day = new Date().toISOString().slice(0, 10);
      return {
        userIds,
        seasonId: ls.seasonId,
        message: async (reader: PushReader): Promise<PushMessage | null> => {
          const names = joined.filter((r) => r.user_id !== reader.userId).map((r) => String(r.name));
          if (!names.length) return null;
          return {
            ...joinedNotice(names, gameName),
            next: ls.seasonId ? `/show/${ls.seasonId}/games` : "/home",
            tag: `joined-${leagueId}`,
            key: `joined:${leagueId}:${day}`,
            fold: true,
            seasonId: ls.seasonId,
          };
        },
      };
    }
    return {
      userIds,
      seasonId: ls.seasonId,
      message: {
        ...joinedNotice([joinerFirst], gameName, returning),
        next: ls.seasonId ? `/show/${ls.seasonId}/games` : "/home",
        tag: `joined-${leagueId}`,
        seasonId: ls.seasonId,
      },
    };
  });
}

/**
 * A late joiner chose where to start (StateLogic.GhostLogic): the commissioners, who are the only ones who can see them, hear
 * about it -- with a link to where they'd add them to the league.
 */
export function notifyLateJoinerStarted(leagueId: string, name: string, startEpisode: number) {
  notifyAfter("memberJoined", async () => {
    const { rows } = await pool.query("SELECT user_id FROM league_memberships WHERE league_id=$1 AND role='commissioner'", [leagueId]);
    if (!rows.length) return null;
    const ls = await leagueSeason(leagueId);
    const from = epName({ episode: "episode", names: await gameNames(ls.seasonId) }, startEpisode);
    return {
      userIds: rows.map((r) => r.user_id as string),
      seasonId: ls.seasonId,
      message: {
        title: "A late joiner started",
        body: `${name} is playing ${ls.leagueName} from ${from}, out of sight until you add them.`,
        next: ls.seasonId ? manageNext(ls.seasonId, leagueId) : "/home",
        tag: `joined-${leagueId}`,
        seasonId: ls.seasonId,
      },
    };
  });
}

/** A game's settings (src/new/manage/jobs.tsx manageHref, which a server module can't import): over Games you run. */
const manageNext = (seasonId: string, leagueId: string) => `/show/${seasonId}/backstage?page=game-settings&game=${leagueId}&from=games`;

/** Invited to a league: reaches the invitee only if the identifier matches an existing account. */
// One push however many leagues it's for: inviting someone to every linked league sends a single "invited you to A, B and C",
// not one per league.
export function notifyInvite(leagueIds: string | string[], identifier: string, inviterName: string) {
  const ids = Array.isArray(leagueIds) ? leagueIds : [leagueIds];
  if (!ids.length) return;
  notifyAfter("invite", async () => {
    const { rows } = await pool.query(`SELECT id FROM "user" WHERE lower(username)=lower($1) OR ("emailVerified" AND lower(email)=lower($1))`, [identifier]);
    if (!rows.length) return null;
    const names = await Promise.all(ids.map((id) => leagueName(id)));
    return {
      userIds: rows.map((r) => r.id),
      message: {
        title: ids.length > 1 ? "League invites" : "League invite",
        body: `${inviterName} invited you to ${andList(names)}.`,
        next: "/home",
        tag: `invite-${ids[0]}`,
      },
    };
  });
}

/**
 * Someone on the couch asked to join a game whose Who can join is "They ask first" (step 9): whoever runs it hears, with a link to
 * that game's settings, where the request waits over the block (classic: the game's players). Its key is the request's, so the bell's
 * row lets them in itself and knows when somebody has (bell-asks.ts). `gameName`: the game's own name, as every list has it.
 */
export function notifyJoinRequest(requestId: string, leagueId: string, seasonId: string | null, name: string, gameName: string) {
  notifyAfter("memberJoined", async () => {
    const { rows } = await pool.query("SELECT user_id FROM league_memberships WHERE league_id = $1 AND role IN ('commissioner', 'admin')", [leagueId]);
    if (!rows.length) return null;
    const { label } = await leagueSeason(leagueId);
    return {
      userIds: rows.map((r) => r.user_id as string),
      seasonId,
      message: {
        title: `${name} asked to join ${gameName}`,
        body: `${label} · Let them in, or not.`,
        next: seasonId ? manageNext(seasonId, leagueId) : "/home",
        tag: `join-request-${leagueId}`,
        key: `asks:${requestId}`,
        seasonId,
      },
    };
  });
}

/** Whoever runs a game let someone in (step 9): they hear, with a link to the show, where they join it. `code`: they asked by the game's own link and
 *  aren't on its couch (docs/PLAN-ways-in.md), so that link's the page they join it on. */
export function notifyLetIn(requestId: string, leagueId: string, seasonId: string | null, userId: string, byName: string, gameName: string, code: string | null = null) {
  notifyAfter("memberJoined", async () => ({
    userIds: [userId],
    seasonId,
    message: {
      title: `You're in: ${gameName}`,
      body: `${byName} let you in. ${code ? "Open it and play." : "Pick where you start."}`,
      next: code ? `/join/${code}` : seasonId ? `/show/${seasonId}/games` : "/home",
      tag: `let-in-${leagueId}`,
      key: `letin:${requestId}`,
      seasonId,
    },
  }));
}

/**
 * The desk handed someone games nobody else would run (docs/PLAN-desk-parity.md step 1, Hand on): they hear they're the
 * Commissioner now, with a link to Games you run on its show. One notice for all of them, under Invites and join requests.
 */
export function notifyHandedOn(o: { userId: string; leagueIds: string[]; games: string; key: string }) {
  if (!o.leagueIds.length) return;
  notifyAfter("invite", async () => {
    const ls = await leagueSeason(o.leagueIds[0]);
    const many = o.leagueIds.length > 1;
    return {
      userIds: [o.userId],
      seasonId: ls.seasonId,
      message: {
        title: `You run ${o.games} now`,
        // Results settle by themselves (docs/PLAN-results-settle.md), so they aren't the runner's to list.
        body: `You're ${many ? "their" : "its"} Commissioner: ${many ? "their" : "its"} rules and who plays are yours.`,
        next: ls.seasonId ? `/show/${ls.seasonId}/backstage` : "/home",
        tag: `handed-${o.key}`,
        key: `handed:${o.key}:${o.userId}`,
        seasonId: ls.seasonId,
      },
    };
  });
}

/**
 * The desk signed someone in to a seat, or put them back in a game they'd left (docs/PLAN-desk-parity.md part 6b): they
 * hear, with a link to the game's show. Under Invites and join requests.
 */
export function notifyDeskSeat(o: { userId: string; leagueId: string; title: string; body: string; key: string }) {
  notifyAfter("invite", async () => {
    const ls = await leagueSeason(o.leagueId);
    return {
      userIds: [o.userId],
      seasonId: ls.seasonId,
      message: {
        title: o.title,
        body: o.body,
        next: ls.seasonId ? `/show/${ls.seasonId}/games` : "/home",
        tag: `seat-${o.leagueId}`,
        key: `seat:${o.key}:${o.userId}`,
        seasonId: ls.seasonId,
      },
    };
  });
}

/** Of these people, those on this couch. */
const onIt = async (couchId: string, userIds: string[]) =>
  new Set((await pool.query<{ user_id: string }>("SELECT user_id FROM couch_members WHERE couch_id = $1 AND user_id = ANY($2::text[])", [couchId, userIds])).rows.map((r) => r.user_id));

/**
 * The desk deleted a game (docs/PLAN-desk-parity.md part 6a): whoever had a seat in it hears, and that it can come back for
 * 30 days. Under A game started: a game's coming and going on your couch. A guest in it (docs/PLAN-ways-in.md) isn't told whose couch it was on.
 */
export function notifyGameDeleted(o: { userIds: string[]; leagueId: string; name: string; couch: string | null; seasonId: string | null; batch: string }) {
  if (!o.userIds.length) return;
  notifyAfter("gameStarted", async () => {
    const { rows } = await pool.query<{ couch_id: string | null }>("SELECT couch_id FROM leagues WHERE id = $1", [o.leagueId]);
    const theirs = rows[0]?.couch_id ? await onIt(rows[0].couch_id, o.userIds) : new Set<string>();
    return {
      userIds: o.userIds,
      seasonId: o.seasonId,
      message: (reader: PushReader) => ({
        title: `${o.name} was deleted`,
        body: `A site admin took it off ${(theirs.has(reader.userId) && o.couch) || "the app"}. Your team, picks and scores in it are kept for 30 days, in case it comes back.`,
        next: "/home",
        tag: `game-deleted-${o.leagueId}`,
        key: `game-deleted:${o.batch}`,
        seasonId: o.seasonId,
      }),
    };
  });
}

/**
 * The desk deleted a couch (docs/PLAN-desk-parity.md part 6d): everyone on it hears once (not once a game), and that it can come back for 30
 * days. Under New on your couch: a couch's coming and going. A guest in one of its games hears of the games they were in, never of the couch
 * (`guests`: each one's; notifyGamesGone).
 */
export function notifyCouchDeleted(o: { userIds: string[]; couchId: string; name: string; games: number; key: string; guests?: { userId: string; games: string[] }[] }) {
  for (const g of o.guests ?? []) notifyGamesGone(g, o.key);
  if (!o.userIds.length) return;
  notifyAfter("couchJoined", async () => ({
    userIds: o.userIds,
    message: {
      title: `${o.name} was deleted`,
      body: `A site admin took it down${o.games ? `, with its ${o.games === 1 ? "game" : `${o.games} games`}` : ""}. Everything on it is kept for 30 days, in case it comes back.`,
      next: "/home",
      tag: `couch-deleted-${o.couchId}`,
      key: `couch-deleted:${o.key}`,
    },
  }));
}

/** A guest's games on a couch the desk deleted: those games, by name. */
function notifyGamesGone(g: { userId: string; games: string[] }, key: string) {
  if (!g.games.length) return;
  notifyAfter("gameStarted", async () => ({
    userIds: [g.userId],
    message: {
      title: `${andList(g.games)} ${g.games.length > 1 ? "were" : "was"} deleted`,
      body: "A site admin took it down. Your picks and scores are kept for 30 days, in case it comes back.",
      next: "/home",
      tag: `games-gone-${key}`,
      key: `games-gone:${key}`,
    },
  }));
}

/** Someone joined a couch with its code (step 15 part 2): everyone already on it hears. */
export function notifyCouchJoined(couchId: string, joinerUserId: string, joinerName: string) {
  notifyAfter("couchJoined", async () => {
    await new Promise((r) => setTimeout(r, ARRIVAL_MS));
    const { rows } = await pool.query("SELECT c.name, cm.user_id, cm.joined_at FROM couches c JOIN couch_members cm ON cm.couch_id = c.id WHERE c.id = $1", [couchId]);
    const userIds = rows.map((r) => r.user_id as string).filter((id) => id !== joinerUserId);
    // (Off it again already: nobody's told.)
    const they = rows.find((r) => r.user_id === joinerUserId);
    if (!userIds.length || !they) return null;
    const [{ rows: games }, { rows: likes }] = await Promise.all([
      pool.query("SELECT m.league_id FROM league_memberships m JOIN leagues l ON l.id = m.league_id WHERE m.user_id = $1 AND l.couch_id = $2 AND l.deleted_at IS NULL AND m.created_at >= $3 ORDER BY m.created_at", [joinerUserId, couchId, they.joined_at]),
      pool.query(
        `SELECT EXISTS (SELECT 1 FROM league_follows WHERE user_id = $1) AND NOT EXISTS (
           SELECT 1 FROM show_follows f JOIN show_seasons x ON x.id = f.season_id JOIN shows s ON s.id = x.show_id WHERE f.user_id = $1 AND f.following AND s.kind <> 'sport') AS sport`,
        [joinerUserId]
      ),
    ]);
    const into = await Promise.all(games.map(async (g) => joinedAs(await leagueSeason(g.league_id as string))));
    return {
      userIds,
      message: {
        title: `${joinerName} joined ${rows[0].name}`,
        body: arrivedWords(joinerName, into, likes[0].sport === true),
        next: "/home",
        tag: `couch-joined-${couchId}`,
        key: `couch-joined:${couchId}:${joinerUserId}`,
      },
    };
  });
}

// ---------- the couch's own moments (step 15 part 2) ----------

/** Tell the couch (Start a game): whoever on it follows the show hears (`userIds`: who-hears.ts), with a link to its Games tab, where they join. */
export function notifyGameStarted(o: {
  userIds: string[];
  seasonId: string;
  leagueId: string;
  starter: string;
  /** The game's own name. */
  gameName: string;
  label: string;
  /** The episode it starts with: which, and `from` and `span`, are said to nobody who's behind it. Null: not known yet. */
  episode: number | null;
  from: string;
  span?: string | null;
  /** Start a game's Undo (U1): wait `ms`, then send only if `still()` says the game wasn't taken back meanwhile. */
  hold?: { ms: number; still: () => Promise<boolean> };
}) {
  if (!o.userIds.length) return;
  notifyAfter("gameStarted", async () => {
    if (o.hold) {
      await new Promise((r) => setTimeout(r, o.hold!.ms));
      if (!(await o.hold.still())) return null;
    }
    const sport = !!(await seasonInfo(o.seasonId))?.sport;
    // A sport's game by its kind and what it's on ("Riley started Squares" / "Cowboys at Eagles, Week 12.": BACKLOG
    // 305), never the team season it's filed under.
    const g = sport ? (await games("", { leagueId: o.leagueId }))[0] : null;
    const said = g?.on ? { title: `${o.starter} started ${g.gameName}`, body: `${g.on.what}${g.on.when ? `, ${g.on.when}` : ""}.` } : null;
    return {
      userIds: o.userIds,
      seasonId: o.seasonId,
      message: async (reader: PushReader) => ({
        // By its own name; where to join it is where the tap goes, and the bell's row has Join on it.
        title: said?.title ?? `${o.starter} started ${o.gameName}`,
        // A game over a span says which ("for Games 4–6"); else where it starts.
        body: said?.body ?? ((await seenThrough(reader.userId, o.seasonId)) < (o.episode ?? 0) - 1 ? `${o.label}.` : `${o.label}, ${o.span ? `for ${o.span}` : `from ${o.from}`}.`),
        // A sport's game: its own page (decisions.md 2026-11-30); a show's, its Games tab.
        next: sport ? `/show/${o.seasonId}/game/${o.leagueId}` : `/show/${o.seasonId}/games`,
        tag: `started-${o.leagueId}`,
        key: `started:${o.leagueId}`,
        seasonId: o.seasonId,
      }),
    };
  });
}

/** A watch along planned (step 11 part 3): everyone invited hears, the time in their own zone, to the show where I'm in is. */
export function notifyPlanned(o: { planId: string; userIds: string[]; seasonId: string; host: string; episode: number; live: boolean; at: number; now?: boolean }) {
  notifyAfter("planned", async () => {
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const ep = pushEp(await gameNames(o.seasonId), o.episode);
    return {
      userIds: o.userIds,
      seasonId: o.seasonId,
      message: (reader: PushReader) => ({
        // Start now (Tonight's Up next): it's happening, not planned.
        ...planAsk({ host: o.host, show: info.label, ep, live: o.live, when: readerWhen(o.at, reader, info.airTz), now: o.now }),
        next: `/show/${o.seasonId}/tonight`,
        tag: `plan-${o.planId}`,
        key: `planned:${o.planId}`,
        seasonId: o.seasonId,
      }),
    };
  });
}

/** How long a call-off waits before anyone hears: the toast's Undo lasts 5 s, so 8 s is past it (src/new/ui/toast.tsx). */
export const CALLED_OFF_AFTER_MS = 8_000;

/**
 * A watch along called off (step 11 part 3's Call it off): once its Undo has passed, whoever was invited or said I'm in hears.
 * The function waits after answering (nothing on a timer: the request's own after()), then checks it's still called off at
 * the same moment; an Undo, or a second call-off with its own wait, means this one says nothing.
 */
export function notifyPlanOff(o: { planId: string; byUserId: string; byName: string; cancelledAt: string }) {
  after(async () => {
    await new Promise((r) => setTimeout(r, CALLED_OFF_AFTER_MS));
    try {
      const { rows } = await pool.query(
        `SELECT p.season_id, p.episode, p.starts_at, p.cancelled_at,
                ARRAY(SELECT user_id FROM watch_plan_people x WHERE x.plan_id = p.id AND (x.invited OR x.answer = 'in') AND x.user_id <> $2) AS people
           FROM watch_plans p WHERE p.id = $1`,
        [o.planId, o.byUserId]
      );
      const p = rows[0];
      if (!p?.cancelled_at || new Date(p.cancelled_at).toISOString() !== o.cancelledAt || !p.people.length) return;
      const info = await seasonInfo(p.season_id);
      if (!info) return;
      const ep = pushEp(await gameNames(p.season_id), p.episode);
      await sendPush(
        pool,
        p.people,
        "planOff",
        (reader: PushReader) => {
          const day = new Intl.DateTimeFormat("en-US", { timeZone: reader.tz || info.airTz, weekday: "long" }).format(new Date(p.starts_at));
          return {
            title: `${o.byName} called off ${day}'s watch along`,
            body: `${info.label} · ${ep}.`,
            next: `/show/${p.season_id}/tonight`,
            tag: `plan-${o.planId}`,
            key: `plan-off:${o.planId}:${o.cancelledAt}`,
            seasonId: p.season_id,
          };
        },
        { seasonId: p.season_id }
      );
    } catch (e) {
      console.error("[push] planOff notification failed:", e);
    }
  });
}

/** A poll started (step 12 part 2): whoever on the couch follows the show and may see it (they've seen the episode before it) hears (who-hears.ts). */
export function notifyPoll(o: { pollId: string; couchId: string; seasonId: string; episode: number; question: string; byUserId: string; byName: string }) {
  notifyAfter("poll", async () => {
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const { userIds } = await whoHears({ couchId: o.couchId, seasonId: o.seasonId, by: o.byUserId, seen: o.episode - 1 });
    if (!userIds.length) return null;
    const ep = pushEp(await gameNames(o.seasonId), o.episode);
    return {
      userIds,
      seasonId: o.seasonId,
      message: {
        title: `${o.byName} started a poll`,
        body: truncate(`${info.label} · ${ep}: ${o.question}`),
        // The poll itself, up over the tab its row is on (show/polls.tsx PollSheets): Tonight, where this went, has no polls.
        next: `/show/${o.seasonId}/games?poll=${o.pollId}&couch=${o.couchId}`,
        tag: `poll-${o.pollId}`,
        key: `poll:${o.pollId}`,
        seasonId: o.seasonId,
      },
    };
  });
}

/**
 * "Rose is asking" (docs/PLAN-story-games.md; story.ts sayIt): somebody in your game wants to know what you saw in an episode you've both seen, as a poll is somebody asking the couch (the same
 * switch). Once an episode for each of you, however many they ask about; the asks themselves are on Tonight, a tap each.
 */
export function notifyStoryAsk(o: { leagueId: string; seasonId: string; episode: number; past: string; more: number; byName: string; to: string[] }) {
  notifyAfter("poll", async () => {
    if (!o.to.length) return null;
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const ep = pushEp(await gameNames(o.seasonId), o.episode);
    return {
      userIds: o.to,
      seasonId: o.seasonId,
      message: async (reader: PushReader) =>
        (await seenThrough(reader.userId, o.seasonId)) >= o.episode
          ? {
              title: `${o.byName} is asking what you saw`,
              body: truncate(`${info.label} · ${ep}: ${o.past}${o.more ? ` And ${o.more} more.` : ""}`),
              next: `/show/${o.seasonId}/tonight`,
              tag: `story-${o.leagueId}-${o.episode}`,
              key: `story-ask:${o.leagueId}:${o.episode}`,
              seasonId: o.seasonId,
            }
          : null,
    };
  });
}

/**
 * Bingo lines on an episode (step 12 part 3's cards): each person with a line hears "You got a bingo line", and the people on
 * their couches who have a card on that episode hear "riley got a bingo line", only if riley shares her games on the show with
 * that reader (guard.ts shares, asked per reader: she follows it openly, as everywhere bingo shows; step 15 part 3). Only anyone
 * who has seen the episode: a line says which of its moments happened. `lines`: who has a line now (bingo.ts).
 */
export function notifyBingoLines(o: { seasonId: string; episode: number; lines: () => Promise<{ userId: string; name: string; mates: string[] }[]> }) {
  notifyAfter("bingoLine", async () => {
    const lines = await o.lines();
    if (!lines.length) return null;
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const ep = pushEp(await gameNames(o.seasonId), o.episode);
    // Each reader's notices: their own line, then whoever else's they may hear of.
    const about = new Map<string, { userId: string; name: string }[]>();
    for (const l of lines) {
      about.set(l.userId, [...(about.get(l.userId) ?? []), { userId: l.userId, name: l.name }]);
      for (const m of l.mates) if (m !== l.userId) about.set(m, [...(about.get(m) ?? []), { userId: l.userId, name: l.name }]);
    }
    return {
      userIds: [...about.keys()],
      seasonId: o.seasonId,
      message: async (reader: PushReader) => {
        if ((await seenThrough(reader.userId, o.seasonId)) < o.episode) return null;
        // Only whoever shares their games here with this reader (yours always).
        const mine = [];
        for (const a of about.get(reader.userId) ?? []) if (await shares(reader.userId, a.userId, { kind: "play", seasonId: o.seasonId })) mine.push(a);
        const told = await keysOf(reader.userId, mine.map((a) => `bingo:${o.seasonId}:${o.episode}:${a.userId}`));
        const fresh = mine.filter((a) => !told.has(`bingo:${o.seasonId}:${o.episode}:${a.userId}`));
        const first = fresh.find((a) => a.userId === reader.userId) ?? fresh[0];
        if (!first) return null;
        const yours = first.userId === reader.userId;
        return {
          title: yours ? "You got a bingo line" : `${first.name} got a bingo line`,
          body: `${info.label} · ${ep}.`,
          next: episodePage(o.seasonId, o.episode),
          tag: `bingo-${o.seasonId}-${o.episode}`,
          key: `bingo:${o.seasonId}:${o.episode}:${first.userId}`,
          seasonId: o.seasonId,
        };
      },
    };
  });
}

/**
 * Someone called a line on an episode (docs/PLAN-bingo-bank.md step 3; bingo.ts callBingo): the people on that couch who follow
 * the show, have seen that episode (lane 5, C24: held until then, a card of their own no exception) and share their games with the
 * caller (guard.ts shares) hear "Bingo: Riley got a line", once per caller and episode (a second line called says nothing new).
 * Never the caller. The card the link opens is spoiler-guarded (bingo.ts theirBingo).
 */
export function notifyBingoCall(o: { seasonId: string; episode: number; couchId: string; caller: string }) {
  notifyAfter("bingoLine", async () => {
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const [{ userIds }, { rows }] = await Promise.all([
      whoHears({ couchId: o.couchId, seasonId: o.seasonId, by: o.caller, seen: o.episode }),
      pool.query('SELECT name AS caller_name, username AS caller_username FROM "user" WHERE id = $1', [o.caller]),
    ]);
    if (!userIds.length || !rows.length) return null;
    // The caller as the app names a person (their first name, else their username), never the username first ("zt_nd_sam got a line").
    const name = personName({ name: rows[0].caller_name as string | null, username: rows[0].caller_username as string | null });
    const ep = pushEp(await gameNames(o.seasonId), o.episode);
    const key = `bingo:${o.seasonId}:${o.episode}:${o.caller}`;
    return {
      userIds,
      seasonId: o.seasonId,
      message: async (reader: PushReader) => {
        if (!(await shares(reader.userId, o.caller, { kind: "play", seasonId: o.seasonId }))) return null;
        if ((await keysOf(reader.userId, [key])).has(key)) return null;
        return {
          title: `Bingo: ${name} got a line`,
          body: `${info.label} · ${ep}`,
          next: `/show/${o.seasonId}/tonight?bingo=${o.episode}&of=${o.caller}`,
          tag: `bingo-${o.seasonId}-${o.episode}`,
          key,
          seasonId: o.seasonId,
        };
      },
    };
  });
}

/**
 * Flags settled since last told (community-results.ts tellSettled claims them): whoever raised each hears how it went. They
 * had seen the episode to flag it, so the words may name the result.
 */
/**
 * An episode's results someone asked our bot to look up (research-asks.ts; db/bot-research.js settleAsk): they hear as each one
 * comes in, or that it couldn't be found (looked up again by itself later: watched-results.ts, with no more said). No names, so the words are the same whether or not they've seen it. One per ask
 * (asking again after a failure is a new one); on the phone, each replaces the season's last.
 */
export function notifyResearched(o: { userId: string; seasonId: string; episode: number; askedAt: Date; ok: boolean; found: number | null }) {
  notifyAfter("researchDone", async () => {
    const { rows } = await pool.query(
      "SELECT s.name AS show_name, s.kind, s.castaway_term, s.castaway_plural, s.episode_term, ss.season_number, ss.called FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1",
      [o.seasonId]
    );
    if (!rows[0]) return null;
    const label = seasonLabel(rows[0]);
    const w = showWords({ castaway: rows[0].castaway_term, people: rows[0].castaway_plural, episode: rows[0].episode_term });
    // The show's short word, number first ("Ep 12", "Game 4"), a team's game by its teams ("KC @ BUF"): a phone cuts the title
    // after a dozen letters or so.
    const ep = epName({ ...w, names: await gameNames(o.seasonId) }, o.episode, "tag");
    const found = o.found ?? 0;
    const words = o.ok
      ? {
          title: `${ep} results are in`,
          body: found ? `${label} · ${found === 1 ? "1 result" : `${found} results`}. The ${w.peopleTab} tab counts them now.` : `${label} · Nothing it found was sure enough to count.`,
          next: `/show/${o.seasonId}/cast`,
        }
      : { title: `${ep}: couldn't find its results`, body: `${label} · Our bot looks again by itself later. Or try now from the ${w.episodesTab} tab.`, next: episodePage(o.seasonId, o.episode) };
    return {
      userIds: [o.userId],
      seasonId: o.seasonId,
      message: { ...words, tag: `research-${o.seasonId}`, key: `research:${o.seasonId}:${o.episode}:${o.askedAt.getTime()}`, seasonId: o.seasonId },
    };
  });
}

/** Getting it ready (season-fill.ts): it's done for a show someone added (its rules, cast and the aired episodes), told once, to whoever
 *  added it, in place of a notification an episode. `full`: how many of the `episodes` are in; the rest come in later, by themselves. */
/** New shows wanted in the library (library/fresh.ts): whoever runs the site. */
export function notifyLibrary(userIds: string[], m: { title: string; body: string; key: string }) {
  notifyAfter("researchDone", async () => ({ userIds, message: { title: m.title, body: m.body, next: "/desk/imports", tag: "library", key: m.key } }));
}

export function notifyReady(o: { userId: string; seasonId: string; episodes: number; full: number }) {
  notifyAfter("researchDone", async () => {
    const { rows } = await pool.query(
      "SELECT s.name AS show_name, s.kind, s.episode_term, ss.season_number, ss.called FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1",
      [o.seasonId]
    );
    if (!rows[0]) return null;
    const label = seasonLabel(rows[0]);
    const w = showWords({ episode: rows[0].episode_term });
    const seen = ", each there once you've seen it";
    return {
      userIds: [o.userId],
      seasonId: o.seasonId,
      message: {
        title: `${label} is ready`,
        body:
          o.full < o.episodes
            ? restToCome(o.full, o.episodes, w, seen)
            : o.episodes
              ? `All ${o.episodes} ${o.episodes === 1 ? w.episode.toLowerCase() : w.episodes.toLowerCase()} are in${seen}.`
              : rows[0].kind === "awards"
                ? "Its nominees are in."
                : "Its rules and cast are in.",
        // No one episode's news: the tab opens on the last one they've seen, or the first.
        next: `/show/${o.seasonId}/episodes`,
        tag: `ready-${o.seasonId}`,
        key: `ready:${o.seasonId}`,
        seasonId: o.seasonId,
      },
    };
  });
}

/** A game a season sync corrected after an episode's final results (season-decisions.ts syncSeasonLeagues). */
export interface ChangedGame {
  leagueId: string;
  name: string;
  state: LeagueState;
  /** Each episode's changes: its facts, or `line`, a whole sentence in their place (a house ruling's). */
  changes: { episode: number; facts: { name: string; label: string; change: "removed" | "changed" | "added"; to: string | null }[]; line?: string }[];
  /** How each player's total moved (player id to points). */
  deltas: Record<string, number>;
}

/** "+2", "−0.5". */
const signed = (d: number) => `${d > 0 ? "+" : "−"}${Math.abs(Math.round(d * 100) / 100)}`;

/**
 * Results that changed after an episode's final results (docs/PLAN-results-settle.md decision 5): the bot's second look, or an
 * admin's or a game maker's change. One notice a person for the whole sync, worded for what they've seen: only episodes they
 * have (a change to one they haven't waits for them in it), what changed, and how their points moved in each of their games,
 * the points only when every change is one they've seen (a total moved by an unseen one would give it away). Before an
 * episode's final results a correction stays quiet: its early results say they can still change. Worded the same whoever made
 * the change (a sync can't tell a couch's answer from the desk's), "Ep 6" first: a phone cuts a title after a dozen letters.
 */
export function notifyResultsChanged(o: { seasonId: string; batch: string; games: ChangedGame[]; actorUserId: string | null; hold?: { ms: number; still: () => Promise<boolean> } }) {
  notifyAfter("resultsChanged", async () => {
    // Held while the change's Undo is on its toast (results-check.ts): taken back in that time, nobody hears.
    if (o.hold) {
      await new Promise((r) => setTimeout(r, o.hold!.ms));
      if (!(await o.hold.still())) return null;
    }
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const { rows } = await pool.query<{ league_id: string; user_id: string; player_id: string | null }>(
      "SELECT league_id, user_id, player_id FROM league_memberships WHERE league_id = ANY($1::uuid[])",
      [o.games.map((g) => g.leagueId)]
    );
    const seats = new Map<string, { game: ChangedGame; playerId: string | null }[]>();
    for (const r of rows) {
      const game = o.games.find((g) => g.leagueId === r.league_id);
      if (!game || r.user_id === o.actorUserId || leftOutOfBroadcasts(game.state, r.player_id, true)) continue;
      seats.set(r.user_id, [...(seats.get(r.user_id) ?? []), { game, playerId: r.player_id }]);
    }
    if (!seats.size) return null;
    const names = await gameNames(o.seasonId);
    const message = async (reader: PushReader): Promise<PushMessage | null> => {
      const mine = seats.get(reader.userId) ?? [];
      const mark = await markOf(reader.userId, o.seasonId, null);
      const all = [...new Set(mine.flatMap((m) => m.game.changes.map((c) => c.episode)))].sort((a, b) => a - b);
      const seen = all.filter((n) => n <= mark);
      if (!seen.length) return null;
      const changes = mine.flatMap((m) => m.game.changes.filter((c) => c.episode <= mark));
      const facts = new Map(changes.flatMap((c) => c.facts).map((f) => [`${f.name}|${f.label}|${f.change}`, f]));
      const lines = [...new Set(changes.map((c) => c.line).filter((l): l is string => !!l))];
      const first = [...facts.values()][0];
      const verb = (f: NonNullable<typeof first>) => (f.change === "added" ? "added" : f.change === "removed" ? "taken out" : f.to ? `changed to ${f.to}` : "changed");
      const what =
        lines.length === 1 && !facts.size
          ? `${lines[0]}.`
          : facts.size === 1 && first && !lines.length
            ? `${first.name}: ${first.label} ${verb(first)} after final results.`
            : `${facts.size + lines.length} results changed after final results.`;
      const points = seen.length === all.length ? mine.map((m) => ({ game: m.game.name, d: m.playerId ? (m.game.deltas[m.playerId] ?? 0) : 0 })).filter((x) => x.d !== 0) : null;
      const pointsLine = points === null ? "" : points.length ? ` Your points: ${points.map((p) => `${signed(p.d)} in ${p.game}`).join(", ")}.` : " Your points didn't change.";
      return {
        title: seen.length === 1 ? `${pushEp(names, seen[0], "tag")} results changed` : `Eps ${andList(seen.map(String))} results changed`,
        body: `${info.label} · ${what}${pointsLine}`,
        next: episodePage(o.seasonId, seen[seen.length - 1]),
        tag: `changed-${o.seasonId}-${o.batch}`,
        key: `changed:${o.seasonId}:${o.batch}`,
        seasonId: o.seasonId,
      } satisfies PushMessage;
    };
    return { userIds: [...seats.keys()], seasonId: o.seasonId, message, type: "resultsChanged" };
  });
}

/** A game's Scoring page, over the game. */
const scoringLink = (seasonId: string | null, leagueId: string) => (seasonId ? `/show/${seasonId}/game/${leagueId}?page=scoring&game=${leagueId}` : "/home");
/** Somebody's season so far in a game, as far as they've watched: their points where the game's won on them, and the last episode in it. */
async function seasonSoFar(userId: string, leagueId: string, seat: string | null, states: LeagueState[]): Promise<{ mark: number; through: number; totals: (number | null)[] }> {
  const mark = await seatMark(userId, leagueId, states[states.length - 1], seat);
  const views = states.map((s) => StateLogic.spanView(StateLogic.GhostLogic.viewFor(s, seat, mark === EVERYTHING ? null : mark)));
  return { mark, through: StateLogic.SpoilerLogic.latestWithResults(views[views.length - 1]), totals: views.map((v) => (seat ? (standingsOf(v).get(seat)?.total ?? null) : null)) };
}

/**
 * Whoever runs a game changed what things are worth (game-points.ts pointsSave): everybody else in it is told once, in plain words, with
 * what it did to their own points as far as they've watched, so no number anybody's been told moves without it saying so. Held while the
 * toast's Undo is up. `wordsAt`: what things are called for somebody at a mark; one the show hadn't yet, as far as they've seen, is only
 * counted.
 */
export function notifyPointsChanged(o: { leagueId: string; batch: string; actor: string; before: LeagueState; after: LeagueState; set: SetSaid; wordsAt: (mark: number) => Promise<Map<string, string>>; hold: { ms: number; still: () => Promise<boolean> } }) {
  notifyAfter("resultsChanged", async () => {
    await new Promise((r) => setTimeout(r, o.hold.ms));
    if (!(await o.hold.still())) return null;
    const ls = await leagueSeason(o.leagueId);
    const { rows } = await pool.query<{ user_id: string; player_id: string | null }>("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1", [o.leagueId]);
    const seats = new Map(rows.filter((r) => r.user_id !== o.actor && !leftOutOfBroadcasts(o.after, r.player_id, true)).map((r) => [r.user_id, r.player_id]));
    if (!seats.size) return null;
    const who = (await pool.query<{ who: string | null }>(`SELECT ${PERSON_NAME_SQL("u")} AS who FROM "user" u WHERE u.id = $1`, [o.actor])).rows[0]?.who ?? "Somebody";
    const message = async (reader: PushReader): Promise<PushMessage | null> => {
      const { mark, through, totals } = await seasonSoFar(reader.userId, o.leagueId, seats.get(reader.userId) ?? null, [o.before, o.after]);
      const words = await o.wordsAt(mark);
      const all = pointChanges(o.before, o.after);
      const things = all.filter((x) => words.has(x.id)).map((x) => ({ label: words.get(x.id)!, from: x.from, to: x.to }));
      if (!things.length) return null;
      const [was, now] = totals;
      const base = { who, game: ls.leagueName, label: ls.label, set: o.set, things, hidden: 0, scored: through > 0 };
      return {
        ...changedNotice({ ...base, total: was !== null && now !== null ? { was, now } : null }),
        next: scoringLink(ls.seasonId, o.leagueId),
        tag: `points-${o.leagueId}`,
        key: `points:${o.batch}`,
        fold: true,
        seasonId: ls.seasonId,
        ...(through > 0 ? { spoils: through, safe: changedNotice({ ...base, total: null }) } : {}),
      } satisfies PushMessage;
    };
    return { userIds: [...seats.keys()], seasonId: ls.seasonId, message, type: "resultsChanged" };
  });
}
/** The change was undone: whoever had been told hears that too, in the same row of the bell; nobody else hears anything. */
export function notifyPointsBack(o: { leagueId: string; batch: string }) {
  notifyAfter("resultsChanged", async () => {
    const { rows: told } = await pool.query<{ user_id: string }>("SELECT user_id FROM notifications WHERE key = $1", [`points:${o.batch}`]);
    if (!told.length) return null;
    const { rows } = await pool.query<{ state: LeagueState }>("SELECT state FROM leagues WHERE id = $1", [o.leagueId]);
    if (!rows[0]) return null;
    const seats = new Map((await pool.query<{ user_id: string; player_id: string | null }>("SELECT user_id, player_id FROM league_memberships WHERE league_id = $1", [o.leagueId])).rows.map((r) => [r.user_id, r.player_id]));
    const ls = await leagueSeason(o.leagueId);
    const message = async (reader: PushReader): Promise<PushMessage> => {
      const { through, totals } = await seasonSoFar(reader.userId, o.leagueId, seats.get(reader.userId) ?? null, [rows[0].state]);
      const say = (total: number | null) => backNotice({ game: ls.leagueName, label: ls.label, total });
      return { ...say(through > 0 ? totals[0] : null), next: scoringLink(ls.seasonId, o.leagueId), tag: `points-${o.leagueId}`, key: `points:${o.batch}`, fold: true, seasonId: ls.seasonId, ...(through > 0 ? { spoils: through, safe: say(null) } : {}) };
    };
    return { userIds: told.map((r) => r.user_id).filter((u) => seats.has(u)), seasonId: ls.seasonId, message, type: "resultsChanged" };
  });
}

export function notifyFlagsSettled(flags: { id: string; userId: string; seasonId: string; episode: number; status: string; what: string | null }[]) {
  for (const f of flags) {
    notifyAfter("flagSettled", async () => {
      const info = await seasonInfo(f.seasonId);
      if (!info) return null;
      const ep = pushEp(await gameNames(f.seasonId), f.episode, "tag");
      // "Danny Kilby · individual immunity": the result as the flag named it (an event's id read as words).
      const [who, kind] = (f.what ?? "").split(" · ");
      const what = f.what ? `${who}${kind ? ` · ${kind.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}` : ""}: ` : "";
      const words =
        f.status === "upheld"
          ? { title: `${ep}: you were right`, body: `${info.label} · ${what}every game has it put right.` }
          : f.status === "kept"
            ? { title: `${ep}: the result stands`, body: `${info.label} · ${what}it was checked and stays.` }
            : { title: `${ep} was checked again`, body: `${info.label} · A full answer came in after your flag; anything it found is in.` };
      return {
        userIds: [f.userId],
        seasonId: f.seasonId,
        message: { ...words, next: episodePage(f.seasonId, f.episode), tag: `flag-${f.id}`, key: `flag:${f.id}`, seasonId: f.seasonId },
      };
    });
  }
}

/** What a reader's games gained or lost by a fix (their seats among the ones it moved). */
export interface FixGame {
  userId: string;
  name: string;
  points: number;
  place: [number, number] | null;
}

/**
 * A fix sent from a show's Episodes tab, settled (docs/PLAN-episodes-tab.md part 3; result-fixes.ts tellFix says who): once, in words, to
 * whoever sent it and to anyone whose points or place it moved. Never to someone behind that episode. One line a fix in the bell: one
 * overruled later, or undone, says how it stands now, in the same row. `hold`: settled by hand, it waits to see it isn't put straight back.
 */
export function notifyFixSettled(o: { id: string; seasonId: string; episode: number; fix: SettledFix; names: () => Promise<Names>; told: { userId: string; asked: boolean }[]; games: FixGame[]; plays: Set<string>; hold?: { ms: number; still: () => Promise<boolean> } }) {
  if (!o.told.length) return;
  notifyAfter("resultsChanged", async () => {
    if (o.hold) {
      await new Promise((r) => setTimeout(r, o.hold!.ms));
      if (!(await o.hold.still())) return null;
    }
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const names = await o.names();
    const ep = pushEp(await gameNames(o.seasonId), o.episode, "tag");
    const message = async (reader: PushReader): Promise<PushMessage | null> => {
      if ((await markOf(reader.userId, o.seasonId, null)) < o.episode) return null;
      const mine = o.games.filter((g) => g.userId === reader.userId);
      const yours = o.fix.state === "kept" ? "" : mine.length ? yoursWords(mine) : o.plays.has(reader.userId) ? "Your points didn’t change." : "";
      const words = fixNotice(o.fix, { ep, asked: !!o.told.find((t) => t.userId === reader.userId)?.asked, yours, ...names });
      return {
        title: words.title,
        body: `${info.label} · ${words.body}`,
        next: episodePage(o.seasonId, o.episode),
        tag: `fix-${o.id}`,
        key: `fix:${o.id}`,
        fold: true,
        seasonId: o.seasonId,
        spoils: o.episode,
        safe: { title: `${ep}: a result was looked at again`, body: `${info.label} · See it once you’ve watched.` },
      };
    };
    return { userIds: o.told.map((t) => t.userId), seasonId: o.seasonId, message };
  });
}

/** A second opinion on a result (part 3): whoever's asked hears the question, then whoever asked hears the answer. Never someone behind. */
export function notifyOpinion(o: { id: string; seasonId: string; episode: number; to: string; from: string; about: { type: string; name: string }; names: () => Promise<Names>; said?: { answer: "yes" | "no" | "unsure"; words: string | null } }) {
  notifyAfter("opinion", async () => {
    const info = await seasonInfo(o.seasonId);
    if (!info || (await markOf(o.to, o.seasonId, null)) < o.episode) return null;
    const names = await o.names();
    const nights = await gameNames(o.seasonId);
    const base = { from: o.from, ep: pushEp(nights, o.episode, "tag"), show: info.label, who: names.call(o.about.name), what: whatOf(o.about.type, names) };
    return {
      userIds: [o.to],
      seasonId: o.seasonId,
      message: {
        ...(o.said ? opinionAnswered({ ...base, ...o.said }) : opinionAsked(base)),
        next: episodePage(o.seasonId, o.episode, `&asked=${o.id}`),
        tag: `opinion-${o.id}`,
        key: `opinion:${o.id}:${o.said ? "answer" : "ask"}`,
        fold: true,
        seasonId: o.seasonId,
        spoils: o.episode,
        safe: { title: `${o.from} asked about ${nights?.[o.episode]?.of ? "the show" : "an episode"}`, body: `${info.label} · See it once you’ve watched.` },
        // Whoever turned the couch's polls off hasn't asked for these either.
        anyOf: ["poll"],
      },
    };
  });
}

/**
 * A call made in a game's watch along (Make a game step 5; BACKLOG 308, the user's answer 1: "only push for those watching"): the
 * couch's people marked watching this game hear it, never its maker, nobody who's had the game's chat open in the last 2 minutes
 * (they've the card in front of them), and nobody more than once in 15 minutes on one game. Nor anyone behind on the game on their own
 * clock: what it asks is live's, and it comes into their watch along at its moment. Its tap opens the watch along, live
 * unless their scores are held. Awaited (it runs inside start.ts's own after(), once the call's line is in the chat).
 */
export async function pushLiveCall(o: { couchId: string; league: string; event: string; leagueId: string; seasonId: string; byUserId: string; byName: string; text: string }) {
  const { rows } = await pool.query(
    `SELECT w.user_id FROM sports_watching w JOIN couch_members m ON m.couch_id = w.couch_id AND m.user_id = w.user_id
      WHERE w.couch_id = $1 AND w.league = $2 AND w.game_id = $3 AND w.user_id <> $4 AND w.created_at > now() - interval '1 day' AND NOT ${ONLY_IN}
        AND NOT EXISTS (SELECT 1 FROM league_chat_reads r WHERE r.couch_id = w.couch_id AND r.league = w.league AND r.user_id = w.user_id
                         AND r.last_read_at > now() - interval '2 minutes')
        AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = w.user_id AND n.key LIKE $5 AND n.created_at > now() - interval '15 minutes')`,
    [o.couchId, o.league, o.event, o.byUserId, `livecall:${o.couchId}:${o.event}:%`]
  );
  const behind = await waitingOn(rows.map((r) => r.user_id as string), o.event);
  const ids = rows.map((r) => r.user_id as string).filter((id) => !behind.has(id));
  if (!ids.length) return;
  const next = `/league/${o.league}/schedule?page=live&league=${encodeURIComponent(o.league)}&event=${encodeURIComponent(o.event)}&go=live`;
  await sendPush(pool, ids, "liveCall", { title: `${o.byName}'s call`, body: truncate(o.text), next, tag: `livecall-${o.event}`, key: `livecall:${o.couchId}:${o.event}:${o.leagueId}` }, { seasonId: o.seasonId, couchId: o.couchId });
}

/**
 * A show call made on an episode (docs/PLAN-show-calls.md step 5): once its 10-second Undo has passed and it's still there, the
 * couch's people who follow the show and are no more than this episode behind (who-hears.ts), and aren't in the episode's watch along right now
 * (they see it on its feed). A question made from what's offered names nothing after the episode before, so it's said, with how
 * long it's open. One its maker typed (`question` null) may say anything: only who asked, and on which episode. Either opens the watch along,
 * where the call meets them at its moment.
 */
export function notifyShowCall(o: { callId: string; couchId: string; seasonId: string; episode: number; question: string | null; spanMin: number; byUserId: string; byName: string; holdMs: number }) {
  notifyAfter("liveCall", async () => {
    await new Promise((r) => setTimeout(r, o.holdMs));
    const { rows: still } = await pool.query("SELECT 1 FROM show_calls WHERE id = $1 AND ended_at IS NULL", [o.callId]);
    if (!still.length) return null;
    const info = await seasonInfo(o.seasonId);
    if (!info) return null;
    const { userIds } = await whoHears({ couchId: o.couchId, seasonId: o.seasonId, by: o.byUserId, seen: o.episode - 1 });
    const { rows: inIt } = await pool.query<{ user_id: string }>(
      `SELECT p.user_id FROM watch_session_people p JOIN watch_sessions w ON w.id = p.session_id
        WHERE p.user_id = ANY($1::text[]) AND w.season_id = $2 AND w.episode = $3 AND p.left_at IS NULL AND p.seen_at > now() - interval '90 seconds'`,
      [userIds, o.seasonId, o.episode]
    );
    const out = userIds.filter((id) => !inIt.some((r) => r.user_id === id));
    if (!out.length) return null;
    const ep = pushEp(await gameNames(o.seasonId), o.episode);
    return {
      userIds: out,
      seasonId: o.seasonId,
      couchId: o.couchId,
      message: {
        title: o.question ? `${o.byName}'s call` : `${o.byName} asked something`,
        body: truncate(`${info.label} · ${ep}: ${o.question ? `${o.question} Closes ${o.spanMin} min after it's asked, at your own point.` : "you'll hear it as you get there."}`),
        next: `/show/${o.seasonId}/tonight?page=watch&ep=${o.episode}`,
        tag: `show-call-${o.callId}`,
        key: `show-call:${o.callId}`,
        seasonId: o.seasonId,
      },
    };
  });
}
