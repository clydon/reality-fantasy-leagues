"use client";

// A week's Pick'em, one sheet (the user, 2026-12-06, on production's Week 13 call sheet: "it looks like each game has a call needed
// ... the user might be confused that they have to open each game rather than the one spot where they can make their picks all at
// once"). A game in your week's Pick'em is a pick in that sheet wherever it shows: its card on This week and in its sheet shows the
// sheet's pick and writes into it (never a second, one-game call beside it), the hub's strip counts the sheet as one move, and the
// sheet itself (show/answer-controls.tsx EachGame) draws each game with its time, its favorite and its teams' marks.

import { useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { answersApi, useAfterAnswers, useMySportsGames, useSheetsQuestions, useSportsWeek, type GameQuestions, type WeekGame } from "../data";
import { eastDay } from "@/lib/sports/matchup";
import { picked as hasPick } from "@/lib/sports/week-pick";
export { favoriteOf } from "@/lib/sports/week-pick";
import { paths } from "../routes";

type Q = GameQuestions["questions"][number];

/** The league's listed games (the week read This week shares) for a sheet's games, by event id: their teams' short names, marks,
 *  records, network and line. Empty while it reads, or for a sheet that isn't a sport's. */
export function useListedGames(games: { id: string; league: string | null; startsAt: string | null }[] | null | undefined): Map<string, WeekGame> {
  const league = games?.find((g) => g.league)?.league ?? null;
  const days = (games ?? []).map((g) => (g.startsAt ? eastDay(g.startsAt) : null)).filter((d): d is string => !!d).sort();
  const from = days[0] ?? null;
  const to = days.at(-1) ?? null;
  const week = useSportsWeek(from, league ? [league] : [], !!league && !!from, { only: true, to, follow: true }).data;
  return useMemo(() => new Map((week?.days ?? []).flatMap((d) => d.games).map((g) => [g.id, g] as const)), [week]);
}

export interface WeekPicks {
  /** Your week's Pick'em that has this game, by its name, or null (a game no sheet of yours holds). */
  sheetOf: (event: string) => string | null;
  /** Your pick on it in that sheet (a side's id), or null. */
  pickOf: (event: string) => string | null;
  /** Pick a side in the sheet (null takes it back); what to say after ("Your pick · Pick'em · Week 12 · 3 of 7 picked"). A sheet
   *  ranked by how sure (each pick a rank) isn't picked from a card: it rejects, and the card opens the sheet. */
  pick: (event: string, side: string | null) => Promise<string>;
  /** The sheet's page, to open it. */
  hrefOf: (event: string) => string | null;
  /** Who on the couch picked each side of a game once it's started (each game's picks show at its kickoff: the server cuts them),
   *  by side; empty before. */
  pickersOf: (event: string) => Map<string, Picker[]>;
}

export { pickersIn, type Picker } from "@/lib/sports/week-pick";
import { pickersIn, type Picker } from "@/lib/sports/week-pick";

/** Your week's Pick'ems in a league (a question about each game: one sheet for the week), read so a card can show and make its pick. */
export function useWeekPicks(league: string): WeekPicks {
  const mine = useMySportsGames(true).data?.games;
  const sheets = useMemo(() => (mine ?? []).filter((g) => g.league === league && g.games > 1), [mine, league]);
  const keys = useMemo(() => [...new Map(sheets.map((g) => [`${g.leagueId}|${g.episode}`, { seasonId: g.seasonId, leagueId: g.leagueId, episode: g.episode }])).values()], [sheets]);
  const reads = useSheetsQuestions(keys);
  const client = useQueryClient();
  const after = useAfterAnswers();
  const going = useRef(false);
  // The one that asks about this game. A season league or a draft over the same week holds it too and asks nothing about it: taken for the sheet, it
  // hid the couch's picks on every card of a league you had one in.
  const readOf = (event: string) => {
    const all = sheets
      .filter((x) => x.event === event)
      .map((g) => {
        const data = reads[keys.findIndex((k) => k.leagueId === g.leagueId && k.episode === g.episode)]?.data ?? null;
        const q: Q | null = data?.questions.find((x) => x.each === "game" && (x.games ?? []).some((y) => y.id === event)) ?? null;
        return { g, data, q };
      });
    return all.find((x) => x.q) ?? all.find((x) => !x.data) ?? null;
  };
  const valueOf = (q: Q | null): Record<string, unknown> => (q?.mine && typeof q.mine === "object" && !Array.isArray(q.mine) ? { ...(q.mine as Record<string, unknown>) } : {});
  const sideIn = (v: unknown) => (v && typeof v === "object" ? (((v as { answer?: unknown }).answer as string | undefined) ?? null) : ((v as string | undefined) ?? null));
  const nameOf = (event: string) => readOf(event)?.g.name ?? "your Pick'em";

  const sheetOf = (event: string) => {
    return readOf(event) ? nameOf(event) : null;
  };
  const pickOf = (event: string) => {
    const r = readOf(event);
    if (!r) return null;
    return r.q ? sideIn(valueOf(r.q)[event]) : r.g.pick;
  };
  const hrefOf = (event: string) => {
    const g = readOf(event)?.g;
    return g ? paths.gamePage(g.seasonId, g.leagueId) : null;
  };
  const pick = async (event: string, side: string | null) => {
    const r = readOf(event);
    if (!r?.q || !r.data) throw new Error("Your picks are still loading. Try again.");
    if (r.q.confidence) throw Object.assign(new Error("ranked"), { ranked: true });
    if (going.current) throw new Error("busy");
    going.current = true;
    try {
      const v = valueOf(r.q);
      if (side === null) delete v[event];
      else v[event] = side;
      const g = await answersApi.answer(r.g.seasonId, r.g.leagueId, r.g.episode, { [r.q.id]: Object.keys(v).length ? v : null });
      after(g, r.g.seasonId, r.g.episode);
      void client.invalidateQueries({ queryKey: ["new-design", "my-sports-games"] });
      const q = g.questions.find((x) => x.id === r.q!.id) ?? r.q;
      const now = valueOf(q);
      const left = (q.games ?? []).filter((x) => !x.started && !x.called);
      const n = left.filter((x) => hasPick(now[x.id])).length;
      return side === null ? `Pick taken back · ${n} of ${left.length} picked` : `Picked · ${n} of ${left.length} in ${nameOf(event)}`;
    } finally {
      going.current = false;
    }
  };
  const pickersOf = (event: string) => {
    const r = readOf(event);
    return r?.q ? pickersIn(r.q.people, event) : new Map<string, Picker[]>();
  };
  return { sheetOf, pickOf, pick, hrefOf, pickersOf };
}
