// A couch's sports game named by what you do in it (the redesign's piece 3, docs/design-round/piece3-intent.md §5): one name a game
// wherever it's offered, no jargon a non-fan has to learn ("Call it", "Pick'em", "squares", "a draft"), and never its maker's name (the
// faces say who's in). A game typed as a question keeps its question ("More than 44 points?"). Pure.

export interface Nameable {
  /** A game of public picks: the couch's one-game who-wins ("call") or two fans' sides ("rivalry"). */
  picked?: "rivalry" | "call" | null;
  sport?: boolean;
  /** A one-game game's event (absent for a game over several). */
  event?: string | null;
  /** What it's on ("Week 12", "Every Giants game", "Cowboys at Giants"). */
  on: { what: string } | null;
  gameName: string;
  name: string;
  /** Its next lock. */
  kickoff?: string | null;
}

const DAY = 86_400_000;

export function playName(g: Nameable, now = Date.now()): string {
  if (g.picked) return "Who wins";
  const what = g.on?.what ?? null;
  // A week's sheet: this week's while its next lock is within the week, else its week's.
  if (g.sport && !g.event && what && /^Week \d+$/.test(what)) {
    const at = g.kickoff ? Date.parse(g.kickoff) : NaN;
    return Number.isFinite(at) && at - now < 7 * DAY && at - now > -4 * DAY ? "This week's picks" : `${what} picks`;
  }
  // A show's game by its own name ("Lineup League"), never its kind ("Weekly Lineup"): one name a game (the census's first answer).
  if (!g.sport) return g.name.trim() || g.gameName;
  const kind = (g.gameName || g.name).replace(/\s*·.*$/, "");
  if (/draft/i.test(kind)) return "Build a team";
  if (/squares/i.test(kind)) return "Score grid";
  if (/pick'?em/i.test(kind) && what && /^Every /.test(what)) return what;
  return kind;
}
