"use client";

// Somebody's card as it was before an episode, for whoever's picking on that one in a lobby (docs/PLAN-lobbies.md): the same card, from the same reads, stopped at the episode before, whoever's looking and however far
// they've got themselves. It goes nowhere: their own pages of the show may be further on, or they may have none.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { LobbyFaces } from "@/lib/server/lobby-form";
import { FaceCardSheet, type Choose } from "./card";
import type { AthleteWho } from "./face";
import { castCard } from "./model";

export interface AsOf {
  /** The episode it's before. */
  episode: number;
  words: { episode: string; ep: string };
}
export function AsOfFace({ seasonId, who, asOf, choose, open, onOpenChange }: { seasonId: string; who: AthleteWho; asOf: AsOf; choose?: Choose; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data, isError } = useQuery({
    queryKey: ["lobbies", "faces", seasonId, asOf.episode],
    queryFn: async () => {
      const r = await fetch(`/api/lobbies/faces?season=${seasonId}&episode=${asOf.episode}`);
      if (!r.ok) throw new Error(`It didn’t answer (${r.status})`);
      return (await r.json()) as LobbyFaces;
    },
    staleTime: 300_000,
    retry: 1,
  });
  const card = useMemo(() => (data ? castCard({ stats: data.stats, every: data.every, games: [], name: who.name, words: asOf.words }) : null), [data, who.name, asOf.words]);
  const empty = isError ? "Couldn’t load them. Check your connection, then try again." : data && !card ? "Nothing recorded for them yet." : undefined;
  return <FaceCardSheet card={card} who={{ called: who.name.split(" ")[0], name: who.name, photos: [who.photo ?? null] }} choose={choose} empty={empty} open={open} onOpenChange={onOpenChange} />;
}
