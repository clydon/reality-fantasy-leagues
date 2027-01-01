"use client";

import { useEffect, useRef, useState } from "react";
import { restingOf } from "@/lib/game/captain";
import { epName } from "@/lib/game/show-words";
import { moves as write, useAfterSave, type GameView } from "../data";
import type { ShowData } from "../screens/show-space";
import { castName, faceIn } from "../show/moves";
import { Face } from "../show/parts";
import { useAction } from "./busy";
import { FitName } from "./fit-line";
import { Sheet } from "./sheet";
import { toast } from "./toast";

// A team's captain, drawn and said one way wherever a team, a lineup or its points show (BACKLOG 1186): a ×2 in the corner of one face, and the word Captain beside the name. And how it's
// changed: a tap on another of your faces. Never a white block, never over a face or a name. (The rule: src/lib/game/captain.ts.)

/** How many times over, as a person reads it: 2, 1½. */
export const timesSay = (x: number): string => (Number.isInteger(x) ? String(x) : Number.isInteger(x * 2) ? `${Math.floor(x) || ""}½` : String(x));
/** What it does, in words. */
export const scoresSay = (x: number): string => (x === 2 ? "scores double" : x === 3 ? "scores triple" : `scores ${timesSay(x)} times`);

const TAG = {
  /** On a face in a row (40 to 64 px). */
  row: "rounded-br-[3px] px-[3px] text-detail leading-[17px]",
  /** On a face that's a card of its own. */
  card: "rounded-br-[4px] px-1.5 text-num leading-[28px]",
  /** On a face in a crowd (under 40 px). */
  small: "rounded-br-[3px] px-[2px] text-badge leading-[13px]",
};
/** The mark itself, in the top left corner of a face whose box is `relative` (the top right is the i's, where somebody can be looked up). */
export function CaptainTag({ times, size = "row" }: { times: number; size?: keyof typeof TAG }) {
  return (
    <b data-captain-tag={times} className={`type-num pointer-events-none absolute left-0 top-0 z-[1] bg-[#0b0e15]/90 text-[#f5f3ee] ${TAG[size]}`}>
      <span className="sr-only">Captain, points </span>×{timesSay(times)}
    </b>
  );
}

export interface CaptainFace {
  id: string;
  /** What they go by, never cut. */
  name: string;
  photo: string | null;
}

/** A team being picked, `id` made its captain: the order goes in with it, and the first is the captain. */
export const captainFirst = (team: readonly string[], id: string): string[] => [id, ...team.filter((x) => x !== id)];

/** A row that swipes, its captain first: it goes back to its start as somebody else is made captain, so the ×2 is seen to land. */
export function useBackToStart<E extends HTMLElement>(captain: string | null) {
  const row = useRef<E>(null);
  useEffect(() => {
    row.current?.scrollTo({ left: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [captain]);
  return row;
}

/**
 * Your team's faces, one of them the captain: a tap on another makes them it. Always one line, beside what a team's being picked with. `of`: how many there'll be, their places kept from the start, so
 * nothing moves under a thumb as they fill. Up to five sit beside the words; a bigger team has the width of the phone under them and swipes sideways, its faces sized so the seventh is always cut in half
 * by the edge (six fit). Whoever you make captain goes to the front, and the row goes back there with them. (It runs to the edges of what it's in: `--side` is the space at its sides, 16 px unless it says.)
 */
export function CaptainTray({ people, captain, times, onPick, of = 0 }: { people: CaptainFace[]; captain: string | null; times: number; onPick: (id: string) => void; of?: number }) {
  const n = Math.max(people.length, of);
  const wide = n > 5;
  const row = useBackToStart<HTMLSpanElement>(captain);
  if (!n) return null;
  const who = people.find((c) => c.id === captain);
  const size = wide ? "aspect-square flex-[0_0_calc((100%_+_var(--side,16px)_-_36px)/6.5)] snap-start" : `flex-none ${n > 4 ? "size-10" : "size-11"}`;
  return (
    // Its height's held beside the faces, so nothing under it moves as the words change: three faces leave them room for a line each. (Five on a narrow phone go under the words, still one line.)
    <div data-captain-tray={captain ?? ""} className={`mb-2.5 ${wide ? "" : `flex ${n > 3 ? "min-h-[3.75rem]" : ""} flex-wrap content-center items-center gap-x-3 gap-y-1.5`}`}>
      <span className={`text-detail leading-snug ${wide ? "mb-1.5 flex items-baseline justify-between gap-x-3" : "min-w-[9.25rem] flex-1"}`}>
        <b className={`text-balance text-row leading-tight ${wide ? "" : "block"}`}>{who ? who.name : "Your first pick"} {scoresSay(times)}</b>
        <span className={`text-muted-foreground ${wide ? "flex-none" : ""}`}>{people.length < 2 ? "That’s your captain" : wide ? "Tap to change" : "Tap a face to change captain"}</span>
      </span>
      <span
        ref={row}
        data-captain-row-swipes={wide || undefined}
        className={wide ? "mx-[calc(-1*var(--side,16px))] flex snap-x scroll-px-[var(--side,16px)] gap-1.5 overflow-x-auto overscroll-x-contain px-[var(--side,16px)] [scrollbar-width:none]" : "flex flex-none gap-1"}
        role="radiogroup"
        aria-label="Your captain"
      >
        {people.map((c) => {
          const on = c.id === captain;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} aria-label={on ? `${c.name}, your captain` : `Make ${c.name} your captain`} data-captain={c.id} onClick={() => !on && onPick(c.id)} className={`nd-press relative block overflow-hidden rounded-[3px] ${size}`}>
              <Face src={c.photo} name={c.name} className="size-full text-row" />
              {on && <CaptainTag times={times} />}
            </button>
          );
        })}
        {Array.from({ length: n - people.length }, (_, i) => (
          <i key={i} aria-hidden className={`relative block rounded-[3px] bg-foreground/10 ${size}`}>
            {!people.length && !i && <CaptainTag times={times} />}
          </i>
        ))}
      </span>
    </div>
  );
}

/** Who your captain is, of the ones playing: each a face with its name under it, the captain lifted and wearing the ×2. Last time's can't be picked where nobody is twice in a row, and says so. */
export function CaptainPick({ people, captain, times, rests = null, busy = false, onPick }: { people: CaptainFace[]; captain: string | null; times: number; rests?: string | null; busy?: boolean; onPick: (id: string) => void }) {
  const cols = people.length <= 3 ? "grid-cols-3" : people.length === 5 ? "grid-cols-5" : people.length % 4 === 0 || people.length > 9 ? "grid-cols-4" : people.length % 3 === 0 ? "grid-cols-3" : "grid-cols-4";
  return (
    <div data-captain-pick className={`grid gap-1.5 ${cols}`} role="radiogroup" aria-label="Your captain">
      {people.map((c) => {
        const on = c.id === captain;
        const rest = c.id === rests;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={on}
            data-captain={c.id}
            disabled={rest || busy}
            onClick={() => !on && onPick(c.id)}
            className={`nd-press flex min-w-0 flex-col items-center rounded-[3px] px-1 pb-2 pt-2.5 text-center ${on ? "chosen" : ""}`}
          >
            <span className={`relative block size-14 flex-none overflow-hidden rounded-[3px] ${rest ? "opacity-45" : ""}`}>
              <Face src={c.photo} name={c.name} className="size-14 text-num" />
              {on && <CaptainTag times={times} />}
            </span>
            <b className={`mt-1.5 block w-full min-w-0 text-body-small leading-tight ${rest ? "text-muted-foreground" : ""}`}>
              <FitName px={14} least={10}>{c.name}</FitName>
            </b>
            {on && <small className="block text-detail text-muted-foreground">Captain</small>}
            {rest && <small data-captain-rests className="block text-balance text-badge leading-tight text-muted-foreground">Captain last time</small>}
          </button>
        );
      })}
    </div>
  );
}

/** A game's people by id, as the faces above take them. */
export const captainFaces = (g: GameView, ids: readonly string[]): CaptainFace[] =>
  ids.map((id) => faceIn(g, id)).filter((c) => !!c).map((c) => ({ id: c.id, name: castName(c, g) || c.name, photo: c.photo ?? null }));

/** The rows it's under, so it lines up with them: their picture's size and the space beside it. */
const DOOR = {
  team: { row: "gap-2.5 py-2", face: "size-11 rounded-[2px]" },
  week: { row: "gap-3 py-1.5", face: "size-10 rounded-[3px]" },
};
/**
 * Your captain, on your game's own page: who it is and what it does, with Change while it still can be, straight under the people who are playing. The one way in for every kind of team (a lineup, a
 * whole team, best ball; a show's and a sport's). Saved on the tap, with Undo. `note`: what else multiplies this one ("The finale counts double too"). `like`: which page's rows it's under.
 */
export function CaptainDoor({ g, words, note = null, like = "team" }: { g: GameView; words: ShowData["words"]; note?: string | null; like?: keyof typeof DOOR }) {
  const cap = g.twists?.captain ?? null;
  const [open, setOpen] = useState(false);
  const { state, run } = useAction();
  const busy = state !== "idle";
  const after = useAfterSave();
  const me = g.you?.playerId ?? g.playerId;
  if (!cap?.castawayId) return null;
  const people = captainFaces(g, cap.among);
  const who = captainFaces(g, [cap.castawayId])[0];
  if (!who) return null;
  const ep = epName(words, cap.episode, "short");
  const put = (id: string | null) => write.captain(g.leagueId, cap.epId, me, id).then(after);
  const name = async (c: CaptainFace) => {
    const was = cap.named;
    if (!(await run(() => put(c.id)))) return;
    setOpen(false);
    toast(`${c.name} is your captain`, { label: "Undo", undo: () => void put(was).catch((e) => toast.quiet(`Not undone: ${(e as Error).message}`)) });
  };
  const can = cap.open && people.length > 1;
  return (
    <>
      <div data-captain-door={cap.castawayId} className={`flex items-center border-t border-border ${DOOR[like].row}`}>
        <span className={`relative block flex-none overflow-hidden ${DOOR[like].face}`}>
          <Face src={who.photo} name={who.name} className="size-full text-row" />
          <CaptainTag times={cap.times} />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <b className="block text-row">{who.name} is your captain</b>
          <small className="block text-detail text-muted-foreground">{[`${scoresSay(cap.times).replace(/^s/, "S")} in ${ep}`, note].filter(Boolean).join(" · ")}</small>
        </span>
        {can && (
          // (A lineup's Swap and Start, the same size: src/new/show/league-page.tsx.)
          <button type="button" data-captain-change onClick={() => setOpen(true)} className="nd-press grid h-11 w-[76px] flex-none place-items-center rounded-[2px]">
            <span className="grid h-8 w-full place-items-center rounded-[2px] text-body-small font-bold outline-1 -outline-offset-1 outline-edge">Change</span>
          </button>
        )}
      </div>
      {can && (
        <Sheet open={open} onOpenChange={(o) => !busy && setOpen(o)} busy={busy} title="Your captain" subtitle={`${scoresSay(cap.times).replace(/^s/, "S")} in ${ep}`}>
          <CaptainPick people={people} captain={cap.castawayId} times={cap.times} rests={restingOf(cap.among, cap)} busy={busy} onPick={(id) => void name(people.find((c) => c.id === id)!)} />
        </Sheet>
      )}
    </>
  );
}
