// What Home's week is laid out from (src/lib/game/guide.ts): my shows and the couch's as it takes them, and the couch's planned nights. Pure:
// lib/hub/below.ts reads it.
import type { GuidePlan, GuideShow } from "@/lib/game/guide";
import { plainName as plain } from "../couch/where";
import type { Couch, HiddenShow, Home } from "../data";

/** Whether a hidden row is this show (by the show, or by its listing). */
export const hides = (h: HiddenShow, show: { id: string; tvmazeId?: number | null }) => (h.showId != null && h.showId === show.id) || (h.tvmazeId != null && h.tvmazeId === show.tvmazeId);

/** Your shows (what you follow or play) and the couch's you don't follow (what its people watch openly), as the week takes them. */
export function guideShows(home: Home, couch: Couch | null): GuideShow[] {
  const members = couch?.members ?? [];
  const facesOf = (seasonId: string) => members.filter((m) => m.watching.includes(seasonId)).map((m) => ({ userId: m.userId, name: m.name }));
  const yours: GuideShow[] = home.shows
    .filter((s) => s.following || s.games.length)
    .map((s) => ({
      seasonId: s.seasonId,
      name: plain(s.show.name),
      artUrl: s.show.artUrl,
      release: s.release,
      week: s.week ?? [],
      tie: s.games.length ? "plays" : "watches",
      faces: facesOf(s.seasonId),
    }));
  const hidden = home.guideHidden ?? [];
  const theirs: GuideShow[] = (home.couchShows ?? [])
    .filter((s) => members.some((m) => m.userId !== home.user.id && m.watching.includes(s.seasonId)) && !hidden.some((h) => hides(h, s.show)))
    .map((s) => ({
      seasonId: s.seasonId,
      name: plain(s.show.name),
      artUrl: s.show.artUrl,
      release: s.release,
      week: s.week ?? [],
      tie: "couch",
      faces: facesOf(s.seasonId),
    }));
  return [...yours, ...theirs];
}

/** The couch's planned nights as the week takes them: not one you can't make, nor (unless you're in it) one for a show you hid. */
export function guidePlans(home: Home, couch: Couch | null): GuidePlan[] {
  if (!couch) return [];
  const hidden = home.guideHidden ?? [];
  return (home.plans ?? [])
    .filter((p) => p.couchId === couch.id && p.you !== "out" && (p.you || !hidden.some((h) => h.showId === p.showId)))
    .map((p) => ({
      id: p.id,
      seasonId: p.seasonId,
      name: p.name,
      artUrl: p.artUrl,
      episode: p.episode,
      at: Date.parse(p.startsAt),
      endsAt: Date.parse(p.endsAt),
      faces: p.people.filter((x) => x.answer === "in").map((x) => ({ userId: x.userId, name: x.name })),
      you: p.you === "out" ? null : p.you,
    }));
}
