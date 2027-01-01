"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { MidCall } from "@/lib/server/sports/midgame";
import { botAnswer, botBet, botId, BOTS } from "@/lib/sports/call-bots";
import { chipsOf } from "@/lib/sports/call-points";
import { makeWords, type MakeAsk } from "@/lib/sports/make-game";
import type { Before } from "@/lib/sports/mid-judge";
import { changed } from "../../../rooms/src/protocol";
import type { RoomChat } from "../data";

// What's said and answered on a game that's just you (src/new/just-me.ts; docs/design-round/one-room-shape.md): kept on this phone and never sent, so there's
// nothing of it for anybody to be told. In the shapes the couch's have (its room's lines, the calls that come up), so the watch along draws either. With the
// couch's switch on again it isn't put in with theirs: what was said alone stays yours, and says so.

interface AloneLine {
  id: string;
  /** When it was sent (ms), and where in the game they were, on a clock of their own. */
  at: number;
  moment: number | null;
  text: string;
}
interface AloneCall {
  play: string;
  at: number;
  make: MakeAsk;
  answer: string;
  bet: number | null;
  /** Where in the game they were as they answered (ms). */
  t: number | null;
  /** What it was before it was changed. */
  was?: Before[];
  /** The computer players beside them: what each said, and what they put on it. */
  bots: { name: string; answer: string; bet: number | null }[];
}
interface Alone {
  /** When anything was last said or answered. */
  wall: number;
  lines: AloneLine[];
  calls: AloneCall[];
}

const PREFIX = "gys-alone:";
/** As long as a place in a game is kept (place.ts). */
const KEEP_MS = 3 * 86_400_000;
const NONE: Alone = { wall: 0, lines: [], calls: [] };
const held = new Map<string, Alone>();
const listeners = new Set<() => void>();
let swept = false;

/** The old ones go as the first is read. */
function sweep() {
  swept = true;
  for (const k of Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "")) {
    if (!k.startsWith(PREFIX)) continue;
    const v = JSON.parse(localStorage.getItem(k) ?? "null") as Alone | null;
    if (!v || Date.now() - v.wall > KEEP_MS) localStorage.removeItem(k);
  }
}
function read(event: string): Alone {
  const had = held.get(event);
  if (had) return had;
  let v = NONE;
  try {
    if (!swept) sweep();
    const x = JSON.parse(localStorage.getItem(PREFIX + event) ?? "null") as Alone | null;
    if (x && Array.isArray(x.lines) && Array.isArray(x.calls)) v = x;
  } catch {
    // Storage off, or not ours: it's kept for as long as the page is open.
  }
  held.set(event, v);
  return v;
}
function write(event: string, change: (was: Alone) => Partial<Alone>) {
  const v = { ...read(event), ...change(read(event)), wall: Date.now() };
  held.set(event, v);
  try {
    localStorage.setItem(PREFIX + event, JSON.stringify(v));
  } catch {
    // As above.
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const useAlone = (event: string): Alone => useSyncExternalStore(subscribe, () => read(event), () => NONE);

export const sayAlone = (event: string, text: string, moment: number | null) => write(event, (was) => ({ lines: [...was.lines, { id: crypto.randomUUID(), at: Date.now(), moment, text }] }));
export const unsayAlone = (event: string, id: string) => write(event, (was) => ({ lines: was.lines.filter((x) => x.id !== id) }));

/** What you've said on it by yourself, as a room's lines. */
export function useAloneRoom(event: string, me: { id: string; name: string }): RoomChat {
  const { lines } = useAlone(event);
  return useMemo(
    () => ({
      messages: lines.map((x) => ({ id: x.id, userId: me.id, name: me.name, type: "message", text: x.text, at: new Date(x.at).toISOString(), edited: false, reactions: {}, event, eventAt: null, eventName: null, moment: x.moment, call: null })),
      more: false,
      held: [],
      you: { userId: me.id, canPost: true, moderator: false },
      v: "",
    }),
    [lines, event, me.id, me.name]
  );
}

const callOf = (league: string, c: AloneCall, me: string): MidCall => {
  const all = [
    { who: me, name: "You", userId: me, you: true, bot: false, answer: c.answer, bet: c.bet, t: c.t, ...(c.was && { was: c.was }) },
    ...c.bots.map((b) => ({ who: botId(b.name), name: b.name, userId: null, you: false, bot: true, answer: b.answer, bet: b.bet, t: c.t })),
  ];
  return { id: c.play, play: c.play, at: c.at, make: c.make, text: makeWords(league, c.make).sentence, mine: c.answer, who: all.map(({ who, name, userId, you, bot }) => ({ who, name, userId, you, bot })), answers: all, came: null, cameAt: null };
};
/** The calls you've answered on it by yourself, as the couch's read has them. */
export function useAloneCalls(league: string, event: string, me: string): MidCall[] {
  const { calls } = useAlone(event);
  return useMemo(() => calls.map((c) => callOf(league, c, me)).sort((a, b) => a.at - b.at), [calls, league, me]);
}

/** Answer one, or change your answer to it. `answers`: what there is to say to it; `left`: what a computer player has left to bet. */
export function answerAlone(league: string, event: string, me: string, o: { play: string; at: number; make: MakeAsk; answer: string; bet: number | null; t: number | null; answers: string[]; left: (who: string) => number }): MidCall {
  const was = read(event).calls.find((c) => c.play === o.play);
  const key = `${event}|${o.play}`;
  const bots = was?.bots ?? BOTS.map((name) => ({ name, answer: botAnswer(name, key, o.answers, o.make.odds), bet: o.make.odds ? Math.min(botBet(name, key, chipsOf(o.make)), o.left(botId(name))) : null }));
  const call: AloneCall = { play: o.play, at: o.at, make: o.make, answer: o.answer, bet: o.make.odds ? o.bet : null, t: o.t, bots, ...(was?.t != null && { was: changed(was.was, [was.answer, was.bet, was.t]) }) };
  write(event, (x) => ({ calls: [...x.calls.filter((c) => c.play !== o.play), call] }));
  return callOf(league, call, me);
}
