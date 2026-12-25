"use client";

import { useState } from "react";
import { Check, Heart } from "lucide-react";
import { BusyBits, useHeld } from "../../ui/busy";

// The gallery's parts (docs/design-round/wizard-r2-shape.md): one visual grammar across its screens (PFD R3). A square is a
// choice of game or change; a row is a setting that opens; chips are one pick among a few; a bone fill is "chosen"; a dashed edge
// is "can't be had", with why; yellow is Start alone. Lower Third's tokens throughout (DESIGN.md), Night, 390 first.

// ---------- the gallery ----------

/** A base's length in its square's corner: quiet when it's the season (most of them), loud when it isn't (PFD's gap: a column of
 *  "Season" hides the exceptions). */
export const FOCUS = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-chyron-line";
/** A chip or a segment picked: the same lift and bone edge, never a white or bone fill (no white blocks). */
export const PICKED = "bg-foreground/[0.12] text-foreground outline outline-[1.5px] -outline-offset-[1.5px] outline-foreground";
/** One connected group of choices (the user, 2026-12-05): a single panel, hairlines between its rows. */
export const GROUP = "overflow-hidden rounded-[6px] bg-secondary outline-1 -outline-offset-1 outline-input";
/** A row of a group; picked, it takes the lighter grey lift (no white blocks). */
export const ROW = "flex w-full items-center gap-3 border-t border-border/70 px-3.5 text-left transition-colors duration-150 first:border-t-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-chyron-line";

/** A radio's mark at a row's end: an empty ring, or picked, a bone circle with a tick. */
export function Radio({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`grid size-[22px] flex-none place-items-center rounded-full transition-colors duration-150 ${on ? "bg-foreground text-background" : "outline-2 -outline-offset-2 outline-edge"}`}>
      {on ? <Check className="size-[14px]" strokeWidth={3.5} /> : null}
    </span>
  );
}

/** The Start bar: the stretch and the first lock, Start (the one yellow), and asking the couch first beside who it tells. */
/** The heart beside Start: saves the game to Community and saved games, to start again another time (the user, 2026-11-18). The
 *  square stays outlined either way, so Start is still the one heavy fill; the heart itself fills when it's saved. */
export function SaveHeart({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button type="button" data-gallery-save aria-pressed={on} aria-label={on ? "Saved. Tap to take it off your saved games" : "Save this game"} title={on ? "Saved" : "Save"} onClick={onToggle} className={`nd-press grid size-[52px] flex-none place-items-center rounded-[12px] outline-[1.5px] -outline-offset-[1.5px] outline-edge ${FOCUS}`}>
      <Heart className="size-6" strokeWidth={2.25} fill={on ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}

/**
 * The game as set over Start: its first clause the lead, the rest quiet, three lines at most. A tap opens it a sentence a line, never
 * taller than a third of the screen (the user, 2026-12-13: opened, a draft's sentence covered the screen it sits over), scrolling
 * inside itself.
 */
export function Summary({ text, className }: { text: string; className: string }) {
  const [all, setAll] = useState(false);
  const parts = text.split(/(?<=[:.;])\s/);
  if (all)
    return (
      <button type="button" data-gallery-summary aria-expanded onClick={() => setAll(false)} className={`block max-h-[33vh] w-full overflow-y-auto overscroll-contain text-left text-[14.5px] leading-[1.4] text-muted-foreground ${FOCUS} ${className}`}>
        <b className="block font-bold text-foreground">{parts[0]}</b>
        {text
          .slice(parts[0].length)
          .trim()
          .split(/(?<=[.;])\s+/)
          .filter(Boolean)
          .map((s, i) => (
            <span key={i} className="mt-1 block">
              {s}
            </span>
          ))}
      </button>
    );
  return (
    <button type="button" data-gallery-summary aria-expanded={false} onClick={() => setAll(true)} className={`block w-full text-left text-[14.5px] leading-[1.4] text-muted-foreground line-clamp-3 ${FOCUS} ${className}`}>
      <b className="font-bold text-foreground">{parts[0]}</b> {parts.slice(1).join(" ")}
    </button>
  );
}

export function StartBar({ line, label, tells, asked, onStart, onAsk, disabled, busy, save, warn, summary }: { line: string; label: string; summary?: string; tells: string; asked: string | null; onStart: () => void; onAsk?: (() => void) | null; disabled?: string | null; busy?: boolean; save?: { on: boolean; onToggle: () => void }; warn?: { text: string; fix: { label: string; onClick: () => void } | null; blocks?: boolean } | null }) {
  // Starting: the busy band on Start and the page held until the game is made (busy buttons, ui/busy.tsx).
  const held = useHeld(!!busy);
  return (
    // A toast rises above the Start bar, never over Start (data-toast-floor: ui/toast.tsx floorOf).
    <div data-gallery-startbar data-toast-floor>
      {summary && !disabled ? (
        // The game as set, in the engine's sentence (B2, decision 8): its first clause the lead, the rest quiet; three lines at most,
        // a tap reads it all (B3's checks: a long game's sentence took half the screen).
        <Summary text={summary} className={warn ? "mb-1" : "mb-2.5"} />
      ) : (disabled ?? line) ? (
        <p className={`truncate text-center text-detail text-muted-foreground ${warn && !disabled ? "mb-0.5" : "mb-2"}`} data-gallery-stretch>
          {disabled ?? line}
        </p>
      ) : null}
      {warn && !disabled && (
        <p data-gallery-start-warn className="mb-1 flex flex-wrap items-center justify-center gap-x-1.5 text-center text-body-small leading-snug">
          <span>{warn.text}</span>
          {warn.fix && (
            <button type="button" data-gallery-start-fix onClick={warn.fix.onClick} className={`min-h-11 font-semibold underline decoration-1 underline-offset-[3px] ${FOCUS}`}>
              {warn.fix.label}
            </button>
          )}
        </p>
      )}
      <div className="flex gap-2">
        {save && <SaveHeart on={save.on} onToggle={save.onToggle} />}
        <button type="button" data-gallery-start data-busy={busy || undefined} aria-busy={busy || undefined} onClick={() => !busy && onStart()} disabled={!busy && (!!disabled || !!warn?.blocks)} className={`nd-press type-caption relative flex h-[52px] min-w-0 flex-1 items-center justify-center rounded-[12px] bg-chyron px-4 text-[20px] text-chyron-foreground hover:brightness-110 disabled:bg-secondary disabled:text-muted-foreground ${busy ? "nd-held" : ""}`}>
          <BusyBits {...held} />
          <span className="relative truncate">{busy ? "Starting…" : label}</span>
        </button>
      </div>
      {asked ? (
        <p data-gallery-asked className="mt-2 text-center text-detail text-muted-foreground">
          {asked}
        </p>
      ) : (
        <div className={`mt-2 flex items-center gap-3 ${onAsk ? "justify-between" : "justify-center"}`}>
          <span className="min-w-0 text-detail text-muted-foreground">{tells}</span>
          {onAsk && (
            <button type="button" data-gallery-ask onClick={onAsk} className="nd-press h-11 flex-none rounded-[3px] px-3 text-body-small font-bold outline-1 -outline-offset-1 outline-input">
              Ask the couch first
            </button>
          )}
        </div>
      )}
    </div>
  );
}
