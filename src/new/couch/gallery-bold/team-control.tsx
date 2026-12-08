"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Minus, Plus } from "lucide-react";
import type { Spec } from "@/lib/game/start-gallery/index.js";
import { Btn } from "../../ui/parts";
import { toast } from "../../ui/toast";
import { draftOf, shareWords } from "./draft-words";
import { FOCUS, GROUP, ROW, Radio } from "./parts";

// Your team, as one control (D4b round 1: docs/design-round/team-control-spec.md, -first-view.md, -check.md). People decide a team in
// one thought ("5 each, you choose 3 to play"), so the catalog's three size settings (how many each, who scores, how many of them)
// are one control: the team drawn (a person a pick; the ones that score in bone, a lineup you set on a band), one sentence that says
// it, how many each against what the cast allows, and who scores, each way with what it asks of you every week.
//   - Every stop is our check's (the engine's): a way to score is offered only when the game plays that way (a game scored by place
//     counts everyone; one scored by moments counts "everyone" as its best N of N), a number stops where the game would fail, and
//     the cast's limit is said at the count, with Make it shared (the draft's own setting) there, stated in full and undone from
//     its toast.
//   - The number on a way is the number a tap on it starts with; switching ways keeps how many score.
// Used by Describe's "left open" (asked: its question names it) and the setup screen's Your team. Night first, Lower Third: bone
// for what scores, never a white block; one connected group for the ways.

type Way = "all" | "best" | "start";
/** A size setting of the catalog's `size` change, set in order: how many each, who scores, how many of them. */
export type TeamSet = [control: "each" | "plays" | "n", value: unknown];

/** The team as the spec has it. Your best N of N is everyone counting: how a game scored by moments counts the whole team. */
export function teamOf(spec: Spec) {
  const get = (spec.get ?? {}) as { each?: number; own?: string; order?: string };
  const count = (spec.count ?? null) as { start?: number; best?: number; all?: boolean } | null;
  const each = typeof get.each === "number" && get.each >= 1 ? get.each : 3;
  const base = { each, shared: get.own !== "exclusive", order: get.order ?? null };
  if (count && typeof count.start === "number") return { ...base, way: "start" as Way, n: Math.min(count.start, each), byBest: false };
  if (count && typeof count.best === "number" && count.best < each) return { ...base, way: "best" as Way, n: count.best, byBest: false };
  return { ...base, way: "all" as Way, n: each, byBest: !!count && typeof count.best === "number" };
}

/** The sentence that says the team, the same wherever the team is said (the control, the Your team row). */
export function teamLine(spec: Spec, person = "castaway", people = "castaways") {
  const t = teamOf(spec);
  const each = `${t.each} ${t.each === 1 ? person : people} each`;
  if (t.way === "all") return t.each === 1 ? each : `${each} · they all count`;
  return t.way === "best" ? `${each} · your best ${t.n} count each week` : `${each} · you choose ${t.n} to play each week`;
}

/** Where the best few sit among the team: spread along it, since whoever scores most counts, wherever they are. */
function spread(each: number, n: number) {
  const at = new Set(Array.from({ length: n }, (_, k) => Math.round(((k + 0.5) * each) / n - 0.5)));
  return Array.from({ length: each }, (_, i) => at.has(i));
}

/** A person: the gallery's own bust (icons.tsx), in bone when they score. */
function Person({ lit, size }: { lit: boolean; size: number }) {
  return (
    <svg data-team-seat data-lit={lit || undefined} viewBox="0 0 20 22" width={size} height={Math.round(size * 1.1)} fill="currentColor" className={`flex-none transition-colors duration-150 ${lit ? "text-foreground" : "text-foreground/30"}`}>
      <circle cx="10" cy="5.1" r="4.6" />
      <path d="M1.8 21.5v-3.6a8.2 7 0 0 1 16.4 0v3.6z" />
    </svg>
  );
}

/** The team, drawn: a picture, not a control. A lineup you set stands together on a band, the rest apart; your best few are lit
 *  wherever they fall; when they all count, all of them. */
function Drawing({ each, way, n }: { each: number; way: Way; n: number }) {
  const size = each <= 8 ? 26 : each <= 11 ? 21 : 17;
  const gap = each <= 8 ? "gap-1.5" : "gap-1";
  if (way === "start") {
    return (
      <div aria-hidden className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <span className="flex flex-col gap-1.5">
          <span className={`flex ${gap}`}>
            {Array.from({ length: n }, (_, i) => (
              <Person key={i} lit size={size} />
            ))}
          </span>
          <span data-team-band className="h-[3px] rounded-full bg-foreground" />
        </span>
        <span className={`flex ${gap}`}>
          {Array.from({ length: each - n }, (_, i) => (
            <Person key={i} lit={false} size={size} />
          ))}
        </span>
      </div>
    );
  }
  return (
    <div aria-hidden className={`flex flex-wrap ${gap}`}>
      {spread(each, way === "all" ? each : n).map((lit, i) => (
        <Person key={i} lit={lit} size={size} />
      ))}
    </div>
  );
}

/** − n +, the gallery's stepper (parts.tsx ControlView). A + that can't go on still answers: a short press and back, and a line
 *  says why (aria-disabled, so it's still reached and heard). */
function Stepper({ value, name, data, less, more, onLess, onMore, onStop }: { value: number; name: string; data: string; less: boolean; more: boolean; onLess: () => void; onMore: () => void; onStop: () => void }) {
  const plus = useRef<HTMLButtonElement>(null);
  return (
    <span className="flex flex-none items-center gap-1">
      <button type="button" data-team-step={`${data}-less`} aria-label={`Fewer ${name}`} disabled={!less} onClick={onLess} className={`grid size-11 place-items-center rounded-[10px] outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-35 ${FOCUS}`}>
        <Minus className="size-4" aria-hidden />
      </button>
      <b data-team-value={data} className="type-caption w-9 text-center text-[22px] tabular-nums">
        {value}
      </b>
      <button
        ref={plus}
        type="button"
        data-team-step={`${data}-more`}
        aria-label={`More ${name}`}
        aria-disabled={!more || undefined}
        onClick={() => {
          if (more) return onMore();
          // The app's nudge (globals.css nd-nudge): a short press and back, changing nothing.
          plus.current?.animate?.([{ transform: "scale(1)" }, { transform: "scale(.96)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 180, easing: "cubic-bezier(.2,.8,.3,1)" });
          onStop();
        }}
        className={`grid size-11 place-items-center rounded-[10px] outline-[1.5px] -outline-offset-[1.5px] outline-edge ${more ? "" : "opacity-35"} ${FOCUS}`}
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </span>
  );
}

export function TeamControl({ spec, pool, couch, person, people, apply, test, onShare, asked = false }: {
  spec: Spec;
  /** Castaways still in, as the viewer has seen them (the page's pool, through their mark: never a spoiler), and how many of you. */
  pool: number | null;
  couch: number | null;
  /** The show's words for its people ("castaway", "castaways"). */
  person: string;
  people: string;
  /** The size settings, in order, folded into the game at once. */
  apply: (sets: TeamSet[]) => void;
  /** Our check's word on the game with these settings: null when it plays, else why not (a problem it didn't have already). */
  test: (sets: TeamSet[]) => string | null;
  /** Make it shared (the draft's own setting): done at once; returns its undo. Null when it can't be. */
  onShare: (() => () => void) | null;
  /** On Describe, under its question: the question names it, so the control's own heading is for screen readers. */
  asked?: boolean;
}) {
  const t = teamOf(spec);
  const ids = useId();
  const lineRef = useRef<HTMLParagraphElement>(null);
  const wayRefs = useRef(new Map<Way, HTMLButtonElement | null>());
  // How many scored before a smaller team cut it, given back when the team grows again (cleared by a choice of your own).
  const [restore, setRestore] = useState<number | null>(null);
  // Why the last tap couldn't, said under what it tapped; a flash on the count's line when it's the cast's limit.
  const [why, setWhy] = useState<{ at: "each" | "n"; text: string } | null>(null);
  const [flash, setFlash] = useState(0);
  const [heard, setHeard] = useState("");

  const shared = t.shared;
  // The cast's limit: nobody sharing, the castaways still in split between you; shared, a team can't outnumber the cast.
  const limit = pool && couch ? (shared ? pool : Math.max(1, Math.floor(pool / couch))) : null;
  const atLimit = limit !== null && t.each >= limit;
  const nFrom = (each: number) => Math.max(1, Math.min(restore ?? t.n, each - 1));
  const eachSets = (e: number): TeamSet[] => (t.way === "all" ? (t.byBest ? [["each", e], ["n", e]] : [["each", e]]) : [["each", e], ["n", nFrom(e)]]);
  // The number a way starts with: from everyone counting, one less than the team; between the other two, how many score now.
  const startN = t.way === "all" ? Math.max(1, t.each - 1) : t.n;
  const views = useMemo(() => {
    // Each way as the game would have it, offered only when our check plays it. Everyone counting is { all } for a game scored
    // by place, and your best N of N for one scored by moments.
    const sets = new Map<Way, TeamSet[] | null>();
    sets.set("all", t.way === "all" ? [] : !test([["plays", "all"]]) ? [["plays", "all"]] : !test([["plays", "best"], ["n", t.each]]) ? [["plays", "best"], ["n", t.each]] : null);
    for (const w of ["best", "start"] as const) sets.set(w, t.way === w ? [] : t.each < 2 ? null : !test([["plays", w], ["n", startN]]) ? [["plays", w], ["n", startN]] : null);
    const moreEach = atLimit ? (shared ? `Only ${pool} ${people} still in` : "cast") : test(eachSets(t.each + 1));
    const lessEach = t.each <= (t.way === "all" ? 1 : 2) ? "least" : test(eachSets(t.each - 1));
    const moreN = t.way === "all" ? "least" : t.n + 1 > t.each - 1 ? `All ${t.each} would be "They all count"` : test([["n", t.n + 1]]);
    return { sets, moreEach, lessEach, moreN };
    // test reads the game it was made for: the spec, and the team's numbers read from it, are what change its answers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec, pool, couch, restore]);
  const ways = (["all", "best", "start"] as const).filter((w) => views.sets.get(w) !== null);

  const done = (sets: TeamSet[]) => {
    setWhy(null);
    apply(sets);
  };
  const setEach = (e: number) => {
    // A smaller team that cuts how many score remembers how many, for when it grows again.
    if (t.way !== "all" && e - 1 < t.n) setRestore(Math.max(restore ?? 0, t.n));
    done(eachSets(e));
  };
  const setWay = (w: Way) => {
    const sets = views.sets.get(w);
    if (!sets || w === t.way) return;
    setRestore(null);
    done(sets);
  };
  const setN = (v: number) => {
    setRestore(null);
    done([["n", v]]);
  };
  const share = () => {
    if (!onShare) return;
    const undo = onShare();
    setWhy(null);
    // The same act as choosing "Everyone picks their own" in the draft control, in the same words (round 2: draft-words.ts).
    toast(shareWords(spec, person).toast, { undo });
    lineRef.current?.focus({ preventScroll: true });
  };
  const stop = (at: "each" | "n", reason: string | null) => {
    if (reason === "cast") {
      setFlash((x) => x + 1);
      setHeard(`Up to ${limit} each when nobody shares. Make it shared for more.`);
      return;
    }
    if (reason && reason !== "least") {
      setWhy({ at, text: reason });
      setHeard(reason);
    }
  };
  const onWayKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = ways.indexOf(t.way as (typeof ways)[number]);
    const to = e.key === "ArrowDown" || e.key === "ArrowRight" ? ways[(i + 1) % ways.length] : e.key === "ArrowUp" || e.key === "ArrowLeft" ? ways[(i - 1 + ways.length) % ways.length] : e.key === "Home" ? ways[0] : e.key === "End" ? ways[ways.length - 1] : null;
    if (!to) return;
    e.preventDefault();
    setWay(to);
    wayRefs.current.get(to)?.focus();
  };

  const castLine =
    limit === null
      ? shared
        ? `Anyone can have the same ${person}.`
        : `Each ${person} goes to one of you.`
      : shared
        ? `${draftOf(spec).way === "draw" ? `Anyone can be dealt the same ${person}` : `Anyone can have the same ${person}`}.${atLimit ? ` Only ${pool} still in.` : ""}`
        : `${pool} ${people} still in for ${couch} of you: up to ${limit} each when nobody shares.`;
  const shown = (w: "best" | "start") => (t.way === w ? t.n : startN);
  const wayWords: Record<Way, { title: string; asks: string }> = {
    all: { title: "They all count", asks: "Nothing to do each week" },
    best: { title: `Your best ${shown("best")} count`, asks: "Nothing to do each week" },
    start: { title: `You choose ${shown("start")} to play`, asks: `Pick your ${shown("start")} before each episode` },
  };

  return (
    <div data-team-control className="flex flex-col">
      <span className="sr-only" aria-live="polite">
        {heard}
      </span>
      {/* The team, drawn and said: the picture for a glance, the sentence for the rest (and for a screen reader, on every change). */}
      <Drawing each={t.each} way={t.way} n={t.n} />
      <p ref={lineRef} tabIndex={-1} data-team-line aria-live="polite" className="mt-2.5 text-[17px] font-semibold leading-snug outline-none">
        {teamLine(spec, person, people)
          .split(" · ")
          .map((part, i, all) => (i < all.length - 1 ? `${part} · ` : <span key={i} className="inline-block">{part}</span>))}
      </p>

      {/* How many each, against what the cast allows. */}
      <div className="mt-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[15px] font-semibold">How many each</span>
          <Stepper value={t.each} name={`${people} each`} data="each" less={views.lessEach === null} more={views.moreEach === null} onLess={() => setEach(t.each - 1)} onMore={() => setEach(t.each + 1)} onStop={() => stop("each", views.moreEach)} />
        </div>
        <p key={flash} data-team-limit={limit !== null || undefined} className={`mt-1.5 rounded-[3px] text-[14px] leading-snug text-pretty ${atLimit ? "text-foreground" : "text-muted-foreground"}`} style={flash ? { animation: "team-flash 700ms ease-out" } : undefined}>
          {castLine}
        </p>
        {atLimit && !shared && onShare && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <Btn tone="optional" data-team-share onClick={share} className="h-11 px-3.5">
              Make it shared
            </Btn>
            <span className="min-w-0 flex-1 basis-40 text-[13px] leading-snug text-muted-foreground">{shareWords(spec, person).line}</span>
          </div>
        )}
        {why?.at === "each" && <p className="mt-1.5 text-[14px] leading-snug text-foreground">{why.text}</p>}
      </div>

      {/* Who scores each week: the ways the game plays, each with what it asks of you; how many score, under the group, named for
          the way chosen (a row of the group read as the row above's). */}
      {ways.length > 1 ? (
        <div className="mt-5">
          <p id={`${ids}-ways`} className={asked ? "sr-only" : "mb-2 text-[15px] font-semibold"}>
            Who scores each week
          </p>
          <div className={asked ? "overflow-hidden rounded-[6px] outline-1 -outline-offset-1 outline-input" : GROUP}>
            <div role="radiogroup" aria-labelledby={`${ids}-ways`}>
              {ways.map((w) => {
                const on = t.way === w;
                return (
                  <button
                    key={w}
                    ref={(el) => {
                      wayRefs.current.set(w, el);
                    }}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-labelledby={`${ids}-${w}`}
                    aria-describedby={`${ids}-${w}-asks`}
                    tabIndex={on ? 0 : -1}
                    data-team-way={w}
                    onClick={() => setWay(w)}
                    onKeyDown={onWayKey}
                    className={`${ROW} min-h-[60px] py-2.5 ${on ? "bg-foreground/[0.08]" : "active:bg-foreground/[0.04]"}`}
                  >
                    <span className="min-w-0 flex-1">
                      <b id={`${ids}-${w}`} className="block text-[15px] font-semibold leading-snug">
                        {wayWords[w].title}
                      </b>
                      <span id={`${ids}-${w}-asks`} className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                        {wayWords[w].asks}
                      </span>
                    </span>
                    <Radio on={on} />
                  </button>
                );
              })}
            </div>
          </div>
          {t.way !== "all" && (
              <div data-team-n-row className="mt-3 flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold leading-snug">{t.way === "best" ? "How many count" : "How many play"}</span>
                  <span className={`mt-0.5 block text-[13px] leading-snug ${why?.at === "n" ? "text-foreground" : "text-muted-foreground"}`}>
                    {why?.at === "n" ? why.text : t.way === "best" ? "Whoever scores most that week" : "Miss a week and your last lineup plays again"}
                  </span>
                </span>
                <Stepper value={t.n} name={t.way === "best" ? "that count" : "that play"} data="n" less={t.n > 1} more={views.moreN === null} onLess={() => setN(t.n - 1)} onMore={() => setN(t.n + 1)} onStop={() => stop("n", views.moreN)} />
              </div>
          )}
        </div>
      ) : (
        <p data-team-ways-one className="mt-5 text-[15px] leading-snug">
          <b className="font-semibold">They all count</b>
          <span className="text-muted-foreground"> · nothing to do each week</span>
        </p>
      )}
    </div>
  );
}
