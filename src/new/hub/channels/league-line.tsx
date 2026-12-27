"use client";

// Each league of mine in one line under the row (docs/design-round/hub-channels.md): its week and what's left of it. While its games are on
// it stands two rows taller, small scores and all, for the ones I've asked for; the rest it only counts, with one way to ask for them.
import { memo } from "react";
import { ChevronRight } from "lucide-react";
import { shortState, type LeagueLine, type Team } from "@/lib/hub/sports";
import { names } from "@/lib/hub/words";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { OLD, STEP } from "../../sports/catching-up";
import { TeamMarkAt } from "./team-picture";
import { ShowThem } from "./team";

/** Two rows of three. */
const MOST = 6;

/** `waiting`: my leagues are still on their way: a line's room is held. `teams`: mine, where none of them has a channel to be on (first-page.tsx): a league's line is
 *  theirs then, "Red Sox", and what it says is the league's, "MLB, back March 24". */
export const LeagueLines = memo(function LeagueLines({ lines, waiting = false, teams = [] }: { lines: LeagueLine[]; waiting?: boolean; teams?: Team[] }) {
  if (!lines.length) return waiting ? <div aria-hidden data-leagues="held" className="h-[53px] border-y border-border" /> : null;
  return (
    <section data-leagues={lines.length} aria-label="Your leagues" className="border-y border-border">
      {lines.map((l) => (
        <div key={l.league} data-league={l.league} className="border-t border-border px-4 first:border-t-0">
          <div className="flex items-center gap-3">
            <NavLink href={paths.league(l.league)} className="nd-press flex min-h-[52px] min-w-0 flex-1 items-center gap-3">
              <Whose l={l} teams={teams.filter((t) => t.league === l.league)} />
              {!l.held.length && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
            </NavLink>
            {l.held.length > 0 && <ShowThem league={l.league} name={l.title} ids={l.held} />}
          </div>
          {l.told.length > 0 && (
            <div data-league-on className="grid grid-cols-3 gap-x-5 gap-y-1 pb-3">
              {l.told.slice(0, MOST).map((m) => (
                <NavLink key={m.id} href={paths.matchup(l.league, m.id)} aria-label={`${m.away.name} ${m.away.score ?? ""}, ${m.home.name} ${m.home.score ?? ""}, ${shortState(m)}`} className="nd-press block py-1">
                  {[m.away, m.home].map((x, i) => {
                    const other = i ? m.away : m.home;
                    return (
                      <span key={x.id} aria-hidden className={`flex min-h-[22px] items-center gap-1.5 text-body-small leading-[1.45] ${(x.score ?? 0) < (other.score ?? 0) ? "text-muted-foreground" : "font-bold"}`}>
                        <TeamMarkAt t={x} size={16} plain />
                        <span className="flex-1">{x.abbr}</span>
                        <span className={`type-num text-num-row ${STEP} ${m.old ? OLD : ""}`}>{x.score}</span>
                      </span>
                    );
                  })}
                  <span aria-hidden className="block truncate ch-tag text-muted-foreground">{shortState(m)}</span>
                </NavLink>
              ))}
              {l.told.length > MOST && (
                <NavLink href={paths.league(l.league)} className="nd-press col-span-3 flex min-h-11 items-center gap-1 text-body-small font-semibold">
                  {l.told.length - MOST} more
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </NavLink>
              )}
            </div>
          )}
        </div>
      ))}
    </section>
  );
});

/** Whose line it is, and what it says: the league's, or my team's in it. */
function Whose({ l, teams }: { l: LeagueLine; teams: Team[] }) {
  if (!teams.length)
    return (
      <>
        <b className="type-caption flex-none text-body">{l.title}</b>
        <span className="min-w-0 flex-1 truncate text-right text-body-small text-foreground/80">{l.line}</span>
      </>
    );
  return (
    <>
      <span aria-hidden className="flex flex-none gap-1">
        {teams.slice(0, 3).map((t) => (
          <TeamMarkAt key={t.id} t={t} size={28} plain />
        ))}
      </span>
      <b className="type-caption min-w-0 truncate text-body">{names(teams)}</b>
      <span className="flex-1 whitespace-nowrap text-right text-body-small text-foreground/80">
        {l.title}, {l.line.charAt(0).toLowerCase() + l.line.slice(1)}
      </span>
    </>
  );
}
