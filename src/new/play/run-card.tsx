"use client";

// A kind of game already played on a season somebody watches (docs/PLAN-play.md; docs/design-round/play-shape.md): the app's own card
// (board.tsx GameCard), handed Episode 1's game, then 2's, then 3's, as the engine played them (tools/gameplay-bench/preview/what-if.cjs).
// Used by Surprise me (surprise.tsx), a game's Preview (replay.tsx) and the admins' wall (wall.tsx).
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { m, AnimatePresence, useReducedMotion } from "@/new/ui/motion";
import { sportOf } from "@/lib/sports";
import { pictureOf } from "@/lib/game/card-picture";
import { epName } from "@/lib/game/show-words";
import type { GameView } from "../data";
import type { ShowData } from "../screens/show-space";
import { GameCard } from "../show/board";
import { CardPicture, cardPicture } from "../show/card-picture";
import type { PictureSize } from "../show/card-picture-kit";
import { castName } from "../show/moves";
import { Avatar } from "../ui/bars";

export const EASE = [0.16, 1, 0.3, 1] as const;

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
export const outAt = (x: Seat) => (x as Seat & { outAt?: number }).outAt ?? null;
export const first = (n: string) => n.split(" ")[0];
export const isBot = (x: Seat) => x.playerId.startsWith("bot-");
/** What the card's picture is of that week: the game, or the stage of it being played. */
const viewAt = (run: Run, i: number) => run.acts?.[i] ?? run.weeks[i];
/** The same game (or stage) as far as it was played: the scale and the width are its. */
const wholeAt = (run: Run, i: number) => {
  const id = viewAt(run, i).leagueId;
  return viewAt(run, run.weeks.findLastIndex((_, k) => viewAt(run, k).leagueId === id));
};

// ---------- what happened ----------

/** The season's loudest moment, for the couch's own person: they go; whoever they hold goes home with their money; they win the week. */
export interface Loud {
  at: number;
  who: Seat;
  /** Whose moment it is, when it's a castaway's. */
  photo?: string | null;
  words: string;
  sub: string;
}
export function loudOf(run: Run): Loud | null {
  const last = run.weeks.length - 1, end = run.weeks[last], you = end.table.find((x) => x.you);
  if (!you) return null;
  const out = outAt(you);
  if (out !== null && run.weeks.some((g) => g.through === out)) return { at: run.weeks.findIndex((g) => g.through === out), who: you, words: "You're out", sub: `Episode ${out}` };
  const w = end.season?.worth, mine = w?.seats[you.playerId];
  if (w && mine) {
    // The worst night: the one who cost you most, if it's because they went home.
    const falls = mine.map((v, i) => ({ i, d: (i ? mine[i - 1] : 100) - v })).sort((a, b) => b.d - a.d)[0];
    if (falls && falls.d > 0) {
      const held = run.weeks[falls.i].table.find((x) => x.you)?.team ?? [], gone = held.map((id) => ({ id, was: falls.i ? (w.prices[id]?.[falls.i - 1] ?? 0) : 0 })).filter((x) => x.was > 0 && w.prices[x.id]?.[falls.i] === 0).sort((a, b) => b.was - a.was)[0];
      const c = gone ? end.cast.find((k) => k.id === gone.id) : null;
      return { at: falls.i + 1, who: you, photo: c?.photo ?? null, words: c ? `${castName(c, end)}'s gone` : "Down you go", sub: `Down $${Math.round(falls.d)} ${run.days ? "this week" : `in Episode ${run.from + falls.i}`}` };
    }
  }
  // A pick a week: the first of you to miss.
  if (end.plays.kind === "pick" && !w) {
    const miss = [...end.table].sort((a, b) => +!!b.you - +!!a.you).flatMap((x) => {
      const k = ((end.plays.rows[x.playerId] ?? []) as { episode: number; pick?: { id: string; correct: boolean | null } | null }[]).findIndex((r) => r.pick?.correct === false);
      return k < 0 ? [] : [{ x, k, c: end.cast.find((c) => c.id === (end.plays.rows[x.playerId][k] as { pick: { id: string } }).pick.id) }];
    })[0];
    if (miss) return { at: miss.k + 1, who: miss.x, words: miss.x.you ? "You missed" : `${first(miss.x.name)} missed`, sub: miss.c ? `${castName(miss.c, end)} went home` : `Episode ${miss.k + 1}` };
  }
  const match = end.matchups?.last as { result?: string; points?: number; against?: number } | null | undefined;
  if (end.categories && match?.result === "win") return { at: last, who: you, words: "You take it", sub: `${match.points} to ${match.against}` };
  return null;
}

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const stepName = (run: Run, i: number) => (run.days ? DAY[new Date(`${run.days[Math.max(0, i - 1)]}T12:00:00`).getDay()] : `Episode ${run.from - 1 + Math.max(1, i)}`);

// ---------- the season running by ----------

interface Beat {
  at: number;
  cut: boolean;
  loud: boolean;
  ms: number;
}
/** A beat an episode: its points in, then whoever goes; the loudest moment held; the whole inside eight seconds, the first fall inside two. */
function beatsOf(run: Run, loud: Loud | null): Beat[] {
  const last = run.weeks.length - 1, two = run.weeks[last].table.some((x) => outAt(x) !== null) && run.base === "guillotine";
  const each = Math.min(420, Math.max(250, 3200 / last)), out: Beat[] = [{ at: 0, cut: true, loud: false, ms: 420 }];
  for (let at = 1; at <= last; at++) {
    if (two) out.push({ at, cut: false, loud: false, ms: 290 });
    const big = loud?.at === at;
    out.push({ at, cut: true, loud: false, ms: big ? 620 : two ? 300 : each });
    // Held, then cleared before anything else moves.
    if (big) out.push({ at, cut: true, loud: true, ms: 1300 }, { at, cut: true, loud: false, ms: 420 });
  }
  return out;
}
export function useRun(run: Run, on: boolean, /** Its loudest moment held over the card: Play's own. */ big = true) {
  const still = useReducedMotion();
  const loud = useMemo(() => (big ? loudOf(run) : null), [run, big]);
  const beats = useMemo(() => beatsOf(run, loud), [run, loud]);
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
  const b = beats[at];
  return { ...b, loud: b.loud ? loud : null, done: at === end && !b.loud, held, hold: () => setHeld((h) => !h), again };
}

/** The card's own picture (show/card-picture.tsx) at that week, on the season's whole scale; null for a game that has none. */
export function picture(run: Run, at: number, show: ShowData, falling = false, size: PictureSize = "full"): ReactNode {
  const whole = pictureOf(wholeAt(run, at));
  if (!whole) return null;
  const g = viewAt(run, at);
  const p = pictureOf(g);
  return <CardPicture g={g} p={p?.kind === whole.kind ? p : whole} i={p?.kind === whole.kind ? undefined : 0} whole={whole} size={size} moving falling={falling} ep={(n) => epName(show.words, n, "short")} nameOf={(k) => (sportOf("basketball/nba") as unknown as { stat?: (k: string) => { label?: string } | undefined } | null)?.stat?.(k)?.label ?? k} />;
}

/** On Play the card lies on the show's picture: see-through, its name at size, and nothing under the picture. */
const OVER_ART = "[&_[data-game-card]>div]:hidden [&_[data-game-card]]:bg-[rgba(18,24,36,.82)] [&_[data-game-card]]:outline-white/10 [&_[data-launch-name]]:type-tab [&_[data-launch-name]]:[font-size:24px]";

/**
 * The app's own card, a week further on each beat; its name is where the season has got to. A tap stops it on that week. `as`: exactly
 * what the Games tab draws, `few` where someone has a few games or `many`, with its people where it has no picture (the wall); left
 * out, on Play.
 */
export function RunCard({ run, show, r, as, className = "" }: { run: Run; show: ShowData; r: ReturnType<typeof useRun>; as?: "few" | "many"; className?: string }) {
  // The card's own words wait for the blade. What it asks of you isn't asked of anyone here: nobody set these lineups. (A week by
  // categories is settled at its end: until then the card says only the day.)
  const shown = run.weeks[r.at], g = { ...shown, lineup: null, pick: null, sheet: null, plays: { ...shown.plays, next: null } } as GameView;
  // The tab's own choice of picture, as it is while the game's still going.
  const shot = as ? cardPicture({ ...wholeAt(run, r.at), over: false, archived: false } as GameView, { closed: true, tall: as === "few" }) : null;
  const size = as ? shot?.size : "full";
  const act = run.acts?.[r.at];
  const quiet = !r.at || !r.cut || (!!run.days && r.at < run.weeks.length - 1);
  return (
    <div data-run-card={r.at} className={`relative ${quiet ? "[&_[data-card-goal]]:invisible [&_[data-card-goal]]:truncate [&_[data-place-chip]]:invisible" : ""} ${as ? "" : OVER_ART} ${className}`}>
      <div inert>
        <GameCard key={run.key} show={show} g={g} name={stepName(run, r.at)} among={act ? [act] : null} faces={size === "rest"} picture={size ? <div className={`pt-3 transition-opacity duration-200 ${r.loud ? "opacity-25" : ""}`}>{picture(run, r.at, show, !r.cut, size)}</div> : null} open={() => {}} />
      </div>
      <button type="button" data-hold={r.held || undefined} aria-label={r.done ? "Play it again" : r.held ? "Carry on" : "Stop here"} onClick={r.done ? r.again : r.hold} className="absolute inset-0" />
      <AnimatePresence>
        {r.loud && (
          <m.div key="loud" data-loud={r.loud.words} initial={{ opacity: 0, scale: 1.25 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.24, ease: EASE }} className="pointer-events-none absolute inset-x-0 top-1/2 grid -translate-y-1/2 place-items-center gap-3 text-center">
            {r.loud.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- the season's own photo of them
              <img src={r.loud.photo} alt="" className="h-[124px] w-[104px] rounded-[4px] object-cover object-top shadow-[0_18px_50px_rgba(0,0,0,.6)] grayscale" />
            ) : (
              <span className="block overflow-hidden rounded-[4px] shadow-[0_0_0_5px_#fff,0_18px_50px_rgba(0,0,0,.6)]">
                <Avatar id={r.loud.who.userId ?? r.loud.who.playerId} name={r.loud.who.name} size={104} />
              </span>
            )}
            <span>
              <b className="type-title block [text-shadow:0_6px_30px_rgba(0,0,0,.7)]" style={{ fontSize: 50, lineHeight: 0.88 }}>
                {r.loud.words}
              </b>
              <b className="type-tab mt-1.5 block" style={{ fontSize: 24 }}>
                {r.loud.sub}
              </b>
            </span>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
