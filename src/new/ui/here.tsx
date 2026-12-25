"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { DoorClosed, LogOut } from "lucide-react";
import { useMe } from "../session";
import { Avatar } from "./bars";
import { ComeInChip, ComeInSheet, CouchRow, WhoCan, type LettersOn } from "./come-in";
import { useSheetHistory } from "./sheet-history";
import { Signal, useSignalLine } from "./signal";

// Who's here, on the talk's edge across from Reddit's word (docs/design-round/one-room-shape.md; docs/PLAN-watch-along-talk.md): you first, ringed, on every
// one of them, then whoever's on it with you, and how many of you that makes, you too. By yourself it says who else could come: the couch, or, with its
// switch off (just-me.ts), nobody. A tap says where everyone is: with you, behind or ahead by how much, paused, in an ad break, or dropped off (their phone's
// stopped answering and they never closed it: the user, 2026-12-22, "a way for the host and other players to view people in the watch along … or see if they
// disconnected"); and under them is the couch's switch. On a game, anybody can be asked in by its letters (come-in.tsx): the couch is on one side of them, and
// whoever came by them on the other, each with a way out on their own row.

/** Someone else on it. `where`: in words ("40s ahead", "Paused at 31:10"). `ahead`: how far (ms), when you can catch up with them. */
export type InIt = {
  id: string;
  name: string;
  where: string;
  /** away: came by the letters, and has closed it for now. */
  state: "with" | "apart" | "paused" | "ad" | "lost" | "away";
  ahead?: number;
  /** Not on the couch: whose letters they came by, who they say wins, and out they go (nobody's to do but the couch's). */
  guest?: { by: string; mark: ReactNode; onOut: (() => void) | null };
};

/** The couch, as who can come in: a switch and a word on what it does. `turn`: null where this isn't the place it's set (a show you keep to yourself), and
 *  `open` goes there. */
export type CouchDoor = { name: string; who: { id: string; name: string }[]; on: boolean; line: string; turn: ((on: boolean) => void) | null; open?: () => void };

const STOPPED: InIt["state"][] = ["paused", "ad", "lost"];
const byGoing = (a: InIt, b: InIt) => STOPPED.indexOf(a.state) - STOPPED.indexOf(b.state);
const SAID = { paused: "paused", ad: "in an ad break", lost: "dropped off" } as Record<InIt["state"], string>;
/** The faces that fit beside Reddit's word, and yours; and on each side of the letters. */
const FACES = 4;
const SIDE = 2;

type Props = {
  here: InIt[];
  /** Null on a night of the couch's (they're all asked), and for somebody with nobody on a couch with them. */
  door: CouchDoor | null;
  /** Who's said they're coming and isn't here yet, by yourself on a night of the couch's ("Riley is in"). */
  coming?: string | null;
  /** Whether it's known yet who's here: your own face till then, and not a word. */
  known: boolean;
  onCatchUp?: (h: InIt) => void;
  /** The letters it can be come in by (a game's, for its couch). */
  letters?: LettersOn | null;
  /** Here by somebody else's letters: the way out for good. */
  onLeave?: (() => void) | null;
};

/** With no signal nobody knows who's here: that's said in their place (signal.tsx). */
export function Here({ on, missed, ...p }: Props & { on: "show" | "game"; missed?: (from: number, to: number) => number }) {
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

const Small = ({ h, i, className = "" }: { h: InIt; i: number; className?: string }) => (
  <span className={`relative rounded-[3px] outline-2 outline-background ${h.state === "lost" ? "opacity-45 grayscale" : ""} ${className}`} style={{ zIndex: 9 - i }}>
    <Avatar id={h.id} name={h.name} size={24} />
  </span>
);

function WhosHere({ here: all, door, coming = null, known, onCatchUp, letters = null, onLeave = null }: Props) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const here = all.filter((h) => h.state !== "away");
  const few = here.length <= FACES;
  // In a small couch, whoever's stopped is named: it's why they've gone quiet. In a crowd, how many have dropped off; the list says who.
  const odd = few ? (here.find((h) => h.state === "lost") ?? here.find((h) => STOPPED.includes(h.state))) : undefined;
  const lost = here.filter((h) => h.state === "lost").length;
  const n = 1 + here.length - lost;
  const alone = !here.length;
  const shut = !!door && !door.on;
  // Beside the letters, or the way to ask for them: with the couch's switch off there are none to have.
  const chip = letters?.can ? letters : null;
  const one = n > 1 ? `${n} here` : "Just you";
  const two = odd ? `${odd.name} ${SAID[odd.state]}` : !few && lost ? `${lost} dropped off` : !alone ? null : shut ? "Nobody can see you" : (coming ?? (door ? "The couch can walk\u00a0in" : null));
  const going = [...here].sort(byGoing);
  const theirs = chip ? going.filter((h) => !h.guest).slice(0, SIDE) : going.slice(0, FACES);
  const guests = chip ? going.filter((h) => h.guest).slice(0, SIDE) : [];
  // On the narrowest phones: yours, whoever's stopped or else the first of them, and with the letters out only how many.
  const narrow = (h: InIt, i: number) => (chip?.open || (odd && theirs.includes(odd) ? h !== odd : i > 0) ? "max-[359px]:hidden" : "");
  const said = `Who is here: ${["you", ...here.map((h) => `${h.name}, ${h.where}`)].join("; ")}${alone && two ? `. ${two}` : ""}`;
  const faces = (
    <span className="flex flex-none items-center">
      <span className="ml-[3px] rounded-[3px] outline-2 outline-offset-1 outline-foreground">
        <Avatar id={me.id} name={me.name} size={24} />
      </span>
      {theirs.map((h, i) => (
        <Small key={h.id} h={h} i={i} className={`${i ? "-ml-1.5 max-[359px]:ml-2" : "ml-2"} ${narrow(h, i)}`} />
      ))}
      {shut && alone && (
        <span className="ml-2 grid size-6 place-items-center rounded-[3px] bg-foreground/[.14] text-foreground">
          <DoorClosed className="size-4" aria-hidden />
        </span>
      )}
    </span>
  );
  // On the narrowest phones the second line has it to itself, and both the height there is; on any but the widest, beside the letters.
  const words = known && (
    <span className="min-w-0 leading-[1.2]">
      <span className={`block truncate ${two ? (chip ? "max-[479px]:hidden" : "max-[359px]:hidden") : ""}`}>{one}</span>
      {two && <span className={`block truncate text-foreground ${chip ? "max-[479px]:line-clamp-2 max-[479px]:whitespace-normal" : "max-[359px]:line-clamp-2 max-[359px]:whitespace-normal"}`}>{two}</span>}
    </span>
  );
  const list = open && <HereList here={all} door={door} letters={letters} onCatchUp={onCatchUp} onLeave={onLeave} onAsk={() => setAsking(true)} onClose={() => setOpen(false)} />;
  const line = "relative z-[6] flex h-10 min-w-0 items-center gap-2 text-left text-detail font-semibold text-muted-foreground";
  if (chip)
    // The letters are a tap of their own, between the couch and whoever came by them: either side of them says who's here.
    return (
      <>
        <div data-talk-here={here.length} data-couch={door ? "on" : undefined} role="group" aria-label={said} className={line}>
          <button type="button" data-here-open aria-expanded={open} aria-haspopup="dialog" aria-label={said} onClick={() => setOpen(true)} className="nd-press relative flex h-10 flex-none items-center before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']">
            {faces}
          </button>
          <ComeInChip on={chip} onOpen={() => setAsking(true)} />
          <button type="button" tabIndex={-1} aria-hidden onClick={() => setOpen(true)} className="nd-press flex h-10 min-w-0 items-center gap-2 text-left">
            {guests.length > 0 && (
              <span className="flex flex-none items-center max-[359px]:hidden">
                {guests.map((h, i) => (
                  <Small key={h.id} h={h} i={i} className={i ? "-ml-1.5" : ""} />
                ))}
              </span>
            )}
            {words}
          </button>
        </div>
        {list}
        <ComeInSheet open={asking} onOpenChange={setAsking} door={door} on={chip} />
      </>
    );
  // With nobody here and nobody who could be, there's nothing to open.
  if (alone && !door && !onLeave)
    return (
      <p data-talk-here={0} className="flex h-10 min-w-0 items-center gap-2 text-detail font-semibold text-muted-foreground">
        {faces}
        {words}
      </p>
    );
  return (
    <>
      <button type="button" data-talk-here={here.length} data-here-open data-couch={door ? (door.on ? "on" : "off") : undefined} aria-expanded={open} aria-haspopup="dialog" aria-label={said} onClick={() => setOpen(true)} className={`nd-press pr-2 before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-[''] ${line}`}>
        {faces}
        {words}
      </button>
      {list}
      {letters && <ComeInSheet open={asking} onOpenChange={setAsking} door={door} on={letters} />}
    </>
  );
}

/** Everyone on it: you, those with you or apart by how much, then whoever's stopped, and why. Someone ahead: Catch up. Then who else can come in; or, for
 *  somebody here by the letters, the way out. */
function HereList({ here, door, letters, onCatchUp, onLeave, onAsk, onClose }: Pick<Props, "here" | "door" | "letters" | "onCatchUp" | "onLeave"> & { /** Who can come in, opened. */ onAsk: () => void; onClose: () => void }) {
  useSheetHistory(true, onClose);
  const me = useMe();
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
        className="absolute inset-x-3 top-11 z-20 max-h-[calc(100%-3rem)] overflow-y-auto overscroll-contain rounded-[6px] bg-card px-3 pb-px pt-1 shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        <div data-talk-you className="flex min-h-12 items-center gap-3">
          <span className="mx-[3px] rounded-[3px] outline-2 outline-offset-1 outline-foreground">
            <Avatar id={me.id} name={me.name} size={28} />
          </span>
          <b className="text-row font-semibold">You</b>
        </div>
        {[...here].sort((a, b) => Number(!!a.guest) - Number(!!b.guest) || byGoing(a, b)).map((h) => (
          <div key={h.id} data-talk-friend={h.state} data-guest={h.guest ? h.name : undefined} className={`flex items-center gap-3 border-t border-border ${h.guest ? "min-h-14" : "min-h-12"}`}>
            <span className={`mx-px flex-none ${h.state === "lost" || h.state === "away" ? "opacity-45 grayscale" : ""}`}>
              <Avatar id={h.id} name={h.name} size={32} />
            </span>
            {h.guest ? (
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  <b className="min-w-0 truncate text-row font-semibold">{h.name}</b>
                  {h.guest.mark}
                </span>
                <small className="block truncate text-detail text-muted-foreground">{h.guest.by}</small>
              </span>
            ) : (
              <b className="min-w-0 flex-1 truncate text-row font-semibold">{h.name}</b>
            )}
            <span className={`flex-none text-detail ${h.state === "with" ? "text-foreground" : "text-muted-foreground"}`}>{h.where}</span>
            {onCatchUp && (h.ahead ?? 0) > CATCH_UP_MS && (
              <button type="button" data-talk-catch-up={h.name} onClick={() => (onCatchUp(h), onClose())} className="h-11 flex-none text-detail font-bold underline underline-offset-[3px]">
                Catch up
              </button>
            )}
            {h.guest?.onOut && (
              <button type="button" data-guest-out={h.name} aria-label={`Take ${h.name} out`} onClick={() => (h.guest!.onOut!(), onClose())} className="nd-press h-11 flex-none text-detail font-bold underline underline-offset-[3px]">
                Take out
              </button>
            )}
          </div>
        ))}
        {letters ? (
          <WhoCan door={door} on={letters} onOpen={() => (onClose(), onAsk())} className={`${FOOT} min-h-[52px]`} />
        ) : onLeave ? (
          <button type="button" data-leave onClick={() => (onClose(), onLeave())} className={`${FOOT} min-h-[52px]`}>
            <LogOut className="mx-1.5 size-5 flex-none text-muted-foreground" aria-hidden />
            <b className="text-row font-semibold">Leave</b>
          </button>
        ) : (
          door && <CouchRow door={door} onElsewhere={() => (onClose(), door.open?.())} className={FOOT_AT} />
        )}
      </div>
    </>
  );
}

/** What's at the list's foot, whatever its length. */
const FOOT_AT = "sticky bottom-px z-10 bg-card !border-t";
const FOOT = `nd-press flex w-full items-center gap-3 border-border py-2 text-left ${FOOT_AT}`;
/** Someone who's dropped off, in words: when their phone was last heard from. */
export const lastHeard = (agoMs: number) => `last here ${agoMs < 90_000 ? "a minute" : `${Math.round(agoMs / 60_000)} min`} ago`;
/** Catch up is offered once someone's this far ahead of you. */
const CATCH_UP_MS = 5000;
