// One swipe, one page of the story (the user, 2026-12-24: "Image someone swiping up 1/3 of the screen with their thumbs. Make sure it shows the story in a good
// pacing as they would expect"). A thumb travels as far as it likes and what it lets go of flies on, so by distance alone one swipe stops between two parts and
// the next goes by one nobody's read. So the page is a row of beats, a screen of scrolling each, and a swipe goes to the next: a hard one, a slow one, one of a
// third of the screen. A beat's either a part of its own, or a state of one that's held still while what's in it changes (`n`: its last state).
//
// The browser does the moving, by its own stops (.y-stop, scroll-snap), so it feels as its own scroll does, the address bar comes and goes with it, and it's
// under the finger for as long as there's one. All that's added: once a thumb means it, the stops behind it let go, or a slow swipe would be pulled back to
// where it started.
//
// Only under a finger, on a phone held upright. With a wheel or on a computer a held part's shorter, and gone through by distance. Keys, a switch, a voice (Next
// and Back) and the strip at the top go a beat at a time everywhere.
import { $, $$, clamp, make, reduce, view, wideScreen } from "../kit/kit.js";

/** (Asked once: a phone's height changes as its address bar goes.) */
const byThumb = matchMedia("(pointer: coarse)").matches && !wideScreen() && Math.max(innerHeight, innerWidth) >= 560;
/** What a beat says, for somebody who's listening: of what's on the screen, its heading and its line. */
const SAID = "h2, .y-last, .y-how, .y-say p, .g-say p, .g-or p, .g-count > .cap, .n-ask p, .y-notin > p";
const KEYS = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1, Home: "first", End: "last" };

/** `list`: [{ el, n, free }], every part in order: `n`, its last state (0: it's one beat); `free`: the last, taller than a screen and scrolled as anything is. */
export function beats(list) {
  let parts = [];
  /** Where a swipe comes to rest: [{ el, top }], one a beat. */
  let stops = [];
  let thumb = false;
  /** The stop the page is at, or on its way to; which way the thumb's going; where the page was as it came down, and where the finger was, and when. */
  let at = 0;
  let way = 0;
  let from = 0;
  let finger = [0, 0, 0];
  let touching = false;
  let letGo = -1e4;
  /** Which beat it's been sent to by a key or a tap, while it's on its way. */
  let bound = null;
  let wait;
  const stopAt = (y) => stops.reduce((b, s, i) => (Math.abs(s.top - y) < Math.abs(stops[b].top - y) ? i : b), 0);
  const step = (p) => Math.max(1, p.hold / Math.max(1, p.n));
  /** Which beat has the screen: [its part, its state]. */
  function here() {
    if (bound) return bound;
    let i = parts.length - 1;
    while (i > 0 && scrollY < parts[i].top - view.h * 0.5) i--;
    const p = parts[i];
    return [i, p.n ? clamp(Math.round((scrollY - p.top) / step(p)), 0, p.n) : 0];
  }

  // ---------- under a thumb ----------

  /** (In the last part, which is as long as it is, the way down is free, and so is the way up till its top.) */
  const target = (d) => (stops[at]?.free && (d > 0 || from > stops[at].top + 8) ? at : clamp(at + d, 0, stops.length - 1));
  /** The stops behind a thumb that's on its way let go, so the one ahead is where the page comes to rest. */
  const lean = (d) => {
    way = d;
    const to = target(d);
    stops.forEach((s, i) => s.el.classList.toggle("off", d > 0 ? i < to : d < 0 && i > to));
  };
  /** Whether a thumb means it: it's gone an eighth of the screen, or it's going fast. A small slow nudge doesn't, and goes back to where it was. */
  const means = (d, speed) => (Math.abs(d) > view.h * 0.12 || (Math.abs(d) > 16 && Math.abs(speed) > 0.4) ? Math.sign(d) : 0);
  /** How far the finger itself has gone since it came down. (The page may be going by itself still, under one that's only resting on it.) */
  let moved = 0;
  /** Where the page was over the last tenth of a second of a thumb: how fast it's going by that, and not by two looks at it a moment apart. */
  let trail = [];
  const speed = () => {
    const [a, b] = [trail[0], trail.at(-1)];
    return trail.length > 1 && b[0] - a[0] > 24 ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
  };
  let paused;
  /** Nobody's touching it and it hasn't moved for a bit. A phone that's busy says nothing for a while and then goes on, so it's asked twice. */
  function still() {
    const y = scrollY;
    requestAnimationFrame(() => requestAnimationFrame(() => (touching || Math.abs(scrollY - y) > 0.5 ? soon() : settle())));
  }
  const soon = () => {
    clearTimeout(wait);
    wait = setTimeout(still, 130);
  };
  /** It's still, and every stop's a stop again. */
  function settle() {
    clearTimeout(wait);
    if (touching) return;
    bound = null;
    // (Somebody's typing: where the page is, is their keyboard's to say.)
    if (thumb && !document.activeElement?.matches("input")) {
      const y = scrollY;
      const near = stopAt(y);
      const swiped = performance.now() - letGo < 2500;
      // Stopped short, by a finger that came down on it and went up again: it goes on to where it was going. (Brought here by something else, to the nearest.)
      if (Math.abs(stops[near].top - y) > 3 && y < stops.at(-1).top) return scrollTo({ top: stops[swiped ? at : near].top, behavior: reduce ? "instant" : "smooth" });
      // (A push so small it wasn't one to us, and was to the phone.)
      if (swiped && near !== at) told = true;
      at = near;
      lean(0);
    }
    if (told) say();
  }
  addEventListener(
    "scroll",
    () => {
      soon();
      if (!touching || !thumb || Math.abs(moved) < 10) return;
      const now = performance.now();
      trail = [...trail.filter(([t]) => now - t < 100), [now, scrollY]];
      const look = () => {
        const d = means(scrollY - from, speed());
        if (d !== way) lean(d);
      };
      look();
      // It's stopped, and still down: how fast it came is nothing now.
      clearTimeout(paused);
      paused = setTimeout(() => {
        trail = [];
        if (touching) look();
      }, 110);
    },
    { passive: true }
  );
  addEventListener("scrollend", () => touching || settle(), { passive: true });
  addEventListener(
    "touchstart",
    (e) => {
      clearTimeout(wait);
      bound = null;
      if (e.touches.length > 1) return;
      [touching, way, moved, from] = [true, null, 0, scrollY];
      // (By the finger's own clock: a busy phone hears of it late.)
      finger = [e.touches[0].clientX, e.touches[0].clientY, e.timeStamp];
      trail = [];
    },
    { passive: true, capture: true }
  );
  addEventListener(
    "touchmove",
    (e) => {
      const y = finger[1] - e.touches[0].clientY;
      // From here on it's the thumb that's moving it.
      if (Math.abs(moved) < 10 && Math.abs(y) >= 10) {
        from = scrollY;
        trail = [[performance.now(), from]];
      }
      moved = y;
    },
    { passive: true }
  );
  for (const k of ["touchend", "touchcancel"])
    addEventListener(
      k,
      (e) => {
        touching = e.touches.length > 0;
        if (touching) return;
        letGo = performance.now();
        clearTimeout(paused);
        soon();
        if (!thumb) return;
        // Which way: the page says, or, for a flick too quick for it to have moved yet, the finger.
        const t = e.changedTouches[0];
        const [dx, dy, ms] = [t.clientX - finger[0], finger[1] - t.clientY, e.timeStamp - finger[2]];
        if (Math.abs(dy) < 10) return;
        const d = means(scrollY - from, speed()) || (ms < 250 && Math.abs(dy) > Math.abs(dx) * 1.4 ? means(dy, dy / Math.max(8, ms)) : 0);
        if (!d) return;
        if (d !== way) lean(d);
        at = target(d);
        told = true;
      },
      { passive: true }
    );

  // ---------- a beat at a time, without one ----------

  /** To a beat. One that's next to this one is gone to as a swipe would; anything further is there at once. */
  function to(i, s = 0, near = false) {
    const p = parts[i];
    if (!p) return;
    [bound, told, letGo] = [[i, s], true, -1e4];
    const top = p.top + (p.n ? s * step(p) : 0);
    if (thumb) {
      at = stopAt(top);
      lean(0);
    }
    scrollTo({ top, behavior: reduce || !near ? "instant" : "smooth" });
    soon();
  }
  function go(d) {
    let [i, s] = here();
    s += d;
    if (s < 0) s = parts[--i]?.n;
    else if (s > parts[i].n) [i, s] = [i + 1, 0];
    if (parts[i]) to(i, s, true);
  }
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input, textarea, select, [role='slider'], [contenteditable], .y-strip")) return;
    const d = e.key === " " ? (e.target.closest?.("button, a") ? 0 : e.shiftKey ? -1 : 1) : KEYS[e.key];
    if (!d) return;
    const [i] = here();
    // The last part's as long as it is: down is the browser's, and so is up till its top.
    if (parts[i].free && (d === 1 || (d === -1 && scrollY > parts[i].top + 8))) return;
    e.preventDefault();
    if (d === "first") to(0);
    else if (d === "last") to(parts.length - 1);
    else go(d);
  });
  // Next and Back, for a switch, a voice, or somebody who listens to the page: there for whoever goes looking, and seen only while they're on them.
  $(".y-ways").addEventListener("click", (e) => e.target.closest("[data-go]") && go(Number(e.target.closest("[data-go]").dataset.go)));
  /** Said once it's come to rest, and once: its heading and its line. Only to somebody who moved it: whoever's reading down the page themself has it read already. */
  let told = false;
  let last = "";
  let saying;
  function say() {
    told = false;
    clearTimeout(saying);
    saying = setTimeout(() => {
      const [i, s] = here();
      if (last === `${i} ${s}`) return;
      last = `${i} ${s}`;
      const seen = $$(SAID, parts[i].el).filter((e) => {
        for (let x = e; x && x !== parts[i].el; x = x.parentElement) if (getComputedStyle(x).visibility === "hidden" || Number(getComputedStyle(x).opacity) < 0.5) return false;
        return e.offsetParent !== null;
      });
      // (A line's end is a space to an ear, and nothing's shouted: the capitals are only drawn.)
      const words = (e) => [...e.childNodes].map((x) => x.textContent).join(" ").replace(/\s+/g, " ").replace(/ ([.,?!])/g, "$1").trim();
      $(".y-aloud").textContent = seen.map((e) => words(e).replace(/([^.?!])$/, "$1.")).join(" ");
    }, 700);
  }

  // ---------- where everything is ----------

  list.forEach((p) => {
    if (p.free) return;
    p.marks = Array.from({ length: p.n + 1 }, (_, k) => make(`<i class="y-stop" style="--k:${k}" aria-hidden="true"></i>`));
    p.el.prepend(...p.marks);
  });
  /** Measured again: its lettering's come, somebody's named their show, the phone's been turned. */
  function size() {
    // (On its side there's no room for a beat.)
    thumb = byThumb && view.w < 900 && view.w < view.h * 1.05;
    document.documentElement.classList.toggle("thumb", thumb);
    parts = list.filter((p) => !p.el.hidden).map((p) => ({ ...p, top: Math.round(p.el.getBoundingClientRect().top + scrollY), hold: !p.n ? 0 : thumb ? p.marks.at(-1).offsetTop : p.el.offsetHeight - $(".pin", p.el).offsetHeight }));
    const end = document.documentElement.scrollHeight - innerHeight;
    stops = !thumb ? [] : parts.flatMap((p) => (p.free ? [{ el: p.el, top: Math.min(p.top, end), free: true }] : p.marks.map((el) => ({ el, top: p.top + el.offsetTop }))));
    if (thumb && !touching && !bound && performance.now() - letGo > 2500) at = stopAt(scrollY);
  }
  return {
    size,
    /** To a part, by what it is, or one of its states. */
    to: (el, s) => to(parts.findIndex((p) => p.el === el), s),
    /** Every part on the page with where it is: { el, n, top, hold }. */
    all: () => parts,
    held: () => parts.filter((p) => p.n),
    /** How much of a held part a state has. */
    step: (el) => step(parts.find((p) => p.el === el) ?? { hold: 1, n: 1 }),
  };
}
