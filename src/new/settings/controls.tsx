"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Btn } from "../ui/parts";

// Settings' controls (step 15 part 1; settings Round 1), used by a game's settings, a league's picture and the sheets here; your page and
// a thing's options are rows (rows.tsx, since docs/design-round/settings-one-door.md), which draw their switches and choices with these:
//   - a switch (SwitchRow, Switch): on or off, applied at once. It reads on by three cues, the knob at the right, a tick in it (a tick
//     means on, as everywhere: a cold read couldn't tell on from off without it), and a green track, as every phone draws it (it was the ink
//     at 40% until 2026-12-23: grey "means it can't be used", the cold walk said of a page of them, and tapped one off to turn it on);
//   - a choice of two or three, side by side (Segmented): the chosen part is the `chosen` lift, the rest muted.
// What Undo can't take back asks first, in place, under its control (Ask). Each change saves as it's tapped.

/** A setting that's on or off: its title, a line only where it could be misread or says an outcome, and the switch. */
export function SwitchRow({
  on,
  title,
  line,
  onChange,
  data,
  disabled,
  still,
}: {
  on: boolean;
  title: string;
  line?: ReactNode;
  onChange: (on: boolean) => void;
  data: string;
  disabled?: boolean;
  /** It can't apply now (a mute holds it): drawn off, read-only, words at full contrast. */
  still?: boolean;
}) {
  const shown = still ? false : on;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={shown}
      aria-disabled={still || undefined}
      data-setting={data}
      data-on={on ? "on" : "off"}
      data-still={still ? "" : undefined}
      disabled={disabled || still}
      onClick={() => onChange(!on)}
      className={`nd-press flex w-full items-center gap-3 border-t border-border text-left first:border-t-0 ${line ? "min-h-[64px] py-2" : "min-h-[56px] py-1.5"} ${still ? "" : "disabled:opacity-60"}`}
    >
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">{title}</b>
        {line && <small className="mt-0.5 block text-detail leading-snug text-pretty text-muted-foreground">{line}</small>}
      </span>
      <Switch on={shown} faint={still} />
    </button>
  );
}

/** The switch's own mark, for a row that draws its own (the watch along's chat filter). */
export function Switch({ on, faint }: { on: boolean; faint?: boolean }) {
  return (
    <span
      aria-hidden
      data-switch={on ? "on" : "off"}
      className={`relative h-[30px] w-[52px] flex-none rounded-full transition-colors ${faint ? "opacity-45" : ""} ${on ? "bg-[color-mix(in_oklab,var(--good)_78%,var(--background))]" : "bg-secondary shadow-[inset_0_0_0_1px_var(--edge)]"}`}
    >
      <i className={`absolute top-[3px] grid size-6 place-items-center rounded-full transition-[left] ${on ? "left-[25px] bg-foreground text-background" : "left-[3px] bg-muted-foreground"}`}>
        {on && <Check className="size-3.5" strokeWidth={3.5} />}
      </i>
    </span>
  );
}

/** One of a few choices as a ring and a line (a show's settings page and a couch's chat row keep these). */
/** Two or three choices side by side, one connected panel: the chosen one lifted (`chosen`), never a white block. `sub`: a word
 *  under each title. `attrs` gives each its data attribute (what the checks find). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onPick,
  attrs,
  disabled,
}: {
  label: string;
  options: { id: T; title: string; sub?: string }[];
  value: T;
  onPick: (id: T) => void;
  attrs: (id: T) => Record<string, string>;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-[3px] rounded-[3px] bg-secondary p-[3px]">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          {...attrs(o.id)}
          disabled={disabled}
          onClick={() => value !== o.id && onPick(o.id)}
          className={`nd-press flex min-w-0 flex-1 flex-col items-center justify-center rounded-[2px] px-0.5 text-center text-body-small font-bold leading-tight transition-colors ${o.sub ? "h-[54px] gap-0.5" : "h-11"} ${value === o.id ? "chosen" : "text-muted-foreground"}`}
        >
          <span className="max-w-full truncate">{o.title}</span>
          {o.sub && <small className="text-[12px] font-medium">{o.sub}</small>}
        </button>
      ))}
    </div>
  );
}

/** Back to the starting value: "Reset to recommended" (ours) or "Use my default" (yours, on a show or a couch). */
export function ResetLink({ label, onClick, data }: { label: string; onClick: () => void; data: string }) {
  return (
    <button type="button" data-reset={data} onClick={onClick} className="-my-2.5 min-h-11 text-detail font-semibold underline underline-offset-[3px]">
      {label}
    </button>
  );
}

/** A page's section heading inside a settings page: smaller than the page's own, with an optional line under it. */
export function PageSection({ title, line, children, data, className = "" }: { title: string; line?: ReactNode; children: ReactNode; data?: string; className?: string }) {
  return (
    <section {...(data ? { [`data-${data}`]: "" } : {})} className={`mt-6 px-4 first:mt-4 ${className}`}>
      <h4 className="type-caption text-[19px] font-black italic">{title}</h4>
      {line && <p className="mt-1 text-detail leading-snug text-muted-foreground">{line}</p>}
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

/** What Undo can't take back, asked in place under its control: the question, a line on what happens, and two equal buttons, the
 *  keeping one first, both outlined (the check: an ink keep button was a white block that outshone the plate's yellow); the other's
 *  words red when it's leaving (Sign out). Neither is yellow. */
export function Ask({
  title,
  line,
  keep,
  go,
  onKeep,
  onGo,
  action,
  busy,
  danger,
  data,
}: {
  title: string;
  line?: ReactNode;
  keep: string;
  go: string;
  onKeep: () => void;
  onGo?: () => void;
  /** In place of `onGo`, a write you wait for: the button says it's working and holds the page (ui/busy.tsx). */
  action?: () => unknown;
  busy?: boolean;
  danger?: boolean;
  data: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    head.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={box} data-ask={data} role="group" aria-label={title} className="nd-unfold scroll-mb-4 border-t border-border pb-3.5 pt-3">
      <b ref={head} tabIndex={-1} className="block text-row font-semibold outline-none">
        {title}
      </b>
      {line && <p className="mt-1 text-detail leading-snug text-muted-foreground">{line}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" data-ask-keep onClick={onKeep} className="nd-press flex h-11 flex-1 items-center justify-center rounded-[3px] bg-secondary text-row font-bold outline-1 -outline-offset-1 outline-edge">
          {keep}
        </button>
        {action ? (
          <Btn data-ask-go action={action} className={`h-11 flex-1 ${danger ? "text-live" : ""}`}>
            {go}
          </Btn>
        ) : (
        <button
          type="button"
          data-ask-go
          disabled={busy}
          onClick={onGo}
          className={`nd-press flex h-11 flex-1 items-center justify-center rounded-[3px] bg-secondary text-row font-bold outline-1 -outline-offset-1 outline-edge disabled:opacity-60 ${danger ? "text-live" : ""}`}
        >
          {busy ? "…" : go}
        </button>
        )}
      </div>
    </div>
  );
}
