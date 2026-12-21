"use client";

// The Tonight lab's one read of a show (the Impeccable-only Tonight pass, 2026-12-21; docs/design-round/tonight-impeccable/): what each
// direction draws, from the same reads Tonight has (useShow: the space, the episodes read, your games), nothing of its own. Dev only.
import type { EpisodeRow } from "@/lib/server/season-episodes";
import type { CastFace, GameView } from "../../data";
import { latestSeen } from "../../show/night";
import type { ShowData } from "../../screens/show-space";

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
  finals: { leagueId: string; name: string; place: number | null; of: number; won: boolean }[];
}

const castOf = (play: GameView[] | null): LabCast[] => {
  // The game whose cast is the season's whole (every game's is; the longest list wins a game over a span).
  const g = (play ?? []).slice().sort((a, b) => (b.cast?.length ?? 0) - (a.cast?.length ?? 0))[0];
  return (g?.cast ?? []).slice();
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

export function labOf(show: ShowData, now = Date.now(), forced?: Stage | null): Lab {
  const h = show.header;
  const total = h?.episodeCount ?? show.latestAired;
  const eps = show.episodes?.episodes ?? [];
  const seen = eps.filter((e) => e.status === "seen").sort((a, b) => a.number - b.number);
  const n = latestSeen(show);
  const last = (n && seen.find((e) => e.number === n)) || seen[seen.length - 1] || null;
  const cast = castOf(show.play);
  const stillIn = cast.filter((c) => !c.left).sort((a, b) => (a.tribe?.name ?? "").localeCompare(b.tribe?.name ?? "") || a.name.localeCompare(b.name));
  const gone = cast.filter((c) => c.left).sort((a, b) => (a.place ?? 99) - (b.place ?? 99));
  // (The winner and the finalists are `left` once the finale's seen: they lead the order by place.)
  const stage = forced ?? stageOf(show, now);
  const winner = stage === "complete" ? (cast.find((c) => c.won || c.place === 1) ?? null) : null;
  const games = (show.play ?? []).filter((g) => g.yourRole !== null || g.you);
  const finals = games.map((g) => ({ leagueId: g.leagueId, name: g.name, place: g.you?.place ?? null, of: g.table.length, won: g.you?.place === 1 }));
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
  };
}

/** "Carter" from "Carter Krull". */
export const first = (name: string) => name.split(" ")[0];

/** "14th". */
export function nth(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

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
