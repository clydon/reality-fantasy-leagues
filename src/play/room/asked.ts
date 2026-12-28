import type { Along } from "../../../rooms/src/protocol";

// Which of what's played beside the calls somebody came for, by their link (../app.tsx lobbyIn): up once, as they get in, and never again. A file of its own, so the door needn't have all that's played.
let asked: string | null = null;
export const askAlong = (g: string) => void (asked = g);
export function askedAlong(there: readonly Along[]): Along | null {
  const g = there.find((x) => x === asked) ?? null;
  if (g) asked = null;
  return g;
}
