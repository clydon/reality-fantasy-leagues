import { callSaid } from "./game-push";

// The bell's lines about one matchup's end, one row (lane 6 part 61: a couch with five questions on Bills at Chiefs had six rows for
// one final). Held, every game of yours on it: "Bills at Chiefs is over" over "Your 6 results stay hidden till you look". Seen, your picks: "Bills at Chiefs:
// 1 of 5 right" over which ("Right on Mahomes #15"); a draft's or Squares' own end keeps its row, since how it ended is the news. The
// row opens the matchup, where each question says how it came out and a held score has its Show. A matchup is known by a notice's `on`
// (notify-prefs.ts readNotes, off the held words every sports final keeps). Pure: tests/sports-bell-fold.test.js.

export interface FoldNote {
  title: string;
  body: string;
  link: string;
  unread: boolean;
  held?: boolean;
  /** Kept from someone behind on its game till the next morning (moment-table.ts waitedAt): held, and said as there to see. */
  waited?: boolean;
  /** The one matchup it's about, over: its event, its name ("Bills at Chiefs") and where it opens. */
  on?: { event: string; name: string; link: string };
  /** How many it stands for, and which, where they have ids (the bell's rows: seen together). */
  folded?: number;
  ids?: string[];
}

/** The one matchup a sports final's notice is about, off the held words every one of them keeps ("Bills at Chiefs is over", "Results ready:
 *  the Betting pool on Bills at Chiefs"); null for a week's, or a line about anything else. */
export function matchupOver(safe: { title?: unknown; events?: unknown; wait?: { events?: unknown } } | null | undefined, league: string | null): NonNullable<FoldNote["on"]> | null {
  const name = typeof safe?.title === "string" ? (/^(.+ at .+) is over$/.exec(safe.title) ?? /^Results ready: .+ on (.+ at .+)$/.exec(safe.title))?.[1] : null;
  const ids = safe?.events ?? safe?.wait?.events;
  const events = Array.isArray(ids) ? ids.map(String) : [];
  return name && league && events.length === 1 ? { event: events[0], name, link: `/league/${league}/game/${events[0]}` } : null;
}

const list = (xs: string[]) => (xs.length <= 3 ? (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`) : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`);

/** Newest first, as they came: each matchup's notices at the place of its newest. Two or more fold; one alone keeps its own words. */
export function foldNotes<N extends FoldNote>(notes: N[]): N[] {
  const groups = new Map<string, N[]>();
  const keyOf = (n: N) => (n.on && (n.held || callSaid(n.title)) ? `${n.on.event}|${n.held ? "held" : "said"}` : null);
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
    const on = n.on!;
    const said = g.map((x) => callSaid(x.title));
    const right = said.flatMap((x) => (x?.right ? [x.what] : []));
    // One called off counts neither way, and says why (lane 6 part 63).
    const off = [...new Set(said.flatMap((x) => (x?.off ? [x.what] : [])))];
    const counted = said.filter((x) => !x?.off).length;
    // (Two games that asked the same, a Call it and a Prop sheet: "Right on Bills to win", said once.)
    const how = !counted ? null : right.length ? `Right on ${list([...new Set(right)])}` : "None of your picks came in";
    const words = n.held
      ? { title: `${on.name} is over`, body: !g.every((x) => x.waited) ? `Your ${g.length} results stay hidden till you look` : g.every((x) => /pick is in$/i.test(x.body)) ? "Your picks are in" : `${g.length} results are in` }
      : { title: counted ? `${on.name}: ${right.length} of ${counted} right` : `${on.name}: called off`, body: [how, off.length ? `${counted ? `${said.length - counted} called off: ` : ""}${list(off)}` : null].filter(Boolean).join(" · ") };
    const ids = g.flatMap((x) => (x as { id?: string }).id ?? []);
    out.push({ ...n, ...words, link: on.link, unread: g.some((x) => x.unread), folded: g.length, ...(ids.length ? { ids } : {}) });
  }
  return out;
}

interface Pushed {
  title: string;
  body: string;
  next?: string;
  safe?: { title: string; body: string; events?: string[] } | null;
  pushSafe?: boolean;
  bellOnly?: boolean;
  push?: { title: string; body: string; next?: string };
}

/** One person's finals of a run, as their phone hears them: a matchup's as one push in the bell's folded words, on the first; the rest
 *  kept for the bell alone (six questions on one game buzzed six times at its final). In place. */
export function foldPushes(mine: Pushed[], league: string | null): void {
  const rows: (FoldNote & { i: number })[] = mine.map((m, i) => ({ ...(m.pushSafe && m.safe ? { ...m.safe, held: true } : { title: m.title, body: m.body }), link: m.next ?? "", unread: true, on: matchupOver(m.safe, league) ?? undefined, i }));
  for (const r of foldNotes(rows)) {
    if (!r.folded) continue;
    mine[r.i].push = { title: r.title, body: r.body, next: r.link };
    rows.filter((x) => x.i !== r.i && x.on?.event === r.on!.event && (x.held || callSaid(x.title))).forEach((x) => (mine[x.i].bellOnly = true));
  }
}
