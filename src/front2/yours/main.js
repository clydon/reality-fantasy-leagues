// Yours (docs/design-round/front-page-2.md, C): say a show and the page is that show's. One world behind everything, its picture, its name and its people, each
// at its own depth; the next one wipes in over it wherever down the page you are.
import where from "../../../.ui-atlas/front2/a/where.json";
import { $, make, reduce, wideScreen } from "../kit/kit.js";
import { SHOWS, anyShow, ours } from "../kit/shows.js";

const root = document.documentElement;
const worlds = $(".worlds");
const H = () => worlds.clientHeight;

/** A line of the name as wide as the page lets it be. */
function fit(el, width, most) {
  el.style.fontSize = "100px";
  const size = Math.min(most, (width / el.scrollWidth) * 100);
  el.style.fontSize = `${size}px`;
  return size;
}

/** The show's world: what's behind them, its name, and them. */
function world(key, show) {
  const w = where[key];
  const wide = wideScreen();
  const el = make(`<div class="world" style="--c:${show.colour};--deep:${show.deep};--glow:${show.glow}">
    ${w ? `<img class="w-far" src="a/${key}.${wide ? "wide" : "far"}.webp" alt="">` : ""}
    <div class="w-light"></div>
    <div class="w-name cap"><span class="turn">Turn</span>${show.lines.map((l) => `<span class="big"></span>`).join("")}</div>
    ${w ? `<img class="w-near" src="a/${key}.near.webp" alt="">` : ""}
    <div class="w-foot"></div>
  </div>`);
  [...el.querySelectorAll(".big")].forEach((s, i) => (s.textContent = show.lines[i]));
  return el;
}
/** Whose face isn't in the middle of them: moved over by this much of the screen. */
const OVER = { severance: -0.17, dragrace: 0, survivor: 0.02, bakeoff: -0.04 };
/** Where they stand: their head just over the foot of the name, so it's read and they're in front of it. */
function set(el, key, show) {
  const w = where[key];
  const wide = wideScreen();
  const side = wide ? 48 : 16;
  const room = wide ? innerWidth * 0.5 : innerWidth - 2 * side;
  let y = wide ? 176 : 104;
  el.querySelectorAll(".big").forEach((s) => {
    const size = fit(s, room, wide ? 210 : show.lines.length > 1 ? 132 : 150);
    s.style.top = `${y}px`;
    y += size * 0.83;
  });
  if (!w) return;
  const near = el.querySelector(".w-near");
  const far = el.querySelector(".w-far");
  const [, , nw, nh] = w.near;
  const shape = (w.w * nw) / (w.h * nh);
  if (wide) {
    const h = H() * 0.9;
    Object.assign(near.style, { height: `${h}px`, bottom: "0", left: `${Math.min(innerWidth - h * shape - 10, innerWidth * 0.72 - (h * shape) / 2)}px` });
    Object.assign(far.style, { width: "100%", height: "100%", objectFit: "cover", left: "0" });
    return;
  }
  // From the name's foot to the bottom of the screen; a crowd is as wide as it can be and a bit.
  const top = y - (show.lines.length > 1 ? 34 : 26);
  const h = Math.min(H() - top, (innerWidth * 1.5) / shape);
  Object.assign(near.style, { height: `${h}px`, top: `${top}px`, left: `${innerWidth * (0.5 + (OVER[key] ?? 0)) - (h * shape) / 2}px` });
  Object.assign(far.style, { height: "100%", transform: "translateX(-50%)" });
}

let now = null;
export function show(key, said) {
  const s = said ?? SHOWS[key];
  if (now && now.name === s.name) return;
  now = s;
  const el = world(key, s);
  worlds.append(el);
  set(el, key, s);
  if (worlds.children.length > 1 && !reduce) {
    el.classList.add("coming");
    el.addEventListener("animationend", (e) => e.target === el && done(el), { once: false });
  } else done(el);
  for (const [k, v] of [["--c", s.colour], ["--deep", s.deep], ["--glow", s.glow]]) root.style.setProperty(k, v);
}
const done = (el) => {
  while (worlds.firstElementChild !== el) worlds.firstElementChild.remove();
};

show(location.hash.slice(1) in SHOWS ? location.hash.slice(1) : "survivor");
document.fonts.ready.then(() => set(worlds.lastElementChild, ours(now.name) ?? "x", now));

const input = $("#show");
let wait;
input.addEventListener("input", () => {
  clearTimeout(wait);
  const t = input.value;
  wait = setTimeout(() => {
    const k = ours(t);
    if (k) return show(k);
    if (t.trim().length > 1) show("x", anyShow(t));
  }, 420);
});
