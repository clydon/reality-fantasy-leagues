"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { REDDIT_DELAY } from "@/lib/sports/reddit-delay";
import { counter, missedBefore, thin, type Placed, type Tick } from "@/lib/talk";
import type { RedditComment, RedditCounts } from "@/lib/server/reddit";

// Reddit's thread into the talk, for a show's watch along and a game's alike (BACKLOG 277). Every comment comes, each a `delay` after its
// moment and never past yours; the talk chooses what's said (src/lib/talk.ts), so nothing's left out here and every one is counted.

/** One that's come. `place`: where it sits in the list, fixed as it comes; null where it's worked out as it's drawn (your own clock,
 *  whose copy's length can change). */
export type Came = RedditComment & { stamp: number | null };
type CameTick = { at: number; stamp: number | null; sub: string; thread: string; more?: boolean };
/** The thread a comment is of, by its link: one swapped for another takes its comments with it. */
const threadOf = (c: RedditComment) => /\/comments\/([a-z0-9]+)/i.exec(c.url)?.[1] ?? "";

type Pace = {
  pool: RedditComment[];
  /** Live, or your own clock. */
  live: boolean;
  /** Your moment in the thread's time (ms) at the wall time `now`, given what's been read: a game's clock, or an episode's airtime
   *  plus where you are in it. Read in the pacer's own timer, never while drawing. */
  moment: (pool: RedditComment[], now: number) => number;
  /** How long a comment waits past its moment (a game live: none); a minute when left out. */
  delay?: number;
  /** Paused: your moment stands still, and nothing more comes until it moves. */
  held?: boolean;
  /** Opened or jumped: how far back before your moment it starts (ms). */
  catchUp: number;
  /** Where one that's just come sits in the list. */
  stamp?: (c: RedditComment, wall: number) => number | null;
};

/** The words kept on the phone; what's dropped is still counted. */
const WORDS_MOST = 1500;
/** How far back past the delay a comment can still come (a slow poll, a thread read late); older ones are skipped. */
const LOOK_BACK = 3 * 60_000;
const MINUTE = 60_000;

/** The pool is gathered across reads (a read is the newest 100), its votes updated each read. Opening, or a jump in your moment, starts
 *  from `catchUp` before there. */
export function useRedditPacer(p: Pace): { came: Came[]; ticks: CameTick[] } {
  const [out, setOut] = useState<{ came: Came[]; ticks: CameTick[] }>({ came: [], ticks: [] });
  const ref = useRef(p);
  useEffect(() => {
    ref.current = p;
  });
  const look = useRef(() => {});
  const said = useRef(new Set<string>());
  useEffect(() => {
    let t = 0;
    const kept = new Map<string, RedditComment>();
    const sent = said.current;
    const newest = new Map<string, number>();
    const after = new Set<string>();
    let poolWas: RedditComment[] | null = null;
    let from: number | null = null;
    let cutWas = 0;
    const tick = () => {
      const now = Date.now();
      const { pool, live, moment, held, catchUp, delay, stamp } = ref.current;
      if (!pool.length) {
        // Reddit off, paused or nothing read: nothing comes, and what was gathered goes.
        kept.clear();
        from = null;
        return;
      }
      const cut = (live ? now : moment(pool, now)) - (delay ?? REDDIT_DELAY);
      // Opened, or your moment jumped (a seek, a pause).
      if (from == null || cut < cutWas - 5_000 || cut > cutWas + 30_000) {
        from = cut - catchUp;
        newest.clear();
      }
      cutWas = cut;
      if (pool !== poolWas) {
        poolWas = pool;
        for (const c of pool) kept.set(c.id, c);
        for (const id of missedBefore(pool, newest)) after.add(id);
      }
      for (const [id, c] of kept) if (c.at < cut - LOOK_BACK || c.at > cut + 10 * MINUTE) kept.delete(id);
      if (held) return;
      const threads = new Set(pool.map(threadOf));
      const due = [...kept.values()].filter((c) => c.at > from! && c.at <= cut && !sent.has(c.id) && threads.has(threadOf(c)) && c.score > -3).sort((a, b) => a.at - b.at);
      if (!due.length) return;
      const came = due.map((c): Came => ({ ...c, stamp: stamp ? stamp(c, now) : null }));
      for (const c of due) sent.add(c.id);
      setOut((x) => ({
        came: thin([...x.came, ...came], WORDS_MOST),
        ticks: [...x.ticks, ...came.map((c) => ({ at: c.at, stamp: c.stamp, sub: c.sub, thread: threadOf(c), ...(after.has(c.id) ? { more: true } : {}) }))],
      }));
    };
    const loop = () => {
      tick();
      t = window.setTimeout(loop, 1000);
    };
    look.current = tick;
    t = window.setTimeout(loop, 1200);
    return () => window.clearTimeout(t);
  }, []);
  // A read's comments are there as it lands, not at the next second.
  useEffect(() => look.current(), [p.pool]);
  return out;
}

export type History = { history?: RedditComment[]; upto?: number; counts?: RedditCounts[] };

/**
 * All that's come of the thread, in the list's order, and how many: what was said before you came in (`before`: the best of
 * each minute, and every one counted) and what's come since. `placeOf`: where a moment of the thread's sits in the list. `end`: nothing
 * from there on is in it (your moment; a covered result's). `off`: the subreddits you've switched off. `threads`: the ids of those in use.
 */
export function useRedditTalk({ came, before, placeOf, end, off, threads }: { threads: string[]; came: { came: Came[]; ticks: CameTick[] }; before?: History | null; placeOf: (at: number) => number; end: number; off: string[] }) {
  const quiet = off.join(",");
  const inUse = threads.join(",");
  const all = useMemo(() => {
    const ids = new Set(inUse.split(","));
    const mine = (thread: string) => ids.has(thread);
    const here = new Set(came.came.map((c) => c.id));
    const said: Placed[] = [
      ...(before?.history ?? []).filter((c) => !here.has(c.id) && mine(threadOf(c))).map((c) => ({ ...c, place: placeOf(c.at) })),
      ...came.came.filter((c) => mine(threadOf(c))).map((c) => ({ ...c, place: c.stamp ?? placeOf(c.at) })),
    ].sort((a, b) => a.place - b.place || a.at - b.at);
    // Up to its mark the history has counted everyone, those that came here too.
    const counted = before?.counts?.length ? (before.upto ?? -Infinity) : -Infinity;
    const ticks: Tick[] = [
      // (Ten seconds' worth, spread over them: a stretch that starts or ends inside them has its share.)
      ...(before?.counts ?? []).flatMap((s) => s.n.flatMap((n, i) => Array.from({ length: n }, (_, k) => ({ place: placeOf(s.from + (i + (k + 0.5) / n) * s.every), sub: s.sub, n: 1 })))),
      ...came.ticks.filter((t) => t.at >= counted && mine(t.thread)).map((t) => ({ place: t.stamp ?? placeOf(t.at), sub: t.sub, n: 1, more: t.more })),
    ];
    return { said, ticks };
  }, [came, before, placeOf, inUse]);
  const shown = useMemo(() => {
    const names = quiet ? quiet.split(",") : [];
    return { said: names.length ? all.said.filter((c) => !names.includes(c.sub.toLowerCase())) : all.said, count: counter(all.ticks, names) };
  }, [all, quiet]);
  // How many of them are up to `end`: it moves every second, what's shown only when one more is in.
  const n = useMemo(() => {
    const cs = shown.said;
    let [a, b] = [0, cs.length];
    while (a < b) {
      const m = (a + b) >> 1;
      if (cs[m].place < end) a = m + 1;
      else b = m;
    }
    return a;
  }, [shown, end]);
  const said = useMemo(() => (n === shown.said.length ? shown.said : shown.said.slice(0, n)), [shown, n]);
  return { said, count: shown.count };
}
