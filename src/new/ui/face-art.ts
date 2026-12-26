import { svgOf } from "@/lib/face/draw";
import { specOf } from "@/lib/faces";

// A face's picture, for an <img>: drawn here from its code and the person's colour (src/lib/faces.ts), its ground in it, and kept, so a page with the
// same person on it forty times has drawn them once.

/** (A table of a hundred at two sizes, and what Shuffle went by on the way.) */
const KEEP = 800;
const kept = new Map<string, string>();

/** The drawing for a seed on a colour, as an address. `size`: what it's shown at, since a small one comes closer in; `round`: it's shown in a circle. */
export function faceUri(seed: string, colour: string | null, size: number, round = false): string {
  const near = size < 40, key = `${seed}|${colour}|${near ? 1 : 0}${round ? 1 : 0}`;
  let uri = kept.get(key);
  if (!uri) {
    const svg = svgOf(specOf(seed, colour), near ? 32 : 96, round);
    uri = `data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[%#<>]/g, (x) => encodeURIComponent(x))}`;
    if (kept.size >= KEEP) kept.clear();
    kept.set(key, uri);
  }
  return uri;
}
