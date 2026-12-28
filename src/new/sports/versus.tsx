"use client";

// A game as its two teams, small: their letters on their two fields, the split between them and the sport's mark on it (src/lib/team-look, the owner's pick of 2026-12-28), or the couch's own picture for a team
// where somebody has put one up. What a row, a tile or a band leads with wherever a game's said by its teams; the league's name needn't stand beside it (draw.ts markSays).
import { teamKeyOf } from "@/lib/sports/team-badge";
import { Versus, type CardTeam } from "@/lib/team-look/view";
import { useTeamPicture } from "../ui/team-pictures";

/** A side as any of the app's reads has it. */
export interface VersusSide { id: string; short?: string | null; name?: string | null; abbr?: string | null; abbreviation?: string | null; color?: string | null; alt?: string | null; /** Its key, where the read made one. */ key?: string }

const SIZES = {
  /** In a list's row. */
  row: { w: 104, h: 44, letters: 15, mark: 20, pad: 4 },
  /** A band's end, as high as the band. */
  band: { w: 118, h: undefined, letters: 17, mark: 24, pad: 5 },
  /** A small tile, about as high as it's wide. */
  poster: { w: 78, h: 84, letters: 19, mark: 27, pad: 7 },
} as const;

/** The couch's picture for a team, or nothing. */
function usePicture(league: string, s: VersusSide): CardTeam {
  const picture = useTeamPicture(s.key ?? teamKeyOf(league, s.id));
  return {
    abbr: s.abbr ?? s.abbreviation ?? (s.short ?? s.name ?? "").slice(0, 3),
    color: s.color,
    alt: s.alt,
    // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture, a finished square
    ...(picture && { picture: <img src={picture} alt="" data-team-mark="picture" className="size-full rounded-[3px] object-cover" /> }),
  };
}

export function TeamVersus({ league, away, home, size = "row", w, h, className = "rounded-[3px]" }: { league: string; away: VersusSide; home: VersusSide; size?: keyof typeof SIZES; w?: number; h?: number; className?: string }) {
  const s = SIZES[size];
  const [a, b] = [usePicture(league, away), usePicture(league, home)];
  return <Versus g={{ league, away: a, home: b }} w={w ?? s.w} h={h ?? s.h} letters={s.letters} mark={s.mark} pad={s.pad} lay={size === "poster" ? "corners" : "across"} className={className} />;
}
