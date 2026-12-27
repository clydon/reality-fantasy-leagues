// A question's card on the move, in a copy of the app's screen (phone.js; and the door of /play's phones, src/play/landing/real.tsx). A copy is how a screen stood at a moment, so what the app does
// between two of them (sports/midgame/moves.ts, table.css) is done again here, from the names the copy keeps (scripts/front/screens/party.js HOOKS): a chip nobody had seen yet is thrown from the
// tray and lands, the tag drops on the answer that's right, the other side goes off with its chips, and what you've won is up. Transforms alone, each handed to the browser once.
const FALL = "cubic-bezier(.5,0,.9,.6)";
const RISE = "cubic-bezier(.15,.6,.4,1)";

const sideOf = (box, e) => [...box.querySelectorAll(".h-answer")].indexOf(e.closest(".h-answer"));
const chips = (box) => [...box.querySelectorAll(".h-chip")].filter((e) => e.firstElementChild);
/** Who's on what, as it stands. */
export const onTable = (box) => new Set(chips(box).map((e) => `${sideOf(box, e)} ${e.className}`.replace(/ [a-z]\w*_\w+/g, "")));

/** What's new on it since `was` (onTable) comes down in its place. */
export function lands(box, was, tagWas) {
  let n = 0;
  for (const e of chips(box)) {
    if (was.has(`${sideOf(box, e)} ${e.className}`.replace(/ [a-z]\w*_\w+/g, ""))) continue;
    const turn = (y, deg) => `translateY(${y}px) perspective(400px) rotateX(${deg}deg)`;
    e.animate([{ transform: turn(120, 0), easing: RISE }, { transform: turn(-46, 150), offset: 0.36, easing: FALL }, { transform: turn(0, 360), offset: 0.86, easing: RISE }, { transform: turn(-5, 360), offset: 0.93, easing: FALL }, { transform: turn(0, 360) }], { duration: 480, delay: n++ * 90, fill: "backwards" });
  }
  const tag = box.querySelector(".h-tag");
  if (tag && !tagWas) tag.animate([{ transform: "translateY(-64px) scale(1.25)", opacity: 0 }, { transform: "translateY(2px) scale(.98)", opacity: 1, offset: 0.55 }, { transform: "none", opacity: 1 }], { duration: 280, easing: "cubic-bezier(.3,0,.5,1)" });
}
/** What you've won, up on it. */
export const pays = (box) => box.querySelector(".h-won")?.animate([{ transform: "scale(.35)", opacity: 0 }, { transform: "scale(1.14)", opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.3,0,.3,1)", fill: "backwards" });

/** Told, and going on from there: whoever's on the side that wasn't goes off it first. How long that takes (ms); 0 where there's nobody. */
export function sweeps(box) {
  const tag = box.querySelector(".h-tag");
  if (!tag || box.querySelector(".h-won")) return 0;
  const right = sideOf(box, tag);
  const off = chips(box).filter((e) => sideOf(box, e) !== right);
  const way = right === 0 ? 1 : -1;
  for (const [k, e] of off.entries()) e.animate([{ transform: "none" }, { transform: `translateX(${way * 240}px) rotate(${way * 130}deg)` }], { duration: 340, delay: (way > 0 ? k : off.length - 1 - k) * 45, fill: "both", easing: "linear" });
  return off.length ? 300 + off.length * 45 : 0;
}

/** The count to the next question, or of how long there is to answer (play/you-row.tsx), in seconds: null where there's none. */
export function count(box) {
  const at = /^(\d+):(\d\d)$/.exec(box.querySelector(".h-count")?.textContent ?? "");
  return at ? Number(at[1]) * 60 + Number(at[2]) : null;
}
const set = (box, s) => (box.querySelector(".h-count").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
/** A second off it: what a copy of it can't do by itself. It stops at one: what comes then is the next state's. */
export function ticks(box) {
  const s = count(box);
  if (s > 1) set(box, s - 1);
}
/** A state that was copied sooner after the last than it's shown here: its count goes on from where it had got to (`was`), and never back up. */
export function goesOn(box, was) {
  const s = count(box);
  if (was != null && s > was && s - was < 12) set(box, was);
}
