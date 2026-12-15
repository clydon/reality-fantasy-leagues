"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import type { CheckMoment, ResultsCheck } from "@/lib/server/results-check";
import { Face } from "../show/parts";

// An episode looked up again: the old answer and the new one, put as plain choices (docs/design-round/look-again-shape.md; the user,
// 2026-12-15: "we want the user action to be so clear a grandma who can't figure out how to open a pdf would understand what
// happens"). Three rules, and every row keeps them:
//   - a tick means it counts, whichever answer it came from: never "add" on one row and "take out" on the next;
//   - what won't count is crossed out, as it's ticked and unticked: the list always reads as it will be once it's saved;
//   - two answers to one thing are two lines to pick from, each saying whose it is.
// Nobody's answer is called wrong: a new one may only have missed something, so what only the old one has starts ticked.

export type CompareMoment = CheckMoment & { byHand?: boolean };

const short = (label: string) => label.replace(/\s*\([^)]*\)\s*$/, "");
const lower = (s: string) => s.trim().toLowerCase();
const first = (name: string) => name.split(" ")[0];
const isExit = (m: CompareMoment) => m.kind === "elimination" || m.kind === "noexit";

/** Every row the two answers don't share. */
export const differences = (all: CompareMoment[]) => all.filter((m) => m.mark === "missed" || m.mark === "wrong" || m.mark === "differs" || m.mark === "split");

function Words({ gone, children }: { gone: boolean; children: ReactNode }) {
  return gone ? <s className="text-muted-foreground decoration-foreground/70 decoration-2">{children}</s> : <>{children}</>;
}

/** One line to tick (a box) or to pick (a circle): what it says, whose it is, and crossed out when it won't count. */
function Line({ on, round, what, who, plain, face, onClick, name, k }: { face?: { src: string | null; name: string }; on: boolean; round?: boolean; what: ReactNode; who?: ReactNode; /** A long text isn't crossed out: it dims. */ plain?: boolean; onClick: () => void; name: string; k: string }) {
  return (
    <button
      type="button"
      role={round ? "radio" : "checkbox"}
      aria-checked={on}
      aria-label={name}
      data-line={k}
      onClick={onClick}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-background/70 px-3 py-2.5 text-left first:border-t-0"
    >
      {face && <Face src={face.src} name={face.name} className={`size-14 flex-none rounded-[4px] text-[20px] motion-safe:transition-opacity ${on ? "" : "opacity-50 grayscale"}`} />}
      <span className={`min-w-0 flex-1 motion-safe:transition-opacity ${plain && !on ? "opacity-55" : ""}`}>
        <span className={`block leading-snug ${plain ? "text-[15px]" : "text-[16px] font-bold"}`}>{plain ? what : <Words gone={!on}>{what}</Words>}</span>
        {who && <small className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{who}</small>}
      </span>
      <span aria-hidden className={`grid size-7 flex-none place-items-center outline-2 -outline-offset-2 ${round ? "rounded-full" : "rounded-[4px]"} ${on ? "bg-foreground/10 outline-foreground/80" : "outline-foreground/50"}`}>
        {on && (round ? <i className="size-3.5 rounded-full bg-foreground" /> : <Check className="size-5" strokeWidth={3.5} />)}
      </span>
    </button>
  );
}

/** Both answers have it and tell it differently: two lines, one picked. `on`: the new one is. */
export function Pick({ m, on, set }: { m: CompareMoment; on: boolean; set: (on: boolean) => void }) {
  const how = m.theirMethod != null;
  const ask = how ? (m.kind === "elimination" ? `How did ${first(m.name)} leave?` : `Which is right for ${first(m.name)}?`) : `${short(m.label)}: how many?`;
  const was = how ? short(m.method ?? m.label) : String(m.units ?? 1);
  const now = how ? short(m.theirMethod!) : String(m.theirUnits);
  return (
    <div role="radiogroup" aria-label={ask} data-pick={m.key} className="border-t border-background/70">
      <p className="px-3 pb-0.5 pt-3 text-[14px] text-muted-foreground">{ask}</p>
      <Line round k={`${m.key}|old`} on={!on} what={was} who="What you have now" name={`${was}, what you have now`} onClick={() => set(false)} />
      <Line round k={`${m.key}|new`} on={on} what={now} who="The new answer" name={`${now}, the new answer`} onClick={() => set(true)} />
    </div>
  );
}

/** Whose a tick row is, and what that means, in a line. */
const whose = (m: CompareMoment) =>
  m.byHand ? "Added by you" : m.clash ? `The new answer isn't sure: it says ${first(m.name)} left, and that they didn't` : m.inGames ? `You have this now. The new answer doesn't${m.locked ? ". Set by hand" : ""}` : "New. You don't have this now";

const Panel = ({ children, ...rest }: { children: ReactNode } & Record<`data-${string}`, string | boolean>) => (
  <section {...rest} className="overflow-hidden rounded-[4px] bg-secondary">
    {children}
  </section>
);
const Heading = ({ children }: { children: ReactNode }) => <h3 className="type-caption pb-2 pt-6 text-[19px] tracking-[0.02em]">{children}</h3>;

export function CompareList({
  data,
  all,
  hide,
  onShowNames,
  stands,
  setStands,
  takesNew,
  pickNew,
  story,
  setStory,
  onPerson,
  onLeave,
}: {
  data: ResultsCheck;
  all: CompareMoment[];
  hide: boolean;
  onShowNames: () => void;
  /** Whether a result will count once it's saved. */
  stands: (m: CompareMoment) => boolean;
  setStands: (m: CompareMoment, on: boolean) => void;
  /** Whether the new way of telling one is picked. */
  takesNew: (m: CompareMoment) => boolean;
  pickNew: (m: CompareMoment, on: boolean) => void;
  story: boolean;
  setStory: (on: boolean) => void;
  onPerson: (name: string) => void;
  onLeave: () => void;
}) {
  const [rest, setRest] = useState(false);
  const unsaid = all.filter((m) => m.inGames && m.mark === "unchecked" && stands(m));
  const listed = all.filter((m) => differences([m]).length > 0 || m.byHand || (m.mark === "unchecked" && m.inGames && !stands(m)));
  // Who left, when the two don't agree: one question, everyone's name in it.
  const left = listed.filter((m) => m.exits && isExit(m));
  const others = listed.filter((m) => !left.includes(m));
  const people = data.people.filter((p) => others.some((m) => lower(m.name) === lower(p.name)));
  const recap = data.recap;
  const leave = (
    <button type="button" data-check-keep onClick={onLeave} className="nd-press mt-3 inline-flex min-h-12 items-center text-[15px] font-bold underline decoration-input underline-offset-[3px]">
      Leave everything as it was
    </button>
  );
  if (hide)
    return (
      <div data-check-hidden>
        <p className="pt-1 text-[16px] leading-snug">You haven&apos;t watched this one yet, so what&apos;s different is hidden.</p>
        <p className="pt-3 text-[15px] leading-snug text-muted-foreground">If you save now, everything new is added, and where the two answers disagree on a detail, the new one is used. Nothing you have is taken out.</p>
        <button type="button" data-check-show-names onClick={onShowNames} className="nd-press mt-4 flex min-h-[52px] w-full items-center justify-center rounded-[3px] px-4 text-[15px] font-bold outline-1 -outline-offset-1 outline-input">
          Show me anyway
        </button>
        {leave}
      </div>
    );
  return (
    <div data-compare>
      <p className="pb-3 pt-1 text-[16px] leading-snug">
        <b>Ticked</b> counts. <s className="text-muted-foreground decoration-foreground/70 decoration-2">Crossed out</s> doesn&apos;t.
      </p>
      {left.length > 0 && (
        <>
          <h3 className="type-caption pb-1 text-[19px] tracking-[0.02em]">Who left?</h3>
          <p className="pb-2 text-[14px] leading-snug text-muted-foreground">The two answers don&apos;t agree. Tick who really left.</p>
          <Panel data-compare-left>
            {left.map((m) => (
              <Line key={m.key} k={m.key} on={stands(m)} face={m.kind === "noexit" ? undefined : { src: data.people.find((p) => lower(p.name) === lower(m.name))?.photo ?? null, name: m.name }} what={m.kind === "noexit" ? "Nobody" : `${m.name} · ${short(m.label)}`} who={m.inGames ? "What you have now" : "The new answer"} name={`${m.kind === "noexit" ? "Nobody left" : `${m.name}, ${m.label}`}, ${m.inGames ? "what you have now" : "the new answer"}`} onClick={() => setStands(m, !stands(m))} />
            ))}
          </Panel>
          <div className="h-5" />
        </>
      )}
      <div className="flex flex-col gap-2.5">
        {people.map((p) => {
          const rows = others.filter((m) => lower(m.name) === lower(p.name));
          return (
            <Panel key={p.name} data-check-person={p.name}>
              <button type="button" aria-label={`${p.name}. Opens everything they did`} onClick={() => onPerson(p.name)} className="nd-press flex min-h-[72px] w-full items-center gap-3 px-3 py-2 text-left">
                <Face src={p.photo} name={p.name} className="size-14 flex-none rounded-[4px] text-[20px]" />
                <b className="type-caption min-w-0 flex-1 text-[19px] tracking-[0.02em]">{p.name}</b>
                <ChevronRight aria-hidden className="size-5 flex-none text-muted-foreground" />
              </button>
              {rows.map((m) =>
                m.mark === "differs" ? (
                  <Pick key={m.key} m={m} on={takesNew(m)} set={(on) => pickNew(m, on)} />
                ) : (
                  <div key={m.key} className="border-t border-background/70">
                    <Line k={m.key} on={stands(m)} what={`${short(m.label)}${m.units != null && m.units > 1 ? ` · ${m.units}` : ""}`} who={whose(m)} name={`${m.name}, ${m.label}. ${whose(m)}`} onClick={() => setStands(m, !stands(m))} />
                  </div>
                )
              )}
            </Panel>
          );
        })}
      </div>
      {recap && (
        <>
          <Heading>What happened</Heading>
          {recap.was ? (
            <>
              <p className="pb-2 text-[14px] leading-snug text-muted-foreground">Pick the one to show.</p>
              <Panel data-compare-recap>
                <div role="radiogroup" aria-label="What happened: which one to show">
                  <Line round plain k="recap|old" on={!story} what={recap.was} who="What you have now" name="The one you have now" onClick={() => setStory(false)} />
                  <Line round plain k="recap|new" on={story} what={recap.now} who="The new answer" name="The new one" onClick={() => setStory(true)} />
                </div>
              </Panel>
            </>
          ) : (
            <Panel data-compare-recap>
              <Line plain k="recap|new" on={story} what={recap.now} who="New. There isn't one now" name="The new one" onClick={() => setStory(!story)} />
            </Panel>
          )}
        </>
      )}
      {unsaid.length > 0 && (
        <div className="mt-6">
          <Panel data-check-unsaid>
            <button type="button" aria-expanded={rest} onClick={() => setRest(!rest)} className="nd-press flex min-h-[60px] w-full items-center gap-3 px-3 py-2.5 text-left">
              <span className="min-w-0 flex-1 text-[15px] leading-snug">
                The new answer doesn&apos;t mention {unsaid.length} other {unsaid.length === 1 ? "thing" : "things"} you have. <b>{unsaid.length === 1 ? "It stays." : "They stay."}</b>
              </span>
              <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground motion-safe:transition-transform ${rest ? "rotate-180" : ""}`} />
            </button>
            {rest &&
              unsaid.map((m) => (
                <button key={m.key} type="button" onClick={() => onPerson(m.name)} className="nd-press flex min-h-[48px] w-full items-center justify-between gap-3 border-t border-background/70 px-3 py-2 text-left text-[15px]">
                  <span className="min-w-0">
                    {m.name} · {short(m.label)}
                  </span>
                  <ChevronRight aria-hidden className="size-4 flex-none text-muted-foreground" />
                </button>
              ))}
          </Panel>
        </div>
      )}
      <p className="pt-5 text-[14px] leading-snug text-muted-foreground">Everything else is the same in both.</p>
      {leave}
    </div>
  );
}
