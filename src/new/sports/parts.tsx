"use client";

import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { clockOf, dayOf, ShowScore, useGameScore, type GameMoment } from "./scores";
import { useTeamPicture } from "../ui/team-pictures";

// The sports screens' parts (docs/PLAN-start-a-game-gpt.md U1's sports slice; U0's boards "Find a team", "The guide's Sports",
// "Start a game on a team"): a team's mark (its colour, its abbreviation in white or ink by contrast: Tags Not Fills keeps a
// team's colour to its mark and its tag), its plate (the team's own field at rest, its mark and name, Follow at its end: piece 3),
// the one yellow plate (Play the next game: a move), an outlined action with its line, and a game's row.
// A game's state, score and result only ever come through scores.tsx's useGameScore.

// The colour rules live in src/lib/sports/team-badge.ts, shared with the server's picture of a team's own people (a defense).
export { teamBg, teamInk } from "@/lib/sports/team-badge";
import { teamBg, teamInk } from "@/lib/sports/team-badge";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { teamField } from "./team-field";

/** A team's mark: its abbreviation on its colour. */
export function TeamMark(props: { abbr: string | null | undefined; color: string | null | undefined; size?: "xs" | "sm" | "md" | "lg"; className?: string; team?: string | null }) {
  // With its key (team-badge.ts teamKeyOf), your couch's picture for the team shows in its place when there is one
  // (docs/PLAN-team-logos.md; src/new/ui/team-pictures.tsx). Only then does it ask, so a mark without a key stays as plain as before.
  return props.team ? <TeamMarkOrPicture {...props} team={props.team} /> : <OwnMark {...props} />;
}

const PICTURE_SIZE = { xs: "size-[26px] rounded-[3px]", sm: "size-[30px] rounded-[4px]", md: "size-10 rounded-[6px]", lg: "size-16 rounded-[10px]" } as const;

function TeamMarkOrPicture({ team, size = "md", className = "", ...rest }: Parameters<typeof TeamMark>[0] & { team: string }) {
  const picture = useTeamPicture(team);
  if (!picture) return <OwnMark {...rest} size={size} className={className} />;
  // The couch's finished square (the logo on the white plate, the team's colour on its cut corner): no clip, it carries its own.
  // eslint-disable-next-line @next/next/no-img-element -- a couch's own picture, already the size shown
  return <img src={picture} alt="" aria-hidden className={`flex-none object-cover ${PICTURE_SIZE[size]} ${className}`} />;
}

function OwnMark({ abbr, color, size = "md", className = "" }: { abbr: string | null | undefined; color: string | null | undefined; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const s = size === "xs" ? "size-[26px] rounded-[3px] text-[11px] !shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_32%,transparent)]" : size === "sm" ? "size-[30px] rounded-[4px] text-[11px]" : size === "lg" ? "size-16 rounded-[10px] text-[22px]" : "size-10 rounded-[6px] text-[14px]";
  return (
    <span
      aria-hidden
      // Our own mark, never a league's logo (the user, 2026-11-15: "use the city name abbreviated and have our icon square stylized
      // with their colors"): the city's short code on the team's colour, its corner cut as the Lower Third's tags are.
      className={`type-caption grid flex-none place-items-center tracking-[0.02em] shadow-[inset_0_0_0_1px_rgba(255,255,255,.3)] [clip-path:polygon(0_0,100%_0,100%_68%,76%_100%,0_100%)] ${s} ${className}`}
      style={{ background: teamBg(color), color: teamInk(color) }}
    >
      {(abbr ?? "").slice(0, 4)}
    </span>
  );
}

/**
 * A team's plate (the redesign's piece 3, docs/design-round/piece3-pfd.md R8): the team's own colour as a field at rest (Prime Time's
 * team field: lit is only ever yours), its mark (the couch's picture for it when there is one), its name once in the caption caps,
 * and its one action at the end (Follow). `sub`: a line under the name (its record in words, where results may be told).
 */
export function TeamPlate({ league, id, name, abbr, color, sub, action }: { league: string; id: string; name: string; abbr: string | null | undefined; color: string | null | undefined; sub?: string | null; action?: ReactNode }) {
  return (
    <div data-team-plate className="flex h-14 items-center gap-3 rounded-[3px] pl-2 pr-1.5" style={{ background: teamField(color, "rest") }}>
      <TeamMark abbr={abbr ?? name.slice(0, 3)} color={color} size="md" team={teamKeyOf(league, id)} />
      <span className="min-w-0 flex-1">
        <h2 className="type-caption truncate text-[26px] leading-none text-white [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">{name}</h2>
        {sub && <span className="type-num mt-1 block truncate text-[13px] text-white/75">{sub}</span>}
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
      <span className={caps ? "type-caption text-[20px] leading-tight" : "text-[17px] font-bold leading-tight"}>{title}</span>
      <span className="text-[13px] font-semibold">{line}</span>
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
      <span className="text-[15px] font-bold">{title}</span>
      <span className="text-[13px] text-muted-foreground">{line}</span>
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

/** A row that opens the next view down. */
export function OpenRow({ title, line, onClick, data, start }: { title: ReactNode; line?: ReactNode; onClick: () => void; data?: string; start?: ReactNode }) {
  return (
    <button type="button" data-open-row={data ?? ""} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left">
      {start}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px] font-semibold">{title}</span>
        {line && <span className="mt-[3px] block truncate text-[13px] text-muted-foreground">{line}</span>}
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

export type TeamGame = GameMoment & {
  home: boolean | null;
  opponent: { id: string; short: string; abbreviation: string | null; color?: string | null } | null;
  score: [number, number] | null;
  result: "W" | "L" | "T" | null;
  note?: string | null;
};

/**
 * One of a team's games from its side: its day and time, the opponent's mark, "vs Cowboys" or "at Cowboys", and, only when the
 * game may be told (useGameScore), its result and score; hidden, "Started 8:20 PM" and nothing else.
 */
export function GameRow({ g, league, onClick }: { g: TeamGame; league: string; onClick: () => void }) {
  const s = useGameScore(g);
  const result = s.open && s.started && g.score ? `${g.result ?? ""} ${g.score[0]}–${g.score[1]}`.trim() : null;
  return (
    <div className="flex items-center border-b border-border" data-game-row={g.id}>
      <button type="button" onClick={onClick} className="nd-press flex min-h-[58px] min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left">
        <span className="flex w-[84px] flex-none flex-col gap-0.5">
          <span className="text-[13px] font-bold">{g.at ? dayOf(g.at) : "To be set"}</span>
          <span className="text-[12px] text-muted-foreground">{s.started && !s.open ? s.when : s.started ? s.when : g.at ? clockOf(g.at) : ""}</span>
        </span>
        <TeamMark abbr={g.opponent?.abbreviation ?? g.opponent?.short.slice(0, 3)} color={g.opponent?.color} size="sm" team={g.opponent && teamKeyOf(league, g.opponent.id)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold">
            {g.home === false ? "at" : "vs"} {g.opponent?.short ?? "To be decided"}
          </span>
          {g.note && <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">{g.note}</span>}
        </span>
        {result && <span className={`flex-none text-[13px] font-bold tabular-nums ${g.result === "W" ? "text-(--nd-good)" : "text-muted-foreground"}`}>{result}</span>}
      </button>
      {s.started && !s.open && <ShowScore id={g.id} league={league} className="ml-2" />}
    </div>
  );
}

export type WeekRowGame = GameMoment & {
  league: string;
  leagueName: string;
  note: string | null;
  sides: { id: string; short: string; abbreviation: string | null; color: string | null; score: string | null; winner: boolean | null }[];
};

/** A game of a day's (the guide, a league's week): away at home, each mark, its time; its score only when it may be told. */
export function WeekRow({ g, onClick, showLeague }: { g: WeekRowGame; onClick: () => void; showLeague?: boolean }) {
  const s = useGameScore(g);
  const [a, b] = g.sides;
  const score = s.open && s.started && a.score != null && b.score != null ? `${a.score}–${b.score}` : null;
  return (
    <div className="flex items-center border-b border-border" data-week-game={g.id}>
      <button type="button" onClick={onClick} className="nd-press flex min-h-[58px] min-w-0 flex-1 items-center gap-2.5 py-1.5 text-left">
        <span className="flex flex-none items-center gap-1">
          <TeamMark abbr={a.abbreviation ?? a.short.slice(0, 3)} color={a.color} size="sm" team={teamKeyOf(g.league, a.id)} />
          <TeamMark abbr={b.abbreviation ?? b.short.slice(0, 3)} color={b.color} size="sm" team={teamKeyOf(g.league, b.id)} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">
            {a.short} at {b.short}
          </span>
          <span className="mt-0.5 block truncate text-[12.5px] text-muted-foreground">
            {[showLeague ? g.leagueName : null, s.started ? s.when : g.at ? clockOf(g.at) : "Time to be set", g.note].filter(Boolean).join(" · ")}
          </span>
        </span>
        {score && <span className="flex-none text-[13px] font-bold tabular-nums">{score}</span>}
      </button>
      {s.started && !s.open && <ShowScore id={g.id} league={g.league} name={`${a.short} at ${b.short}`} className="ml-2" />}
    </div>
  );
}
