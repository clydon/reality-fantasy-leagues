"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, type LucideIcon } from "lucide-react";
import { NavLink } from "../nav";
import { BusyBits, useAction } from "../ui/busy";
import { Switch } from "./controls";

// The rows of your page and of a thing's options (docs/design-round/settings-one-door.md): what every phone's settings are made of, so
// nobody learns anything here. One shape: an icon on the left edge, two to five words, how it's set now at the right, a chevron. A plain
// on or off is a switch in the value's place. Panels of three or four with a gap between, and no headings: the gap groups them. No
// sentence under a row, but `line` for the one that can cost something (what a choice shows you, said where it's made). Leaving is
// `leave`: red, last, on its own.
//
// Motion says what changed and nothing else: a value's old word slides out as the new one comes in (Swap), and the marks under them
// (BellMark, EyeMark, BoardMark) are drawn as things stand: a bell with its line through it, an eye shut, a scoreboard covered. With less
// motion asked for, the same states, at once (new.css).

/** A panel of rows. `flat`: on a sheet, which is the panel. `asleep`: nothing here reaches you for now, so its switches lose their colour
 *  and its words step back, still readable: they can all still be set. */
export function Rows({ children, data, flat, asleep, className = "" }: { children: ReactNode; data?: string; flat?: boolean; asleep?: boolean; className?: string }) {
  return (
    <div data-rows={data} data-asleep={asleep || undefined} className={`overflow-hidden ${flat ? "-mx-3.5" : "rounded-[6px] bg-card"} ${asleep ? "text-muted-foreground [&_[data-switch]]:opacity-45 [&_[data-switch]]:saturate-0" : ""} ${className}`}>
      {children}
    </div>
  );
}

/** A row and what opens under it, as one: its own box (what a check finds it by), the hairline over it as in any list. */
export function RowBox({ children, ...data }: { children: ReactNode } & Record<`data-${string}`, string | undefined>) {
  return (
    <div {...data} className="[&:not(:first-child)>*_[data-row-words]]:border-t">
      {children}
    </div>
  );
}

/** A few words over a panel, only on a page of a row's own, where two panels need telling apart. */
export function RowsHead({ children, flat }: { children: ReactNode; flat?: boolean }) {
  return <h2 className={`mb-2 ${flat ? "" : "px-3.5"} text-detail font-semibold text-muted-foreground`}>{children}</h2>;
}

interface RowProps {
  icon?: LucideIcon;
  /** In the icon's place: a mark that says how it's set, a face, a show's art. */
  mark?: ReactNode;
  title: ReactNode;
  /** How it's set now: a word or two, never a sentence. */
  value?: string | null;
  /** Under the title: only what a choice here would cost. */
  line?: ReactNode;
  /** A dot: something here waits on you. */
  due?: boolean;
  leave?: boolean;
  /** The row is one thing to press, and this is its button: what puts right how it stands ("Turn on"). */
  cta?: string;
  data?: string;
}

const ROW = "nd-press group/row relative flex min-h-[54px] w-full items-center gap-3 px-3.5 text-left";

function Body({ icon: Icon, mark, title, value, line, due, leave, cta, end }: RowProps & { end?: ReactNode }) {
  return (
    <>
      {(Icon || mark) && (
        <span className={`grid size-8 flex-none place-items-center overflow-hidden rounded-[5px] ${mark ? "" : leave ? "text-live" : "bg-secondary"}`} aria-hidden>
          {mark ?? (Icon && <Icon className="size-[18px]" />)}
        </span>
      )}
      {/* The hairline starts at the words, as every list of settings draws it: the icons stand in one clear column. */}
      <span data-row-words className="flex min-h-[54px] min-w-0 flex-1 items-center gap-2.5 border-t border-border py-1.5 group-first/row:border-t-0">
        {/* The words keep at least their longest one whole; a long value gives way first (a phone set to larger text). */}
        <span className="min-w-min flex-1">
          <span className={`block text-body leading-snug ${leave ? "font-semibold text-live" : "font-medium"}`}>{title}</span>
          {line && <small className="mt-0.5 block text-detail leading-snug text-pretty text-muted-foreground">{line}</small>}
        </span>
        {value != null && <Swap value={value} />}
        {cta && <span className="flex h-9 flex-none items-center rounded-[3px] bg-foreground px-3 text-body-small font-bold text-background">{cta}</span>}
        {due && <i className="size-2.5 flex-none rounded-full bg-chyron" aria-label="Needs you" />}
        {end}
      </span>
    </>
  );
}

/** A row whose tap writes something you wait for (Leave, Take it off): pressed at once, the band, the page held (ui/busy.tsx). */
export function ActionRow({ action, ...p }: RowProps & { action: () => unknown }) {
  const { state, run, id } = useAction();
  return (
    <button type="button" data-row={p.data} aria-busy={state === "busy" || undefined} onClick={() => void run(action)} className={ROW}>
      <BusyBits state={state} id={id} />
      <Body {...p} />
    </button>
  );
}

/** A row that opens something, its value beside the chevron: to the right for somewhere else, down for a choice in place (`unfolds`, whether
 *  it's open), which turns over as it opens. `leave` has no chevron: it asks, it doesn't open. */
export function ValueRow({ href, onClick, busy, unfolds, ...p }: RowProps & { href?: string; onClick?: () => void; busy?: boolean; unfolds?: boolean }) {
  const end = p.leave ? null : unfolds !== undefined ? <ChevronDown className={`-mr-1 size-[18px] flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${unfolds ? "rotate-180" : ""}`} aria-hidden /> : <ChevronRight className="-mr-1 size-[18px] flex-none text-muted-foreground" aria-hidden />;
  if (href)
    return (
      <NavLink href={href} data-row={p.data} className={ROW}>
        <Body {...p} end={end} />
      </NavLink>
    );
  return (
    <button type="button" data-row={p.data} disabled={busy} aria-expanded={unfolds} onClick={onClick} className={ROW}>
      <Body {...p} end={end} />
    </button>
  );
}

/** A row that's on or off. `waits`: it moves once its write is saved, so the tap shows as heard and the page is held till then (ui/busy.tsx). */
export function ToggleRow({ on, onChange, waits, disabled, ...p }: Omit<RowProps, "value" | "due" | "leave"> & { on: boolean; onChange: (on: boolean) => unknown; waits?: boolean; disabled?: boolean }) {
  const { state, run, id } = useAction();
  return (
    <button type="button" role="switch" aria-checked={on} aria-busy={state === "busy" || undefined} data-row={p.data} data-setting={p.data} data-on={on ? "on" : "off"} disabled={disabled} onClick={() => void (waits ? run(() => onChange(!on)) : onChange(!on))} className={`${ROW} disabled:opacity-60`}>
      {waits && <BusyBits state={state} id={id} />}
      <Body {...p} end={<Switch on={on} />} />
    </button>
  );
}

/** A fact with nothing behind it. */
export function FactRow({ end, ...p }: RowProps & { end?: ReactNode }) {
  return (
    <div data-row={p.data} className={ROW.replace("nd-press ", "")}>
      <Body {...p} end={end} />
    </div>
  );
}

/** What a row opens in place, under it: a choice, or what it asks first. */
export function Under({ children, data }: { children: ReactNode; data?: string }) {
  return (
    <div data-under={data} className="nd-unfold px-3.5 pb-3.5">
      {children}
    </div>
  );
}

/** A list a row opens in place: rows of their own, a shade deeper, one line over the first of them. */
export function UnderRows({ children }: { children: ReactNode }) {
  return <div className="nd-unfold border-t border-border bg-background/40 [&>*:first-child_[data-row-words]]:!border-t-0">{children}</div>;
}

/** A value: as it changes, the old word goes up and out as the new one comes in from under it, so the eye lands on what changed. */
export function Swap({ value, className = "" }: { value: string; className?: string }) {
  const [now, setNow] = useState(value);
  const [was, setWas] = useState<string | null>(null);
  if (value !== now) {
    // A value that's only just been read isn't a change ("…" to On).
    setWas(now === "…" ? null : now);
    setNow(value);
  }
  return (
    <span data-row-value className={`relative grid min-w-0 max-w-[60%] justify-items-end overflow-hidden text-right text-row text-muted-foreground ${className}`}>
      {was !== null && (
        <span aria-hidden key={`was-${was}`} className="nd-swap-out col-start-1 row-start-1 truncate" onAnimationEnd={() => setWas(null)}>
          {was}
        </span>
      )}
      <span key={now} className={`col-start-1 row-start-1 max-w-full truncate ${was !== null ? "nd-swap-in" : ""}`}>
        {now}
      </span>
    </span>
  );
}

// ---- the marks: how it's set, drawn ----

const LINE = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The line through a mark that's off: drawn across as it goes off, with the ground cut away beside it so it reads at 18 px. */
function Slash({ on }: { on: boolean }) {
  return (
    <>
      <path d="M4.5 2.5 21.5 19.5" {...LINE} stroke="var(--secondary)" className="nd-slash" data-on={on || undefined} pathLength={1} strokeWidth={2.4} />
      <path d="M3 3 20.5 20.5" {...LINE} className="nd-slash" data-on={on || undefined} pathLength={1} />
    </>
  );
}

/** A bell: ringing room, or quiet with a line through it. It swings once as it comes back on. The same wherever a show's or your
 *  notifications are drawn, so off is seen where the bell is. */
export function BellMark({ off, tile = true }: { off: boolean; tile?: boolean }) {
  // It swings when it's turned back on, never for having arrived on.
  const [first] = useState(off);
  const [moved, setMoved] = useState(false);
  if (off !== first && !moved) setMoved(true);
  const svg = (
    <svg viewBox="0 0 24 24" className={`size-[18px] ${off ? "text-muted-foreground" : ""}`} data-bell-mark={off ? "off" : "on"}>
      <g key={off ? "off" : "on"} className={!off && moved ? "nd-swing" : undefined}>
        <path d="M10.268 21a2 2 0 0 0 3.464 0" {...LINE} />
        <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" {...LINE} />
      </g>
      <Slash on={off} />
    </svg>
  );
  return tile ? <span className="grid size-8 place-items-center rounded-[5px] bg-secondary">{svg}</span> : svg;
}

/** An eye: open, or with its line, for something kept from you (results) or from your couch (a show). */
export function EyeMark({ shut }: { shut: boolean }) {
  return (
    <span className="grid size-8 place-items-center rounded-[5px] bg-secondary">
      <svg viewBox="0 0 24 24" className="size-[18px]" data-eye-mark={shut ? "shut" : "open"}>
        <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" {...LINE} />
        <circle cx="12" cy="12" r="3" {...LINE} />
        <Slash on={shut} />
      </svg>
    </span>
  );
}

/** A scoreboard: its two numbers, or each under its cover. The covers slide over as scores are hidden. (The numbers are nobody's game.) */
export function BoardMark({ covered }: { covered: boolean }) {
  const id = useId();
  return (
    <span className="grid size-8 place-items-center rounded-[5px] bg-secondary" data-board-mark={covered ? "covered" : "shown"}>
      <svg viewBox="0 0 28 20" className="h-[18px] w-[26px]">
        <clipPath id={id}>
          <rect x="1.5" y="2" width="11.5" height="16" rx="1.5" />
          <rect x="15" y="2" width="11.5" height="16" rx="1.5" />
        </clipPath>
        <g className="type-num" fontSize="13" textAnchor="middle" fill="currentColor">
          <text x="7.2" y="14.6">
            7
          </text>
          <text x="20.7" y="14.6">
            3
          </text>
        </g>
        <g clipPath={`url(#${id})`}>
          <rect x="1.5" y="2" width="11.5" height="16" className="nd-cover fill-muted-foreground" data-on={covered || undefined} />
          <rect x="15" y="2" width="11.5" height="16" className="nd-cover fill-muted-foreground [transition-delay:60ms]" data-on={covered || undefined} />
        </g>
      </svg>
    </span>
  );
}
