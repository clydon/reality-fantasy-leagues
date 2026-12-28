"use client";

// A team's half of a matchup head (the user, 2026-12-19, on piece 1's head: "It can be a half logo, half team color split by a
// gradient (the colliding middle being the team colors). And if someone wins, their team is faded"): the team's logo large at its
// outer edge, cut so about half of it shows, fading into the team's colour toward the middle, where the two teams' colours blend.
// The logo is the couch's own picture for the team (useTeamPicture: the couch's upload, never ESPN's or a league's: docs/PLAN-team-
// logos.md); without one, the team's letters stand there whole (src/lib/team-look). The loser of a final fades: greyed and dimmed (`faded`).
// The matchup's hero, the Pick'em's slate rows, the league's schedule cards and Home's scoreboard rows draw their teams with it.

import { teamKeyOf } from "@/lib/sports/team-badge";
import { stepped, teamLook } from "@/lib/team-look/colours";
import { LettersIn } from "@/lib/team-look/view";
import { useTeamPicture } from "../ui/team-pictures";
import { teamField, type FieldState } from "./team-field";

/** The logo layer, absolutely placed in a `relative overflow-hidden` field. `edge`: the field's outer edge (left for the away side
 *  and for a row, right for the home side). `size`: the logo's square in px (about the field's height; half of it shows). With no picture the team's letters stand whole in that half, in its two colours on the
 *  field's own (`color` and `alt`, as the field was given them; `state`, its step). */
export function HalfLogo({ league, id, abbr, color, alt, state = "rest", edge, size, at = "50%", faded = false, rest = false, className = "", lettersClass = "" }: { league: string; id: string; abbr: string | null | undefined; color?: string | null; alt?: string | null; state?: FieldState; edge: "left" | "right"; size: number; /** Where the letters stand, up and down, on a field whose middle is taken (a picture keeps to the middle). */ at?: string; faded?: boolean; /** Not yours: a step down, so a picture's own bright plate never outshines the lit field that is (the checks). */ rest?: boolean; className?: string; /** For the letters alone: where a row has no room for them beside its name on the narrowest phones. */ lettersClass?: string }) {
  const picture = useTeamPicture(teamKeyOf(league, id));
  const left = edge === "left";
  // Fully there at the edge, gone by the logo's inner edge: the colour takes over toward the middle.
  const mask = `linear-gradient(${left ? "90deg" : "270deg"}, #000 52%, rgba(0,0,0,.55) 70%, transparent 96%)`;
  const cls = `pointer-events-none absolute top-1/2 -translate-y-1/2 select-none transition-opacity duration-300 ease-out motion-reduce:transition-none ${className}`;
  if (picture)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture, already a finished square
      <img
        src={picture}
        alt=""
        aria-hidden
        data-half-logo="picture"
        className={`${cls} object-cover`}
        style={{ width: size, height: size, [left ? "left" : "right"]: -Math.round(size / 2), maskImage: mask, WebkitMaskImage: mask, filter: faded ? "grayscale(.9) brightness(.62)" : rest ? "brightness(.72) saturate(.85)" : undefined, opacity: faded ? 0.45 : 1 }}
      />
    );
  const t = teamLook({ abbr, color, alt });
  // As wide as the half a logo shows, clear of its edge; a two-letter team stops at the height three would have.
  const [gap, wide] = [Math.max(4, Math.round(size / 13)), Math.round(size * 0.44)];
  return (
    <span aria-hidden data-half-logo="letters" className={`${cls} ${lettersClass}`} style={{ width: wide, height: Math.round(wide * 0.5), top: at, [left ? "left" : "right"]: gap, filter: faded ? "grayscale(.9)" : undefined, opacity: faded ? 0.45 : rest ? 0.92 : 1 }}>
      <LettersIn abbr={abbr} color={color} alt={alt} on={stepped(t.main, state)} small={wide < 60} at={edge} className="size-full" />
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
