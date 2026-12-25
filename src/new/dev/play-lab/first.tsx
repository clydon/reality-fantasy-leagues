"use client";

// Play's page (docs/design-round/play-shape.md): what's due, impossible to miss and one tap to do; how I'm doing in each game, in a line;
// then kinds of game nobody here has played, each playing itself on a show we're watching; then the rest, by what it feels like. Dev only.
import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { moveHref } from "../../hub/move-href";
import { moveCard } from "../../show/moves";
import { PlaceChip } from "../../ui/place-chip";
import { showWords } from "@/lib/game/show-words";
import type { HubModel } from "../home-lab/data";
import { byWords, type Overlay } from "../home-lab/r3/kit";
import { picture, type Run } from "../../play/run-card";
import { Reel } from "../../play/what-if";

/** A tile's episodes, by number: no show's own words at this size. */
const EPS = showWords({});
const shape = "[clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]";

/** How a kind of game feels to play, never what it's called: a tag on each kind, by hand, beside its line. */
const FEELS: { name: string; of: string[] }[] = [
  { name: "One tap a week", of: ["lives", "picks", "norepeat", "confidence"] },
  { name: "Pick once, just watch", of: ["bestball", "outlast", "reverse", "hat"] },
  { name: "Everybody against the show", of: ["coop"] },
  { name: "Chaos", of: ["guillotine", "bounty", "traitors", "twist"] },
  { name: "For people who love numbers", of: ["market", "bank", "cap", "auction"] },
];

export function First({ model, runs, tiles, overlay, one }: { model: HubModel; runs: Run[]; tiles: Run[]; overlay: Overlay | null; one: (yellow: boolean, under?: boolean) => (r: Run, on: boolean) => ReactNode }) {
  const [now] = useState(() => Date.now());
  const [lead, ...more] = model.moves;
  const show = lead && model.shows.find((s) => s.moves.some((x) => x === lead));
  const a = show && overlay?.art[show.seasonId];
  const games = (model.hub?.games ?? []).filter((g) => !g.archived && g.chip);
  const card = lead && show ? moveCard(lead, show.seasonId, false) : null;
  const render = one(!card, true);
  // What's already playing above isn't here again.
  const by = new Map(tiles.filter((t) => !runs.some((r) => r.base === t.base)).map((t) => [t.base, t]));
  return (
    <div data-play-first>
      <section className="dark relative isolate overflow-hidden pt-[74px] text-white">
        <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block h-[330px] [mask-image:linear-gradient(180deg,#000_45%,transparent)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- the show's own picture */}
          {a?.back && <img src={a.back} alt="" className="size-full object-cover" style={{ objectPosition: "58% 0%" }} />}
        </span>
        <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[330px] bg-[linear-gradient(180deg,rgba(6,8,12,.72),rgba(6,8,12,.1)_34%,rgba(11,14,21,.9)_84%)]" />
        <div className="px-4 pt-[44px]">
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
      <div className="mt-1">
        <Reel items={runs} render={render} />
      </div>
      <div data-feels className="mt-6 grid gap-8">
        {FEELS.map((f) => {
          const of = f.of.map((id) => by.get(id)).filter((x): x is Run => !!x);
          return of.length ? (
            <section key={f.name}>
              <h2 className="type-tab px-4" style={{ fontSize: 25 }}>
                {f.name}
              </h2>
              <ul className="mt-3 flex gap-2.5 overflow-x-auto px-4 [scrollbar-width:none]">
                {of.map((r) => (
                  <Tile key={r.key} run={r} />
                ))}
              </ul>
            </section>
          ) : null;
        })}
      </div>
    </div>
  );
}

/** A kind of game at the size of a tile: the same picture it has on its card, where the season has got to. */
function Tile({ run }: { run: Run }) {
  const w = 206, k = w / 330;
  return (
    <li className="flex-none" style={{ width: w }}>
      <NavLink href={`/home/play?w=${run.key}`} data-tile={run.base} className="dark nd-press block overflow-hidden rounded-[4px] bg-card text-white">
        <span aria-hidden className="block overflow-hidden" style={{ height: 138 }}>
          <span className="block px-3 pt-3" style={{ width: 330, transform: `scale(${k})`, transformOrigin: "0 0" }} inert>
            {picture(run, run.weeks.length - 1, { words: EPS } as never)}
          </span>
        </span>
        <span className="block px-3 pb-3 pt-2">
          <b className="type-caption block text-num">{run.name}</b>
          <span className="mt-1 block min-h-[34px] type-small text-white/75">{run.line ?? run.plain}</span>
        </span>
      </NavLink>
    </li>
  );
}
