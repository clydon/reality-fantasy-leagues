"use client";

import { useState } from "react";
import { Avatar } from "../ui/bars";
import { Btn } from "../ui/parts";
import type { ResultsAction, ResultsStage, ResultsView } from "@/lib/game/results-card";

// The results card (docs/design-round/diy-results-shape.md; docs/PLAN-diy.md round 1): Tonight's "Waiting for results" card and
// the three-stage bar under it, as one card for everyone on the couch. It says what's in for the newest aired episode, who
// brought it, and holds the one button that gets what's missing. Its words are src/lib/game/results-card.ts's.
//
// One height in every state (first-view R4): the title and the line each keep two lines' room, the track is always three
// stages, and the button's row and the quiet row are always there, so nothing under the card moves when results land. The
// button is the screen's yellow only when nothing is coming by itself (`must`); otherwise an outline.

/** One stage's bar: filled when it's in, a moving light while someone is getting it, two halves when answers disagree. */
function StageBar({ mark, landed }: { mark: ResultsStage["mark"]; landed: boolean }) {
  if (mark === "split")
    return (
      <span className="flex h-1 gap-1" aria-hidden>
        <i className="block h-1 flex-1 rounded-[2px] bg-foreground" />
        <i className="block h-1 flex-1 rounded-[2px] bg-foreground/35" />
      </span>
    );
  if (mark === "getting")
    return (
      <span className="block h-1 overflow-hidden rounded-[2px] bg-secondary" aria-hidden>
        <i className="rc-fetch block h-1 w-1/2 rounded-[2px] bg-foreground/70" />
      </span>
    );
  return <i className={`block h-1 rounded-[2px] ${mark === "in" ? `bg-foreground ${landed ? "rc-fill" : ""}` : "bg-secondary"}`} aria-hidden />;
}

const said = (s: ResultsStage) =>
  s.mark === "in" ? `in, ${s.under}` : s.mark === "getting" ? `${s.under} is getting it` : s.mark === "split" ? "two answers disagree" : "not in";

/** A stage, remembering whether it arrived after the card was already up: only then does its fill wipe in. */
function Stage({ s, first, late }: { s: ResultsStage; first: boolean; late: boolean }) {
  const [landed] = useState(late);
  return (
    <li data-stage={s.mark} aria-label={first ? `Aired, ${s.under}` : `${s.label}: ${said(s)}`}>
      <StageBar mark={s.mark} landed={landed} />
      <b className={`mt-2 block text-body-small leading-tight ${s.mark === "empty" ? "text-muted-foreground" : ""}`}>{s.label}</b>
      <small className="mt-0.5 flex h-[18px] items-center gap-1.5 text-xs text-muted-foreground">
        {s.face ? <Avatar id={s.face.id} name={s.face.name} size={16} /> : null}
        <span className="truncate">{s.under}</span>
      </small>
    </li>
  );
}

export function ResultsCard({ view, onAction, busy = false }: { view: ResultsView; onAction: (id: ResultsAction) => void; busy?: boolean }) {
  // How the stages stood when the card came up: one that differs from here on landed while the person was looking.
  const [first] = useState(() => view.stages.map((s) => s.mark));
  return (
    <section data-results-card={view.state} aria-label={view.label} className="rounded-[4px] bg-card p-4">
      {/* Two lines' room each, used or not. */}
      <h3 className="type-caption flex min-h-[48px] items-end text-[23px] leading-[1.04] text-balance">{view.title}</h3>
      <p data-results-line className="mt-1.5 min-h-[40px] text-sm leading-5 text-muted-foreground">
        {view.line}
      </p>
      <ol className="mt-3 grid grid-cols-3 gap-2" aria-label="How far the results are">
        {view.stages.map((s, i) => (
          // Keyed on its mark: a stage that lands is a new one, so its fill plays once, on the change only.
          <Stage key={`${i}-${s.mark}`} s={s} first={i === 0} late={first[i] !== s.mark} />
        ))}
      </ol>
      <Btn tone={view.primary.must ? "must" : "optional"} wide disabled={busy} data-results-action={view.primary.id} onClick={() => onAction(view.primary.id)} className="mt-4">
        {view.primary.label}
      </Btn>
      {/* The quiet row: who to tell, and the take-back. Always there, so the card's foot doesn't move. */}
      <div className="mt-1 flex min-h-11 items-center justify-center gap-5">
        {view.quiet.map((q) => (
          <button
            key={q.id}
            type="button"
            data-results-action={q.id}
            disabled={busy}
            onClick={() => onAction(q.id)}
            className="nd-press min-h-11 px-1 text-body-small font-bold text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground"
          >
            {q.label}
          </button>
        ))}
      </div>
    </section>
  );
}
