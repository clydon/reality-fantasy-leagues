// The bell's lines about one matchup's end, one row. A held result's: "Eagles at Jets is over" over "4 results hidden" (lane 6 part 12: a couch
// with four questions on it said the same thing four times). The morning after, to someone behind on the game who never came back to it
// (part 65: moment-table.ts waitedAt), every game of theirs on it: "Your picks are in", and their phone hears that one line too
// (server/sports/game-pushes.ts pushWaited). Pure: tests/sports-bell-fold.test.js.

export interface FoldNote {
  title: string;
  body: string;
  link: string;
  unread: boolean;
  type?: string;
  held?: boolean;
  /** Kept from someone behind on its game till the next morning (moment-table.ts waitedAt): held, and said as there to see. */
  waited?: boolean;
  /** The one matchup it's about, over: its event, its name ("Bills at Chiefs") and where it opens. */
  on?: { event: string; name: string; link: string };
  /** How many it stands for. */
  folded?: number;
}

/** The one matchup a sports final's notice is about, off the held words every one of them keeps ("Bills at Chiefs is over", "Results ready:
 *  Pick a few on Bills at Chiefs"); null for a week's, or a line about anything else. */
export function matchupOver(safe: { title?: unknown; events?: unknown; wait?: { events?: unknown } } | null | undefined, league: string | null): NonNullable<FoldNote["on"]> | null {
  const name = typeof safe?.title === "string" ? (/^(.+ at .+) is over$/.exec(safe.title) ?? /^Results ready: .+ on (.+ at .+)$/.exec(safe.title))?.[1] : null;
  const ids = safe?.events ?? safe?.wait?.events;
  const events = Array.isArray(ids) ? ids.map(String) : [];
  return name && league && events.length === 1 ? { event: events[0], name, link: `/league/${league}/game/${events[0]}` } : null;
}

/** Newest first, as they came: each matchup's at the place of its newest. Two or more fold; one alone keeps its own words. */
export function foldNotes<N extends FoldNote>(notes: N[]): N[] {
  const groups = new Map<string, N[]>();
  const keyOf = (n: N) => (n.waited && n.on ? `${n.on.event}|waited` : n.held && n.type === "sportsFinal" ? `${n.title}|${n.body}` : null);
  for (const n of notes) {
    const k = keyOf(n);
    if (k) groups.set(k, [...(groups.get(k) ?? []), n]);
  }
  const out: N[] = [];
  for (const n of notes) {
    const g = groups.get(keyOf(n) ?? "");
    if (!g || g.length < 2) {
      out.push(n);
      continue;
    }
    if (g[0] !== n) continue;
    const words =
      n.waited && n.on
        ? { title: `${n.on.name} is over`, body: g.every((x) => /pick is in$/i.test(x.body)) ? "Your picks are in" : `${g.length} results are in`, link: n.on.link }
        : { body: `${g.length} results hidden` };
    out.push({ ...n, ...words, unread: g.some((x) => x.unread), folded: g.length });
  }
  return out;
}
