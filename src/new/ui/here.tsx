"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChevronRight, DoorClosed, LogOut, Users } from "lucide-react";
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
/** The faces that fit beside Reddit's word, and yours. */
const FACES = 4;
/** What one takes of the line beside the letters: the first on its side of them with the gap by it, then the next, tucked behind that one's edge. The last may
 *  have this much of the blank before Reddit's word. */
const [FIRST, NEXT, GAP, BLANK] = [32, 18, 8, 6];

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
  /** Watching it with somebody else instead (a private room, or a game's public lobby: sports/lobbies.tsx), where there's one to be had: the sheet that asks who with. */
  elsewhere?: { go: () => void } | null;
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

/** What the line has left for faces beside the letters, once what's always there whole (`data-whole`: yours, the letters, the words) has its own. Read before
 *  it's painted. `on`: what those say. */
function useSpare(line: RefObject<HTMLElement | null>, on: string): number {
  const [spare, setSpare] = useState(0);
  useLayoutEffect(() => {
    const el = line.current;
    if (!el) return;
    const look = () => setSpare([...el.querySelectorAll<HTMLElement>("[data-whole]")].reduce((left, x) => left - x.offsetWidth - GAP, el.clientWidth + GAP + BLANK));
    look();
    const sized = new ResizeObserver(look);
    sized.observe(el);
    return () => sized.disconnect();
  }, [line, on]);
  return spare;
}
/** Whose faces there's room for: whoever's named in the words, then one on each side of the letters, then another on each. */
function fitting(here: InIt[], named: InIt | undefined, spare: number): Set<InIt> {
  const fit = new Set<InIt>();
  const take = (h: InIt | undefined, wide: number) => {
    if (!h || wide > spare) return;
    spare -= wide;
    fit.add(h);
  };
  take(named, FIRST);
  for (const n of [0, 1])
    for (const guests of [false, true]) {
      const side = here.filter((h) => !!h.guest === guests);
      if (side.filter((h) => fit.has(h)).length === n) take(side.find((h) => !fit.has(h)), n ? NEXT : FIRST);
    }
  return fit;
}

function WhosHere({ here: all, door, coming = null, known, onCatchUp, letters = null, onLeave = null, elsewhere = null }: Props) {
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
  // Who's stopped, and how: one over the other on a phone, beside the letters.
  const stopped = odd ? [odd.name, SAID[odd.state]] : !few && lost ? [chip ? `${lost} ${lost > 1 ? "people" : "person"}` : `${lost}`, "dropped off"] : null;
  const two = stopped ? stopped.join(" ") : !alone ? null : shut ? "Nobody can see you" : (coming ?? (door ? "The couch can walk\u00a0in" : null));
  const line = useRef<HTMLDivElement>(null);
  const spare = useSpare(line, [chip?.open, chip?.letters, known, one, two].join("|"));
  const going = [...here].sort(byGoing);
  const fit = chip && fitting(going, odd, spare);
  const theirs = fit ? going.filter((h) => !h.guest && fit.has(h)) : going.slice(0, FACES);
  const guests = fit ? going.filter((h) => h.guest && fit.has(h)) : [];
  const said = `Who is here: ${["you", ...here.map((h) => `${h.name}, ${h.where}`)].join("; ")}${alone && two ? `. ${two}` : ""}`;
  const faces = (
    <span className="flex flex-none items-center">
      <span data-whole="" className="pl-[3px]">
        <span className="block rounded-[3px] outline-2 outline-offset-1 outline-foreground">
          <Avatar id={me.id} name={me.name} size={24} />
        </span>
      </span>
      {/* (With no letters by them, on the narrowest phones: whoever's stopped, or else the first.) */}
      {theirs.map((h, i) => (
        <Small key={h.id} h={h} i={i} className={`${i ? "-ml-1.5" : "ml-2"} ${chip ? "" : `${i ? "max-[359px]:ml-2" : ""} ${(odd ? h !== odd : i > 0) ? "max-[359px]:hidden" : ""}`}`} />
      ))}
      {shut && alone && (
        <span className="ml-2 grid size-6 place-items-center rounded-[3px] bg-foreground/[.14] text-foreground">
          <DoorClosed className="size-4" aria-hidden />
        </span>
      )}
    </span>
  );
  // On the narrowest phones the second line has it to itself, and both the height there is; on any but the widest, beside the letters. There it's the faces that
  // give way to it, and never a word of it that's cut.
  const words = known && (
    <span data-whole={chip && !alone ? "" : undefined} className={`leading-[1.2] ${chip && !alone ? "flex-none" : "min-w-0"}`}>
      <span className={`block truncate ${two ? (chip ? "max-[479px]:hidden" : "max-[359px]:hidden") : ""}`}>{one}</span>
      {two && (
        <span className={`block truncate text-foreground ${!chip ? "max-[359px]:line-clamp-2 max-[359px]:whitespace-normal" : stopped ? "max-[479px]:max-w-20" : "max-[479px]:line-clamp-2 max-[479px]:whitespace-normal"}`}>
          {chip && stopped ? (
            <>
              {stopped[0]}
              <br className="min-[480px]:hidden" /> {stopped[1]}
            </>
          ) : (
            two
          )}
        </span>
      )}
    </span>
  );
  const list = open && <HereList here={all} door={door} letters={letters} onCatchUp={onCatchUp} onLeave={onLeave} elsewhere={elsewhere} onAsk={() => setAsking(true)} onClose={() => setOpen(false)} />;
  const edge = "relative z-[6] flex h-10 min-w-0 items-center gap-2 text-left text-detail font-semibold text-muted-foreground";
  if (chip)
    // The letters are a tap of their own, between the couch and whoever came by them: either side of them says who's here.
    return (
      <>
        <div ref={line} data-talk-here={here.length} data-couch={door ? "on" : undefined} role="group" aria-label={said} className={`flex-1 ${edge}`}>
          <button type="button" data-here-open aria-expanded={open} aria-haspopup="dialog" aria-label={said} onClick={() => setOpen(true)} className="nd-press relative flex h-10 flex-none items-center before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']">
            {faces}
          </button>
          <ComeInChip on={chip} onOpen={() => setAsking(true)} />
          <button type="button" tabIndex={-1} aria-hidden onClick={() => setOpen(true)} className="nd-press flex h-10 min-w-0 items-center gap-2 text-left">
            {guests.length > 0 && (
              <span className="flex flex-none items-center">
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
  if (alone && !door && !onLeave && !elsewhere)
    return (
      <p data-talk-here={0} className="flex h-10 min-w-0 items-center gap-2 text-detail font-semibold text-muted-foreground">
        {faces}
        {words}
      </p>
    );
  return (
    <>
      <button type="button" data-talk-here={here.length} data-here-open data-couch={door ? (door.on ? "on" : "off") : undefined} aria-expanded={open} aria-haspopup="dialog" aria-label={said} onClick={() => setOpen(true)} className={`nd-press pr-2 before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-[''] ${edge}`}>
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
function HereList({ here, door, letters, onCatchUp, onLeave, elsewhere, onAsk, onClose }: Pick<Props, "here" | "door" | "letters" | "onCatchUp" | "onLeave" | "elsewhere"> & { /** Who can come in, opened. */ onAsk: () => void; onClose: () => void }) {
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
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="absolute inset-x-4 top-11 z-20 max-h-[calc(100%-3rem)] overflow-y-auto overscroll-contain rounded-[6px] bg-card px-3 pb-px pt-1 shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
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
        {elsewhere && (
          <button type="button" data-watch-elsewhere onClick={() => (onClose(), elsewhere.go())} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left">
            <span className="mx-px grid size-8 flex-none place-items-center rounded-[3px] bg-secondary">
              <Users className="size-[18px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">Watch with somebody else</b>
              <small className="block text-detail leading-snug text-muted-foreground">A private room, or a public one</small>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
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
