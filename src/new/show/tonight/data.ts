"use client";

// The Tonight lab's one read of a show (the Impeccable-only Tonight pass, 2026-12-21; docs/design-round/tonight-impeccable/): what each
// direction draws, from the same reads Tonight has (useShow: the space, the episodes read, your games), nothing of its own. Dev only.
import { called } from "@/lib/game/cast-name.js";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import type { CastFace, CastStat, GameView, SeasonStats } from "../../data";
import { latestSeen } from "../../show/night";
import type { ShowData } from "../../screens/show-space";
import { finalWords, shortMoment } from "./words";
import { glanceOf } from "@/lib/game/glance";
import { glanceHow } from "@/lib/game/modules";

/** Where the season is for you: an episode to come tonight or soon (pre), just after one (after), or the whole thing seen (complete). */
export type Stage = "pre" | "after" | "complete";

export type LabCast = CastFace;

export interface Lab {
  stage: Stage;
  show: { name: string; season: number | null; art: string | null; backdrop: string | null; total: number };
  /** The next episode to air, while there is one. */
  next: { n: number; at: number | null; live: boolean } | null;
  /** The last episode you've seen, with what happened in it (the episodes read's, spoiler-safe). */
  last: EpisodeRow | null;
  /** Every episode you've seen, oldest first. */
  seen: EpisodeRow[];
  /** The cast at your mark, in the order they'd finish (still in first, by tribe; then who left, latest first). */
  cast: LabCast[];
  stillIn: LabCast[];
  /** The season's winner, once you've seen the finale. */
  winner: LabCast | null;
  /** Your games here (Tonight's game cards' data, which move to Games). */
  games: GameView[];
  /** Your place in each game, for the one slim line at the season's end. */
  finals: { leagueId: string; name: string; won: boolean; words: string }[];
  /** You only watch here: no game of yours on the season (every direction must read whole without one). */
  watcher: boolean;
  /** The episode you've seen through (0 before the premiere). */
  mark: number;
  /** Seen episodes' titles from the listings (the episodes read's, or the lab's page's; only those up to your mark are kept). */
  titles: Record<number, string>;
  /** Each seen episode's moments, from the season's stats (what the results recorded, by the rulebook's names): the rarest first,
   *  so a show with nobody leaving (Below Deck) still has its night's story. Never past your mark (the stats read stops there). */
  moments: Record<number, { label: string; who: string[] }[]>;
  /** A 2.0: each person's short name: what the season says they go by (cast-name.js), else, until it says, what its own words call them
   *  (calledBy); anyone neither holds falls back to the first word. */
  short: Record<string, string>;
  /** A 2.0: each seen episode's standout, for a show (or a week) with nobody leaving: who scored most by the show's own rulebook that
   *  episode, and their rarest moment in it. Never past your mark. */
  standouts: Record<number, { name: string; photo: string | null; moment: string | null; momentLong: string | null; points: number }>;
}

const castOf = (play: GameView[] | null, stats: CastStat[] | null, tribes: Map<string, string | null>): LabCast[] => {
  // The game whose cast is the season's whole (every game's is; the longest list wins a game over a span).
  const g = (play ?? []).slice().sort((a, b) => (b.cast?.length ?? 0) - (a.cast?.length ?? 0))[0];
  if (g?.cast?.length) return g.cast.slice();
  // Someone who only watches: the season's cast at their mark, from the stats read (the Cast tab's), its places the season's.
  const all = stats ?? [];
  const gone = all.filter((c) => c.out != null).sort((a, b) => (a.out ?? 0) - (b.out ?? 0) || Number(a.finish === "won") - Number(b.finish === "won"));
  return all.map((c) => ({
    id: c.name,
    name: c.name,
    photo: c.photo,
    tribe: c.group ? { name: c.group, colour: tribes.get(c.group) ?? "#6b778f" } : null,
    left: c.out != null,
    won: c.finish === "won",
    knocked: c.out != null && !c.finish,
    out: c.out,
    place: c.out != null ? (c.place ?? all.length - gone.indexOf(c)) : null,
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

export function labOf(show: ShowData, now = Date.now(), forced?: Stage | null, extra: { stats?: CastStat[] | null; book?: SeasonStats | null; titles?: Record<number, string> } = {}): Lab {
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
  const stillIn = cast.filter((c) => !c.left).sort((a, b) => (a.tribe?.name ?? "").localeCompare(b.tribe?.name ?? "") || a.name.localeCompare(b.name));
  const gone = cast.filter((c) => c.left).sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  // (The winner and the finalists are `left` once the finale's seen: they lead the order by place.)
  const stage = forced ?? stageOf(show, now);
  const winner = stage === "complete" ? (cast.find((c) => c.won || c.place === 1) ?? null) : null;
  const games = (show.play ?? []).filter((g) => g.yourRole !== null || g.you);
  // (A stage of a game is its game's; one stopped before the end has no finish.)
  const finals = games.filter((g) => !g.stageOf && (g.over || !g.archived)).map((g) => {
    const won = g.coop ? g.coop.result === "won" : g.table.length > 1 && g.you?.place === 1;
    const tied = !g.coop && !g.teams?.set && g.table.filter((r) => r.place === g.you?.place).length > 1;
    return { leagueId: g.leagueId, name: g.name, won, words: finalWords({ name: g.name, won, tied, lost: g.coop?.result === "lost", place: g.table.length > 1 ? (g.you?.place ?? null) : null, how: won ? glanceHow(glanceOf(g), g) : null }) };
  });
  const up = show.upNext;
  return {
    stage,
    show: { name: h?.show.name.replace(/^ZT\s+/, "") ?? "", season: h?.seasonNumber ?? null, art: h?.show.artUrl ?? null, backdrop: h?.show.backdropUrl ?? null, total },
    next: up ? { n: up.number, at: up.airAt ? Date.parse(up.airAt) : null, live: !!up.live } : null,
    last,
    seen,
    cast: [...stillIn, ...gone],
    stillIn,
    winner,
    games,
    finals,
    watcher: games.length === 0,
    mark: n ?? 0,
    // The episodes read carries a seen episode's title (season-episodes.ts: only up to your mark); the lab's page passes the listings'.
    titles: Object.fromEntries([...seen.flatMap((e) => (e.title ? [[e.number, e.title] as const] : [])), ...Object.entries(extra.titles ?? {}).filter(([k]) => +k <= (n ?? 0))]),
    moments: momentsOf(extra.book ?? null, n ?? 0),
    short: calledBy(extra.book?.cast ?? extra.stats ?? [], seen),
    standouts: standoutsOf(extra.book ?? null, n ?? 0),
  };
}

/** The night's moments by episode: each stat anyone had in it, who had it, the rarest first (immunity and reward are the episode's
 *  own winners already, so they're left to them), the three rarest an episode. */
function momentsOf(book: SeasonStats | null, mark: number): Lab["moments"] {
  if (!book) return {};
  const name = new Map(book.stats.map((s) => [s.key, s.name]));
  const by = new Map<number, Map<string, string[]>>();
  for (const c of book.cast)
    for (const [ep, key] of c.events ?? []) {
      if (ep > mark || key === "points" || !name.has(key) || /immunity|reward/i.test(name.get(key)!)) continue;
      const m = by.get(ep) ?? new Map<string, string[]>();
      const who = m.get(key) ?? [];
      if (!who.includes(c.first)) who.push(c.first);
      m.set(key, who);
      by.set(ep, m);
    }
  return Object.fromEntries(
    [...by].map(([ep, m]) => [ep, [...m].sort((a, b) => a[1].length - b[1].length).slice(0, 3).map(([key, who]) => ({ label: name.get(key)!, who }))])
  );
}

/**
 * What the show calls each person (the defect "names that differ across screens": the strip said "Danny" where the episode's own
 * sentence and the couch said "Kilby"): what the season says they go by (season_cast.goes_by), from Episode 1. Where it says nothing,
 * a guess for Tonight alone: the stats read's short name (a first name, unless two share it), unless the season's own
 * words up to your mark (its headlines and write-ups) call them by their surname alone more often than by their first name alone
 * (a full name, "Danny Kilby", counts for neither: the check found "Danny" kept because the write-up named him in full once).
 */
function calledBy(cast: CastStat[], seen: EpisodeRow[]): Record<string, string> {
  const words = seen.map((e) => `${e.headline ?? ""} ${e.summary ?? ""}`).join(" ");
  const count = (w: string) => (w.length > 1 ? (words.match(new RegExp(`\\b${w.replace(/[^\w'-]/g, "")}\\b`, "g")) ?? []).length : 0);
  const both = (a: string, b: string) => (words.match(new RegExp(`\\b${a.replace(/[^\w'-]/g, "")} ${b.replace(/[^\w'-]/g, "")}\\b`, "g")) ?? []).length;
  const taken = new Set(cast.map((c) => c.first));
  return Object.fromEntries(
    cast.map((c) => {
      if (c.goesBy) return [c.name, c.first];
      const parts = c.name.split(" ");
      const last = parts.length > 1 ? parts[parts.length - 1] : null;
      const full = last ? both(parts[0], last) : 0;
      const surname = last && count(last) - full > count(parts[0]) - full && !taken.has(last) ? last : null;
      // A two-word first name ("Thien An Nguyen"), when the season's words use both.
      const two = parts.length > 2 && words.includes(`${parts[0]} ${parts[1]}`) ? `${parts[0]} ${parts[1]}` : null;
      return [c.name, surname ?? two ?? c.first];
    })
  );
}

/** Each seen episode's standout: the most points that episode by the show's rulebook (the stats read's events), their rarest moment
 *  (`moment` in short, the strip's box's second line: fix 3; `momentLong` whole, for its label). */
function standoutsOf(book: SeasonStats | null, mark: number): Lab["standouts"] {
  if (!book) return {};
  const name = new Map(book.stats.map((s) => [s.key, s.name]));
  const short = new Map(book.stats.map((s) => [s.key, shortMoment(s.name, s.short)]));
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
      const rare = mine.filter((e) => e[1] !== "points" && name.has(e[1])).sort((a, b) => (seen.get(`${ep}:${a[1]}`) ?? 0) - (seen.get(`${ep}:${b[1]}`) ?? 0))[0];
      if (!best || points > best.points) best = { name: c.name, photo: c.photo, moment: rare ? short.get(rare[1])! : null, momentLong: rare ? name.get(rare[1])! : null, points };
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

/** The first answer (the user, 2026-12-21: "what episode you've watched/what's next"): where you are, and what's next and when. */
export function whereWords(lab: Lab, now: number): { watched: string; next: string | null; when: string | null } {
  const watched = lab.stage === "complete" ? `You've watched all ${lab.show.total}` : lab.mark ? `You've watched Episode ${lab.mark}` : "You haven't started";
  if (!lab.next || lab.stage === "complete") return { watched, next: lab.stage === "complete" ? "The season is over" : null, when: null };
  const t = lab.next.at ? countdown(lab.next.at, now) : null;
  const tonight = lab.stage === "pre" && t && lab.next.at! - now < 30 * 3600_000;
  return {
    watched,
    next: lab.next.live ? `Episode ${lab.next.n} is on now` : tonight ? `Episode ${lab.next.n} tonight` : `Next: Episode ${lab.next.n}`,
    when: lab.next.live ? null : t ? (tonight ? `${t.small} · in ${t.big}` : `${t.small} · in ${t.big}`) : "Date to come",
  };
}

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

/** "in 9h 12m", "in 42m", "Thu 8:00 PM". */
export function countdown(at: number, now: number): { big: string; small: string } {
  const ms = at - now;
  if (ms <= 0) return { big: "On now", small: "" };
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  if (h >= 30) {
    const d = Math.round(ms / 86_400_000);
    return { big: `${d} days`, small: new Date(at).toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit" }) };
  }
  return { big: h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`, small: new Date(at).toLocaleString("en-US", { hour: "numeric", minute: "2-digit" }) };
}
