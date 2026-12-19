"use client";

import { recordWords, teamWash } from "./team-field";
import { HalfLogo } from "./team-half";
import { useEffect } from "react";
import { Check, ChevronRight, Eye, Pause, Play } from "lucide-react";
import type { CallPick } from "@/lib/sports/fan-call";
import { useLiveNow, type WeekGame } from "../data";
import { Avatar } from "../ui/bars";
import { periodOf } from "./scorebug";
import { clockOf, dayOf, noteSeen, useGameScore, useHideSportsKnown } from "./scores";
import type { Picker } from "./week-picks";
import { lineByName } from "@/lib/sports/week-pick";
import { HeldCover } from "./shield";

// The game card (docs/design-round/casual-r1-spec.md "The game card"; docs/PLAN-sports-polish.md step 1), redrawn in the general
// redesign's piece 2 (docs/design-round/piece2-intent.md, section 5): the whole card opens the game's own screen and nothing on it
// picks (a tap meant to open picked, and a follower's face beside a filled radio read as a pick). Two rows, a side each: the team's
// colour from the row's leading edge with its logo half there (team-half.tsx), its name and record, and the faces and first names of
// who picked it (calls as they're made; a week's Pick'em as made since 2026-12-19), you first and ringed; once it's on, its score.
// Your side is lit with the white rule (green once it came true); a loser of a final fades. A game held from you (scores hidden,
// watching it as if live, behind on your own clock, or a final you haven't seen: scores.tsx useGameScore) says only that, with an eye in
// its top line, under its held cover; picks stay, since they aren't results. Watch along and the cover sit beside the open button.

export type Fan = { id: string; name: string };

/** A call's state on a card: every pick on the couch (or yours alone, solo) and, once final, the winner. */
export type CardCall = { picks: CallPick[]; winner: string | null };

export function GameCard({
  g,
  now,
  meId,
  call,
  onOpen,
  sheet = null,
  pickers = null,
  shield = null,
}: {
  g: WeekGame;
  now: number;
  meId: string;
  call: CardCall | null;
  /** Who on the couch follows each side: no longer drawn (a face on a card means a pick: piece 2, choice A); kept for callers. */
  fans?: [Fan[], Fan[]];
  /** Make, change or take back your call (null: take it back); none where no call can be made. What it resolves to, when it's words,
   *  is what the top line says after. */
  onCall: ((side: string | null) => Promise<unknown>) | null;
  /** Its top line opens the game's sheet (where to watch, the line, Start a game on it; Watch along while it's on). */
  onOpen?: () => void;
  /** No couch: your own call, no faces or counts. */
  solo?: boolean;
  /** Your week's Pick'em that holds this game ("Pick'em · Week 13"): the card is your pick there, no faces, counts or "Call" (one
   *  sheet for the week: sports/week-picks.ts). */
  sheet?: string | null;
  /** Once it's started, who on the couch picked each side in that sheet (each game's picks show at its kickoff), by side: their
   *  nameplates beside its score ("me and Riley split": the user, 2026-12-06). */
  pickers?: Map<string, Picker[]> | null;
  /** The spoiler shield's held card (direction B, docs/design-round/spoiler-shield-journey.md; not on a page yet): a held game's
   *  scores sit under one cover you hold to show, and its top line carries Watch along (yellow when `strong`: your team's game on now). */
  shield?: { onShow: () => void; onWatch?: () => void; strong?: boolean } | null;
}) {
  const s = useGameScore(g);
  const begun = g.state !== "pre" || (!!g.at && Date.parse(g.at) <= now);
  const final = g.state === "post" || g.final;
  const live = begun && !final;
  const open = s.open && !s.recording;
  const hidden = begun && !open;
  const on = useLiveNow(g.league, g.id, live && open).data;
  // Its live score on screen is seeing it: its final shows when it ends, this visit and the next (the hub's strip does the same).
  const known = useHideSportsKnown();
  useEffect(() => {
    if (known && live && open) noteSeen(g.id);
  }, [known, live, open, g.id]);
  const situation = on && on.status === "in" ? on : null;
  // Picks are read, never made here (piece 2: the card opens the game; its screen and the week's sheet pick).
  const picks = call?.picks ?? [];
  const mine = picks.find((p) => p.userId === meId)?.side ?? null;
  const shownPicks = picks;
  const scoreOf = (i: number) => (situation ? (situation.scores[g.sides[i].id] ?? g.sides[i].score ?? 0) : (g.sides[i].score ?? 0));
  const clock = situation ? { period: situation.period, display: situation.clock, detail: situation.detail, half: situation.half } : g.clock;
  const period = periodOf(g.league, clock?.period ?? null, !!clock?.half, clock?.detail ?? null);
  const winner = call?.winner ?? (final ? (g.sides.find((x) => x.winner)?.id ?? null) : null);

  let top: React.ReactNode;
  if (hidden && shield)
    top = live ? (
      <span data-card-held="on" className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <i className="size-2 flex-none rounded-full bg-live" aria-hidden />
        On now
      </span>
    ) : (
      <b data-card-held="unseen" className="font-semibold text-foreground">
        {final ? "Final · not seen" : s.when}
      </b>
    );
  else if (hidden)
    top = (
      <>
        {s.unseen || s.place ? (
          <span data-card-held={s.place ? "place" : "unseen"} className="inline-flex items-center gap-1.5">
            {s.place && <Pause className="size-3.5 flex-none text-foreground" strokeWidth={3} aria-hidden />}
            <b className="font-semibold text-foreground">{s.when}</b>
          </span>
        ) : (
          <span>
            <b className="font-semibold text-foreground">{s.recording ? "Watching" : "Started"} {g.at ? clockOf(g.at) : ""}</b>
            {g.at ? ` · ${dayOf(g.at, now)}` : ""}
          </span>
        )}
        {/* The eye says the score's held; it's part of the top line, so a tap on it opens the same sheet. */}
        <span data-card-eye className="grid size-8 flex-none place-items-center rounded-[4px] text-foreground outline-[1.5px] -outline-offset-[1.5px] outline-edge" aria-label="Score held">
          <Eye className="size-4" aria-hidden />
        </span>
      </>
    );
  else if (live)
    top = (
      <>
        <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
          <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
          LIVE · {period.short}
          {clock?.display && !clock.half ? ` ${clock.display}` : ""}
        </span>
        {situation?.down && <span>{situation.down}</span>}
      </>
    );
  else if (final)
    top = (
      <>
        <span>
          <b className="font-semibold text-foreground">Final</b>
          {g.at ? ` · ${dayOf(g.at, now)}` : ""}
        </span>
        {g.network && <span>{g.network}</span>}
      </>
    );
  else
    top = (
      <>
        <span>
          <b data-card-when={g.tbd ? "tbd" : undefined} className="font-semibold text-foreground">{g.at ? (g.tbd ? `${dayOf(g.at, now)} · TBD` : `${dayOf(g.at, now)} ${clockOf(g.at)}`) : "Time to be set"}</b>
          {g.network ? ` · ${g.network}` : ""}
        </span>
        {/* The favorite by its own name ("Eagles by 2.5"), as the Who wins form says it, not the book's code ("PHI by 2.5"). */}
        {g.line && <span>{lineByName(g)}</span>}
      </>
    );

  const counts = g.sides.map((x) => shownPicks.filter((p) => p.side === x.id));
  const total = counts[0].length + counts[1].length;
  return (
    <article
      data-game-card={g.id}
      data-card-state={hidden ? "hidden" : live ? "live" : final ? "final" : "pre"}
      data-card-split={total ? `${counts[0].length}-${counts[1].length}` : undefined}
      className="relative overflow-hidden rounded-[4px] bg-card px-3 pb-2 pt-2.5"
    >
      {onOpen && hidden && shield?.onWatch ? (
        <div className="-mx-1 -mt-1.5 mb-0.5 flex min-h-11 items-center gap-2">
          <button type="button" data-card-open onClick={onOpen} aria-label={`${g.sides[0].short} at ${g.sides[1].short}: the game, its score held`} className="nd-press flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-[3px] px-1 text-left text-detail text-muted-foreground">
            <span aria-live="polite" className="min-w-0 flex-1 truncate">
              {top}
            </span>
            <ChevronRight className="size-4 flex-none" aria-hidden />
          </button>
          <button
            type="button"
            data-card-watch
            onClick={shield.onWatch}
            className={`nd-press inline-flex h-10 flex-none items-center gap-1.5 rounded-[4px] px-3 text-body-small font-extrabold ${shield.strong ? "bg-chyron text-chyron-foreground" : "outline-1 -outline-offset-1 outline-edge"}`}
          >
            <Play className="size-3.5 fill-current" aria-hidden /> Watch along
          </button>
        </div>
      ) : onOpen ? (
        <button type="button" data-card-open onClick={onOpen} aria-label={`${g.sides[0].short} at ${g.sides[1].short}: the game${hidden ? ", its score held" : ""}`} className="nd-press -mx-1 -mt-1.5 mb-0.5 flex min-h-11 w-[calc(100%+8px)] items-center justify-between gap-2 rounded-[3px] px-1 text-left text-detail text-muted-foreground">
          <span aria-live="polite" className="flex min-w-0 flex-1 items-center justify-between gap-2">
            {top}
          </span>
          <ChevronRight className="size-4 flex-none" aria-hidden />
        </button>
      ) : (
        <div aria-live="polite" className="mb-1.5 flex min-h-6 items-baseline justify-between gap-2 text-detail text-muted-foreground">
          {top}
        </div>
      )}
      {/* The card's body is one button that opens the game (the user's cold read, piece 2: a tap meant to open picked). Nothing on
          it picks: picks are made on the game's own screen, or all at once on the week's Pick'em. Watch along and the held cover sit
          beside it, never inside. */}
      <div className="relative">
        {hidden && shield && <HeldCover name={`${g.sides[0].short} at ${g.sides[1].short}`} onShow={shield.onShow} className="absolute bottom-1.5 right-0 top-1.5 z-[2] w-[58px]" />}
        <Wrap onOpen={onOpen} label={`${g.sides[0].short} at ${g.sides[1].short}: the game${hidden ? ", its score held" : ""}`}>
          {g.sides.map((x, i) => {
            const lost = final && !hidden && x.winner === false;
            const yours = mine === x.id;
            // Who picked this side: everyone's as they're made (calls are public; a sheet's show as made since 2026-12-19), you first.
            const faces: Picker[] = sheet ? (pickers?.get(x.id) ?? []) : counts[i].map((c) => ({ id: c.userId, name: c.userId === meId ? "You" : c.name, you: c.userId === meId }));
            const others = faces.filter((f) => !f.you);
            const shown = [...faces.filter((f) => f.you), ...others];
            return (
              <div key={x.id} data-card-side={x.id} data-card-mine={yours || undefined} className={`relative isolate grid min-h-[58px] grid-cols-[34px_1fr_auto] items-center gap-x-2.5 overflow-hidden ${i ? "mt-px" : ""} -mx-3 px-3`}>
                {/* The team's colour from the row's leading edge, its logo half there and fading into it (team-half.tsx); yours lit with
                    the white rule along its top, a loser of a final faded (the user, 2026-12-19). */}
                <span aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ background: teamWash(x.color, yours && !lost ? "lit" : lost ? "lost" : "rest", yours ? 92 : 70) }} />
                {yours && <span aria-hidden data-card-rule className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${final && !hidden && winner === x.id ? "bg-good" : "bg-white"}`} />}
                <HalfLogo league={g.league} id={x.id} abbr={x.abbreviation} edge="left" size={72} faded={lost} className="-z-[5]" />
                <span aria-hidden />
                <div className="min-w-0 py-1.5">
                  <div className="flex items-baseline gap-[7px]">
                    <span className={`type-caption truncate text-[20px] leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,.45)] ${lost ? "opacity-60" : ""}`}>{x.short}</span>
                    {final && !hidden && winner === x.id && <Check className="size-4 flex-none stroke-[3.5] text-white" aria-label="Won" />}
                    {!hidden && !s.hidden && x.record && <span data-card-record className="type-num text-detail text-white/70">{recordWords(x.record, g.league)}</span>}
                  </div>
                  {shown.length > 0 && (
                    <div data-card-pickers={x.id} className="mt-[3px] flex min-w-0 items-center gap-1.5 text-[12.5px] text-white/80">
                      <span className="flex flex-none gap-0.5">
                        {shown.slice(0, 3).map((f) => (
                          <span key={f.id} className={`rounded-[3px] ${f.you ? "outline-[1.5px] outline-offset-1 outline-white" : ""}`}>
                            <Avatar id={f.id} name={f.name} size={18} />
                          </span>
                        ))}
                      </span>
                      <span className="min-w-0 truncate">
                        {shown.slice(0, 2).map((f) => (f.you ? "You" : f.name.split(" ")[0])).join(" · ")}
                        {shown.length > 2 ? ` +${shown.length - 2}` : ""}
                      </span>
                    </div>
                  )}
                </div>
                {begun && !hidden ? (
                  <span data-card-score={x.id} className={`type-num min-w-[34px] text-right text-[28px] leading-none tabular-nums ${lost ? "text-white/45" : "text-white"}`}>{scoreOf(i)}</span>
                ) : (
                  <span />
                )}
              </div>
            );
          })}
        </Wrap>
      </div>
    </article>
  );
}

/** The card's rows: one button that opens the game, or a plain block where the card doesn't open. */
function Wrap({ onOpen, label, children }: { onOpen?: () => void; label: string; children: React.ReactNode }) {
  if (!onOpen) return <div>{children}</div>;
  return (
    <button type="button" data-card-body onClick={onOpen} aria-label={label} className="nd-press block w-full text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
      {children}
    </button>
  );
}

