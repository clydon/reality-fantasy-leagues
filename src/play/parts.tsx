"use client";

// Parts the page shares with the rooms still to come (the guests round's lab draws with them: src/new/dev/guests-lab): one line as wide as it
// can be, two teams' fields, the one thing to do, and a sheet.
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { facing, ground } from "../lib/team-look/colours";
import { splitOf } from "../lib/team-look/draw";
import { colourField } from "../new/sports/team-field";
import TEAMS from "../../scripts/play/teams.json";

/** How large this phone's words are, beside the usual. */
export const textScale = () => (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
/** One line as large as its box is wide, never past `max` (the hub's own: home-round-b kit.tsx Fit). */
export function Fit({ children, max = 64, className = "" }: { children: string; max?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const guess = Math.min(max, 358 / (children.length * 0.47));
  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const fit = () => {
      el.style.fontSize = "100px";
      const w = el.offsetWidth;
      el.style.fontSize = `${Math.min(max, Math.floor((95 * box.clientWidth) / w))}px`;
    };
    fit();
    let on = true;
    void document.fonts?.ready.then(() => on && fit());
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      on = false;
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [children, max]);
  return (
    <span ref={ref} className={`inline-block whitespace-nowrap ${className}`} style={{ fontSize: guess }}>
      {children}
    </span>
  );
}

type Coloured = { color: string | null; alt?: string | null; name?: string; abbr?: string | null };
/** The two of a game in the colours they face each other in (lib/team-look). A room's told a name and a colour and nothing else: the league's own letters for that name bring the second one. */
export function faced<T extends Coloured>(two: T[]): T[] {
  const known = two.map((t) => ({ ...t, color: t.color?.replace("#", "") ?? null, abbr: t.abbr ?? (TEAMS as unknown as Record<string, [string, string]>)[t.name ?? ""]?.[0] ?? null }));
  return known.length === 2 ? facing(known[0], known[1]) : known;
}
const css = (c: string | null) => (c ? (c.startsWith("#") ? c : `#${c}`) : "#4a4558");

/** The two teams' fields on the house's forward slant (their colours alone, never a logo: this page is for strangers). `lit`: yours. `parted`: the curtain, drawn. */
export function Fields({ sides: given, lit = null, parted = false }: { sides: Coloured[]; lit?: 0 | 1 | "both" | null; parted?: boolean }) {
  const sides = faced(given);
  return (
    <span aria-hidden className="absolute inset-0 block overflow-hidden">
      {sides.map((s, i) => (
        <span
          key={i}
          className={`gl-part absolute inset-y-0 block overflow-hidden ${i ? "left-[calc(50%-28px)] right-0 [clip-path:polygon(56px_0,100%_0,100%_100%,0_100%)]" : "left-0 right-[calc(50%-28px)]"}`}
          style={{ transform: parted ? `translateX(${i ? 115 : -115}%)` : "none", background: colourField(css(s.color), "rest") }}
        >
          <span className="absolute inset-0 block transition-opacity duration-300" style={{ opacity: lit === i || lit === "both" ? 1 : 0.42, background: `linear-gradient(${i ? 250 : 110}deg, ${colourField(css(s.color), "lit")}, transparent 92%)` }} />
        </span>
      ))}
      <span className={`absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.5),rgba(6,8,12,.12)_34%,rgba(6,8,12,.3)_70%,rgba(6,8,12,.72))] transition-opacity duration-300 ${parted ? "opacity-0" : ""}`} />
    </span>
  );
}

/** A game's picture: its two teams' colours on the slant, going dark to the outside where the words are. */
export function Halves({ teams }: { teams: Coloured[] }) {
  const [a, h] = faced(teams);
  return (
    <span aria-hidden className="absolute inset-0 -z-10 block" style={{ background: `linear-gradient(90deg, rgba(6,8,12,.3), transparent 34%, transparent 66%, rgba(6,8,12,.3)), ${splitOf(ground(a), ground(h))}` }} />
  );
}

/** The one thing to do: the hub's own bar, cut on the forward slant. */
export function Bar({ title, line, tone = "must", onClick, end, disabled, type = "button", data }: { title: string; line?: ReactNode; tone?: "must" | "glass"; onClick?: () => void; end?: ReactNode; disabled?: boolean; type?: "button" | "submit"; data?: string }) {
  const must = tone === "must";
  return (
    <button type={type} data-bar={data} disabled={disabled} onClick={onClick} className={`nd-press relative isolate flex min-h-[66px] w-full items-center gap-3 px-4 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-50 ${must ? "text-chyron-foreground" : "text-white"}`}>
      <span aria-hidden className={`absolute inset-0 -z-10 [clip-path:polygon(0_0,100%_0,calc(100%_-_15px)_100%,0_100%)] ${must ? "bg-chyron" : "bg-white/[.24]"}`} />
      <span className="min-w-0 flex-1">
        <b className="type-caption gl-26 block whitespace-nowrap">{title}</b>
        {line && <span className={`mt-1 block text-body-small font-semibold leading-tight ${must ? "opacity-80" : "text-white/85"}`}>{line}</span>}
      </span>
      {end && <span className="mr-3 flex-none">{end}</span>}
    </button>
  );
}

/** A question's up behind whatever's open: every sheet says so, since it won't wait. */
export const AskingContext = createContext(false);
/** A sheet from the foot: the browser's own dialog, so the focus, Escape and what's behind it are the browser's to keep. A swipe down on its
 *  top closes it, as the app's do. */
export function Sheet({ open, onClose, title, line, children, foot, aside, lead }: { /** Whose it is, before their name. */ lead?: ReactNode; /** Its one button, under whatever scrolls. */ foot?: ReactNode; /** Beside the close. */ aside?: ReactNode; open: boolean; onClose: () => void; title: string; line?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const asking = useContext(AskingContext);
  const [drag, setDrag] = useState<{ y: number; by: number } | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Its name first, not the button that closes it.
      d.querySelector("h2")?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  const top = {
    onPointerDown: (e: PointerEvent) => {
      if ((e.target as Element).closest("button")) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ y: e.clientY, by: 0 });
    },
    onPointerMove: (e: PointerEvent) => drag && setDrag({ ...drag, by: Math.max(0, e.clientY - drag.y) }),
    onPointerUp: () => {
      if (drag && drag.by > 70) onClose();
      setDrag(null);
    },
    onPointerCancel: () => setDrag(null),
  };
  return (
    <dialog
      ref={ref}
      aria-label={title}
      data-sheet={open ? title : undefined}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="play-sheet dark fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[14px] bg-card p-0 text-foreground shadow-sheet outline-none open:flex"
      style={drag ? { transform: `translateY(${drag.by}px)`, transition: "none" } : undefined}
    >
      {open && (
        <>
          <div {...top} className="flex-none cursor-grab touch-none">
            <i aria-hidden className="mx-auto mb-1.5 mt-2.5 block h-1 w-10 rounded-full bg-input" />
            <div className={`flex justify-between gap-3 px-4 pb-2.5 pt-1 ${lead ? "items-center" : "items-start"}`}>
              {lead}
              <div className={lead ? "min-w-0 flex-1" : "min-w-0"}>
                <h2 tabIndex={-1} className="type-sheet-title outline-none">{title}</h2>
                {line && <p className="type-sub mt-[5px] font-medium text-muted-foreground">{line}</p>}
              </div>
              {aside && <span className="ml-auto flex-none">{aside}</span>}
              <button type="button" aria-label="Close" onClick={onClose} className={`-mr-2.5 -mt-1.5 grid size-11 flex-none place-items-center rounded-[3px] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground ${lead ? "self-start" : ""}`}>
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </div>
          {asking && (
            <button type="button" data-asking onClick={onClose} className="gl-in nd-press mx-4 mb-3 flex min-h-12 flex-none items-center justify-between gap-3 rounded-[3px] chosen px-3.5 text-left text-row font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
              There’s a question up
              <span className="text-chyron underline underline-offset-4">Answer it</span>
            </button>
          )}
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(22px+env(safe-area-inset-bottom,0px))]">{children}</div>
          {foot && <div className="flex-none border-t border-border px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3">{foot}</div>}
        </>
      )}
    </dialog>
  );
}

export const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;
