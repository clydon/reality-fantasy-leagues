// Home below its first screen (docs/design-round/home-below.md): what's on this week, with what isn't mine yet a tap from being mine, and what each
// of us is on. Pure (tests/hub-below.test.js): src/new/hub/channels/below.tsx draws it.
//
// Spoilers: when things air and how far someone who shares it is, never a title or a result. Whoever keeps a show, or everything, to themselves is
// simply not said (the home read leaves it out): nothing here counts who's missing.
import { addLocalDays, eveningAt, GUIDE_DAYS, startOfLocalDay } from "@/lib/game/guide";
import { alsoOn, dailyStreaming, type AlsoOnItem, type WeekListing } from "@/lib/game/tv-listings";
import { hourOf } from "@/new/clock";
import type { Couch, Home } from "@/new/data";
import { lineOf, type Hub, type Person, type Watch } from "./channels";
import { agoOf, cap, DAY } from "./words";

const NIGHTS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Something on this week: mine, somebody's here, or the rest of TV's (`listing`). */
export interface OnCard {
  key: string;
  at: number;
  live: boolean;
  name: string;
  /** "8 PM on Bravo", "Any time on Hulu"; one of ours, "9 PM, Episode 12". */
  line: string;
  art: string | null;
  who: Person[];
  yours: boolean;
  /** A season starts with it. */
  starts: boolean;
  w: Watch | null;
  listing: AlsoOnItem | null;
}
export interface OnDay {
  offset: number;
  title: string;
  /** Its short name and date, for the days' own row. */
  short: string;
  date: number;
  cards: OnCard[];
}

/** How many of the rest of TV a day shows: the guide has it all. */
const REST = 5;
/** Never here: a sport has its own channel, and nobody follows a talk show or the news from this row. */
const OUT = /^(sports|talk show|news|variety|panel show)$/i;
const startsWith = (l: Pick<WeekListing, "numbers">) => l.numbers.includes(1);
/** What people here would care about first: a competition, a season that's just starting, then the most watched. */
const worth = (l: AlsoOnItem) => l.weight + (l.competition ? 5 : 0) + (startsWith(l) ? 6 : 0) + (/^reality$/i.test(l.type ?? "") ? 4 : 0);

/** The week by day, today first; a day with nothing on isn't there. Mine, then ours, then the rest, each by when it's on. */
export function weekOn(h: Hub, home: Home, listings: WeekListing[], days = GUIDE_DAYS): OnDay[] {
  const now = h.now;
  const today = startOfLocalDay(now);
  const starts = Array.from({ length: days }, (_, i) => ({ offset: i, start: addLocalDays(today, i) }));
  const of = new Map(h.watches.map((w) => [w.id, w]));
  const ours = [...home.shows, ...home.couchShows].filter((s) => s.show.kind !== "sport");
  const exclude = { ids: new Set<number>(), names: [] as string[] };
  for (const s of ours) {
    if (s.show.tvmazeId) exclude.ids.add(s.show.tvmazeId);
    else exclude.names.push(s.show.name);
  }
  for (const x of home.guideHidden ?? []) if (x.tvmazeId) exclude.ids.add(x.tvmazeId);
  const daily = dailyStreaming(listings);
  const rest = alsoOn(listings.filter((l) => !OUT.test(l.type ?? "") && !daily.has(l.tvmazeId)), starts, exclude, now, 0);
  return starts.flatMap(({ offset, start }) => {
    const end = addLocalDays(today, offset + 1);
    const mine = ours.flatMap((s): OnCard[] => {
      const w = of.get(s.seasonId);
      if (!w) return [];
      const at = new Map<number, number>();
      for (const e of s.week ?? []) {
        const t = Date.parse(e.airAt);
        const over = t + (e.runtimeMin ?? 60) * 60_000 <= now;
        if (t >= start && t < end && !(over && !offset)) at.set(t, Math.min(at.get(t) ?? e.number, e.number));
      }
      return [...at].map(([t, n]) => ({
        key: `${s.seasonId}@${t}`, at: t, live: t <= now, name: w.name, line: `${hourOf(t)}, ${w.word} ${n}`, art: w.poster,
        who: w.who.filter((x) => !x.p.you).map((x) => x.p), yours: w.yours, starts: n === 1, w, listing: null,
      }));
    });
    const others = [...(rest[offset]?.all ?? [])]
      .sort((a, b) => worth(b) - worth(a) || a.at - b.at)
      // A show twice in one evening is once.
      .filter((l, i, all) => all.findIndex((x) => x.tvmazeId === l.tvmazeId) === i)
      .slice(0, REST)
      .sort((a, b) => Number(a.binge) - Number(b.binge) || a.at - b.at)
      .map((l): OnCard => ({
        key: l.key, at: l.at, live: !l.binge && l.at <= now, name: l.name.replace(/\s*\([^)]*\)\s*$/, ""), line: `${l.binge ? "Any time" : hourOf(l.at)}${l.network ? ` on ${l.network}` : ""}`,
        art: l.art, who: [], yours: false, starts: startsWith(l), w: null, listing: l,
      }));
    const cards = [...mine.sort((a, b) => Number(b.yours) - Number(a.yours) || a.at - b.at), ...others];
    const d = new Date(start);
    const name = NIGHTS[d.getDay()];
    const title = offset === 0 ? (eveningAt(now) ? "Tonight" : "Today") : offset === 1 ? "Tomorrow" : name;
    return cards.length ? [{ offset, title, short: name.slice(0, 3), date: d.getDate(), cards }] : [];
  });
}

/** What one of us has just done, or is on. */
export interface Lately {
  w: Watch;
  n: number;
  what: "started" | "finished" | "watched" | "on";
  at: number | null;
}
export interface PersonOn {
  p: Person;
  /** The most worth knowing: one I could take up before one I have. */
  lately: Lately;
  /** Everything they share, that first. */
  all: Lately[];
}

/** How far into a show somebody still "started" it: a mark put straight to the last one is a show they had seen. */
const FIRST_FEW = 3;

/** Each of us who shares something, the freshest news first. */
export function peopleOn(h: Hub, couch: Couch | null): PersonOn[] {
  const age = (x: Lately) => (x.at == null ? 9e15 : h.now - x.at) - (x.w.yours ? 0 : 3 * DAY);
  // What the first view's own line has just said of someone isn't said again: the next thing of theirs is.
  const lead = h.row.find((c) => c.id === h.lead);
  const line = lead ? lineOf(h, lead) : null;
  const told = line?.kind === "news" ? line.news.key : null;
  return h.friends
    .flatMap((p): PersonOn[] => {
      const began = couch?.members.find((m) => m.userId === p.id)?.began ?? {};
      const all = h.watches
        .flatMap((w): Lately[] => {
          const x = w.who.find((y) => y.p.id === p.id);
          if (!x) return [];
          const at = h.news.find((y) => y.p.id === p.id && y.w.id === w.id)?.at ?? null;
          const since = began[w.id] ? Date.parse(began[w.id]) : null;
          if (x.n >= w.total && w.over) return [{ w, n: x.n, what: at != null ? "finished" : "on", at }];
          if (since != null && x.n > 0 && x.n <= FIRST_FEW) return [{ w, n: x.n, what: "started", at: at ?? since }];
          return [{ w, n: x.n, what: at != null ? "watched" : "on", at }];
        })
        .sort((a, b) => age(a) - age(b) || Number(a.w.over) - Number(b.w.over) || a.w.name.localeCompare(b.w.name));
      return all.length ? [{ p, lately: all.find((x) => `${p.id}|${x.w.id}|${x.n}` !== told) ?? all[0], all }] : [];
    })
    .sort((a, b) => age(a.lately) - age(b.lately));
}

/** Whether there's anything among what they're on that I haven't got. */
export const hasNew = (people: PersonOn[]) => people.some((x) => x.all.some((y) => !y.w.yours));

const seenAll = ({ w, n }: Lately) => w.over && n >= w.total;
/** "started The Traitors Australia", and under it "Last night, on Episode 2". */
export function saysOf(x: Lately, now: number): { does: string; under: string } {
  const { w, n, what, at } = x;
  const ago = at == null ? "" : cap(agoOf(at, now));
  if (what === "started") return { does: `started ${w.name}`, under: `${ago}, on ${w.word} ${n}` };
  if (what === "finished") return { does: `finished ${w.name}`, under: `${ago}, all ${w.total} episodes` };
  if (what === "watched") return { does: `watched ${w.name}, ${w.word} ${n}`, under: ago };
  if (seenAll(x)) return { does: `has seen all of ${w.name}`, under: `All ${w.total} episodes` };
  return n ? { does: `is on ${w.name}`, under: `${w.word} ${n} of ${w.total}` } : { does: `is waiting for ${w.name}`, under: "Not started" };
}
/** How far they are, under its poster. */
export const farOf = (x: Lately) => (seenAll(x) ? "Finished" : !x.n ? "Not started" : `${x.w.word} ${x.n} of ${x.w.total}`);
