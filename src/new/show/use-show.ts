"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { clockFor } from "../clock";
import { useBackstage, useCouchForSeason, useHome, useSeasonEpisodes, useSeasonGames, useSpace, type Couch, type DraftGame, type GameRef, type GameView, type Need, type SeasonEpisodes, type SeasonHeader, type Space } from "../data";
import { useReadOnly, type ReadOnlyGame } from "../read-only";
import { movesByDue } from "../hub/due";
import { isShowTab } from "../routes";
import { RUNNER_JOBS } from "../manage/jobs";
import { namesLine, plainName } from "../couch/where";
import { ownName } from "../games";
import { openWatching, type WhereTarget } from "../watching/sheets";
import { ownPace } from "@/lib/game/streaming";
import { showWords } from "@/lib/game/show-words";
import { seasonTail } from "@/lib/game/season-name.js";
import { markGames } from "../ui/fold";
import { pickedSince, tapsHeard, tapsVersion } from "./replace/turn";

// A show, as every screen with a part of it reads it: its header, your couch on it, its games and yours in them, where you are. Its own file, so a page
// that only asks (Home, a sheet, the Games page) doesn't bring the show's screens with it (screens/show-space.tsx).

/** Each show's games read the home was last read again for (when it landed): useShow's, shared by every part of a page that holds it. */
const homeAskedFor = new Map<string, number>();

/** Everything a show's screens share: the couch it opens with, its header (from the home's cache until its own
 *  read comes back), its games, whether you run one of them, and your games as you play them (moves, tables). */
export function useShow(seasonId: string) {
  const home = useHome();
  // A couch's game opened read-only from the desk (src/new/read-only.tsx): its couch, which isn't yours, and that game alone.
  const readOnly = useReadOnly(seasonId);
  const yourCouch = useCouchForSeason(home.data, seasonId);
  const couchId = readOnly ? readOnly.couchId : (yourCouch?.id ?? null);
  const canRead = !!home.data || !!readOnly;
  const space = useSpace(seasonId, couchId, canRead);
  const play = useSeasonGames(seasonId, couchId, canRead);
  // Each of the show's games on a colour of its own (their squares side by side: BACKLOG 576 (o)).
  if (space.data?.games?.length) markGames(space.data.games.map((g) => g.leagueId));
  // A game's read does what's come due in it (league-read.ts readyLeague: a waiver week opening, say), and the home's moves, read
  // beside it, can miss that: the strip said nothing of a replacement until the home's next read (step 3's Alex, 2026-11-15). So
  // once a visit, a games read that lands after the home's, and says it settled something (`settled`), reads the home again. (Every
  // games read did until docs/PLAN-speed.md step 4: a second full Home on every open of Tonight and Games.)
  const qc = useQueryClient();
  const homeAgain = useRef(false);
  const settled = !!play.data?.settled;
  useEffect(() => {
    if (homeAgain.current || readOnly || !settled || !play.dataUpdatedAt || !home.dataUpdatedAt || play.dataUpdatedAt <= home.dataUpdatedAt) return;
    homeAgain.current = true;
    // Several parts of a page hold this hook, and each asked: three full home reads at once, queued one behind the other by the browser
    // (2026-12-17). They ask once between them for each games read that lands.
    if (homeAskedFor.get(seasonId) === play.dataUpdatedAt) return;
    homeAskedFor.set(seasonId, play.dataUpdatedAt);
    void qc.invalidateQueries({ queryKey: ["new-design", "home"], exact: true });
  }, [settled, play.dataUpdatedAt, home.dataUpdatedAt, readOnly, qc, seasonId]);
  const episodes = useSeasonEpisodes(seasonId, couchId, canRead);
  const couch = readOnly ? readOnlyCouch(readOnly, space.data) : yourCouch;
  const cached = readOnly ? undefined : home.data?.shows.find((s) => s.seasonId === seasonId);
  const header: SeasonHeader | undefined = space.data ?? cached;
  // Its times as people say them ("Wed 8 PM"), a sport's with their minutes (clock.ts).
  if (header) clockFor(header.show.kind === "sport");
  // Until the space comes back, the home's games for this show as the space picks them (show-space.ts games()): this
  // couch's and your own on none of your couches (a solo one, one you're a guest in), not your games on another couch, so the count and your
  // moves don't change once it's in.
  const games: GameRef[] = space.data?.games ?? cached?.games.filter((g) => (couchId ? g.couchId === couchId || ((!!g.solo || !!g.guest) && !!g.yourRole) : !!g.yourRole)) ?? [];
  const yours = games.filter((g) => g.yourRole);
  // An archived game (step 10 part 2b) stands still: Backstage runs the rest.
  const runs = games.filter((g) => (g.yourRole === "commissioner" || g.yourRole === "admin") && !g.archived);
  const people = space.data?.people ?? null;
  // Your moves due in this couch's games here, soonest first (the home's list: actionItems; a full lineup carried in isn't due in
  // the window, the server's rule since 2026-11-19).
  // (Somebody picked a moment ago is in, whatever the home's list was read with: the results' end asked for them again till it was read.)
  useSyncExternalStore(tapsHeard, tapsVersion, () => 0);
  const moves = movesByDue(home.data?.moves.filter((m) => yours.some((g) => g.leagueId === m.leagueId) && !(m.drops?.length && m.drops.every((id) => pickedSince(m.leagueId, id, home.dataUpdatedAt)))) ?? []);
  return {
    home: home.data,
    couch,
    space: space.data,
    header,
    games,
    runs,
    people,
    /** Opened read-only from the desk: the couch's view of this game, at your own mark; nothing here changes. */
    readOnly,
    // From the couch the home already has, so the tab bar doesn't change once the space comes back.
    solo: !readOnly && (!couch || couch.members.length <= 1),
    seenThrough: space.data ? space.data.you.seenThrough : (cached?.seenThrough ?? 0),
    /** What the show calls its episodes and its people ("Game 4", "Players": lib/game/show-words.ts, 0142). */
    words: showWords(header?.show.terms, header?.gameNames),
    /** You follow it (step 10): on your shows, openly or privately. */
    following: space.data ? space.data.you.following : (cached?.following ?? false),
    /** Watched privately: the couch doesn't see it on your list. */
    watchingPrivately: space.data ? space.data.you.private : (cached?.private ?? false),
    /** How where you are keeps up as episodes air (keep-up.ts): off, Live ("ask") or by itself ("auto"). */
    keepUp: (space.data ? space.data.you.keepUp : cached?.keepUp) ?? "off",
    /** When results show on this season, set on its settings page (settings Round 2, A7): null follows your account's. */
    results: space.data?.you.results ?? null,
    /** Live's "Seen it?": the episode that's ended past where you are, when there's one to ask about. */
    seenIt: (space.data ? space.data.you.seenIt : cached?.seenIt) ?? null,
    /** "Not yet" to the behind question (behind-ask.tsx): the latest aired episode then, so it isn't asked again until a newer
     *  one airs. Kept with your mark on the server (show_follows.not_yet), so every phone of yours knows. */
    notYet: space.data?.you.notYet ?? null,
    /** "Just watching": you've said you don't mean to play this season. */
    watchOnly: !!space.data?.you.watchOnly,
    /** You play this season (here or elsewhere): where you are moves with your games' reveals. */
    plays: space.data ? !!space.data.you.plays : !!cached?.games.length,
    /** Set up as a game (step 10): false is "Not a game yet". */
    ready: (space.data ?? cached)?.ready !== false,
    upNext: space.data?.schedule?.upNext ?? cached?.upNext ?? null,
    latestAired: space.data?.schedule?.latestAired ?? cached?.latestAired ?? 0,
    /** A season that drops every episode at once (step 14): never on the air, watched at your own pace. */
    streaming: header?.release === "binge",
    /** Its drop, while it's still to come (ms), else null. */
    dropAt: header?.release === "binge" && header.dropAt ? Date.parse(header.dropAt) : null,
    /** Watched at your own pace (step 14): a streaming season, or a finished one nobody plays a game on here. */
    // A game at your own pace on it keeps the season watched at your own pace (docs/PLAN-own-pace-games.md).
    ownPace: !!header && ownPace({ release: header.release, status: header.status, played: games.some((g) => !g.ownPace) }),
    moves,
    movesDue: moves.length,
    /** Your games here (game-view.ts), in the couch's order; null until they've come back. */
    play: (play.data?.games ?? null) as GameView[] | null,
    /** The episodes as far as you've seen, the next to reveal, the one waiting (season-episodes.ts); null until back. */
    episodes: (episodes.data ?? null) as SeasonEpisodes | null,
    /** Your games and the episodes are both in (none or some games): what an action is chosen from. Until then no action shows, only
     *  a placeholder holding its place (the user, 2026-12-18: the first view guessed "no games" and swapped its button 15 s later). */
    known: !!readOnly || (play.data != null && episodes.data != null),
    /** Your games or the episodes failed to come back (Tonight's "Still loading what's next · Try again"). */
    stuck: !readOnly && (play.isError || episodes.isError),
    /** Ask the show's reads again. */
    retry: () => {
      void play.refetch();
      void episodes.refetch();
      void space.refetch();
      // The stats too, where they're on screen: a watcher's cast on Tonight comes from them.
      void qc.refetchQueries({ queryKey: ["new-design", "stats", seasonId], type: "active" });
    },
    /** How many episodes are out is known (the space's schedule or Home's): the timeline draws "out, not watched" only then. */
    airedKnown: space.data?.schedule != null || cached?.latestAired != null,
    notFound: (space.error as { status?: number } | null)?.status === 404,
    error: home.error ?? space.error,
  };
}

export type ShowData = ReturnType<typeof useShow>;

/** The couch of a game open read-only, from its space read (its people); you're not on it. */
function readOnlyCouch(ro: ReadOnlyGame, space: Space | undefined): Couch {
  return {
    id: ro.couchId,
    name: ro.couch,
    yourRole: "member",
    members: (space?.people ?? []).map((p) => ({ userId: p.userId, name: p.name, role: p.role, joinedAt: "", colour: null, picture: null, watching: [] })),
    games: space?.games ?? [],
    seasons: [],
  };
}

/** Where you are in this show, for the where sheet (step 10: watching/sheets.tsx). */
export function whereTarget(show: ShowData, me: string | null = null): WhereTarget | null {
  const h = show.header;
  if (!h) return null;
  const name = plainName(h.show.name);
  return {
    seasonId: h.seasonId,
    label: `${name}${seasonTail(h)}`,
    show: name,
    artUrl: h.show.artUrl,
    artPosition: "center",
    wideUrl: h.show.backdropUrl ?? null,
    aired: show.latestAired,
    status: h.status === "upcoming" || h.status === "completed" ? h.status : "airing",
    premiere: h.premiereDate,
    seen: show.seenThrough ?? show.latestAired,
    following: show.following,
    plays: show.plays,
    keepUp: show.keepUp,
    episodeWord: show.words.episode,
    epWord: show.words.ep,
    names: show.words.names ?? null,
    total: h.episodeCount ?? null,
    next: show.upNext && !show.upNext.live ? { number: show.upNext.number, airAt: show.upNext.airAt ?? null } : null,
    reveal: show.plays ? (show.episodes?.reveal?.episode ?? null) : null,
    // (Every one after it whose results are in too: "hidden" is an episode out with results you haven't seen.)
    revealTo: show.plays && show.episodes?.reveal ? Math.max(show.episodes.reveal.episode, ...show.episodes.episodes.filter((e) => e.status === "hidden").map((e) => e.number)) : null,
    couchId: show.couch?.id ?? null,
    people: (show.people ?? []).filter((p) => p.userId !== me && p.seen != null).map((p) => {
      const plays = [...new Set(p.playing.flatMap((id) => show.games.filter((g) => g.leagueId === id).map((g) => ownName(g))))];
      return { userId: p.userId, name: p.name, seen: Math.max(0, p.seen!), line: plays.length ? `Plays ${namesLine(plays, 3)}` : "Watches it" };
    }),
    outs: Object.fromEntries((show.episodes?.episodes ?? []).filter((e) => e.status === "seen" && e.out?.length).map((e) => [e.number, e.out!.map((c) => ({ name: c.name, photo: c.photo }))])),
  };
}

/** Open where you are (or Add to my shows, on a show you don't follow). */
export function openWhere(show: ShowData, openReveal?: (n: number, o?: { through?: number }) => void) {
  const target = whereTarget(show, show.home?.user.id ?? null);
  if (target) openWatching({ kind: "where", target: { ...target, openReveal } });
}

/** Is this path one of this show's tabs? (Back from a page pushed over the show goes to whichever tab you left.) */
export const isTabOf = (seasonId: string) => (prev: string) => prev.startsWith(`/show/${seasonId}/`) && isShowTab(prev.split("/")[3] ?? "");

/** How many episodes a season has, as far as anyone knows: its count, else what's out. */
export const episodesOf = (show: ShowData) => show.header?.episodeCount ?? show.latestAired;

/** The season's last episode has aired ("Season over"): known once its episode count is. */
export const seasonOver = (show: Pick<ShowData, "header" | "latestAired">) => !!show.header?.episodeCount && show.latestAired >= show.header.episodeCount;

/** "All 8 episodes · Netflix" (the mock's streaming wBar): a season watched at your own pace, once it's out. */
export function allOut(show: ShowData): string {
  const n = episodesOf(show);
  const network = show.header?.show.network;
  const w = show.words;
  return `${n ? `All ${n} ${w.episodes.toLowerCase()}` : `Every ${w.episode.toLowerCase()}`}${network ? ` · ${network}` : ""}`;
}

/** The couch's people on the show: the space read's, else, until it's in, the home read's couch (its members' shared marks, guard.ts
 *  visibleFollows), which says the same, so what's laid out from it doesn't move when the space lands. Who plays where isn't in the
 *  home's (no one counts as playing without sharing until the space says so). */
export function couchPeople(show: ShowData, meId: string): ShowData["people"] {
  const seasonId = show.header?.seasonId ?? null;
  if (show.people || !seasonId || !show.couch) return show.people;
  return show.couch.members.map((m) => ({ userId: m.userId, name: m.name, role: m.role, watching: m.watching.includes(seasonId), seen: m.userId === meId ? null : (m.at?.[seasonId] ?? null), playing: [] }));
}

/** What needs whoever runs a game here (a runner's jobs: settings Round 3a dropped the results jobs, which the bot settles): a dot
 *  on the ⋯ menu and its Games you run row. */
export function useBackstageNeeds(seasonId: string, show: ShowData): Need[] {
  const runs = show.runs.length > 0;
  const bs = useBackstage(seasonId, show.couch?.id ?? null, null, { enabled: runs });
  return runs ? (bs.data?.needs ?? []).filter((n) => RUNNER_JOBS.has(n.id)) : [];
}

/** A draft that's waiting on you: it's your pick, or your blind team isn't in yet. */
export function draftNeedsYou(g: DraftGame | undefined): boolean {
  if (!g || g.phase !== "live") return false;
  if (g.kind === "blind") return !(g.you && g.locked.includes(g.you));
  return !!g.you && g.clock?.playerId === g.you;
}
