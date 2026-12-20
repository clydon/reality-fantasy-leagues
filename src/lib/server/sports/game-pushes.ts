import StateLogic from "@/lib/game/state-logic.js";
import type { LeagueState } from "@/lib/game/types";
import type { SessionUser } from "../auth-helpers";
import { pool } from "../db";
import { immediateOn } from "../guard";
import { LEAGUE_SEASON_JOIN } from "../league-season";
import { sendPush, type PushMessage } from "../push-core";
import { leftOutOfBroadcasts } from "../push-targets";
import { keepsAnswers } from "../answer-points";
import { finalPush, type FinalPushIn } from "@/lib/sports/game-push";
import { surname } from "@/lib/sports/matchup-game";
import { shortOf } from "@/lib/sports/teams";
import { sportsProviders } from "./index";
import { gameOf, resultForGame, type ResultGame, type SportResult } from "./results";
import type { SportsProvider } from "./types";

// The push and the bell's line at a sports game of picks' final (lane 6, BACKLOG 590 (a); the words: src/lib/sports/game-push.ts; the
// table in docs/design-round/l6-glance-spec.md): one at a Call it's final, one at a week's last final, from the hourly sports job
// (matchup.ts refreshSportsEvents, after the finals are kept). A game whose span is one week (or one game) is told once its every game
// is final and graded: each player hears their own result if they see sports scores (user_settings.hide_sports_scores off, or the
// season's own choice) or have shown every game it rests on (sports_shown), else the held line ("Results ready: Week 12 picks"),
// which their bell turns into the result once they show those games (notify-prefs.ts readNotes, the notice's `safe.events`); a
// second push never comes (the key). Watchers and anyone catching up hear nothing. Only games whose last final is within LOOK_MS,
// so a job that was down tells that day's games and never an old one.

const LOOK_MS = 12 * 3_600_000;

type Queryable = { query: typeof pool.query };

/** A team's, a line's or a yes-or-no's words as its button said them ("Eagles", "Over 41.5", "Yes"); a person by surname. */
function pickWords(p: SportResult["picks"][number], g: ResultGame | undefined): string | null {
  const team = g?.sides.find((s) => s.id === p.mine)?.short;
  if (team) return team;
  if (p.name) return surname(p.name);
  if (p.mine === "over" || p.mine === "under") return `${p.mine === "over" ? "Over" : "Under"}${p.line != null ? ` ${p.line}` : ""}`;
  if (p.mine === "yes" || p.mine === "no") return p.mine === "yes" ? "Yes" : "No";
  return p.mine;
}

/** The whole game's winner, not a part's, a stat's or the total (game-glance.ts wholeGame). */
const wholeGame = (q: string) => !/^(part\.|most\.|total)/.test(q);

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
    const state = r.state as LeagueState;
    if (!keepsAnswers(state) || !StateLogic.piecesOf(state).hasQuestions) continue;
    const from = StateLogic.startEpisode(state) ?? 1;
    const to = StateLogic.endEpisode(state);
    // One week (or one game): a season-long game's weeks are its season page's.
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
    const ids = evs.map((e) => e.event_id as string);
    const gameAt = (id: string, events: NonNullable<(typeof read)[number]["got"]>["events"]) => gameOf(id, events.at.get(id) ?? null, events.raw.get(id), names);
    const nameOf = (playerId: string) => (StateLogic.getPlayer(state, playerId) as { name?: string } | null)?.name ?? "Someone";
    const words = new Map<string, PushMessage>();
    for (const { m, got } of read) {
      const { result, events } = got!;
      const shape: FinalPushIn["shape"] = result.events.length <= 1 ? "call" : "week";
      const pick = shape === "call" ? callPick(result) : null;
      const g = shape === "call" ? gameAt(pick?.event ?? result.events[0], events) : null;
      const input: FinalPushIn = {
        shape,
        // The week as the game names it ("Pick'em · Week 12"): a sport's episode word is "Game" (lane 6 part 11: "Jordan won Game 12
        // picks" in the bell).
        week: `${/\b(?:Week|Wk)\s*\d+/i.exec(String(r.league_name ?? ""))?.[0].replace(/^Wk\s*/i, "Week ") ?? `${(r.episode_term as string) && r.episode_term !== "Game" ? r.episode_term : "Week"} ${from}`} picks`,
        game: g,
        pick: pick ? { mine: pick.mine, words: pickWords(pick, g ?? undefined) ?? "your pick", outcome: pick.outcome, side: pick.answer === "side" && wholeGame(pick.q) && !!g?.sides.some((s) => s.id === pick.mine) } : null,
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
        ...(sees ? {} : { safe: { ...said.held, events: ids }, pushSafe: true }),
      });
    }
    if (!words.size) continue;
    const out = await send(pool, [...words.keys()], "finalScores", (reader) => words.get(reader.userId) ?? null, { seasonId: r.season_id });
    told += out.kept;
  }
  return { games, told };
}
