"use client";

// A slate of the call sheet (docs/PLAN-getting-it-ready.md, the user's pick A; the one look of anything still on its way: coming.tsx): the show's
// colour as the angled tag, a part's name on the plate, and its mark at the end: a red light on the one being got, a check stamped on what's in,
// and on one still to come, when. `--show` is the show's colour, set by whatever holds it.
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { StepState } from "@/lib/season-fill";

/** The step's mark on its slate: a red tally light while it works, a check stamped when it lands, when for one still to come. */
function SlateMark({ state, count, when }: { state: StepState; count?: string | null; when?: string | null }) {
  if (state === "working")
    return (
      <span className="flex flex-none items-center gap-1.5 text-detail font-bold tabular-nums text-plate-muted">
        {count}
        <i className="nd-tally size-2.5 rounded-full bg-live" aria-label="Working on it" />
      </span>
    );
  if (state === "done")
    return (
      <span className="flex flex-none items-center gap-2 text-detail font-bold tabular-nums text-plate-muted">
        {count}
        <span className="nd-stamp grid size-6 place-items-center rounded-[3px] bg-plate-foreground text-plate" aria-label="In">
          <Check className="size-4" strokeWidth={3} aria-hidden />
        </span>
      </span>
    );
  if (state === "stuck") return <span className="flex-none text-detail font-bold text-live">Stopped</span>;
  return <span className="flex-none text-right text-detail font-semibold text-muted-foreground">{count ?? when ?? "Next"}</span>;
}

/** One part: its tag, its name on the plate, its mark, and what it's found below. */
export function Slate({
  step,
  state,
  index,
  title,
  count,
  when,
  progress,
  children,
}: {
  step: string;
  state: StepState;
  index: number;
  title: string;
  count?: string | null;
  /** One still to come: when ("By 12:00 PM tomorrow"). */
  when?: string | null;
  /** The cue bar under the plate while it works (0 to 1); it runs out to the end as the step lands, then fades. */
  progress?: number | null;
  children?: ReactNode;
}) {
  // A step still to come is a ghost of its plate (a rundown's "up next"), not a greyed-out one.
  if (state === "next") {
    return (
      <section data-slate={step} data-state={state}>
        <div className="flex items-stretch [--tag-slant:6px]">
          <span aria-hidden className="tag-cut w-3.5 flex-none bg-[color-mix(in_srgb,var(--show)_45%,var(--card))]" />
          <div className="tag-tuck flex min-h-11 flex-1 items-center justify-between gap-2 bg-[color-mix(in_srgb,var(--plate)_9%,var(--card))] py-1.5 pl-3 pr-4 text-foreground/70 [clip-path:polygon(0_0,100%_0,calc(100%_-_9px)_100%,0_100%)]">
            <b className="type-caption text-[19px] leading-none">{title}</b>
            <SlateMark state={state} count={count} when={when} />
          </div>
        </div>
        {children && <div className="mt-2 pl-3">{children}</div>}
      </section>
    );
  }
  const cue = state === "working" ? (progress ?? null) : state === "done" ? 1 : null;
  return (
    <section
      data-slate={step}
      data-state={state}
      className="nd-slate-in"
      // Re-keyed as its turn comes, so it slams in then.
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <div className="flex items-stretch [--tag-slant:6px]">
        <span aria-hidden className="tag-cut w-3.5 flex-none bg-[var(--show)]" />
        <div className="tag-tuck relative flex min-h-11 flex-1 items-center justify-between gap-2 overflow-hidden bg-plate py-1.5 pl-3 pr-4 text-plate-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_9px)_100%,0_100%)]">
          <b className="type-caption text-[19px] leading-none">{title}</b>
          <SlateMark state={state} count={count} />
          {/* The cue bar: along the plate's foot in the show's colour, an estimate while it works (never full until it's done). */}
          {cue != null && (
            <span aria-hidden data-cue={Math.round(cue * 100)} className={`absolute inset-x-0 bottom-0 h-[3px] transition-opacity duration-500 ${state === "done" ? "opacity-0 delay-500" : ""}`}>
              <span className="absolute inset-0 origin-left bg-[var(--show)] transition-transform duration-1000 ease-linear" style={{ transform: `scaleX(${cue})` }} />
            </span>
          )}
        </div>
      </div>
      {children && <div className="mt-2 pl-3">{children}</div>}
    </section>
  );
}
