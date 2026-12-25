"use client";

import { useState } from "react";
import { gameAdmin, type OutPreview } from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { HoldSheet } from "../ui/guards";
import { toast } from "../ui/toast";

/**
 * Leaving one game, from its ⋯ and from its settings: what the row does (it asks what leaving would do), and the sheet that's held (tier 3: hard to undo; never as the last to run it).
 * `couchId`: null, out of a game they're a guest in, who's nothing else on the show to go back to. `picks`: a game of answers, which go with them. `after`: once they're out.
 */
export function useLeave({ seasonId, couchId, leagueId, name, picks = false, after }: { seasonId: string; couchId: string | null; leagueId: string; name: string; picks?: boolean; after?: () => unknown }) {
  const nav = useNav();
  const [out, setOut] = useState<OutPreview | false>(false);
  return {
    ask: async () => setOut(await gameAdmin.leave(seasonId, couchId, true, leagueId)),
    sheet: (
      <HoldSheet
        open={out !== false}
        onOpenChange={(o) => !o && setOut(false)}
        title={`Leave ${name}?`}
        consequence={out ? `You leave ${name}. ${out.drafted ? "Your team and points stay in the standings, but nobody plays it." : picks ? "Your picks go with you." : "Nothing's been drafted yet, so your seat just goes."} ${couchId ? "Your other games here and the couch stay. " : ""}Whoever runs it can bring you back.` : null}
        problem={out ? out.problem : null}
        cta="leave"
        onConfirm={async () => {
          await gameAdmin.leave(seasonId, couchId, false, leagueId);
          await after?.();
          toast(`You've left ${name}`);
          nav.push(couchId ? paths.show(seasonId, "games") : paths.home);
        }}
      />
    ),
  };
}
