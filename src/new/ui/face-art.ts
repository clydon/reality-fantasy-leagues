"use client";

import { createAvatar } from "@dicebear/core";
import { openPeeps } from "@dicebear/collection";

// A face's drawing (BACKLOG 600, src/lib/faces.ts): an Open Peeps head drawn from its seed, here in the browser, as a data URL the
// tiles show over the person's colour (the drawing has no ground of its own, so the couch colour still says who it is). Made once a
// seed and kept for the page's life: a Squares board draws a hundred tiles from a handful of seeds.

const made = new Map<string, string>();

/** Every Open Peeps head but the two whose hair fills the frame (longAfro, longCurly: at 30 px no colour was left around them, and the
 *  colour is what says who it is). The rest still cover every kind of hair: afro, dreads, locs, braids, buns, hijab, turban, bald. */
const HEADS = [
  "afro", "bangs", "bangs2", "bantuKnots", "bear", "bun", "bun2", "buns", "cornrows", "cornrows2", "dreads1", "dreads2", "flatTop",
  "flatTopLong", "grayBun", "grayMedium", "grayShort", "hatBeanie", "hatHip", "hijab", "long", "longBangs", "medium1", "medium2",
  "medium3", "mediumBangs", "mediumBangs2", "mediumBangs3", "mediumStraight", "mohawk", "mohawk2", "noHair1", "noHair2", "noHair3",
  "pomp", "shaved1", "shaved2", "shaved3", "short1", "short2", "short3", "short4", "short5", "turban", "twists", "twists2",
] as const;

/** The face for a seed, framed on the head: the bust's shoulders cut, so a 30 px tile is mostly face. */
export function faceUri(seed: string): string {
  let uri = made.get(seed);
  if (!uri) {
    // No mask (a masked face is harder to tell apart); the head scaled up and lifted, so the face fills the tile.
    uri = createAvatar(openPeeps, { seed, head: [...HEADS], maskProbability: 0, scale: 120, translateY: 6 }).toDataUri();
    made.set(seed, uri);
  }
  return uri;
}
