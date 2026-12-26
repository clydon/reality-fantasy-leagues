"use client";

// A kind of game already played on a season somebody watches (docs/PLAN-play.md; docs/design-round/play-shape.md): the app's own card
// (board.tsx GameCard), handed Episode 1's game, then 2's, then 3's, as the engine played them (tools/gameplay-bench/preview/what-if.cjs).
// Used by the admins' wall (wall.tsx) and a game's Preview (replay.tsx).
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/new/ui/motion";
import { sportOf } from "@/lib/sports";
import { pictureOf } from "@/lib/game/card-picture";
import { epName } from "@/lib/game/show-words";
import type { GameView } from "../data";
import type { ShowData } from "../screens/show-space";
import { GameCard } from "../show/board";
import { CardPicture, cardPicture } from "../show/card-picture";
import type { PictureSize } from "../show/card-picture-kit";

export interface Run {
  key: string;
  base: string;
  name: string;
  label: string;
  /** What you do and what decides it (start-gallery's `line`). */
  line?: string | null;
  plain?: string | null;
  /** The season; null for a sport's week. */
  seasonId: string | null;
  /** The first episode it played, and the last. */
  from: number;
  through: number;
  ended?: number | null;
  /** Computer players beside the couch. */
  bots?: number;
  days?: string[];
  weeks: GameView[];
  /** A game in stages: the stage being played each week, whose picture is the card's. */
  acts?: (GameView | null)[];
  ms: number;
}
export type Seat = GameView["table"][number];
const outAt = (x: Seat) => (x as Seat & { outAt?: number }).outAt ?? null;
export const first = (n: string) => n.split(" ")[0];
export const isBot = (x: Seat) => x.playerId.startsWith("bot-");
/** What the card's picture is of that week: the game, or the stage of it being played. */
const viewAt = (run: Run, i: number) => run.acts?.[i] ?? run.weeks[i];
/** The same game (or stage) as far as it was played: the scale and the width are its. */
const wholeAt = (run: Run, i: number) => {
  const id = viewAt(run, i).leagueId;
  return viewAt(run, run.weeks.findLastIndex((_, k) => viewAt(run, k).leagueId === id));
};

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const stepName = (run: Run, i: number) => (run.days ? DAY[new Date(`${run.days[Math.max(0, i - 1)]}T12:00:00`).getDay()] : `Episode ${run.from - 1 + Math.max(1, i)}`);

// ---------- the season running by ----------

interface Beat {
  at: number;
  cut: boolean;
  ms: number;
}
/** A beat an episode: its points in, then whoever goes; the whole inside eight seconds, the first fall inside two. */
function beatsOf(run: Run): Beat[] {
  const last = run.weeks.length - 1, two = run.base === "guillotine" && run.weeks[last].table.some((x) => outAt(x) !== null);
  const each = Math.min(420, Math.max(250, 3200 / last)), out: Beat[] = [{ at: 0, cut: true, ms: 420 }];
  for (let at = 1; at <= last; at++) {
    if (two) out.push({ at, cut: false, ms: 290 });
    out.push({ at, cut: true, ms: two ? 300 : each });
  }
  return out;
}
export function useRun(run: Run, on: boolean) {
  const still = useReducedMotion();
  const beats = useMemo(() => beatsOf(run), [run]);
  const end = beats.length - 1;
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  // The faces first: nobody falls before you can see who it is.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!on) return;
    let live = true;
    void Promise.race([Promise.all([...document.images].map((x) => x.decode().catch(() => {}))), new Promise((f) => setTimeout(f, 1500))]).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [on]);
  const at = still ? end : i;
  useEffect(() => {
    if (still || !on || !ready || held || i >= end) return;
    const id = setTimeout(() => setI((x) => Math.min(end, x + 1)), beats[i].ms);
    return () => clearTimeout(id);
  }, [i, end, on, still, held, ready, beats]);
  const again = useCallback(() => (setHeld(false), setI(0)), []);
  return { ...beats[at], done: at === end, held, hold: () => setHeld((h) => !h), again };
}

/** The card's own picture (show/card-picture.tsx) at that week, on the season's whole scale; null for a game that has none. */
function picture(run: Run, at: number, show: ShowData, falling = false, size: PictureSize = "full"): ReactNode {
  const whole = pictureOf(wholeAt(run, at));
  if (!whole) return null;
  const g = viewAt(run, at);
  const p = pictureOf(g);
  return <CardPicture g={g} p={p?.kind === whole.kind ? p : whole} i={p?.kind === whole.kind ? undefined : 0} whole={whole} size={size} moving falling={falling} ep={(n) => epName(show.words, n, "short")} nameOf={(k) => (sportOf("basketball/nba") as unknown as { stat?: (k: string) => { label?: string } | undefined } | null)?.stat?.(k)?.label ?? k} />;
}

/**
 * The app's own card, a week further on each beat; its name is where the season has got to. A tap stops it on that week. `as`: exactly
 * what the Games tab draws, `few` where someone has a few games or `many`, with its people where it has no picture.
 */
export function RunCard({ run, show, r, as, className = "" }: { run: Run; show: ShowData; r: ReturnType<typeof useRun>; as: "few" | "many"; className?: string }) {
  // The card's own words wait for the blade. What it asks of you isn't asked of anyone here: nobody set these lineups. (A week by
  // categories is settled at its end: until then the card says only the day.)
  const shown = run.weeks[r.at], g = { ...shown, lineup: null, pick: null, sheet: null, plays: { ...shown.plays, next: null } } as GameView;
  // The tab's own choice of picture, as it is while the game's still going.
  const shot = cardPicture({ ...wholeAt(run, r.at), over: false, archived: false } as GameView, { closed: true, tall: as === "few" });
  const size = shot?.size;
  const act = run.acts?.[r.at];
  const quiet = !r.at || !r.cut || (!!run.days && r.at < run.weeks.length - 1);
  return (
    <div data-run-card={r.at} className={`relative ${quiet ? "[&_[data-card-goal]]:invisible [&_[data-card-goal]]:truncate [&_[data-place-chip]]:invisible" : ""} ${className}`}>
      <div inert>
        <GameCard key={run.key} show={show} g={g} name={stepName(run, r.at)} among={act ? [act] : null} faces={size === "rest"} picture={size ? <div className="pt-3">{picture(run, r.at, show, !r.cut, size)}</div> : null} open={() => {}} />
      </div>
      <button type="button" data-hold={r.held || undefined} aria-label={r.done ? "Play it again" : r.held ? "Carry on" : "Stop here"} onClick={r.done ? r.again : r.hold} className="absolute inset-0" />
    </div>
  );
}
