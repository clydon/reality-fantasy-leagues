"use client";

// The lobby's trivia, drawn (docs/design-round/guests-shape.md, "Trivia, picked"; in the lab: trivia-parts.tsx, lobby.tsx): the question sitting on
// its two answers, one block under the thumb, and what the pile over it does about them. Everybody's grey till they've tapped; when the time's up they
// run, each as long after as they took to tap, and the last goes alone: nobody has to be told who that was (the user, 2026-12-23: "We don't need to
// label the time"). Then the wrong half drops open.
import { useEffect, useMemo, useState } from "react";
import { Check, Users } from "lucide-react";
import { QUIZ, type Who } from "../../../rooms/src/protocol";
import { Face } from "../../new/show/parts";
import { headshotOf } from "../../new/sports/midgame/parts";
import type { Told } from "./link";
import { Fit, textScale } from "../parts";
import { LEAGUE } from "../sports";
import { crownsOf, runsOf, tableOf, written, type Answer, type Pool, type Question, type Scored, type Went } from "./trivia";

/** How long nobody's seen of whoever was wrong. */
const BACK_MS = 1_900;
export interface Quizzing {
  /** The one that's up; null where this phone's numbers can't write it. */
  q: Question | null;
  /** "ask" while it can be answered, "run" as they go, "over" with the answer up. */
  phase: "ask" | "run" | "over";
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
  table: Scored[];
  crowns: string[];
  /** Nobody's playing: it waits to be asked. */
  rest: boolean;
  /** Which it is, so each one's animals hop once. */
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
export function useQuiz(o: { told: Told; pool: Pool | null; at: () => number; who: Who[]; mine: { n: number; a: 0 | 1 } | null; on: boolean }): Quizzing | null {
  const { told, pool, at, who, mine, on } = o;
  const quiz = told.quiz;
  const [now, setNow] = useState(at);
  const live = on && !!quiz && quiz.k >= 0 && !!pool;
  const running = live && !!quiz.shut;
  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => setNow(at()), running ? 50 : 200);
    return () => window.clearInterval(id);
  }, [live, running, at]);
  const before = useMemo(() => (quiz && pool ? scoredOf(quiz, pool, quiz.k) : null), [quiz, pool]);
  const after = useMemo(() => (quiz && pool ? scoredOf(quiz, pool) : null), [quiz, pool]);
  const q = useMemo(() => (live ? written(quiz.ids[quiz.k] ?? "", pool) : null), [live, quiz, pool]);
  const went: Went[] | null = live && quiz.shut ? (quiz.said[quiz.k] ?? null) : null;
  const runs = useMemo(() => (went ? runsOf(went) : null), [went]);
  const falls = useMemo(() => {
    const n: Record<string, number> = {};
    if (quiz && after) for (const [k, xs] of Object.entries(quiz.said)) if (Number(k) < quiz.k) for (const [id, a] of xs) if (after.rights[Number(k)] != null && a !== after.rights[Number(k)]) n[id] = (n[id] ?? 0) + 1;
    return n;
  }, [quiz, after]);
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
  const side = new Map((went ?? []).map(([id, a]) => [id, a]));
  const names = order.map((id) => (id === told.me ? "you" : (who.find((w) => w.id === id)?.name ?? ""))).filter(Boolean);
  // Whoever went through the floor is back in from the top before the next one, not after it.
  const back = into >= whole + BACK_MS;
  const own = went?.find((x) => x[0] === told.me);
  const scored = over ? after : before;
  return {
    q,
    phase,
    left: quiz.shut ? 0 : Math.max(0, Math.min(1, (quiz.closes - t) / QUIZ.ask)),
    mine: own ? own[1] : mine?.n === quiz.k ? mine.a : null,
    grey: new Set(who.filter((w) => !inIt.has(w.id)).map((w) => w.id)),
    run: runs ? { order, gone, side } : null,
    fate: over && q ? new Map([...side].flatMap(([id, a]): [string, "up" | "down"][] => (a === q.right ? [[id, "up"]] : back ? [] : [[id, "down"]]))) : null,
    falls: back ? again : falls,
    told: over && names.length > 1 ? `${names.slice(0, -1).join(", ")}, then ${names.at(-1)}` : null,
    counts: [0, 1].map((a) => [...side.values()].filter((x) => x === a).length) as [number, number],
    table: scored.table,
    crowns: scored.crowns,
    rest: !!quiz.rest && over && into >= whole + QUIZ.over,
    k: quiz.k,
  };
}

const CUT = ["polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)", "polygon(14px 0,100% 0,100% 100%,0 100%)"];
const Tick = ({ className }: { className: string }) => (
  <i className={`grid size-5 place-items-center rounded-full bg-good text-good-foreground ${className}`}>
    <Check className="size-3.5" strokeWidth={4} aria-hidden />
  </i>
);
/** The question on its answers, its time along its own top edge. Nothing in it moves till the time's up. */
export function Trivia({ z, small, onPick }: { z: Quizzing; small: boolean; onPick: (a: 0 | 1) => void }) {
  const q = z.q;
  if (!q) return null;
  const over = z.phase === "over";
  const face = (a: Answer, i: number, right: boolean) => (
    <>
      <span className="relative block flex-none">
        <Face src={headshotOf(LEAGUE, a.who)} name={a.label} alt="" className={`block rounded-[2px] bg-white/10 ${small ? "size-10" : "size-[50px]"}`} />
        {right && <Tick className={`absolute -top-1.5 ${i ? "-left-1.5" : "-right-1.5"}`} />}
      </span>
      <span className="min-w-0 flex-1">
        {/* As large as there's room for, never cut: half the question is who they are. */}
        <b className="type-caption block leading-none">
          <Fit max={(a.label.length > 7 ? 17 : 22) * textScale()}>{a.label}</Fit>
        </b>
        {over && (
          <span className={`gl-roll mt-1.5 flex items-baseline gap-2 whitespace-nowrap leading-none ${i ? "justify-end" : ""}`}>
            <b className="type-num gl-22 leading-none">{a.n}</b>
            <span className="flex items-baseline gap-1 text-detail font-semibold text-white/85">
              <Users className="hidden size-3 self-center max-[374px]:block" strokeWidth={3} aria-hidden />
              {z.counts[i]}
              <span className="max-[374px]:sr-only">of you</span>
            </span>
          </span>
        )}
      </span>
    </>
  );
  return (
    <section aria-label="Trivia" data-trivia={z.phase} data-asked={q.id} className="flex-none">
      <div className="relative bg-[#0b1018]/95">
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
    </section>
  );
}
