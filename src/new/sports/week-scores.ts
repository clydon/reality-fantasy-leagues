"use client";

// The hub's week: its schedule first, its scores last (BACKLOG 475; the user, 2026-12-13: a held score "could just be an ad hoc
// request rather than precatching it", and with hiding off "we load everything else and scores come last"; the parts are
// src/lib/sports/week-parts.ts). The schedule is who plays and when, nothing of a result. Then, once the page is on screen, the
// results of the games you may see are asked for by their ids and laid over it:
//   - a game that's begun and open to you (you've shown its score, it's past the shield's window, or you hide nothing);
//   - where the league's scores show, the games to come too (a team's record shows beside it, and a record is a result).
// A held game's score is never asked for, so it never reaches this phone. Until its result lands (or if it can't be read) a game
// that's begun is only "started", as a held one is: `waiting`.

import { useMemo } from "react";
import { withResults } from "@/lib/sports/week-parts";
import { begun } from "@/lib/sports/hide";
import { useSportsSchedule, useSportsScores, type WeekGame } from "../data";
import { useShown } from "../ui/loaded";
import { useGameScores, useNow, useSumsWait } from "./scores";

const NONE: WeekGame[] = [];
const NO_IDS = new Set<string>();

/** `kept`: until this week's schedule is in, another day's of the same leagues that this phone kept (yesterday's has nearly all of today's).
 *  `to`: its last day, past the seven. `live`: while one of these is on, the results are asked for again each minute.
 *  `old` (with `live`): one's on, and what's here of it is too old to be read as now. */
export function useWeekWithScores(from: string | null, leagues: string[], enabled = true, o: { kept?: boolean; live?: boolean; to?: string } = {}) {
  const schedule = useSportsSchedule(from, leagues, enabled, o);
  const now = useNow();
  const score = useGameScores(enabled);
  const waits = useSumsWait(enabled);
  const shown = useShown();
  const days = schedule.data?.days;
  // Which games' results you may see, and the days they're on.
  const wanted: { id: string; day: string; begun: boolean }[] = [];
  for (const d of days ?? [])
    for (const g of d.games) {
      if (g.called && g.called !== "suspended") continue;
      const on = begun(g, now);
      // Begun: as it would be told if it were on (scores.tsx's rules: shown, aged out of the shield's window, or nothing hidden; never
      // one you're watching as if live or behind in). To come: its teams' records, where its league's show.
      const open = on ? (() => { const s = score({ ...g, state: "in" }); return s.started && s.open; })() : !waits(g.league);
      if (open) wanted.push({ id: g.id, day: d.day, begun: on });
    }
  const ids = wanted.map((w) => w.id);
  const fromDay = wanted.length ? wanted.map((w) => w.day).sort()[0] : null;
  const toDay = wanted.length ? wanted.map((w) => w.day).sort().at(-1)! : null;
  // Last: only once the page is on screen (ui/loaded.tsx), so a page never waits on a score.
  const scores = useSportsScores(leagues, fromDay, toDay, ids, enabled && shown, o.live ? wanted.filter((w) => w.begun).map((w) => w.id) : undefined);
  const results = scores.data?.games;
  const old = scores.old;
  const key = ids.join(",");
  return useMemo(() => {
    const base = (days ?? []).flatMap((d) => d.games);
    if (!base.length) return { games: NONE, waiting: NO_IDS, loading: false, old: false, isFetched: schedule.isFetched, isError: schedule.isError, data: schedule.data };
    const by = new Map((results ?? []).map((r) => [r.id, r]));
    const want = new Set(key ? key.split(",") : []);
    // Only the results asked for now (a kept answer for other games isn't laid over a game since held).
    for (const id of [...by.keys()]) if (!want.has(id)) by.delete(id);
    const waiting = new Set(wanted.filter((w) => w.begun && !by.has(w.id)).map((w) => w.id));
    return { games: withResults(base, by), waiting, loading: waiting.size > 0 && (scores.isFetching || !scores.isFetched), old, isFetched: schedule.isFetched, isError: schedule.isError, data: schedule.data };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- wanted is `key`'s
  }, [days, results, old, key, now, schedule.isFetched, schedule.isError, schedule.data, scores.isFetching, scores.isFetched]);
}
