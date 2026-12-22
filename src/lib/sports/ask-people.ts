import { LEADER_STATS, type AskPerson, type MostFacts } from "./game-asks";
import { ruledOut, type GameInjury } from "./live-status";
import { surname, type LeaderRow } from "./matchup-game";
import type { MatchupRosterPlayer } from "./pick-matchup";
import type { ProjectedPlayer, YardStat } from "./projections";

// Who a most question is between ("Most passing yards?": game-asks.ts), one player a team (the user, 2026-12-21, after it asked about a
// quarterback who was out: "we compare the highest player with projected passing yards for each team. Same for receiving, rushing, etc.
// and rule out those who are listed as out"):
//   1. the team's highest projection of that stat in this game among those who aren't ruled out (live-status.ts ruledOut: Out, IR, PUP,
//      suspended or Doubtful; Questionable plays), someone the roster doesn't have passed over for the next who's on it;
//   2. with nobody projected for the game (another league, a week with none out), the season's leader who isn't ruled out, else the next
//      one the provider names;
//   3. a team with nobody left: the question isn't asked, never a plate alone or one's game beside the other's season.
// Decided here and read in one place (server/sports/pick-matchup.ts `most`), by the screen and by the first answer that starts the
// couch's game on it (asks.ts), so the two a person taps are the two it's settled on. Pure; tests/sports-ask-people.test.js.

/** What a game's two people a stat are decided from, away's then home's wherever there are two. */
export interface AskPeopleFacts {
  /** The two teams' ids. */
  sides: [string, string];
  /** The season's leaders going in (the game's summary: matchup-game.ts). */
  leaders: LeaderRow[];
  /** The two teams' players projected for this game, each with who they are on their roster (projections.ts playersOf). */
  players: ProjectedPlayer[];
  /** Each team's roster, with each player's injury as it said last; null unread. */
  rosters: [MatchupRosterPlayer[] | null, MatchupRosterPlayer[] | null];
  /** The game's own injury report (live-status.ts readInjuries). */
  injuries: GameInjury[];
  /** The league's season so far, player by player (types.ts LeagueLeaders), for who's next: read only when needsNext says so. */
  season?: { id: string; name: string; team: string | null; headshot: string | null; stats: Record<string, number> }[] | null;
}

const rosterOf = (o: AskPeopleFacts) => new Map(o.rosters.flatMap((r) => (r ?? []).map((p) => [p.id, p] as const)));

/** Whether someone's ruled out. The game's report is newer than a roster (kept up to a day) but lists only a few a team, so anyone it
 *  leaves out is as their roster says. */
function outOf(o: AskPeopleFacts): (id: string) => boolean {
  const report = new Map(o.injuries.map((i) => [i.id, i.status]));
  const roster = rosterOf(o);
  return (id) => ruledOut(report.get(id) ?? roster.get(id)?.injury?.status);
}

/** The game's projected players who are on their team's roster, or null where a team has none at all: nobody's projected for the game. */
function projectedIn(o: AskPeopleFacts): ProjectedPlayer[] | null {
  const roster = rosterOf(o);
  const on = o.players.filter((p) => !!p.id && roster.has(p.id));
  return o.sides.every((side) => on.some((p) => p.side === side)) ? on : null;
}

/** Whether the questions are asked from the season's leaders and one of them is ruled out: who's next is the league's list's (`season`). */
export function needsNext(o: AskPeopleFacts): boolean {
  const out = outOf(o);
  return !projectedIn(o) && o.leaders.some((r) => r.sides.some((l) => !!l && out(l.id)));
}

/** The most questions a game asks, each with its two people (away's then home's), by the provider's ids (`espn:4240391`). */
export function askPeople(o: AskPeopleFacts, provider = "espn"): MostFacts[] {
  const out = outOf(o);
  const roster = rosterOf(o);
  const projected = projectedIn(o);
  // The most projected first, their plate from their roster (surname, number, headshot).
  const byProjection = (players: ProjectedPlayer[], side: string, stat: YardStat): AskPerson[] =>
    players
      .filter((p) => p.side === side && Math.round(p[stat]) >= 1 && !out(p.id!))
      .sort((a, b) => b[stat] - a[stat])
      .map((p) => {
        const r = roster.get(p.id!)!;
        return { id: `${provider}:${r.id}`, name: surname(r.name), jersey: r.jersey ?? null, photo: r.photo ?? null, stat: null, projected: Math.round(p[stat]) };
      });
  // The season's leader first, then whoever the league's list has next on the team.
  const bySeason = (i: number, key: LeaderRow["key"], stat: YardStat): AskPerson[] => {
    const top = o.leaders.find((r) => r.key === key)?.sides[i];
    const next = (o.season ?? []).filter((p) => p.team === o.sides[i] && p.stats[stat] > 0).sort((a, b) => b.stats[stat] - a.stats[stat]);
    return [
      ...(top ? [{ id: top.id, name: top.name, jersey: top.jersey, photo: top.photo, stat: top.stat || null }] : []),
      ...next.map((p) => ({ id: p.id, name: surname(p.name), jersey: roster.get(p.id)?.jersey ?? null, photo: p.headshot ?? roster.get(p.id)?.photo ?? null, stat: `${p.stats[stat].toLocaleString("en-US")} yds` })),
    ].flatMap((p) => (out(p.id) ? [] : [{ ...p, id: `${provider}:${p.id}` }]));
  };
  return LEADER_STATS.flatMap((c) => {
    const [a, b] = o.sides.map((side, i) => (projected ? byProjection(projected, side, c.stat) : bySeason(i, c.key, c.stat))[0]);
    return a && b && a.id !== b.id ? [{ stat: c.stat, words: c.words, people: [a, b] }] : [];
  });
}
