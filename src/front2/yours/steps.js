// Where you are on the page, and that there's more of it (the user, 2026-12-23: "sometimes they might think scrolling is not reacting so they might think
// they've reached the end"). The app's episode strip: a bar a part, the one you're in filling a beat at a time, even while a part holds still; a tap goes to
// one, where it first stands still. And the first screen lifts a little, twice, till it's touched.
import { $$, clamp, make, put, reduce, view } from "../kit/kit.js";

/** `parts`: [{ el, name }], in the page's order. `where()`: those that are on it, with their places (beats.js); `to(el)`: go to one. */
export function steps(parts, where, to) {
  const el = make(`<nav class="y-steps" aria-label="Parts of this page">${parts.map((p) => `<button type="button" aria-label="${p.name}"><i><u></u></i></button>`).join("")}</nav>`);
  document.body.append(el);
  const all = $$("button", el);
  const fills = $$("u", el);
  let on = [];
  let now = -1;
  const measure = () => {
    on = where().map((p) => ({ ...p, i: parts.findIndex((x) => x.el === p.el) }));
    all.forEach((b, i) => (b.hidden = !on.some((p) => p.i === i)));
    now = -1;
  };
  function run(y) {
    if (!on.length) return;
    // Halfway up the screen, a part's the one you're in.
    let k = on.length - 1;
    while (k && y < on[k].top - view.h * 0.5) k--;
    const { i, top, hold, n = 0 } = on[k];
    if (i !== now) {
      now = i;
      all.forEach((b, m) => {
        b.classList.toggle("was", m < i);
        if (m === i) b.setAttribute("aria-current", "step");
        else b.removeAttribute("aria-current");
      });
      fills.forEach((u, m) => m !== i && put(u, { sx: m < i ? 1 : 0.0001 }));
    }
    const come = k ? clamp((y - top) / (view.h * 0.5) + 1) : 1;
    put(fills[i], { sx: Math.max(0.0001, (come + (n ? clamp((y - top) / hold) * n : 0)) / (n + 1)) });
  }
  all.forEach((b, i) => b.addEventListener("click", () => to(parts[i].el)));
  return { run, measure };
}

/** The first screen lifts, twice, and what's under it shows; the first touch of anything ends it. */
export function lift(hero, under) {
  if (reduce) return;
  const both = [hero, under];
  const stop = () => {
    both.forEach((e) => e.classList.remove("lift"));
    ["scroll", "pointerdown", "keydown", "focusin"].forEach((k) => removeEventListener(k, stop, true));
  };
  ["scroll", "pointerdown", "keydown", "focusin"].forEach((k) => addEventListener(k, stop, { capture: true, passive: true }));
  both.forEach((e) => e.classList.add("lift"));
  hero.addEventListener("animationend", (e) => e.target === hero && stop());
}
