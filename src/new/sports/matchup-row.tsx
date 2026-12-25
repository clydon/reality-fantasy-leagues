"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { useCurrentCouch, useHome, useMatchupCouch, type JoinGame, type MatchupCouchGame, type MatchupPick } from "../data";
import { Faces } from "../ui/bars";
import { playName } from "@/lib/sports/play-name";
import { SlateRow } from "./slate";
import { useListedGames, type Picker } from "./week-picks";

// Matchups to find a game by (the redesign's piece 3, docs/design-round/piece3-shape.md: one matchup form wherever a game is offered):
// piece 2's slate row, bare (no record, network or line: a row to find, not to study), the whole row opening the matchup, the couch
// band showing who picked which side. Play's Join in, the team pane's Next game and search's team card draw it; a team's page its last game too, with its score. One read for the list
// (the week's listing: colours and short names); until it's in, each row's place holds a wordless plate (the slow filmstrip's rule).
// And a longer game's row (Play's long rows: its name by what you do, faces and "N playing"), which the team pane draws too.

export interface FindMatchup {
  league: string;
  event: string;
  startsAt: string | null;
  /** Away, then home. */
  sides: { id: string; name: string }[];
  picks: MatchupPick[];
  /** Under way (the team pane's On now): the bug says the clock, or Held where the score is held for you (`held`). */
  started?: boolean;
  held?: boolean;
  /** Over, and yours to see: the side that won, or "void" for a tie. */
  result?: string | null;
  /** A sheet of yours asks who wins it and you haven't said. */
  todo?: boolean;
}

export function MatchupRows({ items, onOpen, show = 3, data = "find" }: { items: FindMatchup[]; onOpen: (m: FindMatchup) => void; show?: number; data?: string }) {
  const [all, setAll] = useState(false);
  const qs = useMemo(
    () => items.map((m) => ({ id: m.event, league: m.league, name: null, startsAt: m.startsAt, started: !!m.started, sides: m.sides.map((x) => ({ id: x.id, name: x.name, photo: null })), line: null, called: null })),
    [items]
  );
  const listed = useListedGames(qs);
  const shown = all ? items : items.slice(0, show);
  const rest = items.length - shown.length;
  return (
    <div data-find-matchups={data} className="flex flex-col gap-1.5">
      {shown.map((m) => {
        const i = items.indexOf(m);
        const w = listed.get(m.event) ?? null;
        if (!w) return <span key={m.event} aria-hidden className="block h-[100px] animate-pulse rounded-[2px] bg-secondary" />;
        const pickers = new Map<string, Picker[]>();
        for (const p of m.picks) pickers.set(p.side, [...(pickers.get(p.side) ?? []), { id: p.userId ?? p.name, name: p.you ? "You" : p.name, you: p.you }]);
        return (
          <div key={m.event} data-find-matchup={m.event} className="overflow-hidden rounded-[2px]">
            <SlateRow g={qs[i] as never} w={w} pick={null} pickers={pickers} canPick={false} started={!!m.started} held={!!m.held} result={m.held ? null : (m.result ?? null)} chance={null} onPick={() => undefined} onOpen={() => onOpen(m)} bare todo={m.todo} />
          </div>
        );
      })}
      {rest > 0 && (
        <button type="button" data-find-more onClick={() => setAll(true)} className="nd-press flex min-h-11 items-center text-body-small font-semibold text-muted-foreground">
          {rest} more {rest === 1 ? "matchup" : "matchups"}
        </button>
      )}
    </div>
  );
}

/** A team's game as a matchup, away then home: the team and its opponent by their short names, its kickoff. */
export function teamGameMatchup(
  league: string,
  team: { id: string; short: string },
  g: { id: string; at: string | null; home: boolean | null; opponent: { id: string; short: string } | null },
  picks: MatchupPick[],
  o: { started?: boolean; held?: boolean; result?: string | null; todo?: boolean } = {}
): FindMatchup {
  const us = { id: team.id, name: team.short };
  const them = { id: g.opponent?.id ?? "", name: g.opponent?.short ?? "TBD" };
  return { league, event: g.id, startsAt: g.at, sides: g.home === false ? [us, them] : [them, us], picks, ...o };
}

/**
 * The couch on one game (one read: matchup-couch.ts), for a row that offers it: who picked which side in its Who wins (a call's, else a
 * rivalry's: public as made), and every couch game it counts in. `ready`: false while it reads (the row holds a wordless plate, never
 * "No picks yet" as a guess); true at once for someone on no couch (no read).
 */
export function useWhoWins(league: string | null, event: string | null): { ready: boolean; picks: MatchupPick[]; games: MatchupCouchGame[] } {
  const couch = useCurrentCouch(useHome().data);
  const q = useMatchupCouch(couch?.id ?? null, league, event);
  return useMemo(() => {
    const games = q.data?.games ?? [];
    const who = games.find((x) => x.kind === "call") ?? games.find((x) => x.kind === "rivalry") ?? null;
    return { ready: !couch || !event || !q.isLoading, picks: who?.picks ?? [], games };
  }, [couch, event, q.isLoading, q.data]);
}

/** Who's playing a game you could join: their faces, "4 playing", and "ask first" where it asks (or "asked" while yours waits). */
export function PlayingLine({ g }: { g: JoinGame }) {
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-detail text-muted-foreground">
      {g.faces.length > 0 && <Faces marks={g.faces.map((f) => ({ userId: f.userId, name: f.name }))} size={20} max={3} />}
      <span className="truncate">
        {g.players} playing{g.you?.asked ? " · asked" : g.mode === "ask" && !g.you?.playing ? " · ask to join" : ""}
      </span>
    </span>
  );
}

/** A longer game's row (Play's long rows): its art, its name by what you do, who's playing (or `under`: your pick, in one you're in),
 *  a chevron. It opens; it never picks or joins. */
export function PlayGameRow({ g, onClick, start, under }: { g: JoinGame; onClick: () => void; start?: ReactNode; under?: ReactNode }) {
  return (
    <button type="button" data-play-game={g.leagueId} onClick={onClick} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0">
      {start}
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold">{playName(g)}</b>
        {under ?? <PlayingLine g={g} />}
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}
