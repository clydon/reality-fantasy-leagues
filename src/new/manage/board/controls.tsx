"use client";

// The plain controls a game's settings are changed with (docs/design-round/game-board-shape.md): a panel of them, a name, minus and plus, on or off, a few ways side by side. Which game,
// and what each can be put to, is whoever draws them to say: levers.tsx reads it off the catalogue, and a page with a few of its own uses these alone (a role, a bot, a new twist).
import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { Switch } from "../../settings/controls";
import { Num } from "./kit";

export const Frame = ({ children, tall = false, moved = 0, data }: { children: ReactNode; tall?: boolean; /** Something else that was tapped moved it: which tap, so each one lights it again. */ moved?: number; data?: string }) => (
  <div data-lever={data} data-moved={moved ? "" : undefined} className={`relative border-t border-border first:border-t-0 ${tall ? "px-3.5 pb-3.5 pt-3" : "flex min-h-[66px] items-center gap-3 px-3.5 py-1.5"}`}>
    {moved > 0 && <i key={moved} aria-hidden className="lever-moved" />}
    {children}
  </div>
);
/** A few of them, as one panel. */
export const Levers = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`overflow-hidden rounded-[4px] bg-card ${className}`}>{children}</div>;
/** What's set for good, as one panel, a step darker: nothing in it is a button. */
export const AlreadySet = ({ children }: { children: ReactNode }) => (
  <div data-already className="mt-2 overflow-hidden rounded-[4px] bg-background/45">
    <b className="type-label block px-3.5 pb-1 pt-3 text-muted-foreground">Already set</b>
    {children}
  </div>
);
/** Its name; and, only once it can go no further, why it stops there. */
export const Label = ({ children, fixed = false, say = null }: { children: ReactNode; fixed?: boolean; say?: string | null }) => (
  <b className={`min-w-0 flex-1 text-row font-bold ${fixed ? "text-muted-foreground" : ""}`}>
    {children}
    {say && <small data-say className="board-in mt-0.5 block text-detail font-semibold text-muted-foreground">{say}</small>}
  </b>
);
export const Step = ({ dir, off, onClick, what }: { dir: 1 | -1; off: boolean; onClick: () => void; what: string }) => (
  <button type="button" disabled={off} onClick={onClick} aria-label={`${dir > 0 ? "More" : "Fewer"}: ${what}`} data-step={dir} className="nd-press grid size-11 flex-none place-items-center rounded-[3px] bg-foreground/[.1] transition-opacity disabled:opacity-25">
    {dir > 0 ? <Plus className="size-5" strokeWidth={2.75} aria-hidden /> : <Minus className="size-5" strokeWidth={2.75} aria-hidden />}
  </button>
);
/** A number with its minus and plus. */
export const Stepped = ({ n, min, max, what, onSet, shown = n }: { n: number; min: number; max: number; what: string; onSet: (n: number) => void; shown?: ReactNode }) => (
  <span className="flex flex-none items-center gap-1">
    <Step dir={-1} off={n <= min} what={what} onClick={() => onSet(n - 1)} />
    <output aria-label={what} className="grid min-w-[46px] place-items-center"><Num key={n} size={34} className="board-in text-center">{shown}</Num></output>
    <Step dir={1} off={n >= max} what={what} onClick={() => onSet(n + 1)} />
  </span>
);
/** On or off. */
export const Toggle = ({ on, onClick, name, line, moved = 0, data }: { on: boolean; onClick: () => void; name: string; line?: string; moved?: number; data?: string }) => (
  <button type="button" role="switch" aria-checked={on} data-lever={data} data-moved={moved ? "" : undefined} onClick={onClick} className="nd-press relative flex min-h-[66px] w-full items-center gap-3 border-t border-border px-3.5 py-1.5 text-left first:border-t-0">
    {moved > 0 && <i key={moved} aria-hidden className="lever-moved" />}
    <Label>{name}{line && <small className="mt-0.5 block text-detail font-semibold text-muted-foreground">{line}</small>}</Label>
    <Switch on={on} />
  </button>
);
/** A few ways, side by side, the one it's on lit: each a picture where there's one, over its two or three words. */
export function Picks<T>({ name, options, on, onPick, cols = options.length, data }: { name: string; options: { v: T; says: ReactNode; art?: ReactNode; data?: string }[]; on: T | undefined; onPick: (v: T) => void; cols?: number; data?: string }) {
  return (
    <div role="group" aria-label={name} data-lever={data} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {options.map((o, i) => (
        <button
          key={o.data ?? String(o.v)}
          type="button"
          data-pick={o.data ?? String(o.v)}
          aria-pressed={o.v === on}
          onClick={() => o.v !== on && onPick(o.v)}
          className={`nd-press flex min-w-0 flex-col items-center justify-center rounded-[3px] px-1 text-center ${o.art ? "min-h-[86px] gap-1.5 py-2" : "min-h-[52px] py-1.5"} ${o.v === on ? "chosen" : "bg-foreground/[.06]"} ${i === options.length - 1 && cols === 2 && options.length % 2 ? "col-span-2" : ""}`}
        >
          {o.art}
          {typeof o.says === "string" ? <b className="text-balance text-body-small font-bold leading-tight">{o.says}</b> : o.says}
        </button>
      ))}
    </div>
  );
}
/** Which episode, each by its number: the ones it can't be are out of reach, and thirty fit. `many`: any of them. */
export function Parts({ name, total, can, on, onPick }: { name: string; total: number; can: (n: number) => boolean; on: readonly number[]; onPick: (n: number) => void }) {
  return (
    <div role="group" aria-label={name} className="grid grid-cols-7 gap-1">
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" data-pick={n} disabled={!can(n) && !on.includes(n)} aria-pressed={on.includes(n)} onClick={() => onPick(n)} className={`nd-press grid h-11 min-w-0 place-items-center rounded-[3px] disabled:opacity-25 ${on.includes(n) ? "chosen" : "bg-foreground/[.07]"}`}>
          <Num size={19}>{n}</Num>
        </button>
      ))}
    </div>
  );
}
