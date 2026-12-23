"use client";

import { ChevronRight } from "lucide-react";
import type { JoinGame, TeamSchedule } from "../data";
import { Avatar } from "../ui/bars";
import { joinable } from "../couch/join-game";
import type { TeamGame } from "./parts";
import { kindOf } from "@/lib/game/spans";

// A team's games' parts (the team's page, docs/PLAN-sports-couch.md B2, is src/new/screens/team-page.tsx; it replaced the team's
// sheet): what Start a game on is asked for (StartWhen), a schedule game as a game row's moment, "vs Cowboys", and a couch game's row.
// One game's sheet (B4's GameView) became its matchup screen: src/new/sports/matchup/screen.tsx (the general redesign's piece 1).

export type StartWhen =
  | { kind: "next" }
  | { kind: "season" }
  | { kind: "games"; games: string[] }
  | { kind: "meetings"; against: string };

export interface TeamRef {
  league: string;
  team: string;
}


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

/** A couch game by its maker ("Riley's Pick'em"), not the engine's name for it ("Pick'em · Game 12"). */
export function couchName(c: JoinGame): string {
  // A rivalry's or a fan's call is named by its people already ("Riley vs Andrew", "Andrew's call").
  if (c.picked) return c.name.replace(/\s*·\s*(Game|Week|Episode)\s*\d+.*$/i, "");
  // Its kind alone ("Pick'em", "Over/under · 2nd half"): this game's sheet already says which game (decisions.md 2026-11-30).
  const kind = kindOf((c.gameName || c.name).replace(/\s*·\s*(Game|Week|Episode)\s*\d+.*$/i, ""));
  return c.runners[0] ? `${c.runners[0]}'s ${kind}` : kind;
}

/** A couch game that covers this game: its name, who's in, and its action (Join, Open, or Full). */
export function CouchGameRow({ c, started, spans, move, joinBelow, onOpen, onJoin }: { c: JoinGame; started: boolean; spans: boolean; move: string | null; joinBelow: boolean; onOpen: () => void; onJoin: () => void }) {
  const playing = !!c.you?.playing;
  const names = c.faces.map((f) => f.name);
  const who = names.length ? `${names.slice(0, 2).join(", ")}${names.length > 2 ? ` +${names.length - 2}` : ""} · ${c.players} in` : `${c.players} in`;
  // A rivalry's or a call's game is joined by picking on This week's card (C1, C2): its words say what you'd do there.
  const join = c.picked === "call" ? "Back or fade" : c.picked === "rivalry" ? "Pick a side" : "Join";
  const action = playing ? (move ? <span className="font-semibold text-chyron-line">{move}</span> : "Open") : !started && (joinable(c) || !!c.picked) && !joinBelow ? join : null;
  return (
    <button
      type="button"
      data-couch-game={c.leagueId}
      onClick={playing ? onOpen : !started && joinable(c) ? onJoin : onOpen}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      <span className="flex flex-none -space-x-1.5">
        {c.faces.slice(0, 3).map((f) => (
          <Avatar key={f.userId} id={f.userId} name={f.name} size={24} />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-row font-semibold">{couchName(c)}</span>
        <span className="mt-[3px] block truncate text-detail text-muted-foreground">
          {playing ? "You're in" : who}
          {spans ? " · this game counts in it" : ""}
        </span>
      </span>
      {action && <span className="flex flex-none items-center gap-0.5 text-body-small font-bold">{action}<ChevronRight className="size-4 text-muted-foreground" aria-hidden /></span>}
    </button>
  );
}
