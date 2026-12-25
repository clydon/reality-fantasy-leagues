"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, DoorClosed, Users } from "lucide-react";
import { useMe } from "../session";
import { Switch } from "../settings/controls";
import { Avatar } from "./bars";
import { useSheetHistory } from "./sheet-history";
import { Signal, useSignalLine } from "./signal";

// Who's here, on the talk's edge across from Reddit's word (docs/design-round/one-room-shape.md; docs/PLAN-watch-along-talk.md): you first, ringed, on every
// one of them, then whoever's on it with you, and how many of you that makes, you too. By yourself it says who else could come: the couch, or, with its
// switch off (just-me.ts), nobody. A tap says where everyone is: with you, behind or ahead by how much, paused, in an ad break, or dropped off (their phone's
// stopped answering and they never closed it: the user, 2026-12-22, "a way for the host and other players to view people in the watch along … or see if they
// disconnected"); and under them is the couch's switch.

/** Someone else on it. `where`: in words ("40s ahead", "Paused at 31:10"). `ahead`: how far (ms), when you can catch up with them. */
export type InIt = { id: string; name: string; where: string; state: "with" | "apart" | "paused" | "ad" | "lost"; ahead?: number };

/** The couch, as who can come in: a switch and a word on what it does. `turn`: null where this isn't the place it's set (a show you keep to yourself), and
 *  `open` goes there. */
export type CouchDoor = { name: string; who: { id: string; name: string }[]; on: boolean; line: string; turn: ((on: boolean) => void) | null; open?: () => void };

const STOPPED: InIt["state"][] = ["paused", "ad", "lost"];
const byGoing = (a: InIt, b: InIt) => STOPPED.indexOf(a.state) - STOPPED.indexOf(b.state);
const SAID = { paused: "paused", ad: "in an ad break", lost: "dropped off" } as Record<InIt["state"], string>;
/** The faces that fit beside Reddit's word, and yours. */
const FACES = 4;

type Props = {
  here: InIt[];
  /** Null on a night of the couch's (they're all asked), and for somebody with nobody on a couch with them. */
  door: CouchDoor | null;
  /** Who's said they're coming and isn't here yet, by yourself on a night of the couch's ("Riley is in"). */
  coming?: string | null;
  /** Whether it's known yet who's here: your own face till then, and not a word. */
  known: boolean;
  onCatchUp?: (h: InIt) => void;
  /** Watching it with everybody instead (a game's public lobby: sports/lobbies.tsx), where there's one: how many are in, and in. */
  everybody?: { here: number | null; go: () => void } | null;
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

function WhosHere({ here, door, coming = null, known, onCatchUp, everybody = null }: Props) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const few = here.length <= FACES;
  // In a small couch, whoever's stopped is named: it's why they've gone quiet. In a crowd, how many have dropped off; the list says who.
  const odd = few ? (here.find((h) => h.state === "lost") ?? here.find((h) => STOPPED.includes(h.state))) : undefined;
  const lost = here.filter((h) => h.state === "lost").length;
  const n = 1 + here.length - lost;
  const alone = !here.length;
  const shut = !!door && !door.on;
  const one = n > 1 ? `${n} here` : "Just you";
  const two = odd ? `${odd.name} ${SAID[odd.state]}` : !few && lost ? `${lost} dropped off` : !alone ? null : shut ? "Nobody can see you" : (coming ?? (door ? "The couch can walk\u00a0in" : null));
  const faces = [...here].sort(byGoing).slice(0, FACES);
  const edge = (
    <>
      <span className="flex flex-none items-center">
        <span className="ml-[3px] rounded-[3px] outline-2 outline-offset-1 outline-foreground">
          <Avatar id={me.id} name={me.name} size={24} />
        </span>
        {faces.map((h, i) => (
          <span key={h.id} className={`relative rounded-[3px] outline-2 outline-background ${i ? "-ml-1.5 max-[359px]:ml-2" : "ml-2"} ${(odd ? h !== odd : i > 0) ? "max-[359px]:hidden" : ""} ${h.state === "lost" ? "opacity-45 grayscale" : ""}`} style={{ zIndex: 9 - i }}>
            <Avatar id={h.id} name={h.name} size={24} />
          </span>
        ))}
        {shut && alone && (
          <span className="ml-2 grid size-6 place-items-center rounded-[3px] bg-foreground/[.14] text-foreground">
            <DoorClosed className="size-4" aria-hidden />
          </span>
        )}
      </span>
      {known && (
        // On the narrowest phones the second line has it to itself, and both the height there is.
        <span className="min-w-0 leading-[1.2]">
          <span className={`block truncate ${two ? "max-[359px]:hidden" : ""}`}>{one}</span>
          {two && <span className="block truncate text-foreground max-[359px]:line-clamp-2 max-[359px]:whitespace-normal">{two}</span>}
        </span>
      )}
    </>
  );
  // With nobody here and nobody who could be, there's nothing to open.
  if (alone && !door && !everybody)
    return (
      <p data-talk-here={0} className="flex h-10 min-w-0 items-center gap-2 text-detail font-semibold text-muted-foreground">
        {edge}
      </p>
    );
  return (
    <>
      <button
        type="button"
        data-talk-here={here.length}
        data-couch={door ? (door.on ? "on" : "off") : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Who is here: ${["you", ...here.map((h) => `${h.name}, ${h.where}`)].join("; ")}${alone && two ? `. ${two}` : ""}`}
        onClick={() => setOpen(true)}
        className="nd-press relative z-[6] flex h-10 min-w-0 items-center gap-2 pr-2 text-left text-detail font-semibold text-muted-foreground before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']"
      >
        {edge}
      </button>
      {open && <HereList here={here} door={door} onCatchUp={onCatchUp} everybody={everybody} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Everyone on it: you, those with you or apart by how much, then whoever's stopped, and why. Someone ahead: Catch up. Then who else can come in. */
function HereList({ here, door, onCatchUp, everybody, onClose }: Pick<Props, "here" | "door" | "onCatchUp" | "everybody"> & { onClose: () => void }) {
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
        {[...here].sort(byGoing).map((h) => (
          <div key={h.id} data-talk-friend={h.state} className="flex min-h-12 items-center gap-3 border-t border-border">
            <span className={`mx-px ${h.state === "lost" ? "opacity-45 grayscale" : ""}`}>
              <Avatar id={h.id} name={h.name} size={32} />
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
        {everybody && (
          <button type="button" data-watch-everybody={everybody.here ?? 0} onClick={everybody.go} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left">
            <span className="mx-px grid size-8 flex-none place-items-center rounded-[3px] bg-secondary">
              <Users className="size-[18px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-row font-semibold">Watch with everybody</b>
              <small className="block text-detail leading-snug text-muted-foreground">{everybody.here ? `${everybody.here} ${everybody.here === 1 ? "is" : "are"} in` : "Just bots so far"}</small>
            </span>
            <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
          </button>
        )}
        {door && <Door door={door} onClose={onClose} />}
      </div>
    </>
  );
}

/** The couch: their faces, lit while they can come in, what the switch does in a few words, and the switch. At the foot whatever the list's length. */
function Door({ door, onClose }: { door: CouchDoor; onClose: () => void }) {
  const { turn } = door;
  const inside = (
    <>
      <span className={`flex flex-none transition-opacity ${door.on ? "" : "opacity-40 grayscale"}`}>
        {door.who.slice(0, 3).map((w, i) => (
          <span key={w.id} className={`relative rounded-[3px] outline-2 outline-card ${i ? "-ml-3" : ""}`} style={{ zIndex: 4 - i }}>
            <Avatar id={w.id} name={w.name} size={32} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold">{door.name}</b>
        <small data-couch-line className="block text-detail leading-snug text-muted-foreground">
          {door.line}
        </small>
      </span>
      {turn ? <Switch on={door.on} /> : <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />}
    </>
  );
  const row = "nd-press sticky bottom-px z-10 flex min-h-[60px] w-full items-center gap-3 border-t border-border bg-card py-2 text-left";
  return turn ? (
    <button type="button" role="switch" aria-checked={door.on} data-couch-switch={door.on ? "on" : "off"} onClick={() => turn(!door.on)} className={row}>
      {inside}
    </button>
  ) : (
    <button type="button" data-couch-elsewhere onClick={() => (onClose(), door.open?.())} className={row}>
      {inside}
    </button>
  );
}
/** Someone who's dropped off, in words: when their phone was last heard from. */
export const lastHeard = (agoMs: number) => `last here ${agoMs < 90_000 ? "a minute" : `${Math.round(agoMs / 60_000)} min`} ago`;
/** Catch up is offered once someone's this far ahead of you. */
const CATCH_UP_MS = 5000;
