"use client";

import { recordWords, teamWash } from "./team-field";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Eye, Pause, Play, X as Cross } from "lucide-react";
import type { CallPick } from "@/lib/sports/fan-call";
import { useLiveNow, type WeekGame } from "../data";
import { Avatar } from "../ui/bars";
import { toast } from "../ui/toast";
import { TeamMark } from "./parts";
import { periodOf } from "./scorebug";
import { clockOf, dayOf, noteSeen, useGameScore, useHideSportsKnown } from "./scores";
import { Plates } from "../show/people-look";
import type { Picker } from "./week-picks";
import { lineByName } from "@/lib/sports/week-pick";
import { HeldCover } from "./shield";

// The game card (docs/design-round/casual-r1-spec.md "The game card"; docs/PLAN-sport-show.md slice 1), redesigned in
// docs/PLAN-sports-polish.md step 1 (docs/design-round/sports-polish-card-journey.md): the row is the button. Two rows, a side
// each (its mark, name and record, the couch's fans under the name) and one slot on the right that holds the side's number: before
// kickoff the couch's calls on it (faces and a count) and a ring, after kickoff its score. Before kickoff a tap on a row is your
// call (the couch's one-game Pick'em: POST /api/sports/call; solo, your own); the same tap takes it back, the other row switches.
// Your row sits on a lighter plate with its ring filled; live and final keep a dot by your side's score, ✓ or ✗ once it's final.
// What a tap did is said in the top line for a moment, in place of the time; nothing on the page moves. A game held from you (scores
// hidden, watching it as if live, behind on your own clock, or a final you haven't seen: scores.tsx useGameScore) says only that, with
// an eye in its top line: the card and the eye open the same sheet (Watch along, or Show the score; BACKLOG 306). Calls stay, since
// they aren't results.

export type Fan = { id: string; name: string };

/** A call's state on a card: every pick on the couch (or yours alone, solo) and, once final, the winner. */
export type CardCall = { picks: CallPick[]; winner: string | null };

/** How long the top line says what a tap did before it shows the time again. */
const SAY_MS = { first: 4000, other: 2200 } as const;

export function GameCard({
  g,
  now,
  meId,
  call,
  fans,
  onCall,
  onOpen,
  solo = false,
  sheet = null,
  pickers = null,
  shield = null,
}: {
  g: WeekGame;
  now: number;
  meId: string;
  call: CardCall | null;
  /** Who on the couch follows each side (away, home); none solo. */
  fans: [Fan[], Fan[]];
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
  // A tap shows at once; the read catches up (and a refusal puts it back).
  const [pending, setPending] = useState<{ side: string | null } | null>(null);
  // What the last tap did, said in the top line for a moment (docs/design-round/sports-polish-card-journey.md, Copy).
  const [said, setSaid] = useState<string | null>(null);
  const sayTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(sayTimer.current), []);
  const say = (text: string, ms: number) => {
    clearTimeout(sayTimer.current);
    setSaid(text);
    sayTimer.current = setTimeout(() => setSaid(null), ms);
  };
  const picks = call?.picks ?? [];
  const mine = pending ? pending.side : (picks.find((p) => p.userId === meId)?.side ?? null);
  const shownPicks = pending ? [...picks.filter((p) => p.userId !== meId), ...(pending.side ? [{ userId: meId, name: "You", side: pending.side }] : [])] : picks;
  const canCall = !!onCall && !begun;
  const tap = async (side: string) => {
    if (!onCall || !canCall || pending) return;
    const was = mine;
    const next = was === side ? null : side;
    const team = g.sides.find((x) => x.id === side);
    setPending({ side: next });
    try {
      const done = await onCall(next);
      if (typeof done === "string") say(done, SAY_MS.first);
      else if (next === null) say("Call taken back", SAY_MS.other);
      else if (was) say(`Switched to the ${team?.short ?? "other side"}`, SAY_MS.other);
      else say(solo ? "Your call · saved" : "Your call · the couch sees it", SAY_MS.first);
    } catch (e) {
      const why = (e as Error).message || "";
      if (why === "busy") return;
      if (/start|kickoff|closed|lock/i.test(why)) say(sheet ? "Picks closed at kickoff" : "Calls closed at kickoff", SAY_MS.first);
      else toast(sheet ? "Your pick didn't go through. Try again." : "Your call didn't go through. Try again.", { quiet: true });
    } finally {
      setPending(null);
    }
  };
  const scoreOf = (i: number) => (situation ? (situation.scores[g.sides[i].id] ?? g.sides[i].score ?? 0) : (g.sides[i].score ?? 0));
  const clock = situation ? { period: situation.period, display: situation.clock, detail: situation.detail, half: situation.half } : g.clock;
  const period = periodOf(g.league, clock?.period ?? null, !!clock?.half, clock?.detail ?? null);
  const winner = call?.winner ?? (final ? (g.sides.find((x) => x.winner)?.id ?? null) : null);

  let top: React.ReactNode;
  if (said)
    top = (
      <span data-card-said className="font-semibold text-foreground">
        {said}
      </span>
    );
  else if (hidden && shield)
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
  const label = (i: number) => {
    const x = g.sides[i];
    if (sheet) return mine === x.id ? `Your pick in ${sheet}: the ${x.short}. Tap to take it back.` : `Pick the ${x.short} in ${sheet}.`;
    const n = counts[i].length - (mine === x.id ? 1 : 0);
    const others = solo || !n ? "" : ` ${n} on the couch ${n === 1 ? "has" : "have"} too.`;
    return mine === x.id ? `Your call: the ${x.short}.${others} Tap to take it back.` : `Call the ${x.short}.${solo || !counts[i].length ? "" : ` ${counts[i].length} on the couch called them.`}`;
  };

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
      <div className="relative">
      {hidden && shield && <HeldCover name={`${g.sides[0].short} at ${g.sides[1].short}`} onShow={shield.onShow} className="absolute bottom-1.5 right-0 top-1.5 z-[2] w-[58px]" />}
      {g.sides.map((x, i) => {
        const lost = final && !hidden && x.winner === false;
        const yours = mine === x.id;
        const fansHere = fans[i] ?? [];
        const body = (
          <>
            <TeamMark abbr={x.abbreviation} color={x.color} size="md" team={`team:${g.league}:${x.id}`} />
            <div className="min-w-0 py-1">
              <div className="flex items-baseline gap-[7px]">
                <span className={`type-caption truncate text-[20px] leading-tight ${lost ? "text-muted-foreground" : ""} ${final && !hidden && x.winner ? "font-extrabold" : ""}`}>{x.short}</span>
                {!hidden && !s.hidden && x.record && <span data-card-record className="type-num text-detail text-muted-foreground">{recordWords(x.record, g.league)}</span>}
              </div>
              {fansHere.length > 0 && (
                <div data-card-fans className="mt-[3px] flex flex-wrap gap-x-2 gap-y-1">
                  {fansHere.slice(0, 3).map((f) => (
                    <span key={f.id} className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground">
                      <Avatar id={f.id} name={f.name} size={18} />
                      {f.id === meId ? "You" : f.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {!begun && onCall ? (
              <CallSlot callers={counts[i]} yours={yours} solo={solo || !!sheet} quiet={!!sheet} meId={meId} />
            ) : begun && !hidden ? (
              <span data-card-score={x.id} className="flex items-center justify-end gap-2">
                {(pickers?.get(x.id)?.length ?? 0) > 0 ? (
                  <span data-card-pickers={x.id} className="flex max-w-[112px]">
                    <Plates owners={pickers!.get(x.id)!} room={112} max={2} />
                  </span>
                ) : (
                  mine === x.id && !final && <i data-card-mine className="size-1.5 rounded-full bg-foreground" aria-label="Your call" />
                )}
                {mine === x.id && final && winner && (winner === x.id ? <Check data-card-result="right" className="size-4 stroke-[3] text-good" aria-label="Your call: right" /> : <Cross data-card-result="wrong" className="size-4 stroke-[3] text-muted-foreground" aria-label="Your call: wrong" />)}
                <span className={`type-num min-w-[34px] text-right text-[28px] leading-none tabular-nums ${lost ? "text-muted-foreground" : ""}`}>{scoreOf(i)}</span>
              </span>
            ) : (
              // Held: no score, but picks aren't results, so who picked it still shows.
              <span className="flex justify-end">
                {(pickers?.get(x.id)?.length ?? 0) > 0 ? (
                  <span data-card-pickers={x.id} className="flex max-w-[112px]">
                    <Plates owners={pickers!.get(x.id)!} room={112} max={2} />
                  </span>
                ) : (
                  mine === x.id && <i data-card-mine className="size-1.5 rounded-full bg-foreground" aria-label="Your call" />
                )}
              </span>
            )}
          </>
        );
        const grid = "relative grid min-h-[54px] grid-cols-[40px_1fr_auto] items-center gap-x-2.5";
        return (
          <div key={x.id} className={i ? "border-t border-border" : ""}>
            {!begun && onCall ? (
              <button
                type="button"
                data-card-side={x.id}
                data-card-pill={x.short}
                aria-pressed={yours}
                aria-label={label(i)}
                disabled={!!pending && pending.side !== null && !yours}
                onClick={() => void tap(x.id)}
                className={`nd-press ${grid} isolate -mx-1.5 w-[calc(100%+12px)] rounded-[3px] px-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground`}
              >
                {/* Your side: its team's colour comes up under the row with yours' white rule on top (Prime Time), fading in (opacity only),
                    under the row's content (the row is its own stacking context). At rest, the team's deep wash. */}
                <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-[2px]" style={{ background: teamWash(x.color, "rest") }} />
                <span aria-hidden className={`pointer-events-none absolute inset-0 -z-10 rounded-[2px] shadow-[inset_0_2px_0_var(--foreground)] transition-opacity duration-200 ease-out motion-reduce:transition-none ${yours ? "opacity-100" : "opacity-0"}`} style={{ background: teamWash(x.color, "lit", 92) }} />
                {body}
              </button>
            ) : (
              <div className={`${grid} isolate -mx-1.5 w-[calc(100%+12px)] px-1.5`}>
                <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 rounded-[2px]" style={{ background: teamWash(x.color, lost ? "lost" : "rest") }} />
                {body}
              </div>
            )}
          </div>
        );
      })}
      </div>
    </article>
  );
}

/**
 * A side's slot before kickoff: the couch's calls on it (up to three faces, yours first, and the count) and a ring, filled when
 * it's your call. Nobody's called it: "Call" beside the empty ring. Fixed width, so a call never moves the card or the page.
 */
function CallSlot({ callers, yours, solo, quiet = false, meId }: { callers: CallPick[]; yours: boolean; solo: boolean; quiet?: boolean; meId: string }) {
  const shown = [...callers.filter((p) => p.userId === meId), ...callers.filter((p) => p.userId !== meId)].slice(0, 3);
  return (
    <span data-card-slot={callers.length} className="relative z-[1] flex w-[96px] items-center justify-end gap-2">
      {!solo && callers.length > 0 ? (
        <>
          <span className="flex">
            {shown.map((p) => (
              <span key={p.userId} className="roll-in -ml-1.5 rounded-full ring-2 ring-card first:ml-0">
                <Avatar id={p.userId} name={p.name} size={20} />
              </span>
            ))}
          </span>
          <span key={callers.length} className="count-roll type-num min-w-[14px] text-right text-[17px] leading-none tabular-nums">
            {callers.length}
          </span>
        </>
      ) : (
        // In your week's Pick'em, the ring alone: "Call" on every card read as a call due on each game (the user, 2026-12-06).
        !yours && !quiet && <span className="text-detail font-semibold text-muted-foreground">Call</span>
      )}
      <span aria-hidden className={`grid size-[22px] flex-none place-items-center rounded-full border-2 transition-colors duration-200 motion-reduce:transition-none ${yours ? "border-foreground" : "border-edge"}`}>
        <span className={`size-[10px] rounded-full bg-foreground transition-[transform,opacity] duration-200 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none ${yours ? "scale-100 opacity-100" : "scale-0 opacity-0"}`} />
      </span>
    </span>
  );
}
