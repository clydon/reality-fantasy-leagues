// The Couch (docs/design-round/front-page-2.md, B): one room from the top of the page to the bottom. The TV changes channel and the room takes its light.
import where from "../../../.ui-atlas/front2/a/where.json";
import { $, make, reduce, wideScreen } from "../kit/kit.js";
import { SHOWS } from "../kit/shows.js";

const root = document.documentElement;
const chan = $(".chan");
const words = $(".t-words");
const ROLL = ["survivor", "loveisland", "dragrace", "traitors", "bakeoff", "severance"];
/** Whoever's in it, on the right of the screen and high enough for the name to be under their chin: where across, and how much bigger than it. */
const STAND = { survivor: [0.7, 1.3], loveisland: [0.7, 0.86], dragrace: [0.7, 1.12], traitors: [0.66, 1.3], bakeoff: [0.5, 1.02], severance: [0.6, 1.25] };

words.append(make(`<p class="cap"><span class="s">Turn</span><span class="t-roll">${ROLL.map((k) => `<span></span>`).join("")}</span><span class="s">into a game</span></p>`));
const names = [...words.querySelectorAll(".t-roll span")];
names.forEach((n, i) => (n.textContent = ROLL[i] === "traitors" ? "The Traitors" : SHOWS[ROLL[i]].name));
function fit() {
  const room = words.clientWidth * (wideScreen() ? 0.56 : 0.87);
  names.forEach((n) => {
    n.style.fontSize = "100px";
    n.style.fontSize = `${Math.min(wideScreen() ? 190 : 104, (room / n.scrollWidth) * 100)}px`;
  });
}
let at = 0;
function tune(i) {
  at = i % ROLL.length;
  const k = ROLL[at];
  const s = SHOWS[k];
  const el = make(`<div><img src="a/${k}.wide.webp" alt=""><img class="n" src="a/${k}.near.webp" alt=""><div class="dim"></div></div>`);
  const [, , nw, nh] = where[k].near;
  const [x, big] = STAND[k];
  const h = chan.clientHeight * big;
  const w = (h * where[k].w * nw) / (where[k].h * nh);
  Object.assign(el.children[1].style, { height: `${h}px`, width: `${w}px`, top: "3%", left: `${chan.clientWidth * (wideScreen() ? 0.77 : x) - w / 2}px` });
  chan.append(el);
  if (chan.children.length > 1) chan.firstElementChild.remove();
  names.forEach((n, j) => (n.style.visibility = j === at ? "" : "hidden"));
  root.style.setProperty("--c", s.colour);
  root.style.setProperty("--glow", s.glow);
  root.style.setProperty("--deep", s.deep);
}
tune(Math.max(0, ROLL.indexOf(location.hash.slice(1))));
fit();
document.fonts.ready.then(fit);
if (!reduce) setInterval(() => document.hidden || tune(at + 1), 2600);
