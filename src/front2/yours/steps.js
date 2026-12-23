// Where you are on the page, and that there's more of it (the user, 2026-12-23: "sometimes they might think scrolling is not reacting so they might think
// they've reached the end"). The app's episode strip: a bar a part, the one you're in filling with every bit of a swipe, even while a part holds still; a
// tap goes to one. As a part ends, the next says its name at the foot. And the first screen lifts a little, twice, till it's touched.
import { $, $$, clamp, go, make, put, reduce, view } from "../kit/kit.js";

/** `parts`: [{ el, name, to }], in the page's order: `to`, how far into it a tap goes (where it's all there), of the screens it holds for. */
export function steps(parts) {
  const el = make(`<nav class="y-steps" aria-label="Parts of this page">${parts.map((p) => `<button type="button" aria-label="${p.name}"><i><u></u></i></button>`).join("")}</nav>`);
  const next = make(`<button type="button" class="y-next" tabindex="-1" aria-hidden="true"><span>Next</span><b></b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>`);
  document.body.append(el, next);
  const all = $$("button", el);
  const fills = $$("u", el);
  let tops = [];
  let end = 1;
  let now = -1;
  let said = -1;
  const measure = () => {
    tops = parts.map((p) => (p.el.hidden ? null : p.el.getBoundingClientRect().top + scrollY));
    end = document.documentElement.scrollHeight - view.h;
    all.forEach((b, i) => (b.hidden = tops[i] == null));
    now = -1;
  };
  /** Halfway up the screen, a part's the one you're in. */
  const from = (i) => (i ? tops[i] - view.h * 0.5 : 0);
  const after = (i) => {
    for (let k = i + 1; k < parts.length; k++) if (tops[k] != null) return k;
    return -1;
  };
  function run(y) {
    let i = parts.length - 1;
    while (i > 0 && (tops[i] == null || y < from(i))) i--;
    const n = after(i);
    const p = clamp((y - from(i)) / Math.max(1, (n < 0 ? end : from(n)) - from(i)));
    if (i !== now) {
      now = i;
      all.forEach((b, k) => {
        b.classList.toggle("was", k < i);
        b.toggleAttribute("aria-current", k === i);
      });
      fills.forEach((u, k) => k !== i && put(u, { sx: k < i ? 1 : 0.0001 }));
    }
    put(fills[i], { sx: Math.max(0.0001, p) });
    // The next one's name, from when this one lets go till it's plainly coming up itself (never over what's still being read).
    const left = n < 0 ? 0 : (tops[n] - y) / view.h;
    const on = i > 0 && n > 0 && left < 0.985 && left > 0.74;
    if (on && said !== n) {
      said = n;
      $("b", next).textContent = parts[n].name;
    }
    next.classList.toggle("on", on);
  }
  const jump = (i) => {
    const { el: at, to = 0.5 } = parts[i];
    go(i ? tops[i] + Math.max(0, at.offsetHeight - view.h) * to : 0);
  };
  all.forEach((b, i) => b.addEventListener("click", () => jump(i)));
  next.addEventListener("click", () => said > 0 && go(tops[said]));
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
