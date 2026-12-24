// What the three pages move with: how far down a part you are, in and out, and a place for each thing. Everything's a transform or an opacity, written
// only when it changed, and only for the parts on the screen.
export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Where `p` is between two marks, 0 to 1. */
export const between = (p, a, b) => clamp((p - a) / (b - a));
export const mix = (a, b, t) => a + (b - a) * t;
// For whoever asks for less motion there's no way between: a thing's not there, then it is.
export const out = (t) => (reduce ? Number(t > 0) : 1 - (1 - t) ** 3);
export const both = (t) => (reduce ? Number(t > 0.5) : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** In from a to b, there, and out from c to d. */
export const during = (p, a, b, c, d) => (p < b ? between(p, a, b) : p > c ? 1 - between(p, c, d) : 1);
export const $ = (s, at = document) => at.querySelector(s);
export const $$ = (s, at = document) => [...at.querySelectorAll(s)];
export const make = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};
/** The screen's size, kept: asked of the browser in the middle of a frame, it works the whole page out again to answer. */
export const view = { w: innerWidth, h: innerHeight };
addEventListener("resize", () => Object.assign(view, { w: innerWidth, h: innerHeight }));
export const wideScreen = () => view.w >= 900;
/** A phone with little height: the words are smaller and stand nearer what they're about. */
export const shortScreen = () => view.h < 740 && view.w < 900;

/** A picture from further down the page: asked for once everything on the first screen is in. `src(...)` goes where an <img>'s src would. */
let ready = document.readyState === "complete";
export const src = (url) => `${ready ? "src" : "data-src"}="${url}"`;
addEventListener("load", () =>
  setTimeout(() => {
    ready = true;
    $$("img[data-src]").forEach((i) => (i.src = i.dataset.src));
  }, 250)
);

const was = new WeakMap();
/** How much of something there is. Gone means gone: nothing under a thumb, nothing to draw. */
export function fade(el, o) {
  if (!el) return;
  const a = o < 0.004 ? 0 : o > 0.996 ? 1 : +o.toFixed(3);
  const w = was.get(el) || {};
  if (w.o === a) return;
  el.style.opacity = a;
  el.style.visibility = a ? "" : "hidden";
  was.set(el, { ...w, o: a });
}
/** Puts something somewhere: x and y in px, its size, its lean, and how much of it there is. */
export function put(el, { x = 0, y = 0, s = 1, r = 0, o = 1, sx = 1, sy = 1 }) {
  if (!el) return;
  const t = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${r.toFixed(2)}deg) scale(${(s * sx).toFixed(4)},${(s * sy).toFixed(4)})`;
  const w = was.get(el) || {};
  if (w.t !== t) {
    el.style.transform = t;
    was.set(el, { ...w, t });
  }
  fade(el, o);
}

/** The page's one clock. Each part is told how far through it you are (0 as its top meets the screen's, 1 as its foot does), as the thumb goes, and last how far the thumb itself has got; a wheel's
 *  notches are eased. `parts`: [{ el, run(p, px) }]. */
export function scroller(parts, busy = () => [], slow = () => [], through = (y) => y) {
  let tops = [];
  let at = scrollY;
  /** Where nothing may stay (the user, 2026-12-23: "sports came to rest half way"): the stretches of the page in which something's between two states. Once
   *  the scroll has stopped in one, what's drawn goes on to its nearer end by itself: `off` is how far that is from where the page really is. */
  let between_ = [];
  let off = 0;
  let from = null;
  let moved = -1e4;
  let held = false;
  const rest = (y) => {
    const b = between_.find(([a, z]) => y > a - 0.5 && y < z + 0.5);
    return !b ? y : y - b[0] < (b[1] - b[0]) * 0.36 ? b[0] - 1 : b[1] + 1;
  };
  let on = false;
  let wheel = -1e4;
  /** Stretches gone through a state at a time, [from, to, px a millisecond]: however hard it's flicked, what's drawn there comes no faster than it can be
   *  seen, and behind by more, it hurries. */
  let easy = [];
  let last = 0;
  const paced = (y, to, ms) => {
    const r = reduce ? null : easy.find(([a, z]) => y > a - 1 && y < z + 1);
    // (Gone from the screen altogether, there's nobody to see it.)
    if (!r || to < r[0] - view.h * 0.6 || to > r[1] + view.h * 0.6) return to;
    const far = Math.abs(to - y);
    const most = Math.max(ms * r[2] * (to < r[0] || to > r[1] ? 4 : 1), far * (1 - 0.5 ** (ms / 420)));
    return far <= most ? to : y + Math.sign(to - y) * most;
  };
  const draw = (all) =>
    parts.forEach((part, i) => {
      const { top, h } = tops[i];
      const y = at + off;
      const near = at + view.h * 1.2 > top && at < top + h + view.h * 0.2;
      if (!near && !all && !part.near) return;
      // One that's nowhere near isn't kept drawn (kit.css .far).
      if (near !== part.near) part.el.classList.toggle("far", !near);
      part.near = near;
      part.run(clamp((y - top) / Math.max(1, h - view.h)), y - top, at, clamp((at - top) / Math.max(1, h - view.h)));
    });
  const size = () => {
    tops = parts.map(({ el }) => {
      const b = el.getBoundingClientRect();
      return { top: b.top + scrollY, h: b.height };
    });
    // One that runs into the next is one with it.
    between_ = busy()
      .sort((a, b) => a[0] - b[0])
      .reduce((l, b) => (l.length && b[0] < l.at(-1)[1] + 8 ? ((l.at(-1)[1] = Math.max(l.at(-1)[1], b[1])), l) : [...l, [...b]]), []);
    easy = slow();
    draw(true);
  };
  const step = () => {
    const to = through(scrollY);
    const now = performance.now();
    const was = at;
    const ms = Math.min(48, Math.max(8, now - last));
    last = now;
    // A finger's own movement is followed as it is; a wheel's notch is walked to.
    at = paced(at, now - wheel < 700 && !reduce ? mix(at, to, 0.2) : to, ms);
    if (Math.abs(at - to) < 0.4) at = to;
    if (at !== was) {
      // Moving again: what it had gone on by is given back over the next bit of the swipe, so nothing jumps.
      moved = now;
      from = null;
      off *= Math.max(0, 1 - Math.abs(at - was) / 150);
      if (Math.abs(off) < 0.5) off = 0;
    } else if (!held && now - moved > 90) {
      const goal = rest(at) - at;
      if (reduce) off = goal;
      else if (Math.abs(goal - off) > 0.5) {
        from ??= [now, off];
        const t = Math.min(1, (now - from[0]) / 270);
        off = t < 1 ? mix(from[1], goal, 1 - (1 - t) ** 3) : goal;
      } else off = goal;
    }
    draw(false);
    on = at !== to || held || now - moved < 120 || Math.abs(rest(at) - at - off) > 0.5;
    if (on) requestAnimationFrame(step);
  };
  const ask = () => {
    if (on) return;
    on = true;
    requestAnimationFrame(step);
  };
  addEventListener("wheel", () => (wheel = performance.now()), { passive: true });
  // (A finger that's down and still is somebody looking: it's theirs till it's lifted.)
  addEventListener("touchstart", () => (held = true), { passive: true });
  for (const k of ["touchend", "touchcancel"]) addEventListener(k, (e) => ((held = e.touches.length > 0), (moved = performance.now()), ask()), { passive: true });
  addEventListener("scroll", ask, { passive: true });
  let [w, h] = [innerWidth, innerHeight];
  addEventListener("resize", () => {
    // A phone's address bar coming and going isn't a new size.
    if (innerWidth === w && Math.abs(innerHeight - h) < 120) return;
    [w, h] = [innerWidth, innerHeight];
    size();
  });
  document.fonts?.ready.then(size);
  size();
  return { size, draw: () => draw(true) };
}

/** Something that plays by itself while it's looked at, and stops when it isn't. */
export function whileSeen(el, start, stop, share = 0.4) {
  new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop?.()), { threshold: share }).observe(el);
}
export const go = (el) => scrollTo({ top: typeof el === "number" ? el : el.getBoundingClientRect().top + scrollY, behavior: reduce ? "auto" : "smooth" });
