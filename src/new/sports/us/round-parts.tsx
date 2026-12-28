"use client";

// The pieces a league's week is drawn with, on its own page and on yours and a friend's (docs/design-round/league-games-spec.md, 3 and 5): a real game in
// two lines, and what somebody said about it, their team's letters on its colour, faded once it lost and ticked once it won. A tie says Tie.

import { Check } from "lucide-react";
import { useLeagueTeamList } from "../../data";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import type { CouchRound, RoundGame } from "@/lib/sports/couch-picks";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { cameOf, type Came } from "@/lib/sports/us";
import { TeamMark } from "../parts";
import { clockOf, ShowButton } from "../scores";

export interface TeamSaid {
  id: string;
  /** "Eagles". */
  short: string;
  abbr: string;
  color: string | null;
  alt?: string | null;
}
/** A round's teams by their short names and colours: the league's own list has both; till it's here, the name's last word on a quiet tile. */
export function useTeamsSaid(league: string, w: Pick<CouchRound, "teams"> | null): (id: string) => TeamSaid {
  const list = useLeagueTeamList(league, !!w).data?.teams;
  return (id) => {
    const [l, t] = [list?.find((x) => x.id === id), w?.teams[id]];
    return { id, short: l?.short ?? t?.name.trim().split(/\s+/).pop() ?? "", abbr: l?.abbreviation ?? t?.abbr ?? "", color: l?.color ?? null, alt: l?.alt ?? null };
  };
}
export const matchupOf = (g: RoundGame, team: (id: string) => TeamSaid) => `${team(g.away).short} at ${team(g.home).short}`;

/** The two teams and how it ended: the winner in the ink, the other quiet; its hour while it's to come (`hour` off: a heading over it says so); held, an
 *  eye. A tap opens the game's own page (`onLeave`: just before it does). */
export function GameWords({ g, league, team, hour = true, onLeave }: { g: RoundGame; league: string; team: (id: string) => TeamSaid; hour?: boolean; onLeave?: () => void }) {
  const line = (id: string, n: number | null | undefined) => {
    const lost = !!g.winner && g.winner !== "tie" && g.winner !== id;
    return (
      <span className={`flex items-baseline gap-2 ${lost ? "text-muted-foreground" : ""}`}>
        <span className={`min-w-0 flex-1 truncate text-body-small leading-[1.45] @max-[340px]:text-detail ${g.winner === id ? "font-bold" : "font-medium"}`}>{team(id).short}</span>
        {n != null && <b className="type-num flex-none text-num-row">{n}</b>}
      </span>
    );
  };
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <NavLink href={paths.matchup(league, g.id)} onClick={onLeave} data-round-game={g.id} data-state={g.state} aria-label={matchupOf(g, team)} className="nd-press flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-[3px] focus-visible:outline-2 focus-visible:outline-foreground">
        <span className="min-w-0 flex-1">
          {line(g.away, g.score?.[0])}
          {line(g.home, g.score?.[1])}
        </span>
        {hour && g.state === "to come" && g.at && <span className="flex-none whitespace-nowrap text-detail text-muted-foreground">{clockOf(g.at)}</span>}
        {hour && g.state === "on" && <span className="flex-none whitespace-nowrap text-detail text-muted-foreground">On now</span>}
        {g.state === "off" && <span className="flex-none text-detail text-muted-foreground">Called off</span>}
      </NavLink>
      {g.state === "held" && <ShowButton bare ids={[g.id]} league={league} name={matchupOf(g, team)} className="-mr-1 w-9 justify-center" data={{ "data-round-show": g.id }} />}
    </span>
  );
}

const CAME: Record<Came, string> = { right: "right", wrong: "wrong", tie: "a tie", held: "result hidden", waiting: "not over yet" };
/** What somebody picked; `side` null: nothing. */
export function Said({ who, side, g, league, team }: { who: string; side: string | null; g: RoundGame; league: string; team: (id: string) => TeamSaid }) {
  if (!side) return <span role="img" aria-label={`${who}: no pick`} className="block h-[3px] w-3 rounded-full bg-foreground/[0.12]" />;
  const came = cameOf(g, side);
  const t = side === "draw" ? null : team(side);
  return (
    <span role="img" data-said={came} aria-label={`${who}: ${t ? t.short : "a draw"}, ${CAME[came]}`} className="flex flex-col items-center">
      <span className="relative block">
        <span className={`block ${came === "wrong" || came === "tie" ? "opacity-45 grayscale-[.8]" : ""}`}>
          {t ? <TeamMark abbr={t.abbr} color={t.color} alt={t.alt} size="sm" team={teamKeyOf(league, t.id)} /> : <span className="grid h-[30px] place-items-center rounded-[4px] bg-secondary px-1.5 text-badge font-bold">Draw</span>}
        </span>
        {came === "right" && (
          <span className="absolute -bottom-1.5 -right-1.5 grid size-4 place-items-center rounded-full bg-good text-good-foreground ring-2 ring-card">
            <Check className="size-3" strokeWidth={4} aria-hidden />
          </span>
        )}
      </span>
      {came === "tie" && <span className="mt-0.5 text-badge leading-none text-muted-foreground">Tie</span>}
    </span>
  );
}
