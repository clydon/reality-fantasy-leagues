"use client";

// What a sport's channel says (docs/design-round/hub-channels.md; the rules: lib/hub/sports.ts). A team's: when it starts is the big number;
// once it's on, the score takes its place, only if it's been asked for; after, the same, and the next one. A league's: its week, what's on.
// The bar and the fifth line are every channel's (channels.tsx).
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { Eye } from "lucide-react";
import { clockWords, scoredWords, theTeam, type Match, type SportChannel, type TeamChannel } from "@/lib/hub/sports";
import { cap } from "@/lib/hub/words";
import { hourOf } from "../../clock";
import { useLiveNow } from "../../data";
import { colourField } from "../../sports/team-field";
import { standing } from "@/lib/team-look/colours";
import { teamBg } from "@/lib/sports/team-badge";
import { showScores, unshowScore } from "../../sports/scores";
import { BusyBits, useAction } from "../../ui/busy";
import { toast } from "../../ui/toast";
import { useOutbox } from "../../outbox";
import { CatchingUp, OLD, STEP } from "../../sports/catching-up";
import { useOnScreen } from "./parts";
import { TeamMarkAt } from "./team-picture";

/** One read's scores, and what's just gone up. */
interface Told {
  away: number | null;
  home: number | null;
  clock: string | null;
  over: boolean;
  /** From its own light read: the week's can be minutes behind it, so one after the other isn't a score going up. */
  live: boolean;
  /** Too old to be read as now. */
  old: boolean;
}

/** A game I'm told, as it goes: its own light read, only while this is on screen. */
function useTold(m: Match): Told | null {
  // (Asked for as soon as it may be said: the week's own read can be minutes behind a kickoff.)
  const mine = m.told || m.waiting;
  const here = useOnScreen();
  const { data: on, old } = useLiveNow(m.league, m.id, here && mine && m.moment !== "over");
  if (!mine || (!m.told && (!on || on.status === "pre"))) return null;
  if (!on || on.status === "pre") return { away: m.away.score, home: m.home.score, clock: m.clock, over: m.moment === "over", live: false, old: m.old };
  return {
    away: on.scores[m.away.id] ?? m.away.score,
    home: on.scores[m.home.id] ?? m.home.score,
    clock: clockWords(m.league, { period: on.period, display: on.clock, detail: on.detail, half: on.half }) ?? m.clock,
    over: on.status === "post",
    live: true,
    old,
  };
}

/** A score that's gone up while I'm looking: whose, and what it was, for a moment. */
function useScored(m: Match, t: Told | null) {
  const was = useRef<{ away: number; home: number } | null>(null);
  const [flash, setFlash] = useState<{ side: "away" | "home"; what: string; n: number } | null>(null);
  const [a, h] = t?.live ? [t.away, t.home] : [null, null];
  useEffect(() => {
    const before = was.current;
    was.current = a == null || h == null ? null : { away: a, home: h };
    if (!before || a == null || h == null) return;
    const side = a > before.away ? "away" : h > before.home ? "home" : null;
    const what = side && scoredWords(m.league, side === "away" ? a - before.away : h - before.home);
    if (side && what) setFlash((f) => ({ side, what, n: (f?.n ?? 0) + 1 }));
  }, [a, h, m.league]);
  return { flash, gone: () => setFlash(null) };
}

export const SportSays = memo(function SportSays({ c, hold }: { c: SportChannel; /** The page stays on this channel, whatever showing a score changes. */ hold: () => void }) {
  if (c.kind === "team") return c.match ? <TeamSays c={c} m={c.match} hold={hold} /> : <Coming />;
  return (
    <span className="flex min-h-11 items-center justify-between gap-3">
      <span className="min-w-0">
        <Head text={c.head} />
        {c.under && <span className="mt-0.5 block text-row text-white/85">{c.under}</span>}
      </span>
      {c.held.length > 0 && <ShowScore ids={c.held} league={c.league} hold={hold} />}
    </span>
  );
});

/** How it stands, as a show's line has it. */
function Head({ text, live, before }: { text: ReactNode; live?: boolean; /** Said first to a screen reader. */ before?: string }) {
  return (
    <span className="-mb-2.5 -mt-2 flex min-h-11 items-center py-2.5">
      <b data-says className="ch-says tabular-nums">
        {live && <i aria-hidden className="ch-blink mr-2 inline-block size-2.5 rounded-full bg-live align-middle" />}
        {before && <span className="sr-only">{before}, </span>}
        {text}
      </b>
    </span>
  );
}

/** Its game's still on its way from the server: the line's place, and the one under it, held. */
const Coming = () => (
  <span data-coming role="status" className="block min-h-11">
    <span className="sr-only">Finding their next game</span>
    <span aria-hidden className="flex h-[26px] items-center">
      <span className="block h-4 w-44 animate-pulse rounded-[3px] bg-white/[.16] motion-reduce:animate-none" />
    </span>
    <span aria-hidden className="mt-0.5 block text-row">
      &nbsp;
    </span>
  </span>
);

function TeamSays({ c, m, hold }: { c: TeamChannel; m: Match; hold: () => void }) {
  const t = useTold(m);
  const { flash, gone } = useScored(m, t);
  const { lost } = useOutbox();
  const shows = t && t.away != null && t.home != null;
  const [hour, half] = hourOf(m.at).split(" ");
  const own = m.home.id === c.team.id ? t?.home : t?.away;
  const other = m.home.id === c.team.id ? t?.away : t?.home;
  // It ended while I was looking: the light read says so before the week's does.
  const ended = t?.over && m.moment !== "over";
  const old = !!t?.old && !ended;
  const head = ended ? (own === other ? "It ended in a tie" : `${cap(theTeam(m.league, c.name))} ${own! > other! ? "won" : "lost"}`) : (t?.clock ?? c.head);
  return (
    <>
      {flash && <Flash key={flash.n} t={flash.side === "away" ? m.away : m.home} what={flash.what} onEnd={gone} />}
      {/* Before it starts, when it starts is the number. */}
      {m.moment === "pre" && !m.tbd && (
        <span aria-hidden data-big="time" className="mb-2 flex items-baseline gap-2">
          <span className="type-score ch-big">{hour}</span>
          <span className="type-caption ch-half">{half}</span>
        </span>
      )}
      {shows && (
        <>
          <span className="sr-only">
            {m.away.name} {t.away}, {m.home.name} {t.home}
          </span>
          <span aria-hidden data-big="score" className={`mb-2 flex items-end justify-between ${STEP} ${t.old ? OLD : ""}`}>
            <Roll n={t.away!} behind={t.away! < t.home!} />
            <Roll n={t.home!} behind={t.home! < t.away!} />
          </span>
        </>
      )}
      <span className="flex min-h-11 items-center justify-between gap-3">
        <span className="min-w-0">
          <Head text={old ? <CatchingUp signal={lost} className="text-white/70" /> : head} live={m.moment === "on" && !ended && !old} before={m.moment === "pre" && !m.tbd ? hourOf(m.at) : undefined} />
          {c.under && <span className="mt-0.5 block text-row text-white/85">{c.under}</span>}
        </span>
        {m.moment !== "pre" && !m.told && !m.waiting && <ShowScore ids={[m.id]} league={m.league} hold={hold} />}
      </span>
    </>
  );
}

/** Show the score: asked first where it would lock a game of mine in, and with Hide again after, as everywhere (sports/scores.tsx). */
function ShowScore({ ids, league, hold }: { ids: string[]; league: string; hold: () => void }) {
  const { state, run, id } = useAction();
  return (
    <button
      type="button"
      data-show-score={ids.length}
      data-busy={state === "busy" || undefined}
      onClick={() => {
        hold();
        void run(() => showOne(league, ids));
      }}
      className="nd-press relative flex h-11 flex-none items-center overflow-hidden rounded-full bg-white/[.18] px-4 text-row font-bold"
    >
      {ids.length > 1 ? "Show the scores" : "Show the score"}
      <BusyBits state={state} id={id} />
    </button>
  );
}

async function showOne(league: string, ids: string[]) {
  if (!(await showScores(ids, league))) return;
  toast(ids.length > 1 ? "Scores shown" : "Score shown", { undo: () => ids.forEach((id) => unshowScore(id, league)), label: "Hide again" });
}

/** The league line's, for all of its games that are on. */
export function ShowThem({ league, name, ids }: { league: string; name: string; ids: string[] }) {
  const { state, run, id } = useAction();
  return (
    <button
      type="button"
      data-league-show={ids.length}
      aria-label={`Show the ${ids.length === 1 ? "score" : `${ids.length} scores`} in ${name}`}
      data-busy={state === "busy" || undefined}
      onClick={() => void run(() => showOne(league, ids))}
      className="nd-press relative flex h-11 flex-none items-center gap-1.5 overflow-hidden text-body-small font-bold"
    >
      <Eye className="size-4" aria-hidden />
      {ids.length > 1 ? "Show scores" : "Show score"}
      <BusyBits state={state} id={id} />
    </button>
  );
}

/** A score, whose new digits roll up into their place; the one behind stands back. */
function Roll({ n, behind }: { n: number; behind: boolean }) {
  return (
    <span className={`type-score ch-big relative inline-block overflow-hidden pr-[.09em] ${behind ? "text-white/60" : ""}`}>
      <span key={n} className="ch-roll block">
        {n}
      </span>
    </span>
  );
}

/** What just happened, thrown across the picture in the scoring team's colour, then gone. */
function Flash({ t, what, onEnd }: { t: Match["home"]; what: string; onEnd: () => void }) {
  return (
    <span role="status" data-flash onAnimationEnd={onEnd} className="ch-sweep absolute inset-x-0 bottom-full z-10 mb-5 flex items-center gap-2 overflow-hidden text-white" style={{ background: `linear-gradient(90deg, ${teamBg(standing(t).color)} 110px, ${colourField(teamBg(standing(t).color), "lit")} 240px)` }}>
      <TeamMarkAt t={t} size={104} className="ml-1" />
      <span className="sr-only">{t.name}: </span>
      <span className="type-title ch-flash">{what}</span>
    </span>
  );
}
