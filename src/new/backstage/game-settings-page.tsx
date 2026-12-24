"use client";

import { useSearchParams } from "next/navigation";
import { kindOf } from "@/lib/game/spans";
import { builtName } from "@/lib/sports/game-title";
import { useGameSettings, useMembers } from "../data";
import { later, type Wait } from "../later";
import type { ShowData } from "../screens/show-space";
import { LaterFailed } from "../ui/later-failed";
import { PushedPage, usePushedPage } from "../ui/page";

// Manage this game's page, as it's opened from a game. What's on it (game-settings.tsx) isn't sent with every page (../later.tsx): only whoever runs a
// game opens it.

/** The page that holds one game's settings, pushed over wherever it's opened from (`?page=game-settings&game=<league id>`). */
export function useGameSettingsPage() {
  return usePushedPage("game-settings", ["game", "from", "line"]);
}

const GameSettingsBody = later("game-settings", () => import("./game-settings").then((m) => m.GameSettingsBody), SettingsWaiting);
function SettingsWaiting({ wait }: { wait: Wait }) {
  return <div className="px-4 pt-4">{wait.failed ? <LaterFailed again={wait.again} /> : <div aria-busy className="h-64 animate-pulse rounded-[4px] bg-card" />}</div>;
}

/** One game's settings as a page pushed over the game or Backstage. Its data is Backstage's settings read, asked once it opens. */
export function GameSettingsPage({ seasonId, show }: { seasonId: string; show: ShowData }) {
  const page = useGameSettingsPage();
  const params = useSearchParams();
  const id = params.get("game");
  const couchId = show.couch?.id ?? null;
  const data = useGameSettings(seasonId, couchId, page.open);
  // Who's playing's people asked beside the settings, not after them (lane 6 part 28: they waited for the settings to come back,
  // so the list was still empty at three seconds); the same query its list reads.
  useMembers(seasonId, couchId, page.open);
  const g = data.data?.games.find((x) => x.leagueId === id) ?? null;
  const from = params.get("from");
  // Back to the game says what its page is titled: a sport's built name is its kind ("A draft"; lane 6 part 29: the whole built
  // name crowded "Manage this game" to "MANAGE THI...").
  const back = from === "game" ? (g ? (show.header?.sportsLeague && builtName(g.name) ? kindOf(g.name) : g.name) : "Back") : from === "games" ? "Games you run" : (show.header?.show.name ?? "Back").replace(/^The /, "");
  return (
    <PushedPage open={page.open} onClose={page.close} title="Manage this game" back={back}>
      {!data.data || !couchId ? (
        <div aria-busy className="mx-4 mt-4 h-64 animate-pulse rounded-[4px] bg-card" />
      ) : g ? (
        <GameSettingsBody
          key={`${g.leagueId}:${params.get("line") ?? ""}`}
          seasonId={seasonId}
          couchId={couchId}
          show={show}
          g={g}
          line={params.get("line")}
          siblings={(data.data?.games ?? []).filter((x) => !x.span.over && (g.commissioner ? x.commissioner : true)).map((x) => x.name)}
        />
      ) : (
        <p className="px-4 pt-6 text-row text-muted-foreground">Only whoever runs this game manages it.</p>
      )}
    </PushedPage>
  );
}
