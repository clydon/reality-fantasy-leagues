"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, type LucideIcon } from "lucide-react";
import { NavLink } from "../nav";
import { Recommended } from "../ui/recommended";

// Settings' controls (step 15 part 1; settings Round 1; piece 5, docs/design-round/settings-shape.md), shared with a show's
// settings page, its Notifications sheet, a couch's chat row and a game's settings. Your settings is one page of these, each group a
// heading over one connected panel (GroupHead, Panel), and every row in a panel one of three forms, and only these:
//   - a switch (SwitchRow): on or off, applied at once. It reads on by three cues, the knob at the right, a tick in it (a tick means
//     on, as everywhere: the cold read couldn't tell on from off without it), and a track of the ink at 40%; never a white bar (five
//     on switches in a column read as knobs, not a white block);
//   - a choice (ChoiceRow: two or three side by side; StackChoice: three stacked when a name is long): the chosen part is the
//     `chosen` lift, the rest muted;
//   - a door (Door): a row with a right chevron, opening a page or a sheet.
// An override (a show or a couch set its own way) is a door indented under the control it overrides (Override), with no control of
// its own. What Undo can't take back asks first, in place, under its control (Ask). Each change saves as it's tapped.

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
        <b className="block text-[15px] font-semibold">{title}</b>
        {line && <small className="mt-0.5 block text-[13px] leading-snug text-pretty text-muted-foreground">{line}</small>}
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
      className={`relative h-[30px] w-[52px] flex-none rounded-full transition-colors ${faint ? "opacity-45" : ""} ${on ? "bg-[color-mix(in_oklab,var(--foreground)_40%,transparent)]" : "bg-secondary shadow-[inset_0_0_0_1px_var(--edge)]"}`}
    >
      <i className={`absolute top-[3px] grid size-6 place-items-center rounded-full transition-[left] ${on ? "left-[25px] bg-foreground text-background" : "left-[3px] bg-muted-foreground"}`}>
        {on && <Check className="size-3.5" strokeWidth={3.5} />}
      </i>
    </span>
  );
}

/** One of a few choices as a ring and a line (a show's settings page and a couch's chat row keep these). */
export function Choice({ on, title, line, recommended, onPick, data }: { on: boolean; title: string; line: string; recommended?: boolean; onPick: () => void; data: string }) {
  return (
    <button type="button" role="radio" aria-checked={on} data-choice={data} onClick={() => !on && onPick()} className="nd-press flex min-h-[56px] w-full items-center gap-3 py-1.5 text-left">
      <i className={`grid size-5 flex-none place-items-center rounded-full border-2 ${on ? "border-foreground" : "border-edge"}`} aria-hidden>
        {on && <i className="size-2.5 rounded-full bg-foreground" />}
      </i>
      <span className="min-w-0">
        <b className="block text-[15px] font-semibold">
          {title}
          {recommended && <Recommended className="ml-2" />}
        </b>
        {line && <small className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{line}</small>}
      </span>
    </button>
  );
}

// The one tag (ui/recommended.tsx, settings Round 4), still importable from here.
export { Recommended };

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
          className={`nd-press flex min-w-0 flex-1 flex-col items-center justify-center rounded-[2px] px-1 text-center text-[14px] font-bold leading-tight transition-colors ${o.sub ? "h-[54px] gap-0.5" : "h-11"} ${value === o.id ? "chosen" : "text-muted-foreground"}`}
        >
          <span className="max-w-full truncate">{o.title}</span>
          {o.sub && <small className="text-[12px] font-medium">{o.sub}</small>}
        </button>
      ))}
    </div>
  );
}

/** A setting with its title over its control and a line under it (a show's settings page). */
export function SettingBlock({ title, end, line, children, data }: { title: string; end?: ReactNode; line: ReactNode; children: ReactNode; data: string }) {
  return (
    <div {...{ [`data-${data}`]: "" }} className="border-t border-border pb-3.5 pt-3 first:border-t-0">
      <div className="mb-2.5 flex min-h-6 items-center justify-between gap-2">
        <b className="text-[15px] font-semibold">{title}</b>
        {end}
      </div>
      {children}
      <small className="mt-2 block text-[13px] leading-snug text-muted-foreground">{line}</small>
    </div>
  );
}

/** A group of settings on a settings page: its name over what it's set to, and a chevron; a tap opens its page (Your phones,
 *  Install the app). */
export function GroupRow({ id, icon: Icon, title, value, onClick, tone }: { id: string; icon: LucideIcon; title: string; value: ReactNode; onClick: () => void; tone?: "off" }) {
  return (
    <button type="button" data-group={id} onClick={onClick} className="nd-press flex min-h-[64px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] font-semibold">{title}</b>
        <small data-group-value className={`mt-0.5 block text-[13px] leading-snug ${tone === "off" ? "text-foreground" : "text-muted-foreground"}`}>
          {value}
        </small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Back to the starting value: "Reset to recommended" (ours) or "Use my default" (yours, on a show or a couch). */
export function ResetLink({ label, onClick, data }: { label: string; onClick: () => void; data: string }) {
  return (
    <button type="button" data-reset={data} onClick={onClick} className="-my-2.5 min-h-11 text-[13px] font-semibold underline underline-offset-[3px]">
      {label}
    </button>
  );
}

/** A page's section heading inside a settings page: smaller than the page's own, with an optional line under it. */
export function PageSection({ title, line, children, data, className = "" }: { title: string; line?: ReactNode; children: ReactNode; data?: string; className?: string }) {
  return (
    <section {...(data ? { [`data-${data}`]: "" } : {})} className={`mt-6 px-4 first:mt-4 ${className}`}>
      <h4 className="type-caption text-[19px] font-black italic">{title}</h4>
      {line && <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{line}</p>}
      <div className="mt-1.5">{children}</div>
    </section>
  );
}

/** A long section folded shut under a row saying what it's set to: a tap opens it in place, and each opens on its own.
 *  `initial`: open from the start (a link that named it). */
export function Fold({ id, icon: Icon, title, value, children, initial = false }: { id: string; icon: LucideIcon; title: string; value: ReactNode; children: ReactNode; initial?: boolean }) {
  const [open, setOpen] = useState(initial);
  const body = useId();
  return (
    <div data-fold={id} data-open={open ? "open" : undefined} className="border-t border-border first:border-t-0">
      <button type="button" aria-expanded={open} aria-controls={body} onClick={() => setOpen(!open)} className="nd-press flex min-h-[64px] w-full items-center gap-3 py-2 text-left">
        <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[15px] font-semibold">{title}</b>
          <small className={`mt-0.5 block text-[13px] leading-snug ${open ? "text-foreground" : "text-muted-foreground"}`} data-fold-value>
            {value}
          </small>
        </span>
        <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div id={body} className="nd-unfold pb-4">
          {children}
        </div>
      )}
    </div>
  );
}

// ---- Your settings' one page (piece 5) ----

/** A group on Your settings: its heading (the sub-section voice, never the bar title's size, no chevron) over its panels. `id` is
 *  what a link scrolls to (`?page=`), and what the checks find. */
export function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section data-section={id} aria-labelledby={`settings-${id}`} className="mt-7 scroll-mt-[60px] px-4 first:mt-5">
      <h2 id={`settings-${id}`} className="type-caption mb-2 text-[19px] leading-none">
        {title}
      </h2>
      <div className="flex flex-col gap-2">{children}</div>
    </section>
  );
}

/** One connected panel: the rows of a group (or of one control and its overrides), hairlines between them, no shadow. */
export function Panel({ children, data, className = "" }: { children: ReactNode; data?: string; className?: string }) {
  return (
    <div {...(data ? { [`data-${data}`]: "" } : {})} className={`rounded-[4px] bg-card px-3.5 ${className}`}>
      {children}
    </div>
  );
}

/** A choice of two or three side by side, under its title, inside a panel. */
export function ChoiceRow<T extends string>({
  title,
  data,
  ...seg
}: { title: string; data: string } & Parameters<typeof Segmented<T>>[0]) {
  return (
    <div data-choice-row={data} className="border-t border-border pb-3 pt-2.5 first:border-t-0">
      <b className="mb-2 block text-[15px] font-semibold">{title}</b>
      <Segmented {...seg} />
    </div>
  );
}

/** Three choices stacked, when a name is long (Couch chat's Skip possible spoilers): one panel, the chosen row lifted. */
export function StackChoice<T extends string>({ label, options, value, onPick, data }: { label: string; options: { id: T; title: string }[]; value: T; onPick: (id: T) => void; data: (id: T) => string }) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-3.5 flex flex-col">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          data-choice={data(o.id)}
          onClick={() => value !== o.id && onPick(o.id)}
          className={`nd-press flex min-h-[48px] items-center px-3.5 text-left text-[15px] font-semibold last:rounded-b-[4px] ${value === o.id ? "chosen" : "text-muted-foreground"}`}
        >
          {o.title}
        </button>
      ))}
    </div>
  );
}

/** A door: a row opening a page, a sheet or another screen, with its icon (optional), its name, what it's set to (optional) and a
 *  chevron. A link when `href`, else a button. */
export function Door({
  icon: Icon,
  lead,
  title,
  value,
  href,
  onClick,
  data,
  chevron = true,
}: {
  icon?: LucideIcon;
  /** In place of an icon: faces or art, 24px at most (PFD R2). */
  lead?: ReactNode;
  title: ReactNode;
  value?: ReactNode;
  href?: string;
  onClick?: () => void;
  data?: string;
  chevron?: boolean;
}) {
  const body = (
    <>
      {Icon && <Icon className="size-5 flex-none text-muted-foreground" aria-hidden />}
      {lead && <span className="flex w-[52px] flex-none items-center">{lead}</span>}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-[15px] font-semibold">{title}</b>
        {value && <small className="mt-0.5 block truncate text-[13px] leading-snug text-muted-foreground">{value}</small>}
      </span>
      {chevron && (href || onClick) && <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const cls = `nd-press flex w-full items-center gap-3 border-t border-border text-left first:border-t-0 ${value ? "min-h-[60px] py-2" : "min-h-[52px] py-1.5"}`;
  const attrs = data ? { "data-group": data } : {};
  if (href)
    return (
      <NavLink href={href} className={cls} {...attrs}>
        {body}
      </NavLink>
    );
  if (!onClick)
    return (
      <div className={cls} {...attrs}>
        {body}
      </div>
    );
  return (
    <button type="button" onClick={onClick} className={cls} {...attrs}>
      {body}
    </button>
  );
}

/** A show or a couch set its own way, under the control it overrides: its mark (24px at most), its name and its state, opening
 *  where it's set. Indented, with no control of its own, so it reads as an exception, never a second switch. */
export function Override({ lead, name, state, href, onClick, data }: { lead?: ReactNode; name: string; state: string; href?: string; onClick?: () => void; data: Record<string, string> }) {
  const body = (
    <>
      {lead && <span className="grid size-6 flex-none place-items-center overflow-hidden rounded-[3px]">{lead}</span>}
      <span className="min-w-0 flex-1 truncate text-[14px]">
        <b className="font-semibold">{name}</b>
        <span className="text-muted-foreground"> · {state}</span>
      </span>
      {(href || onClick) && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const cls = "nd-press flex min-h-11 w-full items-center gap-2.5 border-t border-border pl-4 text-left";
  if (href)
    return (
      <NavLink href={href} className={cls} {...data}>
        {body}
      </NavLink>
    );
  return (
    <button type="button" onClick={onClick} className={cls} {...data}>
      {body}
    </button>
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
  busy,
  danger,
  data,
}: {
  title: string;
  line?: ReactNode;
  keep: string;
  go: string;
  onKeep: () => void;
  onGo: () => void;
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
      <b ref={head} tabIndex={-1} className="block text-[15px] font-semibold outline-none">
        {title}
      </b>
      {line && <p className="mt-1 text-[14px] leading-snug text-muted-foreground">{line}</p>}
      <div className="mt-3 flex gap-2">
        <button type="button" data-ask-keep onClick={onKeep} className="nd-press flex h-11 flex-1 items-center justify-center rounded-[3px] bg-secondary text-[15px] font-bold outline-1 -outline-offset-1 outline-edge">
          {keep}
        </button>
        <button
          type="button"
          data-ask-go
          disabled={busy}
          onClick={onGo}
          className={`nd-press flex h-11 flex-1 items-center justify-center rounded-[3px] bg-secondary text-[15px] font-bold outline-1 -outline-offset-1 outline-edge disabled:opacity-60 ${danger ? "text-live" : ""}`}
        >
          {busy ? "…" : go}
        </button>
      </div>
    </div>
  );
}
