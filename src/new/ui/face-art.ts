import { faceSrc } from "@/lib/faces";

// A face's drawing (BACKLOG 600, src/lib/faces.ts): since release 1.3 one of Fluent Emoji's Flat animals (or the robot for a computer
// player), a small SVG the app ships (public/art/faces/animals-v1, kept by the browser for good), shown over the person's colour (the
// drawing has no ground of its own, so the couch colour still says who it is).

/** The drawing for a seed (one of the animals, or the robot). */
export function faceUri(seed: string): string {
  return faceSrc(seed);
}
