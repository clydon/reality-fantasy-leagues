"use client";

import { useEffect, useRef, useState } from "react";

// How a question comes and goes over a talk by itself: a friend's call (call-plate.tsx) and the night's polls (night-polls.tsx), one clock between them. It comes up when there's one to
// ask, waits its time (held while a finger's on it), and goes back the way it came. Never over somebody typing, or with anything else open: it steps back for that, and comes again if it hasn't had
// its turn.

const GONE_MS = 440;
/** One that's up. `ms`: how long it asks for; null, it was opened by hand and stays till it's answered or put away. `look`: answered already, and only being looked at. */
export interface Up {
  id: string;
  ms: number | null;
  look?: true;
  leaving: boolean;
}

export function useUp({ next, wait, of, mineMs, onTurn }: { /** What there is to ask. */ next: { id: string; ms: number } | null; wait: boolean; /** How one stands: still there to answer, and whether you have. */ of: (id: string) => { open: boolean; mine: boolean }; /** Yours, how long it stays. */ mineMs: number; /** It's had its turn. `away`: you put it away. */ onTurn: (id: string, away: boolean) => void }) {
  const [up, setUp] = useState<Up | null>(null);
  const [held, setHeld] = useState(false);
  const now = up ? of(up.id) : null;
  const mine = !!now?.mine;
  /** Back the way it came. `forGood`: it's had its turn. */
  const leave = (forGood: boolean, away = false) => {
    if (!up || up.leaving) return;
    if (forGood) onTurn(up.id, away);
    setHeld(false);
    setUp({ ...up, leaving: true });
  };
  const go = useRef(leave);
  useEffect(() => {
    go.current = leave;
  });
  /* eslint-disable react-hooks/set-state-in-effect -- it comes up as a call does, and goes by the clock */
  const [nextId, nextMs] = [next?.id ?? null, next?.ms ?? 0];
  useEffect(() => {
    if (up || wait || !nextId || document.visibilityState !== "visible") return;
    setUp({ id: nextId, ms: nextMs, leaving: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as one comes, never with each tick of the clock
  }, [up, wait, nextId]);
  // (Yours is in as it's tapped, so there's nothing to lose by going at once.)
  const asks = !!up && !up.leaving;
  const gone = asks && !now!.open;
  useEffect(() => {
    if (asks && (wait || gone)) go.current(gone || mine);
  }, [asks, wait, gone, mine]);
  const leaving = !!up?.leaving;
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setUp(null), GONE_MS);
    return () => window.clearTimeout(t);
  }, [leaving]);
  // Its time, held while a finger or the focus is on it.
  const togo = useRef(0);
  const [id, ms, look] = [up?.id ?? null, up ? up.ms : 0, !!up?.look];
  useEffect(() => {
    togo.current = ms ?? 0;
  }, [id, ms]);
  useEffect(() => {
    if (!asks || look || (mine ? false : held || ms === null)) return;
    const from = Date.now();
    const t = window.setTimeout(() => go.current(true), mine ? mineMs : togo.current);
    return () => {
      window.clearTimeout(t);
      if (!mine) togo.current = Math.max(1_000, togo.current - (Date.now() - from));
    };
  }, [asks, id, ms, look, held, mine, mineMs]);
  /* eslint-enable react-hooks/set-state-in-effect */
  /** Opened by hand. */
  const raise = (id: string, look: boolean) => setUp({ id, ms: null, ...(look ? { look: true as const } : {}), leaving: false });
  return { up, held, hold: setHeld, leave, raise };
}
