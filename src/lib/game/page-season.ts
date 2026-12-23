import type { Castaway, LeagueState } from "./types";
import StateLogic from "./state-logic.js";
import { momentNamer } from "./moment-names";
import { tribeAtEpisode } from "./episode-recap";
import { telling } from "./episode-view";
import { goalsOf, seasonChanges, type GoalRow } from "./slide-rows";
import { scoredEpisodes } from "./team-episode-breakdown";

// What a game's page says of its own rule over the season (lane 8, part 4; docs/design-round/l8-p4-page-shape.md), beside the table: the
// goals and who hit them, a market's worth after each episode, what a rule changed, whose place a face fills. Read from the viewer's own
// copy (GhostLogic.viewFor), so nothing past their mark is in it. Each part only where the game has the rule. Pure, for the tests.

const S = StateLogic;
const r1 = (n: number) => Math.round(n * 10) / 10;

export interface GoalSeason {
  id: string;
  label: string;
  /** How many of the season's cards had it, and on how many of those someone on the show did it. */
  on: number;
  happened: number;
  /** Each seat: on how many of those nights one of theirs hit it. */
  seats: Record<string, number>;
}

export interface PageSeason {
  /** What the game's own rules did, newest first (slide-rows.ts seasonChanges). */
  changes?: { episodes: number[]; line: string }[];
  /** A game of goals: each scored night's, yours first; and each goal over the season, the most often asked first. */
  goals?: { nights: { episode: number; rows: GoalRow[] }[]; season: GoalSeason[] };
  /** A market: every seat's worth, and every castaway's price, after each episode; what each seat has in cash now, and what each
   *  started with (absent on a read kept from before it). */
  worth?: { start?: number; episodes: number[]; seats: Record<string, number[]>; prices: Record<string, number[]>; cash: Record<string, number> };
  /** One from each: the place each castaway fills. */
  places?: Record<string, { word: string; colour?: string | null }>;
  /** A game that knocks out: the episode each seat went after, as the engine counts it. */
  cutAt?: Record<string, number>;
  /** Head to head before its first game: who plays whom in it (a seat alone sits it out). */
  first?: { episode: number; pairs: [string, string | null][] };
  /** Group slots: each group's colour by its name (a merged tribe's too), and the show's word for one ("tribe"). */
  groups?: { word: string; colours: Record<string, string | null> };
}

/** A person's group where the game asks one from each (get.across): the tribe they were drafted from with its colour (it's the slot they
 *  fill, whatever tribe a swap put them in since), or the value a cast property gives them; null in any other game. */
export function groupTag(view: LeagueState, c: Castaway): { word: string; colour?: string | null } | null {
  const a = S.SpreadLogic.config(view);
  if (!a) return null;
  if (a.of === "group") {
    const id = tribeAtEpisode(view, c, Math.max(0, (S.startEpisode(view) ?? 1) - 1));
    const t = id ? view.tribes.find((x) => x.id === id) : null;
    return t ? { word: t.name, colour: t.color } : null;
  }
  const v = S.CastPropLogic.valueOf(view, c, a.of);
  return v ? { word: v } : null;
}

function goalsIn(view: LeagueState, me: string): PageSeason["goals"] | null {
  const eps = [...scoredEpisodes(view)].sort((a, b) => a.number - b.number);
  const nights = eps.flatMap((ep) => {
    const rows = goalsOf(view, ep, me);
    return rows ? [{ episode: ep.number, rows }] : [];
  });
  if (!nights.length) return null;
  const say = momentNamer(view);
  const season = new Map<string, GoalSeason>();
  // A night somebody did one that tells a still-in castaway's secret role isn't counted till they've left (goalsOf), and never as nobody.
  const tells = telling(view);
  const later = new Set<string>();
  for (const ep of eps) {
    const card = S.ActiveRosterLogic.cardAt(view, ep.number) as { id: string }[] | null;
    const evs = S.ActiveRosterLogic.episodeEvents(view, ep) as { castawayId?: string; type: string }[];
    for (const g of card ?? []) {
      const did = evs.filter((e) => e.type === g.id && e.castawayId);
      const told = did.some((e) => ((c) => !c || !tells(c, g.id))(view.castaways.find((c) => c.id === e.castawayId)));
      if (did.length && !told) {
        later.add(g.id);
        continue;
      }
      const at = season.get(g.id) ?? { id: g.id, label: say(g.id), on: 0, happened: 0, seats: Object.fromEntries((view.players ?? []).filter((p) => !p.ghost).map((p) => [p.id, 0])) };
      at.on += 1;
      if (told) at.happened += 1;
      season.set(g.id, at);
    }
    for (const row of goalsOf(view, ep, me) ?? []) {
      const at = [...season.values()].find((x) => x.label === row.label);
      if (!at) continue;
      if (row.hit.length && me in at.seats) at.seats[me] += 1;
      for (const pid of row.also) if (pid in at.seats) at.seats[pid] += 1;
    }
  }
  return { nights, season: [...season.values()].filter((g) => g.happened || !later.has(g.id)).sort((a, b) => b.happened - a.happened || b.on - a.on || a.label.localeCompare(b.label)) };
}

/** A market after each episode: the game as it stood at each (GhostLogic.viewFor), so a trade counts from the night it was made. */
function worthIn(view: LeagueState, me: string): PageSeason["worth"] | null {
  if (!S.MarketLogic.on(view)) return null;
  const from = S.startEpisode(view) ?? 1;
  const eps = [...scoredEpisodes(view)].map((e) => e.number).filter((n) => n >= from).sort((a, b) => a - b);
  if (!eps.length) return null;
  const seats: Record<string, number[]> = {};
  const prices: Record<string, number[]> = {};
  for (const n of eps) {
    const m = S.MarketLogic.view(n === eps[eps.length - 1] ? view : S.spanView(S.GhostLogic.viewFor(view, me || null, n)));
    if (!m) return null;
    for (const [id, v] of Object.entries(m.worth)) (seats[id] ??= []).push(r1(v));
    for (const [id, v] of Object.entries(m.prices)) (prices[id] ??= []).push(r1(v));
  }
  const now = S.MarketLogic.view(view);
  return { start: S.MarketLogic.config(view)?.total, episodes: eps, seats, prices, cash: Object.fromEntries(Object.entries(now?.cash ?? {}).map(([id, v]) => [id, r1(v)])) };
}

/** Who plays whom in a head to head's first game, while none has been played. */
function firstPairs(view: LeagueState): PageSeason["first"] | null {
  const M = S.MatchupLogic;
  // The walk once: each seat's view is a walk of its own, and once a week's been played there's nothing here to say.
  if (!M.on(view) || (M.run(view)?.weeks.length ?? 0) > 0) return null;
  const seats = (view.players ?? []).filter((p) => !p.ghost && p.active !== false).flatMap((p) => {
    const m = M.view(view, p.id);
    return m ? [{ id: m.side ?? p.id, next: m.next, played: !!m.last }] : [];
  });
  if (!seats.length || seats.some((x) => x.played)) return null;
  const nexts = seats.filter((x) => x.next);
  if (!nexts.length) return null;
  const episode = Math.min(...nexts.map((x) => x.next!.episode));
  const done = new Set<string>();
  const pairs: [string, string | null][] = [];
  for (const { id, next } of nexts) {
    if (next!.episode !== episode || done.has(id)) continue;
    const b = next!.opponent && next!.opponent !== id ? next!.opponent : null;
    done.add(id);
    if (b) done.add(b);
    pairs.push([id, b]);
  }
  return { episode, pairs };
}

/** The parts of the season a game's own rule has something to say about; null for a game with none. */
export function pageSeasonOf(view: LeagueState, me: string): PageSeason | null {
  const out: PageSeason = {};
  if (S.BountyLogic.of(view) || S.TwistLogic.of(view) || S.SecretRoleLogic.of(view) || (S.gameOf(view).score as { times?: unknown } | undefined)?.times) {
    const changes = seasonChanges(view, me);
    if (changes.length) out.changes = changes;
  }
  const goals = goalsIn(view, me);
  if (goals) out.goals = goals;
  const worth = worthIn(view, me);
  if (worth) out.worth = worth;
  if (S.SpreadLogic.config(view)) {
    const places = view.castaways.flatMap((c) => {
      const t = groupTag(view, c);
      return t ? [[c.id, t] as const] : [];
    });
    if (places.length) out.places = Object.fromEntries(places);
  }
  if (S.KnockoutLogic.parts(view)?.cuts?.length) {
    const cutAt = (view.players ?? []).flatMap((p) => {
      const n = S.KnockoutLogic.outOf(view, p.id);
      return n == null ? [] : [[p.id, n] as const];
    });
    if (cutAt.length) out.cutAt = Object.fromEntries(cutAt);
  }
  const first = firstPairs(view);
  if (first) out.first = first;
  if (S.GroupSlotLogic.config(view)) {
    const word = String((S.formatOf(view) as { terms?: { tribe?: string } }).terms?.tribe ?? "group").toLowerCase();
    out.groups = { word, colours: Object.fromEntries((view.tribes ?? []).map((t) => [t.name, t.color ?? null])) };
  }
  return Object.keys(out).length ? out : null;
}
