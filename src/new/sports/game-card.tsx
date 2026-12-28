"use client";

import { standing } from "@/lib/team-look/colours";
import { recordWords, teamWash } from "./team-field";
import { HalfLogo } from "./team-half";
import { useEffect, type ReactNode } from "react";
import { Play } from "lucide-react";
import type { CallPick } from "@/lib/sports/fan-call";
import { finalWords } from "@/lib/sports/schedule-day";
import { useLiveNow, type WeekGame } from "../data";
import { useOutbox } from "../outbox";
import { Avatar } from "../ui/bars";
import { FitLine } from "../ui/fit-line";
import { CatchingUp, OLD, STEP } from "./catching-up";
import { periodOf } from "./scorebug";
import { clockOf, dayOf, noteSeen, useGameScore, useHideSportsKnown } from "./scores";
import type { Picker } from "./week-picks";
import { HeldCover } from "./shield";

// A game on its league's Schedule, a tile two of which stand across a phone (docs/design-round/schedule-two-shape.md; the user, 2026-12-26: "I think we can
// have a two column view, it's too much scrolling just to see schedule and your picks"). When and what channel on one line, then a line a team: its colour
// from the leading edge with its logo half there (team-half.tsx), its name whole (it steps down in size, never cut), and under it its record and the faces
// of who picked it, you first and ringed; once it's on, its score. Your side is lit with the white rule (green once it came true), so scanning down the page
// tells every pick of yours; a loser of a final fades. The last of an odd day has the row to itself and stands its teams side by side (`wide`), as every
// tile does on the narrowest phones, where two across can't be read.
//
// The whole tile opens the game's own screen and nothing on it picks (a tap meant to open picked, and a follower's face beside a filled radio read as a
// pick: piece 2). A game held from you (scores.tsx useGameScore) says only when it started, under its held cover; picks stay, since they aren't results.
// What's going on around it (Watch along, a game you're playing on it, who's watching) stands in rows of its own under it (`foot`), beside the open button,
// never inside. Your own team's game is the same game in more room: team-game.tsx, which draws its two teams with what's here.

/** A call's state on a card: every pick on the couch (or yours alone, solo) and, once final, the winner. */
export type CardCall = { picks: CallPick[]; winner: string | null };

export interface CardProps {
  g: WeekGame;
  now: number;
  meId: string;
  call: CardCall | null;
  /** Opens the game's own screen. */
  onOpen: () => void;
  /** Your week's Pick'em that holds this game ("Pick'em · Week 13"): the pick on it is that sheet's (sports/week-picks.ts). */
  sheet?: string | null;
  /** Who on the couch picked each side in that sheet, by side. */
  pickers?: Map<string, Picker[]> | null;
  /** The spoiler shield's held card (docs/design-round/spoiler-shield-journey.md): its score sits under one cover you hold to show, and it offers Watch along
   *  (yellow when `strong`: your team's game on now), where nothing else on the tile does. */
  shield: { onShow: () => void; onWatch?: () => void; strong?: boolean };
  /** Rows under it (sports/your-games.tsx, sports/lobbies.tsx). */
  foot?: ReactNode;
}

/** What a game says wherever it's drawn on the Schedule: its moment, its scores, who picked whom. */
export function useCard({ g, now, meId, call, sheet = null, pickers = null }: Pick<CardProps, "g" | "now" | "meId" | "call" | "sheet" | "pickers">) {
  const s = useGameScore(g);
  // Called off, it was never played: it says so, and nothing else about it waits.
  const off = !!g.called && g.called !== "suspended";
  const begun = !off && (g.state !== "pre" || (!!g.at && Date.parse(g.at) <= now));
  const final = begun && (g.state === "post" || g.final);
  const live = begun && !final;
  const hidden = begun && !(s.open && !s.recording);
  const { data: on, old } = useLiveNow(g.league, g.id, live && !hidden);
  const { lost } = useOutbox();
  // Its live score on screen is seeing it: its final shows when it ends, this visit and the next (the hub's strip does the same).
  const known = useHideSportsKnown();
  useEffect(() => {
    if (known && live && !hidden) noteSeen(g.id);
  }, [known, live, hidden, g.id]);
  const situation = on && on.status === "in" ? on : null;
  const picks = call?.picks ?? [];
  const mine = picks.find((p) => p.userId === meId)?.side ?? null;
  const clock = situation ? { period: situation.period, display: situation.clock, detail: situation.detail, half: situation.half } : g.clock;
  const period = periodOf(g.league, clock?.period ?? null, !!clock?.half, clock?.detail ?? null);
  const winner = hidden ? null : (call?.winner ?? (final ? (g.sides.find((x) => x.winner)?.id ?? null) : null));
  // (A tie beats nobody: both went grey.)
  const beaten = final && !hidden && g.sides.some((x) => x.winner);
  const sides = g.sides.map((x) => {
    // Everyone's picks as they're made (calls are public; a sheet's too since 2026-12-19), you first.
    const all: Picker[] = sheet ? (pickers?.get(x.id) ?? []) : picks.filter((p) => p.side === x.id).map((c) => ({ id: c.userId, name: c.userId === meId ? "You" : c.name, you: c.userId === meId }));
    return {
      x,
      yours: mine === x.id,
      won: winner === x.id,
      lost: beaten && !x.winner,
      score: begun && !hidden ? (situation?.scores[x.id] ?? Number(x.score ?? 0)) : null,
      record: !hidden && !s.hidden && x.record ? recordWords(x.record, g.league) : null,
      faces: [...all.filter((f) => f.you), ...all.filter((f) => !f.you)],
    };
  });
  const when = (day: boolean) => {
    if (off) return g.called === "canceled" ? "Canceled" : "Postponed";
    if (hidden) return s.recording ? `Watching ${g.at ? clockOf(g.at) : ""}`.trim() : s.place || day || !g.at ? s.when : `Started ${clockOf(g.at)}`;
    if (live) return [period.short, clock?.display && !clock.half && clock.display !== period.short ? clock.display : null].filter(Boolean).join(" ");
    if (final) return finalWords(g);
    if (!g.at) return "Time to be set";
    return g.tbd ? (day ? `${dayOf(g.at, now)} · TBD` : "TBD") : day ? `${dayOf(g.at, now)} ${clockOf(g.at)}` : clockOf(g.at);
  };
  const [a, h] = sides;
  return {
    s,
    begun,
    final,
    live,
    hidden,
    /** What's here is too old to be read as now: its clock isn't said, and its score steps back. */
    old,
    lost,
    mine,
    sides,
    state: hidden ? "hidden" : off ? "off" : live ? "live" : final ? "final" : "pre",
    /** Where it is ("Q3 4:12"), how it ended, when it started; before it, its time, its day with it where nothing around it has said the day. */
    when,
    /** All of it, for somebody who can't see it. */
    said: [`${a.x.short} at ${h.x.short}`, old ? "catching up" : when(true), hidden ? "its score hidden" : a.score !== null ? `${a.score} to ${h.score}` : null, mine ? `your pick: ${sides.find((x) => x.yours)?.x.short ?? "a draw"}` : null].filter(Boolean).join(", "),
  };
}
export type Card = ReturnType<typeof useCard>;
export type CardSide = Card["sides"][number];

/** The live dot and where it is, or when it is. */
export function When({ c, g, day = false, className = "" }: { c: Card; g: WeekGame; day?: boolean; className?: string }) {
  return (
    <b data-card-when={g.tbd ? "tbd" : undefined} data-card-held={c.hidden ? (c.s.place ? "place" : "started") : undefined} className={`inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap font-bold text-foreground ${className}`}>
      {c.old ? (
        <CatchingUp signal={c.lost} />
      ) : (
        <>
          {c.state === "live" && <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-label="On now" />}
          {c.when(day)}
        </>
      )}
    </b>
  );
}

/** The faces of who picked a side, you ringed: as many as there's room for, and how many more. */
export function PickFaces({ side, size, max }: { side: CardSide; size: number; max: number }) {
  if (!side.faces.length) return null;
  const shown = side.faces.slice(0, side.faces.length > max ? max - 1 : max);
  return (
    <span data-card-pickers={side.x.id} className="flex flex-none items-center gap-[3px]">
      <span className="sr-only">{`Picked by ${side.faces.map((f) => (f.you ? "you" : f.name.split(" ")[0])).join(", ")}`}</span>
      {shown.map((f) => (
        <span key={f.id} aria-hidden className={`rounded-[3px] ${f.you ? "mr-[2px] outline-[1.5px] outline-offset-1 outline-white" : ""}`}>
          <Avatar id={f.id} name={f.name} size={size} />
        </span>
      ))}
      {side.faces.length > shown.length && (
        <span aria-hidden className="type-num text-badge text-white/75">
          +{side.faces.length - shown.length}
        </span>
      )}
    </span>
  );
}

/** A side's colour, its white rule where it's yours, and its half logo, under whatever's written on it. */
export function SideGround({ league, side, size, reach }: { league: string; side: CardSide; size: number; reach: [number, number] }) {
  const { yours, lost, won } = side;
  const x = standing(side.x);
  const state = yours && !lost ? "lit" : lost ? "lost" : "rest";
  return (
    <>
      <span aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: teamWash(x.color, state, yours ? reach[0] : reach[1]) }} />
      {yours && <span aria-hidden data-card-rule className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${won ? "bg-good" : "bg-white"}`} />}
      <HalfLogo league={league} id={x.id} abbr={x.abbreviation} color={x.color} alt={x.alt} state={state} edge="left" size={size} faded={lost} rest={!yours} className="-z-[5]" lettersClass={size > 60 ? "max-[339px]:!w-[31px]" : ""} />
    </>
  );
}

/** A side's score; at a final the winner's stands in full white over a faded one. */
export function Score({ side, old = false, className = "" }: { side: CardSide; old?: boolean; className?: string }) {
  if (side.score === null) return null;
  return (
    <span className={`flex-none pl-1.5 ${STEP} ${old ? OLD : ""}`}>
      {side.won && <span className="sr-only">Won </span>}
      <span data-card-score={side.x.id} className={`type-num text-right leading-none tabular-nums ${side.lost ? "text-white/45" : "text-white"} ${className}`}>
        {side.score}
      </span>
    </span>
  );
}

const NAME = [19, 18, 17, 16, 15, 14, 13, 12];

export function GameCard(p: CardProps & { wide?: boolean }) {
  const { g, wide = false, shield, onOpen, foot } = p;
  const c = useCard(p);
  return (
    <article data-game-card={g.id} data-card-state={c.state} data-card-wide={wide || undefined} className="flex h-full flex-col overflow-hidden rounded-[4px] bg-card">
      <div className="relative">
        <button type="button" data-card-open onClick={onOpen} aria-label={c.said} className="nd-press block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
          <span aria-live="polite" className="flex h-[30px] items-center gap-1.5 px-2.5 text-detail">
            <When c={c} g={g} />
            {!c.hidden && g.network && (
              <span className="min-w-0 flex-1 text-muted-foreground">
                <FitLine sizes={[13, 12, 11, 10]}>{g.network}</FitLine>
              </span>
            )}
          </span>
          <span className={`grid gap-[2px] ${wide ? "grid-cols-2" : "max-[339px]:grid-cols-2"}`}>
            {c.sides.map((side, i) => (
              <span key={side.x.id} data-card-side={side.x.id} data-card-mine={side.yours || undefined} className="relative isolate flex h-[46px] min-w-0 items-center overflow-hidden pl-[34px] pr-2">
                <SideGround league={g.league} side={side} size={56} reach={[100, 78]} />
                <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px]">
                  <span className="block min-w-0 leading-none">
                    <FitLine sizes={NAME} className={`type-caption text-white [text-shadow:0_1px_2px_rgba(0,0,0,.45)] ${side.lost ? "opacity-60" : ""}`}>
                      {side.x.short}
                    </FitLine>
                  </span>
                  {(side.record || side.faces.length > 0) && (
                    <span className="flex h-[17px] min-w-0 items-center gap-2">
                      {side.record && (
                        <span data-card-record className="type-num flex-none whitespace-nowrap text-detail text-white/70 [word-spacing:0.1em]">
                          {side.record}
                        </span>
                      )}
                      <PickFaces side={side} size={16} max={c.begun ? 2 : 3} />
                    </span>
                  )}
                </span>
                <Score side={side} old={c.old} className="text-num" />
                {/* Room for the cover over the score's place: the last side's where they stand side by side, both where they stack. */}
                {c.hidden && <span aria-hidden className={`w-[48px] flex-none ${i ? "" : wide ? "hidden" : "max-[339px]:hidden"}`} />}
              </span>
            ))}
          </span>
        </button>
        {c.hidden && <HeldCover name={`${g.sides[0].short} at ${g.sides[1].short}`} onShow={shield.onShow} className={`absolute bottom-1.5 right-1.5 z-[2] w-[48px] ${wide ? "top-1.5" : "top-9 max-[339px]:top-1.5"}`} />}
      </div>
      {c.hidden && shield.onWatch && <WatchRow onWatch={shield.onWatch} strong={shield.strong} />}
      {foot}
    </article>
  );
}

/** Watch along, at your own moment, on a game whose score waits. */
function WatchRow({ onWatch, strong }: { onWatch: () => void; strong?: boolean }) {
  return (
    <button
      type="button"
      data-card-watch
      onClick={onWatch}
      className={`nd-press flex min-h-11 w-full items-center gap-2 px-2.5 text-body-small font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${strong ? "bg-chyron text-chyron-foreground" : "border-t border-border"}`}
    >
      <Play className="size-3.5 flex-none fill-current" aria-hidden /> Watch along
    </button>
  );
}
