"use client";

import { Crown, type LucideIcon } from "lucide-react";
import { someNamed } from "@/lib/game/people-named";
import { called, doorLine, doorOf, meIn } from "@/lib/game/whos-won-words";
import { nobodyScored, winnersOf, winsIn, type Won } from "@/lib/game/whos-won";
import { useSeasonArchive, type CouchHub, type GameView } from "../data";
import { useMeMaybe } from "../session";
import { Rows, ValueRow } from "../settings/rows";

// What Who's won says on the screens it opens from (page.tsx is the page): the same numbers, by the same rule, and light, since these are on every page.
// (`won` is missing only from a server a release back: one taken back while somebody has the app open. Then these say nothing, and Home stands.)

/** Who's won the most, and of how many, for a row that opens it: "Riley, 4 of 7". */
export const wonDoor = (hub: CouchHub | undefined, me: string): string | null => (hub?.won ? doorOf(hub.won, meIn(hub.won, me)) : null);
/** And as a sentence: "Riley has won the most, 4 of 7". */
export const wonSentence = (hub: CouchHub | undefined, me: string): string | null => (hub?.won ? doorLine(hub.won, meIn(hub.won, me)) : null);
/** Whether a couch has finished a game together: its rows say nothing till then. */
export const anyWon = (hub: CouchHub | undefined): boolean => !!hub?.won && winsIn(hub.won).total > 0;
/** Somebody's own, for anywhere that says how many they've won. */
export const winsFor = (hub: CouchHub | undefined, id: string) => (hub?.won ? winsIn(hub.won).rows.find((r) => r.id === id) : undefined);

/**
 * How many of a season's games you've won, and of how many, for a line at that season's end (Tonight's, under the final order): this page's own count, from
 * the read a show's Games tab has, so the app never says two. Null till what's here is as far on as you are (`seen`), and with none of yours finished.
 */
export function useSeasonWins(seasonId: string, couchId: string | null, seen: number, on: boolean): { won: number; of: number } | null {
  const me = useMeMaybe();
  const page = useSeasonArchive(seasonId, couchId, on && !!seasonId && !!me).data?.pages[0];
  if (!on || !page?.won || (page.seenThrough !== null && page.seenThrough < seen)) return null;
  const r = winsIn(page.won).rows.find((x) => x.id === me?.id);
  return r ? { won: r.won, of: r.of } : null;
}

/** A row that opens it, and what it says: at the end of the line, or under its name where this phone, at this size of text, has no room for both. Never cut. */
export function WonRow({ said, title, ...row }: { icon: LucideIcon; title: string; said: string | null; data: string; onClick: () => void }) {
  const both = (
    <span className="flex flex-wrap items-baseline justify-between gap-x-2.5">
      <span>{title}</span>
      {said && <span className="text-row font-normal text-muted-foreground">{said}</span>}
    </span>
  );
  return <ValueRow {...row} title={both} />;
}

/**
 * A show's Games tab's way in, once a game here is over: who won here. `won`: your own finished games (the tab's read); `others`: the couch's you're not in,
 * as far as you've seen. Only one-episode games so far: how many of them you won. By name and never a count of everybody's, which the page has.
 */
export function WonHere({ won, others = [], me, onClick }: { won: Won | undefined; others?: GameView[]; me: string; onClick: () => void }) {
  if (!won) return null;
  const i = meIn(won, me);
  const n = new Map<string, number>();
  const add = (name: string) => n.set(name, (n.get(name) ?? 0) + 1);
  for (const g of won.games) for (const x of winnersOf(g)) add(called(won, x, i));
  const theirs = others.filter((g) => g.over && g.table.length > 1 && !(g.from !== null && g.from === (g.to ?? g.last)));
  for (const g of theirs) {
    const rows = g.table.map((r) => ({ name: r.name, place: r.side?.place ?? r.place, scored: !!r.total || !!r.record?.wins || !!r.side?.points }));
    if (!g.coop && !nobodyScored(rows)) for (const r of rows) if (r.place === 1) add(r.name);
  }
  const names = [...n].sort((a, b) => Number(b[0] === "You") - Number(a[0] === "You") || b[1] - a[1]).map(([name]) => name);
  const over = won.games.length + theirs.length;
  const weeks = won.runs.flatMap((r) => r.games);
  if (!over && !weeks.length) return null;
  const value = over ? (names.length ? someNamed(names) : won.games.some((g) => g.together) ? "Played together" : "Nobody") : `You won ${weeks.filter((g) => g.who.includes(i)).length || "none"} of ${weeks.length}`;
  return (
    <section className="mt-[26px] px-4">
      <Rows>
        <WonRow icon={Crown} title={over ? "Who won here" : "Finished games"} said={value} data="won-here" onClick={onClick} />
      </Rows>
    </section>
  );
}
