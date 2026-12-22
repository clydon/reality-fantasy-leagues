"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { suggestionsFor } from "@/lib/game/suggested-moments.js";
import { FOCUS } from "./parts";
import { Group, PartLabel, Stepper } from "./setup";

// Your own moments (the user, 2026-11-18: "i do want sports to include custom moments ... oddities like fan ran on field"; the plan's
// E8, decision 26): a moment in a few words and its points, in Scoring's part (mock frames a-fantasy-scoring, d-scoring). Start sends
// them as `own` (server/own-moments.ts): each goes onto the couch's Make it ours copy worth 0 and scores its points in this game,
// answered and settled as the couch's own moments are: whoever runs the game says it happened, or two of you agree. A sport's draft
// scores by stats, so it has no place for them yet (BACKLOG 431).

export interface OwnMoment {
  label: string;
  points: number;
}

/** The most a start adds (server/own-moments.ts MAX_OWN). */
export const MAX_OWN = 5;

/** Suggestions in each world's own oddities: what its data never records (one list with the desk's Setup: suggested-moments.js). */
export { suggestionsFor };

/** The show's moments this game leaves out of its points, since no results say who did them (start-gallery leftOut): named, with the way
 *  to have one all the same where the couch can say it. */
export function LeftOut({ moments, own }: { moments: { id: string; label?: string }[]; own: boolean }) {
  if (!moments.length) return null;
  const many = moments.length > 1;
  return (
    <section data-gallery-left-out={moments.length} className="mt-8">
      <PartLabel>Left out</PartLabel>
      <Group data="left-out">
        {moments.map((m) => (
          <p key={m.id} className="flex min-h-[48px] items-center px-3.5 py-2 font-semibold leading-snug text-muted-foreground">{m.label ?? m.id}</p>
        ))}
      </Group>
      <p className="type-small mt-2 text-muted-foreground">
        {`The results don't say who, so ${many ? "these score" : "this scores"} nothing here.${own ? ` To play for ${many ? "one" : "it"}, add it below: the couch says who.` : ""}`}
      </p>
    </section>
  );
}

export function OwnMomentsPart({ flavor, moments, onChange, alone }: { flavor: string; moments: OwnMoment[]; onChange: (m: OwnMoment[]) => void; alone: boolean }) {
  const [text, setText] = useState("");
  const full = moments.length >= MAX_OWN;
  const add = (label: string) => {
    const l = label.trim().replace(/\s+/g, " ");
    if (l.length < 3 || full || moments.some((m) => m.label.toLowerCase() === l.toLowerCase())) return;
    onChange([...moments, { label: l, points: 1 }]);
    setText("");
  };
  const set = (i: number, m: Partial<OwnMoment>) => onChange(moments.map((x, j) => (j === i ? { ...x, ...m } : x)));
  const sugg = suggestionsFor(flavor).filter((s) => !moments.some((m) => m.label === s)).slice(0, 4);
  return (
    <section data-gallery-own-moments className="mt-8">
      <PartLabel aside={alone ? "your word settles them" : "the couch settles them"}>Your own moments</PartLabel>
      <Group data="own-moments">
        {moments.map((m, i) => (
          <div key={m.label} data-gallery-own-moment={i} className="flex min-h-[60px] items-center gap-2 py-1.5 pl-3.5 pr-1.5">
            <span className="min-w-0 flex-1">
              <b className="block font-bold leading-snug">{m.label}</b>
              {/* Who settles them is said once, over the group (BACKLOG 437: the tag wrapped three lines beside its stepper). */}
              <span className="text-[11.5px] font-extrabold uppercase tracking-[0.06em] text-good">Yours</span>
            </span>
            <Stepper data={`own-moment-${i}`} label={`Points for ${m.label}`} value={m.points} min={1} max={10} onSet={(v) => set(i, { points: Math.round(v) })} />
            <button type="button" aria-label={`Take off ${m.label}`} onClick={() => onChange(moments.filter((_, j) => j !== i))} className={`grid size-10 flex-none place-items-center text-muted-foreground ${FOCUS}`}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
        <form
          className="flex min-h-[52px] items-center gap-2 px-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            add(text);
          }}
        >
          <Plus className="size-[18px] flex-none text-muted-foreground" aria-hidden />
          <input data-gallery-own-input value={text} disabled={full} onChange={(e) => setText(e.target.value)} placeholder={full ? `Up to ${MAX_OWN} of your own` : "Add your own moment: Someone cries"} aria-label="Add your own moment" maxLength={60} enterKeyHint="done" className="h-11 min-w-0 flex-1 bg-transparent text-[15.5px] outline-none placeholder:text-muted-foreground" />
          {text.trim().length >= 3 && !full && (
            <button type="submit" data-gallery-own-add className={`nd-press h-9 flex-none rounded-[9px] bg-foreground/[0.12] px-3 text-body-small font-extrabold outline-[1.5px] -outline-offset-[1.5px] outline-foreground ${FOCUS}`}>
              Add
            </button>
          )}
        </form>
      </Group>
      {sugg.length > 0 && !full && (
        <div className="mt-2.5 flex flex-wrap gap-1.5" data-gallery-own-suggest>
          {sugg.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className={`nd-press inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-left text-body-small font-semibold outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-edge/70 ${FOCUS}`}>
              <Plus className="size-3.5 flex-none" aria-hidden /> {s}
            </button>
          ))}
        </div>
      )}
      <p className="mt-2.5 text-detail leading-snug text-muted-foreground">
        Each scores its points for whoever has that {flavor.startsWith("sport") ? "player" : "person"}. {alone ? "You run the game, so your word on it stands." : "Whoever runs the game says it happened, or two of you agree."}
      </p>
    </section>
  );
}
