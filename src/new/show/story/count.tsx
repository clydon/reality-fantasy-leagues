"use client";

// Counting by eye on a story (docs/PLAN-story-games.md, "What a story keeps of its people"; the user, 2026-12-26: "used magic is a great thing that people might want to do"): up to five things
// the show's known for, blank till somebody taps. One wall of faces does it while you watch and on the episode's page after: what's being counted is lit over it, a tap on whoever did it is one
// more, and the last one's taken back from the same line. A card has the same for that one person, by the number. What it came to is on Characters, and says whose count it is.
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useCountIt, useStoryCounts } from "../../data";
import { FitName } from "../../ui/fit-line";
import { toast } from "../../ui/toast";
import { Face } from "../parts";

export interface Counted {
  name: string;
  /** What they go by. */
  first: string;
  photo: string | null;
}

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

/** What there is to count, every one in sight at once: up to three in a line, more in two, the longer words where there's room for them. */
function linesOf<T extends { label: string }>(watch: T[]): T[][] {
  if (watch.length <= 3) return [watch];
  const letters = (xs: T[]) => xs.reduce((n, w) => n + w.label.length + 4, 0);
  const at = watch.length === 4 ? 2 : letters(watch.slice(0, 3)) <= letters(watch.slice(2)) ? 3 : 2;
  return [watch.slice(0, at), watch.slice(at)];
}

/** The wall: tap whoever just did it. Nothing at all on a show with nothing to count. */
export function CountWall({ seasonId, couchId, ep, people, now = false, className = "" }: { seasonId: string; couchId: string | null; ep: number; people: Counted[]; /** It's on: as they do it, not from memory. */ now?: boolean; className?: string }) {
  const { data } = useStoryCounts(seasonId, couchId);
  const count = useCountIt(seasonId, couchId);
  const [chosen, setChosen] = useState<string | null>(null);
  const [last, setLast] = useState<{ what: string; who: Counted } | null>(null);
  if (!data?.watch.length) return null;
  const what = data.watch.find((w) => w.id === chosen) ?? data.watch[0];
  const of = (id: string, who: string) => data.mine.find((m) => m[0] === ep && m[1] === id && m[2] === who)?.[3] ?? 0;
  const set = (id: string, who: Counted, n: number) => {
    setLast({ what: id, who });
    void count(ep, id, who.name, n).catch((e: Error) => toast.quiet(e.message));
  };
  const n = last ? of(last.what, last.who.name) : 0;
  return (
    <div data-count-wall={ep} className={className}>
      <div role="radiogroup" aria-label="What to count" className="space-y-1.5">
        {linesOf(data.watch).map((line) => (
          <div key={line[0].id} role="presentation" className="flex gap-1.5">
            {line.map((w) => (
              <button key={w.id} type="button" role="radio" aria-checked={w.id === what.id} data-count-what={w.id} onClick={() => setChosen(w.id)} className={`nd-press type-small min-h-11 min-w-min flex-auto text-balance rounded-[3px] px-1.5 text-center font-semibold leading-tight max-[345px]:px-1 max-[345px]:text-badge max-[345px]:leading-tight ${w.id === what.id ? "chosen" : "bg-secondary text-muted-foreground"}`}>
                {w.label}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p aria-live="polite" data-count-said className="type-small flex h-9 items-center justify-between gap-3 text-muted-foreground">
        {last && n > 0 ? (
          <>
            <span>
              <b className="font-semibold text-foreground">{last.who.first}</b> {times(n)}
            </span>
            <button type="button" data-count-undo onClick={() => set(last.what, last.who, n - 1)} className="nd-press relative -mr-2 h-9 px-2 font-semibold after:absolute after:-inset-x-2 after:-inset-y-1 text-foreground underline underline-offset-4">
              Undo
            </button>
          </>
        ) : (
          now ? "Tap whoever just did it" : "Tap whoever did, once each time"
        )}
      </p>
      <ul className="grid grid-cols-6 gap-x-1.5 gap-y-2">
        {people.map((p) => {
          const n = of(what.id, p.name);
          return (
            <li key={p.name} className="min-w-0">
              <button type="button" data-count-face={p.name} data-n={n || undefined} aria-label={`${p.name}, ${what.label.toLowerCase()}${n ? `, ${times(n)}` : ""}. One more`} onClick={() => set(what.id, p, n + 1)} className="nd-press block w-full text-center">
                <span className="relative block aspect-square overflow-hidden rounded-[3px] bg-secondary">
                  <Face src={p.photo} name={p.first} className="absolute inset-0 size-full text-num-lead" />
                  {n > 0 && (
                    <b key={n} data-count-n className="type-num absolute bottom-0 right-0 grid h-7 min-w-7 place-items-center bg-plate px-1.5 text-num leading-none text-plate-foreground motion-safe:animate-[chat-in_.28s_cubic-bezier(.16,1,.3,1)_both] [--rise:8px]">
                      {n}
                    </b>
                  )}
                </span>
                <b className={`mt-1 block text-badge font-semibold leading-tight ${n ? "" : "text-muted-foreground"}`}>
                  <FitName px={12}>{p.first}</FitName>
                </b>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One person's, on their card: what you saw them do in an episode, by the number. */
export function CountOne({ seasonId, couchId, ep, episode, name }: { seasonId: string; couchId: string | null; ep: number; /** "Episode". */ episode: string; name: string }) {
  const { data } = useStoryCounts(seasonId, couchId);
  const count = useCountIt(seasonId, couchId);
  if (!data?.watch.length) return null;
  return (
    <section data-count-one={name} className="mt-6 border-t border-border pt-4 first:mt-0 first:border-t-0">
      <h3 className="type-row font-bold">What you saw</h3>
      <p className="type-small text-muted-foreground">{`${episode} ${ep}`}</p>
      {data.watch.map((w) => {
        const n = data.mine.find((m) => m[0] === ep && m[1] === w.id && m[2] === name)?.[3] ?? 0;
        return <Step key={w.id} id={w.id} label={w.label} n={n} set={(x) => count(ep, w.id, name, x)} />;
      })}
    </section>
  );
}

function Step({ id, label, n, set }: { id: string; label: string; n: number; set: (n: number) => Promise<void> }) {
  // (On screen at once and sent as the whole number, so a quick run of taps never waits on the one before.)
  const to = (x: number) => void set(x).catch((e: Error) => toast.quiet(e.message));
  const button = "nd-press grid size-11 flex-none place-items-center rounded-[3px] bg-secondary";
  return (
    <div data-count-step={id} className="flex min-h-14 items-center gap-2 border-b border-border last:border-b-0">
      <span className="type-row min-w-0 flex-1 font-normal">{label}</span>
      {n > 0 && (
        <>
          <button type="button" aria-label={`${label}: one less`} onClick={() => to(n - 1)} className={button}>
            <Minus className="size-5" aria-hidden />
          </button>
          <b className="type-num w-8 text-center text-num">{n}</b>
        </>
      )}
      <button type="button" aria-label={`${label}: one more`} onClick={() => to(n + 1)} className={button}>
        <Plus className="size-5" aria-hidden />
      </button>
    </div>
  );
}

/** What it's come to, on Characters: each thing anybody's counted, whoever did it most first. It says whose count it is; with nothing counted, it isn't there. */
export function CountedByYou({ seasonId, couchId, alone, people, onOpen }: { seasonId: string; couchId: string | null; /** Nobody else on the couch. */ alone: boolean; people: Counted[]; onOpen: (name: string) => void }) {
  const { data } = useStoryCounts(seasonId, couchId);
  // (What was counted here before the things that are now, too: it's still theirs.)
  const things = [...(data?.watch ?? []), ...(data?.was ?? [])].flatMap((w) => {
    const by = new Map<string, number>();
    for (const [, what, who, n] of data!.couch) if (what === w.id) by.set(who, (by.get(who) ?? 0) + n);
    const rows = people.flatMap((p) => (by.get(p.name) ? [{ p, n: by.get(p.name)! }] : [])).sort((a, b) => b.n - a.n);
    return rows.length ? [{ w, rows }] : [];
  });
  if (!things.length) return null;
  return (
    <section data-counted className="px-4 pt-8">
      <h2 className="type-section">{alone || data!.people < 2 ? "What you counted" : "What your couch counted"}</h2>
      {data!.people > 1 && <p className="type-small mt-0.5 text-muted-foreground">{data!.people === 2 ? "Two of you counted. Where you differ, it’s the higher number" : `${data!.people} of you counted. Where you differ, it’s the middle number`}</p>}
      {things.map(({ w, rows }) => (
        <div key={w.id} data-counted-what={w.id} className="border-b border-border py-3.5 last:border-b-0">
          <h3 className="type-row mb-2">{w.label}</h3>
          <ul className="flex flex-wrap gap-x-2.5 gap-y-3">
            {rows.map(({ p, n }) => (
              <li key={p.name} className="w-[calc((100%-40px)/5)]">
                <button type="button" onClick={() => onOpen(p.name)} aria-label={`${p.name}, ${times(n)}`} className="nd-press block w-full text-left">
                  <span className="relative block aspect-square overflow-hidden rounded-[3px] bg-secondary">
                    <Face src={p.photo} name={p.first} className="absolute inset-0 size-full text-num-lead" />
                    <b className="type-num absolute bottom-0 right-0 grid h-7 min-w-7 place-items-center bg-plate px-1.5 text-num leading-none text-plate-foreground">{n}</b>
                  </span>
                  <b className="mt-1 block text-badge font-semibold leading-tight">
                    <FitName px={12}>{p.first}</FitName>
                  </b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
