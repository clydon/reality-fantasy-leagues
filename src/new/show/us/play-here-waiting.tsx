"use client";

import { lazy, Suspense, type ComponentProps } from "react";
import { ShowArt } from "../../ui/show-bar";
import type { ShowData } from "../use-show";

// What a show's Games tab opens on while what it leads with is on its way (play-here.tsx, which isn't sent with every page): the show's own picture, already where it'll be.

/** How tall what it leads with is, at the least: the wall's heading shows under it on a phone, and on a short one what there is to tap still does. */
export const LEAD_H = "max(340px, min(436px, calc(100dvh - 310px)))";

export const LeadGround = ({ show }: { show: ShowData }) => (
  <>
    <ShowArt seasonId={`play-${show.header?.seasonId}`} artUrl={show.header?.show.backdropUrl || show.header?.show.artUrl || null} name={show.header?.show.name ?? ""} bare className="absolute inset-x-0 top-0 -z-20 h-[76%] w-full" position="50% 24%" />
    <span aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[76.5%] bg-[linear-gradient(180deg,rgba(8,10,16,.62)_0%,rgba(8,10,16,.12)_26%,rgba(8,10,16,.3)_52%,var(--background)_97%)]" />
  </>
);
const Here = lazy(() => import("./play-here").then((m) => ({ default: m.PlayHere })));
/** It, sent only where a show has nothing going: it brings Start a game's wall. The picture's up meanwhile. */
export const PlayHere = (p: ComponentProps<typeof Here>) => (
  <Suspense fallback={<PlayHereWaiting show={p.show} />}>
    <Here {...p} />
  </Suspense>
);
export const PlayHereWaiting = ({ show }: { show: ShowData }) => (
  <div aria-busy data-play-here="loading" className="relative isolate overflow-hidden" style={{ minHeight: LEAD_H }}>
    <LeadGround show={show} />
  </div>
);
