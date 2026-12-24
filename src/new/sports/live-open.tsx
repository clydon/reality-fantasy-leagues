"use client";

import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { useEpisodeGames } from "../data";
import { later, type Wait } from "../later";
import { LaterLayer } from "../ui/later-failed";
import { Layer } from "../ui/live-layer";
import { usePushedPage } from "../ui/page";

// The way into a sport's live view (live-view.tsx), which isn't sent with every page (../later.tsx): what opens it, and where it's shown.

const noop = () => () => {};

const SportLive = later("sport-live", () => import("./live-view").then((m) => m.SportLive), LiveWaiting);
function LiveWaiting({ onClose, wait }: { onClose: () => void; wait: Wait }) {
  return <LaterLayer label="Live" what="the live view" onClose={onClose} wait={wait} />;
}

/** Opening a game's live view from anywhere (over the page you're on; Back closes it). */
export function useOpenSportLive() {
  const page = usePushedPage("live", ["league", "event", "go"]);
  // `live`: straight in, live, when you've no clock of yours on it yet (a call to answer now: BACKLOG 308); never for a held score.
  return (league: string, event: string, o: { live?: boolean } = {}) => page.showWith({ league, event, ...(o.live ? { go: "live" } : {}) });
}

/** The live view, over any page while `?page=live&league=&event=` (mounted once, in the app's frame beside SportsSheets). */
export function SportLivePage() {
  const page = usePushedPage("live", ["league", "event", "go"]);
  const params = useSearchParams();
  const league = params.get("league");
  const event = params.get("event");
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted || !page.open || !league || !event) return null;
  return createPortal(<SportLive key={`${league}:${event}`} league={league} event={event} goLive={params.get("go") === "live"} onClose={page.close} />, document.body);
}

/**
 * A sports season's Watch along (its Tonight's card and rows open the show's watch along, show/watch-along.tsx, which hands a sport
 * here): the episode's game, live. A league's slate is several games: the one that started last, else the first to start.
 */
export function SportLiveForEpisode({ seasonId, episode, onClose }: { seasonId: string; episode: number; onClose: () => void }) {
  const games = useEpisodeGames(seasonId, episode).data?.games;
  const [now] = useState(() => Date.now());
  if (!games) {
    return (
      <Layer label="Live">
        <div aria-busy className="m-4 h-40 animate-pulse rounded-[12px] bg-card" />
      </Layer>
    );
  }
  const begun = games.filter((g) => g.startsAt && Date.parse(g.startsAt) <= now);
  const g = begun[begun.length - 1] ?? games[0];
  if (!g) {
    return (
      <Layer label="Live">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-row text-muted-foreground">No game to watch along with here.</p>
          <button type="button" onClick={onClose} className="h-11 rounded-[4px] px-4 font-bold outline-1 -outline-offset-1 outline-border">
            Back
          </button>
        </div>
      </Layer>
    );
  }
  return <SportLive key={`${g.league}:${g.event}`} league={g.league} event={g.event} onClose={onClose} />;
}
