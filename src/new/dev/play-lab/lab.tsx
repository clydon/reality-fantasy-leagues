"use client";

// Play's lab (docs/design-round/play-shape.md): the games' own place, on the app's real reads and the engine's own replays. Local
// development only (its route refuses anything else); no production screen links here or changes.
//   /home/play                                 its first view, and the page under it
//   /home/play?w=traitors-guillotine[&play=0]  one kind of game, a screen, the next in sight (scripts/dev-test/what-if.js writes them)
//   /home/play?wall=survivor                   the wall: every kind of game, playing at once on one season (admins' own)
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { NavLink } from "../../nav";
import { useCouchHub, useCurrentCouch, useHome } from "../../data";
import { useMe } from "../../session";
import { Avatar } from "../../ui/bars";
import { NotesBell } from "../../hub/notes";
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { useShow, type ShowData } from "../../screens/show-space";
import { clockFor } from "../../clock";
import { showWords } from "@/lib/game/show-words";
import { useHubModel } from "../home-lab/data";
import type { Overlay } from "../home-lab/r3/kit";
import { colourField } from "../../sports/team-field";
import { First } from "./first";
import { Wall, type WallIndex } from "./wall";
import { Reel, WhatIf, type Run } from "./what-if";

export function PlayLab({ runs, tiles, overlay, wall }: { runs: Run[]; tiles: Run[]; overlay: Overlay | null; wall: WallIndex | null }) {
  clockFor(false);
  const me = useMe();
  const params = useSearchParams();
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const { data: hub } = useCouchHub(couch?.id ?? null);
  const look = usePeopleLook((couch?.members ?? []).map((x) => ({ id: x.userId, name: x.name })));
  const { model, ready } = useHubModel(home, couch, hub);
  const settled = !!model && ready && !!hub;
  useEffect(() => {
    document.documentElement.dataset.labReady = settled ? "yes" : "no";
  }, [settled]);
  const art = (r: Run) => <RunArt run={r} overlay={overlay} />;
  const play = params.get("play") !== "0";
  const one = (yellow: boolean, under = false) => {
    const show = (r: Run, on: boolean) => <WithShow run={r}>{(s) => <WhatIf run={r} show={s} art={art(r)} from={r.seasonId ? `Ep ${s.upNext?.number ?? r.through + 1}` : "Monday"} on={on && play} yellow={yellow} under={under} />}</WithShow>;
    show.displayName = "One";
    return show;
  };
  return (
    <div className="pb-16" data-lab="play">
      {/* Channels' header, one step in: where you are, one way back to the hub, your bell and your face (its settings are in it). */}
      <header className="dark absolute inset-x-0 top-0 z-20 mx-auto flex max-w-[inherit] items-center bg-[linear-gradient(180deg,rgba(6,8,12,.78),rgba(6,8,12,.5)_58%,transparent)] px-2.5 pb-5 pt-[calc(8px+env(safe-area-inset-top,0px))] text-white">
        <NavLink href="/home" className="nd-press flex h-11 items-center gap-0.5 rounded-[3px] bg-[rgba(11,14,21,.4)] pl-1.5 pr-3 text-row font-semibold">
          <ChevronLeft className="size-5" aria-hidden />
          Home
        </NavLink>
        <h1 className="type-caption absolute inset-x-24 text-center text-num">{wall ? "The wall" : "Games"}</h1>
        <span className="ml-auto flex items-center">
          <NotesBell />
          <span className="grid size-11 place-items-center">
            <span className="block overflow-hidden rounded-full">
              <Avatar id={me.id} name={me.name} size={34} />
            </span>
          </span>
        </span>
      </header>
      <LookProvider look={look}>
        {settled &&
          (wall ? (
            <Wall index={wall} runs={runs} withShow={(r, f) => <WithShow run={r}>{f}</WithShow>} />
          ) : params.get("w") ? (
            <Reel items={runs} render={one(true)} />
          ) : (
            <First model={model} runs={runs} tiles={tiles} overlay={overlay} one={one} />
          ))}
      </LookProvider>
    </div>
  );
}

/** The show's read for a run, once it's in; a sport's week has none in this world, so its words are made here. */
export function WithShow({ run, children }: { run: Run; children: (show: ShowData) => ReactNode }) {
  return run.seasonId ? <RealShow id={run.seasonId}>{children}</RealShow> : <SportShow run={run}>{children}</SportShow>;
}
function RealShow({ id, children }: { id: string; children: (show: ShowData) => ReactNode }) {
  const show = useShow(id);
  return show.header && show.space ? <>{children(show)}</> : null;
}
function SportShow({ run, children }: { run: Run; children: (show: ShowData) => ReactNode }) {
  const { data: home } = useHome();
  const any = home?.shows[0]?.seasonId ?? "";
  const real = useShow(any);
  const show = useMemo(() => ({ ...real, header: { ...real.header, seasonId: any, name: run.label, episodeCount: 1, show: { ...real.header?.show, name: run.label, kind: "sport" } }, words: showWords({ castaway: "Player", people: "Players", episode: "Week" }), upNext: null, play: run.weeks, latestAired: 1 }) as unknown as ShowData, [real, any, run]);
  return real.header ? <>{children(show)}</> : null;
}

/** Where the faces are in each show's picture, so the words never cross them (the desk's framing holds it for a real season). */
const FRAME: Record<string, { at: string; h: number; top: number }> = { survivor: { at: "58% 0%", h: 300, top: 22 }, traitors: { at: "50% 50%", h: 250, top: 34 } };

/** The picture over it: the show's own; a sport's, both sides' best players on two fields. */
export function RunArt({ run, overlay }: { run: Run; overlay: Overlay | null }) {
  const a = run.seasonId ? overlay?.art[run.seasonId] : null;
  const f = FRAME[a?.key ?? ""] ?? { at: "50% 20%", h: 300, top: 0 };
  if (a?.back)
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element -- the show's own picture, blurred, for its light under itself */}
        <img src={a.back} alt="" className="absolute inset-0 size-full object-cover opacity-60 blur-2xl" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the show's own picture */}
        <img src={a.back} alt="" className="absolute inset-x-0 w-full object-cover [mask-image:linear-gradient(180deg,transparent,#000_14%,#000_62%,transparent)]" style={{ objectPosition: f.at, height: f.h, top: f.top }} />
      </>
    );
  const g = run.weeks[run.weeks.length - 1], you = g.table.find((x) => x.you), them = g.table.find((x) => !x.you);
  // Each side's best: whoever scored most for them that week.
  const pts = (id: string) => g.castWeeks?.points[id]?.reduce((t: number, b) => t + (b ?? 0), 0) ?? 0;
  const best = (x: typeof you) => g.cast.find((c) => c.id === [...(x?.team ?? [])].sort((p, q) => pts(q) - pts(p))[0])?.photo ?? null;
  return (
    <span className="absolute inset-0 block overflow-hidden" style={{ background: `linear-gradient(104deg, ${colourField("#c8102e", "lit")} 0 49.8%, ${colourField("#1d428a", "lit")} 50% 100%)` }}>
      <span className="absolute inset-0 mix-blend-overlay bg-[radial-gradient(70%_46%_at_14%_0%,rgba(255,255,255,.75),transparent),radial-gradient(70%_46%_at_92%_0%,rgba(255,255,255,.7),transparent)]" />
      {/* eslint-disable-next-line @next/next/no-img-element -- the league's own photo of him */}
      {best(you) && <img src={best(you)!} alt="" className="absolute -left-[58px] top-[58px] h-[226px] max-w-none" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- the league's own photo of him */}
      {best(them) && <img src={best(them)!} alt="" className="absolute -right-[58px] top-[58px] h-[226px] max-w-none" />}
    </span>
  );
}
