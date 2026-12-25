"use client";

import { useEffect, useState } from "react";

/** How long anything's held for what was said on an episode, once it's asked for. */
const TALK_WAIT_MS = 3000;

/** Whether a read is still worth holding a place for: on its way, and not for long. With no signal it's paused, and won't come. `on`: it's been
 *  asked for at all. */
export function useWaitsFor(read: { isPending: boolean; fetchStatus: string }, on = true): boolean {
  const [late, setLate] = useState(false);
  const waiting = on && read.isPending;
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setLate(true), TALK_WAIT_MS);
    return () => clearTimeout(t);
  }, [waiting]);
  return waiting && !late && read.fetchStatus !== "paused";
}
