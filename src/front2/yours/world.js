// The show's world, behind the whole page: its picture, its name and its people, each at its own depth.
import where from "../../../.ui-atlas/front2/a/where.json";
import { $, $$, fade, make, put, wideScreen } from "../kit/kit.js";
import { pal } from "../kit/deal.js";

export { where };
export const worlds = $(".worlds");
const H = () => worlds.clientHeight;

/** A line of the name as wide as the page lets it be. */
function fit(el, width, most) {
  el.style.fontSize = "100px";
  const size = Math.min(most, (width / el.scrollWidth) * 100);
  el.style.fontSize = `${size}px`;
  return size;
}
/** A show we've no picture of has people all the same: who they are is yours to say. */
export function world(key, show) {
  const w = where[key];
  const el = make(`<div class="world${w ? "" : " plain"}" style="--c:${show.colour};--deep:${show.deep};--glow:${show.glow}">
    ${w ? `<img class="w-far" src="a/${key}.${wideScreen() ? "wide" : "far"}.webp" alt="">` : `<div class="w-far w-beams"></div>`}
    <div class="w-light"></div>
    <div class="w-name cap"><span class="turn">Turn</span>${show.lines.map(() => `<span class="big"></span>`).join("")}</div>
    ${w ? `<img class="w-near" src="a/${key}.near.webp" alt="">` : `<div class="w-near w-pals">${[2, 0, 3, 1, 0].map((n) => `<span>${pal(n)}</span>`).join("")}</div>`}
    <div class="w-foot"></div>
    <div class="w-veil"></div>
  </div>`);
  $$(".big", el).forEach((s, i) => (s.textContent = show.lines[i]));
  return el;
}
/** Whose face isn't in the middle of them: moved over by this much of the screen. */
const OVER = { severance: -0.17, survivor: 0.02, bakeoff: -0.04, dwts: -0.02 };
/** Where they stand: their head just over the foot of the name, so it's read and they're in front of it. */
export function set(el, key, show) {
  const w = where[key];
  const wide = wideScreen();
  let y = wide ? 176 : 104;
  $$(".big", el).forEach((s) => {
    const size = fit(s, wide ? innerWidth * 0.5 : innerWidth - 32, wide ? 210 : show.lines.length > 1 ? 132 : 150);
    s.style.top = `${y}px`;
    y += size * 0.83;
  });
  const near = $(".w-near", el);
  const top = y - (show.lines.length > 1 ? 34 : 26);
  if (!w) return Object.assign(near.style, wide ? { left: "46%", right: "-2%", height: "78%", bottom: "0" } : { left: "-7%", right: "-7%", top: `${Math.max(top, H() * 0.33)}px`, bottom: `${H() * 0.21}px` });
  const [, , nw, nh] = w.near;
  const shape = (w.w * nw) / (w.h * nh);
  if (wide) {
    const h = H() * 0.9;
    return Object.assign(near.style, { height: `${h}px`, bottom: "0", left: `${Math.min(innerWidth - h * shape - 10, innerWidth * 0.72 - (h * shape) / 2)}px` });
  }
  // From the name's foot to the bottom of the screen; a crowd is as wide as it can be and a bit.
  const h = Math.min(H() - top, (innerWidth * 1.5) / shape);
  Object.assign(near.style, { height: `${h}px`, top: `${top}px`, left: `${innerWidth * (0.5 + (OVER[key] ?? 0)) - (h * shape) / 2}px` });
}

/** How the world's standing for whichever part you're at: kept, so the next show comes in standing the same way. */
const pose = { near: { x: 0, y: 0, s: 1, o: 1 }, name: { y: 0, o: 1 }, veil: 0, far: 1, foot: 1 };
export function stand(el = worlds.lastElementChild) {
  if (!el) return;
  put($(".w-near", el), pose.near);
  put($(".w-name", el), pose.name);
  put($(".w-far", el), { s: pose.far });
  fade($(".w-veil", el), pose.veil);
  fade($(".w-foot", el), pose.foot);
}
export function at({ near, name, ...rest }) {
  Object.assign(pose.near, near);
  Object.assign(pose.name, name);
  Object.assign(pose, rest);
  stand();
}
