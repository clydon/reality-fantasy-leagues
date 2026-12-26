"use client";

// A team's half of a matchup head (the user, 2026-12-19, on piece 1's head: "It can be a half logo, half team color split by a
// gradient (the colliding middle being the team colors). And if someone wins, their team is faded"): the team's logo large at its
// outer edge, cut so about half of it shows, fading into the team's colour toward the middle, where the two teams' colours blend.
// The logo is the couch's own picture for the team (useTeamPicture: the couch's upload, never ESPN's or a league's: docs/PLAN-team-
// logos.md); without one, the team's letters stand in as a watermark. The loser of a final fades: greyed and dimmed (`faded`).
// The matchup's hero, the Pick'em's slate rows, the league's schedule cards and Home's scoreboard rows draw their teams with it.

import { teamKeyOf } from "@/lib/sports/team-badge";
import { useTeamPicture } from "../ui/team-pictures";
import { teamField, type FieldState } from "./team-field";

/** The logo layer, absolutely placed in a `relative overflow-hidden` field. `edge`: the field's outer edge (left for the away side
 *  and for a row, right for the home side). `size`: the logo's square in px (about the field's height; half of it shows). */
export function HalfLogo({ league, id, abbr, edge, size, faded = false, rest = false, letters = true, className = "" }: { league: string; id: string; abbr: string | null | undefined; edge: "left" | "right"; size: number; faded?: boolean; /** Not yours: a step down, so a picture's own bright plate never outshines the lit field that is (the checks). */ rest?: boolean; /** Off where a name stands beside it with no room for them: the colour's enough. */ letters?: boolean; className?: string }) {
  const picture = useTeamPicture(teamKeyOf(league, id));
  const left = edge === "left";
  // Fully there at the edge, gone by the logo's inner edge: the colour takes over toward the middle.
  const mask = `linear-gradient(${left ? "90deg" : "270deg"}, #000 52%, rgba(0,0,0,.55) 70%, transparent 96%)`;
  const style = {
    width: size,
    height: size,
    [left ? "left" : "right"]: -Math.round(size / 2),
    maskImage: mask,
    WebkitMaskImage: mask,
    filter: faded ? "grayscale(.9) brightness(.62)" : rest ? "brightness(.72) saturate(.85)" : undefined,
    opacity: faded ? 0.45 : 1,
  } as const;
  const cls = `pointer-events-none absolute top-1/2 -translate-y-1/2 select-none transition-opacity duration-300 ease-out motion-reduce:transition-none ${className}`;
  if (picture)
    // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture, already a finished square
    return <img src={picture} alt="" aria-hidden data-half-logo="picture" className={`${cls} object-cover`} style={style} />;
  // No picture: the team's letters, quiet and whole, in the half that shows (cut by the edge as a logo is, "DEN" read "EN": everybody shown it took it for
  // a mistake). A row's field has no room for them beside the name (its colour's enough), nor a card's on the narrowest phones.
  if (!letters || size < 70) return null;
  return (
    <span aria-hidden data-half-logo="letters" className={`${cls} grid place-items-center ${size < 100 ? "max-[359px]:hidden" : ""}`} style={{ width: Math.round(size / 2), height: size, [left ? "left" : "right"]: Math.round(size / 24), opacity: faded ? 0.45 : 1 }}>
      <span className="type-score text-white/30" style={{ fontSize: Math.round(size * (String(abbr ?? "").length > 2 ? (size > 100 ? 0.18 : 0.22) : 0.26)) }}>
        {String(abbr ?? "").slice(0, 4)}
      </span>
    </span>
  );
}

/** Two fields that blend where they meet (the colliding middle): the away side's colour, then the home side's, over a 72px band
 *  centred on the middle. For a head drawn as one block (a slate row, a card's head); the hero draws its sides apart. */
export function blendOf(away: { color: string | null | undefined; state: FieldState; step?: boolean }, home: { color: string | null | undefined; state: FieldState }): string {
  const a = teamField(away.color, away.state, away.step);
  const h = teamField(home.color, home.state);
  return `linear-gradient(90deg, ${a} 0%, ${a} calc(50% - 36px), ${h} calc(50% + 36px), ${h} 100%)`;
}
