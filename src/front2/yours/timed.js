// What goes by the clock and not the thumb: a swipe says what's next, and it's drawn at a pace somebody can follow, whoever swiped and however hard.
import { mix, reduce } from "../kit/kit.js";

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

/** Something that goes by itself while its part has the screen: `keys`, [[ms, place], ...], and `draw(place)`. Told `yes` it starts, told no it's as it was.
 *  Come back to from below (`over`), it's all gone by: nobody going back up waits for it again. `still`: where it is for whoever asks for less motion. */
export function plays(keys, draw, still = keys.at(-1)[1]) {
  const end = keys.at(-1);
  let on = null;
  let raf = 0;
  const at = (ms) => {
    const i = keys.findIndex(([t]) => t > ms);
    if (i < 0) return end[1];
    if (!i) return keys[0][1];
    const [[t0, a], [t1, b]] = [keys[i - 1], keys[i]];
    return mix(a, b, (ms - t0) / (t1 - t0));
  };
  return (yes, over = false) => {
    if (yes === on) return;
    on = yes;
    cancelAnimationFrame(raf);
    if (!yes) return draw(keys[0][1]);
    if (reduce || over) return draw(still);
    const t0 = performance.now();
    const step = (now) => {
      draw(at(now - t0));
      if (now - t0 < end[0]) raf = requestAnimationFrame(step);
    };
    step(t0);
  };
}

/** One after another by itself while its part has the screen, every `ms`; for whoever asks for less motion, the first stays. */
export function turns(ms, next) {
  let id = 0;
  return (yes) => {
    if (yes === !!id) return;
    clearInterval(id);
    id = yes && !reduce ? setInterval(next, ms) : 0;
  };
}
