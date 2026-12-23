import StateLogic from "@/lib/game/state-logic.js";
import * as Spec from "@/lib/game/game-spec/index.js";
import { copyState } from "@/lib/game/copy-state.js";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "../auth-helpers";
import { pool } from "../db";
import { immediateOn } from "../guard";
import { readyLeague } from "../league-read";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { sendPush, type PushMessage } from "../push-core";
import { leftOutOfBroadcasts } from "../push-targets";
import { keepsAnswers } from "../answer-points";
import { bankPush, callTruePush, finalPush, gameEndPush, payWords, squaresEndPush, squaresPayPush, waitedLine, weekResultPush, type FinalPushIn } from "@/lib/sports/game-push";
import { passedAt, settledEarly, totalOf } from "@/lib/sports/call-settle";
import { partOfAsk } from "@/lib/sports/game-asks";
import { totalSaid } from "@/lib/sports/play-name";
import { squaresLeader } from "@/lib/sports/squares-view";
import { foldNotes, foldPushes, matchupOver } from "@/lib/sports/bell-fold";
import { scoreWord } from "@/lib/sports/make-game";
import { kindOf } from "@/lib/game/spans";
import { sportOf } from "@/lib/sports";
import { athleteWords, sportGlance } from "@/lib/sports/game-glance";
import { shortOf } from "@/lib/sports/teams";
import { sportsProviders } from "./index";
import { liveLines, keyOf, type LiveRow } from "./live-lines";
import { behindOn, momentsOn, waitsFor } from "./places";
import { periodEndAt } from "@/lib/sports/moment-table";
import { gameOf, resultForGame, type ResultGame, type SportResult } from "./results";
import type { SportsProvider } from "./types";

// The push and the bell's line at a sports game of picks' final (lane 6, BACKLOG 590 (a); the words: src/lib/sports/game-push.ts; the
// table in docs/design-round/l6-glance-spec.md): one at a Call it's final, one at a week's last final, from the hourly sports job
// (matchup.ts refreshSportsEvents, after the finals are kept). A game whose span is one week (or one game) is told once its every game
// is final and graded: each player hears their own result if they see sports scores (user_settings.hide_sports_scores off, or the
// season's own choice) or have shown every game it rests on (sports_shown), else the held line ("Results ready: Week 12 picks"),
// which their bell turns into the result once they show those games (notify-prefs.ts readNotes, the notice's `safe.events`); a
// second push never comes (the key). Watchers and anyone catching up hear nothing (but a season game's seat behind at
// its own pace: tellWeek). Only games whose last final is within LOOK_MS,
// so a job that was down tells that day's games and never an old one.

const LOOK_MS = 12 * 3_600_000;

/** A result's held words, kept with every notice so the bell can hold it (notify-prefs.ts readNotes, `safe.events`), and said by the
 *  push to someone hiding scores (`sees` false). Someone behind live on their own clock on one of its games (lane 6 part 33, the NFL live
 *  test's bug 3: a seer a quarter behind heard the final) hears nothing as it ends, not even that it's over (part 65): it waits in their
 *  bell till they've caught up, or till the next morning (`safe.wait`; pushWaited). */
async function heldOn(userId: string, ids: string[], sees: boolean, words: { title: string; body: string }, db: Queryable): Promise<Pick<PushMessage, "safe" | "pushSafe" | "bellOnly">> {
  const wait = await waitsFor(userId, ids, Date.now(), db);
  return { safe: { ...words, events: ids, ...(wait ? { wait } : {}) }, pushSafe: !sees || !!wait, ...(wait ? { bellOnly: true } : {}) };
}

type Queryable = { query: typeof pool.query };

/** A game's state for the seats' words: at its own pace, readied first (league-read.ts), so whose seat is behind is where the final left
 *  them, as their page reads it, never a read behind (lane 6 part 59: the bell and the page tell one story). */
async function readied(r: Record<string, unknown>): Promise<LeagueState> {
  const state = r.state as LeagueState;
  if (!StateLogic.GhostLogic.ownPace(state)) return state;
  return readyLeague(r.league_id as string, copyState(state)).catch((e) => (console.error(`[sports-push] ${r.league_id}:`, e), state));
}

/** A team's, a line's or a yes-or-no's words as its button said them ("Eagles", "Over 41.5", "Yes"); a person by surname and number. */
function pickWords(p: SportResult["picks"][number], g: ResultGame | undefined): string | null {
  const team = g?.sides.find((s) => s.id === p.mine)?.short;
  if (team) return team;
  if (p.name) return athleteWords(p.name, p.number, p.last);
  if (p.mine === "over" || p.mine === "under") return totalSaid(p.mine, p.line, p.asked);
  if (p.mine === "yes" || p.mine === "no") return p.mine === "yes" ? "Yes" : "No";
  return p.mine;
}

/** One player to a number (game-asks.ts "line."), said with who: "Smith for 66 or more" ("66 or more" alone, folded with the matchup's
 *  other picks, was of nobody: bell-fold.ts), his name off the game's ("Smith 66+ receiving yards"). */
const starSaid = (p: SportResult["picks"][number], game: string): string | null => {
  const who = p.asked === "reach" && p.mine ? /^(.+?) \d+\+ /.exec(game)?.[1] : null;
  return who ? `${who} for ${totalSaid(p.mine!, p.line, "reach")}` : null;
};

/** The whole game's winner, not a part's, a stat's or the total (game-glance.ts wholeGame). */
const wholeGame = (q: string) => !/^(part\.|most\.|line\.|total)/.test(q);

/** The pick a Call it is about: a side on the whole game first. */
const callPick = (r: SportResult) => r.picks.find((p) => p.answer === "side" && p.mine && wholeGame(p.q)) ?? r.picks.find((p) => p.mine) ?? null;

/**
 * Tell each game of picks whose games all went final in the last LOOK_MS (`only`: these leagues, a check's; `now`: a check's clock).
 * A game not graded yet (a pick still waiting) is left for the next run. Returns how many were told and how many games.
 */
export async function pushSportsFinals(opts: { now?: Date; only?: string[]; providers?: SportsProvider[]; db?: Queryable; send?: typeof sendPush } = {}): Promise<{ games: number; told: number }> {
  const db = opts.db ?? pool;
  const now = (opts.now ?? new Date()).getTime();
  const send = opts.send ?? sendPush;
  const { rows } = await db.query(
    `SELECT l.id AS league_id, l.name AS league_name, l.state, ss.id AS season_id, s.episode_term, regexp_replace(s.sports_league, '^[a-z]+:', '') AS league
       FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE s.kind = 'sport' AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL
        AND ($2::uuid[] IS NULL OR l.id = ANY($2::uuid[]))
        AND EXISTS (SELECT 1 FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
                     WHERE e.season_id = ss.id AND f.final AND f.final_at > to_timestamp($1 / 1000.0) - make_interval(secs => $3) AND f.final_at <= to_timestamp($1 / 1000.0))`,
    [now, opts.only ?? null, LOOK_MS / 1000]
  );
  let games = 0;
  let told = 0;
  const said: { words: Map<string, PushMessage>; seasonId: string; league: string }[] = [];
  const squareTeams = teamsOf(opts.providers);
  const teams = new Map<string, Promise<Map<string, { short: string; abbreviation: string | null; color: string | null }>>>();
  const listed = (league: string) => {
    if (!teams.has(league))
      teams.set(
        league,
        (async () => {
          const out = new Map<string, { short: string; abbreviation: string | null; color: string | null }>();
          const p = (opts.providers ?? sportsProviders())[0];
          for (const t of (await p?.teams(league).catch(() => null))?.teams ?? []) out.set(t.id, { short: shortOf(t), abbreviation: t.abbreviation, color: t.color ?? null });
          return out;
        })()
      );
    return teams.get(league)!;
  };
  for (const r of rows) {
    const state = await readied(r);
    const from = StateLogic.startEpisode(state) ?? 1;
    const to = StateLogic.endEpisode(state);
    const asks = keepsAnswers(state) && !!StateLogic.piecesOf(state).hasQuestions;
    // A season-long game by place (head to head, roto: lane 6 part 15) is told its latest week; a season-long game of picks' weeks
    // are its season page's, but head to head on picks (lane 6 part 52, the Head-to-head pick'em) is told its week as a lineup's is:
    // "Week 12 · You beat Sam" over "6 right to 4" (it was told nothing).
    if ((!asks || StateLogic.MatchupLogic.on(state)) && (to == null || to !== from)) {
      const w = await tellWeek({ r, state, from, to, now, db, send });
      games += w.games;
      told += w.told;
      continue;
    }
    if (!asks) {
      // Squares (one game): its final line (tellSquares). Any other game with nothing to pick, a Game-night draft: how it ended, as a
      // season's last week is told (lane 6 part 59: its bell said nothing at all).
      if (!StateLogic.SquaresLogic.on(state)) {
        const w = await tellWeek({ r, state, from, to, now, db, send, names: listed, into: (words) => said.push({ words, seasonId: r.season_id, league: r.league }) });
        games += w.games;
        told += w.told;
        continue;
      }
      const { rows: sq } = await db.query("SELECT event_id FROM season_events WHERE season_id = $1 AND episode = $2", [r.season_id, from]);
      if (!sq.length) continue;
      const w = await tellSquares({ r, state, ep: from, ids: sq.map((e) => e.event_id as string), final: true, db, send, teams: squareTeams, into: (words) => said.push({ words, seasonId: r.season_id, league: r.league }) });
      games += w.games;
      told += w.told;
      continue;
    }
    // One week (or one game).
    if (to == null || to !== from) continue;
    const { rows: evs } = await db.query(
      `SELECT e.event_id, COALESCE(f.final, false) AS final, f.final_at FROM season_events e
         LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
        WHERE e.season_id = $1 AND e.episode = $2`,
      [r.season_id, from]
    );
    if (!evs.length || evs.some((e) => !e.final)) continue;
    const last = Math.max(...evs.map((e) => (e.final_at ? new Date(e.final_at).getTime() : 0)));
    if (last <= now - LOOK_MS || last > now) continue;
    const key = `sportsdone:${r.league_id}:${from}`;
    const { rows: members } = await db.query(
      `SELECT m.user_id, m.player_id, u.name FROM league_memberships m JOIN "user" u ON u.id = m.user_id
        WHERE m.league_id = $1 AND m.player_id IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = m.user_id AND n.key = $2)`,
      [r.league_id, key]
    );
    const seats = members.filter((m) => !leftOutOfBroadcasts(state, m.player_id));
    if (!seats.length) continue;
    // Each player's result, as their own page grades it; a pick still waiting leaves the game for the next run.
    const read = await Promise.all(
      seats.map(async (m) => {
        const user = { id: m.user_id, name: m.name } as SessionUser;
        return { m, got: await resultForGame(user, r.season_id, r.league_id).catch((e) => (console.error(`[sports-push] ${r.league_id}:`, e), null)) };
      })
    );
    if (read.some((x) => !x.got || x.got.result.picks.some((p) => p.outcome === "waiting"))) continue;
    games++;
    const names = await listed(r.league);
    // The game's own: not those over before it was made (results.ts SportPart.missed).
    const ids = read[0].got!.result.events.length ? read[0].got!.result.events : evs.map((e) => e.event_id as string);
    const gameAt = (id: string, events: NonNullable<(typeof read)[number]["got"]>["events"]) => gameOf(id, events.at.get(id) ?? null, events.raw.get(id), names);
    const nameOf = (playerId: string) => (StateLogic.getPlayer(state, playerId) as { name?: string } | null)?.name ?? "Someone";
    const words = new Map<string, PushMessage>();
    for (const { m, got } of read) {
      const { result, events } = got!;
      // A Betting pool (lane 6 part 49) is told by its banks, its game named: "Jordan won the Betting pool on Bills at Chiefs" over
      // "Your bank 550 · up 50 · 2nd of 3", never one bet as if it were the game's pick.
      const bank = Spec.bankOf(StateLogic.gameOf(state)) as { start: number } | null;
      if (bank && result.events.length <= 1) {
        const g = gameAt(result.events[0], events);
        const matchup = g && g.sides.length === 2 ? `${g.sides[0].short} at ${g.sides[1].short}` : "your game";
        const kind = /^[^·,]+/.exec(String(r.league_name ?? ""))?.[0].trim() || "Betting pool";
        const said = bankPush({ game: `the ${kind} on ${matchup}`, start: bank.start, seats: (result.seats ?? []).map((s) => ({ name: s.name, place: s.place, you: s.you, points: s.points })) });
        const shown = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [m.user_id, ids]);
        const sees = (await immediateOn(m.user_id, r.season_id, db)) || shown.rows.length === ids.length;
        words.set(m.user_id, { ...said.result, next: `/show/${r.season_id}/game/${r.league_id}`, tag: `sportsdone-${r.league_id}-${from}`, key, seasonId: r.season_id, ...(await heldOn(m.user_id, ids, sees, said.held, db)) });
        continue;
      }
      // Several people named on one question (Pick a few, lane 6 part 23) is told as a week's picks are, its game named: "Sam won Pick
      // a few on Bills at Chiefs · 1 of 3 right" (a Call it's "You were right: Kelce" would name one of three).
      const several = result.picks.filter((p) => p.answer === "person" && p.mine);
      if (result.events.length <= 1 && several.length > 1 && new Set(several.map((p) => p.q)).size === 1) {
        const g = gameAt(result.events[0], events);
        const matchup = g && g.sides.length === 2 ? `${g.sides[0].short} at ${g.sides[1].short}` : "your game";
        const kind = /^[^·,]+/.exec(String(r.league_name ?? ""))?.[0].trim() || "Your picks";
        const said = finalPush({ shape: "week", week: `${kind} on ${matchup}`, right: several.filter((p) => p.outcome === "right").length, of: several.length, seats: (result.seats ?? []).map((s) => ({ name: s.name, place: s.place, you: s.you })) });
        if (!said) continue;
        const shown = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [m.user_id, ids]);
        const sees = (await immediateOn(m.user_id, r.season_id, db)) || shown.rows.length === ids.length;
        words.set(m.user_id, { ...said.result, next: `/show/${r.season_id}/game/${r.league_id}`, tag: `sportsdone-${r.league_id}-${from}`, key, seasonId: r.season_id, ...(await heldOn(m.user_id, ids, sees, said.held, db)) });
        continue;
      }
      // A bracket (lane 6 part 24) is told as a week's picks are, by its event: "You won the US Open bracket · 61 of 127 right".
      if (result.bracket) {
        const on = /·\s*(.+)$/.exec(String(r.league_name ?? ""))?.[1]?.trim();
        const said = finalPush({ shape: "week", week: on ? `the ${on} bracket` : "your bracket", right: result.bracket.right, of: result.bracket.decided, seats: (result.seats ?? []).map((s) => ({ name: s.name, place: s.place, you: s.you })) });
        if (!said) continue;
        const shown = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [m.user_id, ids]);
        const sees = (await immediateOn(m.user_id, r.season_id, db)) || shown.rows.length === ids.length;
        words.set(m.user_id, { ...said.result, next: `/show/${r.season_id}/game/${r.league_id}`, tag: `sportsdone-${r.league_id}-${from}`, key, seasonId: r.season_id, ...(await heldOn(m.user_id, ids, sees, said.held, db)) });
        continue;
      }
      const shape: FinalPushIn["shape"] = result.events.length <= 1 ? "call" : "week";
      const pick = shape === "call" ? callPick(result) : null;
      const g = shape === "call" ? gameAt(pick?.event ?? result.events[0], events) : null;
      const input: FinalPushIn = {
        shape,
        which: shape === "call" ? kindOf(String(r.league_name ?? "")) : null,
        // The week as the game names it ("Pick'em · Week 12"): a sport's episode word is "Game" (lane 6 part 11: "Jordan won Game 12
        // picks" in the bell).
        week: `${/\b(?:Week|Wk)\s*\d+/i.exec(String(r.league_name ?? ""))?.[0].replace(/^Wk\s*/i, "Week ") ?? `${(r.episode_term as string) && r.episode_term !== "Game" ? r.episode_term : "Week"} ${from}`} picks`,
        game: g,
        pick: pick ? { mine: pick.mine, words: starSaid(pick, String(r.league_name ?? "")) ?? pickWords(pick, g ?? undefined) ?? "your pick", outcome: pick.outcome, ...(pick.sat ? { sat: pick.sat } : {}), part: /^part\./.test(pick.q), total: pick.q === "total", side: pick.answer === "side" && wholeGame(pick.q) && !!g?.sides.some((s) => s.id === pick.mine) } : null,
        right: result.picks.filter((p) => p.outcome === "right").length,
        of: ids.length,
        seats: (result.seats ?? []).map((s) => ({ name: s.name, place: s.place, you: s.you })),
        others: read.filter((x) => x.m.user_id !== m.user_id).map((x) => ({ name: nameOf(x.m.player_id), mine: x.got ? (callPick(x.got.result)?.mine ?? null) : null })),
      };
      const said = finalPush(input);
      if (!said) continue;
      const shown = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [m.user_id, ids]);
      const sees = (await immediateOn(m.user_id, r.season_id, db)) || shown.rows.length === ids.length;
      words.set(m.user_id, {
        ...said.result,
        next: `/show/${r.season_id}/game/${r.league_id}`,
        tag: `sportsdone-${r.league_id}-${from}`,
        key,
        seasonId: r.season_id,
        // Held: the push says the held line and the bell keeps the result behind it until every game it rests on is shown.
        ...(await heldOn(m.user_id, ids, sees, said.held, db)),
      });
    }
    if (words.size) said.push({ words, seasonId: r.season_id, league: r.league });
  }
  // Sent once every game of the run is worded: someone's finals on one matchup are one push (lane 6 part 61), each still kept. Squares' and a
  // Game-night draft's with them: somebody holding scores heard "Bills at Chiefs is over" twice, where their bell has it in one row.
  for (const league of new Set(said.map((x) => x.league)))
    for (const user of new Set(said.flatMap((x) => [...x.words.keys()])))
      foldPushes(said.flatMap((x) => (x.league === league ? (x.words.get(user) ?? []) : [])), league);
  for (const { words, seasonId } of said) {
    const out = await send(pool, [...words.keys()], "finalScores", (reader) => words.get(reader.userId) ?? null, { seasonId });
    told += out.kept;
  }
  return { games, told };
}

/** A game's week as it names it: "Week 4" (a sport's episode word "Game" says Week, as the picks' pushes do). */
export const weekName = (term: unknown, n: number) => `${typeof term === "string" && term && term !== "Game" ? term : "Week"} ${n}`;

/**
 * A season-long game by place (S3 head to head by points, S4 by categories or roto): its latest week whose every game went final in the
 * last LOOK_MS, told once to each player whose own read has scored it (a seat whose latest week is an earlier one, or a bye, hears nothing
 * this run; the engine scores a week once its lines are in). Held as a final is: the result for someone who sees sports scores or has
 * shown every game of the week, else "Week 4's result is ready", which the bell turns into the result once they show them.
 * A seat behind at its own pace is told too (rule 2, 2026-12-20: its lineup locked at each kickoff as everyone's, so its week is the
 * box score's; part 16 found Fan and Drive-by told nothing): its read is the whole game's, always held, and its bell turns into the
 * result once its mark passes the week (the notice's `spoils`), whatever it sees elsewhere on the season. `into`: its words go with the run's
 * other finals instead of being sent here (a Game-night draft: one matchup, one push).
 */
async function tellWeek(o: { r: Record<string, unknown>; state: LeagueState; from: number; to: number | null; now: number; db: Queryable; send: typeof sendPush; names?: (league: string) => Promise<Teams>; into?: (words: Map<string, PushMessage>) => void }): Promise<{ games: number; told: number }> {
  const { r, state, from, to, now, db, send } = o;
  const { rows: eps } = await db.query(
    `SELECT e.episode, bool_and(COALESCE(f.final, false)) AS final, max(f.final_at) AS last, array_agg(e.event_id) AS ids,
            count(*)::int AS n, min(e.name) FILTER (WHERE e.teams IS NULL OR jsonb_typeof(e.teams) <> 'array' OR jsonb_array_length(e.teams) = 0) AS event
       FROM season_events e
       LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
      WHERE e.season_id = $1 AND e.episode >= $2 AND ($3::int IS NULL OR e.episode <= $3)
      GROUP BY e.episode ORDER BY e.episode DESC`,
    [r.season_id, from, to]
  );
  // The latest week done within the window (a job that was down tells only its latest, never a run of old ones).
  const done = eps.find((e) => e.final && e.last && new Date(e.last).getTime() > now - LOOK_MS && new Date(e.last).getTime() <= now);
  if (!done) return { games: 0, told: 0 };
  const ep = Number(done.episode);
  const ids = (done.ids as string[]).filter(Boolean);
  const key = `sportsweek:${r.league_id}:${ep}`;
  const { rows: members } = await db.query(
    `SELECT m.user_id, m.player_id, u.name FROM league_memberships m JOIN "user" u ON u.id = m.user_id
      WHERE m.league_id = $1 AND m.player_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.user_id = m.user_id AND n.key = $2)`,
    [r.league_id, key]
  );
  const G = StateLogic.GhostLogic;
  const behind = (pid: string) => G.ownPace(state) && G.isCatchingUp(state, pid) && !G.isGhost(StateLogic.getPlayer(state, pid));
  const seats = members.filter((m) => behind(m.player_id) || !leftOutOfBroadcasts(state, m.player_id));
  if (!seats.length) return { games: 0, told: 0 };
  const words = new Map<string, PushMessage>();
  // A tour's week is its one tournament, by its name (lane 6 part 25: "Cedar Ridge Invitational · You're 1st", never "Tournament 3").
  const week = done.n === 1 && typeof done.event === "string" && done.event.trim() ? done.event.trim() : weekName(r.episode_term, ep);
  for (const m of seats) {
    const got = await resultForGame({ id: m.user_id, name: m.name } as SessionUser, r.season_id as string, r.league_id as string).catch((e) => (console.error(`[sports-push] ${r.league_id}:`, e), null));
    if (!got) continue;
    const res = got.result;
    const cw = res.cats && res.cats.by !== "roto" ? (res.cats.week ?? null) : null;
    // This week scored in their read: head to head's latest week is this one (roto's table has no week: its standing is as of now).
    const scored = res.cats?.by === "roto" || (cw ? cw.episode === ep : res.h2h ? res.h2h.episode === ep : res.week ? res.week.episode === ep : false);
    if (!scored && !res.over) continue;
    const seatsNow = res.seats ?? [];
    const me = seatsNow.find((s) => s.you);
    const glance = sportGlance({ events: res.events, games: [], picks: [], asks: false, over: res.over, players: res.players, you: res.you, seats: seatsNow, winners: res.winners, held: () => false, cats: res.cats });
    // One game's (a Game-night draft): the matchup, then the couch's game on it and how it ended.
    const only = o.names && ids.length === 1 ? gameOf(ids[0], got.events.at.get(ids[0]) ?? null, got.events.raw.get(ids[0]), await o.names(r.league as string)) : null;
    const said = only ? gameEndPush({ game: only.sides.length === 2 ? `${only.sides[0].short} at ${only.sides[1].short}` : week, which: kindOf(String(r.league_name ?? "")), standing: glance?.line ?? null }) : weekResultPush({
      week,
      name: res.name,
      over: res.over,
      h2h: res.h2h && !res.h2h.bye ? res.h2h : null,
      next: res.match?.match ? { round: res.match.match.round, vs: res.match.match.next, out: res.match.match.out } : null,
      cats: cw ? { against: cw.against, median: cw.median, won: cw.won, lost: cw.lost, n: res.cats!.n } : null,
      place: me?.place ?? res.you.place,
      tied: !!me && seatsNow.filter((s) => s.place === me.place).length > 1,
      standing: glance?.line ?? null,
      points: res.week && res.week.episode === ep ? res.week : null,
    });
    if (!said) continue;
    const base = { ...said.result, next: `/show/${r.season_id}/game/${r.league_id}`, tag: `sportsweek-${r.league_id}-${ep}`, key, seasonId: r.season_id as string };
    if (behind(m.player_id)) {
      const wait = await waitsFor(m.user_id, ids, Date.now(), db);
      words.set(m.user_id, { ...base, spoils: ep, safe: { ...said.held, ...(wait ? { wait } : {}) }, pushSafe: true, ...(wait ? { bellOnly: true } : {}) });
      continue;
    }
    const shown = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [m.user_id, ids]);
    const sees = (await immediateOn(m.user_id, r.season_id as string, db)) || shown.rows.length === ids.length;
    words.set(m.user_id, { ...base, ...(await heldOn(m.user_id, ids, sees, said.held, db)) });
  }
  if (!words.size) return { games: 0, told: 0 };
  if (o.into) return (o.into(words), { games: 1, told: 0 });
  const out = await send(pool, [...words.keys()], "finalScores", (reader) => words.get(reader.userId) ?? null, { seasonId: r.season_id as string });
  return { games: 1, told: out.kept };
}

type Teams = Map<string, { short: string; abbreviation: string | null; color: string | null }>;

/** A league's teams by id (their short names), once a run. */
function teamsOf(providers: SportsProvider[] | undefined) {
  const cache = new Map<string, Promise<Teams>>();
  return (league: string) => {
    if (!cache.has(league))
      cache.set(
        league,
        (async () => {
          const out: Teams = new Map();
          const p = (providers ?? sportsProviders())[0];
          for (const t of (await p?.teams(league).catch(() => null))?.teams ?? []) out.set(t.id, { short: shortOf(t), abbreviation: t.abbreviation, color: t.color ?? null });
          return out;
        })()
      );
    return cache.get(league)!;
  };
}

/** A sport's period word and regulation periods ("quarter", 4), for a pay's words. */
function periodsOf(league: string): { word: string; regulation: number } {
  const p = (sportOf(league) as unknown as { periods?: { word?: string; regulation?: number } } | null)?.periods;
  return { word: p?.word ?? "period", regulation: p?.regulation ?? 4 };
}

/**
 * Squares (lane 6 part 15, S5). `final`: at its game's final, one line to everyone playing, held as a final is ("You won 3 points in
 * Squares", held "Bills at Chiefs is over"). Else, while it's on: each pay settled, to its winner alone and only while they see the
 * score (told to them alone, a held winner's push would itself say they'd won); the final's pay is the final line's. A winner behind
 * live on their own clock (lane 6 part 34, the NFL live test's bug 3) isn't pushed: the pay goes in their bell kept with its period's
 * end on the game's clock (the next period's first play: moment-table.ts periodEndAt), which leaves it out till their clock gets
 * there (notify-prefs.ts readNotes, `safe.until`). `into`: as tellWeek's.
 */
async function tellSquares(o: { r: Record<string, unknown>; state: LeagueState; ep: number; ids: string[]; final: boolean; db: Queryable; send: typeof sendPush; teams: (league: string) => Promise<Teams>; into?: (words: Map<string, PushMessage>) => void }): Promise<{ games: number; told: number }> {
  const { r, state, ep, ids, db, send } = o;
  const { rows: members } = await db.query(
    `SELECT m.user_id, m.player_id, u.name FROM league_memberships m JOIN "user" u ON u.id = m.user_id WHERE m.league_id = $1 AND m.player_id IS NOT NULL`,
    [r.league_id]
  );
  const seats = members.filter((m) => !leftOutOfBroadcasts(state, m.player_id));
  if (!seats.length) return { games: 0, told: 0 };
  const names = await o.teams(r.league as string);
  const per = periodsOf(r.league as string);
  // The game's plays so far (live-lines.ts), read once and only for a winner behind on their own clock: when each period's end shows.
  let plays: Promise<{ at: (n: number) => number | null } | null> | null = null;
  const playsOf = () =>
    (plays ??= (async () => {
      const { rows: evs } = await db.query(
        `SELECT e.provider, e.league, e.event_id, e.starts_at, f.state, f.final, f.lines FROM season_events e
           LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
          WHERE e.season_id = $1 AND e.event_id = $2 LIMIT 1`,
        [r.season_id, ids[0]]
      );
      if (!evs[0]) return null;
      const live = await liveLines(evs as LiveRow[]).catch(() => null);
      const got = live?.games.get(keyOf(evs[0] as LiveRow))?.plays;
      return got ? { at: (n: number) => periodEndAt(got, n) } : null;
    })());
  const words = new Map<string, PushMessage>();
  for (const m of seats) {
    const got = await resultForGame({ id: m.user_id, name: m.name } as SessionUser, r.season_id as string, r.league_id as string).catch((e) => (console.error(`[sports-push] ${r.league_id}:`, e), null));
    const paid = got?.result.squares?.paid;
    if (!got || !paid) continue;
    const g = gameOf(ids[0], got.events.at.get(ids[0]) ?? null, got.events.raw.get(ids[0]), names);
    const game = g.sides.length === 2 ? `${g.sides[0].short} at ${g.sides[1].short}` : (r.league_name as string);
    const sees = async () => {
      const shown = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [m.user_id, ids]);
      return (await immediateOn(m.user_id, r.season_id as string, db)) || shown.rows.length === ids.length;
    };
    const base = { next: `/show/${r.season_id}/game/${r.league_id}`, seasonId: r.season_id as string };
    if (o.final) {
      // Every pay settled (the final's too) before the final line; else the next run.
      if (!paid.some((p) => p.at === "final")) continue;
      const key = `sportssq:${r.league_id}:${ep}:end`;
      if ((await db.query("SELECT 1 FROM notifications WHERE user_id = $1 AND key = $2", [m.user_id, key])).rows.length) continue;
      const won = paid.filter((p) => p.who === "you").map((p) => ({ at: payWords(p.at, per.word, per.regulation), points: p.points }));
      const seatsNow = got.result.seats ?? [];
      // The game's own name ("Squares"), its league name's head ("Squares · Bills at Chiefs, Week 12" says the matchup again).
      const said = squaresEndPush({ game, name: got.result.name.split(" · ")[0] || "Squares", won, leader: squaresLeader(seatsNow.map((s) => ({ name: s.name.split(" ")[0], points: s.points }))) });
      words.set(m.user_id, { ...said.result, ...base, tag: `sportssq-${r.league_id}-${ep}`, key, ...(await heldOn(m.user_id, ids, await sees(), said.held, db)) });
      continue;
    }
    // While it's on: the latest pay of theirs not told yet, and only while they see the score.
    const mine = paid.filter((p) => p.who === "you" && p.at !== "final");
    if (!mine.length || !(await sees())) continue;
    const p = mine[mine.length - 1];
    const key = `sportssq:${r.league_id}:${ep}:${p.at}`;
    if ((await db.query("SELECT 1 FROM notifications WHERE user_id = $1 AND key = $2", [m.user_id, key])).rows.length) continue;
    const said = squaresPayPush({ game, at: payWords(p.at, per.word, per.regulation), digits: p.digits, points: p.points });
    // Behind live on your own clock: kept till your clock reaches the period's end (no plays read: now, when it was settled).
    const yours = (await momentsOn(m.user_id, [ids[0]], Date.now(), db)).get(ids[0]);
    const until = yours ? ((await playsOf())?.at(p.at === "half" ? per.regulation / 2 : (p.at as number)) ?? Date.now()) : null;
    const held = yours && until !== null && yours.moment < until ? { safe: { ...said, until: { event: ids[0], at: until } }, bellOnly: true } : {};
    words.set(m.user_id, { ...said, ...base, tag: `sportssq-${r.league_id}-${ep}-${p.at}`, key, ...held });
  }
  if (!words.size) return { games: 0, told: 0 };
  if (o.into) return (o.into(words), { games: 1, told: 0 });
  const out = await send(pool, [...words.keys()], "finalScores", (reader) => words.get(reader.userId) ?? null, { seasonId: r.season_id as string });
  return { games: 1, told: out.kept };
}

/**
 * Squares' pays while a game is on (lane 6 part 15): from the hourly sports job, each squares game whose game began within the last
 * LOOK_MS and isn't final yet (the final's line is pushSportsFinals'). The job runs hourly, so a pay is told within the hour.
 */
export async function pushSquaresPays(opts: { now?: Date; only?: string[]; providers?: SportsProvider[]; db?: Queryable; send?: typeof sendPush } = {}): Promise<{ games: number; told: number }> {
  const db = opts.db ?? pool;
  const now = (opts.now ?? new Date()).getTime();
  const send = opts.send ?? sendPush;
  const { rows } = await db.query(
    `SELECT l.id AS league_id, l.name AS league_name, l.state, ss.id AS season_id, regexp_replace(s.sports_league, '^[a-z]+:', '') AS league
       FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE s.kind = 'sport' AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL
        AND ($2::uuid[] IS NULL OR l.id = ANY($2::uuid[]))
        AND EXISTS (SELECT 1 FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
                     WHERE e.season_id = ss.id AND NOT COALESCE(f.final, false) AND f.starts_at <= to_timestamp($1 / 1000.0) AND f.starts_at > to_timestamp($1 / 1000.0) - make_interval(secs => $3))`,
    [now, opts.only ?? null, LOOK_MS / 1000]
  );
  const teams = teamsOf(opts.providers);
  let games = 0;
  let told = 0;
  for (const r of rows) {
    const state = await readied(r);
    if (!StateLogic.SquaresLogic.on(state)) continue;
    const ep = StateLogic.startEpisode(state) ?? 1;
    const { rows: evs } = await db.query("SELECT event_id FROM season_events WHERE season_id = $1 AND episode = $2", [r.season_id, ep]);
    if (!evs.length) continue;
    const w = await tellSquares({ r, state, ep, ids: evs.map((e) => e.event_id as string), final: false, db, send, teams });
    games += w.games;
    told += w.told;
  }
  return { games, told };
}

/**
 * The finals kept from someone behind on them (`safe.wait`), told once the next morning has come with them still behind (lane 6 part 65):
 * "Bills at Chiefs is over" over "Your picks are in", one push a matchup, never how it went. The bell shows the same line from then
 * (notify-prefs.ts readNotes). Someone who caught up before hears nothing more: their bell has had the result since they did.
 */
export async function pushWaited(opts: { now?: Date; users?: string[]; db?: Queryable; send?: typeof sendPush } = {}): Promise<{ told: number }> {
  const db = opts.db ?? pool;
  const now = (opts.now ?? new Date()).getTime();
  const send = opts.send ?? sendPush;
  const { rows } = await db.query(
    `WITH due AS (
       UPDATE notifications SET safe = jsonb_set(safe, '{wait,told}', 'true')
        WHERE safe ? 'wait' AND NOT (safe->'wait') ? 'told' AND (safe->'wait'->>'morning')::numeric <= $1 AND created_at > now() - interval '3 days'
          AND ($2::text[] IS NULL OR user_id = ANY($2::text[]))
       RETURNING id, user_id, season_id, link, safe, created_at)
     SELECT d.*, regexp_replace(s.sports_league, '^[a-z]+:', '') AS league FROM due d
       LEFT JOIN show_seasons ss ON ss.id = d.season_id LEFT JOIN shows s ON s.id = ss.show_id ORDER BY d.created_at DESC`,
    [now, opts.users ?? null]
  );
  let told = 0;
  for (const user of new Set(rows.map((r) => r.user_id as string))) {
    const mine = rows.filter((r) => r.user_id === user && now - Number(r.safe.wait.morning) < LOOK_MS);
    const events = [...new Set(mine.flatMap((r) => r.safe.wait.events as string[]))];
    const shown = new Set((await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [user, events])).rows.map((x) => String(x.event_id)));
    const behind = await behindOn(user, events, now, db);
    const lines = mine
      .filter((r) => (r.safe.wait.events as string[]).some((e) => behind.has(e) && !shown.has(e)))
      .map((r) => ({ ...waitedLine(r.safe), link: r.link as string, unread: true, held: true, waited: true, on: matchupOver(r.safe, r.league) ?? undefined, seasonId: r.season_id as string, id: String(r.id) }));
    for (const x of foldNotes(lines)) {
      const out = await send(pool, [user], "finalScores", { title: x.title, body: x.body, next: x.link, tag: `sportswaited-${x.on?.event ?? x.id}`, seasonId: x.seasonId }, { seasonId: x.seasonId, bell: false });
      told += out.sent;
    }
  }
  return { told };
}

/**
 * A call on one game that came true before its final (lane 6 part 40; the rule: src/lib/sports/call-settle.ts, the watch along's ticks'
 * too): an Over passing its line, a part's winner at its end (the 1st half, the first 5 innings), from the hourly sports job while
 * the game is on. Told as a squares pay is: to those who made it alone (came true only: one that failed comes with the final's line),
 * only while they see the score, once a call (a notifications key a question), and to someone behind live on their own clock kept in
 * their bell till their clock reaches the moment it came true (`safe.until`: the play that passed the line, the next period's first
 * play), never pushed. A game of one game only; a Pick'em's week and a whole-game winner settle at the final.
 */
export async function pushCallsSettled(opts: { now?: Date; only?: string[]; providers?: SportsProvider[]; db?: Queryable; send?: typeof sendPush } = {}): Promise<{ games: number; told: number }> {
  const db = opts.db ?? pool;
  const now = (opts.now ?? new Date()).getTime();
  const send = opts.send ?? sendPush;
  const { rows } = await db.query(
    `SELECT l.id AS league_id, l.name AS league_name, l.state, ss.id AS season_id, regexp_replace(s.sports_league, '^[a-z]+:', '') AS league
       FROM leagues l ${LEAGUE_SEASON_JOIN}
      WHERE s.kind = 'sport' AND l.deleted_at IS NULL AND l.settings->>'archivedAt' IS NULL
        AND ($2::uuid[] IS NULL OR l.id = ANY($2::uuid[]))
        AND EXISTS (SELECT 1 FROM season_events e JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
                     WHERE e.season_id = ss.id AND NOT COALESCE(f.final, false) AND f.starts_at <= to_timestamp($1 / 1000.0) AND f.starts_at > to_timestamp($1 / 1000.0) - make_interval(secs => $3))`,
    [now, opts.only ?? null, LOOK_MS / 1000]
  );
  const teams = teamsOf(opts.providers);
  let games = 0;
  let told = 0;
  for (const r of rows) {
    const state = await readied(r);
    if (!keepsAnswers(state) || !StateLogic.piecesOf(state).hasQuestions) continue;
    const ep = StateLogic.startEpisode(state) ?? 1;
    if (StateLogic.endEpisode(state) !== ep) continue;
    const spec = StateLogic.gameOf(state) as { part?: unknown };
    const qs = (StateLogic.AnswerLogic.questions(state) as { id: string; each?: unknown; shown?: string; answer?: string; line?: number; settle?: { by?: string; take?: string } }[]).filter((q) => q.each == null);
    const { rows: evs } = await db.query(
      `SELECT e.provider, e.league, e.event_id, e.starts_at, f.state, f.final, f.lines, COALESCE(NULLIF(f.teams, '[]'::jsonb), e.teams) AS teams FROM season_events e
         LEFT JOIN sports_events f ON f.provider = e.provider AND f.league = e.league AND f.event_id = e.event_id
        WHERE e.season_id = $1 AND e.episode = $2`,
      [r.season_id, ep]
    );
    if (evs.length !== 1 || evs[0].final) continue;
    const ev = evs[0];
    const live = (await liveLines([ev as LiveRow]).catch(() => null))?.games.get(keyOf(ev as LiveRow));
    if (!live || live.final || live.sides.length !== 2) continue;
    const plays = live.plays ?? [];
    const sides = live.sides.map((x) => x.id);
    const moment = { sides, score: Object.fromEntries(live.sides.map((x) => [x.id, x.score])), ends: live.periods ?? [], over: false };
    const names = await teams(r.league as string);
    const g = gameOf(String(ev.event_id), null, { final: false, teams: ev.teams }, names);
    const game = g.sides.length === 2 ? `${g.sides[0].short} at ${g.sides[1].short}` : (r.league_name as string);
    // Which of the couch's games on it, by its name there (each its own: start-game.ts gameName).
    const which = kindOf(String(r.league_name ?? ""));
    // Each call settled so far: a whole game's total (a part's total is a call of its own), a part's winner (its periods from the
    // offer its id names: game-asks.ts). `at`: when it came true on the game's clock (null: not read).
    const settled: { q: string; answer: string; said: ReturnType<typeof callTruePush>; at: number | null }[] = [];
    for (const q of qs) {
      if (q.answer === "overUnder" && q.settle?.by === "final" && q.settle.take === "total" && typeof q.line === "number" && !spec.part) {
        const got = settledEarly({ line: q.line }, moment);
        if (got) settled.push({ q: q.id, answer: got.answer, said: callTruePush({ game, which, call: { line: q.line, asked: q.id === "total" && q.shown === "picked", total: totalOf(moment), word: scoreWord(r.league as string) } }), at: passedAt(plays, q.line) });
      } else if (q.answer === "side" && q.settle?.take === "winner" && /^part\./.test(q.id)) {
        const part = partOfAsk(r.league as string, q.id);
        if (!part) continue;
        const got = settledEarly({ part }, moment);
        const side = got ? g.sides.find((x) => x.id === got.answer) : null;
        if (!got || !side) continue;
        const other = sides.find((x) => x !== got.answer)!;
        settled.push({ q: q.id, answer: got.answer, said: callTruePush({ game, which, call: { side: side.short, the: part.the, score: [got.score[got.answer] ?? 0, got.score[other] ?? 0] } }), at: periodEndAt(plays, part.periods[1]) });
      }
    }
    if (!settled.length) continue;
    const { rows: answers } = await db.query(
      `SELECT a.question, a.answer, m.user_id, m.player_id FROM game_answers a JOIN league_memberships m ON m.league_id = a.league_id AND m.player_id = a.player_id
        WHERE a.league_id = $1 AND a.episode = $2 AND a.question = ANY($3::text[])`,
      [r.league_id, ep, settled.map((x) => x.q)]
    );
    const ids = [String(ev.event_id)];
    const words = new Map<string, PushMessage>();
    for (const c of settled) {
      for (const a of answers) {
        const v = typeof a.answer === "string" ? a.answer : Array.isArray(a.answer) ? a.answer[0] : null;
        // One push a run each (a second call that came true is told the next run, by its own key).
        if (a.question !== c.q || v !== c.answer || words.has(a.user_id) || leftOutOfBroadcasts(state, a.player_id)) continue;
        const key = `sportscall:${r.league_id}:${ep}:${c.q}`;
        if ((await db.query("SELECT 1 FROM notifications WHERE user_id = $1 AND key = $2", [a.user_id, key])).rows.length) continue;
        const shown = await db.query("SELECT event_id FROM sports_shown WHERE user_id = $1 AND event_id = ANY($2::text[])", [a.user_id, ids]);
        if (!((await immediateOn(a.user_id, r.season_id as string, db)) || shown.rows.length === ids.length)) continue;
        // Behind live on your own clock: kept till your clock reaches the moment it came true (unread: now, when it was told).
        const yours = (await momentsOn(a.user_id, ids, Date.now(), db)).get(ids[0]);
        const until = yours ? (c.at ?? Date.now()) : null;
        const held = yours && until !== null && yours.moment < until ? { safe: { ...c.said, until: { event: ids[0], at: until } }, bellOnly: true } : {};
        words.set(a.user_id, { ...c.said, next: `/show/${r.season_id}/game/${r.league_id}`, seasonId: r.season_id as string, tag: `sportscall-${r.league_id}-${ep}-${c.q}`, key, ...held });
      }
    }
    if (!words.size) continue;
    const out = await send(pool, [...words.keys()], "finalScores", (reader) => words.get(reader.userId) ?? null, { seasonId: r.season_id as string });
    games += 1;
    told += out.kept;
  }
  return { games, told };
}
