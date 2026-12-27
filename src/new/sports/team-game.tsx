"use client";

import { ChevronRight, Play } from "lucide-react";
import { goingIn, underWay, type TeamRead, type TeamUnder } from "@/lib/sports/team-game";
import { useMatchup, useMatchupGame } from "../data";
import { FitFirst, FitLine } from "../ui/fit-line";
import { OLD, STEP } from "./catching-up";
import { PickFaces, Score, SideGround, useCard, When, type CardProps } from "./game-card";
import { useHideSports } from "./scores";
import { HeldCover } from "./shield";

// Your team's game, in a section of its own over its league's Schedule (docs/design-round/schedule-two-shape.md; the user, 2026-12-26: "Your team can have
// its own section, we could probably have a two column layout for your teams as well with the right column showing useful stats for that upcoming game"):
// the game on the left, and on the right what's worth knowing. Each team's row runs the whole way across, its numbers on its own colour, so a number stands
// over the one it's up against and nothing needs a second key to whose it is. One plain line first ("Jets favored by 3"); the rest is the matchup's own page's,
// a tap away. What it says, by the moment: lib/sports/team-game.ts.
//
// Before it, going in, from the matchup's read (a league's scores hidden, only what isn't a result). While it's on and once it's over, from the game's own. Held
// once it's begun, the right side is the two things there are to do: Watch along, and the cover you hold to show. Its height is the same before its numbers
// are in, so nothing under it moves.

/** The two columns: the game, and what's worth knowing. */
const COLS = "grid grid-cols-2";

/** The right one, a hair's line off the left, so a score never runs into the numbers beside it. */
const PANE = "flex min-w-0 flex-col border-l border-white/10 pl-3 pr-2.5";

export function TeamGame(p: CardProps & { /** Your teams' ids in it. */ yours: string[] }) {
  const { g, shield, onOpen, foot } = p;
  const c = useCard(p);
  const sums = useHideSports(g.league);
  const [a, h] = c.sides;
  const pre = !c.begun;
  const m = useMatchup(g.league, g.id, a.x.id, h.x.id, pre && c.state !== "off");
  const own = useMatchupGame(!pre && !c.hidden ? g.league : null, g.id);
  const waiting = c.hidden || c.state === "off" ? false : pre ? m.isPending : own.isPending;
  const now = (s: typeof a) => ({ ...s.x, score: s.score });
  const read: TeamRead | null = waiting || c.hidden || c.state === "off" ? null : pre ? goingIn(g.league, [a.x, h.x], { line: g.line, m: m.data ?? null, held: sums || c.s.hidden, yours: p.yours[0] ?? null }) : underWay(g.league, [now(a), now(h)], { g: own.data?.game ?? null, over: c.final });
  // A column as wide as its label asks ("Yards" beside "Takeaways"), the same on every row.
  const cols = { gridTemplateColumns: (read?.stats ?? []).map((s) => `minmax(0, ${Math.max(7, s.label.length)}fr)`).join(" ") };
  const many = (read?.stats.length ?? 0) > 5;
  return (
    <article data-game-card={g.id} data-team-game={c.state} data-card-state={c.state} className="flex flex-col overflow-hidden rounded-[4px] bg-card">
      <div className="relative">
        <button type="button" data-card-open onClick={onOpen} aria-label={c.said} className="nd-press block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
          <span className={`${COLS} h-[54px] items-center`}>
            <span aria-live="polite" className="flex min-w-0 flex-col gap-[3px] pl-3 pr-1 leading-tight">
              <When c={c} g={g} day className="text-row" />
              <span className="block min-w-0 text-detail text-muted-foreground">{!c.hidden && g.network ? <FitLine sizes={[13, 12, 11, 10]}>{g.network}</FitLine> : " "}</span>
            </span>
            {!c.hidden && (
              <span className={`${PANE} gap-[3px] leading-tight`}>
                <b data-team-head className={`block min-w-0 text-row font-bold ${STEP} ${c.old ? OLD : ""}`}>
                  {read ? <FitFirst>{read.head ?? ["Going in"]}</FitFirst> : waiting ? <Wait className="h-[15px] w-4/5" /> : null}
                </b>
                <span aria-hidden className="grid h-[16px] items-end gap-x-1.5 font-semibold text-muted-foreground" style={cols}>
                  {read?.stats.map((s) => (
                    <span key={s.label} className="block min-w-0 whitespace-nowrap">
                      <FitLine sizes={[12, 11, 10, 9]}>{s.label}</FitLine>
                    </span>
                  ))}
                </span>
              </span>
            )}
          </span>
          <span className="grid gap-[2px]">
            {c.sides.map((side, i) => (
              <span key={side.x.id} data-card-side={side.x.id} data-card-mine={side.yours || undefined} className={`${COLS} relative isolate h-[74px] items-center overflow-hidden`}>
                <SideGround league={g.league} side={side} size={84} reach={[100, 62]} />
                <span className="flex min-w-0 items-center pl-[50px] pr-2.5 max-[339px]:pl-[42px]">
                  <span className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                    <span className="block min-w-0 leading-none">
                      <FitLine sizes={[24, 22, 20, 19, 18, 17, 16, 15, 14, 13]} two="first" least={13} leading={0.95} className={`type-caption text-white [text-shadow:0_1px_2px_rgba(0,0,0,.45)] ${side.lost ? "opacity-60" : ""}`}>
                        {side.x.short}
                      </FitLine>
                    </span>
                    {(side.record || side.faces.length > 0) && (
                      <span className="flex h-[18px] min-w-0 items-center gap-2">
                        {side.record && (
                          <span data-card-record className="type-num flex-none whitespace-nowrap text-detail text-white/70 [word-spacing:0.1em]">
                            {side.record}
                          </span>
                        )}
                        <PickFaces side={side} size={17} max={c.begun ? 2 : 3} />
                      </span>
                    )}
                  </span>
                  <Score side={side} old={c.old} className="text-num-lead" />
                </span>
                {!c.hidden && (
                  <span data-team-stats={side.x.id} className={`${PANE} h-full justify-center gap-[3px] ${STEP} ${c.old ? OLD : ""}`}>
                    {waiting ? (
                      <>
                        <Wait className="h-[18px] w-full" />
                        <Wait className="h-[13px] w-3/5" />
                      </>
                    ) : (
                      <>
                        {!!read?.stats.length && (
                          <span className="grid gap-x-1.5" style={cols}>
                            {read.stats.map((s) => (
                              <span key={s.label} className="block min-w-0">
                                <span className="sr-only">{`${s.label} `}</span>
                                <span className={`type-num block tabular-nums ${many ? "text-num-row" : "text-num max-[374px]:text-body max-[339px]:text-num-row"} ${s.better === null || s.better === i ? "text-white" : "text-white/55"}`}>{s.shown[i]}</span>
                              </span>
                            ))}
                          </span>
                        )}
                        {read?.under[i].map((u) => (
                          <Under key={u.label} u={u} />
                        ))}
                      </>
                    )}
                  </span>
                )}
              </span>
            ))}
          </span>
          {/* What they did to each other last, and the way to the rest. The same height whatever there is to say. */}
          <span className="flex h-10 items-center gap-2 pl-3 pr-2 text-detail">
            <span data-team-foot className={`min-w-0 flex-1 font-semibold ${STEP} ${c.old ? OLD : ""}`}>
              {read?.foot ? <FitFirst>{read.foot}</FitFirst> : null}
            </span>
            <span className="flex flex-none items-center gap-0.5 font-semibold text-muted-foreground">
              Matchup <ChevronRight className="size-4" aria-hidden />
            </span>
          </span>
        </button>
        {c.hidden && (
          <div className="absolute bottom-[46px] right-1.5 top-1.5 z-[2] flex w-[calc(50%_-_10px)] flex-col gap-1.5">
            {shield.onWatch && (
              <button
                type="button"
                data-card-watch
                onClick={shield.onWatch}
                className={`nd-press inline-flex h-12 flex-none items-center justify-center gap-1.5 rounded-[4px] text-row font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${shield.strong ? "bg-chyron text-chyron-foreground" : "bg-card outline-1 -outline-offset-1 outline-edge"}`}
              >
                <Play className="size-4 fill-current" aria-hidden /> Watch along
              </button>
            )}
            <HeldCover name={`${g.sides[0].short} at ${g.sides[1].short}`} onShow={shield.onShow} say="Hold for the score" className="relative min-h-0 flex-1" />
          </div>
        )}
      </div>
      {foot}
    </article>
  );
}

const Wait = ({ className }: { className: string }) => <span aria-hidden className={`block animate-pulse rounded-[2px] bg-white/10 motion-reduce:animate-none ${className}`} />;

/** "Last 5" and its marks, the latest at the end; "Out" and who. */
function Under({ u }: { u: TeamUnder }) {
  return (
    <span data-team-under={u.label} className="flex min-w-0 items-baseline gap-1.5 text-detail leading-[1.2]">
      <span className="flex-none text-white/60">{u.label}</span>
      {u.marks ? (
        <span className="type-num flex gap-[5px]">
          <span className="sr-only">{u.marks.map((x) => (x === "W" ? "won" : x === "L" ? "lost" : "tied")).join(", ")}</span>
          {u.marks.map((x, i) => (
            <span key={i} aria-hidden className={x === "W" ? "text-white" : "text-white/45"}>
              {x}
            </span>
          ))}
        </span>
      ) : (
        <b className="block min-w-0 flex-1 font-semibold text-white/90">
          <FitFirst>{u.words!}</FitFirst>
        </b>
      )}
    </span>
  );
}
