// What goes by the clock and not the thumb: a swipe says what's next, and it's drawn at a pace somebody can follow, whoever swiped and however hard.
import { reduce } from "../kit/kit.js";

/** `long`: how long each takes, in ms, from 0 to 1. `to(i, v)`: where one's headed; undone, it's quick, since nobody's reading that. `draw()` as they go. */
export function timed(long, draw) {
  const is = long.map(() => 0);
  const want = long.map(() => 0);
  let going = false;
  let last = 0;
  const step = (now) => {
    const ms = Math.min(50, now - last || 16);
    last = now;
    going = false;
    want.forEach((w, i) => {
      const d = w - is[i];
      if (!d) return;
      const by = ms / (d < 0 ? 320 : long[i]);
      is[i] = reduce || Math.abs(d) <= by ? w : is[i] + Math.sign(d) * by;
      going = true;
    });
    draw();
    if (going) requestAnimationFrame(step);
  };
  return {
    is,
    want,
    to(i, v) {
      if (want[i] === v) return;
      want[i] = v;
      if (going) return;
      going = true;
      last = performance.now();
      requestAnimationFrame(step);
    },
  };
}
