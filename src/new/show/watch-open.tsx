"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { useWatchCard } from "../data";
import { later, type Wait } from "../later";
import { backToLobby, type FromLobby } from "../lobbies/watching";
import { useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { SportLiveForEpisode } from "../sports/live-open";
import { LaterLayer } from "../ui/later-failed";
import { Layer } from "../ui/live-layer";
import { usePushedPage } from "../ui/page";
import { Btn } from "../ui/parts";
import { LookProvider, usePeopleLook } from "./people-look";
import { usePassedStart } from "./seen-already";

// The way into a show's watch along (watch-along.tsx), which isn't sent with every page (../later.tsx): what opens it, and where it's shown.

const WatchAlong = later("watch-along", () => import("./watch-along").then((m) => m.WatchAlong), WatchWaiting);
function WatchWaiting({ onClose, wait }: { onClose: () => void; wait: Wait }) {
  return <LaterLayer what="the watch along" onClose={onClose} wait={wait} />;
}

/** Opening the watch along from inside the show space: your next episode, or `ep`; `make`, with Make a game open once you're
 *  watching (show calls: Tonight's and the Games tab's door; a call needs your point in the episode, which only the live view has). */
export function useOpenWatch() {
  const page = usePushedPage("watch", ["ep", "plan", "make"]);
  return (ep?: number | null, opts: { make?: boolean } = {}) => page.showWith({ ...(ep ? { ep: String(ep) } : {}), ...(opts.make ? { make: "1" } : {}) });
}

/** Opening a planned night's watch along, together (step 13 part 3): over its show when you're in it, else the show with it open. */
export function useOpenTogether() {
  const page = usePushedPage("watch", ["ep", "plan", "make"]);
  const pathname = usePathname();
  const nav = useNav();
  return (p: { seasonId: string; episode: number; id: string }) => {
    if (pathname.startsWith(`/show/${p.seasonId}/`)) page.showWith({ ep: String(p.episode), plan: p.id });
    else nav.push(paths.watch(p.seasonId, p.episode, p.id));
  };
}

// From anywhere else (the hub): paths.watch, the show's Tonight with its watch along open.

const noop = () => () => {};

/** The watch along, over the show space while `?page=watch` (mounted in its frame). */
export function WatchAlongPage({ show }: { show: ShowData }) {
  const page = usePushedPage("watch", ["ep", "plan", "make", "lobby", "only", "go"]);
  const params = useSearchParams();
  const nav = useNav();
  const asked = Number(params.get("ep")) || null;
  const planned = (asked && params.get("plan")) || null;
  const seasonId = show.header?.seasonId ?? null;
  // Come to from a lobby (../lobbies/watching.tsx): that's where it goes back to, and never to the show's own pages under it.
  const from = params.get("lobby");
  const lobby = useMemo<FromLobby | null>(() => (from ? { id: from, only: params.get("only") === "1", go: params.get("go") === "1" } : null), [from, params]);
  const couchId = show.couch?.id ?? null;
  const card = useWatchCard(seasonId, couchId, page.open && !asked);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  // A link to one that's further on than your next (a friend's night, a notification from last week): your next, with its own ways to say you've seen more. Settled as it opens, so finishing it doesn't change which it is.
  const [link, setLink] = useState<{ asked: number; episode: number } | null>(null);
  const next = from || show.seenThrough === null || show.header?.show.kind === "sport" ? Infinity : Math.max(0, show.seenThrough) + 1;
  if (asked === null ? link !== null : show.space && link?.asked !== asked) setLink(asked === null ? null : { asked, episode: Math.min(asked, next) });
  const episode = (asked === null ? card.data?.episode : link?.asked === asked ? link.episode : asked <= next ? asked : null) ?? null;
  // The couch's people each in a colour of their own here (the chat's names and faces), as the game page gives its seats: two whose
  // ids land on one colour get two (PFD's check: Riley and Jordan were one green).
  const look = usePeopleLook((show.couch?.members ?? []).map((m) => ({ id: m.userId, name: m.name })));
  const plan = episode === asked ? planned : null;
  const passed = usePassedStart(seasonId, episode, page.open, page.close);
  if (!mounted || !page.open || !show.header || passed) return null;
  return createPortal(
    episode && show.header.show.kind === "sport" ? (
      // A sport's season: the game itself, live (docs/PLAN-live-view.md slice 1), not a clock beside the TV.
      <SportLiveForEpisode seasonId={show.header.seasonId} episode={episode} onClose={page.close} />
    ) : episode ? (
      <LookProvider look={look}>
        <WatchAlong key={`${seasonId}:${episode}:${plan ?? ""}`} show={show} episode={episode} planId={plan} make={params.get("make") === "1"} lobby={lobby} onClose={lobby && seasonId ? () => nav.replace(backToLobby(lobby, seasonId, episode)) : page.close} />
      </LookProvider>
    ) : (
      <Layer>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          {asked || card.isPending ? (
            <div aria-busy className="h-40 w-full animate-pulse rounded-[4px] bg-card" />
          ) : (
            <>
              <p className="text-row text-muted-foreground">Nothing to watch along here right now: you&rsquo;re caught up and nothing&rsquo;s next on the schedule.</p>
              <Btn onClick={page.close}>Back</Btn>
            </>
          )}
        </div>
      </Layer>
    ),
    document.body
  );
}
