/** How long one of Reddit's comments waits past its moment before it shows (the watch along's chat: live-view.tsx useRedditPacer).
 *  Behind live, a minute, shows and games alike (the user, 2026-12-09: "Minute delay always"): its votes are in by then, so the top
 *  of a minute is the top. A game live, none (the user, 2026-12-21: "It should be live when live"): between a comment and you is the
 *  read alone, about 10 to 20 s. The top few a minute wait 20 s, for some votes. */
export const REDDIT_DELAY = 60_000;
export const redditDelay = (live: boolean, pace: "all" | number): number => (!live ? REDDIT_DELAY : pace === "all" ? 0 : 20_000);
