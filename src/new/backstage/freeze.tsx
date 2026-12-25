"use client";

// Freeze for the season: nobody new comes in, and no setting or points change, in every game somebody runs on the show, till it's unfrozen. It's the season's, so its one switch is with the
// season's own rules (rules.tsx) and never on one game's page, which only says that it's frozen; a sport has no such page, so it's at the foot of Games you run.
import { Snowflake } from "lucide-react";
import { backstage, gameAdmin } from "../data";
import { paths } from "../routes";
import { RowBox, Rows, ToggleRow } from "../settings/rows";
import { failWords } from "../ui/busy";
import { toast } from "../ui/toast";

/** The page its switch is on. */
export const freezePath = (seasonId: string, sport: boolean) => (sport ? paths.backstage(seasonId) : paths.backstage(seasonId, "rules"));

/** `n`: how many games it freezes, all of them they run. */
export function FreezeRow({ seasonId, couchId, n, frozen, after }: { seasonId: string; couchId: string; n: number; frozen: boolean; after: () => Promise<unknown> }) {
  const which = n > 1 ? `all ${n} of your games here` : "your game here";
  const undo = (batch: string) => async () => {
    try {
      await backstage.undo(seasonId, couchId, batch);
      await after();
      toast("Undone");
    } catch (e) {
      toast.quiet(failWords(e));
    }
  };
  const freeze = async (on: boolean) => {
    try {
      const { batch } = await gameAdmin.lockDown(seasonId, couchId, on);
      await after();
      toast(on ? `Frozen: ${which}` : `Open again: ${which}`, batch ? { undo: undo(batch) } : undefined);
    } catch (e) {
      toast.quiet(failWords(e));
    }
  };
  return (
    <Rows data="freeze">
      <RowBox>
        <ToggleRow data="freeze" icon={Snowflake} title={frozen ? "Frozen for the season" : "Freeze for the season"} line={n > 1 ? `All ${n} of your games here` : undefined} on={frozen} waits onChange={freeze} />
      </RowBox>
    </Rows>
  );
}
