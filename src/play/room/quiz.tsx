"use client";

// The lobby's trivia, drawn (docs/design-round/guests-shape.md, "Trivia, picked"; in the lab: trivia-parts.tsx, lobby.tsx): the question sitting on
// its two answers, one block under the thumb, and what the pile over it does about them. Everybody's grey till they've tapped; when the time's up they
// run, each as long after as they took to tap, and the last goes alone: nobody has to be told who that was (the user, 2026-12-23: "We don't need to
// label the time"). Then the wrong half drops open, and the two open into how they compare (compare.tsx), till everybody's tapped Next or the room's gone on.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check } from "lucide-react";
import { QUIZ, RUN, type Who } from "../../../rooms/src/protocol";
import { headshotOf, Shot } from "../../new/sports/midgame/parts";
import { whoIn } from "../../new/sports/midgame/table";
import { Compare, fitOf, heightOfCompare, type NextUp } from "./compare";
import type { Told } from "./link";
import { Fit, textScale } from "../parts";
import { useLeague } from "../league";
import { botsSay, comparedOf, crownsOf, inBy, runsOf, tableOf, written, type Answer, type Compared, type Pool, type Question, type Scored, type Went } from "./trivia";

/** How long nobody's seen of whoever was wrong. */
const BACK_MS = 1_900;
/** The answer by itself, before the two of them open. */
const OPENS_MS = 650;
const NOBODY: string[] = [];
export interface Quizzing {
  /** The one that's up; null where this phone's numbers can't write it. */
  q: Question | null;
  /** "ask" while it can be answered, "run" as they go, "over" with the answer up. */
  phase: "ask" | "run" | "over";
  /** How the two compare: open, or folding away for the next one. */
  more: "open" | "fold" | null;
  compared: Compared[];
  /** Next: whether you're one it's waiting for, and how many have tapped. */
  next: Omit<NextUp, "onNext" | "done"> & { done: boolean };
  /** What's left of its time, 0 to 1. */
  left: number;
  mine: 0 | 1 | null;
  /** Still thinking. */
  grey: ReadonlySet<string>;
  /** First to last, and who's gone. */
  run: { order: string[]; gone: ReadonlySet<string>; side: ReadonlyMap<string, 0 | 1> } | null;
  fate: ReadonlyMap<string, "up" | "down"> | null;
  /** How often each has fallen: they come back in from the top. */
  falls: Record<string, number>;
  /** Who went, first to last, for whoever can't see them run. */
  told: string | null;
  counts: [number, number];
  /** How many of those are a lobby's computers. */
  ofBots: [number, number];
  table: Scored[];
  crowns: string[];
  /** Nobody's playing: it waits to be asked. */
  rest: boolean;
  /** Which it is, so each one's people hop once. */
  k: number;
}
/** Everybody's trivia so far, for the crown: the same on every phone, from the same taps. */
export function scoredOf(quiz: Told["quiz"], pool: Pool | null, upTo = Infinity): { table: Scored[]; crowns: string[]; rights: (0 | 1 | null)[] } {
  const rights = (quiz?.ids ?? []).map((id) => (pool ? (written(id, pool)?.right ?? null) : null));
  const said = Object.fromEntries(Object.entries(quiz?.said ?? {}).filter(([k]) => Number(k) < upTo));
  const table = tableOf(said, rights);
  return { table, crowns: crownsOf(table), rights };
}

/** Where it's got to, by the room's clock: worked out twenty times a second while they run, and once a second otherwise. */
export function useQuiz(o: { told: Told; pool: Pool | null; at: () => number; who: Who[]; mine: { n: number; a: 0 | 1 } | null; on: boolean; /** A public lobby's computers, by their places. */ bots?: string[] }): Quizzing | null {
  const { told, pool, at, who, mine, on, bots = NOBODY } = o;
  const quiz = told.quiz;
  const [now, setNow] = useState(at);
  const live = on && !!quiz && quiz.k >= 0 && !!pool;
  // (Read down to the instant while they run, and no oftener than anything else is once they've stopped: how they compare is up for half a minute.)
  const running = live && !!quiz.shut && now < quiz.shut + QUIZ.settle + RUN.most + BACK_MS;
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setNow(at()), running ? 50 : 200);
    return () => window.clearInterval(id);
  }, [live, running, at]);
  const before = useMemo(() => (quiz && pool ? scoredOf(quiz, pool, quiz.k) : null), [quiz, pool]);
  const after = useMemo(() => (quiz && pool ? scoredOf(quiz, pool) : null), [quiz, pool]);
  const q = useMemo(() => (live ? written(quiz.ids[quiz.k] ?? "", pool) : null), [live, quiz, pool]);
  const compared = useMemo(() => (q && pool ? comparedOf(q.id, pool) : []), [q, pool]);
  const seats = bots.join();
  const robots = useMemo(() => (q && seats ? botsSay(q.id, seats.split(","), q.right) : []), [q, seats]);
  const went = useMemo<Went[] | null>(() => (live && quiz.shut ? [...(quiz.said[quiz.k] ?? []), ...inBy(robots, quiz.shut - quiz.t)] : null), [live, quiz, robots]);
  const runs = useMemo(() => (went ? runsOf(went) : null), [went]);
  const falls = useMemo(() => {
    const n: Record<string, number> = {};
    if (quiz && after) for (const [k, xs] of Object.entries(quiz.said)) if (Number(k) < quiz.k) for (const [id, a] of xs) if (after.rights[Number(k)] != null && a !== after.rights[Number(k)]) n[id] = (n[id] ?? 0) + 1;
    if (quiz && after && seats) for (let k = 0; k < quiz.k; k++) if (after.rights[k] != null) for (const [id, a] of botsSay(quiz.ids[k], seats.split(","), after.rights[k]!)) if (a !== after.rights[k]) n[id] = (n[id] ?? 0) + 1;
    return n;
  }, [quiz, after, seats]);
  const again = useMemo(() => {
    const n = { ...falls };
    const right = quiz && after?.rights[quiz.k];
    if (right != null) for (const [id, a] of went ?? []) if (a !== right) n[id] = (n[id] ?? 0) + 1;
    return n;
  }, [falls, went, quiz, after]);
  if (!live || !quiz || !before || !after) return null;
  const t = Math.max(now, quiz.t);
  const into = quiz.shut ? t - quiz.shut - QUIZ.settle : -1;
  const whole = runs?.whole ?? 0;
  const over = !!quiz.shut && into >= whole;
  const phase = !quiz.shut ? "ask" : over ? "over" : "run";
  const order = runs ? [...runs.at].sort((a, b) => a[1] - b[1]).map(([id]) => id) : [];
  const gone = new Set(runs ? [...runs.at].filter(([, ms]) => into >= ms).map(([id]) => id) : []);
  const inIt = new Set(quiz.in);
  if (mine?.n === quiz.k && told.me) inIt.add(told.me);
  const until = quiz.until ?? 0;
  const folds = t >= until - QUIZ.fold;
  // As the room has it (room.ts quizOn): whoever's said something to this one or the two before it.
  const here = who.filter((w) => w.line === "here");
  const plays = here.filter((w) => [0, 1, 2].some((i) => quiz.said[quiz.k - i]?.some((x) => x[0] === w.id)));
  const of = plays.length ? plays : here;
  const side = new Map((went ?? []).map(([id, a]) => [id, a]));
  const names = order.map((id) => (id === told.me ? "you" : (who.find((w) => w.id === id)?.name ?? ""))).filter(Boolean);
  // Whoever went through the floor is back in from the top before the next one, not after it.
  const back = into >= whole + BACK_MS;
  const own = went?.find((x) => x[0] === told.me);
  const scored = over ? after : before;
  return {
    q,
    phase,
    more: over && into >= whole + OPENS_MS && t < until + 1_500 ? (folds ? "fold" : "open") : null,
    compared,
    next: { may: of.some((w) => w.id === told.me), done: !!quiz.go?.includes(told.me ?? ""), in: of.filter((w) => quiz.go?.includes(w.id)).length, of: of.length },
    left: quiz.shut ? 0 : Math.max(0, Math.min(1, (quiz.closes - t) / QUIZ.ask)),
    mine: own ? own[1] : mine?.n === quiz.k ? mine.a : null,
    grey: new Set([...who.filter((w) => !inIt.has(w.id)).map((w) => w.id), ...(quiz.shut ? [] : robots.filter((x) => t - quiz.t < x[2]).map((x) => x[0]))]),
    run: runs ? { order, gone, side } : null,
    fate: over && q ? new Map([...side].flatMap(([id, a]): [string, "up" | "down"][] => (a === q.right ? [[id, "up"]] : back ? [] : [[id, "down"]]))) : null,
    falls: back ? again : falls,
    told: over && names.length > 1 ? `${names.slice(0, -1).join(", ")}, then ${names.at(-1)}` : null,
    counts: [0, 1].map((a) => [...side.values()].filter((x) => x === a).length) as [number, number],
    ofBots: [0, 1].map((a) => robots.filter((x) => side.get(x[0]) === a).length) as [number, number],
    table: scored.table,
    crowns: scored.crowns,
    rest: !!quiz.rest && over && t >= until,
    k: quiz.k,
  };
}

const CUT = ["polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)", "polygon(14px 0,100% 0,100% 100%,0 100%)"];
const Tick = ({ className }: { className: string }) => (
  <i className={`grid size-5 place-items-center rounded-full bg-good text-good-foreground ${className}`}>
    <Check className="size-3.5" strokeWidth={4} aria-hidden />
  </i>
);
/** What's left for the people over it to stand on, and the most lines there are. */
const STAND = 44;
const LINES = 5;
/** The question on its answers, its time along its own top edge. Nothing in it moves till the time's up. */
export function Trivia({ z, small, colours, onPick, onNext }: { z: Quizzing; small: boolean; /** The two teams'. */ colours: (string | null | undefined)[]; onPick: (a: 0 | 1) => void; onNext: () => void }) {
  const league = useLeague();
  const q = z.q;
  // How many lines there's room for: what the people over it can give up, and the question with it where they can't give up enough (what was asked is the first line).
  const box = useRef<HTMLElement>(null);
  const [fit, setFit] = useState<{ rows: number; ask: boolean }>({ rows: 1, ask: false });
  const over = z.phase === "over";
  const lines = z.compared.length;
  const height = innerHeight;
  useLayoutEffect(() => {
    const el = box.current;
    const crowd = el?.closest("[data-quiz-room]")?.querySelector<HTMLElement>("[data-crowd]");
    if (!over || !el || !crowd) return;
    const [had, ask] = [el.querySelector<HTMLElement>("[data-compare]")?.offsetHeight ?? 0, el.querySelector<HTMLElement>("[data-ask]")];
    // (The question's own height comes back into it if it's already gone.)
    const space = crowd.clientHeight + had - (ask?.dataset.ask === "off" ? ask.offsetHeight : 0) - STAND;
    const want = Math.min(LINES, lines);
    const rows = Math.min(want, fitOf(space));
    const wide = Math.min(want, fitOf(space + (ask?.offsetHeight ?? 0)));
    setFit(rows >= want ? { rows, ask: true } : { rows: wide, ask: false });
  }, [over, lines, height, q?.id]);
  if (!q) return null;
  const rows = z.more ? z.compared.slice(0, fit.rows) : [];
  const gone = rows.length > 0 && !fit.ask;
  const face = (a: Answer, i: number, right: boolean) => (
    <>
      <span className="relative block flex-none">
        <Shot src={headshotOf(league, a.who)} who={a.who} name={a.label} alt="" className={`block rounded-[2px] bg-white/10 ${small ? "size-10" : "size-[50px]"}`} />
        {right && <Tick className={`absolute -top-1.5 ${i ? "-left-1.5" : "-right-1.5"}`} />}
      </span>
      <span className="min-w-0 flex-1">
        {/* As large as there's room for, never cut: half the question is who they are. */}
        <b className="type-caption block leading-none">
          <Fit max={(a.label.length > 7 ? 17 : 22) * textScale()}>{a.label}</Fit>
        </b>
        {over && (
          <span className={`gl-roll mt-1.5 flex items-baseline gap-2 whitespace-nowrap leading-none ${i ? "justify-end" : ""}`}>
            <span data-side-count={z.counts[i]} className="text-detail font-semibold text-white/85">
              {z.counts[i]} {whoIn(z.counts[i], z.ofBots[i])}
            </span>
          </span>
        )}
      </span>
    </>
  );
  return (
    <section ref={box} aria-label="Trivia" data-trivia={z.phase} data-asked={q.id} data-more={z.more ?? undefined} className="flex-none">
      {/* The two slide up off what's under them, and back down over it: its foot never moves, so nothing below does. */}
      <div className={`relative ${rows.length ? (z.more === "fold" ? "gl-drop" : "gl-lift") : ""}`} style={rows.length ? ({ "--h": `${heightOfCompare(rows.length)}px` } as CSSProperties) : undefined}>
      <div data-ask={gone ? "off" : "on"} className={`bg-[#0b1018]/95 ${gone ? "absolute inset-x-0 bottom-full opacity-0 transition-opacity duration-200" : "relative"}`} aria-hidden={gone || undefined}>
        <span aria-hidden className={`absolute inset-x-0 top-0 block h-1 overflow-hidden bg-white/20 ${z.phase === "ask" ? "" : "invisible"}`}>
          <i className="block h-full origin-left bg-white transition-transform duration-200 ease-linear" style={{ transform: `scaleX(${z.left})` }} />
        </span>
        <div aria-live="polite" className={`flex items-center justify-center px-4 text-center ${small ? "min-h-[56px] pb-1.5 pt-2.5" : "min-h-[72px] pb-2.5 pt-3.5"}`}>
          <b key={q.id} className={`gl-in block text-balance font-bold leading-[1.18] ${q.ask.length > 62 || small ? "gl-17" : "gl-20"}`}>
            {q.ask}
          </b>
        </div>
      </div>
      <p role="status" data-order={z.told ?? undefined} className="sr-only">
        {over && `${q.answers[q.right].label}, ${q.answers[q.right].n} to ${q.answers[1 - q.right].n}. ${z.told ? `${z.told.replace(/^./, (x) => x.toUpperCase())}` : ""}`}
      </p>
      <div role="group" className="relative flex bg-[#0b1018]/95" style={{ perspective: 700 }}>
        {q.answers.map((a, i) => {
          const on = z.mine === i;
          const right = over && q.right === i;
          const wrong = over && !right;
          return (
            <button
              key={`${q.id}${i}`}
              type="button"
              data-answer={i}
              data-right={right || undefined}
              aria-pressed={on}
              disabled={z.phase !== "ask"}
              onClick={() => onPick(i as 0 | 1)}
              style={{ clipPath: CUT[i], background: right ? "color-mix(in oklab, var(--good) 34%, #0b1018)" : wrong ? "#0f141e" : on ? "#3a4457" : "#141a26" }}
              className={`relative flex ${small ? "min-h-[58px]" : "min-h-[70px]"} py-1.5 min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:shadow-[inset_0_0_0_3px_#fff] focus-visible:outline-none ${i ? "-ml-[11px] flex-row-reverse pl-7 pr-3 text-right" : "pl-3 pr-6"} nd-press`}
            >
              <span aria-hidden className={`absolute inset-x-0 top-0 z-10 block ${right ? "h-1 bg-good" : on ? "h-1 bg-white" : "h-px bg-white/50"}`} />
              {/* The floor swings down from under them, with its own words beneath: never a hole beside the answer. */}
              {wrong ? <span className="flex min-w-0 flex-1 items-center gap-2.5 opacity-60 [flex-direction:inherit]">{face(a, i, false)}</span> : face(a, i, right)}
              {wrong && (
                <span aria-hidden className={`gl-lid pointer-events-none absolute inset-0 flex items-center gap-2.5 ${i ? "flex-row-reverse pl-7 pr-3 text-right" : "pl-3 pr-6"}`} style={{ background: on ? "#3a4457" : "#141a26", transformOrigin: i ? "100% 0" : "0 0" }}>
                  {face(a, i, false)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      </div>
      {rows.length > 0 && (
        <div className={z.more === "fold" ? "gl-shut" : "gl-open"}>
          <Compare rows={rows} colours={colours} next={{ ...z.next, onNext }} />
        </div>
      )}
    </section>
  );
}
