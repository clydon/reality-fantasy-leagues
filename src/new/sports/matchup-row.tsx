"use client";

import { useMemo, useState } from "react";
import type { MatchupPick } from "../data";
import { SlateRow } from "./slate";
import { useListedGames, type Picker } from "./week-picks";

// Matchups to find a game by (the redesign's piece 3, docs/design-round/piece3-shape.md: one matchup form wherever a game is offered):
// piece 2's slate row, bare (no record, network or line: a row to find, not to study), the whole row opening the matchup, the couch
// band showing who picked which side. Play's Join in, the team pane's Next game and search's team card draw it. One read for the list
// (the week's listing: colours and short names); until it's in, each row's place holds a wordless plate (the slow filmstrip's rule).

export interface FindMatchup {
  league: string;
  event: string;
  startsAt: string | null;
  /** Away, then home. */
  sides: { id: string; name: string }[];
  picks: MatchupPick[];
}

export function MatchupRows({ items, onOpen, show = 3, data = "find" }: { items: FindMatchup[]; onOpen: (m: FindMatchup) => void; show?: number; data?: string }) {
  const [all, setAll] = useState(false);
  const qs = useMemo(
    () => items.map((m) => ({ id: m.event, league: m.league, name: null, startsAt: m.startsAt, started: false, sides: m.sides.map((x) => ({ id: x.id, name: x.name, photo: null })), line: null, called: null })),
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
            <SlateRow g={qs[i] as never} w={w} pick={null} pickers={pickers} canPick={false} started={false} held={false} result={null} chance={null} onPick={() => undefined} onOpen={() => onOpen(m)} bare />
          </div>
        );
      })}
      {rest > 0 && (
        <button type="button" data-find-more onClick={() => setAll(true)} className="nd-press flex min-h-11 items-center text-[14px] font-semibold text-muted-foreground">
          {rest} more {rest === 1 ? "matchup" : "matchups"}
        </button>
      )}
    </div>
  );
}
