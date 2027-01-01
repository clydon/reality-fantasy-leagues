"use client";

import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ChevronRight, Minus, Plus, ShieldCheck } from "lucide-react";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { NavLink } from "../nav";
import { BusyBits, useAction, type ActionOpts } from "./busy";

// The new design's small parts (the mock's .btn, .row, .sh, .chip, .gd-chip). Rules they carry (the critique,
// 2026-10-23/24): yellow only for what you must do (an optional action is an outline); one spoiler chip
// everywhere; plates are for single moments, never stacked as list items (CaptionPlate is classic's, re-exported).

export { CaptionPlate } from "@/new/ui/caption-plate";

const BTN = {
  /** You need to do it: the one yellow on the screen. */
  must: "bg-chyron text-chyron-foreground",
  /** Optional: an outline on the panel. */
  optional: "bg-card outline-1 -outline-offset-1 outline-input",
  /** The surer of the two under a question: lighter than the plain one beside it, and never a white block. */
  lift: "bg-foreground/[.16] text-foreground",
  /** A plain strong action that isn't a duty (bone fill). */
  ink: "bg-foreground text-background",
  /** It clears something for good (the desk's "Clear and save"). */
  danger: "bg-live text-live-foreground",
};

/** A full-width one is at least 52 px and grows with its words, so a phone's larger text goes to a second line in place of being cut; one
 *  given a height keeps it. `small`: a row's own button, 40 px, so the row stays a row. */
const btnClass = (tone: keyof typeof BTN, wide?: boolean, className = "", small?: boolean) =>
  `nd-press flex ${small ? "h-10 px-3.5 text-body-small font-bold" : `${wide && !/(^|\s)h-/.test(className) ? "min-h-[52px] py-1.5 leading-tight" : "h-[52px]"} px-4 type-button`} items-center justify-center gap-2 rounded-[3px] text-center hover:brightness-110 ${BTN[tone]} ${wide ? "w-full" : ""}`;

type BtnProps = ComponentProps<"button"> & { tone?: keyof typeof BTN; wide?: boolean; small?: boolean };

/**
 * The app's button. With `action` it's a waited write (busy.tsx, docs/design-round/busy-buttons-shape.md): a tap runs it once,
 * pressed at once, Reveal's band crossing it after a beat, the page held until it settles; a failure is said in the toast and the
 * button is back as it was. `busyLabel` swaps its words while busy (in the same width); `lock={false}` leaves the page free;
 * `quiet` says nothing on failure (the caller says it in place). `onClick` still runs first; preventing it skips the action.
 */
export function Btn({ action, busyLabel, lock, fail, quiet, ...props }: BtnProps & { action?: () => unknown; busyLabel?: string } & Pick<ActionOpts, "lock" | "fail" | "quiet">) {
  if (action) return <ActionBtn {...props} action={action} busyLabel={busyLabel} opts={{ lock, fail, quiet }} />;
  const { tone = "optional", wide, small, className = "", ...rest } = props;
  return <button type="button" {...rest} className={`${btnClass(tone, wide, className, small)} disabled:bg-secondary disabled:text-muted-foreground disabled:outline-0 ${className}`} />;
}

function ActionBtn({ tone = "optional", wide, small, className = "", action, busyLabel, opts, children, onClick, ...props }: BtnProps & { action: () => unknown; busyLabel?: string; opts: ActionOpts }) {
  const { state, run, id } = useAction();
  const busy = state === "busy";
  const held = state !== "idle";
  return (
    <button
      type="button"
      {...props}
      // A held button never looks refused (the disabled grey): it keeps its colour and the band says it's working.
      disabled={props.disabled && !held}
      data-busy={busy || undefined}
      data-pressed={held || undefined}
      // The toast rises above it (ui/toast.tsx floorOf): a failure's "Try again" never lands on the button you'd try again with.
      data-toast-floor
      aria-busy={busy || undefined}
      aria-disabled={held || props["aria-disabled"] || undefined}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && !held) void run(action, opts);
      }}
      className={`${btnClass(tone, wide, className, small)} relative disabled:bg-secondary disabled:text-muted-foreground disabled:outline-0 ${held ? "nd-held" : ""} ${className}`}
    >
      <BusyBits state={state} id={id} />
      {busyLabel ? (
        <span className="relative grid">
          <span className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-2 ${busy ? "invisible" : ""}`}>{children}</span>
          <span aria-hidden={!busy} className={`col-start-1 row-start-1 ${busy ? "" : "invisible"}`}>
            {busyLabel}
          </span>
        </span>
      ) : (
        <span className="relative inline-flex items-center justify-center gap-2">
          {children}
          <span aria-hidden className="nd-busy-dots">
            …
          </span>
        </span>
      )}
    </button>
  );
}

/** A Btn that goes somewhere. */
export function BtnLink({ tone = "optional", wide, small, className = "", ...props }: ComponentProps<typeof NavLink> & { tone?: keyof typeof BTN; wide?: boolean; small?: boolean }) {
  return <NavLink {...props} className={`${btnClass(tone, wide, className, small)} ${className}`} />;
}

/** A section's heading: condensed caps, with an aside or one link on its line. `flush`: inside something already padded. */
export function SectionHead({ title, aside, flush, className = "" }: { title: ReactNode; aside?: ReactNode; flush?: boolean; className?: string }) {
  return (
    <div className={`mb-3 flex items-baseline justify-between gap-3 ${flush ? "" : "px-4"} ${className}`}>
      <h2 className="type-section">{title}</h2>
      {aside && <span className="text-detail text-muted-foreground">{aside}</span>}
    </div>
  );
}

type RowBase = { icon?: LucideIcon; iconClass?: string; title: ReactNode; detail?: ReactNode; end?: ReactNode; dot?: boolean };

function RowBody({ icon: Icon, iconClass = "bg-secondary", title, detail, end, dot, chevron }: RowBase & { chevron?: boolean }) {
  return (
    <>
      {Icon && (
        <span className={`grid size-10 flex-none place-items-center overflow-hidden rounded-[3px] ${iconClass}`}>
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <b className="type-row block">{title}</b>
        {detail && <small className="type-small mt-0.5 block text-muted-foreground">{detail}</small>}
      </span>
      {end}
      {dot && <i className="size-2.5 flex-none rounded-full bg-chyron-line" aria-label="Needs you" />}
      {chevron && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
}

const ROW = "nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0";
const ROW_PLAIN = "flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0";

/** A list row: an icon box, a title with one muted line, and what's on its end. A link when it has `href`. */
export function Row(props: RowBase & ({ href: string; onClick?: never } | { href?: never; onClick?: () => void })) {
  if (props.href) {
    return (
      <NavLink href={props.href} className={ROW}>
        <RowBody {...props} chevron />
      </NavLink>
    );
  }
  // Nothing behind it (a fact, like who you're signed in as): a plain row, not a button that does nothing (the drill pass, 2026-11-17).
  if (!props.onClick) {
    return (
      <div className={ROW_PLAIN}>
        <RowBody {...props} />
      </div>
    );
  }
  return (
    <button type="button" onClick={props.onClick} className={ROW}>
      <RowBody {...props} chevron />
    </button>
  );
}

/** Where a folded list leaves people out (people-named.ts rowsShown): three dots down the faces, over the row after them. */
export function SkipDots({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden data-skip className={`absolute flex flex-col gap-[3px] ${className}`}>
      {[0, 1, 2].map((k) => (
        <i key={k} className="block size-[2.5px] rounded-full bg-muted-foreground" />
      ))}
    </span>
  );
}

export function Chip({ on, className = "", ...props }: ComponentProps<"button"> & { on?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      {...props}
      className={`inline-flex h-9 items-center rounded-[2px] px-3 text-sm font-semibold transition-colors ${on ? "chosen" : "bg-secondary"} ${className}`}
    />
  );
}

/** Nothing here (yet): what this place is for, and the one thing to do about it. */
export function EmptyState({ icon: Icon, title, line, action }: { icon?: LucideIcon; title: ReactNode; line?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {Icon && (
        <span className="mb-3 grid size-12 place-items-center rounded-[3px] bg-secondary text-muted-foreground">
          <Icon className="size-6" aria-hidden />
        </span>
      )}
      <b className="type-caption text-[22px]">{title}</b>
      {line && <p className="mt-2 max-w-[300px] text-sm leading-snug text-muted-foreground">{line}</p>}
      {action && <div className="mt-5 w-full max-w-[300px]">{action}</div>}
    </div>
  );
}

/**
 * The one spoiler chip, on every guarded surface: "Spoiler-safe · you're up to Ep N · Change". `seenThrough` null:
 * spoiler protection is off (Account settings), so there's nothing to guard.
 */
export function GuardChip({ seenThrough, onChange, ep = "Ep", names, className = "" }: { seenThrough: number | null; onChange?: () => void; ep?: string; names?: Record<number, GameLabel> | null; className?: string }) {
  if (seenThrough == null) {
    return <p className={`flex h-9 items-center px-0.5 text-xs font-semibold text-muted-foreground ${className}`}>Spoiler protection is off: you see results as they come</p>;
  }
  return (
    <button
      type="button"
      onClick={onChange}
      className={`flex h-9 w-full items-center gap-[7px] rounded-[3px] bg-good/10 px-2.5 text-left text-xs font-bold ${className}`}
      style={{ color: "var(--good)" }}
    >
      <ShieldCheck className="size-[15px] flex-none" aria-hidden />
      <span className="flex-1">
        <b>Spoiler-safe</b> · {seenThrough ? `you're up to ${epName({ episode: ep, ep, names }, seenThrough, "short")}` : "not started yet"}
      </span>
      {onChange && <b className="text-foreground">Change</b>}
    </button>
  );
}

/** A number you step up or down (where you are in a season: never under 0 or past `max`). */
export function Stepper({ value, max, label, onChange }: { value: number; max: number; label: string; onChange: (n: number) => void }) {
  return (
    <div className="flex flex-none items-center" data-stepper={label}>
      <button type="button" aria-label={`Earlier in ${label}`} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - 1))} className="grid size-11 place-items-center rounded-[3px] bg-card disabled:opacity-40">
        <Minus className="size-5" aria-hidden />
      </button>
      <b className="type-num w-9 text-center text-num" aria-live="polite">
        {value}
      </b>
      <button type="button" aria-label={`Later in ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className="grid size-11 place-items-center rounded-[3px] bg-card disabled:opacity-40">
        <Plus className="size-5" aria-hidden />
      </button>
    </div>
  );
}
