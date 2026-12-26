// The call, on the phones it comes to (the user, 2026-12-26: "I think the homepage could use some 'simulated' phone screens too", then "a populated, exciting real view of
// the app so expectations are met"). They're the party's own screens (kit/screens/party.json, scripts/front/screens.js), of one evening: Maya leads, you say yes and she says
// no, and there's a touchdown. Two ways to show it:
//
//   a  yours, as big as it is in your hand: the question lands, your thumb says yes, and everybody's face lands on what they said
//   b  yours and Maya's, a slice of each, where the question is: the same thing lands on both at the same moment, and does one of you good
//
// On a computer there's room for them whole.
import { make, reduce, shortScreen, wideScreen } from "../kit/kit.js";
import { phone } from "../kit/phone.js";
import { face } from "../kit/shows.js";
import PARTY from "../kit/screens/party.json";

const PLAY = "https://gameyourshow.com/play#bots";
const [ASK, SAID, CLOSED, CAME] = ["ask", "said", "closed", "came"].map((s) => PARTY.states.indexOf(s));
const OUT = "cubic-bezier(.16,1,.3,1)";

/** `el`: where the phones stand; `ground`: what they go down behind; `told(yes)`: which way it went for you, since the words beside it say so. */
export function evening(el, way, ground, told) {
  const wide = wideScreen();
  const whose = way === "b" ? ["you", "maya"] : wide ? ["maya", "dev", "you"] : ["you"];
  const all = whose.map((k) => phone(PARTY, k, { cls: `of-${k}` }));
  const yours = all[whose.indexOf("you")];
  el.classList.add(`way-${way}`);
  if (way === "b") el.append(...all.map((p, i) => {
    const s = make(`<div class="ph-slice">${face(whose[i], 46)}<b>${i ? "Maya" : "You"}</b></div>`);
    s.prepend(p.el);
    return s;
  }));
  else el.append(...all.map((p) => p.el));
  const parts = [...el.children];
  const finger = make('<i class="ph-thumb"></i>');
  yours.el.append(finger);
  let at = 0;
  /** What you said: yes, unless you've tapped No. */
  let yes = true;
  let waits = [];
  const later = (ms, f) => waits.push(setTimeout(f, reduce ? 0 : ms));
  /** The card comes out from under the field, as it does in the app: on all of them at once. */
  const lands = (p) => {
    const [c] = p.at("card");
    if (c && !reduce) c.animate([{ transform: "translate3d(0,-46%,0)", opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: "none", opacity: 1 }], { duration: 460, easing: OUT });
  };
  const hide = (on) => all.forEach((p) => p.at("card").forEach((c) => (c.style.visibility = on ? "hidden" : "")));
  /** A thumb comes down on one of the two answers. */
  function press(i) {
    const b = yours.at("answer")[i]?.getBoundingClientRect();
    const g = yours.el.getBoundingClientRect();
    if (!b || reduce) return;
    finger.style.left = `${b.left - g.left + b.width * 0.62}px`;
    finger.style.top = `${b.top - g.top + b.height * 0.62}px`;
    finger.animate([{ opacity: 0, transform: "translate3d(18px,40px,0) scale(1.15)" }, { opacity: 1, transform: "none", offset: 0.5 }, { opacity: 1, transform: "scale(.8)", offset: 0.68 }, { opacity: 0, transform: "translate3d(8px,26px,0)" }], { duration: 760, easing: OUT });
  }
  const pop = (hook) => (p) => reduce || p.at(hook).forEach((x) => x.animate([{ transform: "scale(1.06)" }, { transform: "none" }], { duration: 420, easing: OUT }));
  /** The phones up, and the question on them; then what everybody said. `said`: what you did, if it was you who tapped. */
  function ask() {
    all.forEach((p) => p.show(ASK));
    hide(!reduce);
    later(420, () => (hide(false), all.forEach(lands)));
    later(1150, () => press(0));
    later(1560, () => all.forEach((p) => p.show(SAID)));
    later(2250, () => all.forEach((p) => p.show(CLOSED)));
  }
  function came() {
    hide(false);
    all.forEach((p) => p.show(CAME));
    all.forEach(lands);
    all.forEach(pop("points"));
  }
  function to(s) {
    if (s === at) return;
    const was = at;
    at = s;
    waits.forEach(clearTimeout);
    waits = [];
    // Up from the foot of the screen, one just after another, and back down to it.
    parts.forEach((x, i) => {
      x.style.transitionDelay = s && !was ? `${i * 60}ms` : "0ms";
      x.classList.toggle("up", s > 0);
    });
    ground.classList.toggle("up", s > 0);
    if (s === 1 && was === 0) ask();
    else if (s === 1) all.forEach((p) => p.show(CLOSED));
    else if (s === 2) came();
  }
  // A tap on Yes or No is what you say, there and then; and anywhere else in it goes to where all of it's real.
  yours.tap(["answer"], (h, i) => {
    if (h !== "answer") return void (location.href = PLAY);
    if (at !== 1) return;
    waits.forEach(clearTimeout);
    waits = [];
    hide(false);
    if (yes !== !i) {
      yes = !i;
      told(yes);
      yours.wear(yes ? "you" : "no", SAID);
    } else yours.show(SAID);
    all.forEach((p) => p.show(SAID));
    press(i);
    later(900, () => all.forEach((p) => p.show(CLOSED)));
  });
  return {
    to,
    /** From just under the words, which are a line shorter here than what's said of the lobby: `top`, where the scene begins. */
    measure(top) {
      el.style.top = wide ? "" : `${(shortScreen() ? 142 : 164) - top}px`;
    },
  };
}
