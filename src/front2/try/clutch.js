// One swipe, one state. A thumb travels as far as it likes and what it lets go of flies on, so by distance alone a hard swipe goes through two or three things and
// nobody's read any of them. In a part that's held still, where the page has got to can't be seen: only what's drawn can. So a swipe there is counted, not
// measured. It has three resting places, its start, its middle and its end (.y-stop, where the browser stops a flick by itself); a swipe goes from one to the
// next, that's one state on or back, and once it's still the page is put back in the middle for the next one. A part is as long for eight states as for three.
//
// Only under a finger. With a wheel or keys the part is as long as its states, and is gone through by distance.
import { clamp, wideScreen } from "../kit/kit.js";

export const byThumb = matchMedia("(pointer: coarse)").matches && !wideScreen();

/** `held()`: the parts that are, as [{ el, top, hold, n }]: where each starts, how far it's held for, and its last state. */
export function clutch(held) {
  if (!byThumb) return { through: (y) => y, size() {}, jump() {} };
  let parts = [];
  let on = null;
  /** What's shown, and where this swipe began: the page's own place, and whether it's only just come in. */
  let state = 0;
  let y0 = 0;
  let fresh = false;
  let was = scrollY;
  /** Where this swipe's going, once the thumb's let go: it said which way, and that's enough, however far the browser takes the page. */
  let aim = null;
  let finger = 0;
  let moved = 0;
  let touching = false;
  /** Sent somewhere, and not swiped there: whatever part that is, it's from its start. */
  let sent = false;
  let wait;
  const spots = (p) => (p.n > 1 ? [p.top, p.top + p.hold / 2, p.top + p.hold] : [p.top, p.top + p.hold]);
  const home = (p, s) => (s <= 0 ? p.top : s >= p.n ? p.top + p.hold : p.top + p.hold / 2);
  /** How far on from `state` it's drawn: up to one either way, by how much of the way to the next resting place it's gone. */
  const along = (p, y) => {
    if (fresh || Math.abs(y - y0) < 1) return 0;
    const l = spots(p);
    const next = y > y0 ? l.find((s) => s > y0 + 2) : [...l].reverse().find((s) => s < y0 - 2);
    return next == null ? 0 : clamp((y - y0) / Math.abs(next - y0), -1, 1);
  };
  /** The page's place as everything that's drawn is told it: in a held part, by its state and not by how far down it is. */
  function through(y) {
    // (One that isn't at its last yet isn't left by the few pixels a stop is out by.)
    const p = parts.find((q) => y >= q.top - 1 && y <= q.top + q.hold + (q === on && state < q.n ? 60 : 1));
    if (p !== on) {
      on = p ?? null;
      aim = null;
      // Come at from above it's at its first, from below at its last, however far the swipe went in.
      if (p) [state, fresh, y0] = [!sent && was > p.top + p.hold / 2 && was > y ? p.n : 0, true, y];
    }
    was = y;
    if (!p) return y;
    return p.top + (clamp(aim ?? state + along(p, y), 0, p.n) / p.n) * p.hold;
  }
  /** It's still, and nobody's touching it: what it's nearest to is what it is, and the page goes back to where the next swipe has room. */
  function settle() {
    clearTimeout(wait);
    const y = scrollY;
    // (Where it is now, not where it was last drawn: it may have been sent somewhere else altogether.)
    through(y);
    sent = false;
    if (touching || !on) return;
    arrive(y);
    y0 = home(on, state);
    if (Math.abs(y - y0) > 1) scrollTo({ top: y0, behavior: "instant" });
  }
  /** What it's going to is what it's at. */
  function arrive(y) {
    const d = along(on, y);
    state = clamp(aim ?? state + (Math.abs(d) > 0.3 ? Math.sign(d) : 0), 0, on.n);
    aim = null;
    fresh = false;
  }
  const soon = () => {
    clearTimeout(wait);
    wait = setTimeout(settle, 130);
  };
  addEventListener("scroll", soon, { passive: true });
  addEventListener("scrollend", () => touching || settle(), { passive: true });
  addEventListener(
    "touchstart",
    (e) => {
      touching = true;
      finger = e.touches[0].clientY;
      moved = 0;
      sent = false;
      clearTimeout(wait);
      through(scrollY);
      if (!on) return;
      // Caught on its way: it's as good as there, and this swipe starts from there, with all its room.
      arrive(scrollY);
      y0 = scrollY;
      const at = home(on, state);
      if (state > 0 && state < on.n && Math.abs(y0 - at) > 40) scrollTo({ top: (y0 = at), behavior: "instant" });
    },
    { passive: true, capture: true }
  );
  addEventListener("touchmove", (e) => (moved = finger - e.touches[0].clientY), { passive: true });
  for (const k of ["touchend", "touchcancel"])
    addEventListener(k, (e) => {
      touching = e.touches.length > 0;
      if (!touching && on && !fresh && Math.abs(moved) > 36) aim = clamp(state + Math.sign(moved), 0, on.n);
      soon();
    }, { passive: true });
  const jump = () => ([sent, on] = [true, null]);
  // The strip at the top sends you to a part.
  addEventListener("click", (e) => e.target.closest?.(".y-steps button") && jump(), true);
  /** The page's been measured again (its address bar gone, its lettering come): the same part, at the same state, wherever that is now. */
  const size = () => {
    const [part, from] = [on?.el, on?.top];
    parts = held();
    on = parts.find((p) => p.el === part) ?? null;
    if (on) y0 += on.top - from;
  };
  return { through, jump, size };
}
