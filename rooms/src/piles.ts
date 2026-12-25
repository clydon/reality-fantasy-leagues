// Who's standing on whom, in a room's lobby (docs/PLAN-guests.md, "It's the toy"): one small map, the room's to change and every phone's to draw. Pure.
import { TALL } from "./protocol";

export type Piles = Record<string, string>;
/** How high somebody is: 0 on the ground. */
export function heightOf(on: Piles, id: string): number {
  let h = 0;
  for (let at: string | undefined = on[id]; at && h < 40; at = on[at]) h++;
  return h;
}
/** The top of the pile somebody's in: where you land when you tap any of them. */
export function topOf(on: Piles, id: string): string {
  let at = id;
  for (let i = 0; i < 40; i++) {
    const up = Object.keys(on).find((k) => on[k] === at);
    if (!up) return at;
    at = up;
  }
  return at;
}
export const tallest = (on: Piles) => (Object.keys(on).length ? Math.max(...Object.keys(on).map((id) => heightOf(on, id))) + 1 : 1);
/** Off whoever you're on; whoever's on you comes down to where you were. */
export function off(m: Piles, id: string): Piles {
  const under = m[id];
  const next = { ...m };
  delete next[id];
  for (const k of Object.keys(next))
    if (next[k] === id) {
      if (under) next[k] = under;
      else delete next[k];
    }
  return next;
}
/** Up onto the top of the pile somebody's in, while there's room on it. */
export function climb(m: Piles, id: string, onto: string): Piles {
  const free = off(m, id);
  const top = topOf(free, onto);
  return top === id || heightOf(free, top) >= TALL - 1 ? free : { ...free, [id]: top };
}
