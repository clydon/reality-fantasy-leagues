"use client";

// A show's Episodes header (docs/PLAN-episodes-tab.md): the show's art as on Tonight, the glass bar, the season as the slim strip
// (tonight/strip.tsx: Tonight's own), then the episode the page is on, by its title. An episode you haven't seen has no title here: one
// can give it away. Its frame paints from the first frame on the cached show; the strip and the title hold their places until known.
import type { ReactNode } from "react";
import { called } from "@/lib/game/cast-name.js";
import { episodesOf, isTabOf, type ShowData } from "../../screens/show-space";
import { useFinalLine } from "../../final-words";
import { useCameFrom, useNav } from "../../nav";
import { paths, type ShowTab } from "../../routes";
import { tabLabel } from "../../ui/show-bar";
import { useNow } from "../../ui/bars";
import { aired, type Lab } from "../tonight/data";
import { ArtField, GlassBar } from "../tonight/parts";
import { SeasonStrip } from "../tonight/strip";
import { FixButton } from "./fixing";
import { usePickedEpisode } from "./pick";

/** The episode the tab is on, for the header and the page alike: your last one to begin with, or before you've seen any, the first out. */
export function useEpisodeOn(seasonId: string, show: ShowData, lab: Lab | null): [number, (n: number) => void] {
  const mark = lab?.mark ?? 0;
  const last = Math.max(mark, show.latestAired, show.upNext?.number ?? 0, ...(show.episodes?.episodes ?? []).map((e) => e.number));
  return usePickedEpisode(seasonId, mark, mark || (show.latestAired ? 1 : (show.upNext?.number ?? 1)), last || episodesOf(show) || 1);
}

/** What stands beside an episode's number: its day, and that its results are only the early ones. */
export function useEpisodeLine(show: ShowData, n: number, titled: boolean): string {
  const row = show.episodes?.episodes.find((e) => e.number === n);
  const seen = row?.status === "seen" || !!row?.watched;
  const final = useFinalLine(row?.stage, row?.finalAt);
  const at = row?.airAt ?? (show.upNext?.number === n ? show.upNext.airAt : null);
  const early = seen && row?.stage === "early" ? (final && /^Final results by/.test(final) ? `Early results · final ${final.slice("Final results ".length)}` : "Early results") : null;
  return [titled ? `Episode ${n}` : null, aired(at)?.replace(",", ""), early].filter(Boolean).join(" · ");
}

export function EpisodesHeader({ show, lab, back, menu, chip, line }: { show: ShowData; lab: Lab | null; back: { label: string; onClick: () => void }; menu?: ReactNode; chip?: ReactNode; line?: ReactNode }) {
  const h = show.header!;
  const now = useNow(false);
  const nav = useNav();
  const [n, pick] = useEpisodeOn(h.seasonId, show, lab);
  // Opened by a link on another of the show's tabs ("Ep 8 in full" on Tonight): Back goes there, and says so.
  const from = useCameFrom();
  const tab = from && from !== paths.show(h.seasonId, "episodes") && isTabOf(h.seasonId)(from) ? (from.split("/")[3] as ShowTab) : null;
  // A page under a tab (a stat's, or someone's: /cast/stats/<stat>, /cast/people/<name>): Back is that page, by its own name.
  const under = tab ? from!.split("/").slice(4) : [];
  const word = under[0] === "people" && under[1] ? called(decodeURIComponent(under[1])) : under[0] === "stats" ? "Stats" : tabLabel(tab ?? "episodes", { episodes: show.words.episodesTab, cast: show.words.peopleTab });
  const to = tab && !show.readOnly ? { label: word, onClick: () => nav.back(under.length ? from! : paths.show(h.seasonId, tab)) } : back;
  const title = `${h.show.name.replace(/^ZT\s+/, "")}${h.seasonNumber ? ` ${h.seasonNumber}` : ""}`;
  // Past your mark it has no title here, so its number is said once.
  const name = (lab && n <= lab.mark && lab.titles[n]) || null;
  const words = useEpisodeLine(show, n, !!name);
  return (
    <ArtField show={show} wash="side" className="nd-showbar pb-4">
      <GlassBar title={chip ? undefined : title} back={to} right={chip} menu={menu} />
      {line && <div className="px-4 pt-2">{line}</div>}
      <div className="mt-3 min-h-[66px]">{lab ? <SeasonStrip show={show} lab={lab} now={now} slim={{ at: n, onOpen: pick }} /> : <HeldStrip />}</div>
      <div className="px-4 pt-5" data-episode-head={lab ? n : undefined}>
        {lab ? (
          <>
            <h1 className="type-title text-headline-card [text-wrap:balance]">{name ?? `Episode ${n}`}</h1>
            <div className="mt-1.5 flex min-h-11 items-center gap-3">
              <p className="type-row min-w-0 flex-1 font-medium text-white/85">{words}</p>
              {/* Results you've seen, on your own couch: anyone may say one's wrong. */}
              {!show.readOnly && show.episodes?.episodes.find((e) => e.number === n)?.status === "seen" && <FixButton />}
            </div>
          </>
        ) : (
          <span aria-hidden className="block h-[82px] pt-1">
            <span className="block h-[26px] w-[70%] rounded-[3px] bg-white/10" />
          </span>
        )}
      </div>
    </ArtField>
  );
}

function HeldStrip() {
  return (
    <div aria-hidden className="flex gap-1.5 overflow-hidden px-4 py-1">
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span key={i} className="h-[58px] w-12 flex-none rounded-[2px] bg-white/[.04] outline-1 -outline-offset-1 outline-white/15" />
      ))}
    </div>
  );
}
