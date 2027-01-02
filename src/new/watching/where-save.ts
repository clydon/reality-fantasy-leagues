"use client";

import { epName, isOneNight, type GameLabel } from "@/lib/game/show-words";
import { useAfterWatching, watching } from "../data";
import { toast } from "../ui/toast";

/** "Through Ep 4 on Survivor 51", "The Amazing Race 38 added to your shows" (one name for the mark: settings Round 2's PFD R4). */
function savedLine(label: string, following: boolean, seen: number, ep = "Ep", names?: Record<number, GameLabel> | null) {
  if (!following) return `${label} added to your shows`;
  if (isOneNight({ episode: ep })) return `${seen ? "You’ve" : "You haven’t"} seen ${label}`;
  return seen ? `Through ${epName({ episode: ep, ep, names }, seen, "short")} on ${label}` : `Not started on ${label}`;
}

/** Saves where you are in a season, following it if you weren't: true once it's in, with Undo in the toast. Only where you are: what happens as new
 *  episodes air is the show's settings page's (settings Round 2, C14). Undo puts the mark back where it was (moving it back reveals nothing). */
export function useSaveWhere() {
  const refresh = useAfterWatching();
  return async (t: { seasonId: string; label: string; following: boolean; seen: number; epWord?: string; names?: Record<number, GameLabel> | null }, seen: number, priv = false): Promise<boolean> => {
    try {
      const was = t.seen;
      await watching.follow(t.seasonId, { following: true, seenThrough: seen, ...(priv ? { private: true } : {}) });
      await refresh();
      toast(savedLine(t.label, t.following, seen, t.epWord, t.names), {
        undo: t.following
          ? async () => {
              try {
                await watching.follow(t.seasonId, { seenThrough: was });
                await refresh();
              } catch (e) {
                toast.quiet((e as Error).message);
              }
            }
          : undefined,
      });
      return true;
    } catch (e) {
      toast.quiet((e as Error).message);
      return false;
    }
  };
}
