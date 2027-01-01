"use client";

import { useRef, useState } from "react";
import { sportsApi, useAfterReveal, useHome, useCurrentCouch, wizardApi } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { toast } from "../ui/toast";
import { doneAndTells } from "@/lib/who-hears";

// Starting a sport's game (docs/PLAN-start-a-game-gpt.md U1's sports slice; src/lib/server/sports/start.ts), as the wizard's Start
// it does (start-wizard.tsx): the couch hears after a 10-second Undo, said in the toast; then the game's own page. Play the next game
// is this with Pick'em on one game.

export type SportStartAsk = Omit<Parameters<typeof sportsApi.start>[1], "tell"> & { tell?: boolean };

export function useStartSport() {
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const refresh = useAfterReveal();
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  // One start at a time: a second tap while one is on its way would start a second game (the user, 2026-12-03: five Pick'ems from
  // five taps on a tile that showed nothing while it started).
  const going = useRef(false);
  const start = async (ask: SportStartAsk, after?: () => void) => {
    if (!couch) return toast.quiet("Start or join a couch first: a game is played on one");
    if (going.current) return;
    going.current = true;
    setBusy(true);
    // Said at once, and again if it's slow, so a start on its way never looks stalled; the next toast says how it went.
    toast.working("Starting your game…");
    const slow = setTimeout(() => toast.working("Still starting your game…"), 6000);
    try {
      const r = await sportsApi.start(couch.id, { tell: true, ...ask });
      // To the game at once; everything else reads again behind it (home alone took 6 to 9 seconds on production, 2026-12-03, and
      // the page waited for it before moving).
      void refresh();
      after?.();
      // BACKLOG 344: the couch has this game already (a tap, a reload, a tap): nothing started, it opens; a second is one tap.
      if (r.already) {
        toast(`${r.name} is on your couch already`, { label: "Start another", undo: () => void start({ ...ask, another: true }, after) });
        nav.push(paths.gamePage(r.seasonId, r.leagueId));
        return;
      }
      toast(doneAndTells(`${r.name} on ${r.game ?? r.season} started`, r.tells ?? [], r.holdMs), {
        ms: r.holdMs,
        undo: () => {
          wizardApi.undo(r.seasonId, couch.id, r.leagueId).then(
            async () => {
              await refresh();
              toast(`Not started${r.told ? ": nobody was told" : ""}`);
            },
            (e: Error) => toast.quiet(e.message)
          );
        },
      });
      nav.push(paths.gamePage(r.seasonId, r.leagueId));
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      clearTimeout(slow);
      going.current = false;
      setBusy(false);
    }
  };
  return { start, busy, couch };
}
