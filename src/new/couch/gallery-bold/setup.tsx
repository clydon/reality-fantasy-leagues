"use client";

import { type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Minus, Plus, Users } from "lucide-react";
import type { CastStats } from "@/lib/game/cast-stats";
import { FOCUS, PICKED } from "./parts";
import { type Input } from "./model";
type Q = Record<string, unknown> & { ask?: string; answer?: string; line?: number; asked?: string; points?: number; own?: boolean; unit?: string; options?: string[]; settle?: Record<string, unknown> };

// ---------- the parts' surfaces ----------

/** A part's caps label, with a quiet aside on its right (mock .lab). */
export function PartLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="text-[12.5px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground">{children}</span>
      {aside && <em className="text-detail font-semibold not-italic text-muted-foreground">{aside}</em>}
    </div>
  );
}

/** One connected group (mock .group): rows on one panel, hairlines between them. */
export function Group({ children, data, className = "" }: { children: ReactNode; data?: string; className?: string }) {
  return (
    <div data-setup-group={data} className={`overflow-hidden rounded-[14px] bg-secondary [&>*+*]:border-t [&>*+*]:border-border/70 ${className}`}>
      {children}
    </div>
  );
}

/**
 * A setting as a row (mock .grow): its name, a line under it, its value right. `open` (true or false) makes it a row that opens in
 * place (▾, aria-expanded); `go` one that opens a level (›). Changed, it says so, with Undo beside it. `mark`: an icon in its tile, as
 * your page's settings have (settings/rows.tsx), for the setup's own list; its value steps back as theirs does.
 */
export function Row({ label, sub, value, open, go, onClick, data, changed, onUndo, control = false, mark }: { label: ReactNode; sub?: ReactNode; value?: ReactNode; open?: boolean; go?: boolean; onClick?: () => void; data: string; changed?: boolean; onUndo?: () => void; control?: boolean; mark?: ReactNode }) {
  // A value in words shrinks and wraps; a control (a stepper, a segment: `control`) keeps its own width.
  const plain = !control;
  const named = (
    <span className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug ${mark ? "text-body font-medium" : "text-row font-bold"}`}>
      {label}
      {changed && <em className="type-kicker tag-slide rounded-[2px] bg-quiet-tag px-1.5 not-italic text-quiet-tag-foreground">Changed</em>}
    </span>
  );
  const under = sub && <span className={`mt-px block text-detail leading-snug text-muted-foreground ${mark ? "" : "font-medium"}`}>{sub}</span>;
  const ends = (
    <>
      {open !== undefined && <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />}
      {go && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const inner = mark ? (
    // Its name and how it's set on one line; what else it could be under both, so three words at the right never fold it up small.
    <>
      <span aria-hidden className="grid size-8 flex-none place-items-center rounded-[5px] bg-foreground/[0.08]">
        {mark}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 shrink-0 max-w-[60%]">{named}</span>
          {value != null && plain && <span className="min-w-0 text-right text-row font-medium leading-snug text-muted-foreground">{value}</span>}
        </span>
        {under}
      </span>
      {value != null && !plain && <span className="flex-none font-bold">{value}</span>}
      {ends}
    </>
  ) : (
    <>
      <span className="min-w-0 shrink">
        {named}
        {under}
      </span>
      <span className={`ml-auto flex items-center gap-1 text-right font-bold leading-snug ${plain ? "min-w-0 max-w-[62%]" : "flex-none"}`}>
        {value != null && (plain ? <span className="min-w-0">{value}</span> : value)}
        {ends}
      </span>
    </>
  );
  if (!onClick)
    return (
      <div data-setup-row={data} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-1.5">
        {inner}
      </div>
    );
  return (
    <div className="flex items-stretch">
      <button type="button" data-setup-row={data} data-gallery-row={data} aria-expanded={open} onClick={onClick} className={`nd-press flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3.5 py-1.5 text-left ${FOCUS}`}>
        {inner}
      </button>
      {changed && onUndo && (
        <button type="button" data-setup-undo={data} onClick={onUndo} className={`-ml-1 flex-none pr-3.5 text-detail font-semibold underline decoration-1 underline-offset-[3px] ${FOCUS}`}>
          Undo
        </button>
      )}
    </div>
  );
}

/** What a row opens in place: under it, in the same group, a short fade and slide (off under reduced motion). */
export function Opened({ children, data }: { children: ReactNode; data?: string }) {
  return (
    <div data-setup-opened={data} className="px-3.5 pb-3.5 pt-1 animate-in fade-in slide-in-from-top-1.5 duration-200 motion-reduce:animate-none">
      {children}
    </div>
  );
}

/** One of a few (mock .seg): the chosen one lifted with a bone edge, never a white block. */
export function Seg<T extends string | number>({ options, value, onPick, label, cols, data }: { options: [T, string][]; value: T | null | undefined; onPick: (v: T) => void; label: string; cols?: number; data: string }) {
  return (
    <div role="radiogroup" aria-label={label} data-setup-seg={data} className="grid gap-[3px] rounded-[11px] bg-background p-[3px]" style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, name]) => {
        const on = v === value;
        return (
          <button key={String(v)} type="button" role="radio" aria-checked={on} data-option={String(v)} onClick={() => onPick(v)} className={`min-h-11 rounded-[9px] px-1.5 py-1 text-center text-[14.5px] font-bold leading-tight ${FOCUS} ${on ? PICKED : "text-muted-foreground"}`}>
            {name}
          </button>
        );
      })}
    </div>
  );
}

/** A number with − and + (mock .step): its grain (1 for counts, 5 for minutes), held to its range. */
export function Stepper({ value, onSet, step = 1, min = 0.5, max = 9999.5, unit, label, data }: { value: number; onSet: (v: number) => void; step?: number; min?: number; max?: number; unit?: string | null; label: string; data: string }) {
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  return (
    <span data-setup-stepper={data} className="flex flex-none items-center gap-1">
      <button type="button" aria-label={`Lower: ${label}`} disabled={value - step < min} onClick={() => onSet(Math.max(min, value - step))} className={`grid size-11 place-items-center rounded-[10px] outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-35 ${FOCUS}`}>
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="flex min-w-[64px] items-baseline justify-center gap-0.5">
        <b aria-live="polite" className="type-caption text-[34px] leading-none tabular-nums">
          {fmt(value)}
        </b>
        {unit && <span className="text-body-small font-bold text-muted-foreground">{unit}</span>}
      </span>
      <button type="button" aria-label={`Raise: ${label}`} disabled={value + step > max} onClick={() => onSet(Math.min(max, value + step))} className={`grid size-11 place-items-center rounded-[10px] outline-[1.5px] -outline-offset-[1.5px] outline-edge disabled:opacity-35 ${FOCUS}`}>
        <Plus className="size-4" aria-hidden />
      </button>
    </span>
  );
}

/** A radio list in a group's opened row (mock .pick): the chosen row lifted, its ring filled. */
export function Pick({ items, value, onPick, label, data }: { items: { id: string; name: ReactNode; aside?: ReactNode }[]; value: string | null; onPick: (id: string) => void; label: string; data: string }) {
  return (
    <div role="radiogroup" aria-label={label} data-setup-pick={data} className="overflow-hidden rounded-[12px] bg-background [&>*+*]:border-t [&>*+*]:border-border/70">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <button key={it.id} type="button" role="radio" aria-checked={on} data-option={it.id} onClick={() => onPick(it.id)} className={`flex min-h-[50px] w-full items-center gap-2.5 px-3 py-1.5 text-left ${FOCUS} ${on ? "bg-foreground/[0.1]" : ""}`}>
            <span aria-hidden className={`size-5 flex-none rounded-full ${on ? "shadow-[inset_0_0_0_6px_var(--color-foreground)]" : "shadow-[inset_0_0_0_2px_var(--color-edge)]"}`} />
            <b className="min-w-0 font-bold leading-snug">{it.name}</b>
            {it.aside && <small className="ml-auto max-w-[36%] flex-none pl-2 text-right text-detail leading-snug text-muted-foreground">{it.aside}</small>}
          </button>
        );
      })}
    </div>
  );
}

/** The who-settles line (mock .settle): teal tick for research or the box score, the couch's own plate for the couch's word. */
export function SettleLine({ by, lead, rest, alt, onAlt, data }: { by: "research" | "box" | "couch"; lead: ReactNode; rest: ReactNode; alt?: string | null; onAlt?: () => void; data?: string }) {
  const couch = by === "couch";
  return (
    <div data-settle={by} data-setup-settle={data} className={`flex items-start gap-2.5 rounded-[12px] px-3.5 py-3 text-[14.5px] leading-[1.4] ${couch ? "bg-secondary" : "bg-good/10"}`}>
      <span aria-hidden className={`mt-px grid size-[22px] flex-none place-items-center rounded-full ${couch ? "bg-foreground/[0.12] text-foreground" : "bg-good text-good-foreground"}`}>
        {couch ? <Users className="size-3.5" strokeWidth={2.75} /> : <Check className="size-3.5" strokeWidth={3.5} />}
      </span>
      <div className="min-w-0">
        <b className="font-bold">{lead}</b>
        {rest}
        {alt && onAlt && (
          <button type="button" data-settle-alt onClick={onAlt} className={`mt-1.5 block min-h-8 text-left text-detail text-muted-foreground underline decoration-edge decoration-1 underline-offset-[3px] ${FOCUS}`}>
            {alt}
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- the line's evidence: the last five you've seen ----------

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round(((s[m - 1] + s[m]) / 2) * 10) / 10;
};

/**
 * A counted question's per-episode counts, read from the season's stats as far as you've seen them (the stats read stops at your
 * mark: nothing here can spoil): votes against the one voted out, everyone's added up, or one person's. Null when the stats don't
 * count it (each one still in, a count nobody records).
 */
export function countsOf(q: Q, stats: CastStats | null | undefined, cast: { id: string; name: string }[] = []): { ep: number; n: number }[] | null {
  if (!stats || !stats.through || !Array.isArray(stats.cast)) return null;
  const st = (q.settle ?? {}) as { by?: string; take?: string; moment?: string; who?: string; about?: string };
  if (q.own || (q as { each?: string }).each === "person") return null;
  // Votes against the first voted out (decision 24), from research's sure vote record: a night nobody's voted out isn't there.
  if (st.by === "results" && st.take === "votes") return st.about === "votedOut" && stats.votes?.length ? stats.votes.map(([ep, n]) => ({ ep, n })) : null;
  const key = st.moment;
  if (!key || !stats.stats.some((s) => s.key === key)) return null;
  const named = st.who ? cast.find((c) => c.id === st.who)?.name : null;
  const who = named ? stats.cast.find((c) => c.name === named) : null;
  if (st.who && !who) return null;
  const unitsIn = (c: CastStats["cast"][number], ep: number) => c.events.filter((e) => e[0] === ep && e[1] === key).reduce((n, e) => n + (e[3] || 1), 0);
  const out: { ep: number; n: number }[] = [];
  for (let ep = Math.max(1, stats.from); ep <= stats.through; ep++) out.push({ ep, n: who ? unitsIn(who, ep) : stats.cast.reduce((n, c) => n + unitsIn(c, ep), 0) });
  return out.length ? out : null;
}

// ---------- a question's setup ----------

/** "Usually 4": the median of what you've seen, said under the line and beside each counted moment. */
function usualWords(counts: { n: number }[] | null, input: Input, votes: boolean): string | null {
  const m = median((counts ?? []).map((c) => c.n));
  if (m == null) return null;
  if (m === 0) return votes ? "Usually none" : "Rarely";
  return votes ? `Usually ${m} against the one voted out` : `Usually ${m} ${input.ep === "episode" ? "an" : "a"} ${input.ep}`;
}

/** The season's moments research answers, each a thing your own question can be about. */
const answered = (input: Input) => (input.sport ? [] : input.pg.moments.filter((m) => m.label && m.answeredBy !== "couch"));
