"use client";

import { useEffect, useState } from "react";
import { Avatar } from "../../ui/bars";

// A friend arriving (docs/design-round/first-card-shape.md, "What moves"): the first time you open a game after somebody joined it, their
// face drops into a line of its own over the game's tabs, once on each phone. Who was here when you last looked is this phone's own note:
// with none (a new phone, storage off) nobody's news.

export interface Seat {
  userId: string;
  name: string;
}

const KEY = (leagueId: string) => `gys_seats:${leagueId}`;

function newcomers(leagueId: string, seats: Seat[]): Seat[] {
  try {
    const was = window.localStorage.getItem(KEY(leagueId));
    window.localStorage.setItem(KEY(leagueId), JSON.stringify(seats.map((s) => s.userId)));
    const known = was ? new Set(JSON.parse(was) as string[]) : null;
    return known ? seats.filter((s) => !known.has(s.userId)) : [];
  } catch {
    return [];
  }
}

export function Arrivals({ leagueId, seats, me }: { leagueId: string; seats: Seat[]; me: string | null }) {
  const [came, setCame] = useState<Seat[]>([]);
  const key = seats.map((s) => s.userId).join(",");
  useEffect(() => {
    const others = seats.filter((s) => s.userId !== me);
    const fresh = newcomers(leagueId, others);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- what this phone last saw is only readable once it's here
    if (fresh.length) setCame((c) => [...c, ...fresh]);
    // The seats by who's in them, not by each read's own list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leagueId, key, me]);
  if (!came.length) return null;
  const names = came.map((c) => c.name);
  const who = names.length === 1 ? `${names[0]}’s in` : names.length === 2 ? `${names[0]} and ${names[1]} are in` : `${names[0]}, ${names[1]} and ${names.length - 2} more are in`;
  return (
    <p data-arrivals={came.length} role="status" className="mx-4 mt-3 flex min-h-[56px] items-center gap-3 rounded-[4px] bg-card px-3 text-body font-bold">
      <span className="flex flex-none gap-1.5">
        {came.slice(0, 4).map((c, i) => (
          <span key={c.userId} className="nd-arrived block" style={{ animationDelay: `${240 + i * 90}ms` }}>
            <Avatar id={c.userId} name={c.name} size={40} />
          </span>
        ))}
      </span>
      {who}
    </p>
  );
}
