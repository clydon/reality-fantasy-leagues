"use client";

import { ArrowLeftRight, ArrowRight, Check } from "lucide-react";
import type { ReactNode } from "react";
import { Face } from "../../show/parts";
import { Head } from "../../show/replace/faces";
import { num, type Friend, type Someone } from "../../show/replace/types";
import { Avatar } from "../../ui/bars";

// One of a game's settings, opened: its choices in one connected group, each with what it would do, drawn with the game's own people where there are any
// (docs/design-round/replacements-spec.md). The same part on a game's rules, on Every setting, and in Start a game, where the cast stands in for a couch that
// isn't there yet.

export interface Way {
  id: string;
  /** The answer, as the sentence ends with it. */
  title: string;
  /** What it does here, in this game's own people or numbers: a few words. */
  does?: ReactNode;
  draw?: ReactNode;
}

/** `label` is said over them only where two sets stand together. */
export function Ways({ label, ways, value, usual, onPick }: { label: string; ways: Way[]; value: string; usual?: string; onPick: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} data-ways={label} className="overflow-hidden rounded-[4px] bg-secondary">
      {ways.map((w) => {
        const on = w.id === value;
        return (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={on}
            data-way={w.id}
            onClick={() => !on && onPick(w.id)}
            className={`nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border px-3 py-2.5 text-left first:border-t-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
          >
            <span className="min-w-0 flex-1">
              <b className="type-row block text-pretty">
                {w.title}
                {usual === w.id && <span className="ml-1.5 whitespace-nowrap text-detail font-normal text-muted-foreground">usual</span>}
              </b>
              {w.does && <span className="mt-0.5 block text-pretty text-detail leading-snug text-muted-foreground">{w.does}</span>}
            </span>
            {w.draw}
            <span className={`grid size-5 flex-none place-items-center ${on ? "" : "invisible"}`}>
              <Check className="size-5" strokeWidth={3} aria-hidden />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** How many of something: one square a number, never a step at a time. */
export function HowMany({ label, from, to, value, usual, onPick }: { label: string; from: number; to: number; value: number; usual?: number; onPick: (n: number) => void }) {
  return (
    <div role="radiogroup" aria-label={label} data-how-many={value} className="flex gap-[3px] rounded-[4px] bg-secondary p-[3px]">
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => (
        <button key={n} type="button" role="radio" aria-checked={n === value} data-n={n} onClick={() => n !== value && onPick(n)} className={`nd-press flex h-[52px] min-w-0 flex-1 flex-col items-center justify-center rounded-[2px] ${n === value ? "chosen" : "text-muted-foreground"}`}>
          <b className="type-num text-num leading-none">{n}</b>
          {usual === n && <small className="text-badge leading-tight">usual</small>}
        </button>
      ))}
    </div>
  );
}

// ---------- what a choice does, drawn ----------

const Arrow = () => <ArrowRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />;

/** Somebody out, and somebody new. */
export const NewOne = ({ out, now }: { out: Someone; now: Someone }) => (
  <span className="flex flex-none items-center gap-1" aria-hidden>
    <Head who={out} size={30} out />
    <Arrow />
    <Head who={now} size={30} />
  </span>
);
/** Two left who can play and somebody out: only then, somebody new. */
export const WhenShort = ({ left, out, now }: { left: Someone[]; out: Someone; now: Someone }) => (
  <span className="flex flex-none items-center gap-1" aria-hidden>
    <span className="flex gap-[2px]">
      {left.slice(0, 2).map((x) => (
        <Head key={x.id} who={x} size={18} />
      ))}
      <Head who={out} size={18} out />
    </span>
    <Arrow />
    <Head who={now} size={30} />
  </span>
);
/** Somebody out, and that's that. */
export const JustOut = ({ out }: { out: Someone[] }) => (
  <span className="flex flex-none items-center gap-1" aria-hidden>
    {out.map((x) => (
      <Head key={x.id} who={x} size={30} out />
    ))}
  </span>
);
/** Everybody out till then, all of them filled at once. */
export const AllAtOnce = ({ out, now }: { out: Someone[]; now: Someone[] }) => (
  <span className="flex flex-none items-center gap-1" aria-hidden>
    <span className="grid grid-cols-2 gap-[2px]">
      {out.slice(0, 2).map((x) => (
        <Head key={x.id} who={x} size={22} out />
      ))}
    </span>
    <Arrow />
    <span className="grid grid-cols-2 gap-[2px]">
      {now.slice(0, 2).map((x) => (
        <Head key={x.id} who={x} size={22} />
      ))}
    </span>
  </span>
);
/** The couch in the order a choice gives, first at the left, each with what puts them there. */
export const InOrder = ({ who, of }: { who: Friend[]; of?: Record<string, number> }) => (
  <span className="mt-2 flex flex-wrap gap-y-2">
    {who.map((f, i) => (
      <span key={f.id} className="flex w-[52px] flex-col items-center gap-1 text-center">
        <span className="relative">
          <Avatar id={f.id} name={f.name} size={30} />
          <span className="type-num absolute -left-2 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-[2px] bg-background px-1 text-badge text-foreground">{i + 1}</span>
        </span>
        <b className="text-detail font-semibold leading-none text-foreground">{f.you ? "You" : f.name}</b>
        {of && <span className="text-badge leading-none">{num(of[f.id] ?? 0)}</span>}
      </span>
    ))}
  </span>
);
/** Two of the couch with the one person. */
export const Both = ({ one, who }: { one: Someone; who: Friend[] }) => (
  <span className="flex flex-none items-center" aria-hidden>
    <Avatar id={who[0].id} name={who[0].name} size={22} />
    <Head who={one} size={34} className="mx-[-4px] shadow-[0_0_0_2px_var(--secondary)]" />
    <Avatar id={who[1].id} name={who[1].name} size={22} />
  </span>
);
/** Somebody still in, for somebody free. */
export const Trade = ({ go, come }: { go: Someone; come: Someone }) => (
  <span className="flex flex-none items-center gap-1" aria-hidden>
    <Head who={go} size={30} />
    <ArrowLeftRight className="size-3.5 flex-none text-muted-foreground" />
    <Head who={come} size={30} />
  </span>
);
/** Five faces, as many lit as play. */
export function SoMany({ of, play, size = 40 }: { of: Someone[]; play: number; size?: number }) {
  return (
    <span data-so-many={play} className="flex gap-1.5" aria-hidden>
      {of.map((x, i) => (
        <span key={x.id} className={`relative block overflow-hidden rounded-[3px] transition-opacity ${i < play ? "" : "opacity-30"}`} style={{ width: size, height: size }}>
          <Face src={x.photo} name={x.name} className="size-full" />
          {i < play && <i className="absolute inset-x-0 top-0 h-[2px] bg-foreground" />}
        </span>
      ))}
    </span>
  );
}
