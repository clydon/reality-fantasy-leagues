"use client";

import { useSearchParams } from "next/navigation";
import { kindOf } from "@/lib/game/spans";
import { builtName, sportsTitle } from "@/lib/sports/game-title";
import { seasonTail } from "@/lib/game/season-name.js";
import { DidntLoad } from "../couch/people-table";
import { useGameSettings, useMembers } from "../data";
import { later, type Wait } from "../later";
import type { ShowData } from "../screens/show-space";
import { LaterWait } from "../ui/later-failed";
import { PushedPage, usePushedPage } from "../ui/page";
import { ShowArt } from "../ui/show-bar";

// Manage this game's page, as it's opened from a game. What's on it (game-settings.tsx) isn't sent with every page (../later.tsx): only whoever runs a
// game opens it.

/** The page that holds one game's settings, pushed over wherever it's opened from (`?page=game-settings&game=<league id>`). */
export function useGameSettingsPage() {
  return usePushedPage("game-settings", ["game", "from", "line"]);
}

const GameSettingsBody = later("game-settings", () => import("./game-settings").then((m) => m.GameSettingsBody), SettingsWaiting);
function SettingsWaiting({ wait }: { wait: Wait }) {
  return (
    <div className="px-4 pt-4">
      <LaterWait wait={wait} block="h-64 rounded-[4px] bg-card" />
    </div>
  );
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
  // Titled over the show's picture as its Scoring page is (show/scoring-page.tsx), by the game's own name: which one you're changing is what matters here,
  // and the page's own name is under it. A sport's game goes by
  // what it's on ("A draft · Eagles at Jets, NFL Week 12"), never the team season it's filed under (lane 6 part 29).
  const h = show.header;
  const league = h?.sportsLeague ?? null;
  const showName = h ? `${h.show.name.replace(/^The /, "")}${seasonTail(h)}` : "";
  const titled = league && g && h ? sportsTitle({ name: g.name, from: g.span.from, to: g.span.to, names: h.gameNames ?? null, season: h.show.name, league: league.split("/").pop()!.toUpperCase(), ask: null }) : null;
  return (
    <PushedPage
      open={page.open}
      onClose={page.close}
      title="Manage this game"
      back={back}
      head={
        <header className="scp-top !min-h-[150px]">
          <ShowArt seasonId={`manage-${seasonId}`} artUrl={h?.show.backdropUrl ?? h?.show.artUrl ?? null} name={showName} bare className="scp-art" position="right 20%" />
          <h1 tabIndex={-1} className="type-title text-balance outline-none">
            {g ? (titled?.title ?? g.name) : "Manage this game"}
          </h1>
          <p className="scp-of">{g ? ["Manage this game", titled ? titled.kicker : showName].filter(Boolean).join(" · ") : "\u00a0"}</p>
        </header>
      }
    >
      {data.error && !data.data ? (
        <DidntLoad again={() => data.refetch()} />
      ) : !data.data || !couchId ? (
        <div aria-busy className="flex flex-col gap-3.5 px-4 pt-4">
          {[54, 270, 220].map((x) => (
            <div key={x} className="animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" style={{ height: x }} />
          ))}
        </div>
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
