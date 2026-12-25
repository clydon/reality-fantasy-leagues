"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "./bars";
import { useSheetHistory } from "./sheet-history";
import { Signal, useSignalLine } from "./signal";

// Who's here, on the talk's edge across from Reddit's word (docs/PLAN-watch-along-talk.md): faces, in place of a line of names that took a
// row. A tap says where everyone is: with you, behind or ahead by how much, paused, in an ad break, or dropped off (their phone's stopped
// answering and they never closed it: the user, 2026-12-22, "a way for the host and other players to view people in the watch along … or see if
// they disconnected").

/** Someone else on it. `where`: in words ("40s ahead", "Paused at 31:10"). `ahead`: how far (ms), when you can catch up with them. */
export type InIt = { id: string; name: string; where: string; state: "with" | "apart" | "paused" | "ad" | "lost"; ahead?: number };

const STOPPED: InIt["state"][] = ["paused", "ad", "lost"];
const byGoing = (a: InIt, b: InIt) => STOPPED.indexOf(a.state) - STOPPED.indexOf(b.state);
const SAID = { paused: "paused", ad: "in an ad break", lost: "dropped off" } as Record<InIt["state"], string>;
/** The faces that fit beside Reddit's word. */
const FACES = 4;

/** `alone`: what's said with nobody else on it (nothing until it's known). `note`: what the list says first (you're watching privately). With
 *  no signal nobody knows who's here: that's said in their place (signal.tsx). */
export function Here({ on, missed, ...p }: { on: "show" | "game"; missed?: (from: number, to: number) => number; here: InIt[]; alone: string | null; note?: string | null; onCatchUp?: (h: InIt) => void }) {
  const line = useSignalLine(missed);
  return (
    <>
      <span role="status" className="sr-only">
        {line?.startsWith("No signal") ? "No signal. Taps still count" : line?.startsWith("You") ? line : ""}
      </span>
      {line ? <Signal line={line} on={on} /> : <WhosHere {...p} />}
    </>
  );
}

function WhosHere({ here, alone, note, onCatchUp }: { here: InIt[]; alone: string | null; note?: string | null; onCatchUp?: (h: InIt) => void }) {
  const [open, setOpen] = useState(false);
  const few = here.length <= FACES;
  // In a small couch, whoever's stopped is said, alone: it's why they've gone quiet.
  const odd = few ? (here.find((h) => h.state === "lost") ?? here.find((h) => STOPPED.includes(h.state))) : undefined;
  // In a crowd, how many have dropped off; the list says who.
  const lost = here.filter((h) => h.state === "lost").length;
  const words = odd ? `${odd.name} ${SAID[odd.state]}` : `${here.length - lost} ${here.length - lost === 1 ? "friend" : "friends"} here${lost ? `, ${lost} dropped off` : ""}`;
  const faces = odd ? [odd] : [...here].sort(byGoing).slice(0, FACES);
  if (!here.length)
    return (
      <p data-talk-here={0} className="line-clamp-2 min-w-0 text-detail leading-tight text-muted-foreground">
        {alone}
      </p>
    );
  return (
    <>
      <button
        type="button"
        data-talk-here={here.length}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Who is here: ${here.map((h) => `${h.name}, ${h.where}`).join("; ")}`}
        onClick={() => setOpen(true)}
        className="nd-press relative z-[6] flex h-10 min-w-0 items-center gap-2 pr-2 text-detail font-semibold text-muted-foreground before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']"
      >
        <span className="flex flex-none">
          {faces.map((h, i) => (
            <span key={h.id} className={`relative rounded-[3px] outline-2 outline-background ${i ? "-ml-1.5" : ""} ${h.state === "lost" ? "opacity-45 grayscale" : ""}`} style={{ zIndex: 9 - i }}>
              <Avatar id={h.id} name={h.name} size={24} />
            </span>
          ))}
        </span>
        <span className="min-w-0 truncate">{words}</span>
      </button>
      {open && <HereList here={here} note={note} onCatchUp={onCatchUp} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Everyone on it: with you or apart by how much, then whoever's stopped, and why. Someone ahead: Catch up. */
function HereList({ here, note, onCatchUp, onClose }: { here: InIt[]; note?: string | null; onCatchUp?: (h: InIt) => void; onClose: () => void }) {
  useSheetHistory(true, onClose);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => from?.focus?.({ preventScroll: true });
  }, []);
  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-10 cursor-default" />
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-label="Who is here"
        data-talk-here-list
        className="absolute inset-x-3 top-11 z-20 max-h-[calc(100%-3rem)] overflow-y-auto overscroll-contain rounded-[6px] bg-card px-3 py-1 shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        {note && <p className="border-b border-border py-2.5 text-detail leading-snug text-muted-foreground">{note}</p>}
        {[...here].sort(byGoing).map((h) => (
          <div key={h.id} data-talk-friend={h.state} className="flex min-h-12 items-center gap-3 border-b border-border last:border-b-0">
            <span className={h.state === "lost" ? "opacity-45 grayscale" : ""}>
              <Avatar id={h.id} name={h.name} size={30} />
            </span>
            <b className="min-w-0 flex-1 truncate text-row font-semibold">{h.name}</b>
            <span className={`flex-none text-detail ${h.state === "with" ? "text-foreground" : "text-muted-foreground"}`}>{h.where}</span>
            {onCatchUp && (h.ahead ?? 0) > CATCH_UP_MS && (
              <button type="button" data-talk-catch-up={h.name} onClick={() => (onCatchUp(h), onClose())} className="h-11 flex-none text-detail font-bold underline underline-offset-[3px]">
                Catch up
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
/** Someone who's dropped off, in words: when their phone was last heard from. */
export const lastHeard = (agoMs: number) => `last here ${agoMs < 90_000 ? "a minute" : `${Math.round(agoMs / 60_000)} min`} ago`;
/** Catch up is offered once someone's this far ahead of you. */
const CATCH_UP_MS = 5000;
