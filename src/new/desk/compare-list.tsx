"use client";

import { useState, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import type { CheckMoment, ResultsCheck } from "@/lib/server/results-check";
import { Face } from "../show/parts";

// An episode looked up again: the old answer and the new one, put as plain choices (docs/design-round/look-again-shape.md; the user,
// 2026-12-15: "we want the user action to be so clear a grandma who can't figure out how to open a pdf would understand what
// happens"). Three rules, and every row keeps them:
//   - a tick means it counts, whichever answer it came from: never "add" on one row and "take out" on the next;
//   - what won't count is crossed out, as it's ticked and unticked: the list always reads as it will be once it's saved;
//   - two answers to one thing are two lines to pick from, each saying whose it is.
// Nobody's answer is called wrong: a new one may only have missed something, so what only the old one has starts ticked. And what's settled
// stays until somebody picks the other (the user, 2026-12-31: a wrong answer came back with every line ticked): a conflict always starts on Old.
// And no explaining (the user, the same day: "if the UI needs a lot of words to explain then it isn't a good UI"): a line is what
// happened and its tick, under a heading that says why it's here (the user: "sections of conflicting results, new results, did not come
// up in new results"). Old and New are said only where the two sit side by side.

export type CompareMoment = CheckMoment & { byHand?: boolean };

const short = (label: string) => label.replace(/\s*\([^)]*\)\s*$/, "");
const lower = (s: string) => s.trim().toLowerCase();
const isExit = (m: CompareMoment) => m.kind === "elimination" || m.kind === "noexit";

/** Every row the two answers don't share. */
export const differences = (all: CompareMoment[]) => all.filter((m) => m.mark === "missed" || m.mark === "wrong" || m.mark === "differs" || m.mark === "split");

function Words({ gone, children }: { gone: boolean; children: ReactNode }) {
  return gone ? <s className="text-muted-foreground decoration-foreground/70 decoration-2">{children}</s> : <>{children}</>;
}

/** Whose it is: what's there now (or a person put there), the new answer's, or something the new answer says both ways. Nothing where both have it. */
type Tag = "Old" | "New" | "Not sure" | "By hand" | "Taken out";
const tagOf = (m: CompareMoment): Tag | undefined => (m.clash ? "Not sure" : m.inGames && m.locked ? "By hand" : m.inGames ? (m.mark === "ok" ? undefined : "Old") : m.struck ? "Taken out" : "New");
/** What a row is called aloud: whose it is after what it says. */
const aloud = (words: string, m: CompareMoment) => [words, tagOf(m)].filter(Boolean).join(", ");

/** One line to tick (a box) or to pick (a circle): what it says, whose it is, and crossed out when it won't count. */
function Line({ on, round, what, tag, plain, face, onClick, name, k }: { /** Whose it is, where the row stands alone: their face and their name over what happened. */ face?: { src: string | null; name: string }; on: boolean; round?: boolean; what: ReactNode; tag?: Tag; /** A long text isn't crossed out: it dims. */ plain?: boolean; onClick: () => void; name: string; k: string }) {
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
        {face && <b className="type-caption name-gap block text-[17px] leading-tight tracking-[0.02em]">{face.name}</b>}
        <span className={`block leading-snug ${plain ? "text-row" : face ? "mt-0.5 text-row" : "text-body font-bold"}`}>{plain ? what : <Words gone={!on}>{what}</Words>}</span>
      </span>
      {tag && <span aria-hidden className={`type-caption flex-none rounded-[3px] px-1.5 py-0.5 text-detail tracking-[0.05em] ${tag === "New" ? "bg-foreground/25" : "bg-background text-muted-foreground"}`}>{tag}</span>}
      <span aria-hidden className={`grid size-7 flex-none place-items-center outline-2 -outline-offset-2 ${round ? "rounded-full" : "rounded-[4px]"} ${on ? "bg-foreground/10 outline-foreground/80" : "outline-foreground/50"}`}>
        {on && (round ? <i className="size-3.5 rounded-full bg-foreground" /> : <Check className="size-5" strokeWidth={3.5} />)}
      </span>
    </button>
  );
}

/** Both answers have it and tell it differently: two lines, one picked. `on`: the new one is. */
export function Pick({ m, on, set }: { m: CompareMoment; on: boolean; set: (on: boolean) => void }) {
  const how = m.theirMethod != null;
  const ask = how ? (m.kind === "elimination" ? `How did ${called(m.name)} leave?` : `Which is right for ${called(m.name)}?`) : `${short(m.label)}: how many?`;
  const was = how ? short(m.method ?? m.label) : String(m.units ?? 1);
  const now = how ? short(m.theirMethod!) : String(m.theirUnits);
  return (
    <div role="radiogroup" aria-label={ask} data-pick={m.key} className="border-t border-background/70">
      <Line round k={`${m.key}|old`} on={!on} tag="Old" what={how ? was : `${short(m.label)} · ${was}`} name={`${was}, old`} onClick={() => set(false)} />
      <Line round k={`${m.key}|new`} on={on} tag="New" what={how ? now : `${short(m.label)} · ${now}`} name={`${now}, new`} onClick={() => set(true)} />
    </div>
  );
}

const Panel = ({ children, ...rest }: { children: ReactNode } & Record<`data-${string}`, string | boolean>) => (
  <section {...rest} className="overflow-hidden rounded-[4px] bg-secondary">
    {children}
  </section>
);
/** Why these are here: the heading says it once, for every row under it. */
const Section = ({ title, id, children }: { title: string; id: string; children: ReactNode }) => (
  <section data-compare-section={id} className="pt-6 first:pt-1">
    <h3 className="type-caption pb-2 text-[21px] tracking-[0.02em]">{title}</h3>
    <div className="flex flex-col gap-2.5">{children}</div>
  </section>
);
/** What a conflict is about: the person, or the write-up. */
const About = ({ face, children }: { face?: string | null; children: string }) => (
  <p className="flex min-h-[56px] items-center gap-3 px-3 py-2">
    {face !== undefined && <Face src={face} name={children} className="size-14 flex-none rounded-[4px] text-[20px]" />}
    <b className="type-caption text-[19px] tracking-[0.02em]">{children}</b>
  </p>
);
/** The same thing for this many people is one row, opened to see each. */
const BUNCH = 3;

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
}) {
  const photo = (name: string) => data.people.find((p) => lower(p.name) === lower(name))?.photo ?? null;
  const own = all.filter((m) => !m.byHand);
  // Who left, when the two name different people: one question, everyone's name in it once. (How somebody both have out went is its own, below.)
  const left = own.filter((m) => m.exits && isExit(m) && m.mark !== "differs");
  // Opposites (picked, not picked): the old one stands for the two, its other beside it.
  const twin = (m: CompareMoment) => own.find((x) => x.key === m.pair);
  // One question the two answer with different people (who won it, who came second), or that can't be so together: everyone in it.
  const inAsk = (m: CompareMoment) => !!m.ask && !m.pair && !m.exits && !m.clash && m.mark !== "differs";
  const asks = [...new Set(own.filter(inAsk).map((m) => m.ask!))].map((ask) => ({ ask, list: own.filter((m) => inAsk(m) && m.ask === ask).sort((a, b) => Number(b.inGames) - Number(a.inGames)) }));
  const torn = own.filter((m) => m.mark === "differs" || (m.clash && !left.includes(m)) || (!!m.pair && m.inGames));
  const unsure = (name: string) => !torn.some((m) => lower(m.name) === lower(name) && m.mark === "differs");
  const fresh = [...own.filter((m) => m.mark === "missed" && !m.exits && !m.pair && !inAsk(m)), ...all.filter((m) => m.byHand)];
  // Only the old answer has it, and the new one says it didn't happen. What it couldn't tell, or was never asked, isn't a difference.
  const gone = own.filter((m) => m.mark === "wrong" && !m.exits && !m.pair && !inAsk(m));
  const recap = data.recap;
  const leaving = left.length > 0 && (
    <Panel data-compare-left>
      <About>{left.some((m) => m.inGames) ? "Who left?" : "Who else left?"}</About>
      {left.map((m) => (
        <div key={m.key} className="border-t border-background/70">
          <Line k={m.key} on={stands(m)} face={m.kind === "noexit" ? undefined : { src: photo(m.name), name: m.name }} what={m.kind === "noexit" ? "Nobody" : short(m.label)} tag={tagOf(m)} name={aloud(m.kind === "noexit" ? "Nobody left" : `${m.name}, ${m.label}`, m)} onClick={() => setStands(m, !stands(m))} />
        </div>
      ))}
    </Panel>
  );
  if (hide)
    return (
      <div data-check-hidden className="pt-1">
        <p className="text-body">You haven&apos;t watched this yet.</p>
        <button type="button" data-check-show-names onClick={onShowNames} className="nd-press mt-4 flex min-h-[52px] w-full items-center justify-center rounded-[3px] px-4 text-row font-bold outline-1 -outline-offset-1 outline-input">
          Show me anyway
        </button>
      </div>
    );
  return (
    <div data-compare>
      {(left.length > 0 || asks.length > 0 || torn.length > 0 || !!recap?.was) && (
        <Section id="conflicting" title="Conflicting results">
          {left.some((m) => m.inGames) && leaving}
          {asks.map(({ ask, list }) => (
            <Panel key={ask} data-compare-ask={ask}>
              <About>{ask}</About>
              {list.map((m) => (
                <div key={m.key} className="border-t border-background/70">
                  <Line k={m.key} on={stands(m)} face={{ src: photo(m.name), name: m.name }} what={short(m.label)} tag={tagOf(m)} name={aloud(`${m.name}, ${m.label}`, m)} onClick={() => setStands(m, !stands(m))} />
                </div>
              ))}
            </Panel>
          ))}
          {data.people
            .filter((p) => torn.some((m) => lower(m.name) === lower(p.name)))
            // Two answers to pick from first; the ones the new answer isn't sure of after.
            .sort((x, y) => Number(unsure(x.name)) - Number(unsure(y.name)))
            .map((p) => (
              <Panel key={p.name} data-check-person={p.name}>
                <About face={p.photo}>{p.name}</About>
                {torn
                  .filter((m) => lower(m.name) === lower(p.name))
                  .map((m) =>
                    m.pair ? (
                      <div key={m.key} role="radiogroup" aria-label={m.name} className="border-t border-background/70">
                        {[m, twin(m)!].map((x) => (
                          <Line
                            key={x.key}
                            round
                            k={x.key}
                            on={stands(x)}
                            what={short(x.label)}
                            tag={tagOf(x)}
                            name={aloud(`${x.name}, ${x.label}`, x)}
                            onClick={() => {
                              setStands(x, true);
                              setStands(x === m ? twin(m)! : m, false);
                            }}
                          />
                        ))}
                      </div>
                    ) : m.mark === "differs" ? (
                      <Pick key={m.key} m={m} on={takesNew(m)} set={(on) => pickNew(m, on)} />
                    ) : (
                      <div key={m.key} className="border-t border-background/70">
                        <Line k={m.key} on={stands(m)} what={short(m.label)} tag={tagOf(m)} name={aloud(`${m.name}, ${m.label}`, m)} onClick={() => setStands(m, !stands(m))} />
                      </div>
                    )
                  )}
              </Panel>
            ))}
          {!left.some((m) => m.inGames) && leaving}
          {recap?.was && (
            <Panel data-compare-recap>
              <About>What happened</About>
              <div role="radiogroup" aria-label="What happened: which one to show" className="border-t border-background/70">
                <Line round plain k="recap|old" on={!story} what={recap.was} tag="Old" name="The old one" onClick={() => setStory(false)} />
                <Line round plain k="recap|new" on={story} tag="New" what={recap.now} name="The new one" onClick={() => setStory(true)} />
              </div>
            </Panel>
          )}
        </Section>
      )}
      {(fresh.length > 0 || (recap && !recap.was)) && (
        <Section id="new" title="New results">
          <Panel>
            <Rows list={fresh} photo={photo} stands={stands} setStands={setStands} />
            {recap && !recap.was && <Line plain k="recap|new" on={story} what={recap.now} name="What happened" onClick={() => setStory(!story)} />}
          </Panel>
        </Section>
      )}
      {gone.length > 0 && (
        <Section id="old" title="Not in the new results">
          <Panel>
            <Rows list={gone} photo={photo} stands={stands} setStands={setStands} />
          </Panel>
        </Section>
      )}
    </div>
  );
}

/** A moment and its count, as it's read. */
const whatOf = (m: CompareMoment) => `${short(m.label)}${m.units != null && m.units > 1 ? ` · ${m.units.toLocaleString("en-US")}` : ""}`;

/** Results, the same one for several people as one row. */
function Rows({ list, photo, stands, setStands }: { list: CompareMoment[]; photo: (name: string) => string | null; stands: (m: CompareMoment) => boolean; setStands: (m: CompareMoment, on: boolean) => void }) {
  const [open, setOpen] = useState<string[]>([]);
  const by = new Map<string, CompareMoment[]>();
  for (const m of list) by.set(whatOf(m), [...(by.get(whatOf(m)) ?? []), m]);
  return (
    <>
      {[...by].map(([what, ms]) => {
        const each = ms.map((m) => <Line key={m.key} k={m.key} on={stands(m)} face={{ src: photo(m.name), name: m.name }} what={what} tag={m.struck ? "Taken out" : undefined} name={`${m.name}, ${what}`} onClick={() => setStands(m, !stands(m))} />);
        if (ms.length < BUNCH || open.includes(what)) return each;
        const on = ms.every(stands);
        return (
          <div key={what} data-bunch={ms.length} className="border-t border-background/70 first:border-t-0">
            <Line k={`bunch|${ms[0].kind}|${ms[0].eventType ?? ms[0].method}|${ms[0].units ?? ""}`} on={on} what={what} name={`${ms.map((m) => m.name).join(", ")}: ${what}`} onClick={() => ms.forEach((m) => setStands(m, !on))} />
            <button type="button" data-bunch-open aria-label={`Show each of the ${ms.length}`} onClick={() => setOpen((o) => [...o, what])} className="nd-press flex min-h-[56px] w-full items-center gap-2 px-3 pb-3 text-left">
              <span className={`flex gap-1.5 ${ms.some(stands) ? "" : "opacity-50 grayscale"}`}>
                {ms.slice(0, 5).map((m) => (
                  <Face key={m.key} src={photo(m.name)} name={m.name} className="size-10 rounded-[3px] text-row" />
                ))}
              </span>
              {ms.length > 5 && <b className="text-row">+{ms.length - 5}</b>}
              <ChevronDown aria-hidden className="ml-auto size-5 flex-none text-muted-foreground" />
            </button>
          </div>
        );
      })}
    </>
  );
}
