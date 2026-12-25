"use client";

// A game's settings on the phone: the read, what's been tapped on it and isn't in yet, and what happens once it is (saving.ts). `b` is the game as whoever's looking should see it: what the
// server last said with their own taps on it.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { backstage, boardKey, gameAdmin, useGameBoard, type GameBoard } from "../data";
import { lastOfEach } from "@/lib/game/game-taps";
import { failWords } from "../ui/busy";
import { toast } from "../ui/toast";
import { makeSaver } from "./saving";

/** That it couldn't be saved, and why where there's anything to say of it: the server's own words, or that there's no connection. */
const unsaved = (e: unknown) => {
  const why = failWords(e, "");
  return !why || /^Couldn.t save/.test(why) ? "Didn’t save. Try again" : /^No connection/.test(why) ? "Didn’t save: no connection" : `Didn’t save. ${why}`;
};

/** Everything on the phone that says something of this game, once something in it is different: what isn't this page's is out of date, and asked for again once somebody's looking at it (not
 *  while this page is over it). `after`: this page read again too, after a write that isn't a tap on it (a role, a bot, its name). */
const rereads = (client: QueryClient, key: readonly unknown[]) => {
  const stale = () => client.invalidateQueries({ queryKey: ["new-design"], refetchType: "none", predicate: (x) => x.queryKey[1] !== key[1] });
  return { stale, after: async () => { void stale(); await client.refetchQueries({ queryKey: key }); } };
};
export function useAfterBoard(seasonId: string, couchId: string | null, leagueId: string | null) {
  const client = useQueryClient();
  return useCallback(() => rereads(client, boardKey(seasonId, couchId, leagueId)).after(), [client, seasonId, couchId, leagueId]);
}

export function useBoard(seasonId: string, couchId: string, leagueId: string) {
  const client = useQueryClient();
  const q = useGameBoard(seasonId, couchId, leagueId);
  const [{ saver, after, undo }] = useState(() => {
    const key = boardKey(seasonId, couchId, leagueId);
    const { stale, after } = rereads(client, key);
    const undo = (batch: string | null | undefined) =>
      batch
        ? {
            undo: () =>
              void backstage
                .undo(seasonId, couchId, batch)
                .then(after)
                .then(() => toast("Undone"))
                .catch((e: unknown) => toast.quiet(failWords(e))),
          }
        : undefined;
    const saver = makeSaver<GameBoard>({
      send: (taps, batch, last) => gameAdmin.board(seasonId, couchId, leagueId, taps, batch, last),
      landed: async (board) => {
        void stale();
        client.setQueryData(key, board);
        await new Promise((ok) => setTimeout(ok, 0));
      },
      saved: (batch) => toast("Saved", undo(batch)),
      wrong: (why) => toast.quiet(why),
      newBatch: () => crypto.randomUUID(),
      why: unsaved,
    });
    return { saver, after, undo };
  });
  useEffect(() => {
    const hidden = () => document.visibilityState === "hidden" && saver.leave();
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", saver.leave);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", saver.leave);
      saver.shut();
      // The game under this page, and whatever else is on the screen, says what's so again.
      void client.refetchQueries({ queryKey: ["new-design"], type: "active", stale: true });
    };
  }, [saver, client]);
  const saving = useSyncExternalStore(saver.listen, saver.now, saver.now);
  // (As the server makes it: only the last tap on each thing.)
  const b = useMemo(() => (q.data ? (lastOfEach(saving.waiting, (e) => e.t).reduce((x, e) => e.to(x) as GameBoard, q.data) as GameBoard) : undefined), [q.data, saving.waiting]);
  return { q, b, saver, failed: saving.failed, after, undo };
}
export type BoardOf = ReturnType<typeof useBoard>;
