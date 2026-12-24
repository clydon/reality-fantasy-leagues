"use client";

// Somebody's card from a list that knows only which season it's on (a pick, a lineup, a question): the show's own reads found from there, and a
// player's card where that season is a sport's.
import { useShow } from "../screens/show-space";
import { useGameDrill } from "../show/game-sheets";
import type { Choose } from "./card";
import { AthleteFace, ShowFace, type AthleteWho } from "./face";
import type { From } from "./model";

export function SeasonFace({ seasonId, who, open, ...x }: { seasonId: string; /** Null: nobody yet, or nobody now (their card slides away first). */ who: AthleteWho | null; from?: From; choose?: Choose; open: boolean; onOpenChange: (open: boolean) => void }) {
  const show = useShow(seasonId);
  const drill = useGameDrill(show);
  if (!who) return null;
  const league = show.header?.sportsLeague;
  return (
    <>
      {league ? <AthleteFace key={who.name} {...x} league={league} show={show} seasonId={seasonId} who={who} go={drill} plain open={open} /> : <ShowFace key={who.name} {...x} show={show} seasonId={seasonId} name={who.name} photo={who.photo} go={drill} plain open={open} />}
      {drill.sheets}
    </>
  );
}
