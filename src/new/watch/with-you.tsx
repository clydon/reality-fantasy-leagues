"use client";

// Who's with you (docs/design-round/watch-along-one-spec.md, "Who's with you, at any size"): in the line under what's on, their faces and the one thing worth saying about them; and behind a tap on it, where each of them is, the way back to
// whoever's behind, and whether anybody can come in. More than three, and everybody beside you is one row of faces that slides, so whoever's somewhere else is still in sight with twelve.
import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { runtimeText as clock } from "@/lib/game/watch-along";
import { useMe } from "../session";
import { Avatar } from "../ui/bars";
import { isBotSeat } from "../ui/bot-seats";
import { ALONE, JOIN, type CouchDoor } from "../ui/couch-door";
import { Sheet } from "../ui/sheet";
import { RING, With } from "./parts";

/** Somebody else on it. */
export interface Beside {
  id: string;
  name: string;
  /** About where they are, by the number on your television (ms); null where that isn't known. */
  at: number | null;
  /** How far ahead of you that is (ms). */
  ahead: number;
  /** `paused`, `away`: nobody's touched theirs for a while, or the phone's stopped answering; `at` is where they were. */
  state: "on" | "paused" | "away" | "lost";
  /** Not one of your friends: whose letters they came in by, who they say wins, and the way to have them out (nobody's but the couch's). */
  guest?: { by: string; mark: ReactNode; onOut: (() => void) | null };
}
const FACE = (w: { id: string; name: string }, size: number) => <Avatar id={w.id} name={w.name} size={size} bot={isBotSeat(w.id)} />;
/** Under a minute apart is with you: nobody could tell. */
const minutes = (w: Beside) => (Math.abs(w.ahead) < 60_000 ? 0 : Math.round(w.ahead / 60_000));
const apart = (w: Beside) => `${Math.abs(minutes(w))} min ${minutes(w) > 0 ? "ahead" : "behind"}`;
const HERE = "Right where you are";
/** Nearest to you first, whoever's ahead or behind, and somebody who's stopped by where they stopped; whoever nobody can place, last. */
export const nearest = (here: Beside[]): Beside[] => [...here].sort((a, b) => (a.at === null ? Infinity : Math.abs(a.ahead)) - (b.at === null ? Infinity : Math.abs(b.ahead)) || 0);
/** Where somebody is, in their row. */
const place = (w: Beside) => (w.state === "paused" ? "Paused" : w.state === "away" ? "Away" : w.state === "lost" ? "Dropped off" : minutes(w) ? apart(w)[0].toUpperCase() + apart(w).slice(1) : HERE);
/** The one thing worth saying of them, the fullest way first: whoever's stopped, then whoever's furthest from you. */
export function sayOf(here: Beside[], door: CouchDoor | null, coming: string | null = null): string[] {
  if (!here.length) return [coming ?? (!door ? "Just you" : door.on ? JOIN : ALONE), "Just you"];
  // (With more than one face in front of it, words with no name could be anybody's: a line there's no room for is left out, and a tap says it.)
  const few = here.length > 1;
  const odd = here.find((w) => w.state === "lost" || w.state === "away") ?? here.find((w) => w.state === "paused");
  if (odd) return ((x) => [`${odd.name} ${x}`, ...(few ? [`${odd.name} ${x.replace(/^is /, "")}`, ""] : [x])])(odd.state === "paused" ? "paused" : odd.state === "away" ? "is away" : "dropped off");
  const far = [...here].sort((a, b) => Math.abs(b.ahead) - Math.abs(a.ahead))[0];
  if (minutes(far)) return [`${far.name} is ${apart(far)}`, ...(few ? [`${far.name} ${apart(far)}`, ""] : [apart(far)])];
  return here.length === 1 ? [`${far.name} is with you`, "With you"] : ["With you", ""];
}
/** What the box you type in says: who hears it. */
export function tellsWho(here: Beside[], alone: boolean): string {
  if (alone) return "Say something";
  const near = here.filter((h) => h.state === "on").map((h) => h.name);
  return near.length > 2 ? "Tell everybody" : near.length === 2 && near.join("").length < 15 ? `Tell ${near[0]} and ${near[1]}` : near.length === 1 && near[0].length < 15 ? `Tell ${near[0]}` : "Tell your friends";
}

/** The line itself. */
export function WithLine({ here, door, coming, signal = null }: { here: Beside[]; door: CouchDoor | null; coming?: string | null; /** There's none, or something's waiting for it: then who's here isn't known. */ signal?: string | null }) {
  return signal ? <With who={[]} words={[signal]} signal /> : <With who={here} words={sayOf(here, door, coming)} />;
}

export function WithYou({ at, on, here, door, onGo, onClose, more }: { /** The number on your television. */ at: number | null; /** "Episode 9". */ on: string; here: Beside[]; /** Your friends, as who can join you (ui/couch-door.ts). */ door: CouchDoor | null; /** Back to where somebody is; null on one clock for everybody. */ onGo: ((w: Beside) => void) | null; onClose: () => void; /** Under everybody, over the switch. */ more?: ReactNode }) {
  const me = useMe();
  const many = here.length > 3;
  // (In the order they were in as it opened: everybody's moving, and a row doesn't change places under a thumb. Whoever comes in after goes under them.)
  const [order] = useState(() => nearest(here).map((w) => w.id));
  const place0 = (w: Beside) => ((i) => (i < 0 ? order.length : i))(order.indexOf(w.id));
  const rows = [...here].sort((a, b) => place0(a) - place0(b));
  const beside = many ? rows.filter((w) => w.state === "on" && !minutes(w) && !w.guest) : [];
  const row = (w: { id: string; name: string; guest?: Beside["guest"] }, line: string, n: number | null, go?: () => void) => (
    <div key={w.id} data-person={w.name} className={`flex ${many ? "min-h-[60px]" : "min-h-[64px]"} items-center gap-3 border-t border-border px-4 first:border-t-0`}>
      {FACE(w, 40)}
      <span className="min-w-0 flex-1">
        <b className="flex items-center gap-1.5 text-body font-bold leading-tight"><span className="min-w-0 [overflow-wrap:anywhere]">{w.name}</span>{w.guest?.mark}</b>
        <span data-person-where className="block whitespace-nowrap text-row text-muted-foreground">{line}</span>
        {w.guest && <span className="block text-detail text-muted-foreground">{w.guest.by}</span>}
      </span>
      {n !== null && <b className="type-num flex-none text-num">{clock(n)}</b>}
      {go && <button type="button" data-go-to={w.name} aria-label={`Go back to ${w.name}`} onClick={go} className={`nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-row font-bold ${RING}`}>Go back</button>}
      {w.guest?.onOut && <button type="button" data-guest-out={w.name} aria-label={`Take ${w.name} out`} onClick={w.guest.onOut} className={`nd-press h-11 flex-none rounded-[3px] bg-secondary px-3.5 text-row font-bold ${RING}`}>Take out</button>}
    </div>
  );
  const foot = (
    <div className={many ? "-mx-4 border-t border-border" : ""}>
      {more}
      {door && (
        <button type="button" role="switch" aria-checked={door.on} data-can data-couch-switch={door.on ? "on" : "off"} onClick={() => door.turn(!door.on)} className={`nd-press flex h-[64px] w-full items-center gap-3 border-border px-4 text-left ${many ? "first:border-t-0" : ""} border-t ${RING}`}>
          <span className="min-w-0 flex-1">
            <b className="block text-body font-bold leading-tight">{JOIN}</b>
            {door.on && door.line !== JOIN && <span className="mt-0.5 block text-detail text-muted-foreground">They aren’t told</span>}
          </span>
          <span aria-hidden className={`relative h-8 w-[52px] flex-none rounded-full transition-colors duration-200 ${door.on ? "bg-foreground" : "bg-edge/60"}`}>
            <i className={`absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-[#06080c] transition-transform duration-200 ${door.on ? "translate-x-5" : ""}`}>{door.on && <Check className="size-4 text-foreground" strokeWidth={3} />}</i>
          </span>
        </button>
      )}
    </div>
  );
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title="Who’s with you" foot={many && (door || more) ? foot : undefined}>
      <div data-with={here.length} className="-mx-4">
        {row({ id: me.id, name: "You" }, on, at)}
        {beside.length > 0 && (
          <div data-right-here className="border-t border-border pt-2.5">
            <span className="block px-4 text-row text-muted-foreground">{HERE}</span>
            <span data-slides className="flex gap-1 overflow-x-auto px-3 pb-2 pt-1 [scrollbar-width:none]">
              {beside.map((w) => (
                <span key={w.id} data-beside={w.name} className="w-[60px] flex-none py-1.5 text-center">
                  <span className="mx-auto block w-fit">{FACE(w, 44)}</span>
                  <b className="mt-1.5 block text-detail font-semibold leading-4 [overflow-wrap:anywhere]">{w.name}</b>
                </span>
              ))}
            </span>
          </div>
        )}
        {rows.filter((w) => !beside.includes(w)).map((w) => row(w, place(w), w.state === "on" && !minutes(w) ? null : w.at, onGo && w.at !== null && minutes(w) < 0 && w.state !== "lost" ? () => onGo(w) : undefined))}
        {!many && foot}
      </div>
    </Sheet>
  );
}
