"use client";

// Play's lab (docs/design-round/play-shape.md): one kind of game a screen, already played by the couch on the season they're watching
// (the card and its season running by: ../../play/run-card.tsx). Play's own: the show's picture and its light, the game's name at size,
// and the one yellow way in. Dev only.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { m, AnimatePresence } from "@/components/motion";
import type { GameView } from "../data";
import type { ShowData } from "../screens/show-space";
import { FitLine } from "../ui/fit-line";
import { EASE, first, isBot, outAt, RunCard, useRun, type Run, type Seat } from "./run-card";

/** What it leaves open, in a few words: who goes next, who's on top. */
export function endWords(run: Run): string {
  const g = run.weeks[run.weeks.length - 1], still = g.table.filter((x) => outAt(x) === null);
  const call = (x: Seat) => (x.you ? "You" : first(x.name));
  if (run.base === "guillotine" && still.length <= 2) {
    const who = [...still].sort((a, b) => +!!b.you - +!!a.you || +isBot(a) - +isBot(b)).map(call);
    return who.length === 2 ? `${who.join(" or ")} goes next` : who[0] === "You" ? "You're the last one in" : `${who[0]} outlasts everyone`;
  }
  if (run.base === "guillotine") {
    const low = still.reduce((a, b) => ((b.week ?? 0) < (a.week ?? 0) ? b : a));
    return low.you ? "You're next to go" : `${call(low)}'s closest to the blade`;
  }
  const ranked = [...g.table].sort((a, b) => (a.place ?? 99) - (b.place ?? 99)), lead = ranked[0], you = g.table.find((x) => x.you), tied = g.table.filter((x) => x.place === 1);
  const match = g.matchups?.last as { result?: string; points?: number; against?: number } | null | undefined;
  if (g.categories && match) return match.result === "win" ? "Again on Monday?" : `${first(g.table.find((x) => !x.you)?.name ?? "They")} takes it, ${match.against} to ${match.points}`;
  if (g.coop) return (g.coop as { lives: number }).lives ? `${(g.coop as { lives: number }).lives} lives left` : "Three misses. The show wins";
  if (tied.length > 1) return tied.length === g.table.length ? "Nobody's cracked" : `${tied.map(call).sort((a) => (a === "You" ? -1 : 0)).join(" and ")} haven't missed`;
  // What's open: how far you are from whoever's just above you, or they from you.
  const unit = (n: number) => (g.season?.worth ? `$${Math.max(1, Math.round(n))}` : `${Math.round(n * 10) / 10}`);
  if (!you) return `${call(lead)}'s ahead`;
  if (lead.you) return ranked[1] ? `${call(ranked[1])} needs ${unit(you.total - ranked[1].total)} to catch you` : "";
  const above = ranked.filter((x) => (x.place ?? 99) < (you.place ?? 99)).at(-1) ?? lead;
  return `${unit(above.total - you.total)} to catch ${call(above)}`;
}

/** Who played it: the couch by how many they are, never a computer player. */
export const names = (g: GameView) => {
  const others = g.table.filter((x) => !x.you && !isBot(x)).map((x) => first(x.name));
  return !others.length ? "you" : others.length === 1 ? `you and ${others[0]}` : others.length === 2 ? "you three" : `all ${others.length + 1} of you`;
};

/** A long name on two lines, split where it balances. */
const linesOf = (name: string) => {
  const w = name.split(" ");
  if (name.length < 14 || w.length < 2) return [name];
  const cut = w.map((_, i) => i).slice(1).sort((a, b) => Math.abs(w.slice(0, a).join(" ").length - name.length / 2) - Math.abs(w.slice(0, b).join(" ").length - name.length / 2))[0];
  return [w.slice(0, cut).join(" "), w.slice(cut).join(" ")];
};

/** One kind of game, a screen. `yellow`: whether its way in is the page's one yellow (never while something's due on it). */
export function WhatIf({ run, show, art, from, on, yellow = true, under = false, why = null, onPlay }: { run: Run; show: ShowData; art: ReactNode; /** "Ep 10", "Monday": where it would start for real. */ from: string; /** In view, so playing. */ on: boolean; yellow?: boolean; /** Under other things on the page, so with no header over its picture. */ under?: boolean; /** Why this one, in a few words. */ why?: string | null; /** Play it for real. */ onPlay?: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  // It starts once its card is truly in sight.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!card.current) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.55 });
    io.observe(card.current);
    return () => io.disconnect();
  }, []);
  const r = useRun(run, on && seen);
  const last = run.weeks[run.weeks.length - 1];
  return (
    <section data-what-if={run.key} data-at={r.at} data-done={r.done || undefined} className="dark relative isolate text-white">
      <span aria-hidden className={`absolute inset-x-0 -z-10 block h-[392px] overflow-hidden ${under ? "-top-[84px]" : "top-0"} ${under ? "[mask-image:linear-gradient(180deg,transparent_12%,#000_22%,#000_58%,transparent)]" : "[mask-image:linear-gradient(180deg,#000_58%,transparent)]"}`}>{art}</span>
      <span aria-hidden className={`absolute inset-x-0 -z-10 h-[392px] ${under ? "-top-[84px]" : "top-0"} bg-[linear-gradient(180deg,rgba(6,8,12,.7)_0%,transparent_24%,transparent_38%,rgba(11,14,21,.82)_62%,var(--background)_100%)]`} />
      <div className={`px-4 ${under ? (linesOf(run.name).length > 1 ? "pt-[14px]" : "pt-[44px]") : "pt-[206px]"}`}>
        <h1 className="block w-full">
          {linesOf(run.name).map((l) => (
            <span key={l} className="block w-full">
              <FitLine sizes={linesOf(run.name).length > 1 ? [62, 56, 50] : [108, 100, 92, 84, 76, 70, 64, 58, 52]} className="type-title leading-[.86] [text-shadow:0_6px_30px_rgba(0,0,0,.45)]">
                {l}
              </FitLine>
            </span>
          ))}
        </h1>
        <p className="mt-2 type-row [text-shadow:0_1px_10px_rgba(0,0,0,.8)]">
          {run.line ?? run.plain}
          <span data-why className="mt-0.5 block type-small text-white/85">{why !== null ? why : `${under ? "" : "You've never played it. "}What if ${names(last)} had?`}</span>
        </p>
      </div>
      <div ref={card}>
        {/* What the picture under it is, before anyone reads a place off it: never a game that's going on. */}
        {under && (
          <p data-made-up className="mt-3 px-4 type-row font-bold">
            If {names(last)} had played <span className="font-semibold text-white/75">· made up</span>
          </p>
        )}
        <RunCard run={run} show={show} r={r} className={under ? "mt-2 px-4" : "mt-3.5 px-4"} />
      </div>
      <div className="relative mt-2.5 px-4">
        <p className="flex min-h-[34px] items-center justify-between">
          <AnimatePresence mode="wait" initial={false}>
            <m.b key={r.done ? "end" : "run"} className="type-tab" style={{ fontSize: 22 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.24, ease: EASE }}>
              {r.done ? endWords(run) : ""}
            </m.b>
          </AnimatePresence>
          {r.done && (
            <button type="button" aria-label="Play it again" onClick={r.again} className="nd-press -my-2 -mr-2 grid size-11 place-items-center text-white/75">
              <RotateCcw className="size-5" aria-hidden />
            </button>
          )}
        </p>
        <button type="button" data-play-it onClick={onPlay} className={`nd-press mt-1 flex h-[58px] w-full items-center gap-3 px-4 ${yellow ? "bg-chyron text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]" : "rounded-[3px] border-2 border-white/55"}`}>
          <b className="type-tab flex-1 text-left" style={{ fontSize: 23 }}>
            Play it for real
          </b>
          <span className="type-row font-bold">from {from}</span>
          <ChevronRight className="mr-2 size-6" strokeWidth={2.75} aria-hidden />
        </button>
        <p className="mt-2 type-small text-white/75">
          {under ? "" : `${run.label}, as it happened. `}{last.table.some((x) => x.team.length) ? "Teams dealt at random." : "A bot picked for you."}
          {run.bots ? ` ${run.bots} ${run.bots === 1 ? "bot" : "bots"}.` : ""}
        </p>
      </div>
    </section>
  );
}

/** One after another, the next one's edge in sight; whichever is in view plays. */
export function Reel({ items, render }: { items: Run[]; render: (r: Run, on: boolean) => ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  return (
    <div
      ref={row}
      data-reel={at}
      onScroll={(e) => {
        const el = e.currentTarget, w = el.firstElementChild?.clientWidth ?? 1;
        setAt(Math.round(el.scrollLeft / w));
      }}
      className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
    >
      {items.map((r, i) => (
        <div key={r.key} className={`flex-none snap-start ${items.length > 1 ? "w-[calc(100%-26px)]" : "w-full"} transition-opacity duration-300 ${i === at ? "" : "opacity-55"}`}>
          {render(r, i === at)}
        </div>
      ))}
    </div>
  );
}
