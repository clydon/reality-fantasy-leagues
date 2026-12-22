"use client";

// Play's lab (docs/design-round/play-shape.md): a kind of game, already played by the couch on the season they're watching. The card is the
// app's own (board.tsx GameCard), handed Episode 1's game, then 2's, then 3's, as the engine played them (tools/gameplay-bench/preview/
// what-if.cjs). Play's own: the show's picture and its light, the game's name at size, and the one yellow way in. Dev only.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { m, AnimatePresence, useReducedMotion } from "@/components/motion";
import { sportOf } from "@/lib/sports";
import type { GameView } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { GameCard } from "../../show/board";
import { castName } from "../../show/moves";
import { FitLine } from "../../ui/fit-line";
import { CatsRun, CutRun, EASE, LivesRun, PicksRun, RaceRun, TeamsRun, Who, WorthRun } from "./runs";

export interface Run {
  key: string;
  base: string;
  name: string;
  label: string;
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
  /** Each seat's total after each episode, the start first (the lab's page reads it off the weeks). */
  series: Record<string, number[]>;
  ms: number;
}
type Seat = GameView["table"][number];
const outAt = (x: Seat) => (x as Seat & { outAt?: number }).outAt ?? null;
const first = (n: string) => n.split(" ")[0];
const isBot = (x: Seat) => x.playerId.startsWith("bot-");

/**
 * The one thing written by hand for a kind of game: its line, what you do and what decides it. It lives beside the game's own definition
 * (start-gallery); a check fails for a kind with none.
 */
export const LINE: Record<string, string> = {
  guillotine: "Pick a team. The lowest each week is out.",
  market: "Buy castaways. Sell before they go home.",
  "s-cats": "Draft players. Win more stats than they do.",
  pool: "Pick who stays. One tap a week.",
  lives: "Pick who stays. Two misses and you're out.",
  coop: "Guess together. Three misses and you lose.",
  bank: "Bet points on the episode. Never money.",
  bestball: "Pick five once. Your best three count.",
  outlast: "Pick three once. They score by lasting.",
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
      return { at: falls.i + 1, who: you, photo: c?.photo ?? null, words: c ? `${castName(c, end)}'s gone` : "Down you go", sub: `Down $${Math.round(falls.d)} this week` };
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
export function useRun(run: Run, on: boolean) {
  const still = useReducedMotion();
  const loud = useMemo(() => loudOf(run), [run]);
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

/** A game's picture, whichever suits it: its own, or its points as a race. */
/** Games you draft once and keep, whose team is the story. */
const KEPT = ["outlast", "bestball", "reverse", "hat", "spread", "traitors", "bounty", "onemoment"];
export function picture(run: Run, g: GameView, cut = true, rest = false, short = false): ReactNode {
  const of = run.weeks.length - 1, full = run.weeks[of];
  if (g.categories || run.base === "s-cats") return <CatsRun g={g} nameOf={(k) => (sportOf("basketball/nba") as unknown as { stat?: (k: string) => { label?: string } | undefined } | null)?.stat?.(k)?.label ?? k} />;
  if (full.season?.worth) return <WorthRun g={g} of={of} full={full.season.worth} />;
  if (run.base === "guillotine") return <CutRun g={g} cut={cut} rest={rest} height={short ? 190 : 250} />;
  if (g.coop) return <LivesRun g={g} />;
  if (g.plays.kind === "pick" && Object.values(full.plays.rows).some((r) => (r as { pick?: unknown }[]).some((x) => x.pick))) return <PicksRun g={g} of={of} />;
  if (KEPT.includes(run.base) && full.table.some((x) => x.team.length)) return <TeamsRun g={g} />;
  return <RaceRun g={g} series={run.series} at={run.weeks.indexOf(g)} />;
}

/** The app's own card, a week further on each beat; its name is where the season has got to. A tap stops it on that week. */
export function RunCard({ run, show, r, short = false, className = "" }: { run: Run; show: ShowData; r: ReturnType<typeof useRun>; /** Less height, under other things. */ short?: boolean; className?: string }) {
  // The card's own words wait for the blade. What it asks of you isn't asked of anyone here: nobody set these lineups. (A week by
  // categories is settled at its end: until then the card says only the day.)
  const shown = run.weeks[r.at], g = { ...shown, lineup: null, pick: null, sheet: null, plays: { ...shown.plays, next: null } } as GameView;
  const quiet = !r.at || !r.cut || (!!run.days && r.at < run.weeks.length - 1);
  return (
    <div data-run-card={r.at} className={`relative ${quiet ? "[&_[data-card-goal]]:invisible [&_[data-card-goal]]:truncate [&_[data-place-chip]]:invisible" : ""} [&_[data-game-card]>div]:hidden [&_[data-game-card]]:bg-[rgba(18,24,36,.82)] [&_[data-game-card]]:outline-white/10 [&_[data-launch-name]]:type-tab [&_[data-launch-name]]:[font-size:24px] ${className}`}>
      <div inert>
        <GameCard key={run.key} show={show} g={g} name={stepName(run, r.at)} picture={<div className={`pt-3 transition-opacity duration-200 ${r.loud ? "opacity-25" : ""}`}>{picture(run, shown, r.cut, r.done, short)}</div>} open={() => {}} />
      </div>
      <button type="button" data-hold={r.held || undefined} aria-label={r.done ? "Play it again" : r.held ? "Carry on" : "Stop here"} onClick={r.done ? r.again : r.hold} className="absolute inset-0" />
      <AnimatePresence>
        {r.loud && (
          <m.div key="loud" data-loud={r.loud.words} initial={{ opacity: 0, scale: 1.25 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.24, ease: EASE }} className="pointer-events-none absolute inset-x-0 top-1/2 grid -translate-y-1/2 place-items-center gap-3 text-center">
            {r.loud.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- the season's own photo of them
              <img src={r.loud.photo} alt="" className="h-[124px] w-[104px] rounded-[4px] object-cover object-top shadow-[0_18px_50px_rgba(0,0,0,.6)] grayscale" />
            ) : (
              <Who x={r.loud.who} size={104} className="shadow-[0_0_0_5px_#fff,0_18px_50px_rgba(0,0,0,.6)]" />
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
export function WhatIf({ run, show, art, from, on, yellow = true, under = false }: { run: Run; show: ShowData; art: ReactNode; /** "Ep 10", "Monday": where it would start for real. */ from: string; /** In view, so playing. */ on: boolean; yellow?: boolean; /** Under other things on the page, so with no header over its picture. */ under?: boolean }) {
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
      <div className={`px-4 ${under ? "pt-[122px]" : "pt-[206px]"}`}>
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
          {LINE[run.base] ?? run.plain}
          <span className="mt-0.5 block type-small text-white/85">{under ? "" : "You've never played it. "}What if {names(last)} had?</span>
        </p>
      </div>
      <div ref={card}>
        <RunCard run={run} show={show} r={r} short={under} className={under ? "mt-2.5 px-4" : "mt-3.5 px-4"} />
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
        <button type="button" data-play-it className={`nd-press mt-1 flex h-[58px] w-full items-center gap-3 px-4 ${yellow ? "bg-chyron text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]" : "rounded-[3px] border-2 border-white/55"}`}>
          <b className="type-tab flex-1 text-left" style={{ fontSize: 23 }}>
            Play it for real
          </b>
          <span className="type-row font-bold">from {from}</span>
          <ChevronRight className="mr-2 size-6" strokeWidth={2.75} aria-hidden />
        </button>
        <p className="mt-2 type-small text-white/75">
          {run.label}, as it happened. {last.table.some((x) => x.team.length) ? "Teams dealt at random." : "The computer picked for you."}
          {run.bots ? ` ${run.bots} computer players.` : ""}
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
