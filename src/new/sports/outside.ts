"use client";

import { useEffect, useRef, useState } from "react";
import { momentOf, type GameClock } from "@/lib/sports/clock";
import type { LiveGame } from "@/lib/sports/live";
import { redditDelay } from "@/lib/sports/reddit-delay";
import { subredditOf } from "@/lib/sports/subreddits";
import { cameIn, firstOf, inMinutes, type Stood } from "@/lib/talk";
import type { RedditComment } from "@/lib/server/reddit";
import { readReddit, redditWindow, useKeepTalk, useRedditAdded, useRedditThread, type OpenAt, type RedditPlace } from "../data";
import type { Finder } from "../ui/reddit-find";
import { useRedditPacer, useRedditTalk } from "../ui/reddit-pacer";
import { panelThreads, useAmount, useSilenced } from "../ui/reddit-panel";
import { useNameCover, useRedditText } from "../ui/reddit-words";
import type { TalkReddit } from "../ui/talk";

// What people outside say about a game, in its watch along's talk: an episode's twin (../show/outside.ts), and the one place it comes from. Today it's Reddit, the teams' own subreddits'
// threads for the game. It's read by the page (useGameReading), since it's begun before anybody's said where they are; the talk paces it in (useGameOutside).

/** How far back it starts as you open it: its last few minutes, so the talk isn't empty until the next. */
const BACK = 3 * 60_000;
const NONE: RedditComment[] = [];
const itself = (at: number) => at;

/** The threads' reading, from before you're in. */
export function useGameReading(o: {
  league: string;
  sides: { abbr: string | null; short: string }[];
  game: LiveGame | null;
  clock: GameClock | null;
  /** Your moment in it, on a clock of your own. */
  moment: number | null;
  firstPlay: number | null;
  /** Covered, or being asked where they are. */
  away: boolean;
  setting: boolean;
  couchId: string | null;
  just: boolean;
}) {
  const { league, sides, game, clock, firstPlay } = o;
  // Behind live, the kept copy around your moment (whole minutes); live, the newest.
  const win = o.moment == null ? null : redditWindow(o.moment);
  const place: RedditPlace = { league, teams: sides.map((x) => x.abbr ?? "").filter(Boolean), names: sides.map((x) => x.short), at: game?.startsAt ? new Date(game.startsAt).toISOString() : "" };
  const known = !!place.at && place.teams.length > 0;
  const added = useRedditAdded(place, o.couchId, known, o.just);
  // Coming in, or gone to another moment of it, all that's been said up to there is asked for at once (1199): a game had its last three minutes, and nothing at all till the next.
  // (On Watch from nobody's said where they are: it's asked for from the start, the likeliest, so its threads are found and being read by then.)
  const stoodAt = useRef<Stood | null>(null);
  const [openAt, setOpenAt] = useState<OpenAt | null>(null);
  const on = !!game && known && !!clock && !o.away && !o.setting;
  const live = clock?.mode === "live";
  const clockNow = useRef({ clock, firstPlay });
  useEffect(() => {
    clockNow.current = { clock, firstPlay };
  });
  useEffect(() => {
    if (!on) return;
    stoodAt.current = null;
    const look = () => {
      const { clock: c, firstPlay: first } = clockNow.current;
      if (!c) return;
      const wall = Date.now();
      const stood = { moment: live ? wall : momentOf(c, wall), wall };
      const late = redditDelay(live);
      if (cameIn(stoodAt.current, stood)) setOpenAt(live ? { upto: Math.floor(wall / 60_000) * 60_000, live: true } : { upto: Math.ceil(Math.max(stood.moment - late, first != null && stood.moment >= first ? first : 0) / 60_000) * 60_000 });
      stoodAt.current = stood;
    };
    look();
    const t = window.setInterval(look, 1000);
    return () => window.clearInterval(t);
  }, [on, live]);
  const ahead = !clock && !o.away && !!game && game.status !== "pre" && known ? { upto: Math.ceil(Date.parse(place.at) / 60_000) * 60_000 } : null;
  const thread = useRedditThread(place, { at: on ? openAt : ahead, soon: !!game && !!clock && (game.asOf == null ? !game.failures : on), on, win, every: win ? 20_000 : 10_000, added });
  /** Whose threads there are, for the page before you're in. */
  const subs = [...new Set((thread.read?.threads ?? []).map((t) => t.sub))];
  return { place, added, thread, subs };
}
export type GameReading = ReturnType<typeof useGameReading>;

/** What's said so far, up to your moment: for the talk. */
export function useGameOutside(o: {
  reading: GameReading;
  league: string;
  sides: { id: string; abbr: string | null; color: string | null }[];
  /** Its players' surnames, covered where you've chosen to hide names (useNameCover). */
  names: string[];
  live: boolean;
  /** Setting where you are: nothing new comes. */
  paused: boolean;
  moment: number;
  momentAt: (pool: RedditComment[], wall: number) => number;
  /** Its first play's moment, and when it was down to start. */
  startsAt: number | null;
  eventAt: string | null;
  /** Your own team's id, if it's one of these. */
  yourTeam: string | null;
}) {
  const { live, moment } = o;
  const { place, added, thread } = o.reading;
  const read = thread.read;
  const text = useRedditText();
  const cover = useNameCover(o.names);
  const [silenced] = useSilenced();
  const [amount] = useAmount();
  const off = amount === "off";
  const came = useRedditPacer({ pool: !read || off || o.paused ? NONE : read.comments, live, moment: o.momentAt, delay: redditDelay(live), catchUp: BACK });
  // One that came while you were live is out of sight once you've set your place earlier in the game, a minute short of there. (What was said before it started waits for nothing once it has.)
  const end = live ? Infinity : Math.max(moment - redditDelay(false) + 1000, o.startsAt != null && moment >= o.startsAt ? o.startsAt : -Infinity);
  const reached = useRedditTalk({ came, before: off ? null : thread.opened, placeOf: itself, end, off: silenced, threads: [...(read?.threads ?? []), ...(thread.opened?.before ?? [])].map((t) => t.id) });
  useKeepTalk(place, added.ids, read, thread.opened?.before, reached.said, !off && !o.paused && thread.answered);
  // None yet since it began: how long till the first, by your clock (never by the game's, which would say how far on it gets).
  const begins = o.eventAt ? Date.parse(o.eventAt) : 0;
  const first = live ? null : firstOf({ next: thread.opened?.next ?? [], pool: read?.comments ?? NONE, begins, off: silenced });
  const due = first == null ? null : first + redditDelay(false) - moment;
  const wait = !thread.answered || thread.coming || thread.filling || thread.failed || !read?.threads.length || reached.said.some((c) => c.at >= begins) ? undefined : due != null && due > 0 ? inMinutes(due) : reached.said.length ? undefined : null;
  // Whose thread a comment's from: its team's colour, and your own team's a little ahead.
  const tints = Object.fromEntries(o.sides.flatMap((x) => ((s) => (s ? [[s.toLowerCase(), x.color]] : []))(subredditOf(o.league, x.abbr))));
  const yours = o.sides.find((x) => x.id === o.yourTeam);
  const talk: TalkReddit = {
    said: reached.said,
    count: reached.count,
    end,
    threads: panelThreads(read?.threads ?? [], added.added, { behind: !live, takeOut: added.takeOut }),
    ready: thread.answered && !thread.coming,
    failed: thread.failed,
    coming: thread.coming,
    earlier: thread.filling,
    wait,
    momentOf: itself,
    placeOf: itself,
    read: (w) => readReddit(place, added.ids, w),
    tints,
    mine: yours ? subredditOf(o.league, yours.abbr) : null,
  };
  const finder: Omit<Finder, "couch"> = {
    subs: read?.subs ?? [],
    at: o.eventAt ? Date.parse(o.eventAt) : null,
    behind: !live,
    look: (ask) => added.look(ask, live ? null : moment),
    add: (t) => added.add(t.url),
  };
  return { talk, finder, text, cover };
}
