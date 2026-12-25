"use client";

import { ChevronRight, DoorOpen, Plus } from "lucide-react";
import { Switch } from "../settings/controls";
import { Avatar } from "./bars";
import type { CouchDoor } from "./here";
import { MustPlate } from "./must-plate";
import { Sheet } from "./sheet";
import { toast } from "./toast";

// Who can come in to a watch along of the couch's (docs/design-round/one-room-shape.md): the couch, by its switch (just-me.ts), and anyone with its four letters
// (server/letters.ts), on a game. Beside your face is a way to ask somebody in, or the letters once they're out; the sheet has both switches, and the letters
// large enough to read out across a room.

/** The letters, as whoever's watching has them. `can`: there's a couch in it for them to come in to (its switch is on). */
export type LettersOn = { letters: string | null; open: boolean; can: boolean; turn: (on: boolean) => void; /** What goes with them when they're sent. */ say: { title: string; text: string } };

/** Beside your face, on the talk's edge. */
export function ComeInChip({ on, onOpen }: { on: LettersOn; onOpen: () => void }) {
  const out = on.open && on.letters;
  return (
    <button
      type="button"
      data-invite={out ? "letters" : "ask"}
      data-whole=""
      aria-haspopup="dialog"
      aria-label={out ? `The letters are ${on.letters!.split("").join(" ")}. Who can come in` : "Invite somebody"}
      onClick={() => {
        if (!on.open) on.turn(true);
        onOpen();
      }}
      className="nd-press relative flex h-[26px] flex-none items-center rounded-[3px] bg-foreground/[.14] text-foreground before:absolute before:-inset-x-1 before:-inset-y-[9px] before:content-['']"
    >
      {out ? (
        <b className="type-num px-1.5 text-row leading-none tracking-[.05em]">{on.letters}</b>
      ) : (
        <span className="flex items-center gap-1 pl-1 pr-2 text-detail font-bold max-[359px]:pr-1">
          <Plus className="size-4" strokeWidth={2.75} aria-hidden />
          <span className="max-[359px]:hidden">Invite</span>
        </span>
      )}
    </button>
  );
}

const ROW = "nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0";

/** The couch: their faces, lit while they can come in, what the switch does in a few words, and the switch; or, where it isn't turned here, the way there. */
export function CouchRow({ door, onElsewhere, className = "" }: { door: CouchDoor; onElsewhere?: () => void; className?: string }) {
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
  return turn ? (
    <button type="button" role="switch" aria-checked={door.on} data-couch-switch={door.on ? "on" : "off"} onClick={() => turn(!door.on)} className={`${ROW} ${className}`}>
      {inside}
    </button>
  ) : (
    <button type="button" data-couch-elsewhere onClick={onElsewhere} className={`${ROW} ${className}`}>
      {inside}
    </button>
  );
}

/** The way to both switches, from the list of who's here, and who that is now ("The couch, AKRM"): the letters are never what's cut. */
export function WhoCan({ door, on, onOpen, className }: { door: CouchDoor | null; on: LettersOn; onOpen: () => void; className: string }) {
  const letters = on.can && on.open ? on.letters : null;
  return (
    <button type="button" data-come-in-open onClick={onOpen} className={className}>
      <b className="flex-none text-row font-semibold">Who can come in</b>
      <span className="flex min-w-0 flex-1 items-baseline justify-end gap-1.5 text-detail text-muted-foreground">
        {(door?.on || !letters) && <span className="min-w-0 truncate">{door?.on ? `${door.name}${letters ? "," : ""}` : "Nobody"}</span>}
        {letters && <b className="type-num flex-none text-row leading-none tracking-[.05em] text-foreground">{letters}</b>}
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Both switches, and under the second its letters: their place is there with it off, so nothing moves as it's turned. */
export function ComeInSheet({ open, onOpenChange, door, on }: { open: boolean; onOpenChange: (open: boolean) => void; door: CouchDoor | null; on: LettersOn }) {
  const lit = on.can && on.open;
  const letters = on.letters;
  const send = async () => {
    const url = `${window.location.origin}/${letters}`;
    if (typeof navigator.share === "function") {
      try {
        return await navigator.share({ ...on.say, url });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${on.say.text} ${url}`);
      toast("Link copied: paste it to them");
    } catch {
      toast.quiet(`Couldn't copy it. The letters are ${letters}`);
    }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Who can come in">
      <div data-come-in={lit ? "letters" : door?.on ? "couch" : "nobody"} className="pb-4">
        {door && <CouchRow door={door} />}
        <button type="button" role="switch" aria-checked={lit} data-letters-switch={lit ? "on" : "off"} disabled={!on.can} onClick={() => on.turn(!on.open)} className={ROW}>
          {/* As wide as the faces over it, so both names begin on one line. */}
          <span className={`flex-none ${door ? (["", "w-8", "w-[52px]"][door.who.length] ?? "w-[72px]") : ""} transition-opacity ${on.can ? "" : "opacity-40"}`}>
            <span className="grid size-8 place-items-center rounded-[3px] bg-foreground/[.14]">
              <DoorOpen className="size-[18px]" aria-hidden />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-row font-semibold">Anyone with the letters</b>
            {!on.can && <small className="block text-detail leading-snug text-muted-foreground">Needs the couch on</small>}
          </span>
          <Switch on={lit} />
        </button>
        <div data-letters={letters ?? ""} aria-hidden={!lit} className={`transition-opacity duration-200 motion-reduce:transition-none ${lit ? "" : "opacity-35"}`}>
          <p role="img" className="mt-1.5 flex gap-1.5" aria-label={letters?.split("").join(" ") ?? "No letters yet"}>
            {[0, 1, 2, 3].map((i) => (
              // (To be read out across a room: larger than any step.)
              <b key={i} aria-hidden className="type-score grid h-[74px] flex-1 place-items-center rounded-[4px] bg-white/[.12] leading-none" style={{ fontSize: "min(56px, 14vw)" }}>
                {letters?.[i] ?? ""}
              </b>
            ))}
          </p>
          <p className="mt-2.5 min-h-6 text-center text-body text-muted-foreground">
            {letters && (
              <>
                gameyourshow.com/<b className="select-all font-extrabold text-foreground">{letters}</b>
              </>
            )}
          </p>
        </div>
        <MustPlate data-letters-send className="mt-2.5" title="Send it" line="You choose who" ready={lit && !!letters} onClick={send} />
      </div>
    </Sheet>
  );
}
