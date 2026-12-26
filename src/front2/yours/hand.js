// The app in somebody's hand (the user, 2026-12-26: "a populated, exciting real view of the app so expectations are met", and of what was drawn: "yes, put those three phones on the
// front page"): two of its screens as they really are, copied from the app with a made-up couch in it (kit/screens, scripts/front/screens.js). The third, the party's, is
// party-phones.js.
//
//   watched  the show on a television and your phone under it, the talk coming in at your minute
//   home     your Home, a swipe from one show to the next
import { $, make, reduce, src, view } from "../kit/kit.js";
import { phone } from "../kit/phone.js";
import { turns } from "./timed.js";

const door = () => void (location.href = "https://gameyourshow.com/start/1");
/** Up from the foot of the screen, one just after another, and back down to it. */
const lift = (els, on) => els.forEach((x, i) => {
  x.style.transitionDelay = on ? `${i * 110}ms` : "0ms";
  x.classList.toggle("up", on);
});
const stand = (el, html = "") => {
  const box = make(`<div class="h-phones">${html}</div>`);
  $(".pin", el).append(box);
  return box;
};

export function watched(el) {
  const box = stand(el, `<div class="h-tv" aria-hidden="true"><img ${src("a/ph/tv.webp")} alt=""></div>`);
  const p = phone("couch", "along", 2);
  box.append(p.el);
  p.tap([], door);
  let on = null;
  let wait;
  /** `here`: whether the part has the screen. */
  return (here) => {
    if (here === on) return;
    on = here;
    lift([...box.children], here);
    clearTimeout(wait);
    if (!here) return p.show(0);
    // And as it goes, somebody says something.
    wait = setTimeout(() => p.show(p.last), reduce ? 0 : 1500);
  };
}

/** `turn(i)`: another show's come up in it. */
export function home(el, turn) {
  const box = stand(el);
  const p = phone("couch", "home", 3);
  box.append(p.el);
  let at = 0;
  const next = () => {
    at = (at + 1) % (p.last + 1);
    p.swipe(at);
    turn(at);
  };
  const rolls = turns(2900, next);
  p.tap(["go"], (h) => (h ? door() : next()));
  /** `px`: how far past its top the page is. */
  return (px) => {
    const here = px > -view.h * 0.4 && px < view.h * 0.6;
    lift([p.el], here);
    rolls(here);
  };
}
