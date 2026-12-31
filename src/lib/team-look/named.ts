// Two teams known only by what they're called and a colour (a party's room is told no more, and so is what a phone keeps of one), in the colours they face each other in: the league's own letters for a
// name bring its second colour, so a bar or a room says the same of a game as a tile that knows all of it. Relative imports: gameyourshow.com/play builds this too.
import TEAMS from "../../../scripts/play/teams.json";
import { facing, sidesOf, teamLook } from "./colours";

type Coloured = { color: string | null; alt?: string | null; name?: string; abbr?: string | null };
const LETTERS = TEAMS as unknown as Record<string, [letters: string, colour: string]>;

const knownBy = <T extends Coloured>(t: T) => ({ ...t, color: t.color?.replace("#", "") ?? null, abbr: t.abbr ?? LETTERS[t.name ?? ""]?.[0] ?? null });
/** What each of the two stands on, exactly as the drawing of the same game has it (view.tsx Versus). */
export const fieldsOf = (away: Coloured, home: Coloured): [string, string] => sidesOf(teamLook(knownBy(away)), teamLook(knownBy(home)));
/** The two of them with their colours so. */
export function faced<T extends Coloured>(two: T[]): T[] {
  const known = two.map(knownBy);
  return known.length === 2 ? facing(known[0], known[1]) : known;
}
