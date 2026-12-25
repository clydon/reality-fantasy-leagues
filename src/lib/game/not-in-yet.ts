// Which episodes the card over what's still on its way is about (src/new/show/recaps.tsx): the ones that aren't in, never one that is. Every episode anybody
// ever asked our bot about comes with the rest, so a season with two episodes missing said none of its twelve were in (The Traitors: New Blood, from
// November to 2026-12-24). Pure. tests/not-in-yet.test.js.

export interface Asked {
  episode: number;
  /** Its turn still to come, being looked up now, in, or not found after two tries. */
  status: "waiting" | "asking" | "done" | "failed";
}

/** `about`: the episodes it names. `told`: the asks it shows a tile each for: all of them while any's on its way or couldn't be found, or once they're all in. */
export function notInYet<A extends Asked>(x: {
  /** With no write-up. */
  blank: number[];
  /** Aired, with no results from anyone, and nobody's asked for them. */
  missing: number[];
  /** Every one that was ever asked for. */
  asked: A[];
}): { about: number[]; told: A[] } {
  const out = x.asked.filter((a) => a.status !== "done");
  return {
    about: [...new Set([...x.blank, ...x.missing, ...out.map((a) => a.episode)])].sort((a, b) => a - b),
    told: out.length || !x.missing.length ? x.asked : [],
  };
}
