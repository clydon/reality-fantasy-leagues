"use client";

import type { ReactNode } from "react";
import { Ellipsis, type LucideIcon } from "lucide-react";
import { NavLink } from "../nav";
import { Sheet } from "./sheet";

// A thing's options (docs/design-round/settings-one-door.md): three dots, everywhere, and one sheet behind them. A show, a league, a
// game and a couch are the same sheet with different rows: the thing's own picture and name (so nobody wonders whose these are), two to
// four things to do as tiles, then how it's set for you, as your page's rows (settings/rows.tsx), and leaving it last, red. No gear
// anywhere in the app, and never two signs side by side. Where it's said, the word is Options.

/** The three dots. `due`: something in them waits on you. `className`: the bar's own button, where it has one. */
export function OptionsButton({ of, due, onClick, className = "grid size-11 place-items-center rounded-[3px]", ...rest }: { of: string; due?: string | null; onClick: () => void; className?: string } & Record<`data-${string}`, string | boolean | undefined>) {
  return (
    <button type="button" aria-label={`${of}: options${due ? `, ${due}` : ""}`} data-options="" {...rest} onClick={onClick} className={`relative ${className}`}>
      <Ellipsis className="size-5" aria-hidden />
      {due && <i data-menu-dot className="absolute right-1.5 top-2 size-2.5 rounded-full bg-chyron ring-2 ring-[rgba(16,14,21,.9)]" aria-hidden />}
    </button>
  );
}

/** Things to do with it, side by side: an icon over a word or two. */
export function Tiles({ children }: { children: ReactNode }) {
  return <div className="mb-3 grid auto-cols-fr grid-flow-col gap-2">{children}</div>;
}

export function Tile({ icon: Icon, label, due, href, onClick, data }: { icon: LucideIcon; label: string; due?: boolean; href?: string; onClick?: () => void; data: string }) {
  const cls = "nd-press relative flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[6px] bg-secondary px-1 text-center";
  const body = (
    <>
      <Icon className="size-5" aria-hidden />
      <span className="max-w-full text-detail font-semibold leading-tight">{label}</span>
      {due && <i className="absolute right-2 top-2 size-2.5 rounded-full bg-chyron" aria-label="Needs you" />}
    </>
  );
  return href ? (
    <NavLink href={href} data-tile={data} className={cls}>
      {body}
    </NavLink>
  ) : (
    <button type="button" data-tile={data} onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/** The sheet: `cover` is the thing's picture behind its name (its art), or `faces` beside it (a couch's people). */
export function OptionsSheet({ open, onOpenChange, name, line, cover, children }: { open: boolean; onOpenChange: (open: boolean) => void; name: ReactNode; line?: ReactNode; cover?: ReactNode; children: ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={name} subtitle={line} cover={cover}>
      <div data-options-sheet className="pt-1">
        {children}
      </div>
    </Sheet>
  );
}
