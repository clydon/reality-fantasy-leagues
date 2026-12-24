"use client";

// The card over a show's own screens (open.ts openFace), and the two addresses that name somebody: /cast?who=<name>, and the page a castaway had
// before the card (/cast/people/<name>, every/page.tsx), which goes there.
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { ShowData } from "../screens/show-space";
import { useGameDrill } from "../show/game-sheets";
import { ShowFace } from "./face";
import { closeFace, openFace, useOpenedFace } from "./open";

export function FaceHost({ show, seasonId }: { show: ShowData; seasonId: string }) {
  const { face, open, k } = useOpenedFace();
  // Its own doors (somebody who has them, a comparison) open over it, as a game's sheets do.
  const drill = useGameDrill(show);
  const here = usePathname();
  const params = useSearchParams();
  // (An older link's ?who= beside ?flag= is an episode's: show/cast.tsx.)
  const who = here.endsWith("/cast") && !params.get("flag") ? params.get("who") : null;
  useEffect(() => {
    if (!who) return;
    openFace(seasonId, who);
    // Followed once: the address is the tab's again, so Back and a reload find Castaways.
    const url = new URL(window.location.href);
    url.searchParams.delete("who");
    window.history.replaceState(null, "", url);
  }, [who, seasonId]);
  const mine = face && face.seasonId === seasonId ? face : null;
  return (
    <>
      {mine && <ShowFace key={k} show={show} seasonId={seasonId} name={mine.name} from={mine.from} go={drill} open={open} onOpenChange={(o) => !o && closeFace()} />}
      {drill.sheets}
    </>
  );
}
