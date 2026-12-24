"use client";

// The reads an episode's page is drawn from (the season's results, the episode's shapes, what was said on it, its fixes), asked for before the page is there to ask:
// they were a third wait, after Home's and the show's own, and the tab opened two seconds slower than the one it replaced (2026-12-22).
import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { readEpisodeAhead, useEpisodeShapes, useEpisodeTalk, useResultFixes, useResultsRecord } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { useShown } from "../../ui/loaded";
import { latestSeen } from "../night";

/** As the tab mounts, beside your games' and the episodes' own reads, from your mark as Home knows it (as Tonight's body does: tonight/body.tsx
 *  useBodyReads); then for each episode you turn to. The season's are read here once for every page drawn; never an episode you haven't seen. */
export function useFirstReads(seasonId: string, show: ShowData, n: number, seen: boolean) {
  const couchId = show.couch?.id ?? null;
  const rec = useResultsRecord(seasonId, couchId, seen);
  useEpisodeShapes(seasonId, n, seen);
  useEpisodeTalk(seasonId, couchId, n, seen && !show.readOnly);
  const fixes = useResultFixes(seasonId, couchId, seen && !show.readOnly);
  return { rec, fixes };
}

/** `run` once the page is quiet: nothing on screen still being read, and the phone has nothing else to do. Returns how to call it off. */
export function whenQuiet(client: QueryClient, run: () => void, after = 1000): () => void {
  let timer = 0;
  let idle = 0;
  const look = () => {
    if (document.hidden || client.isFetching({ predicate: (q) => q.getObserversCount() > 0 })) timer = window.setTimeout(look, 400);
    else run();
  };
  timer = window.setTimeout(() => {
    if ("requestIdleCallback" in window) idle = window.requestIdleCallback(look);
    else look();
  }, after);
  return () => {
    clearTimeout(timer);
    if (idle) window.cancelIdleCallback(idle);
  };
}

/** From Tonight, quietly, so a tap on Episodes finds your last one there: once Tonight is whole, nothing on screen is still being read and the
 *  phone has nothing else to do. Only what the phone hasn't kept, or kept before the season moved on (readEpisodeAhead): asked on every visit,
 *  opened or not, it was a second of the live server each time (docs/PLAN-speed.md). */
export function useEpisodesAhead(show: ShowData) {
  const client = useQueryClient();
  const seasonId = show.header?.seasonId ?? null;
  const couchId = show.couch?.id ?? null;
  const n = latestSeen(show);
  const on = useShown() && !show.readOnly;
  // When that episode's results were made final, once they are: what was read before then has the early ones.
  const row = show.episodes?.episodes.find((e) => e.number === n);
  const finalAt = Date.parse(row?.finalAt ?? "") || 0;
  const mark = n && row?.stage ? n : 0;
  const fixed = show.episodes?.fixed?.ids.join() ?? "";
  useEffect(() => {
    if (!on || !seasonId || !n) return;
    return whenQuiet(client, () => readEpisodeAhead(client, seasonId, couchId, n, { mark, movedAt: finalAt <= Date.now() ? finalAt : 0, fixed: fixed ? fixed.split(",") : [] }));
  }, [on, seasonId, couchId, n, mark, finalAt, fixed, client]);
}
