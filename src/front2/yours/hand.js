// The app in somebody's hand, in three places (the user, 2026-12-26: "a populated, exciting real view of the app so expectations are met"): each of its screens as it really is,
// copied from the app with a made-up couch in it (kit/screens/couch.json, scripts/front/screens.js). (The party's phones are party-phones.js.)
//
//   paces    one game on two phones: hers has the scores through Episode 7, yours stops at 3; then you've watched, and it's yours
//   watched  the show on a television and your phone under it, the talk coming in at your minute
//   home     your Home, a swipe from one show to the next
import { $, $$, make, reduce, src, view, wideScreen } from "../kit/kit.js";
import { phone } from "../kit/phone.js";
import COUCH from "../kit/screens/couch.json";
import { timed, turns } from "./timed.js";

const START = "https://gameyourshow.com/start/1";
const door = () => void (location.href = START);
const lift = (els, on) => els.forEach((x, i) => {
  x.style.transitionDelay = on ? `${i * 110}ms` : "0ms";
  x.classList.toggle("up", on);
});

export function paces(el) {
  const pin = $(".pin", el);
  el.classList.add("on-phones");
  pin.innerHTML = `<div class="y-say"><div><h2 class="cap">Maya’s four<br>episodes ahead.<br>You can still win.</h2><p>Same game, each at your own pace.</p></div>
      <div><h2 class="cap">Nobody waited.<br>Nobody got spoiled.</h2><p>You watched when you felt like it. And you won.</p></div></div>
    <div class="h-phones"></div><p class="h-note">Example</p>`;
  const words = $$(".y-say > div", pin);
  const box = $(".h-phones", pin);
  const [hers, yours] = [phone(COUCH, "maya", { cls: "of-maya" }), phone(COUCH, "pace", { cls: "of-you" })];
  // On a phone, a slice of each, where the scores are; on a computer there's room for them whole.
  const wide = wideScreen();
  const parts = [[hers, "Maya’s"], [yours, "Yours"]].map(([p, whose]) => {
    if (wide) return p.el;
    const s = make(`<div class="h-half"><div class="h-cut"></div><b class="cap">${whose}</b></div>`);
    s.firstElementChild.append(p.el);
    return s;
  });
  box.append(...parts);
  for (const p of [hers, yours]) p.tap(["go"], door);
  let state = 0;
  // You catch up in one swipe: as far as she is, then to the end.
  const clock = timed([1700], () => {
    const t = clock.is[0];
    const n = t < 0.24 ? 0 : t < 0.75 ? 1 : 2;
    if (n === state) return;
    const on = n > state;
    state = n;
    if (on) yours.swipe(n);
    else yours.show(n);
  });
  let told = -1;
  return {
    measure() {},
    run(px, size) {
      const s = Number(px > size * 0.5);
      lift(parts, px > -view.h * 0.4);
      clock.to(0, s);
      if (s === told) return;
      told = s;
      words.forEach((x, i) => x.classList.toggle("on", i === s));
    },
  };
}

export function watched(el) {
  const pin = $(".pin", el);
  el.classList.add("on-phones");
  $(".t-from > span", pin).innerHTML = "<b>Reddit, at your minute.</b> Your friends too, three days late.";
  const box = make(`<div class="h-phones"><div class="h-tv" aria-hidden="true"><img ${src("a/ph/tv-severance.webp")} alt=""></div></div>`);
  pin.append(box);
  const p = phone(COUCH, "along", { cls: "of-you" });
  box.append(p.el);
  p.tap(["go"], door);
  let on = null;
  let wait;
  return {
    run(here) {
      if (here === on) return;
      on = here;
      lift([...box.children], here);
      clearTimeout(wait);
      if (!here) return p.show(0);
      // And as it goes, somebody says something.
      wait = setTimeout(() => p.show(p.last), reduce ? 0 : 1500);
    },
  };
}

export function home(el, turn) {
  const pin = $(".pin", el);
  el.classList.add("on-phones");
  $(".y-say p", pin).textContent = "Every show you follow. Where everyone is.";
  $(".h-phones", pin)?.remove();
  const box = make('<div class="h-phones"></div>');
  pin.append(box);
  const p = phone(COUCH, "home", { cls: "of-you" });
  box.append(p.el);
  let at = 0;
  const next = () => {
    at = (at + 1) % (p.last + 1);
    p.swipe(at);
    turn(at);
  };
  const rolls = turns(2900, next);
  p.tap(["go"], (h) => (h ? door() : next()));
  return {
    run(px) {
      const here = px > -view.h * 0.4 && px < view.h * 0.6;
      lift([p.el], here);
      rolls(here);
    },
    stop: () => rolls(false),
  };
}
