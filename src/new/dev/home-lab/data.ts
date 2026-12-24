"use client";

// The home lab's one read of the couch across its shows (the hub, round 2: docs/design-round/hub-r2-intent.md), what each direction
// draws, from the app's own reads: the home (marks, airings, moves), the couch's hub (who's watching, games, the table), and per show
// its episodes, stats, chat and GIFs as far as you've seen. Dev only. The build would fold the per-show reads into the first two (the
// intent paper's "What it costs to load"); here they're the routes that exist, so every fact and every spoiler guard is the real one.
import { useQueries } from "@tanstack/react-query";
import type { EpisodeGifsRead, SeasonStats, Couch, CouchHub, CouchShow, Home, HomeShow, Move, SeasonEpisodes } from "../../data";
import { useStatsFor } from "../../data";
import type { CouchChat } from "@/lib/server/couch-chat";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { plainName } from "../../couch/where";
import { movesByDue } from "../../hub/next-show";

export interface Mark {
  id: string;
  name: string;
  you: boolean;
  seen: number;
}
export interface Line {
  id: string;
  who: { id: string; name: string; you: boolean };
  text: string;
  at: number;
}
export interface Face {
  name: string;
  short: string;
  photo: string | null;
  colour: string | null;
  won?: boolean;
}
/** The last episode of a show you've seen, as the couch would talk about it. */
export interface Story {
  n: number;
  at: number | null;
  headline: string;
  /** Who it's about: who left, the winner, else whoever stood out (`out` false); empty: the show's art. */
  faces: Face[];
  out: boolean;
  /** The season's last episode, its winner known. */
  finale: boolean;
  talk: Line[];
  gifs: { who: { id: string; name: string; you: boolean }; url: string; title: string }[];
}
export interface Stat {
  key: string;
  n: number;
  name: string;
  who: Face;
  /** The three who have the most of it, the leader first. */
  top: { short: string; n: number }[];
  /** How far it stands out, to choose between shows. */
  score: number;
}
export interface HubShow {
  seasonId: string;
  name: string;
  season: number | null;
  label: string;
  art: string | null;
  backdrop: string | null;
  /** The season's length, as far as it's known. */
  total: number;
  latest: number;
  /** Your mark; null: you don't follow it. */
  seen: number | null;
  over: boolean;
  next: { n: number; at: number | null; live: boolean } | null;
  /** Everyone on the couch who shares where they are on it, you first. */
  marks: Mark[];
  /** Out, and not seen by you: the next one, how many, and when it aired. */
  ready: { n: number; count: number; at: number | null } | null;
  /** Talk past your mark: how many messages wait. */
  waits: number;
  story: Story | null;
  stat: Stat | null;
  moves: Move[];
  /** Results in for a game of yours, to reveal. */
  reveal: number | null;
}
export interface HubModel {
  me: { id: string; name: string };
  couch: Couch | null;
  people: { id: string; name: string; you: boolean }[];
  /** Yours, the soonest airing first, then the rest by their last episode. */
  shows: HubShow[];
  /** The couch's that you don't follow. */
  theirs: HubShow[];
  moves: Move[];
  /** Everyone but you shares where they are on something you both could: "everyone" may be said. */
  allShare: boolean;
  /** You've told it nothing yet: no mark on any show. */
  fresh: boolean;
  /** Your name on a game, and following nothing (from a friend's link). */
  guestGame: { name: string; show: HubShow; with: string[] } | null;
  watching: CouchHub["watching"];
  hub: CouchHub | undefined;
  home: Home;
}

const get = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status}`);
  return r.json();
};
const firstOf = (name: string) => name.split(" ")[0];

/** A show's own reads, past the two the hub has: read for every show of yours and the couch's. */
function useShowReads(ids: string[], couchId: string | null) {
  const q = couchId ? `?couch=${couchId}` : "";
  const episodes = useQueries({ queries: ids.map((id) => ({ queryKey: ["new-design", "episodes", id, couchId], queryFn: () => get<SeasonEpisodes>(`/api/seasons/${id}/episodes${q}`), staleTime: 60_000 })) });
  const chats = useQueries({ queries: ids.map((id) => ({ queryKey: ["home-lab", "chat", id, couchId], queryFn: () => get<CouchChat>(`/api/seasons/${id}/chat${q}`), enabled: !!couchId, staleTime: 60_000 })) });
  const stats = useStatsFor(ids, couchId);
  const last = ids.map((_, i) => lastSeen(episodes[i].data)?.number ?? null);
  const gifs = useQueries({ queries: ids.map((id, i) => ({ queryKey: ["home-lab", "gifs", id, couchId, last[i]], queryFn: () => get<EpisodeGifsRead>(`/api/seasons/${id}/gifs/${last[i]}${q}`), enabled: last[i] != null, staleTime: 60_000 })) });
  const ready = episodes.every((e) => e.isFetched) && stats.every((s) => s.isFetched) && (!couchId || chats.every((c) => c.isFetched)) && gifs.every((g, i) => last[i] == null || g.isFetched);
  return { ready, by: new Map(ids.map((id, i) => [id, { episodes: episodes[i].data, chat: chats[i].data, stats: stats[i].data, gifs: gifs[i].data }])) };
}
type Reads = ReturnType<typeof useShowReads>["by"] extends Map<string, infer R> ? R : never;

const lastSeen = (e: SeasonEpisodes | undefined): EpisodeRow | null =>
  [...(e?.episodes ?? [])].filter((x) => x.status === "seen" || (x.status === "aired" && x.watched)).sort((a, b) => b.number - a.number)[0] ?? null;

/** "Lewis Lost the Coin Flip and Left" → "Lewis lost the coin flip and left": the research writes some of its headlines in title case. The
 *  cast's own names, and the words a name is made of, keep theirs. */
function sentence(headline: string, names: Set<string>): string {
  const words = headline.split(" ");
  const caps = words.slice(1).filter((w) => /^[A-Z]/.test(w)).length;
  if (caps < (words.length - 1) * 0.6) return headline;
  return words.map((w, i) => (i === 0 || names.has(w.replace(/[^A-Za-z]/g, "")) || /^[A-Z]{2,}$/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1))).join(" ");
}

function storyOf(name: string, total: number, over: boolean, r: Reads | undefined, me: string): Story | null {
  const e = lastSeen(r?.episodes);
  if (!e) return null;
  const cast = r?.stats?.cast ?? [];
  const photo = (n: string) => cast.find((c) => c.name === n)?.photo ?? null;
  const short = (n: string) => cast.find((c) => c.name === n)?.first ?? firstOf(n);
  const names = new Set([...cast.flatMap((c) => c.name.split(" ")), "Shot", "Dark", "Captain", "Chef", "Round", "Table"]);
  const outs = e.out ?? [];
  const finale = over && e.number >= total;
  const winners = finale ? cast.filter((c) => c.finish === "won") : [];
  const face = (n: string, p: string | null, colour: string | null = null, won = false): Face => ({ name: n, short: short(n), photo: p ?? photo(n), colour, won });
  // Who it's about: the winner; else who left; else whoever scored most by the show's own rulebook that night.
  let faces: Face[] = winners.map((w) => face(w.name, w.photo, null, true));
  if (!faces.length) faces = outs.filter((o) => o.knocked).map((o) => face(o.name, o.photo, o.tribe?.colour ?? null));
  const out = !winners.length && faces.length > 0;
  if (!faces.length && cast.length) {
    const best = cast.map((c) => ({ c, pts: (c.events ?? []).filter((x) => x[0] === e.number).reduce((t, x) => t + (x[2] ?? 0), 0) })).sort((a, b) => b.pts - a.pts)[0];
    if (best && best.pts > 0) faces = [face(best.c.name, best.c.photo)];
  }
  const written = e.headline ? sentence(e.headline, names) : null;
  const headline = winners.length
    ? `${winners.length > 2 ? `${winners.length} of them` : winners.map((w) => short(w.name)).join(" and ")} won ${name}`
    : (written ?? (out ? `${faces.map((f) => f.short).join(" and ")} left` : (e.title ? `“${e.title}”` : `Episode ${e.number}`)));
  const at = e.airAt ? Date.parse(e.airAt) : null;
  const talk = (r?.chat?.messages ?? [])
    .filter((m) => m.type === "message" && m.text && !m.gif && (at == null || Date.parse(m.at) >= at))
    .map((m) => ({ id: m.id, who: { id: m.userId ?? "", name: firstOf(m.name), you: m.userId === me }, text: m.text!, at: Date.parse(m.at) }));
  const g = r?.gifs;
  const gifs = [
    ...(g?.people ?? []).map((p) => ({ who: { id: p.userId, name: firstOf(p.name), you: false }, url: p.gif.url, title: p.gif.title })),
    ...(g?.mine ? [{ who: { id: me, name: "You", you: true }, url: g.mine.url, title: g.mine.title }] : []),
  ];
  return { n: e.number, at, headline, faces, out, finale, talk, gifs };
}

/** Its name inside a sentence of numbers ("Voted with the majority" → "voted with the majority"). */
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/** The one number worth stopping for: the stat one person leads by most, up to your mark, on the season's own table (never a game's
 *  points, never an amount); someone still in before someone who's left. */
function statOf(stats: SeasonStats | undefined): Stat | null {
  if (!stats) return null;
  let best: Stat | null = null;
  for (const s of stats.stats) {
    if (s.key === "points" || s.amount) continue;
    const rows = stats.cast.map((c) => ({ c, n: c.counts[s.key] ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    const [a, b] = rows;
    if (!a || a.n < 3 || (b && b.n === a.n)) continue;
    const score = (a.n - (b?.n ?? 0)) / Math.sqrt(a.n) + (a.c.out == null || a.c.finish ? 0.4 : 0) + (rows.length < 6 ? 0.2 : 0);
    if (!best || score > best.score)
      best = { key: s.key, n: a.n, name: lower(s.name), who: { name: a.c.name, short: a.c.first, photo: a.c.photo, colour: stats.groups?.find((g) => g.name === a.c.group)?.colour ?? null }, top: rows.slice(0, 3).map((x) => ({ short: x.c.first, n: x.n })), score };
  }
  return best;
}

/** The number worth stopping for across your shows: the one that stands out most. */
export const bestStat = (shows: HubShow[]) => shows.filter((s) => s.stat).sort((a, b) => b.stat!.score - a.stat!.score)[0];

/** Names as people say a show: "Traitors 5", its first word dropped where it's The. */
export const shortShow = (name: string) => name.replace(/^The /, "");

export function useHubModel(home: Home | undefined, couch: Couch | null, hub: CouchHub | undefined): { model: HubModel | null; ready: boolean } {
  const isShow = (s: { show: { kind: string } }) => s.show.kind !== "sport";
  const mine = (home?.shows ?? []).filter((s) => isShow(s) && (s.following || s.games.length));
  const theirs = (home?.couchShows ?? []).filter((s) => isShow(s) && couch?.members.some((m) => m.userId !== home?.user.id && m.watching.includes(s.seasonId)));
  const reads = useShowReads([...mine.map((s) => s.seasonId)], couch?.id ?? null);
  if (!home) return { model: null, ready: false };
  const me = home.user.id;
  const members = couch?.members ?? [];
  const others = members.filter((m) => m.userId !== me);
  const people = [{ id: me, name: home.user.name, you: true }, ...others.map((m) => ({ id: m.userId, name: firstOf(m.name), you: false }))];
  const moves = movesByDue(home.moves);
  const build = (s: HomeShow | CouchShow, yours: boolean): HubShow => {
    const total = Math.max(s.episodeCount ?? 0, s.latestAired, s.upNext?.number ?? 0);
    const own = s as HomeShow;
    const seen = yours ? (own.seenThrough ?? s.latestAired) : null;
    const over = s.status === "completed" || (!s.upNext && !!s.episodeCount && s.latestAired >= s.episodeCount);
    const label = `${plainName(s.show.name)}${s.seasonNumber ? ` ${s.seasonNumber}` : ""}`;
    const r = reads.by.get(s.seasonId);
    const eps = r?.episodes?.episodes ?? [];
    const next = seen == null ? null : seen + 1;
    return {
      seasonId: s.seasonId,
      name: plainName(s.show.name),
      season: s.seasonNumber,
      label,
      art: s.show.artUrl,
      backdrop: s.show.backdropUrl ?? null,
      total,
      latest: s.latestAired,
      seen,
      over,
      next: s.upNext ? { n: s.upNext.number, at: s.upNext.airAt ? Date.parse(s.upNext.airAt) : null, live: s.upNext.live } : null,
      marks: [
        ...(seen != null ? [{ id: me, name: "You", you: true, seen }] : []),
        ...others.filter((m) => m.watching.includes(s.seasonId) && m.at?.[s.seasonId] != null).map((m) => ({ id: m.userId, name: firstOf(m.name), you: false, seen: m.at![s.seasonId] })),
      ],
      ready: next != null && next <= s.latestAired ? { n: next, count: s.latestAired - (seen ?? 0), at: ((a) => (a ? Date.parse(a) : null))(eps.find((e) => e.number === next)?.airAt ?? s.week.find((w) => w.number === next)?.airAt) } : null,
      waits: r?.chat?.fold && (r.chat.fold.couch || r.chat.fold.who.length) ? 1 : 0,
      story: yours ? storyOf(label, total, over, r, me) : null,
      stat: yours ? statOf(r?.stats) : null,
      moves: yours ? moves.filter((m) => own.games.some((g) => g.leagueId === m.leagueId)) : [],
      reveal: yours ? (own.results?.reveal?.episode ?? null) : null,
    };
  };
  const soon = (s: HubShow) => (s.next?.at ?? (s.next ? 9e14 : Infinity));
  const shows = mine.map((s) => build(s, true)).sort((a, b) => soon(a) - soon(b) || (b.story?.at ?? 0) - (a.story?.at ?? 0) || a.name.localeCompare(b.name));
  const game = mine.find((s) => !s.following && s.games.some((g) => g.yourRole && !g.archived));
  const guest = game && mine.every((s) => !s.following) ? game : null;
  return {
    ready: reads.ready,
    model: {
      me: { id: me, name: home.user.name },
      couch,
      people,
      shows,
      theirs: theirs.map((s) => build(s, false)).sort((a, b) => soon(a) - soon(b)),
      moves,
      allShare: others.every((m) => m.watching.length > 0),
      fresh: shows.length > 0 && shows.every((s) => !s.seen),
      guestGame: guest ? { name: guest.games.find((g) => g.yourRole)!.name, show: shows.find((s) => s.seasonId === guest.seasonId)!, with: others.map((m) => firstOf(m.name)) } : null,
      // In the couch's own order, as every list of people here.
      watching: [...(hub?.watching ?? [])].sort((a, b) => people.findIndex((p) => p.id === a.userId) - people.findIndex((p) => p.id === b.userId)),
      hub,
      home,
    },
  };
}

/** "Jordan and Casey", "Jordan, Casey and 4 more". */
export const andNames = (names: string[], few = 3): string => {
  const shown = names.length > few ? [...names.slice(0, few - 1), `${names.length - few + 1} more`] : names;
  return shown.length <= 1 ? (shown[0] ?? "") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
};
/** You first, then the others; the verb agrees ("You and Jordan have", "Jordan has", "You've"). */
export const haveSeen = (marks: Mark[]): string => (marks.length === 1 ? (marks[0].you ? "Only you have" : `${marks[0].name} has`) : `${andNames(marks.map((m) => m.name))} have`);
/** Who's where on an episode: who has seen it, and who hasn't got there. */
export const splitAt = (s: HubShow, n: number) => ({ seen: s.marks.filter((m) => m.seen >= n), behind: s.marks.filter((m) => m.seen < n) });

/** The last thing someone else said about an episode you've seen. */
export const lastWord = (shows: HubShow[]) => shows.flatMap((show) => (show.story ? show.story.talk.filter((line) => !line.who.you).map((line) => ({ show, line })) : [])).sort((a, b) => b.line.at - a.line.at)[0] ?? null;

/** How many episodes everyone on the couch has seen (only while everyone shares where they are, and only on shows all of them watch). */
export const allSeen = (model: HubModel) => (model.people.length < 2 || !model.allShare ? 0 : model.shows.filter((s) => s.marks.length === model.people.length).reduce((t, s) => t + Math.min(...s.marks.map((m) => m.seen)), 0));

/** What two people have both seen, show by show, the furthest along first. */
export const between = (shows: HubShow[], id: string) =>
  shows.flatMap((s) => {
    const you = s.marks.find((m) => m.you);
    const them = s.marks.find((m) => m.id === id);
    const n = you && them ? Math.min(you.seen, them.seen) : 0;
    return n > 0 ? [{ show: s, n, level: you!.seen === them!.seen, you: you!.seen, them: them!.seen }] : [];
  });
