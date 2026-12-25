"use client";

/** Kept in this entry of the history before you leave a page for one that opens over it, so Back finds it where you were: the week, the episode, the
 *  game you left from. */
export const leaveFrom = (keys: Record<string, string>) => {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(keys)) url.searchParams.set(k, v);
  window.history.replaceState(window.history.state, "", url);
};
