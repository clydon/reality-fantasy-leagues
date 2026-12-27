// A phone with one of the app's own screens in it: a plain dark shape, nobody's brand, and in it the screen as the app has it, copied from the app itself
// (scripts/front/screens.js), at close to its real size and cut by whatever's round it.
//
// The screens are files of their own, asked for once the first screen of the page is up and its pictures are in: nothing of a phone's in the way of what somebody came to. Till
// one's here the phone is dark, and goes to whichever state it's been asked for when it is.
//
// It's a picture: nothing in it can be reached by a key, and nothing's read of it out loud, since the words beside it say what it shows. A tap on something in it that looks
// like it does something does (`tap`): where it was is worked out from where the finger came down.
import { $, make, reduce } from "./kit.js";
import { put } from "./phone-put.js";
import { count, goesOn, lands, onTable, pays, sweeps, ticks } from "./table-moves.js";

/** (Each by its whole address: where the page is handed out they're in a folder named by what's in it, scripts/front/live.js.) */
const FILES = { party: "a/ph/party.json", friends: "a/ph/friends.json", couch: "a/ph/couch.json" };
/** What comes before `a/` in any of them, which their pictures' addresses want too. */
const ROOT = FILES.party.slice(0, -15);
const up = new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", () => setTimeout(r, 700))));
const kept = {};
const fetched = async (name, left = 3) => {
  try {
    const r = await fetch(FILES[name], { credentials: "omit" });
    if (!r.ok) throw r;
    const s = JSON.parse((await r.text()).replace(/(src=\\"|url\()a\//g, `$1${ROOT}a/`));
    document.head.append(Object.assign(document.createElement("style"), { textContent: s.css }));
    return s;
  } catch (e) {
    // No signal just then: again in a while, and then it's left dark.
    if (!left) throw e;
    await new Promise((r) => setTimeout(r, 4000));
    return fetched(name, left - 1);
  }
};
const screenOf = (name) => (kept[name] ??= up.then(() => fetched(name)));

/** `screen`: one of FILES; `whose`: which of the people in it, and `states`, how many there are of it. */
export function phone(screen, whose, states) {
  const el = make(`<div class="ph of-${whose}" aria-hidden="true"><div class="ph-glass" inert><div class="ph-screen"></div></div></div>`);
  const box = $(".ph-screen", el);
  let kit = null;
  let who = whose;
  let want = 0;
  const draw = () => {
    if (!kit) return;
    const [was, tag, won] = [onTable(box), box.querySelector(".h-tag"), box.querySelector(".h-won")];
    const left = count(box);
    put(box, kit.phones[who], want, kit.drawings, kit.phones[kit.base]?.[0]);
    goesOn(box, left);
    if (reduce) return;
    lands(box, was, tag);
    if (!won) pays(box);
  };
  let off = 0;
  screenOf(screen).then((s) => {
    kit = s;
    draw();
    if (!reduce) box.animate([{ opacity: 0 }, { opacity: 1 }], 260);
  }, () => {});
  const at = (hook) => [...box.querySelectorAll(`.h-${hook}`)];
  return {
    el,
    at,
    last: states - 1,
    /** A second gone by, on a count that's on it. */
    tick: () => ticks(box),
    /** Which state's up. */
    show(n) {
      const wait = !reduce && kit && n > want ? sweeps(box) : 0;
      want = n;
      clearTimeout(off);
      if (wait) off = setTimeout(draw, wait);
      else draw();
    },
    /** Somebody else's screen in the same phone: how it went for whoever said something different. */
    wear(other, n) {
      [who, want] = [other, n];
      box.at = -1;
      draw();
    },
    /** On to another state as a thumb goes on to it: what was there goes off to the left, and what's next comes in from the right. */
    swipe(n) {
      const was = !reduce && kit && box.cloneNode(true);
      want = n;
      if (was) box.before(was);
      draw();
      if (!was) return;
      const z = getComputedStyle(box).transform;
      const go = (e, a, b) => e.animate([{ transform: `translate3d(${a},0,0) ${z}` }, { transform: `translate3d(${b},0,0) ${z}` }], { duration: 560, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
      const gone = () => was.remove();
      go(was, "0", "-100%").finished.then(gone, gone);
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
