"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { clockOf, ShowScore, useGameScore, type GameMoment } from "./scores";
import { useTeamLogo, useTeamPicture } from "../ui/team-pictures";

// The sports screens' parts (docs/PLAN-start-a-game-gpt.md U1's sports slice; U0's boards "Find a team", "The guide's Sports",
// "Start a game on a team"): a team's mark (its colour, its abbreviation in white or ink by contrast: Tags Not Fills keeps a
// team's colour to its mark and its tag), its plate (the team's own field at rest, its mark and name, Follow at its end: piece 3),
// the one yellow plate (Play the next game: a move), an outlined action with its line, and a game's row.
// A game's state, score and result only ever come through scores.tsx's useGameScore.

// The colour rules live in src/lib/sports/team-badge.ts, shared with the server's picture of a team's own people (a defense).
export { teamBg, teamInk } from "@/lib/sports/team-badge";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { fieldOf, standing, teamLook } from "@/lib/team-look/colours";
import { markSays } from "@/lib/team-look/draw";
import { LettersIn } from "@/lib/team-look/view";
import { TeamVersus } from "./versus";
import { teamField } from "./team-field";
import { FitLine } from "../ui/fit-line";

/** A team's mark: its letters on its colour, in our own block lettering (src/lib/team-look). */
export function TeamMark(props: { abbr: string | null | undefined; color: string | null | undefined; /** Its second colour, where the read has it (team-look/colours.ts knows what to do without). */ alt?: string | null; size?: "xs" | "sm" | "md" | "lg"; className?: string; team?: string | null; /** In a game's score: a picture somebody on your couch put up themselves has an edge of the colour the team has tonight. */ tonight?: boolean; /** It lies on this field, its own team's: its letters straight on it and larger, with no square of the same colour round them. (A picture's the square it always is.) */ on?: string | null }) {
  // With its key (team-badge.ts teamKeyOf), your couch's picture for the team shows in its place when there is one
  // (docs/PLAN-team-logos.md; src/new/ui/team-pictures.tsx). Only then does it ask, so a mark without a key stays as plain as before.
  return props.team ? <TeamMarkOrPicture {...props} team={props.team} /> : <OwnMark {...props} />;
}

const PICTURE_SIZE = { xs: "size-[26px] rounded-[3px]", sm: "size-[30px] rounded-[4px]", md: "size-10 rounded-[6px]", lg: "size-16 rounded-[10px]" } as const;

/** The pictures already drawn this visit: straight there from then on, no letters first. */
const drawn = new Set<string>();

function TeamMarkOrPicture({ team, tonight = false, size = "md", className = "", ...rest }: Parameters<typeof TeamMark>[0] & { team: string }) {
  // The colour its letters would stand on, and its couch's logo does: in a game the one the field's end zone and its flag have too, the team's other one on a night the two would look alike.
  const field = fieldOf(teamLook(rest));
  const whole = useTeamPicture(team);
  const logo = useTeamLogo(rest.color ? team : null, field);
  const picture = logo ?? whole;
  const [came, setCame] = useState<string | null>(null);
  if (!picture) return <OwnMark {...rest} size={size} className={className} />;
  const here = came === picture || drawn.has(picture);
  const land = () => (drawn.add(picture), setCame(picture));
  // The couch's finished square (the logo on the team's colour, its corner cut): no clip, it carries its own. The letters stand in its place till it's in: a
  // tick sat on an empty square, and a wrong pick, greyed and with no tick, looked like no pick at all (BACKLOG 926).
  // The logo by itself is laid on that colour; a picture somebody put up themselves stays as it is. (Its edge is football's alone: the other sports' squares have no logos by themselves yet.)
  const on = !here ? undefined : picture === logo ? { background: field } : tonight && team.startsWith("team:football/") ? { boxShadow: `0 0 0 2px ${field}` } : undefined;
  return (
    <span aria-hidden data-team-mark={here ? "picture" : "letters"} data-tonight={on ? (picture === logo ? "logo" : "border") : undefined} style={on} className={`relative block flex-none ${PICTURE_SIZE[size]} ${on && picture === logo ? SQUARE : ""} ${className}`}>
      {!here && <OwnMark {...rest} size={size} className="!absolute !inset-0 !size-full" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- a couch's own picture, already the size shown */}
      <img ref={(el) => void (!here && el?.complete && el.naturalWidth && land())} src={picture} alt="" onLoad={land} className={`size-full rounded-[inherit] object-cover ${here ? "" : "opacity-0"}`} />
    </span>
  );
}

/** Our own mark's shape: its corner cut as the Lower Third's tags are, with a faint edge, so a black or a navy reads on the dark page. */
const SQUARE = "overflow-hidden shadow-[inset_0_0_0_1px_rgba(255,255,255,.2)] [clip-path:polygon(0_0,100%_0,100%_72%,80%_100%,0_100%)]";
const MARK_SIZE = { xs: "size-[26px] rounded-[3px]", sm: "size-[30px] rounded-[4px]", md: "size-10 rounded-[6px]", lg: "size-16 rounded-[10px]" } as const;

function OwnMark({ abbr, color, alt, on: field, size = "md", className = "" }: { on?: string | null; abbr: string | null | undefined; color: string | null | undefined; alt?: string | null; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const t = teamLook({ abbr, color, alt });
  const on = field ?? fieldOf(t);
  if (field)
    return (
      <span aria-hidden className={`grid flex-none place-items-center ${MARK_SIZE[size]} ${className}`}>
        <LettersIn abbr={abbr} color={color} alt={alt} on={on} small={size !== "lg"} className="h-[56%] w-full" />
      </span>
    );
  return (
    <span
      aria-hidden
      // Our own mark, never a league's logo (the user, 2026-11-15: "use the city name abbreviated and have our icon square stylized with their colors"; 2026-12-28: the letters in our block lettering). The letters
      // fill the square whatever size a page makes it.
      className={`grid flex-none place-items-center ${SQUARE} ${MARK_SIZE[size]} ${className}`}
      style={{ background: on }}
    >
      <LettersIn abbr={abbr} color={color} alt={alt} on={on} small={size !== "lg"} className="h-[46%] w-[84%]" />
    </span>
  );
}

/**
 * A team's plate (the redesign's piece 3, docs/design-round/piece3-pfd.md R8): the team's own colour as a field at rest (Prime Time's
 * team field: lit is only ever yours), its mark (the couch's picture for it when there is one), its name once in the caption caps,
 * and its one action at the end (Follow). `sub`: a line under the name (its record in words, where results may be told).
 */
export function TeamPlate({ league, id, name, abbr, color, alt, sub, action }: { league: string; id: string; name: string; abbr: string | null | undefined; color: string | null | undefined; alt?: string | null; sub?: string | null; action?: ReactNode }) {
  return (
    <div data-team-plate className="flex min-h-14 items-center gap-3 rounded-[3px] py-1.5 pl-2 pr-1.5" style={{ background: teamField(standing({ abbr, color: color ?? null, alt }).color, "rest") }}>
      <TeamMark abbr={abbr ?? name.slice(0, 3)} color={color} alt={alt} size="md" team={teamKeyOf(league, id)} />
      <span className="min-w-0 flex-1">
        <h2 className="type-caption leading-none text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">
          <FitLine sizes={[26, 24, 22, 20, 18]} two>
            {name}
          </FitLine>
        </h2>
        {sub && <span className="type-num mt-1 block text-pretty text-detail leading-tight text-white/75 [word-spacing:0.1em]">{sub}</span>}
      </span>
      {action}
    </div>
  );
}

/** The one yellow on the screen: a move you make (Play the next game), its words a button's (the type pass); `caps` for a feature's
 *  own name, Watch along, which keeps its caps as the tabs do (DESIGN.md, Tab). */
export function PlayPlate({ title, line, onClick, disabled, data, caps = false }: { title: string; line: string; onClick: () => void; disabled?: boolean; data?: string; caps?: boolean }) {
  return (
    <button
      type="button"
      data-play={data ?? ""}
      disabled={disabled}
      onClick={onClick}
      className="nd-press mt-3.5 flex min-h-16 w-full flex-col items-start justify-center gap-1 rounded-[4px] bg-chyron px-3.5 py-2.5 text-left text-chyron-foreground disabled:opacity-60"
    >
      <span className={caps ? "type-caption text-[20px] leading-tight" : "type-head"}>{title}</span>
      <span className="type-sub font-semibold leading-[inherit]">{line}</span>
    </button>
  );
}

/** An optional action with its line, outlined. */
export function MoreAction({ title, line, onClick, data }: { title: string; line: string; onClick: () => void; data?: string }) {
  return (
    <button
      type="button"
      data-more={data ?? ""}
      onClick={onClick}
      className="nd-press mt-2 flex min-h-14 w-full flex-col items-start justify-center gap-[3px] rounded-[4px] px-3.5 py-2 text-left outline-1 -outline-offset-1 outline-edge"
    >
      <span className="text-row font-bold">{title}</span>
      <span className="text-detail text-muted-foreground">{line}</span>
    </button>
  );
}

/** A group's label: condensed caps, with an aside. */
export function SportsLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2.5 mt-6 flex items-baseline justify-between gap-3">
      <span className="type-label text-foreground/85">{children}</span>
      {aside}
    </div>
  );
}

/** A stretch of a league's Standings, Playoffs, Players or a team's page, headed as the app's other pages are (ui/parts.tsx SectionHead): the italic caps, with
 *  one thing at its end. */
export function SportsHead({ children, aside, className = "" }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={`mb-2.5 mt-7 flex items-baseline justify-between gap-3 ${className}`}>
      <h2 className="type-section min-w-0">{children}</h2>
      {aside != null && <span className="flex-none text-detail text-muted-foreground">{aside}</span>}
    </div>
  );
}

/** A row that opens the next view down. */
export function OpenRow({ title, line, onClick, data, start }: { title: ReactNode; line?: ReactNode; onClick: () => void; data?: string; start?: ReactNode }) {
  return (
    <button type="button" data-open-row={data ?? ""} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left">
      {start}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-row font-semibold">{title}</span>
        {line && <span className="mt-[3px] block truncate text-detail text-muted-foreground">{line}</span>}
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

export type TeamGame = GameMoment & {
  home: boolean | null;
  opponent: { id: string; short: string; abbreviation: string | null; color?: string | null; alt?: string | null } | null;
  score: [number, number] | null;
  result: "W" | "L" | "T" | null;
  note?: string | null;
};

export type WeekRowGame = GameMoment & {
  league: string;
  leagueName: string;
  note: string | null;
  sides: { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null; score: string | null; winner: boolean | null }[];
};

/** A game of a day's (a league's week): away at home, each mark, its time; its score only when it may be told. */
export function WeekRow({ g, onClick, showLeague }: { g: WeekRowGame; onClick: () => void; showLeague?: boolean }) {
  const s = useGameScore(g);
  const [a, b] = g.sides;
  const score = s.open && s.started && a.score != null && b.score != null ? `${a.score}–${b.score}` : null;
  return (
    <div className="flex items-center border-b border-border" data-week-game={g.id}>
      <button type="button" onClick={onClick} className="nd-press flex min-h-[58px] min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left">
        <TeamVersus league={g.league} away={a} home={b} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-row font-semibold">
            {a.short} at {b.short}
          </span>
          <span className="mt-0.5 block truncate text-detail text-muted-foreground">
            {[showLeague && !markSays(g.league) ? g.leagueName : null, s.started ? s.when : g.at ? clockOf(g.at) : "Time to be set", g.note].filter(Boolean).join(" · ")}
          </span>
        </span>
        {score && <span className="flex-none text-detail font-bold tabular-nums">{score}</span>}
      </button>
      {s.started && !s.open && <ShowScore id={g.id} league={g.league} name={`${a.short} at ${b.short}`} className="ml-2" />}
    </div>
  );
}
