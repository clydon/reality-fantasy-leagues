// The shows' worlds, behind the whole page: each one's picture, its name and its people, each at its own depth. The page is a row of stops, each a show's, and
// the next show's world comes in over the last on the house's slant, exactly as far as you've scrolled.
import { $, $$, both, clamp, fade, make, mix, put, reduce, shortScreen, view, wideScreen } from "../kit/kit.js";
import { own, side } from "../kit/marks.js";

export const worlds = $(".worlds");

const wide = wideScreen();
let tall = worlds.clientHeight;
addEventListener("resize", () => (tall = worlds.clientHeight));
export const H = () => tall;

/** A line of the name as wide as the page lets it be. */
function fit(el, width, most) {
  el.style.fontSize = "100px";
  const size = Math.min(most, (width / el.scrollWidth) * 100);
  el.style.fontSize = `${size}px`;
  return size;
}
/** `s`: a show as main.js dresses it. Its people are its cut-out; a show we've no picture of stands as its own initials, and a game as its two sides. */
export function world(s) {
  const a = s.art ?? {};
  const far = wide ? a.wide : a.far;
  const near = wide ? (a.nearWide ?? a.near) : a.near;
  const el = make(`<div class="world${s.scene ? " scene" : ""}" style="--c:${s.c};--deep:${s.deep};--glow:${s.glow}">
    ${far ? `<img class="w-far" src="${far}" alt="">` : `<div class="w-far w-beams"></div>`}
    <div class="w-light"></div>
    <div class="w-name cap"><span class="turn">Turn</span><em class="when"></em>${s.lines.map(() => `<span class="big"></span>`).join("")}</div>
    ${near ? `<img class="w-near" src="${near}" alt="">` : !s.lines.length ? "" : s.kind === "sport" ? `<div class="w-near w-sides">${s.pair.map((k) => side(s.league, k)).join("")}</div>` : `<div class="w-near w-own">${own(s)}</div>`}
    <div class="w-foot"></div>
    <div class="w-veil"></div>
  </div>`);
  $$(".big", el).forEach((x, i) => (x.textContent = s.lines[i]));
  $(".when", el).textContent = s.when ?? "";
  $(".when", el).hidden = !s.when;
  return el;
}
/** Where they stand: their head just over the foot of the name, so it's read and they're in front of it. */
export function set(el, s) {
  let y = wide ? 176 : 110;
  $$(".big", el).forEach((x) => {
    const size = fit(x, wide ? view.w * 0.5 : view.w - 32, wide ? 210 : s.lines.length > 1 ? (shortScreen() && s.kind === "sport" ? 88 : 132) : 150);
    x.style.top = `${y}px`;
    y += size * 0.83;
  });
  const near = $(".w-near", el);
  el.stands = null;
  if (!near) return;
  near.classList.toggle("short", !!s.art?.near && !wide);
  const top = y - (s.lines.length > 1 ? 34 : 26);
  if (!s.art?.near) {
    // The letters have what's between the name's foot and "into a game", in its middle.
    const two = s.kind === "sport";
    const box = wide ? H() * 0.62 : H() * 0.66 - y - ($(".y-line") ? 58 : 0);
    const w = wide ? view.w * (two ? 0.36 : 0.44) : Math.min(view.w * (two ? 0.74 : 0.9), box / (two ? 1.2 : 0.8));
    return Object.assign(near.style, { width: `${w}px`, height: "auto", top: `${wide ? H() * 0.2 : y + (box - w * (two ? 1.16 : 0.75)) / 2}px`, left: `${wide ? view.w * (two ? 0.57 : 0.52) : (view.w - w) / 2}px` });
  }
  const [, , nw, nh] = s.art.at;
  const shape = (s.art.size[0] * nw) / (s.art.size[1] * nh);
  if (wide) {
    const h = Math.min(H() * 0.9, (view.w * 0.62) / shape);
    near.classList.toggle("short", shape > 1.9);
    return Object.assign(near.style, { height: `${h}px`, bottom: shape > 1.9 ? `${H() * 0.2}px` : "0", left: `${Math.min(view.w - h * shape - 10, view.w * 0.72 - (h * shape) / 2)}px` });
  }
  // From the name's foot to the bottom of the screen; a crowd is as wide as it can be and a bit, and stands on the line under them, never in the air.
  // (Wider than it's tall is faces, and they're seen whole: down to the line, not behind it.)
  const h = Math.min(H() - top, (view.w * (shape > 1.6 ? 1.95 : 1.5)) / shape, shape > 1.6 ? (H() * 0.7 - top) * 1.04 : 1e4);
  const down = Math.max(0, H() * 0.7 - top - h);
  near.classList.toggle("short", top + down + h < H() * 0.94);
  if (s.art?.near) el.stands = { top: top + down, h };
  Object.assign(near.style, { height: `${h}px`, top: `${top + down}px`, left: `${view.w * (0.5 + (s.art.over ?? 0)) - (h * shape) / 2}px` });
}

const REST = { x: 0, y: 0, s: 1, o: 1, name: 0, nameY: 0, veil: 0, far: 1, foot: 1 };
const pieces = new WeakMap();
/** How a world stands: `x`, `y`, `s` and `o` are its people's; `in`: how much of it has come in yet. */
export function pose(el, p, come = 1) {
  const q = { ...REST, ...p };
  const late = 1 - come;
  let at = pieces.get(el);
  if (!at) pieces.set(el, (at = [".w-near", ".w-name", ".w-far", ".w-veil", ".w-foot"].map((x) => $(x, el))));
  const [near, name, far, veil, foot] = at;
  put(near, { x: q.x + late * view.w * 0.34, y: q.y, s: q.s, o: q.o });
  put(name, { x: late * view.w * 0.2, y: q.nameY, o: q.name });
  put(far, { s: q.far });
  fade(veil, q.veil);
  fade(foot, q.foot);
}

/** `stops`: [{ id, show, pose(p, screens, stands), at() }], where `at()` is the y it comes in at, and `stands` is where its people do on a phone. `told(i)`: another one has the screen. */
export function stage(stops, told) {
  let marks = [];
  const up = new Map();
  let now = -1;
  /** From where to where each comes in over the last: as its part's top comes up the screen, or its own (`over`), for one inside a held part. */
  let spans = [];
  const measure = () => {
    marks = stops.map((s) => s.at());
    spans = stops.map((s, i) => s.over?.() ?? [marks[i] - view.h * 0.72, marks[i] - view.h * 0.12]);
  };
  const mount = (i) => {
    const s = stops[i];
    if (!s) return null;
    let el = up.get(i);
    if (el && el.of === s.show) return el;
    el?.remove();
    el = s.world ? s.world() : world(s.show);
    el.of = s.show;
    el.style.zIndex = i + 1;
    worlds.append(el);
    if (!s.world) set(el, s.show);
    up.set(i, el);
    return el;
  };
  /** (Where it was last drawn at: in a held part that isn't where the page is, beats.js.) */
  let drawn = 0;
  function draw(y) {
    drawn = y;
    if (!spans.length) return;
    const vh = view.h;
    let j = stops.length - 1;
    while (j > 0 && !(y > spans[j]?.[0])) j--;
    const w = j ? both(clamp((y - spans[j][0]) / (spans[j][1] - spans[j][0]))) : 1;
    const end = j + 1 < stops.length ? (spans[j + 1]?.[0] ?? y + vh) : marks[j] + vh;
    const p = clamp((y - (marks[j] ?? 0)) / Math.max(1, end - (marks[j] ?? 0)));
    for (const [i, el] of up) {
      const d = i === j || (i === j - 1 && w < 1) ? "" : "none";
      if (el.style.display !== d) el.style.display = d;
    }
    const on = mount(j);
    on.style.display = "";
    pose(stops[j].world ? on.lastElementChild : on, stops[j].pose(p, (y - marks[j]) / vh, on.stands), w);
    if (w < 1) {
      const under = mount(j - 1);
      under.style.display = "";
      // (A quick flick goes past the last of its own coming in.)
      if (under.style.clipPath) under.style.clipPath = "";
      pose(stops[j - 1].world ? under.lastElementChild : under, stops[j - 1].pose(1, (y - marks[j - 1]) / vh, under.stands));
      const x = mix(130, 0, w);
      on.style.clipPath = `polygon(${x}% 0, 130% 0, 130% 100%, ${x - 30}% 100%)`;
    } else if (on.style.clipPath) on.style.clipPath = "";
    const seen = w > 0.5 ? j : j - 1;
    if (seen !== now) {
      now = seen;
      told(seen);
      // The next two are drawn once while this one's looked at, so none's drawn for the first time as it comes in.
      for (const k of [seen + 1, seen + 2]) if (stops[k]) (up.get(k) ?? away(k)).querySelectorAll("img").forEach((x) => x.decode?.().catch(() => {}));
    }
  }
  const away = (k) => {
    const el = mount(k);
    el.style.display = "none";
    return el;
  };
  /** The rest are put up one at a time while nothing's happening: none's made, or measured, under a thumb that's moving. */
  function ahead() {
    const k = stops.findIndex((_, i) => !up.has(i));
    if (k < 0) return;
    away(k);
    (window.requestIdleCallback ?? ((f) => setTimeout(f, 60)))(ahead, { timeout: 900 });
  }
  /** One stop's another show from now on; looked at, that comes in over it. */
  function swap(id, s) {
    const i = stops.findIndex((x) => x.id === id);
    if (i < 0) return;
    stops[i].show = s;
    const old = up.get(i);
    if (i !== now || !old || old.of === s) return;
    up.delete(i);
    const el = mount(i);
    if (!reduce) el.classList.add("coming");
    setTimeout(() => (old.remove(), el.classList.remove("coming")), reduce ? 0 : 620);
    now = -1;
    draw(drawn);
  }
  /** Every world made again: somebody's named their own show. The one on the screen goes over what was there. */
  function again() {
    const old = [...worlds.children];
    up.clear();
    const s = stops[now];
    const el = mount(now);
    if (!s.world && !reduce) el.classList.add("coming");
    else if (s.world) old.forEach((o) => o === el || o.remove());
    setTimeout(() => {
      // (The first screen's own is one box of several, and stays.)
      old.forEach((o) => o === el || [...up.values()].includes(o) || o.remove());
      ahead();
    }, reduce ? 0 : 760);
    now = -1;
  }
  /** Where each comes in over the last. */
  const wipes = () => spans.slice(1);
  return { draw, ahead, measure, again, swap, wipes, resize: () => up.forEach((el, i) => stops[i].world || set(el, stops[i].show)) };
}
