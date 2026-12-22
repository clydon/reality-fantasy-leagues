"use client";

// The reads an episode's page is drawn from (the season's results, the episode's shapes, its fixes), asked for before the page is there to ask:
// they were a third wait, after Home's and the show's own, and the tab opened two seconds slower than the one it replaced (2026-12-22).
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { readEpisodeAhead, useEpisodeShapes, useResultFixes, useResultsRecord } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { useShown } from "../../ui/loaded";
import { latestSeen } from "../night";

/** As the tab mounts, beside your games' and the episodes' own reads, from your mark as Home knows it (as Tonight's body does: tonight/body.tsx
 *  useBodyReads). By the same keys the page asks with, so nothing is read twice; never an episode you haven't seen. */
export function useFirstReads(seasonId: string, show: ShowData, n: number) {
  const couchId = show.couch?.id ?? null;
  const seen = n <= (latestSeen(show) ?? 0);
  useResultsRecord(seasonId, couchId, seen);
  useEpisodeShapes(seasonId, n, seen);
  useResultFixes(seasonId, couchId, seen && !show.readOnly);
}

/** From Tonight, quietly, so a tap on Episodes finds your last one there: once Tonight is whole, nothing on screen is still being read and the
 *  phone has nothing else to do. */
export function useEpisodesAhead(show: ShowData) {
  const client = useQueryClient();
  const seasonId = show.header?.seasonId ?? null;
  const couchId = show.couch?.id ?? null;
  const n = latestSeen(show);
  const on = useShown() && !show.readOnly;
  useEffect(() => {
    if (!on || !seasonId || !n) return;
    let timer = 0;
    let idle = 0;
    const ask = () => {
      if (document.hidden || client.isFetching({ predicate: (q) => q.getObserversCount() > 0 })) timer = window.setTimeout(ask, 400);
      else readEpisodeAhead(client, seasonId, couchId, n);
    };
    timer = window.setTimeout(() => {
      if ("requestIdleCallback" in window) idle = window.requestIdleCallback(ask);
      else ask();
    }, 1000);
    return () => {
      clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
    };
  }, [on, seasonId, couchId, n, client]);
}
