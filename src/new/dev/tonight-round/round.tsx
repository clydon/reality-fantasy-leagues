"use client";

// The Tonight round's mock page (docs/design-round/tonight-r2-*.md): one direction of Tonight, or the Games tab after, on the show's
// real reads, inside the show's own tab bar. ?d=a (Broadcast), b (Cover story), c (The board), d (The season line), games.

import { useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { NavLink } from "../../nav";
import { paths, SHOW_TABS } from "../../routes";
import { TabBar } from "../../ui/show-bar";
import { Broadcast } from "./a-broadcast";
import { Cover } from "./b-cover";
import { Board } from "./c-board";
import { SeasonLine } from "./d-line";
import { GamesAfter } from "./games-tab";
import { useNight } from "./parts";

export function TonightRound({ seasonId }: { seasonId: string }) {
  const d = useSearchParams().get("d") ?? "a";
  const night = useNight(seasonId);
  const { show } = night;
  if (!show.header || !show.known) return <div aria-busy data-round-loading className="h-[70vh] animate-pulse bg-card" />;
  const tabs = show.solo ? SHOW_TABS.filter((t) => t !== "chat") : SHOW_TABS;
  return (
    <div data-round={d} data-stage={night.stage} className="relative min-h-screen pb-28">
      <NavLink href={paths.home} className="nd-press absolute left-2 top-2 z-20 flex h-11 items-center gap-0.5 rounded-[3px] bg-black/35 pl-1.5 pr-3 text-row font-semibold text-white backdrop-blur-sm">
        <ChevronLeft className="size-5" aria-hidden />
        Home
      </NavLink>
      {d === "a" && <Broadcast night={night} />}
      {d === "b" && <Cover night={night} />}
      {d === "c" && <Board night={night} />}
      {d === "d" && <SeasonLine night={night} />}
      {d === "games" && <GamesAfter night={night} />}
      <TabBar
        seasonId={seasonId}
        tabs={tabs}
        current={d === "games" ? "games" : "tonight"}
        badges={{ tonight: show.movesDue + (show.episodes?.reveal ? 1 : 0) }}
        labels={{ episodes: show.words.episodesTab, cast: show.words.peopleTab }}
      />
    </div>
  );
}
