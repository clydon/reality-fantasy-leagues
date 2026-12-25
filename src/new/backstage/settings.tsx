"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Archive, RotateCcw, Trash2 } from "lucide-react";
import { backstage, gamesApi, useEndGames, type DeletePreview, type EndGame } from "../data";
import { Ask } from "../settings/controls";
import { ActionRow, RowBox, Rows, Under, UnderRows, ValueRow } from "../settings/rows";
import { HoldSheet } from "../ui/guards";
import { toast } from "../ui/toast";

// What the pages for whoever runs a game share: everything read again after a write; and putting a game away, which asks and has Undo, or deleting it, held and restorable for 30 days from
// Recent changes (step 10 part 2b).

export function useAfter() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ["new-design"] });
}

// ---------- away with a game (step 10 part 2b) ----------

type Away = Pick<EndGame, "leagueId" | "name" | "archived"> & { gameName?: string };
function useAway(seasonId: string, couchId: string, after: () => Promise<unknown>) {
  return {
    archive: async (g: Away) => {
      const r = await gamesApi.archive(seasonId, couchId, g.leagueId);
      await after();
      toast(`${g.name || g.gameName} put away. It stays in Who’s won`, {
        undo: async () => {
          try {
            await backstage.undo(seasonId, couchId, r.batch);
            await after();
            toast("Undone");
          } catch (e) {
            toast.quiet((e as Error).message);
          }
        },
      });
    },
    unarchive: async (g: Away) => {
      try {
        await gamesApi.unarchive(seasonId, couchId, g.leagueId);
        await after();
        toast(`${g.name || g.gameName} is back: it scores again`);
      } catch (e) {
        toast.quiet((e as Error).message);
      }
    },
  };
}

/** A game's own way out, last on its settings, for whoever runs it: put it away (it asks where it stands, and has Undo), then delete it, red, behind a hold. */
export function AwayRows({ seasonId, couchId, g, after }: { seasonId: string; couchId: string; g: Away; after: () => Promise<unknown> }) {
  const away = useAway(seasonId, couchId, after);
  const [asking, setAsking] = useState(false);
  const [hold, setHold] = useState<DeletePreview | null | false>(false);
  const name = g.name;
  const askDelete = async () => {
    setHold(null);
    try {
      setHold(await gamesApi.deletePreview(seasonId, couchId, g.leagueId));
    } catch (e) {
      setHold(false);
      toast.quiet((e as Error).message);
    }
  };
  return (
    <div data-end-games>
      <Rows data="away">
        <RowBox data-end="archive">
          {g.archived ? <ActionRow icon={RotateCcw} title="Bring it back" line="It scores again, with what came in meanwhile" action={() => away.unarchive(g)} /> : <ValueRow icon={Archive} title="Put it away" unfolds={asking} onClick={() => setAsking(!asking)} />}
          {asking && !g.archived && (
            <Under data="archive">
              <Ask
                data="archive"
                title={`Put ${name} away?`}
                line="It stops scoring. It stays in Who’s won, and you can bring it back."
                keep="Keep it going"
                go="Put it away"
                onKeep={() => setAsking(false)}
                action={async () => {
                  await away.archive(g);
                  setAsking(false);
                }}
              />
            </Under>
          )}
        </RowBox>
        <RowBox data-end="delete">
          <ActionRow leave icon={Trash2} title="Delete it for everybody" action={askDelete} />
        </RowBox>
      </Rows>
      <HoldSheet
        open={hold !== false}
        onOpenChange={(o) => !o && setHold(false)}
        title={`Delete ${name}?`}
        consequence={hold ? hold.consequence : null}
        cta="delete"
        alt={
          !g.archived
            ? {
                label: "Put it away instead",
                line: "It keeps its place in Who’s won, and just stops scoring.",
                onClick: () => {
                  setHold(false);
                  void away.archive(g).catch((e) => toast.quiet((e as Error).message));
                },
              }
            : undefined
        }
        onConfirm={async () => {
          if (!hold) return;
          await gamesApi.delete(seasonId, couchId, hold.leagueId);
          await after();
          toast("Deleted. You can restore it from Recent changes for 30 days");
        }}
      />
    </div>
  );
}

/** Games you run's last row: the ones you've put away, shut under how many, each a tap from coming back. */
export function PutAway({ seasonId, couchId }: { seasonId: string; couchId: string }) {
  const mine = (useEndGames(seasonId, couchId).data?.games ?? []).filter((g) => g.yours && g.archived);
  const away = useAway(seasonId, couchId, useAfter());
  const [open, setOpen] = useState(false);
  if (!mine.length) return null;
  return (
    <Rows data="put-away">
      <RowBox data-end-games="">
        <ValueRow data="put-away" icon={Archive} title="Put away" value={`${mine.length} ${mine.length === 1 ? "game" : "games"}`} unfolds={open} onClick={() => setOpen(!open)} />
        {open && (
          <UnderRows>
            {mine.map((g) => (
              <RowBox key={g.leagueId} data-end-game={g.leagueId}>
                <ActionRow title={g.name || g.gameName} line={g.name && g.name !== g.gameName ? g.gameName : undefined} cta="Bring back" action={() => away.unarchive(g)} />
              </RowBox>
            ))}
          </UnderRows>
        )}
      </RowBox>
    </Rows>
  );
}
