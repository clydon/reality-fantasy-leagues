// A team's colour as a field (Prime Time, DESIGN.md: each team owns its half of a matchup in its own colour, meeting the other on a
// slanted seam): deep at rest, at full colour when it's yours (or the winner at a final), greyed down when it lost. White type holds on
// every step, for any team (a yellow, a white or a navy). The matchup's hero draws its halves with it, Home's scoreboard strip and a
// league's schedule cards their rows' washes. And a team's record in words, as the hero says it beside the team.

export type FieldState = "rest" | "lit" | "lost";

const hexOk = (c: string | null | undefined): c is string => !!c && /^[0-9a-f]{6}$/i.test(c);

/** The field's colour. `step` lifts it a step (the away side, when the two teams' colours are close: two navies). */
export function teamField(color: string | null | undefined, state: FieldState, step = false): string {
  if (!hexOk(color)) return state === "lost" ? "#151a25" : state === "lit" ? "#323c52" : "#1e2534";
  return colourField(`#${color}`, state, step);
}

/** Any CSS colour as a field on the same steps: a show's own colour (sampled from its art, tune-in.tsx useShowColour) behind its
 *  name and its next episode, as a team's is behind its half of a matchup. */
export function colourField(css: string, state: FieldState, step = false): string {
  const up = step ? 0.07 : 0;
  if (state === "lost") return `oklch(from ${css} calc(clamp(0.17, calc(l * 0.42), 0.21) + ${up}) calc(c * 0.28) h)`;
  // Chroma lifted to 0.1 only where the colour has some: a black team (the Steelers) lit would take a hue it hasn't (pink, the check).
  if (state === "lit") return `oklch(from ${css} calc(clamp(0.46, l, 0.6) + ${up}) max(c, min(0.1, calc(c * 4))) h)`;
  return `oklch(from ${css} calc(clamp(0.22, calc(l * 0.62), 0.32) + ${up}) calc(c * 0.8) h)`;
}

/** A row's wash: the field from the row's leading edge, fading into the card by `reach` (a share of the row). */
export function teamWash(color: string | null | undefined, state: FieldState, reach = 70): string {
  return `linear-gradient(90deg, ${teamField(color, state)} 0%, color-mix(in oklab, ${teamField(color, state)} 45%, transparent) ${Math.round(reach * 0.55)}%, transparent ${reach}%)`;
}

/** "6-4-1" said as wins, losses and ties (the cold read: a record alone wasn't read); hockey's third is overtime losses, and soccer's come as wins, draws
 *  and losses ("11-4-1" is one loss: it was read as four). */
export function recordWords(record: string, league: string): string {
  const m = /^(\d+)-(\d+)(?:-(\d+))?$/.exec(record.trim());
  if (!m) return record;
  if (league.startsWith("soccer") && m[3]) return `${m[1]}W ${m[2]}D ${m[3]}L`;
  return `${m[1]}W ${m[2]}L${m[3] && m[3] !== "0" ? ` ${m[3]}${league.startsWith("hockey") ? "OTL" : "T"}` : ""}`;
}
