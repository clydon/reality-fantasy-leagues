"use client";

// A show's named scorings, from a game's settings (board/worth.tsx draws them): the Scoring page's own sets, read and saved its way (data.ts usePointsSets, show/save-points.ts). One that's
// tapped is tried where it's drawn, on the block and in its sheet, and saved once when the sheet's shut: every episode's counted again by it and everybody's told, so never at each tap.
import { useMemo, useState } from "react";
import { SET_NAMES, withSet } from "@/lib/game/board-points";
import type { BoardFacts, BoardPoints } from "@/lib/game/game-board";
import { isOpen } from "@/lib/game/game-taps";
import type { SetKey } from "@/lib/game/scoring-worth";
import { usePointsSets, type GameBoard } from "../data";
import { savePoints } from "../show/save-points";
import { failWords } from "../ui/busy";
import { toast } from "../ui/toast";
import type { PointSets } from "./board/worth";

export function usePoints(g: GameBoard | undefined, { after, onOwn }: { after: () => Promise<unknown>; /** Your own numbers are the Scoring page's to change. */ onOwn: () => void }): { facts: BoardFacts | null; sets: PointSets | null; shut: () => void } {
  const now = g?.facts.points ?? null;
  const can = !!g && !!now?.set && isOpen(g.open, "points");
  // Asked as the page opens for whoever runs it, so the sheet comes up with everything in it.
  const read = usePointsSets(g?.id ?? "", can).data;
  const [tried, setTried] = useState<{ key: SetKey; points: BoardPoints; going: boolean } | null>(null);
  const facts = useMemo(() => (g ? (tried ? { ...g.facts, points: tried.points } : g.facts) : null), [g, tried]);
  if (!g || !can || !now) return { facts, sets: null, shut: () => {} };
  const pick = (key: string) => {
    if (tried?.going) return;
    if (key === now.set) return setTried(null);
    const saved = read?.saved.find((s) => `saved:${s.id}` === key) ?? null;
    if (!saved && key !== "show" && key !== "nominus") return;
    setTried({ key: key as SetKey, points: withSet(now, saved ?? (key as "show" | "nominus"), key as SetKey, saved?.name ?? SET_NAMES[key as "show" | "nominus"], read?.sets.find((x) => x.key === key)?.counts), going: false });
  };
  const shut = () => {
    if (!tried || tried.going) return;
    setTried({ ...tried, going: true });
    void savePoints(g.id, { set: tried.key, points: {} }, { told: g.people.some((p) => !p.you && !p.bot), counted: g.is === "on", after, landed: () => setTried(null) }).catch((e: unknown) => {
      setTried(null);
      toast.quiet(`Didn’t save: ${failWords(e)}`);
    });
  };
  return {
    facts,
    sets: { on: tried?.key ?? now.set ?? null, list: [{ key: "show", name: SET_NAMES.show }, { key: "nominus", name: SET_NAMES.nominus }, ...(read?.saved ?? []).map((s) => ({ key: `saved:${s.id}`, name: s.name }))], pick, own: onOwn },
    shut,
  };
}
