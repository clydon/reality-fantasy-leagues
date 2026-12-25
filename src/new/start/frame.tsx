"use client";

import { useRef, type ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft } from "lucide-react";
import { useKeyboardLift } from "../ui/sheet";
import { useSheetHistory } from "../ui/sheet-history";

// A page over whatever it was opened from, the whole phone (Start a game's wall, and the page of the one you tap): what's on it scrolls, its foot stays in sight and stands on the keyboard
// while that's up, and the phone's back goes one step. Anything a tap on it opens is a sheet over it, so coming back is where you were: the same place on the page, nothing drawn again.

export function StartFrame({ open, onClose, foot, over, children, data }: { open: boolean; /** Back, the phone's or the page's own. */ onClose: () => void; foot?: ReactNode; /** What opens over it: a sheet of its own, which Escape and the phone's back close first. */ over?: ReactNode; children: ReactNode; data?: string }) {
  const popup = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardLift(open);
  useSheetHistory(open, onClose);
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Popup
          ref={popup}
          initialFocus={popup}
          data-start-frame={data ?? ""}
          className="nd nd-fixed-x fixed inset-y-0 z-[78] flex flex-col bg-background text-foreground outline-none transition-transform duration-[380ms] ease-[cubic-bezier(.16,1,.3,1)] data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full motion-reduce:transition-none"
          style={keyboard ? { bottom: "auto", height: keyboard.height } : undefined}
        >
          <div data-start-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]">
            {children}
          </div>
          {foot && (
            <div data-start-foot className="flex-none border-t border-border bg-background px-4 pt-2.5" style={{ paddingBottom: keyboard ? 10 : "calc(12px + env(safe-area-inset-bottom, 0px))" }}>
              {foot}
            </div>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
      {over}
    </Dialog.Root>
  );
}

/** Its head: what it's on (the show's picture, a game's two teams), Back on it, and its name. */
export function StartHead({ ground, kicker, title, onBack }: { ground: ReactNode; kicker: ReactNode; title: string; onBack: () => void }) {
  return (
    <header className="relative flex min-h-[148px] flex-col justify-end overflow-hidden" style={{ paddingTop: "calc(60px + env(safe-area-inset-top, 0px))" }}>
      <span aria-hidden className="absolute inset-0">
        {ground}
        <span className="absolute inset-0 bg-gradient-to-t from-background via-background/35 to-transparent" />
      </span>
      <button type="button" data-start-back onClick={onBack} className="nd-press absolute left-2.5 flex h-11 items-center gap-1 rounded-[4px] bg-background/70 pl-2 pr-3.5 text-row font-bold focus-visible:outline-2 focus-visible:outline-foreground" style={{ top: "calc(10px + env(safe-area-inset-top, 0px))" }}>
        <ChevronLeft className="size-5" aria-hidden />
        Back
      </button>
      <div className="relative px-4 pb-3">
        <p className="type-kicker mb-1 truncate">{kicker}</p>
        <Dialog.Title className="type-title" style={{ fontSize: 42, lineHeight: 0.86 }}>
          {title}
        </Dialog.Title>
      </div>
    </header>
  );
}
