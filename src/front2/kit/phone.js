// A phone with one of the app's own screens in it: a plain dark shape, nobody's brand, and in it the screen as the app has it, copied from the app itself
// (scripts/front/screens.js), at close to its real size and cut by whatever's round it.
//
// It's a picture: nothing in it can be reached by a key, and nothing's read of it out loud, since the words beside it say what it shows. A tap on something in it that looks
// like it does something does (`tap`): where it was is worked out from where the finger came down.
import { $, make, reduce } from "./kit.js";
import { put } from "./phone-put.js";

/** A screen's own look, once on the page however many phones have it. */
const worn = new Set();
/** `screen`: one of kit/screens; `whose`: which of the people in it. `z` is how big it is against the real thing. */
export function phone(screen, whose, { name = "", cls = "" } = {}) {
  if (!worn.has(screen)) {
    worn.add(screen);
    document.head.append(Object.assign(document.createElement("style"), { textContent: screen.css }));
  }
  let states = screen.phones[whose];
  const el = make(`<div class="ph ${cls}" data-whose="${whose}" aria-hidden="true"${name ? ` data-name="${name}"` : ""}><div class="ph-glass" inert><div class="ph-screen"></div></div></div>`);
  const box = $(".ph-screen", el);
  // (Its pictures are asked for with it, so it's empty till the first screen's are in.)
  const first = () => (box.at ?? -1) < 0 && put(box, states, 0, screen.drawings);
  if (document.readyState === "complete") first();
  else addEventListener("load", () => setTimeout(first, 600));
  const at = (hook) => [...box.querySelectorAll(`.h-${hook}`)];
  return {
    el,
    box,
    at,
    last: states.length - 1,
    /** Somebody else's screen in the same phone: how it went for whoever said something different. */
    wear(who, n) {
      states = screen.phones[who];
      box.at = -1;
      put(box, states, n, screen.drawings);
    },
    /** Which state's up. */
    show: (n) => put(box, states, n, screen.drawings),
    /** On to another state as a thumb goes on to it: what was there goes off to the left, and what's next comes in from the right. */
    swipe(n) {
      if (reduce) return put(box, states, n, screen.drawings);
      const was = box.cloneNode(true);
      box.before(was);
      put(box, states, n, screen.drawings);
      const z = getComputedStyle(box).transform;
      const go = (e, a, b) => e.animate([{ transform: `translate3d(${a},0,0) ${z}` }, { transform: `translate3d(${b},0,0) ${z}` }], { duration: 560, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
      go(was, "0", "-100%").finished.then(() => was.remove(), () => was.remove());
      go(box, "100%", "0");
    },
    /** A finger on it: `f(hook, i)` with the name of what it came down on, or null. */
    tap(hooks, f) {
      el.addEventListener("click", (e) => {
        for (const h of hooks)
          for (const [i, x] of at(h).entries()) {
            const b = x.getBoundingClientRect();
            if (e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom) return f(h, i);
          }
        f(null, 0);
      });
    },
  };
}
