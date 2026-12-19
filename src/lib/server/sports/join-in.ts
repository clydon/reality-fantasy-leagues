import type { SessionUser } from "../auth-helpers";
import { couchGamesFor, type JoinGame } from "../couch-joins";
import { pool } from "../db";
import { couchPicked } from "./calls";
import type { MatchupPick } from "./matchup-couch";

// Play's Join in, its matchups (docs/design-round/piece3-intent.md sections 3a and 4; the redesign lane, piece 3): the couch's one-game
// sports games that take you, gathered under the game they're on (organize by the game), each matchup once with its two teams and who
// picked which side in the couch's Who wins (public as made). The couch's game list carries a one-game game's event and kickoff but not
// its teams or picks; this one read adds both for every matchup Play lists. Left out: a game over, locked, or nobody new; a game past
// its kickoff (picks closed) or more than 7 days out (a slate links games 8 days ahead: SPORTS-NOTES); a matchup you already pick in
// (a Who wins you're in, or a longer game of yours that holds it). Longer games (a week's picks, a team's games) are the couch's list's.
//
//   GET /api/couches/[couchId]/join-in

export interface JoinInMatchup {
  league: string;
  event: string;
  /** Kickoff: its picks lock then. */
  startsAt: string;
  /** Its two teams, away then home, as kept (sports_events). */
  sides: { id: string; name: string; abbreviation: string | null }[];
  /** Who picked which side in the couch's Who wins on it, in the order made. */
  picks: MatchupPick[];
  /** The couch's games on it that take you (leagues' ids): Who wins first. */
  games: string[];
}

const WEEK_MS = 7 * 86_400_000;
const takesYou = (g: JoinGame) => !g.ended && !g.lockedDown && !g.you?.playing && (g.mode === "open" || g.mode === "ask");

export async function joinIn(user: SessionUser, couchId: string, now = new Date()): Promise<{ matchups: JoinInMatchup[] }> {
  const { games } = await couchGamesFor(user, couchId);
  const t = now.getTime();
  const open = games.filter((g) => g.sport && g.event && g.kickoff && takesYou(g) && Date.parse(g.kickoff) > t && Date.parse(g.kickoff) <= t + WEEK_MS);
  if (!open.length) return { matchups: [] };
  const events = [...new Set(open.map((g) => g.event!))];
  // Each game's league (its season's link to the event), and the seasons of your longer sports games that hold these events.
  const mineLonger = games.filter((g) => g.sport && !g.event && !g.ended && g.you?.playing && g.seasonId).map((g) => g.seasonId!);
  const seasons = [...new Set([...open.map((g) => g.seasonId).filter((s): s is string => !!s), ...mineLonger])];
  const [{ rows: links }, { rows: facts }] = await Promise.all([
    pool.query<{ season_id: string; event_id: string; league: string }>("SELECT season_id, event_id, league FROM season_events WHERE event_id = ANY($1::text[]) AND season_id = ANY($2::uuid[])", [events, seasons]),
    pool.query<{ league: string; event_id: string; starts_at: Date | null; teams: { id: string; name: string; abbreviation: string | null; home: boolean | null }[] | null }>(
      "SELECT league, event_id, starts_at, teams FROM sports_events WHERE event_id = ANY($1::text[])",
      [events]
    ),
  ]);
  const leagueOf = (g: JoinGame) => links.find((r) => r.season_id === g.seasonId && r.event_id === g.event)?.league ?? null;
  // Already picking it: in a Who wins on it, or in a longer game whose season holds it.
  const picking = new Set<string>([
    ...games.filter((g) => g.event && g.picked && g.you?.playing).map((g) => g.event!),
    ...links.filter((r) => mineLonger.includes(r.season_id)).map((r) => r.event_id),
  ]);
  const byEvent = new Map<string, { league: string; games: JoinGame[] }>();
  for (const g of open) {
    const league = leagueOf(g);
    if (!league || picking.has(g.event!)) continue;
    const k = `${league}|${g.event}`;
    const m = byEvent.get(k) ?? { league, games: [] };
    m.games.push(g);
    byEvent.set(k, m);
  }
  const matchups = await Promise.all(
    [...byEvent.values()].map(async ({ league, games: on }): Promise<JoinInMatchup | null> => {
      const event = on[0].event!;
      const f = facts.find((r) => r.league === league && r.event_id === event);
      const teams = f?.teams ?? [];
      const away = teams.find((x) => x.home === false) ?? teams[0];
      const home = teams.find((x) => x.home === true) ?? teams[1];
      if (!away || !home) return null;
      const call = on.find((g) => g.picked);
      const picks = call ? ((await couchPicked(couchId, league, event, now)).find((x) => x.leagueId === call.leagueId)?.picks ?? []) : [];
      return {
        league,
        event,
        startsAt: (f?.starts_at ?? new Date(on[0].kickoff!)).toISOString(),
        sides: [away, home].map((x) => ({ id: x.id, name: x.name, abbreviation: x.abbreviation ?? null })),
        picks: picks.map((p) => ({ userId: p.userId, name: p.name, side: p.side, you: p.userId === user.id })),
        games: [...on.filter((g) => g.picked), ...on.filter((g) => !g.picked)].map((g) => g.leagueId),
      };
    })
  );
  return { matchups: matchups.filter((m): m is JoinInMatchup => !!m).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)) };
}
