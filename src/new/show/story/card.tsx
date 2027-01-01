"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { StoryPageItem, StoryPerson } from "../../data";
import { Avatar } from "../../ui/bars";
import { BusyBits, type useAction } from "../../ui/busy";
import { useWakeLock } from "../../ui/keep-awake";
import { ShowArt } from "../../ui/show-bar";
import { useSay } from "../say";

// The pieces of an episode's questions' page (page.tsx): one question full screen, before you watch and when the couch is asked; who's who; and what's on its way.

export const Who = ({ p, size, dim }: { p: StoryPerson; size: number; dim?: boolean }) => (
  <span title={p.name} className={`relative flex-none ${dim ? "opacity-35 grayscale" : ""}`}>
    <Avatar id={p.userId ?? p.playerId} name={p.name} size={size} />
    <span className="sr-only">{p.name}</span>
  </span>
);

const Steps = ({ at, n }: { at: number; n: number }) => (
  <span className="flex gap-1" role="img" aria-label={`${at + 1} of ${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <i key={i} className={`h-1 flex-1 rounded-full ${i <= at ? "bg-foreground" : "bg-foreground/25"}`} />
    ))}
  </span>
);
/** One question, full screen, over the show's own picture; or over whoever's in it, on one from before questions named nobody. */
export function Card({ item, art, at, n, title, ep, onClose, children }: { item: StoryPageItem; art: string | null; at: number; n: number; title: string; ep: number; onClose: () => void; children: ReactNode }) {
  const say = useSay();
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => top.current?.focus({ preventScroll: true }), [item.id]);
  // (On the page's body: inside the page it's opened from, it would sit wherever that's been scrolled to.)
  const picture = "absolute inset-x-0 top-0 h-[68%] w-full";
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} data-story-card={item.id} className="nd-fixed-x fixed inset-y-0 z-[72] isolate flex flex-col overflow-hidden bg-background">
      <div key={item.id} className="stp-behind" aria-hidden>
        {item.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- the cast's own photo
          <img src={item.photo} alt="" className={`object-cover object-[50%_18%] ${picture}`} />
        ) : (
          <ShowArt seasonId={`story-${item.id}`} artUrl={art} name="" bare className={picture} position="42% 30%" />
        )}
      </div>
      <div className="flex-none px-4 pt-3">
        {n > 1 && <Steps at={at} n={n} />}
        <div ref={top} tabIndex={-1} className="mt-1 flex items-center justify-between outline-none">
          <span className="text-row font-bold">
            {title} <span className="font-normal text-white/75">{say.Ep(ep, "short")}</span>
          </span>
          <button type="button" data-story-close onClick={onClose} aria-label="Close" className="nd-press -mr-2.5 grid size-11 place-items-center">
            <X className="size-6" aria-hidden />
          </button>
        </div>
      </div>
      {/* (A wall of faces taller than the screen scrolls, under its own top.) */}
      <div key={`${item.id}-w`} className="stp-in mt-auto min-h-0 overflow-y-auto px-4 pb-[max(20px,env(safe-area-inset-bottom))] [scrollbar-width:none]">
        {children}
      </div>
    </div>,
    document.body
  );
}
export const Ask = ({ children }: { children: ReactNode }) => <h2 className="text-headline-card font-bold leading-[1.06] tracking-[-.015em] [text-wrap:balance]">{children}</h2>;
/** What you saw, as a button that waits. */
export const Say = ({ children, small, held, ...b }: { children: ReactNode; small?: boolean; /** The waited write this tap started. */ held?: ReturnType<typeof useAction>; onClick: () => void; "data-say": string }) => (
  <button type="button" {...b} aria-busy={held?.state === "busy" || undefined} className={`nd-press relative grid w-full place-items-center overflow-hidden rounded-[4px] px-2 text-center font-extrabold leading-tight backdrop-blur-sm ${held ? "chosen" : "bg-white/[.13]"} ${small ? "min-h-[58px] text-num" : "h-[92px] text-headline-card"}`}>
    {held && <BusyBits state={held.state} id={held.id} />}
    <span className="relative">{children}</span>
  </button>
);

/** Something we're waiting on, at the button's size: a light crossing under its words. */
export const Going = ({ words }: { words: string }) => {
  useWakeLock(true);
  return (
    <span role="status" className="relative flex h-[62px] items-center gap-3 overflow-hidden rounded-[3px] bg-card px-4 text-body font-bold">
      <i className="size-2.5 rounded-full bg-foreground motion-safe:animate-pulse" aria-hidden />
      {words}
      <i aria-hidden className="stp-light" />
    </span>
  );
};
