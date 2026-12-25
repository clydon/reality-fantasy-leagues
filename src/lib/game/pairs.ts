// Two who play as one for a while (docs/design-round/every-show.md, 7): a season that puts its people in pairs records each pair as a group of two, and
// nine headings over two faces each say it nine times. Every page that lists people by their group asks here first, and draws a pair as one tile.
// Pure; tests/pairs.test.js.

/** Whether these groups are pairs: the show's rules say so (`type`, a phase's own groups: "couples"), or, where they say nothing of it, there are three
 *  or more of them, nobody's in one of more than two, and nearly everybody has somebody (one alone is a pair somebody has left; in a night that sends a few
 *  home there are a few of those, and five pairs in six are pairs still). */
export function arePairs(groups: readonly { people: readonly unknown[] }[], type?: string | null): boolean {
  const some = groups.filter((g) => g.people.length);
  if (!some.length || some.some((g) => g.people.length > 2)) return false;
  return type === "couples" || (!type && some.length > 2 && some.filter((g) => g.people.length === 2).length >= Math.max(1, Math.min(some.length - 1, Math.ceil((some.length * 5) / 6))));
}

/** Who somebody plays beside, by the groups everybody's in that night: nobody on a night of teams, or once the other has gone. */
export function pairedWith<T extends { name: string; group?: string | null }>(cast: readonly T[], name: string): T | null {
  const by = new Map<string, T[]>();
  for (const c of cast) if (c.group) by.set(c.group, [...(by.get(c.group) ?? []), c]);
  const mine = by.get(cast.find((c) => c.name === name)?.group ?? "");
  return mine && arePairs([...by.values()].map((people) => ({ people }))) ? (mine.find((c) => c.name !== name) ?? null) : null;
}

/** The two of them in the order the pair's name has them ("Brad & Adrienne" is Brad, then Adrienne), as they came where it names neither. */
export function asNamed<T extends { first: string }>(group: string, people: readonly T[]): T[] {
  const at = (p: T) => ((i) => (i < 0 ? group.length : i))(group.toLowerCase().indexOf(p.first.toLowerCase()));
  return [...people].sort((a, b) => at(a) - at(b));
}

/** What a pair's tile says: the pair's own name where it has one ("Ann & Bo" is the two of them, and so is their team's name); somebody left without
 *  the other, their own. */
export const pairName = (group: string, people: readonly string[]): string => (people.length > 1 ? group : (people[0] ?? group));
