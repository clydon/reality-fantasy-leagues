// What the week is laid out from (src/lib/game/guide.ts): my shows and the couch's as it takes them, and the couch's planned nights. Pure: Home's
// week (lib/hub/below.ts) and today's Home's guide (hub/guide.tsx) both read it.
import type { GuidePlan, GuideShow } from "@/lib/game/guide";
import { epName, showWords } from "@/lib/game/show-words";
import { plainName as plain } from "../couch/where";
import type { Couch, HiddenShow, Home } from "../data";
import { showOfMove } from "./next-show";

/** Whether a hidden row is this show (by the show, or by its listing). */
export const hides = (h: HiddenShow, show: { id: string; tvmazeId?: number | null }) => (h.showId != null && h.showId === show.id) || (h.tvmazeId != null && h.tvmazeId === show.tvmazeId);

/** A sport's games in sports words (Home's piece; the map's plainly wrong 8: "Chiefs, 2026 Season · Ep 3 · aired"): a team's game by its
 *  matchup ("Bills at Chiefs") over its week ("Week 12"); a league's week (a slate) by the league ("NFL") over the week. */
function sportNames(s: Pick<Home["shows"][number], "show" | "week" | "gameNames">): GuideShow["names"] {
  if (s.show.kind !== "sport") return undefined;
  const words = showWords(s.show.terms, s.gameNames);
  const league = plain(s.show.name).replace(/\s+\d{4}(\s+season)?$/i, "");
  const out: NonNullable<GuideShow["names"]> = {};
  for (const e of s.week ?? []) {
    const g = s.gameNames?.[e.number];
    if (g) out[e.number] = { name: g.short, line: g.long.startsWith(`${g.short}, `) ? g.long.slice(g.short.length + 2) : league };
    else out[e.number] = { name: league, line: epName(words, e.number, "long") };
  }
  return out;
}

/** Your shows (what you follow or play) and the couch's you don't follow (what its people watch openly), as the guide takes them. */
export function guideShows(home: Home, couch: Couch | null): GuideShow[] {
  const members = couch?.members ?? [];
  const facesOf = (seasonId: string) => members.filter((m) => m.watching.includes(seasonId)).map((m) => ({ userId: m.userId, name: m.name }));
  // The episode each of your moves is for (Up next's when the move doesn't say).
  const due = new Map<string, number>();
  for (const m of home.moves) {
    const s = showOfMove(home, m);
    const n = m.episode ?? s?.upNext?.number;
    if (s && n != null && !(due.get(s.seasonId)! <= n)) due.set(s.seasonId, n);
  }
  // A game's going on a season: one of yours, or the couch's (not archived).
  const gamesOn = (seasonId: string, mine: Home["shows"][number]["games"] = []) =>
    [...mine, ...(couch?.games ?? [])].some((g) => g.seasonId === seasonId && !g.archived);
  const yours: GuideShow[] = home.shows
    .filter((s) => s.following || s.games.length)
    .map((s) => ({
      seasonId: s.seasonId,
      name: plain(s.show.name),
      seasonNumber: s.seasonNumber, seasonCalled: s.seasonCalled,
      artUrl: s.show.artUrl,
      release: s.release,
      week: s.week ?? [],
      tie: s.games.length ? "plays" : "watches",
      faces: facesOf(s.seasonId),
      dueEpisode: due.get(s.seasonId) ?? null,
      games: gamesOn(s.seasonId, s.games),
      names: sportNames(s),
    }));
  const hidden = home.guideHidden ?? [];
  const theirs: GuideShow[] = (home.couchShows ?? [])
    .filter((s) => members.some((m) => m.userId !== home.user.id && m.watching.includes(s.seasonId)) && !hidden.some((h) => hides(h, s.show)))
    .map((s) => ({
      seasonId: s.seasonId,
      name: plain(s.show.name),
      seasonNumber: s.seasonNumber, seasonCalled: s.seasonCalled,
      artUrl: s.show.artUrl,
      release: s.release,
      week: s.week ?? [],
      tie: "couch",
      faces: facesOf(s.seasonId),
      dueEpisode: null,
      games: gamesOn(s.seasonId),
      names: sportNames(s),
    }));
  return [...yours, ...theirs];
}

/** The couch's planned nights as the guide takes them: not one you can't make, nor (unless you're in it) one for a show you hid. */
export function guidePlans(home: Home, couch: Couch | null): GuidePlan[] {
  if (!couch) return [];
  const hidden = home.guideHidden ?? [];
  return (home.plans ?? [])
    .filter((p) => p.couchId === couch.id && p.you !== "out" && (p.you || !hidden.some((h) => h.showId === p.showId)))
    .map((p) => ({
      id: p.id,
      seasonId: p.seasonId,
      name: p.name,
      seasonNumber: p.seasonNumber, seasonCalled: p.seasonCalled,
      artUrl: p.artUrl,
      episode: p.episode,
      how: p.how,
      at: Date.parse(p.startsAt),
      endsAt: Date.parse(p.endsAt),
      faces: p.people.filter((x) => x.answer === "in").map((x) => ({ userId: x.userId, name: x.name })),
      you: p.you === "out" ? null : p.you,
    }));
}
