// Home below its first screen (docs/design-round/home-below.md): what's on this week, with what isn't mine yet a tap from being mine, and what each
// of us is on. Pure (tests/hub-below.test.js): src/new/hub/channels/below.tsx draws it.
//
// Spoilers: when things air and how far someone who shares it is, never a title or a result. Whoever keeps a show, or everything, to themselves is
// simply not said (the home read leaves it out): nothing here counts who's missing.
import { dayOnly } from "@/lib/game/day-only";
import { addLocalDays, eveningAt, GUIDE_DAYS, guideWeek, startOfLocalDay, type GuideCard } from "@/lib/game/guide";
import { sameShow } from "@/lib/game/listing";
import { alsoOn, dailyStreaming, type AlsoOnItem, type TrendingShow, type WeekListing } from "@/lib/game/tv-listings";
import { picksIn, TRENDING_MOST } from "@/lib/game/tv-picks";
import { hourOf } from "@/new/clock";
import { foldSports } from "@/new/couch/where";
import type { Couch, Home } from "@/new/data";
import { guidePlans, guideShows } from "@/new/hub/guide-shows";
import { epTitle, isOneNight, nightWords } from "@/lib/game/show-words";
import { EpIn, epIn, lineOf, awardNight, type Hub, type Person, type Watch } from "./channels";
import { versus, type Match, type Sports } from "./sports";
import { agoOf, cap, DAY, names } from "./words";

const NIGHTS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** The couch's planned night for it: who's going, and whether I am. */
export interface Night {
  id: string;
  going: Person[];
  mine: boolean;
}

/** Something on this week: mine, somebody's here, or TV's own (`listing`). */
export interface OnCard {
  key: string;
  at: number;
  /** A streaming one: no hour of the day is its. */
  any: boolean;
  live: boolean;
  name: string;
  /** "8 PM on Bravo", "Any time on Hulu"; one of ours, "9 PM, Episode 12". */
  line: string;
  /** The same in the day's list, where the hour has a column of its own: "Bravo", "Episode 12". */
  short: string;
  art: string | null;
  who: Person[];
  yours: boolean;
  /** A season starts with it. */
  starts: boolean;
  w: Watch | null;
  listing: AlsoOnItem | null;
  /** Which episode, for planning a night of it; null for the rest of TV's. */
  n: number | null;
  plan: Night | null;
}
/** Whether what's to do with it is adding it: one that isn't mine, but for a night of it my couch has planned, which is what it's there to say (who's
 *  going, and whether I am). Its picture is still the way to the show, and to adding it. */
export const toAdd = (c: Pick<OnCard, "yours" | "plan">): boolean => !c.yours && !c.plan;
/** A league that day, in a line: the games of teams somebody here follows, or (`who` nobody) the league's own. */
export interface OnLeague {
  key: string;
  at: number;
  league: string;
  /** "Patriots at Bills, 1 PM". */
  games: string[];
  who: Person[];
}
export interface OnDay {
  offset: number;
  title: string;
  /** Its short name and date, for the days' own row. */
  short: string;
  date: number;
  /** "December 23". */
  full: string;
  cards: OnCard[];
  /** Those and the leagues, by the hour, what has no hour last. */
  list: (OnCard | OnLeague)[];
  /** Everything else that's on that evening, the same way: in the day's sheet, behind one row, and never on Home. */
  more: OnCard[];
}
/** A team somebody here follows, and who. */
export interface FollowedHere {
  league: string;
  id: string;
  followers: { id: string; name: string }[];
}
/** Who's on it, in words, for whoever a face alone says nothing to: "Riley watches", "You and Riley follow them". */
export function whoSays(who: Person[], one: string, many: string): string {
  const said = names([...who].sort((a, b) => Number(b.you) - Number(a.you)).map((p) => (p.you ? { name: "You" } : p)));
  return `${said} ${who.length === 1 && !who[0].you ? one : many}`;
}
export const isLeague = (x: OnCard | OnLeague): x is OnLeague => "league" in x;

/** How many of TV's own stand in the row, at the most: what's worth it (lib/game/tv-picks.ts), never whatever's on. A night with one has one. */
const WORTH = 6;
/** Never here at all: a sport is its league's line, and the news is nobody's show. */
const OUT = /^(sports|news)$/i;
/** On one night a year: its listing says Episode 1, and nothing starts with it. */
const ONE_NIGHT = new Set(["award", "holiday"]);
const startsWith = (l: Pick<WeekListing, "numbers">) => l.numbers.includes(1);

/** The week by day, today first; a day with nothing on isn't there. In the row, mine, then ours, each by when it's on, then what's worth it of
 *  TV's own: a competition first, reality, award shows, what's trending. `teams`: the ones somebody on the couch follows (where.ts followedHere), asked
 *  for only by somebody with a sport of their own. `trending`: streaming shows everybody's in the middle of, one or two of which are tonight's too. */
export function weekOn(h: Hub, home: Home, couch: Couch | null, listings: WeekListing[], teams: FollowedHere[] = [], trending: TrendingShow[] = [], days = GUIDE_DAYS): OnDay[] {
  const now = h.now;
  const today = startOfLocalDay(now);
  const starts = Array.from({ length: days }, (_, i) => ({ offset: i, start: addLocalDays(today, i) }));
  const of = new Map(h.watches.map((w) => [w.id, w]));
  const every = [...home.shows, ...home.couchShows];
  const sport = new Set(every.filter((s) => s.show.kind === "sport").map((s) => s.seasonId));
  const shows = guideShows(home, couch).filter((s) => !sport.has(s.seasonId));
  const own = guideWeek(shows, now, days, guidePlans(home, couch).filter((p) => !sport.has(p.seasonId)));
  const exclude = { ids: new Set<number>(), names: [] as string[] };
  for (const s of every) {
    if (s.show.tvmazeId) exclude.ids.add(s.show.tvmazeId);
    else exclude.names.push(s.show.name);
  }
  for (const x of home.guideHidden ?? []) if (x.tvmazeId) exclude.ids.add(x.tvmazeId);
  const games = h.sports ? toCome(h.sports) : [];
  const leaguesOfMine = new Set(h.sports ? [...h.sports.leagues.filter((l) => l.follows).map((l) => l.league), ...[...h.sports.plays.values()].map((p) => p.league)] : []);
  const daily = dailyStreaming(listings);
  const rest = alsoOn(listings.filter((l) => !OUT.test(l.type ?? "") && !daily.has(l.tvmazeId)), starts, exclude, now);
  const isNew = (l: Pick<TrendingShow, "tvmazeId" | "name" | "network" | "country">) => !exclude.ids.has(l.tvmazeId) && !exclude.names.some((name) => sameShow(name, l));
  const person = (x: { userId: string; name: string }): Person => ({ id: x.userId, name: x.name, you: x.userId === h.you.id });
  const ofOurs = (c: GuideCard): OnCard => {
    const w = of.get(c.seasonId) ?? null;
    const n = c.numbers[0];
    const word = w?.word ?? "Episode";
    // A whole season's drop, or one whose listing gives the day and no hour (lib/game/day-only.js).
    const any = c.drop != null || dayOnly(c.at);
    const ep = c.drop ? `All ${c.drop} ${word.toLowerCase()}s` : epTitle({ episode: word }, n);
    return {
      key: c.key, at: c.at, any, live: c.live, name: w?.name ?? c.name, line: any ? `${ep}, any time` : isOneNight({ episode: word }) ? hourOf(c.at) : `${hourOf(c.at)}, ${ep}`, short: ep, art: w?.poster ?? c.artUrl,
      who: c.faces.map(person).filter((p) => !p.you), yours: c.tie !== "couch", starts: n === 1, w, listing: null, n,
      plan: c.plan && { id: c.plan.id, going: c.plan.faces.map(person), mine: c.plan.you === "host" || c.plan.you === "in" },
    };
  };
  const ofTv = (l: AlsoOnItem): OnCard => ({
    key: l.key, at: l.at, any: l.binge, live: !l.binge && l.at <= now, name: l.name.replace(/\s*\([^)]*\)\s*$/, ""), line: `${l.binge ? "Any time" : hourOf(l.at)}${l.network ? ` on ${l.network}` : ""}`,
    short: l.network ?? "On TV", art: l.art, who: [], yours: false, starts: startsWith(l) && !ONE_NIGHT.has(l.pick?.kind ?? ""), w: null, listing: l, n: null, plan: null,
  });
  /** One that's trending, there any night: nothing of it need be out today, and its line never says it is. */
  const ofTrend = (t: TrendingShow): OnCard => {
    const said = t.network ? `Trending on ${t.network}` : "Trending";
    const l: AlsoOnItem = { ...t, key: `${t.tvmazeId}@trending`, at: today, endsAt: today, airAt: new Date(today).toISOString(), runtimeMin: null, season: null, numbers: [], binge: true, pick: null };
    // (Under its poster the service's name keeps to one line: "Trending on", then "Apple TV".)
    return { ...ofTv(l), line: t.network ? `Trending on ${t.network.replace(/ /g, "\u00a0")}` : said, short: said };
  };
  return starts.flatMap(({ offset, start }) => {
    const end = addLocalDays(today, offset + 1);
    const mine = (own[offset]?.cards ?? []).filter((c) => offset > 0 || c.drop != null || c.endsAt > now).map(ofOurs);
    // A show twice in one evening is once.
    const all = (rest[offset]?.all ?? []).filter((l, i, xs) => xs.findIndex((x) => x.tvmazeId === l.tvmazeId) === i);
    const few = picksIn(all, WORTH);
    const worth = few.map(ofTv);
    const room = Math.min(WORTH - few.length, TRENDING_MOST - few.filter((l) => l.pick?.kind === "trending").length);
    // (Nor one that's on tomorrow anyway, a poster or two along.)
    const near = new Set([...few, ...(rest[1]?.all ?? [])].map((l) => l.tvmazeId));
    if (offset === 0) worth.push(...trending.filter((t) => isNew(t) && !near.has(t.tvmazeId)).slice(0, room).map(ofTrend));
    const thatDay = (m: Match) => m.at >= start && m.at < end;
    const leagues = leaguesOn(games.filter(thatDay), teams, h.you.id, leaguesOfMine, (l) => (h.sports?.matches ?? []).filter((m) => m.league === l && thatDay(m)).length);
    const byHour = (a: OnCard | OnLeague, b: OnCard | OnLeague) => Number(anyTime(a)) - Number(anyTime(b)) || a.at - b.at || nameIn(a).localeCompare(nameIn(b));
    const list = [...mine, ...worth, ...leagues].sort(byHour);
    const more = all.filter((l) => !worth.some((c) => c.listing?.tvmazeId === l.tvmazeId)).map(ofTv).sort(byHour);
    if (!list.length && !more.length) return [];
    const d = new Date(start);
    const name = NIGHTS[d.getDay()];
    return [{
      offset, title: offset === 0 ? (eveningAt(now) ? "Tonight" : "Today") : offset === 1 ? "Tomorrow" : name, short: name.slice(0, 3), date: d.getDate(),
      full: d.toLocaleDateString("en-US", { month: "long", day: "numeric" }), cards: [...mine.sort((a, b) => Number(b.yours) - Number(a.yours) || a.at - b.at), ...worth], list, more,
    }];
  });
}
const anyTime = (x: OnCard | OnLeague) => !isLeague(x) && x.any;
const nameIn = (x: OnCard | OnLeague) => (isLeague(x) ? x.league : x.name);

/** The games still to be played or on. In a league's playoffs a team's next one is how its last one went: not said while that one's score is held. */
function toCome({ matches, leagues }: Sports): Match[] {
  const plain = new Set(leagues.filter((l) => l.post === false).map((l) => l.league));
  const held = matches.filter((m) => m.moment !== "pre" && !m.told && !plain.has(m.league));
  const both = (m: Match) => [m.away.id, m.home.id];
  return matches.filter((m) => m.moment !== "over" && !held.some((x) => x.league === m.league && x.at < m.at && both(x).some((id) => both(m).includes(id))));
}

/** How many of a league's games are named: the league's own page has the rest. */
const NAMED = 3;
/** One line a league (where.ts foldSports), never one a team: the day's games of the teams somebody here follows, and who follows them. A league that's
 *  mine with no team of mine in it is all of its games, and so is a day with only a few on and none of ours (a Thursday night, Christmas): that's what
 *  there is of it. `mine`: the leagues I follow, or play in; `inAll`: how many a league has that day, the ones that are over too. */
function leaguesOn(matches: Match[], teams: FollowedHere[], me: string, mine: Set<string>, inAll: (league: string) => number): OnLeague[] {
  const followed = new Map(teams.map((t) => [`${t.league}|${t.id}`, t]));
  const theirs = (m: Match) => [m.away, m.home].flatMap((s) => followed.get(`${m.league}|${s.id}`) ?? []);
  const myTeams = new Set(teams.filter((t) => t.followers.some((f) => f.id === me)).map((t) => t.league));
  return foldSports(matches, (m) => m.league).leagues.flatMap(({ league, all }) => {
    const ours = all.filter((m) => theirs(m).length > 0);
    const whole = (mine.has(league) && !myTeams.has(league)) || (!ours.length && inAll(league) <= NAMED);
    const games = [...(whole ? all : ours)].sort((a, b) => a.at - b.at);
    if (!games.length) return [];
    // (Of a whole league's, anybody's here before the rest.)
    const named = games.length > NAMED ? [...games].sort((a, b) => Number(!!theirs(b).length) - Number(!!theirs(a).length)).slice(0, NAMED - 1).sort((a, b) => a.at - b.at) : games;
    const fans = new Map((whole ? [] : games).flatMap(theirs).flatMap((t) => t.followers).map((f) => [f.id, { id: f.id, name: f.name, you: f.id === me }]));
    // (One alone has its hour beside it already.)
    const said = named.map((m) => (games.length === 1 && !m.tbd ? versus(m) : `${versus(m)}, ${m.tbd ? "time to come" : hourOf(m.at)}`));
    return [{ key: league, at: games[0].at, league, games: games.length > said.length ? [...said, `${games.length - said.length} more games`] : said, who: [...fans.values()] }];
  });
}

/** What one of us has just done, or is on. */
export interface Lately {
  w: Watch;
  n: number;
  what: "started" | "finished" | "watched" | "on";
  at: number | null;
  /** They're watching it this minute, where it's one night: that's how far they are. */
  now?: true;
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
  // What the first view's own line has just said of someone isn't said again where there's another as good: one I could take up is said over one I have,
  // so the only new thing of theirs is still here, with its Add.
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
          if (awardNight(w) && h.here.some((y) => y.p.id === p.id && y.w?.id === w.id)) return [{ w, n: x.n, what: "on", at, now: true }];
          const since = began[w.id] ? Date.parse(began[w.id]) : null;
          if (x.n >= w.total && w.over) return [{ w, n: x.n, what: at != null ? "finished" : "on", at }];
          if (since != null && x.n > 0 && x.n <= FIRST_FEW) return [{ w, n: x.n, what: "started", at: at ?? since }];
          return [{ w, n: x.n, what: at != null ? "watched" : "on", at }];
        })
        .sort((a, b) => age(a) - age(b) || Number(a.w.over) - Number(b.w.over) || a.w.name.localeCompare(b.w.name));
      if (!all.length) return [];
      const [first, ...rest] = all;
      const said = `${p.id}|${first.w.id}|${first.n}` === told;
      return [{ p, lately: (said && (rest.find((x) => !x.w.yours) ?? (first.w.yours ? rest[0] : undefined))) || first, all }];
    })
    .sort((a, b) => age(a.lately) - age(b.lately));
}

/** Whether there's anything among what they're on that I haven't got. */
export const hasNew = (people: PersonOn[]) => people.some((x) => x.all.some((y) => !y.w.yours));

const seenAll = ({ w, n }: Lately) => w.over && n >= w.total;
/** "started The Traitors Australia", and under it "Last night, Episode 2". */
export function saysOf(x: Lately, now: number): { does: string; under: string } {
  const { w, n, what, at } = x;
  if (x.now) return { does: `is watching ${w.name}`, under: "Right now" };
  const ago = at == null ? "" : cap(agoOf(at, now));
  if (what === "started" || what === "watched") return { does: `${what} ${w.name}`, under: awardNight(w) ? ago : `${ago}, ${epIn(w, n)}` };
  if (what === "finished") return { does: `finished ${w.name}`, under: ago };
  if (awardNight(w)) return n ? { does: `has seen ${w.name}`, under: ago || nightWords(n) } : w.out ? { does: `hasn’t seen ${w.name}`, under: w.next?.live ? "It’s on now" : "It’s been on" } : { does: `is waiting for ${w.name}`, under: "Not on yet" };
  if (seenAll(x)) return { does: `has seen all of ${w.name}`, under: `All ${w.total} ${w.word.toLowerCase()}s` };
  return n ? { does: `is on ${w.name}`, under: `${EpIn(w, n)} of ${w.total}` } : { does: `is waiting for ${w.name}`, under: "Not started" };
}
/** How far they are, under its poster. */
export const farOf = (x: Lately) => (awardNight(x.w) ? (x.w.out || x.now ? nightWords(x.n, x.now) : "Not on yet") : seenAll(x) ? "Finished" : !x.n ? "Not started" : `${EpIn(x.w, x.n)} of ${x.w.total}`);
