"use client";

// The Tonight lab's one read of a show (the Impeccable-only Tonight pass, 2026-12-21; docs/design-round/tonight-impeccable/): what each
// direction draws, from the same reads Tonight has (useShow: the space, the episodes read, your games), nothing of its own. Dev only.
import { called } from "@/lib/game/cast-name.js";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import type { CastFace, CastStat, GameView, SeasonStats } from "../../data";
import { latestSeen } from "../../show/night";
import type { ShowData } from "../../screens/show-space";
import { boxMoment, boxWords, castGame, finalWords, saysWhat, usuallyLeave, type BoxWords } from "./words";
import { leans } from "@/lib/game/moment-mark";
import { partName, resultIn, scoredAt } from "@/lib/game/part-words";
import { namesIn, writtenAbout, type Named } from "@/lib/game/recap-text";
import { glanceOf } from "@/lib/game/glance";
import { glanceHow } from "@/lib/game/modules";
import { seasonTail } from "@/lib/game/season-name.js";

/** Where the season is for you: an episode to come tonight or soon (pre), just after one (after), or the whole thing seen (complete). */
export type Stage = "pre" | "after" | "complete";

export type LabCast = CastFace;

export interface Lab {
  stage: Stage;
  /** Where the season itself is at your mark, on one that has more than one stage ("Pairs", "The Final"), and what everyone's in; null till it's read. */
  phase: SeasonStats["stage"];
  /** What each of them who's left was, on a show with secret roles, by name; and whoever's with somebody and isn't playing (a dancer's pro). */
  was: Record<string, string>;
  mate: Record<string, string>;
  /** The episode each stage of it began with, as far as you've seen ("Pairs" from 6), and a line on what's different from it on. */
  began: Record<number, { name: string; about: string }>;
  show: { name: string; season: number | null; tail: string; art: string | null; backdrop: string | null; total: number };
  /** The next episode to air, while there is one. */
  next: { n: number; at: number | null; live: boolean } | null;
  /** The last episode you've seen, with what happened in it (the episodes read's, spoiler-safe). */
  last: EpisodeRow | null;
  /** Every episode you've seen, oldest first. */
  seen: EpisodeRow[];
  /** The cast at your mark, in the order they'd finish (still in first, by tribe; then who left, latest first). */
  cast: LabCast[];
  stillIn: LabCast[];
  /** Everybody who won the season (two can share it), once you've seen the finale; nobody on a show nobody wins. */
  winners: LabCast[];
  /** Your games here (Tonight's game cards' data, which move to Games). */
  games: GameView[];
  /** Your place in each game, for the one slim line at the season's end. */
  finals: { leagueId: string; name: string; won: boolean; words: string }[];
  /** How many of your games here you've won, of how many: Who's won's own count (won/door.tsx useSeasonWins). Null till it's here. */
  wins?: { won: number; of: number } | null;
  /** You only watch here: no game of yours on the season (every direction must read whole without one). */
  watcher: boolean;
  /** The episode you've seen through (0 before the premiere). */
  mark: number;
  /** Seen episodes' titles from the listings (the episodes read's, or the lab's page's; only those up to your mark are kept). */
  titles: Record<number, string>;
  /** Each seen episode's moments, from the season's stats (what the results recorded, by the rulebook's names): the rarest first,
   *  so a show with nobody leaving (Below Deck) still has its night's story. Never past your mark (the stats read stops there). */
  moments: Record<number, { label: string; who: string[] }[]>;
  /** A 2.0: each person's short name, as every screen says it (calledBy). */
  short: Record<string, string>;
  /** A 2.0: each seen episode's standout, for a show (or a week) with nobody leaving: who scored most by the show's own rulebook that
   *  episode, and their rarest moment in it. Never past your mark. */
  standouts: Record<number, { name: string; photo: string | null; moment: string | null; momentLong: string | null; points: number }>;
  /** Each seen episode's write-up's own person, and the words that name them, where the results have nobody: from the write-ups you've seen
   *  and the season's cast, both read already. */
  about: Record<number, { name: string; photo: string | null; words: BoxWords }>;
  /** People usually leave this show, by what you've seen of it: a night nobody did is worth saying. */
  leaves: boolean;
  /** A story (its people are characters somebody plays): its episodes are said by their names and a picture from them, never by whoever did most. */
  story: boolean;
  /** Each seen episode's own picture, where its listing has one. */
  stills: Record<number, string>;
}

const castOf = (play: GameView[] | null, stats: CastStat[] | null, tribes: Map<string, string | null>): LabCast[] => {
  const g = castGame(play);
  if (g?.cast?.length) return g.cast.slice();
  // Someone who only watches: the season's cast at their mark, from the stats read (the Cast tab's), its places the season's.
  return (stats ?? []).map((c) => ({
    id: c.name,
    name: c.name,
    photo: c.photo,
    tribe: c.group ? { name: c.group, colour: tribes.get(c.group) ?? "#6b778f" } : null,
    left: c.out != null,
    won: c.finish === "won",
    ...(c.finish ? { finish: c.finish } : {}),
    ...(c.finish === "end" ? { method: c.how } : {}),
    knocked: c.out != null && !c.finish,
    out: c.out,
    // (No place where nobody wins: the stats say one wherever there is one.)
    place: c.place ?? null,
    ...(c.away ? { away: c.away } : {}),
    ...(c.waits ? { waits: c.waits } : {}),
    points: null,
  }));
};

export function stageOf(show: ShowData, now = Date.now()): Stage {
  const total = show.header?.episodeCount ?? 0;
  const seen = latestSeen(show) ?? 0;
  if (total && seen >= total) return "complete";
  const up = show.upNext;
  const at = up?.airAt ? Date.parse(up.airAt) : null;
  // The night of an airing (within a day of it) is the pre-watch evening; otherwise you're living with the last one.
  if (up?.live || (at != null && at - now < 30 * 3600_000)) return "pre";
  return seen ? "after" : "pre";
}

/** A listing's "Episode 7" is no title: the number is said once ("Ep 7 · “Episode 7”"). */
const NO_TITLE = /^\s*(episode|ep\.?)\s*#?\d+\s*$/i;

export function labOf(show: ShowData, now = Date.now(), forced?: Stage | null, extra: { stats?: CastStat[] | null; book?: SeasonStats | null; titles?: Record<number, string>; wins?: Lab["wins"] } = {}): Lab {
  const h = show.header;
  // A season whose length isn't listed (Below Deck 13) runs at least to the next episode.
  const total = h?.episodeCount ?? Math.max(show.latestAired, show.upNext?.number ?? 0);
  const eps = show.episodes?.episodes ?? [];
  // Every episode you've seen: with results ("seen"), or aired and watched on a show nobody plays yet (its write-up and its ask).
  const seen = eps.filter((e) => e.status === "seen" || (e.status === "aired" && e.watched)).sort((a, b) => a.number - b.number);
  const n = latestSeen(show);
  const last = (n && seen.find((e) => e.number === n)) || seen[seen.length - 1] || null;
  // A tribe's colour, from any face that carries it (a watcher's cast has the names only; the stats read's groups carry theirs).
  const tribes = new Map<string, string | null>((extra.book?.groups ?? []).map((g) => [g.name, g.colour]));
  for (const g of show.play ?? []) for (const c of g.cast ?? []) if (c.tribe) tribes.set(c.tribe.name, c.tribe.colour);
  for (const e of eps) for (const o of e.out ?? []) if (o.tribe) tribes.set(o.tribe.name, o.tribe.colour ?? null);
  // Everyone on one group after a merge, whoever's asking: the reads say so (lib/game/one-group.ts).
  const cast = castOf(show.play, extra.stats ?? null, tribes);
  // (In a competition by name, to be found; on any other show as they're billed, whoever it's about first.)
  const byName = !h || h.show.kind === "competition";
  const stillIn = cast.filter((c) => !c.left).sort((a, b) => (a.tribe?.name ?? "").localeCompare(b.tribe?.name ?? "") || (byName ? a.name.localeCompare(b.name) : 0));
  const gone = cast.filter((c) => c.left).sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  // (The winner and the finalists are `left` once the finale's seen: they lead the order by place.)
  const stage = forced ?? stageOf(show, now);
  const winners = stage === "complete" ? cast.filter((c) => c.won) : [];
  const games = (show.play ?? []).filter((g) => g.yourRole !== null || g.you);
  // (A stage of a game is its game's; one stopped before the end has no finish.)
  const finals = games.filter((g) => !g.stageOf && (g.over || !g.archived)).map((g) => {
    const won = g.coop ? g.coop.result === "won" : g.table.length > 1 && g.you?.place === 1;
    const tied = !g.coop && !g.teams?.set && g.table.filter((r) => r.place === g.you?.place).length > 1;
    return { leagueId: g.leagueId, name: g.name, won, words: finalWords({ name: g.name, won, tied, together: !!g.coop, lost: g.coop?.result === "lost", place: g.table.length > 1 ? (g.you?.place ?? null) : null, how: won ? glanceHow(glanceOf(g), g) : null }) };
  });
  const up = show.upNext;
  return {
    stage,
    phase: extra.book?.stage ?? null,
    was: Object.fromEntries((extra.book?.cast ?? []).flatMap((c) => (c.role ? [[c.name, c.role]] : []))),
    mate: Object.fromEntries((extra.book?.cast ?? []).flatMap((c) => (c.bio?.partner ? [[c.name, c.bio.partner.name]] : []))),
    began: Object.fromEntries((extra.book?.turns ?? []).filter((t) => t.stage && t.from <= (n ?? 0)).map((t) => [t.from, { name: t.label, about: t.about ?? "" }])),
    show: { name: h?.show.name.replace(/^ZT\s+/, "") ?? "", season: h?.seasonNumber ?? null, tail: seasonTail(h), art: h?.show.artUrl ?? null, backdrop: h?.show.backdropUrl ?? null, total },
    next: up ? { n: up.number, at: up.airAt ? Date.parse(up.airAt) : null, live: !!up.live } : null,
    last,
    seen,
    cast: [...stillIn, ...gone],
    stillIn,
    winners,
    games,
    finals,
    wins: extra.wins ?? null,
    watcher: games.length === 0,
    mark: n ?? 0,
    // The episodes read carries a seen episode's title (season-episodes.ts: only up to your mark); the lab's page passes the listings'.
    titles: Object.fromEntries([...seen.flatMap((e) => (e.title && !NO_TITLE.test(e.title) ? [[e.number, e.title] as const] : [])), ...Object.entries(extra.titles ?? {}).filter(([k]) => +k <= (n ?? 0))]),
    moments: momentsOf(extra.book ?? null, n ?? 0, seen),
    short: calledBy(extra.book?.cast ?? extra.stats ?? []),
    standouts: standoutsOf(extra.book ?? null, n ?? 0),
    about: aboutsOf(seen, extra.book?.cast ?? extra.stats ?? cast),
    leaves: usuallyLeave(seen),
    story: !!extra.book?.story || (extra.book?.cast ?? extra.stats ?? []).some((c) => !!c.bio?.playedBy),
    stills: Object.fromEntries(seen.flatMap((e) => (e.still ? [[e.number, e.still] as const] : []))),
  };
}

/** Who each seen episode's write-up is about, for the ones where nobody left (words.ts stripBox: a standout still comes first). */
function aboutsOf(seen: EpisodeRow[], people: (Named & { photo: string | null })[]): Lab["about"] {
  const known = namesIn(seen.map((e) => e.summary ?? ""));
  return Object.fromEntries(
    seen.flatMap((e) => {
      if (e.out?.length || !(e.headline || e.summary)) return [];
      const who = writtenAbout(e, people, known);
      const words = who && boxWords(who.line, who);
      return words ? [[e.number, { name: who.name, photo: people.find((c) => c.name === who.name)?.photo ?? null, words }] as const] : [];
    })
  );
}

/** "28.5": a score, never a long tail of decimals. */
const score = (n: number) => String(Math.round(n * 10) / 10);

/** The night's moments by episode: each stat anyone had in it, who had it, the rarest first, the three rarest an episode. A win the episode
 *  already names its winner for (`seen`'s own: Immunity, a Daily Challenge) is left to it. What everybody's given is no moment: a part's scores
 *  are its best three, with what they scored. */
function momentsOf(book: SeasonStats | null, mark: number, seen: EpisodeRow[]): Lab["moments"] {
  if (!book) return {};
  const amounts = new Set(book.stats.filter((s) => s.amount).map((s) => s.key));
  const name = new Map(book.stats.map((s) => [s.key, s.name]));
  const told = new Map(seen.map((e) => [e.number, (e.happened ?? []).map((h) => h.label.toLowerCase())]));
  const isTold = (ep: number, label: string) => {
    const won = / ?won (?:the )?(.+)$/i.exec(label)?.[1].toLowerCase();
    return /immunity|reward/i.test(label) || (!!won && !!told.get(ep)?.some((l) => won === l || partName(won).toLowerCase() === l));
  };
  const by = new Map<number, Map<string, string[]>>();
  const best = new Map<number, { label: string; who: string[] }[]>();
  for (const s of book.stats) {
    const part = s.amount ? scoredAt(s.name) : null;
    if (!part) continue;
    const at = new Map<number, { n: number; first: string }[]>();
    for (const c of book.cast) for (const [ep, key, , n] of c.events ?? []) if (key === s.key && ep <= mark) at.set(ep, [...(at.get(ep) ?? []), { n, first: c.first }]);
    for (const [ep, all] of at) best.set(ep, [...(best.get(ep) ?? []), { label: `Best at the ${part.replace(/^the /i, "")}`, who: all.sort((a, b) => b.n - a.n).slice(0, 3).map((x) => `${x.first} ${score(x.n)}`) }]);
  }
  for (const c of book.cast)
    for (const [ep, key] of c.events ?? []) {
      if (ep > mark || key === "points" || amounts.has(key) || !name.has(key) || isTold(ep, name.get(key)!)) continue;
      const m = by.get(ep) ?? new Map<string, string[]>();
      const who = m.get(key) ?? [];
      if (!who.includes(c.first)) who.push(c.first);
      m.set(key, who);
      by.set(ep, m);
    }
  return Object.fromEntries(
    [...new Set([...best.keys(), ...by.keys()])].map((ep) => [
      ep,
      [...(best.get(ep) ?? []), ...[...(by.get(ep) ?? [])].sort((a, b) => a[1].length - b[1].length).map(([key, who]) => ({ label: name.get(key)!, who }))].slice(0, 3),
    ])
  );
}

/** What the season calls each person where room is short: what they go by (season_cast.goes_by), else their first name, whole where two
 *  share one (the stats read's `first`). It used to guess a surname from the write-ups where the season said nothing, on Tonight alone:
 *  "Carter" on every card and sheet was "Krull" in the final order (the check). The desk's Goes by, or the cast research, says it. */
const calledBy = (cast: CastStat[]): Record<string, string> => Object.fromEntries(cast.map((c) => [c.name, c.first]));

/** Each seen episode's standout: the most points that episode by the show's rulebook (the stats read's events), their rarest moment
 *  (`moment` in short, the strip's box's second line: fix 3; `momentLong` whole, for its label). */
function standoutsOf(book: SeasonStats | null, mark: number): Lab["standouts"] {
  if (!book) return {};
  const name = new Map(book.stats.map((s) => [s.key, s.name]));
  // What a part of the show builds is said with the part ("Won HOH", never "Won"); a short name that's only the start of the whole one ("Helped another",
  // of "Helped another department") gives way to it, for the box to stop where a phrase does.
  const own = (s: { name: string; short?: string }) => (!s.short || s.name.toLowerCase().startsWith(s.short.toLowerCase()) ? s.name : leans(s.short) ? saysWhat(s.name) : s.short);
  const short = new Map(book.stats.map((s) => [s.key, resultIn(s.name, book.castOne) ?? own(s)]));
  // (A part's score is what they scored: "Scored 36". Any other amount is no moment a box could say.)
  const amounts = new Set(book.stats.filter((s) => s.amount).map((s) => s.key));
  const scoreAt = (key: string) => (amounts.has(key) ? scoredAt(name.get(key)!) : null);
  const says = (e: [number, string, number, number]) => (amounts.has(e[1]) ? (scoreAt(e[1]) ? `Scored ${score(e[3])}` : "") : short.get(e[1])!);
  const saysLong = (e: [number, string, number, number]) => (scoreAt(e[1]) ? `scored ${score(e[3])} at the ${scoreAt(e[1])}` : name.get(e[1])!);
  // How many had each stat each episode: the rarer, the more it says about the night.
  const seen = new Map<string, number>();
  for (const c of book.cast) for (const [ep, key] of c.events ?? []) if (ep <= mark) seen.set(`${ep}:${key}`, (seen.get(`${ep}:${key}`) ?? 0) + 1);
  const out: Lab["standouts"] = {};
  for (let ep = 1; ep <= mark; ep++) {
    let best: Lab["standouts"][number] | null = null;
    for (const c of book.cast) {
      const mine = (c.events ?? []).filter((e) => e[0] === ep);
      if (!mine.length) continue;
      const points = mine.reduce((t, e) => t + (e[2] ?? 0), 0);
      // Their rarest moment that a box can say whole; none does: the rarest, for the label.
      const all = mine.filter((e) => e[1] !== "points" && name.has(e[1])).sort((a, b) => (seen.get(`${ep}:${a[1]}`) ?? 0) - (seen.get(`${ep}:${b[1]}`) ?? 0));
      const rare = all.find((e) => boxMoment(says(e))) ?? all[0];
      if (!best || points > best.points) best = { name: c.name, photo: c.photo, moment: rare ? says(rare) || null : null, momentLong: rare ? saysLong(rare) : null, points };
    }
    if (best) out[ep] = best;
  }
  return out;
}

/** Names whole, never cut: up to `max`, then "and 4 more" (a list too long for its line says fewer). */
export function names(list: string[], max = 2): string {
  if (list.length <= max) return list.length === 2 ? `${list[0]} and ${list[1]}` : list.join(", ");
  return `${list.slice(0, max).join(", ")} and ${list.length - max} more`;
}

/** "Wed, Nov 11": when an episode aired. */
export const aired = (at: string | null | undefined) => (at ? new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : null);

/** "Carter" from "Carter Krull"; "Kilby" where the season says so (cast-name.js). */
export const first = called;

export { nth } from "./words";

/** Each tribe still in, with its people, biggest first. */
export function tribesOf(cast: LabCast[]): { name: string; colour: string | null; people: LabCast[] }[] {
  const by = new Map<string, { name: string; colour: string | null; people: LabCast[] }>();
  for (const c of cast) {
    const k = c.tribe?.name ?? "—";
    if (!by.has(k)) by.set(k, { name: k, colour: c.tribe?.colour ?? null, people: [] });
    by.get(k)!.people.push(c);
  }
  return [...by.values()].sort((a, b) => b.people.length - a.people.length || a.name.localeCompare(b.name));
}

/** The immunity and reward winners of an episode, as the episodes read names them. */
export function winnersOf(e: EpisodeRow | null) {
  return (e?.happened ?? []).map((h) => ({ label: h.label, faces: h.winners.map((w) => w.face).filter((f): f is NonNullable<typeof f> => !!f), names: h.winners.map((w) => w.name) }));
}
