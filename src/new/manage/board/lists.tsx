"use client";

// The controls whose value is more than one thing (docs/design-round/game-board-shape.md, "Advanced"; the user's yes to them drawn, 2026-12-25): some of many with how many of each (a lineup's
// places, what a team has to have), a number for each place, some of a few ticked, which episodes, a day and a time, a name each. levers.tsx picks one by the value's kind, and each hands
// back the whole of it; what each can go to is the catalogue's to say (start-gallery reachOf), so nothing here can be put to what doesn't work.
import { useState } from "react";
import { Check } from "lucide-react";
import type { Control, Reach } from "@/lib/game/start-gallery/index.js";
import { optionOf, partSays } from "@/lib/game/game-levers";
import { Step } from "./controls";
import { Num, useBoard } from "./kit";

interface ListProps {
  change: string;
  c: Control;
  reach: Reach;
  name: string;
  onSet: (v: unknown) => void;
}

/** Each of them with its number, and minus and plus: "QB − 1 +". */
const Rows = ({ rows, name, onStep }: { rows: { key: string; says: string; n: number; down: boolean; up: boolean }[]; name: string; onStep: (key: string, by: 1 | -1) => void }) => (
  <div role="group" aria-label={name} className="overflow-hidden rounded-[3px] bg-foreground/[.05]">
    {rows.map((r) => (
      <div key={r.key} data-row={r.key} className="flex min-h-[50px] items-center gap-3 border-t border-border pl-3 pr-1 first:border-t-0">
        <b className="min-w-0 flex-1 text-row font-bold leading-tight">{r.says}</b>
        <span className="flex flex-none items-center gap-0.5">
          <Step dir={-1} off={!r.down} what={r.says} onClick={() => onStep(r.key, -1)} />
          <output aria-label={r.says} className="grid w-10 place-items-center"><Num key={r.n} size={26} className={`board-in ${r.n ? "" : "text-muted-foreground"}`}>{r.n}</Num></output>
          <Step dir={1} off={!r.up} what={r.says} onClick={() => onStep(r.key, 1)} />
        </span>
      </div>
    ))}
  </div>
);
/** Some of many, each with how many. */
export function Counts({ change, c, reach, name, onSet }: ListProps) {
  const { words } = useBoard();
  const v = (c.value ?? c.def) as Record<string, number>;
  const rows = (reach.rows ?? []).map(([key, says, down, up]) => ({ key, says: change === "size" ? placeSays(says) : optionOf(change, c.id, key, says, words), n: v[key] ?? 0, down, up }));
  return <Rows rows={rows} name={name} onStep={(key, by) => onSet(Object.fromEntries(Object.entries({ ...v, [key]: (v[key] ?? 0) + by }).filter(([, n]) => n > 0)))} />;
}
/** A lineup's flexes by what they're called. */
const placeSays = (label: string) => ({ "W/R/T": "FLEX", "W/R": "WR or RB" })[label] ?? label;
/** A number for each place. */
export function Amounts({ c, reach, name, onSet }: ListProps) {
  const v = (c.value ?? c.def) as number[];
  const rows = (reach.rows ?? []).map(([key, says, down, up], i) => ({ key, says, n: v[i], down, up }));
  return <Rows rows={rows} name={name} onStep={(key, by) => { const at = rows.findIndex((r) => r.key === key); onSet(v.map((n, i) => (i === at ? n + by * (c.step ?? 1) : n))); }} />;
}

/** Some of a few, each ticked while it's in. The last one there is stays. */
export function Ticks({ change, c, reach, name, onSet }: ListProps) {
  const { words } = useBoard();
  const v = (c.value ?? c.def) as unknown[];
  const all = (reach.options ?? []).map(([o, says]) => ({ o, says: optionOf(change, c.id, o, says, words) }));
  // Two side by side while they fit, a question's own words on a line each.
  const wide = all.some((x) => x.says.length > 19);
  return (
    <div role="group" aria-label={name} className={`grid gap-1.5 ${wide ? "" : "grid-cols-2"}`}>
      {all.map(({ o, says }) => {
        const on = v.includes(o);
        const stuck = !!reach.stuck?.includes(o);
        return (
          <button key={String(o)} type="button" role="checkbox" aria-checked={on} data-pick={String(o)} disabled={stuck} onClick={() => onSet(on ? v.filter((x) => x !== o) : [...v, o])} className="nd-press flex min-h-12 min-w-0 items-center gap-2.5 rounded-[3px] bg-foreground/[.07] px-3 py-1.5 text-left">
            <span aria-hidden className={`grid size-[22px] flex-none place-items-center rounded-[3px] ${on ? `bg-good text-good-foreground ${stuck ? "opacity-60" : ""}` : "shadow-[inset_0_0_0_2px_var(--edge)]"}`}>{on && <Check className="size-4" strokeWidth={3.25} />}</span>
            <b className={`min-w-0 flex-1 text-row font-semibold leading-tight ${on ? "" : "text-muted-foreground"}`}>{says}</b>
          </button>
        );
      })}
    </div>
  );
}

const same = (a: unknown, b: unknown) => a === b || (!!a && !!b && typeof a === "object" && typeof b === "object" && (a as { phase?: string }).phase === (b as { phase?: string }).phase);
const chip = (on: boolean) => `nd-press flex min-h-11 min-w-0 items-center justify-center rounded-[3px] px-2 text-center text-body-small font-bold leading-tight ${on ? "chosen" : "bg-foreground/[.07]"}`;
/** Which part of the season: one of its episodes, a stage of it, or none; or as many of them as there are to tap (`many`). Where nobody knows how long it runs there are only the rest. */
export function SeasonPick({ change, c, reach, name, onSet, total, many = false }: ListProps & { /** Its last episode, where that's known. */ total: number | null; many?: boolean }) {
  const { words } = useBoard();
  const v = c.value ?? c.def;
  const on = (many ? (v as unknown[]) : v === undefined ? [] : [v]) ?? [];
  const only = reach.only ?? [];
  const has = (x: unknown) => on.some((y) => same(x, y));
  // On, and staying on: it's been.
  const past = (x: unknown) => (reach.stuck ?? []).some((y) => same(x, y));
  // The last of them is the finale, by whichever name it goes.
  const of = (n: number): unknown => (many && c.finale && n === total ? "finale" : n);
  const tap = (x: unknown) => (many ? onSet(has(x) ? on.filter((y) => !same(x, y)) : [...on, x]) : !has(x) && onSet(x));
  const rest = only.filter((x) => (x === "finale" ? total === null : typeof x !== "number"));
  return (
    <div className="flex flex-col gap-1.5">
      {total !== null && only.some((x) => typeof x === "number" || x === "finale") && (
        <div role="group" aria-label={name} className="grid grid-cols-7 gap-1">
          {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
            const lit = has(of(n));
            return (
              <button key={n} type="button" data-pick={n} disabled={past(of(n)) || (!lit && !only.some((x) => same(x, of(n))))} aria-pressed={lit} onClick={() => tap(of(n))} className={`nd-press grid h-11 min-w-0 place-items-center rounded-[3px] ${lit ? "chosen disabled:opacity-60" : "bg-foreground/[.07] disabled:opacity-25"}`}>
                <Num size={19}>{n}</Num>
              </button>
            );
          })}
        </div>
      )}
      {rest.length > 0 && (
        <div role="group" aria-label={name} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(3, rest.length)}, minmax(0, 1fr))` }}>
          {rest.map((x) => {
            const id = x === null ? "none" : typeof x === "string" ? x : (x as { phase: string }).phase;
            return <button key={id} type="button" data-pick={id} aria-pressed={has(x)} onClick={() => tap(x)} className={chip(has(x))}>{x === null ? optionOf(change, c.id, null, "Never", words) : partSays(x, c, words)}</button>;
          })}
        </div>
      )}
    </div>
  );
}

/** A time as the phone's own picker has it ("2027-01-09T20:00"), on its own clock. */
const local = (iso: string) => {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
};
/** A day and a time, on the phone's own picker; or none. `says`: how it's set, said. */
export function When({ change, c, name, says, onSet }: Omit<ListProps, "reach"> & { says: string }) {
  const { words } = useBoard();
  const v = (c.value ?? c.def) as string | null;
  return (
    <div role="group" aria-label={name} className="grid grid-cols-2 gap-1.5">
      <button type="button" data-pick="none" aria-pressed={v === null} onClick={() => v !== null && onSet(null)} className={chip(v === null)}>{optionOf(change, c.id, null, "None", words)}</button>
      <label className={`relative ${chip(v !== null)}`}>
        {v ? says : "Pick a time"}
        <input
          type="datetime-local"
          aria-label={name}
          data-pick="when"
          value={v ? local(v) : ""}
          onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* one that opens by itself */ } }}
          onChange={(e) => { const at = e.target.value ? new Date(e.target.value) : null; onSet(at && !Number.isNaN(+at) ? at.toISOString() : null); }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

/** Its own words: sent once it's left, or Enter's tapped. */
export function Word({ value, most, name, placeholder, onSet }: { value: string; most?: number; name: string; placeholder?: string; onSet: (v: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => { if (text !== null && text.trim() !== value) onSet(text.trim()); setText(null); };
  return (
    <input
      aria-label={name}
      value={text ?? value}
      placeholder={placeholder}
      maxLength={most}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="h-12 w-full min-w-0 rounded-[3px] bg-foreground/[.07] px-3 text-body font-semibold placeholder:text-muted-foreground"
    />
  );
}
/** A name for each of them. */
export function Words({ c, name, onSet }: Pick<ListProps, "c" | "name" | "onSet">) {
  const v = (c.value ?? c.def) as string[];
  const all = c.options ?? [];
  return (
    <div role="group" aria-label={name} className="flex flex-col gap-1.5">
      {all.map(([, usual], i) => <Word key={i} name={usual} value={v[i] ?? ""} placeholder={usual} most={c.max} onSet={(x) => onSet(all.map((_, k) => (k === i ? x : (v[k] ?? ""))))} />)}
    </div>
  );
}
