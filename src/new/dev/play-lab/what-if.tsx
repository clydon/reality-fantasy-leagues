"use client";

// Play's lab (docs/design-round/play-shape.md): a kind of game, already played by the couch on the season they're watching. The card is the
// app's own (board.tsx GameCard), handed Episode 1's game, then 2's, then 3's, as the engine played them (tools/gameplay-bench/preview/
// what-if.cjs). Play's own: the show's picture and its light, the game's name at size, its one line, and the one yellow way in. Dev only.
import { useEffect, useState, type ReactNode } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { m, AnimatePresence, useReducedMotion } from "@/components/motion";
import type { GameView } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { GameCard } from "../../show/board";
import { FitLine } from "../../ui/fit-line";
import { CatsRun, CutRun, EASE, WorthRun } from "./runs";

export interface Run {
  key: string;
  base: string;
  name: string;
  label: string;
  /** The season; null for a sport's week. */
  seasonId: string | null;
  /** The first episode it played, and the last. */
  from: number;
  through: number;
  /** Computer players beside the couch. */
  bots?: number;
  ended?: number | null;
  days?: string[];
  weeks: GameView[];
  ms: number;
}

/** The one thing written by hand for each kind of game: its line. It lives beside the game's own definition (start-gallery). */
export const LINE: Record<string, string> = {
  guillotine: "Lowest score goes, until one's left",
  market: "Buy and sell them like shares",
  "s-cats": "Nine stats. Take more than they do",
  lives: "Pick who stays. Wrong twice, you're out",
};

const first = (n: string) => n.split(" ")[0];
/** What it came to, in a few words, off the last week's game: who went and when, who's on top, who took it. */
export function endWords(run: Run): string {
  const g = run.weeks[run.weeks.length - 1], you = g.table.find((x) => x.you);
  const out = (x: GameView["table"][number]) => (x as { outAt?: number }).outAt;
  if (run.base === "guillotine") {
    const left = g.table.filter((x) => !out(x)), who = left.map((x) => (x.you ? "You" : first(x.name)));
    if (left.length === 1) return left[0].you ? "You're the last one in" : `${who[0]} outlasts everyone`;
    const bot = (n: string) => +(g.table.find((x) => first(x.name) === n)?.playerId.startsWith("bot-") ?? false);
    return left.length === 2 ? `${who.sort((a, b) => bot(a) - bot(b)).join(" or ")} goes next` : `${left.length} left`;
  }
  if (run.base === "market") {
    const w = g.season?.worth, mine = you ? [100, ...(w?.seats[you.playerId] ?? [])] : [], top = Math.max(...mine), at = mine.indexOf(top);
    const lead = g.table[0];
    if (lead.you) return "You'd be the richest";
    return top > (mine[mine.length - 1] ?? 0) * 1.4 && at > 0 ? `You had $${Math.round(top)} in Episode ${at}` : `${first(lead.name)} is the richest`;
  }
  const last = g.matchups?.last as { result?: string; points?: number; against?: number; opponent?: string } | null | undefined;
  if (last?.result) {
    const them = first(g.table.find((x) => x.playerId === last.opponent)?.name ?? "They");
    return last.result === "win" ? `You take it, ${last.points} to ${last.against}` : last.result === "loss" ? `${them} takes it, ${last.against} to ${last.points}` : "All square";
  }
  return "";
}

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const stepName = (run: Run, i: number) => (run.days ? (i ? DAY[new Date(`${run.days[i - 1]}T12:00:00`).getDay()] : "Before Monday") : `Episode ${run.from - 1 + Math.max(1, i)}`);

/** The season running by, a beat an episode: its points in, then whoever goes (`cut`), then the next; and it rests on where it is. */
export function useRun(run: Run, play: boolean) {
  const still = useReducedMotion();
  const last = run.weeks.length - 1, two = run.weeks[last].table.some((x) => (x as { outAt?: number }).outAt);
  const end = two ? last * 2 : last;
  const [beat, setBeat] = useState(play && !still ? 0 : end);
  // The faces first: nobody falls before you can see who it is.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    void Promise.race([Promise.all([...document.images].map((i) => i.decode().catch(() => {}))), new Promise((f) => setTimeout(f, 1800))]).then(() => on && setReady(true));
    return () => {
      on = false;
    };
  }, []);
  useEffect(() => {
    if (still || !ready || beat >= end) return;
    const id = setTimeout(() => setBeat((x) => Math.min(end, x + 1)), beat === 0 ? 600 : two ? (beat % 2 ? 300 : 270) : Math.max(260, Math.min(420, 2900 / last)));
    return () => clearTimeout(id);
  }, [beat, end, last, still, two, ready]);
  return { at: two ? Math.ceil(beat / 2) : beat, cut: !two || beat % 2 === 0, done: beat === end, again: () => setBeat(0) };
}

export function picture(run: Run, g: GameView, cut = true, rest = false): ReactNode {
  if (g.categories) return <CatsRun g={g} />;
  if (g.season?.worth || run.base === "market") return <WorthRun g={g} of={run.weeks.length - 1} full={run.weeks[run.weeks.length - 1].season?.worth ?? null} />;
  return <CutRun g={g} cut={cut} rest={rest} />;
}

/** The app's own card, a week further on each beat; its name is where the season has got to. */
export function RunCard({ run, show, at, cut, rest = false, className = "" }: { run: Run; show: ShowData; at: number; cut: boolean; rest?: boolean; className?: string }) {
  // What it asks of you isn't asked of anyone here: nobody set these lineups. (A week by categories is settled at its end: until then the
  // card says only the day.)
  // The card's own words wait for the blade.
  const shown = run.weeks[at], w = cut ? shown : run.weeks[Math.max(0, at - 1)], g = { ...w, lineup: null, pick: null, plays: { ...w.plays, next: null } } as GameView, soFar = !at || (at === 1 && !cut) || (!!run.days && at < run.weeks.length - 1);
  return (
    <div data-run-card={at} className={`${soFar ? "[&_[data-card-goal]]:invisible [&_[data-card-goal]]:truncate [&_[data-card-night]]:invisible" : ""} [&_[data-game-card]]:bg-[rgba(18,24,36,.82)] [&_[data-game-card]]:outline-white/10 [&_[data-launch-name]]:type-tab [&_[data-launch-name]]:[font-size:24px] ${className}`}>
      <GameCard key={run.key} show={show} g={g} name={stepName(run, at)} picture={<div className="pt-3">{picture(run, shown, cut, rest)}</div>} open={() => {}} />
    </div>
  );
}

const names = (g: GameView) => {
  const others = g.table.filter((x) => !x.you && !x.playerId.startsWith("bot-")).map((x) => first(x.name));
  return others.length === 1 ? `you and ${others[0]}` : others.length === 2 ? "you three" : `all ${others.length + 1} of you`;
};

export function WhatIf({ run, show, art, from, play = true, onNext }: { run: Run; show: ShowData; art: ReactNode; /** "Episode 10", "Monday": where it would start for real. */ from: string; play?: boolean; onNext?: () => void }) {
  const { at, cut, done, again } = useRun(run, play);
  const last = run.weeks[run.weeks.length - 1];
  return (
    <section data-what-if={run.key} data-at={at} data-done={done || undefined} className="dark relative isolate -mt-[74px] min-h-[844px] overflow-hidden text-white">
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[470px] [mask-image:linear-gradient(180deg,#000_52%,transparent)]">{art}</span>
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[470px] bg-[linear-gradient(180deg,rgba(6,8,12,.72)_0%,rgba(6,8,12,.1)_22%,rgba(6,8,12,.35)_40%,rgba(11,14,21,.92)_78%)]" />
      <div className="px-4 pt-[140px]">
        <p className="type-row [text-shadow:0_1px_10px_rgba(0,0,0,.8)]">What if {names(last)} had played</p>
        <h1 className="mt-1.5 block w-full">
          <FitLine sizes={[108, 100, 92, 84, 76, 70, 64, 58, 52]} className="type-title leading-[.86] [text-shadow:0_6px_30px_rgba(0,0,0,.45)]">
            {run.name}
          </FitLine>
        </h1>
        <p className="mt-2 type-row font-normal">{LINE[run.base]}</p>
      </div>
      <RunCard run={run} show={show} at={at} cut={cut} rest={done} className="mt-3.5 px-4" />
      <div className="relative mt-3 px-4">
        <p className="flex min-h-[34px] items-center justify-between">
          <AnimatePresence mode="wait" initial={false}>
            <m.b key={done ? "end" : "run"} className="type-tab" style={{ fontSize: 22 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.24, ease: EASE }}>
              {done ? endWords(run) : ""}
            </m.b>
          </AnimatePresence>
          {done && (
            <button type="button" aria-label="Play it again" onClick={again} className="nd-press -my-2 -mr-2 grid size-11 place-items-center text-white/75">
              <RotateCcw className="size-5" aria-hidden />
            </button>
          )}
        </p>
        <button type="button" data-play-it className="nd-press mt-1.5 flex h-[58px] w-full items-center gap-3 bg-chyron px-4 text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
          <b className="type-tab flex-1 text-left" style={{ fontSize: 23 }}>
            Play it for real
          </b>
          <span className="type-row font-bold">from {from}</span>
          <ChevronRight className="mr-2 size-6" strokeWidth={2.75} aria-hidden />
        </button>
        <p className="mt-2.5 flex items-center justify-between type-small text-white/75">
          <span>{run.label}, as it happened. Teams dealt{run.bots ? `, ${run.bots} computer players` : " at random"}</span>
          {onNext && (
            <button type="button" onClick={onNext} className="nd-press -my-3 flex h-11 items-center type-small font-bold text-white">
              Another
            </button>
          )}
        </p>
      </div>
    </section>
  );
}
