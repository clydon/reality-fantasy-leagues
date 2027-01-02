"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { airSaid, broadcastAt, clockAt, copyAt, runtimeText, type AdsBy, type AirSaid, type Clock } from "@/lib/game/watch-along";
import type { RedditComment } from "@/lib/server/reddit";
import { REDDIT_DELAY } from "@/lib/sports/reddit-delay";
import { cameIn, firstOf, intoFor, type Stood } from "@/lib/talk";
import { readReddit, redditWindow, useKeepTalk, useRedditAdded, useRedditThread, type OpenAt } from "../data";
import type { Finder } from "../ui/reddit-find";
import { useRedditPacer, useRedditTalk } from "../ui/reddit-pacer";
import { panelThreads, useAmount, useSilenced } from "../ui/reddit-panel";
import { useNameCover, useRedditText } from "../ui/reddit-words";
import type { TalkReddit } from "../ui/talk";

// What people outside say about an episode, in its watch along's talk, each at its moment and never past yours. This is the one place it comes from, and today it's Reddit: the show's
// own subreddit's thread for the episode, read as the airing went out. The page knows nothing of where a line is from: it takes `talk` (what's said, and what of it there is), `finder`
// (another of it, where there's another to find) and how it's drawn, and with nothing at all it's whole without them.
//
// Reddit's reading ends in the first months of 2027. What stands here then has to give the same two things, and one more that Reddit never needed: a line that hangs on a moment of the
// night before anybody knows its minute. `Line` below is the room that's left for it: it's shown to somebody who's just tapped that moment, at its minute once one person here has (so it's known),
// and with whatever never came, at the end. Nothing makes one yet.

/** A line from outside that isn't a thread's comment: what it's about, when that was if anybody's said, and it in our words. */
export type Line = {
  id: string;
  /** What happened in it: a scored moment's key, as the card a face opens has it. */
  moment: string;
  /** How far into the airing (ms), or null: nobody here has said when it happened, so it's for whoever's just tapped it, and the end. */
  at: number | null;
  words: string;
  /** One of the people's, as they put it. */
  quote?: { text: string; by: string | null } | null;
  /** Where the lot of it is read. */
  url: string;
};

/** Live, as far behind as this is still the newest's. */
const LAG_LIVE = 3 * 60_000;
/** How far back it looks when you open or jump: past the minute the history was asked up to (useRedditThread), so nothing between it and your moment is skipped, however slow the first read was. */
const CATCH_UP = 150_000;
const NONE: RedditComment[] = [];

/** Your clock, and how long there is to go before it starts (less than nothing), for somebody waiting. */
const waitedAt = (c: Clock, wall: number) => (c.since !== null && c.since > wall ? c.at - (c.since - wall) : clockAt(c, wall));

export function useOutside(o: {
  seasonId: string;
  n: number;
  /** Whose couch's own threads it has with the show's (one a friend added). */
  theirs: string | null;
  just: boolean;
  /** It's a page yet to end; it's going; and nobody's been near it for twenty minutes. */
  open: boolean;
  on: boolean;
  covered: boolean;
  live: boolean;
  /** On air and waited for: there's nothing in it yet to be ahead of. */
  preAir: boolean;
  /** Paused, or asked where they are: nothing more comes. */
  still: boolean;
  clock: React.RefObject<Clock>;
  /** Their place, and no further than where they were asked about it; what's drawn up to. */
  heldTo: number | null;
  heldAt: number;
  pos: number;
  upTo: number;
  /** How much later it all comes, where what's been said of their copy leaves it unsure. */
  hold: number;
  /** Live, how far behind the airing (ms). */
  lag: number;
  now: number;
  runtimeMs: number;
  copyMs: number | null;
  /** How many of the airing's ads are behind them, as they've told us of a copy with none (Too late?). */
  adsBy: AdsBy | null;
  airFrom: number | null;
  /** Where they'd most likely go in, from before they have: so it's there as it opens. */
  firstAt: () => number;
  /** What a lobby's host took down. */
  hidden: ReadonlySet<string>;
}) {
  const { seasonId, n, live, on, covered, hold, heldTo, heldAt, runtimeMs, copyMs, adsBy, airFrom, clock, hidden } = o;
  const [amount] = useAmount();
  const [silenced] = useSilenced();
  const off = amount === "off";
  // Behind live (your own clock), the kept copy around your place (whole minutes, from the airtime the first read gave); live, the newest.
  const [airHeard, setAirHeard] = useState<AirSaid | null>(null);
  const air = airHeard?.at ?? null;
  const win = air != null && !live ? redditWindow(air + broadcastAt(Math.max(0, heldAt - hold), runtimeMs, copyMs, adsBy)) : o.lag > LAG_LIVE ? redditWindow(o.now - o.lag) : null;
  const place = { season: seasonId, n };
  const added = useRedditAdded(place, o.theirs, o.open, o.just);
  // The thread up to your mark (the user, 2026-12-20: "the previous comments to show up from my starting time"), all of it asked at once as you open the watch along or jump, and
  // from the Start on already, for where you'd most likely go in, so it's there as it opens (1199).
  const [mark, setMark] = useState<OpenAt | null>(null);
  const [first] = useState<OpenAt>(() => ({ into: intoFor(broadcastAt(o.firstAt(), runtimeMs, copyMs, adsBy), REDDIT_DELAY) }));
  const thread = useRedditThread(place, { at: !o.open ? null : on && mark ? mark : first, on: on && !covered, win, every: 20_000, added });
  const read = thread.read;
  const aired = airSaid(airHeard, read?.airAt, thread.readAt);
  if (aired !== airHeard) setAirHeard(aired);

  const text = useRedditText();
  // Hide names (Settings): the season's cast (everyone it's had, read with the thread) covered in the comments.
  const cover = useNameCover(read?.names ?? thread.opened?.names ?? []);
  // Each comment a minute after its moment and never past yours (ui/reddit-pacer.ts).
  const airAt = read?.airAt ?? 0;
  /** How far into the airing that is, by what's surely gone by on their copy; less than nothing while they wait for it to begin. */
  const momentAt = (wall: number) => {
    const at = Math.min(waitedAt(clock.current, wall), heldTo ?? Infinity);
    return at < 0 ? at : broadcastAt(Math.max(0, at - hold), runtimeMs, copyMs, adsBy);
  };
  const came = useRedditPacer({
    pool: !read || read.airAt == null || off || !on ? NONE : read.comments,
    live: false,
    held: o.still,
    moment: (_, wall) => (live && airFrom === null ? wall : airAt + momentAt(wall)),
    // (Waiting for it to start, there's nothing anybody could be ahead of.)
    delay: o.preAir ? 0 : REDDIT_DELAY,
    catchUp: CATCH_UP,
  });
  /** Where a moment of the thread's sits in the talk: its place in your copy, that much later where what you've said of yours leaves it unsure. (What was said before it began is before it, in the order it was said.) */
  const placeOf = useCallback((at: number) => (at < airAt ? at - airAt : Math.max(0, copyAt(at - airAt, runtimeMs, copyMs, adsBy)) + hold), [airAt, runtimeMs, copyMs, hold, adsBy]);
  const here = broadcastAt(Math.max(0, heldAt - hold), runtimeMs, copyMs, adsBy);
  // How far of it has reached you: a minute short of your moment, those that came before you went back too. (And all that was said before it began: that waits for nothing.)
  const end = Math.min(o.upTo, Math.max(0, placeOf(airAt + here - REDDIT_DELAY) + 1000));
  const reached = useRedditTalk({ came, before: off ? null : thread.opened, placeOf, end, off: silenced, threads: [...(read?.threads ?? []), ...(thread.opened?.before ?? [])].map((t) => t.id) });
  const said = hidden.size ? reached.said.filter((c) => !hidden.has(c.id)) : reached.said;
  // What stands here is kept for the next time in.
  useKeepTalk(place, added.ids, read, thread.opened?.before, said, on && !off && thread.answered);
  // None yet, from the episode itself: when the first is, if it's known (a minute after it was said, as each is).
  const firstAt = firstOf({ next: thread.opened?.next ?? [], pool: read?.comments ?? NONE, begins: airAt, off: silenced });
  const firstPlace = firstAt == null ? null : placeOf(firstAt + REDDIT_DELAY);
  const wait = !thread.answered || thread.coming || thread.filling || thread.failed || !read?.threads.length || said.some((c) => c.at >= airAt) ? undefined : firstPlace != null && firstPlace > o.pos ? `at ${runtimeText(firstPlace)}` : said.length ? undefined : null;

  // Opened, or your moment jumped: the thread for where you are now. (Your own clock, how far into the airing; live, the thread's own time.)
  const momentRef = useRef<(wall: number) => number>(() => 0);
  const airRef = useRef(read?.airAt);
  useEffect(() => {
    momentRef.current = (wall) => (!live ? momentAt(wall) : airFrom === null ? wall : airFrom + momentAt(wall));
    airRef.current = read?.airAt;
  });
  const marking = on && !off && !covered;
  useEffect(() => {
    if (!marking) return;
    let last: Stood | null = null;
    const tick = () => {
      const wall = Date.now();
      const moment = momentRef.current(wall);
      if (cameIn(last, { moment, wall })) {
        const cut = moment - REDDIT_DELAY;
        // (Live, and only just on or not yet: everything from before it, up to now.)
        const all = Math.min(wall, airRef.current ?? 0);
        setMark(live ? { upto: Math.max(Math.floor(all / 60_000) * 60_000, Math.min(wall, Math.ceil(cut / 60_000) * 60_000)), live: wall - moment <= LAG_LIVE } : { into: intoFor(moment, REDDIT_DELAY) });
      }
      last = { moment, wall };
    };
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [marking, live]);

  const talk: TalkReddit = {
    said,
    count: reached.count,
    end,
    threads: panelThreads(read?.threads ?? [], added.added, { behind: !live, takeOut: added.takeOut }),
    ready: thread.answered && !thread.coming,
    failed: thread.failed,
    coming: thread.coming,
    earlier: thread.filling,
    wait,
    momentOf: (at) => airAt + (at < 0 ? at : broadcastAt(Math.max(0, at - hold), runtimeMs, copyMs, adsBy)),
    placeOf,
    read: (w) => readReddit(place, added.ids, w).then((cs) => cs.filter((c) => !hidden.has(c.id))),
  };
  const finder: Omit<Finder, "couch"> = {
    subs: read?.subs ?? [],
    at: read?.airAt ?? null,
    behind: !live,
    look: (ask) => added.look(ask, live ? null : airAt + here),
    add: (t) => added.add(t.url),
  };
  return { talk, finder, text, cover, off };
}
