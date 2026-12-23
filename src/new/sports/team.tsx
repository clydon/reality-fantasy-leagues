"use client";

import type { TeamSchedule } from "../data";
import type { TeamGame } from "./parts";

// A team's games' parts (the team's page, docs/PLAN-sports-couch.md B2, is src/new/screens/team-page.tsx; it replaced the team's
// sheet): what Start a game on is asked for (StartWhen), a schedule game as a game row's moment, and "vs Cowboys".
// One game's sheet (B4's GameView) became its matchup screen: src/new/sports/matchup/screen.tsx (the general redesign's piece 1).

export type StartWhen =
  | { kind: "next" }
  | { kind: "season" }
  | { kind: "games"; games: string[] }
  | { kind: "meetings"; against: string };

type Game = TeamSchedule["games"][number];
export const asRow = (g: Game, league: string): TeamGame => ({
  id: g.id,
  league,
  at: g.at,
  state: g.state,
  final: g.final,
  called: g.calledOff ? "postponed" : null,
  home: g.home,
  opponent: g.opponent,
  score: g.score,
  result: g.result,
  note: g.note,
});

/** "vs Cowboys", "at Cowboys". */
export const versus = (g: Pick<Game, "home" | "opponent">) => `${g.home === false ? "at" : "vs"} ${g.opponent?.short ?? "To be decided"}`;
