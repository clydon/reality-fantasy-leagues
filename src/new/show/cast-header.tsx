"use client";

// A show's Castaways, its top (docs/design-round/looks-show.md, 3): Tonight's and Episodes' own, the show's art under the glass bar, then how many
// are left at the title's size and where you are, the door to change it. The faces start right under it (cast.tsx).
import type { ReactNode } from "react";
import type { ShowData } from "../screens/show-space";
import type { Lab } from "./tonight/data";
import { ArtField, GlassBar, MarkDoor } from "./tonight/parts";
import { markWords } from "./tonight/words";
import { season, useCastView } from "./every/pieces";
import { FitLine } from "../ui/fit-line";

export function CastHeader({ show, lab, back, menu, chip, line }: { show: ShowData; lab: Lab | null; back: { label: string; onClick: () => void }; menu?: ReactNode; chip?: ReactNode; line?: ReactNode }) {
  const people = show.words.people.toLowerCase();
  const all = lab?.cast.length ?? 0;
  const left = lab?.stillIn.length ?? 0;
  const [view] = useCastView(show.header!.seasonId);
  const counted = !!show.episodes?.episodes.some((e) => e.status === "seen");
  // What's under it, in its own words. Everybody's still in, or it's over: how many there are. Nobody known yet: who they'll be. (A story's aren't counted down, nor by what they've done.)
  const big = !all ? `The ${people}` : lab!.story ? `${all} ${people}` : view === "stats" && counted ? "Who’s done what" : lab!.stage !== "complete" && left < all ? `${left} of ${all} still in` : `${all} ${people}`;
  const at = show.seenThrough == null ? "Results as they come" : markWords(show.seenThrough, show.latestAired, show.header!.episodeCount ?? 0);
  return (
    <ArtField show={show} wash="side" className="nd-showbar pb-2">
      {/* With nobody in it yet the page itself is what's being got ready (cast.tsx CastComing): said once. */}
      <GlassBar title={season(show)} back={back} under={all ? chip : undefined} menu={menu} />
      {line && <div className="px-4 pt-2">{line}</div>}
      <div className="px-4 pt-4" data-cast-head={lab ? all : undefined}>
        {lab ? (
          <>
            {/* One line, whatever the show calls its people ("10 crew members"), so the faces start as high as they can. */}
            <h1 className="type-title [text-shadow:0_2px_20px_rgba(0,0,0,.45)]">
              <FitLine two leading={0.86} sizes={[48, 44, 40, 36, 32]}>
                {big}
              </FitLine>
            </h1>
            {!all ? null : show.readOnly ? (
              <p className="type-row flex min-h-11 items-center text-white/85">{at}</p>
            ) : (
              <span data-cast-where className="block">
                <MarkDoor show={show} className="text-white">
                  {at}
                </MarkDoor>
              </span>
            )}
          </>
        ) : (
          <span aria-hidden className="block h-[86px]">
            <span className="block h-[38px] w-[52%] rounded-[3px] bg-white/10" />
          </span>
        )}
      </div>
    </ArtField>
  );
}
