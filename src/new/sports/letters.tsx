"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Guest, Night } from "@/lib/server/letters";
import { useLettersActions, useRoomPeople, type Couch } from "../data";
import { NO_SIGNAL, noSignal } from "../outbox";
import type { Pass } from "../pass";
import { usePeopleLook, type Look } from "../show/people-look";
import { Avatar } from "../ui/bars";
import type { LettersOn } from "../ui/come-in";
import type { InIt } from "../ui/here";
import type { TalkLine } from "../ui/talk";
import { toast } from "../ui/toast";
import { Faces } from "../welcome/invite-faces";
import type { Side } from "./live-strip";
import { teamBg, teamInk } from "@/lib/sports/team-badge";

// A game's four letters in its watch along, for the couch whose they are (docs/design-round/one-room-shape.md, step 3; server/letters.ts): the switch and what it
// lets in (ui/come-in.tsx), a row each for whoever's come by them, with the way out (ui/here.tsx), and one line in the talk that says who they are, once, as you
// first find them there. For whoever came by them it's the talk and who's in it, and nothing here is theirs.

/** Each one's face and colour where a room's talk is drawn: the couch's own, and whoever's come by a game's letters; or, for one of them, everybody there. */
export function useRoomLook(league: string, room: string | null, couch: Couch | null): Look {
  const others = useRoomPeople(league, room);
  return usePeopleLook([...(couch?.members ?? []), ...others].map((x) => ({ id: x.userId, name: x.name })), others);
}

/** Who they say wins, beside their name. */
const Says = ({ side }: { side: Side | null }) =>
  side && (
    <span aria-label={`Says the ${side.short} win`} role="img" className="type-caption inline-flex h-[18px] flex-none items-center rounded-[2px] px-1.5 text-badge leading-none tracking-[0.04em]" style={{ background: teamBg(side.color), color: teamInk(side.color) }}>
      {side.abbr ?? side.short.slice(0, 3)}
    </span>
  );

/** Something to be read before anything else in the talk, where the newest is, beside whoever it's about. */
const Plate = ({ face, children, end, data }: { face: ReactNode; children: ReactNode; end?: ReactNode; data: Record<`data-${string}`, string> }) => (
  <li {...data} className="flex items-center gap-3 rounded-[4px] bg-foreground/[.15] px-2.5 py-2.5 text-row leading-[1.35]">
    <span className="flex-none">{face}</span>
    <span className="min-w-0 flex-1">{children}</span>
    {end}
  </li>
);
/** Not in somebody else's any more, and why, in the server's words (server/letters.ts OUT). Whose it was goes by the face the door had: nothing here's told of
 *  them now. */
export const EndedPlate = ({ words, by }: { words: string; by: Pass["by"] }) => (
  <Plate face={<Faces people={[{ ...by, face: by.face ?? "animal" }]} size={34} apart />} data={{ "data-ended": "" }}>
    <b className="font-bold">{words}</b>
  </Plate>
);

// Where in the talk each of them was first said to be here, on this phone, so it's said there once and stays there.
const MET = "gys-met:";
const MET_MS = 2 * 86_400_000;
type Met = { at: number; who: Record<string, number> };
function readMet(event: string): Record<string, number> {
  try {
    for (const k of Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "").filter((x) => x.startsWith(MET))) {
      const m = JSON.parse(localStorage.getItem(k) ?? "null") as Met | null;
      if (!m || Date.now() - m.at > MET_MS) localStorage.removeItem(k);
      else if (k === MET + event) return m.who;
    }
  } catch {
    // Storage off: they're said again next time.
  }
  return {};
}
function useMet(event: string, ids: string[], place: number): Record<string, number> {
  const [met, setMet] = useState(() => readMet(event));
  const fresh = ids.filter((id) => met[id] === undefined);
  // (Set as it's drawn: a place is where the talk was when they were first there.)
  if (fresh.length) setMet({ ...met, ...Object.fromEntries(fresh.map((id) => [id, place])) });
  useEffect(() => {
    if (!Object.keys(met).length) return;
    try {
      localStorage.setItem(MET + event, JSON.stringify({ at: Date.now(), who: met } satisfies Met));
    } catch {
      // As above.
    }
  }, [event, met]);
  return met;
}

const NOBODY: Guest[] = [];

export function useGameLetters(o: {
  league: string;
  event: string;
  /** The couch whose watch along this is; null for anybody who hasn't one in it (its switch is off, they're here by somebody else's, or on none). */
  couchId: string | null;
  /** They're on a couch, whether or not it's in this one. */
  onCouch: boolean;
  me: string;
  night: Night | undefined;
  game: { name: string; at: string | null; sides: Side[] };
  /** It's over, as far as you've got: nobody new's asked in to that. */
  over: boolean;
  /** Your place in the talk, now (ms). */
  place: number;
  openedAt: number;
}): { on: LettersOn | null; lines: TalkLine[]; row: (id: string) => InIt["guest"]; away: (here: string[]) => InIt[] } {
  const act = useLettersActions(o.couchId, o.league, o.event);
  // A switch answers its tap at once, and is what the server says as soon as that's known.
  const [tapped, setTapped] = useState<boolean | null>(null);
  const { game, night } = o;
  const guests = night?.guests ?? NOBODY;
  const met = useMet(o.event, guests.filter((g) => g.in).map((g) => g.userId), o.place);
  const side = (id: string | null) => game.sides.find((s) => s.id === id) ?? null;
  const failed = (e: Error) => toast.quiet(noSignal(e) ? NO_SIGNAL : e.message);

  const turn = (on: boolean) => {
    setTapped(on);
    const said = { name: game.name, at: game.at, sides: game.sides.map(({ id, short, abbr, color }) => ({ id, short, abbr: abbr ?? null, color: color ?? null })) };
    act.turn(on, said).catch(failed).finally(() => setTapped(null));
  };
  const out = (g: Guest) =>
    act.out(g.userId).then(() => toast(`${g.name}’s out, and the letters have changed`, { ms: 10_000, undo: () => void act.back(g.userId).then(() => toast(`${g.name}’s back`), failed) }), failed);

  const can = !!o.couchId && game.sides.length === 2;
  const row = (id: string): InIt["guest"] => {
    const g = guests.find((x) => x.userId === id);
    return g && { by: g.by ? (g.by.userId === o.me ? "Your letters" : `${g.by.name}’s letters`) : "By the letters", mark: <Says side={side(g.pick)} />, onOut: () => void out(g) };
  };
  return {
    on: o.onCouch && game.sides.length === 2 && (!o.over || night?.open) ? { can, letters: night?.letters ?? null, open: can && (tapped ?? night?.open ?? false), turn, say: { title: game.name, text: `Watch ${game.name} with me.` } } : null,
    row,
    // Theirs still, and on nobody's screen just now: they can come back, so they can be taken out.
    away: (here) => guests.filter((g) => g.in && !here.includes(g.userId)).map((g) => ({ id: g.userId, name: g.name, state: "away", where: "not here now", guest: row(g.userId) })),
    lines: guests
      .filter((g) => g.in && met[g.userId] !== undefined)
      .map((g) => ({
        key: `g:${g.userId}`,
        place: met[g.userId],
        when: "",
        fresh: met[g.userId] > o.openedAt + 3000,
        node: (
          <Plate face={<Avatar id={g.userId} name={g.name} size={34} />} data={{ "data-guest-note": g.name }} end={<Says side={side(g.pick)} />}>
            {g.by?.userId === o.me ? (
              <>
                <b className="font-bold">{g.name}’s in</b>, by your letters.
              </>
            ) : (
              <>
                <b className="font-bold">{g.name} isn’t on the couch.</b> {g.by ? `${g.by.name} sent the letters.` : "They came by the letters."}
              </>
            )}{" "}
            What you say here, {g.name} sees too.
          </Plate>
        ),
      })),
  };
}
