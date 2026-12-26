"use client";

// What counts in a sport's game scored by what players do: fantasy points, or one thing alone (most touchdowns, most yards); and a captain. For Points' sheet, on a game being set up or one
// that's going: it's handed the game and hands back what it is then.
import type { Spec } from "@/lib/game/start-gallery/index.js";
import { captainTimes, countsAs, countsBy, countsStats, countsToo, withCaptain, withToo, type CountsBy } from "@/lib/sports/game-ways";
import { statGames } from "@/lib/sports/your-way";
import { sportOf } from "@/lib/sports";
import { Frame, Label, Levers, Picks, Toggle } from "../manage/board/controls";

/** `points`: the fantasy points to go back to: the ones it came with, or the sport's own (lib/game/block-facts.ts fantasyOf). */
export function WhatCounts({ spec, league, points, onSpec }: { spec: Spec; league: string; points: Record<string, number>; onSpec: (s: Spec) => void }) {
  const stats = countsStats(spec, league);
  const captain = captainTimes(spec);
  if (!stats && captain === null) return null;
  const too = countsToo(spec, league);
  const ways: { v: CountsBy; says: string }[] = [{ v: "fantasy", says: "Fantasy points" }, ...statGames(sportOf(league)).map((g) => ({ v: g.id, says: g.label }))];
  return (
    <Levers className="mt-2">
      {stats && (
        <Frame tall data="counts.by">
          <Label>What counts</Label>
          <div className="mt-2.5"><Picks name="What counts" on={countsBy(spec, league)} onPick={(v) => onSpec(countsAs(spec, league, v, points))} options={ways} /></div>
        </Frame>
      )}
      {too && <Toggle data="counts.too" on={too.on} name={too.label} onClick={() => onSpec(withToo(spec, too.key, !too.on))} />}
      {captain !== null && (
        <Frame tall data="captain">
          <Label>A captain</Label>
          <div className="mt-2.5"><Picks name="A captain" on={captain} onPick={(v) => onSpec(withCaptain(spec, v))} options={[{ v: 0, says: "None" }, { v: 1.5, says: "×1.5" }, { v: 2, says: "×2" }]} /></div>
        </Frame>
      )}
    </Levers>
  );
}
