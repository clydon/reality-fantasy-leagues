"use client";

// Play's first view (docs/design-round/play-shape.md): what's due, impossible to miss and one tap to do; how I'm doing in each game, in a
// line; then a kind of game nobody here has played, playing itself on a show we're watching. Dev only.
import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { moveHref } from "../../hub/sections";
import { moveCard } from "../../show/moves";
import { PlaceChip } from "../../ui/place-chip";
import { FitLine } from "../../ui/fit-line";
import type { ShowData } from "../../screens/show-space";
import type { HubModel } from "../home-lab/data";
import { byWords, type Overlay } from "../home-lab/r3/kit";
import { LINE, picture, useRun, type Run } from "./what-if";

const shape = "[clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]";

export function First({ model, runs, overlay, art, withShow }: { model: HubModel; runs: Run[]; overlay: Overlay | null; art: (r: Run) => ReactNode; withShow: (r: Run, f: (s: ShowData) => ReactNode) => ReactNode }) {
  const [now] = useState(() => Date.now());
  const [lead, ...more] = model.moves;
  const show = lead && model.shows.find((s) => s.moves.some((x) => x === lead));
  const a = show && overlay?.art[show.seasonId];
  const games = (model.hub?.games ?? []).filter((g) => !g.archived && g.chip);
  const run = runs[0];
  const card = lead && show ? moveCard(lead, show.seasonId, false) : null;
  return (
    <div data-play-first>
      <section className="dark relative isolate -mt-[74px] overflow-hidden pt-[74px] text-white">
        <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[330px] [mask-image:linear-gradient(180deg,#000_45%,transparent)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- the show's own picture */}
          {a?.back && <img src={a.back} alt="" className="size-full object-cover" style={{ objectPosition: "58% 30%" }} />}
        </span>
        <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[330px] bg-[linear-gradient(180deg,rgba(6,8,12,.72),rgba(6,8,12,.1)_34%,rgba(11,14,21,.9)_84%)]" />
        <div className="px-4 pt-[74px]">
          {card && show && lead && (
            <>
              <p className="mb-2.5 type-row [text-shadow:0_1px_10px_rgba(0,0,0,.8)]">{show.label}</p>
              <NavLink href={moveHref(lead, show.seasonId)} data-play-due className={`nd-press flex min-h-[78px] items-center gap-3 bg-chyron px-4 text-chyron-foreground ${shape}`}>
                <span className="min-w-0 flex-1">
                  <b className="type-tab block" style={{ fontSize: 28 }}>
                    {card.title}
                  </b>
                  <span className="mt-1 block type-row font-semibold">
                    {lead.leagueName}
                    {lead.deadline ? `, ${byWords(Date.parse(lead.deadline), now)}` : ""}
                  </span>
                </span>
                <ChevronRight className="mr-2 size-7 flex-none" strokeWidth={2.75} aria-hidden />
              </NavLink>
              {more.slice(0, 2).map((x) => (
                <NavLink key={`${x.leagueId}-${x.kind}`} href={moveHref(x, show.seasonId)} className="nd-press mt-1 flex h-11 items-center gap-2.5 type-row">
                  <i aria-hidden className="size-2 flex-none rounded-full bg-chyron-line" />
                  <span className="min-w-0 flex-1 truncate">
                    <b>{moveCard(x, show.seasonId, false).title}</b> <span className="font-normal text-white/80">{x.leagueName}</span>
                  </span>
                  <ChevronRight className="size-4 flex-none text-white/75" aria-hidden />
                </NavLink>
              ))}
            </>
          )}
        </div>
      </section>
      <ul data-play-games className="mt-2 px-4">
        {games.slice(0, 4).map((g) => {
          const pic = overlay?.art[g.seasonId]?.poster ?? g.artUrl;
          return (
            <li key={g.leagueId} className="border-t border-border first:border-t-0">
              <NavLink href={paths.gamePage(g.seasonId, g.leagueId)} className="nd-press flex min-h-[64px] items-center gap-3 py-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- the season's own poster */}
                {pic && <img src={pic} alt="" className="h-12 w-9 flex-none rounded-[3px] object-cover" />}
                <span className="min-w-0 flex-1">
                  <b className="block type-row">{g.name}</b>
                  <span className="block type-small text-muted-foreground">{(g as { fact?: string }).fact ?? g.label}</span>
                </span>
                {g.chip && <PlaceChip form={g.chip} />}
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </NavLink>
            </li>
          );
        })}
      </ul>
      {run && withShow(run, () => <Door run={run} art={art(run)} />)}
    </div>
  );
}

/** A what-if at the size of a door: the show's light, the game's name, its picture playing. A tap opens it whole. */
export function Door({ run, art }: { run: Run; art: ReactNode }) {
  const { at, cut, done } = useRun(run, true);
  const g = run.weeks[at];
  return (
    <NavLink href={`/home/play?w=${run.key}`} data-what-if-door={run.key} className="dark nd-press relative isolate mt-5 block overflow-hidden px-4 pb-6 pt-24 text-white">
      <span aria-hidden className="absolute inset-0 -z-10 block [mask-image:linear-gradient(180deg,transparent,#000_16%,#000_50%,transparent_90%)]">{art}</span>
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,transparent_10%,rgba(11,14,21,.5)_34%,rgba(11,14,21,.9)_62%)]" />
      <span className="block type-row [text-shadow:0_1px_10px_rgba(0,0,0,.8)]">What if you three had played</span>
      <span className="mt-1 block w-full">
        <FitLine sizes={[100, 92, 84, 76, 70, 64, 58]} className="type-title leading-[.86] [text-shadow:0_6px_30px_rgba(0,0,0,.45)]">
          {run.name}
        </FitLine>
      </span>
      <span className="mt-1.5 block type-row font-normal">{LINE[run.base]}</span>
      <span className="mt-4 block">{picture(run, g, cut, done)}</span>
    </NavLink>
  );
}
