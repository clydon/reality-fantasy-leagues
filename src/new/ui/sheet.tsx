"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useSheetSwipe } from "@/new/ui/use-sheet-swipe";
import { useSheetHistory } from "./sheet-history";
import { ARRIVE, SPRING } from "./swipe-pager";
import { useTitleStep } from "./title-card";

// The new design's sheet (the mock's .sheet): rises from the bottom of the phone column over a scrim, a grab
// handle, a condensed caps title with one line under it, and a close button. Base UI's Dialog traps focus and
// closes on Escape or a scrim tap; a swipe down closes it too (classic's use-sheet-swipe.ts), and so does the phone's
// back (./sheet-history.ts). Reduced motion: no slide, the scrim still fades. `back`: a sheet reached from another one (the show's
// ⋯ menu › Everything else) puts a back arrow before its title, for the sheet it came from. `stepper`: a sheet that steps through
// a list (a player's sheet through the table): ‹ › beside Close, and a sideways swipe on its header (the user, 2026-10-31). The
// header and what's under it follow the finger, the neighbour's name coming in at the edge; past a fifth, or on a flick, they
// slide out the way they're going and the next one slides in from the other side; the ends stretch and spring back. `foot`: what
// stays in sight under what scrolls (Start a game's Start it: the user, 2026-11-01, couldn't tell to scroll down for it).
// A phone's keyboard (the user, 2026-11-05, Add a show: results under the keyboard, or the field scrolled off the top): the
// sheet is fixed to the layout viewport, which the keyboard doesn't shrink on Android or iOS; the browser pans the visual
// viewport to the field instead, and the sheet's bottom stays under the keyboard. So the sheet follows the visual viewport
// (useKeyboardLift, as the chat's composer does): its bottom sits on the keyboard and it's no taller than what's left.

/**
 * Shut, a sheet's gone within a second, whatever became of its slide. One that was shut by going to another page from a sheet over it (Compare, from somebody's card in Replace) could wait for
 * ever to hear its slide end, and what was left of it, unseen, lay over the next page and took every tap: its own Back did nothing (the user, 2026-12-26). A number for the dialog's key: another
 * one is another dialog, shut and with nothing of it on the page.
 */
export function useLeft(open: boolean, popup: RefObject<HTMLElement | null>): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => popup.current && setN((x) => x + 1), 900);
    return () => clearTimeout(t);
  }, [open, popup]);
  return n;
}

type Stepper = { prev: string | null; next: string | null; onStep: (dir: 1 | -1) => void; /** What the ends say, where it doesn't step through people: before the first, after the last. */ ends?: [string, string] };

export function Sheet({
  open,
  onOpenChange,
  title,
  subtitle,
  back,
  stepper,
  foot,
  crumb,
  plain,
  dim,
  tall,
  full,
  low,
  bar,
  busy,
  cover,
  clear,
  done,
  ask,
  hero,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { label: string; onClick: () => void };
  stepper?: Stepper;
  foot?: ReactNode;
  /** A sheet opened from another (a game's drill down, U1 step 2b): the path back, over the title, each part a way back. */
  crumb?: ReactNode;
  /** A sheet over another sheet: no second scrim darkening the one below. */
  plain?: boolean;
  /** Over a page that's a dialog itself (start/frame.tsx), which has no scrim unless it's asked for: the page is darkened under it. "wide": a page that's all of a phone on its side, so all of that. */
  dim?: boolean | "wide";
  /** Its full height whatever it holds (a search: the field and its results never move as the results change). */
  tall?: boolean;
  /** All of the screen: what's on it is a place of its own, and wants the room (an episode's bets: show/bets.tsx). */
  full?: boolean;
  /** At most two thirds of the screen (How it plays, B5b: its glance first, the read scrolled to; PFD's first view). */
  low?: boolean;
  /** A line under the header, over what scrolls (a moves run's place: moves-run.tsx RunBar). */
  bar?: ReactNode;
  /** Something it started is under way (a reveal's write): its close looks and is blocked (the owner ignores the close too). */
  busy?: boolean;
  /** The picture of what the sheet is about, across its top with the title over it (a show's options: ui/options.tsx). */
  cover?: ReactNode;
  /** That picture as it is and as tall as the title, not darkened under it (a face: src/new/face/card.tsx keeps the title's side dark itself). */
  clear?: boolean;
  /** What's tapped here is kept as it's tapped (a game's settings: src/new/manage/board/sheet.tsx): it shuts on Done, never an X, which looked like taking it back. In words of its own ("Close"), for one
   *  whose own button says Done. */
  done?: boolean | string;
  /** Beside its title: the small mark that says what what's in it does (manage/board/why.tsx). */
  ask?: ReactNode;
  /** What the sheet is about is its whole head (Add to my shows: watching/add-it.tsx): a picture edge to edge, `kicker` and the title big over its foot,
   *  `aside` at the title's right, and Close (and Back) on dark discs. As tall as it is whether the picture's come or not; the sheet may be nearly the
   *  screen. */
  hero?: { art: ReactNode; kicker?: ReactNode; aside?: ReactNode; /** Less of the picture: what's under it is what's come for. */ low?: boolean };
  children: ReactNode;
}) {
  const popupRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const swipe = useSheetSwipe({ sheetRef: popupRef, scrimRef, onClose: () => onOpenChange(false) });
  useSheetHistory(open, () => onOpenChange(false), back?.onClick);
  const head = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const ghosts = useRef<HTMLDivElement>(null);
  const step = useStepSwipe(stepper, head, body, ghosts);
  const keyboard = useKeyboardLift(open);
  const made = useLeft(open, popupRef);
  return (
    <Dialog.Root key={made} open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop
          ref={scrimRef}
          forceRender={!!dim}
          className={`${dim === "wide" ? "inset-x-0" : "nd-fixed-x"} fixed inset-y-0 z-[80] ${plain ? "bg-transparent" : "bg-[var(--scrim)]"} transition-opacity duration-[250ms] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0`}
        />
        <Dialog.Popup
          ref={popupRef}
          initialFocus={(type) => {
            if (type === "keyboard") return true;
            const sheet = popupRef.current;
            const now = typeof document === "undefined" ? null : document.activeElement;
            return sheet && now instanceof HTMLElement && now !== sheet && sheet.contains(now) ? now : sheet;
          }}
          {...swipe}
          data-keyboard={keyboard ? "" : undefined}
          className={`nd-fixed-x fixed bottom-0 z-[81] flex ${full ? "h-dvh" : low ? "max-h-[68dvh]" : hero ? "max-h-[96dvh]" : "max-h-[88dvh]"} ${tall && !full ? "h-[88dvh]" : ""} flex-col ${full ? "bg-background pt-[env(safe-area-inset-top,0px)]" : "rounded-t-[14px] bg-card"} text-foreground shadow-sheet outline-none transition-transform duration-[380ms] ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none data-[ending-style]:translate-y-[105%] data-[starting-style]:translate-y-[105%]`}
          style={
            keyboard
              ? // Over the keyboard: its bottom on it, and no taller than the viewport that's left (the handle at the top of it).
                { bottom: keyboard.lift, maxHeight: keyboard.height, ...(tall ? { height: keyboard.height } : {}), paddingBottom: 0 }
              : { paddingBottom: "env(safe-area-inset-bottom, 0px)" }
          }
        >
          {cover && !clear && (
            <div aria-hidden data-sheet-cover className="pointer-events-none absolute inset-x-0 top-0 h-[132px] overflow-hidden rounded-t-[14px]">
              {cover}
              <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(16,14,21,.3),rgba(16,14,21,.62)_45%,var(--card)_96%)]" />
            </div>
          )}
          {hero && <Hero hero={hero} title={title} back={back} busy={busy} />}
          {!hero && <>
          <div data-sheet-handle className="relative z-[1] flex-none cursor-grab pb-1.5 pt-2.5" style={{ touchAction: "none" }} aria-hidden>
            <i className={`mx-auto block h-1 w-10 rounded-full ${cover ? "bg-white/50" : "bg-input"}`} />
          </div>
          {crumb && <nav aria-label="Back to" data-sheet-crumb className="flex-none truncate px-4 pb-1.5 pt-0.5 text-detail text-muted-foreground">{crumb}</nav>}
          <div
            {...(stepper ? step.handlers : {})}
            className={`relative flex flex-none justify-between gap-3 px-4 pb-2.5 pt-1 ${cover ? "min-h-[104px] items-end" : "items-center"} ${stepper ? "touch-pan-y overflow-x-clip" : ""}`}
          >
            {cover && clear && (
              // As tall as the title needs, the handle over it.
              <div aria-hidden data-sheet-cover className="pointer-events-none absolute inset-x-0 -top-[18px] bottom-0 overflow-hidden rounded-t-[14px]">
                {cover}
              </div>
            )}
            {stepper && (
              // Who's next, coming in at the edge on the subtitle's line as the header moves.
              <div ref={ghosts} aria-hidden className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-between">
                <span className="type-caption name-gap max-w-[45%] truncate text-detail tracking-[0.04em] text-muted-foreground opacity-0">‹ {stepper.prev}</span>
                <span className="type-caption name-gap max-w-[45%] truncate text-detail tracking-[0.04em] text-muted-foreground opacity-0">{stepper.next} ›</span>
              </div>
            )}
            {back ? (
              <div className="flex min-w-0 items-center gap-1">
                <button type="button" aria-label={back.label} data-sheet-back onClick={back.onClick} className="-ml-2.5 grid size-11 flex-none place-items-center rounded-[3px] hover:bg-secondary">
                  <ChevronLeft className="size-5" aria-hidden />
                </button>
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <Dialog.Title className="type-sheet-title" style={done === true ? { fontSize: 30 } : undefined}>{title}</Dialog.Title>
                  {subtitle && <Dialog.Description className="type-sub mt-[5px] font-medium leading-[inherit] text-muted-foreground">{subtitle}</Dialog.Description>}
                </div>
              </div>
            ) : (
              <div ref={head} className={`min-w-0 [overflow-wrap:anywhere] ${clear ? "relative" : ""}`}>
                {/* (`ask` stays by the title's last word, on whichever line that is.) */}
                <Dialog.Title className={`type-sheet-title ${ask ? "inline" : ""}`} style={done === true ? { fontSize: 30 } : undefined}>{title}</Dialog.Title>
                {ask && <span className="relative -top-[3px] whitespace-nowrap">{"\u2060"}{ask}</span>}
                {subtitle && <Dialog.Description className="type-sub mt-[5px] font-medium leading-[inherit] text-muted-foreground">{subtitle}</Dialog.Description>}
              </div>
            )}
            <div className={`flex flex-none items-center ${clear ? "relative -mr-2 -mt-3 self-start" : ""}`}>
              {stepper && (
                <>
                  <button type="button" data-sheet-prev aria-label={stepper.prev ? `Previous: ${stepper.prev}` : (stepper.ends?.[0] ?? "No one ahead")} disabled={!stepper.prev} onClick={() => step.go(-1)} className="grid h-11 w-10 place-items-center rounded-[3px] text-muted-foreground hover:bg-secondary disabled:opacity-30">
                    <ChevronLeft className="size-5" aria-hidden />
                  </button>
                  <button type="button" data-sheet-next aria-label={stepper.next ? `Next: ${stepper.next}` : (stepper.ends?.[1] ?? "No one behind")} disabled={!stepper.next} onClick={() => step.go(1)} className="grid h-11 w-10 place-items-center rounded-[3px] text-muted-foreground hover:bg-secondary disabled:opacity-30">
                    <ChevronRight className="size-5" aria-hidden />
                  </button>
                  <span aria-hidden className="mx-1 h-5 w-px bg-border" />
                </>
              )}
              {typeof done === "string" ? (
                <Dialog.Close data-sheet-done className="nd-press -mr-2 h-11 flex-none rounded-[3px] px-2 text-row font-bold">{done}</Dialog.Close>
              ) : done ? (
                <Dialog.Close data-sheet-done className="nd-press h-11 flex-none rounded-[3px] bg-foreground/[.12] px-4 text-row font-bold">Done</Dialog.Close>
              ) : (
                <Dialog.Close aria-label="Close" disabled={busy} className="grid size-11 flex-none place-items-center rounded-[3px] hover:bg-secondary disabled:pointer-events-none disabled:opacity-30">
                  <X className="size-5" aria-hidden />
                </Dialog.Close>
              )}
            </div>
          </div>
          </>}
          {bar}
          {/* A tall sheet's body takes the room, so its foot sits at the bottom however short the body (BACKLOG 348 b: Start it rode up
              under a short setup, half the screen empty below it). */}
          <div className={`min-h-0 ${tall || full ? "flex-1" : ""} overflow-y-auto overscroll-contain px-4 ${hero ? "pb-4" : foot ? "pb-3" : "pb-[22px]"} ${stepper ? "overflow-x-hidden" : ""}`}>{stepper ? <div ref={body}>{children}</div> : children}</div>
          {foot && (
            <div data-sheet-foot className={`relative flex-none px-4 pb-4 ${hero ? "" : "pt-2"} before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-gradient-to-t ${full ? "before:from-background" : "before:from-card"} before:to-transparent`}>
              {foot}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** On a picture: Close and Back. */
const DISC = "nd-press absolute top-2.5 grid size-11 place-items-center rounded-full bg-background/70 text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
/** The title's sizes on a picture that has something at its right (title-card.ts). */
const HERO_STEPS = [44, 36, 30, 26];

function Hero({ hero, title, back, busy }: { hero: { art: ReactNode; kicker?: ReactNode; aside?: ReactNode; low?: boolean }; title: ReactNode; back?: { label: string; onClick: () => void }; busy?: boolean }) {
  const name = useRef<HTMLHeadingElement>(null);
  const size = useTitleStep(name, typeof title === "string" ? title : "", HERO_STEPS);
  return (
    <div data-sheet-hero className={`relative flex flex-none flex-col justify-end rounded-t-[14px] ${hero.low ? "min-h-[156px] [@media(max-height:680px)]:min-h-[132px]" : "min-h-[196px] [@media(max-height:680px)]:min-h-[156px]"}`}>
      <span aria-hidden className="absolute inset-0 overflow-hidden rounded-t-[14px]">
        {hero.art}
        <span className="absolute inset-0 bg-gradient-to-t from-card via-card/45 to-transparent" />
      </span>
      <span aria-hidden data-sheet-handle style={{ touchAction: "none" }} className="absolute inset-x-0 top-0 h-7 cursor-grab">
        <i className="mx-auto mt-2 block h-1 w-10 rounded-full bg-white/70" />
      </span>
      {back && (
        <button type="button" aria-label={back.label} data-sheet-back onClick={back.onClick} className={`${DISC} left-2.5`}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {/* (A long name on a narrow phone makes room for itself: it never runs under Close or Back.) */}
      <div className="pointer-events-none relative flex items-end justify-between gap-3 px-4 pb-1 pt-[62px] [&>:last-child]:pointer-events-auto">
        <div className="min-w-0 flex-1">
          <span data-sheet-kicker className="type-kicker block min-h-[11px]">{hero.kicker}</span>
          <Dialog.Title ref={name} className="type-title mt-1.5 text-balance [overflow-wrap:anywhere]" style={{ fontSize: size }}>
            {title}
          </Dialog.Title>
        </div>
        {hero.aside}
      </div>
      <Dialog.Close aria-label="Close" disabled={busy} className={`${DISC} right-2.5 disabled:pointer-events-none disabled:opacity-30`}>
        <X className="size-5" aria-hidden />
      </Dialog.Close>
    </div>
  );
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far the phone's keyboard covers the bottom of the layout viewport while the sheet is open (`lift`), and the height of
 *  the viewport it leaves; null with no keyboard up (a resize under about 120px is the browser's bars, not a keyboard). The
 *  visual viewport's own scroll counts too: the browser pans it to a focused field, and the sheet has to follow. */
export function useKeyboardLift(open: boolean): { lift: number; height: number } | null {
  const [k, setK] = useState<{ lift: number; height: number } | null>(null);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!open || !vv) return;
    const fit = () => {
      const covered = window.innerHeight - (vv.height + vv.offsetTop);
      const lift = Math.max(0, Math.round(covered));
      const height = Math.round(vv.height);
      setK((was) => (lift <= 120 ? null : was && was.lift === lift && was.height === height ? was : { lift, height }));
    };
    // Where the viewport stands as it opens (a keyboard already up), then as it changes.
    const first = requestAnimationFrame(fit);
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      cancelAnimationFrame(first);
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, [open]);
  return open ? k : null;
}

/** The stepper's swipe on the header, and its slide out and in (the buttons use it too). */
function useStepSwipe(stepper: Stepper | undefined, head: RefObject<HTMLDivElement | null>, body: RefObject<HTMLDivElement | null>, ghosts: RefObject<HTMLDivElement | null>) {
  const latest = useRef(stepper);
  useLayoutEffect(() => {
    latest.current = stepper;
  });
  const drag = useRef<{ id: number; x: number; y: number; dx: number; lock: boolean; vx: number; lx: number; lt: number } | null>(null);
  const busy = useRef(false);
  // A drag that started on ‹ › or Close isn't a tap on it.
  const moved = useRef(false);
  const width = () => body.current?.clientWidth || 360;
  /** Header and body at `x`, at `fade` (1: fully there), over `ms`. */
  const place = (x: number, fade: number, ms = 0, easing = "linear") => {
    for (const el of [head.current, body.current]) {
      if (!el) continue;
      el.style.transition = ms ? `transform ${ms}ms ${easing}, opacity ${ms}ms ${easing}` : "none";
      el.style.transform = x ? `translateX(${x}px)` : "";
      el.style.opacity = fade < 1 ? String(fade) : "";
    }
  };
  /** The neighbour's name `dir` (1: the next, at the right; -1: the previous, at the left), `p` of the way in. */
  const ghost = (dir: number, p: number, ms = 0) => {
    const [prev, next] = Array.from(ghosts.current?.children ?? []) as HTMLElement[];
    for (const [el, d] of [
      [prev, -1],
      [next, 1],
    ] as const) {
      if (!el) continue;
      const on = d === dir ? p : 0;
      el.style.transition = ms ? `opacity ${ms}ms ease, transform ${ms}ms ease` : "none";
      el.style.opacity = String(on);
      el.style.transform = `translateX(${(1 - on) * 14 * d}px)`;
    }
  };
  // The step under way: its timers, and the step itself while the old one is still sliding out.
  const timers = useRef<number[]>([]);
  const pending = useRef<(() => void) | null>(null);
  /** A tap or a drag mid-step (› › › in quick succession): that step lands at once, and the new one starts from there. */
  const finish = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    const step = pending.current;
    pending.current = null;
    if (step) flushSync(step);
    place(0, 1);
    ghost(0, 0);
    busy.current = false;
  };
  const go = (dir: 1 | -1) => {
    if (busy.current) finish();
    const s = latest.current;
    if (!s || !(dir > 0 ? s.next : s.prev)) return;
    busy.current = true;
    const W = width();
    const still = reduced();
    const out = still ? 90 : 150;
    place(still ? 0 : -dir * W * 0.4, 0, out, "cubic-bezier(0.4, 0, 1, 1)");
    ghost(0, 0, out);
    try {
      navigator.vibrate?.(8);
    } catch {}
    pending.current = () => s.onStep(dir);
    timers.current.push(
      window.setTimeout(() => {
        // The next one in place before a frame shows it: then in from the side it was coming from.
        const step = pending.current;
        pending.current = null;
        if (step) flushSync(step);
        place(still ? 0 : dir * W * 0.3, 0);
        void body.current?.offsetWidth;
        const inMs = still ? 160 : 340;
        place(0, 1, inMs, ARRIVE);
        timers.current.push(
          window.setTimeout(() => {
            busy.current = false;
            for (const el of [head.current, body.current]) if (el) el.style.transition = "";
          }, inMs + 10)
        );
      }, out)
    );
  };
  const onPointerDown = (e: PointerEvent) => {
    moved.current = false;
    if (!latest.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (busy.current) finish();
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, lock: false, vx: 0, lx: e.clientX, lt: e.timeStamp };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    const s = latest.current;
    if (!d || !s || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.lock) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        d.lock = true;
        moved.current = true;
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {}
      } else if (Math.abs(dy) > 10) {
        drag.current = null;
        return;
      } else return;
    }
    d.vx = d.vx * 0.3 + ((e.clientX - d.lx) / Math.max(1, e.timeStamp - d.lt)) * 0.7;
    d.lx = e.clientX;
    d.lt = e.timeStamp;
    const W = width();
    const has = dx < 0 ? !!s.next : !!s.prev;
    let x = Math.max(-W, Math.min(W, dx));
    // Nobody that way: it stretches a little and springs back.
    if (!has) x = Math.sign(x) * W * 0.12 * (1 - Math.exp(-Math.abs(x) / (W * 0.5)));
    d.dx = x;
    place(x, 1 - Math.min(0.55, Math.abs(x) / W));
    ghost(has ? (x < 0 ? 1 : -1) : 0, Math.min(1, Math.abs(x) / (W * 0.3)));
  };
  const back = () => {
    place(0, 1, 360, SPRING);
    ghost(0, 0, 200);
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const s = latest.current;
    if (!d?.lock || !s) return;
    const W = width();
    const vx = e.timeStamp - d.lt < 90 ? d.vx : 0;
    // A quick flick counts as much as a long drag.
    const dir = (d.dx < -W * 0.2 || (vx < -0.4 && d.dx < -16)) && s.next ? 1 : (d.dx > W * 0.2 || (vx > 0.4 && d.dx > 16)) && s.prev ? -1 : 0;
    if (dir) go(dir);
    else back();
  };
  const onPointerCancel = () => {
    const locked = drag.current?.lock;
    drag.current = null;
    if (locked) back();
  };
  const onClickCapture = (e: MouseEvent) => {
    if (!moved.current) return;
    moved.current = false;
    e.stopPropagation();
    e.preventDefault();
  };
  return { go, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClickCapture } };
}
