// The Couch (docs/design-round/front-page-2.md, B): one room from the top of the page to the bottom, and one week in it. The TV shows it, the couch's back says
// it, and the only light there is comes off the TV. In the middle the camera backs out of the window, and yours is one of three that are lit.
import where from "../../../.ui-atlas/front2/a/where.json";
import { $, $$, between, both, clamp, during, fade, make, mix, out, put, reduce, scroller, shortScreen, src, whileSeen, wideScreen } from "../kit/kit.js";
import { FACES49, GAMES, PALS, deal } from "../kit/deal.js";
import { SAYINGS, doors, follow, match, night, typed } from "../kit/pieces.js";
import { SHOWS, face } from "../kit/shows.js";

const root = document.documentElement;
const part = (n) => $(`[data-part="${n}"]`);
const wide = wideScreen();
const short = shortScreen();
const [room, cam, sofa, says] = [".room", ".cam", ".sofa", ".says"].map((s) => $(s));

// ---------- the TV ----------

const chan = $(".chan");
const words = $(".t-words");
const ROLL = ["survivor", "loveisland", "dragrace", "traitors", "bakeoff", "severance"];
/** Whoever's in it, on the right of the screen and high enough for the name to be under their chin: where across, and how much bigger than it. */
const STAND = { survivor: [0.7, 1.3], loveisland: [0.7, 0.92], dragrace: [0.72, 1.16], traitors: [0.66, 1.3], bakeoff: [0.52, 1.02], severance: [0.62, 1.2], bear: [0.6, 1.1] };
words.append(make(`<p class="cap"><span class="s">Turn</span><span class="t-roll">${ROLL.map(() => `<span></span>`).join("")}</span><span class="s">into a game</span></p>`));
const names = $$(".t-roll span", words);
names.forEach((n, i) => (n.textContent = SHOWS[ROLL[i]].name));
function fit() {
  const across = words.clientWidth * (wide ? 0.56 : 0.87);
  names.forEach((n) => {
    n.style.fontSize = "100px";
    n.style.fontSize = `${Math.min(wide ? 190 : 104, (across / n.scrollWidth) * 100)}px`;
  });
}
let on = null;
/** Each channel's two pictures, drawn ready before they're wanted: a big one drawn as it comes in would hold the page up. */
const drawn = {};
const draw = (k) => (drawn[k] ??= Promise.all(["wide", "near"].map((n) => {
  const i = new Image();
  i.src = `a/${k}.${n}.webp`;
  return i.decode().then(() => i, () => i);
})));
/** Another channel: its picture comes in over the last, and the room takes its light. */
function tune(k) {
  if (on === k) return light(SHOWS[k].colour, SHOWS[k].glow, SHOWS[k].deep);
  const first = !on;
  on = k;
  if (first) return put1(k, true);
  draw(k).then(() => on === k && put1(k, false));
}
function put1(k, first) {
  const s = SHOWS[k];
  const [, , nw, nh] = where[k].near;
  const [x, big] = STAND[k];
  const h = chan.clientHeight * big;
  const w = (h * where[k].w * nw) / (where[k].h * nh);
  const el = make(`<div class="${first || reduce ? "" : "coming"}"><img src="a/${k}.wide.webp" alt=""><img class="n" src="a/${k}.near.webp" alt="" style="height:${h}px;width:${w}px;left:${chan.clientWidth * (wide ? 0.77 : x) - w / 2}px"></div>`);
  chan.append(el);
  const old = [...chan.children].slice(0, -1);
  setTimeout(() => old.forEach((o) => o.remove()), first || reduce ? 0 : 640);
  const at = ROLL.indexOf(k);
  names.forEach((n, j) => (n.className = j === at ? "on" : ""));
  light(s.colour, s.glow, s.deep);
}
let lit = "";
function light(c, glow, deep) {
  if (lit === c) return;
  lit = c;
  for (const [n, v] of [["--c", c], ["--glow", glow], ["--deep", deep]]) root.style.setProperty(n, v);
}
/** What's on over the picture: one thing at a time. */
const pieces = Object.fromEntries(["made", "deal", "along", "night", "typed", "sport", "week"].map((n) => [n, $(`.tp-${n}`)]));
const dims = { made: 0.86, deal: 0.93, along: 0, night: 0.9, typed: 0.93, sport: 0, week: 0.93 };
chan.after(make(`<div class="dim"></div>`));
const dim = $(".dim");
const screen = (o, share = 1) => {
  let d = 0;
  for (const n in pieces) {
    const v = n === o ? share : 0;
    fade(pieces[n], v);
    if (v) d = dims[n] * v;
  }
  fade(dim, d);
};

// ---------- who's on the couch ----------

const NAMES = ["maya", "dev", "riley", "sam"];
const pals = $(".pals");
pals.innerHTML = PALS.map(([d, x, w], i) => {
  const box = `viewBox="${x} 0 ${w} 210"`;
  return `<div class="pal" style="left:${((x + 14) / 430) * 100}%;width:${(w / 430) * 100}%"><svg class="rim" ${box}><path d="${d}"/></svg><svg class="bod" ${box}><path d="${d}" fill="url(#lit)"/></svg><svg class="gho" ${box}><path d="${d}"/></svg></div>`;
}).join("") + `<svg width="0" height="0"><defs><linearGradient id="lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211d26"/><stop offset=".3" stop-color="#0d0c12"/><stop offset="1" stop-color="#050609"/></linearGradient></defs></svg>`;
const people = $$(".pal").map((el) => ({ el, rim: el.children[0], bod: el.children[1], gho: el.children[2] }));
const middle = PALS.map(([, x, w]) => (x + 14 + w / 2) / 430);
/** `here`: how much of each of them is on the couch; `shape`: how much of whoever isn't is there in outline. */
const seats = (here, shape = [0, 0, 0, 0]) =>
  people.forEach((p, i) => {
    const away = 1 - here[i];
    put(p.el, { y: shape[i] || away === 0 ? 0 : away * 60, o: Math.max(here[i], shape[i]) });
    fade(p.bod, here[i]);
    fade(p.rim, here[i]);
    fade(p.gho, here[i] ? 0 : shape[i]);
  });

// ---------- where the camera is ----------

/** `push`: how far into the TV; `down`: how far the couch has gone down to clear it; `off`: how far back out of the window it's gone. */
const shot = { push: 0, down: 0, off: 0 };
const PANE = () => {
  // Three across and two down, over the words.
  const [w, h] = [innerWidth, innerHeight];
  const s = wide ? 0.262 : short ? 0.262 : 0.274;
  const gap = wide ? 34 : 14;
  return { s, w: w * s, h: h * s, gap, left: (w - 3 * w * s - 2 * gap) / 2, top: wide ? 100 : short ? 62 : 74 };
};
function frame(o) {
  Object.assign(shot, o);
  const big = wide ? 1 : 1 + shot.push * 0.22;
  put(cam, { s: big, y: wide ? 0 : shot.push * -12 });
  put(sofa, { y: wide ? 0 : shot.down * (short ? 24 : 62) });
  const p = PANE();
  // Out of the window: the whole room, the size of a pane.
  put(room, { x: mix(0, p.left, shot.off), y: mix(0, p.top, shot.off), s: mix(1, p.s, shot.off) });
  room.style.borderRadius = shot.off > 0.02 ? "14px" : "";
}

// ---------- the other windows ----------

/** Yours, then five more: two of them your friends', and whoever lives there. */
const PANES = [null, "riley", "x", "y", "sam", "z"];
const panes = $(".panes");
panes.innerHTML = PANES.map((who, i) => {
  if (!who) return "";
  const n = NAMES.indexOf(who);
  const body = n < 0 ? "" : `<i class="p-glow"></i><i class="p-tv"></i><svg viewBox="${PALS[n][1] - 60} -90 ${PALS[n][2] + 120} 300"><path class="r" d="${PALS[n][0]}" transform="translate(0,-4)"/><path d="${PALS[n][0]}"/></svg><i class="p-sofa"></i>`;
  return `<div class="pane ${n < 0 ? "dark" : ""}" data-i="${i}"><div class="lit">${body}</div><i class="bars"></i></div>`;
}).join("");
const boxes = $$(".pane").map((el) => ({ el, i: Number(el.dataset.i), lit: el.firstElementChild }));
$(".street").append(make(`<div class="tags" aria-hidden="true">${[["maya", "Maya, Dev", "Wednesday"], ["riley", "Riley", "Thursday"], ["sam", "Sam", "Saturday"]].map(([f, n, d]) => `<p data-at="${{ maya: 0, riley: 1, sam: 4 }[f]}">${face(f, 26)}<span><b>${n}</b><small>${d}</small></span></p>`).join("")}</div>`));
const tags = $$(".tags p").map((el) => ({ el, i: Number(el.dataset.at) }));
function lay() {
  const p = PANE();
  const at = (i) => [p.left + (i % 3) * (p.w + p.gap), p.top + Math.floor(i / 3) * (p.h + (wide ? 74 : 52))];
  boxes.forEach((b) => {
    const [x, y] = at(b.i);
    Object.assign(b.el.style, { left: `${x}px`, top: `${y}px`, width: `${p.w}px`, height: `${p.h}px` });
  });
  tags.forEach((t) => {
    const [x, y] = at(t.i);
    Object.assign(t.el.style, { left: `${x}px`, top: `${y + p.h + 7}px`, width: `${p.w}px` });
  });
}

// ---------- what they said ----------

/** Over the seat of whoever said it, whether or not they're in it. */
const SAID = [["dev", 6, "count the chairs at breakfast"], ["r", 14, "that cape has its own agent"], ["maya", 22, "he’s SO lying"], ["riley", 30, "why would you say that out loud"], ["r", 38, "faithfuls doing the traitors’ job again"], ["dev", 46, "WRONG. ONE."]];
says.innerHTML = SAID.map(([who, m]) => `<p class="say ${who === "r" ? "r" : ""}"><small>${who === "r" ? "Reddit" : who[0].toUpperCase() + who.slice(1)} <i class="num">${m}:00</i></small><span></span></p>`).join("");
const bubbles = $$(".say", says).map((el, i) => ({ el, who: NAMES.indexOf(SAID[i][0]), m: SAID[i][1] }));
bubbles.forEach((b, i) => ($("span", b.el).textContent = SAID[i][2]));
const spoken = (m, share) => {
  const near = [0, 0, 0, 0];
  bubbles.forEach((b) => {
    const o = during(m, b.m, b.m + 1.2, b.m + 7, b.m + 8.2) * share;
    put(b.el, { y: mix(18, 0, out(clamp(o * 2))), s: mix(0.9, 1, o), o });
    if (b.who >= 0) near[b.who] = Math.max(near[b.who], o);
  });
  return near;
};
function seatSays() {
  const p = pals.getBoundingClientRect();
  bubbles.forEach((b) => {
    if (b.who < 0) return;
    const w = Math.min(innerWidth - 32, 250);
    const x = clamp(p.left + middle[b.who] * p.width - w / 2, 16, innerWidth - 16 - w);
    Object.assign(b.el.style, { left: `${x}px`, width: `${w}px` });
  });
}

// ---------- the pieces on the TV ----------

$(".tp-made ol").innerHTML = SHOWS.survivor.score.map(([n, t]) => `<li${n.startsWith("−") ? ' class="bad"' : ""}><b class="wide">${n}</b><span class="cap">${t}</span></li>`).join("");
const scores = $$(".tp-made li");
const table = deal($(".deal"), { faces: FACES49.map((n) => `a/cast/survivor-49/${n}.webp`), squares: SHOWS.survivor.bingo });
$(".b-says").innerHTML = [...GAMES.slice(0, 5), { name: "Over 5,000 ways to play Survivor alone.", line: "Then change the points. Then change the show." }].map((g) => `<div class="b-say"><h2 class="cap">${g.name}</h2><p>${g.line}</p></div>`).join("");
const kinds = $$(".b-says > div");
const art = SHOWS.loveisland;
const type = typed(pieces.typed);
$(".tp-typed .s-art").append(make(`<img alt="" ${src("a/loveisland.near.webp")} style="width:130px;right:0;top:6px">`));
let said = 0;
$("[data-again]").addEventListener("click", () => type.play([art.say, ...SAYINGS][++said % (SAYINGS.length + 1)]));
const told = night(pieces.night);
$("[data-show-night]").addEventListener("click", () => told.show(0));
match(part("sport").parentElement);
const WEEK = [["survivor", "Wednesday", [["maya", 1], ["dev", 0.86], ["riley", 0.6], ["sam", 0.3]]], ["dragrace", "Tonight, 8 PM", [["riley", 0.9], ["maya", 0.5]]], ["bear", "Whenever", [["sam", 1], ["dev", 0.3]]]];
$(".tp-week ul").innerHTML = WEEK.map(([k, when, who]) => `<li style="--c:${SHOWS[k].colour}"><img ${src(`a/${k}.poster.webp`)} alt=""><div><b class="cap">${SHOWS[k].name}</b><small>${when}</small><p class="run"><i></i>${who.map(([f, x]) => `<span data-to="${x}">${face(f, 26)}</span>`).join("")}</p></div></li>`).join("");
const rows = $$(".tp-week li");
const runs = $$(".run span").map((el) => ({ el, to: Number(el.dataset.to) }));

// ---------- the week ----------

const ALL = [1, 1, 1, 1];
const say = (n) => $(".b-say", part(n));
/** The words come up on the couch as you get there and go as you leave. */
const wordsOf = (n, p, from = 0) => put(say(n), { y: p < 0.5 ? mix(30, 0, out(between(p, from, from + 0.1))) : mix(0, -20, between(p, 0.92, 1)), o: during(p, from, from + 0.08, 0.93, 1) });
const halves = $$(".m-half");
const slide = (li, i, p, a, b, far) => put(li, { x: mix(far, 0, out(between(p, a + i * b, a + i * b + 0.18))), o: clamp(between(p, a + i * b, a + i * b + 0.18) * 4) });

/** Each part of the week: everything in the room for how far through it you are (0 to 1), whatever it was before. */
const SCENES = {
  hero(p) {
    fade(words, 1 - between(p, 0.35, 0.7));
    screen("made", between(p, 0.6, 1));
    scores.forEach((li) => fade(li, 0));
    frame({ push: both(between(p, 0.45, 1)), down: both(between(p, 0.45, 1)), off: 0 });
    put(say("hero"), { y: -p * 70, o: 1 - between(p, 0.1, 0.5) });
    if (p > 0.3) tune("survivor");
  },
  made(p) {
    tune("survivor");
    screen("made");
    frame({ push: 1, down: 1, off: 0 });
    scores.forEach((li, i) => slide(li, i, p, 0.03, 0.11, 420));
    wordsOf("made", p);
  },
  games(p) {
    tune("survivor");
    screen("deal", between(p, 0, 0.02));
    frame({ push: 1, down: 1, off: 0 });
    const t = between(p, 0.01, 0.95) * 5.3;
    table.run(Math.min(5, t));
    kinds.forEach((k, i) => {
      const d = t - i;
      const o = i === 5 ? between(d, -0.24, -0.04) * (1 - between(p, 0.97, 1)) : i === 0 && d < 0.5 ? between(p, 0, 0.02) : during(d, -0.24, -0.04, 0.55, 0.74);
      put(k, { y: d > 0 ? mix(0, -20, between(d, 0.55, 0.76)) : mix(24, 0, between(d, -0.24, -0.02)), o });
    });
    put($(".count"), { s: mix(0.7, 1, out(between(t, 4.6, 5))), o: between(t, 4.6, 4.9) });
  },
  pace(p) {
    screen("made", 0);
    tune("traitors");
    // Sam's up first, then Riley: two seats. Then out of the window, and back in at Sam's.
    const [sam, riley] = [between(p, 0.05, 0.12), between(p, 0.1, 0.17)];
    const off = both(between(p, 0.17, 0.32));
    const to = both(between(p, 0.92, 1));
    seats([1, 1, 1 - riley, 1 - sam]);
    const push = 1 - between(p, 0, 0.1);
    frame({ push, down: push, off });
    panes.style.opacity = off > 0 ? 1 : 0;
    boxes.forEach((b) => fade(b.lit, b.i === 1 ? between(p, 0.42, 0.48) : b.i === 4 ? between(p, 0.6, 0.66) : 1));
    const when = [1, between(p, 0.42, 0.48), 0, 0, between(p, 0.6, 0.66)];
    tags.forEach((t) => put(t.el, { y: mix(10, 0, between(off, 0.7, 1)), o: between(off, 0.8, 1) * (0.42 + 0.58 * when[t.i]) * (1 - between(to, 0, 0.3)) }));
    dive(to);
    put(say("pace"), { y: mix(30, 0, out(between(p, 0, 0.08))), o: during(p, 0.01, 0.07, 0.7, 0.75) });
    put($(".b-two"), { y: mix(30, 0, out(between(p, 0.75, 0.82))), o: during(p, 0.75, 0.81, 0.91, 0.95) });
  },
  along(p) {
    tune("traitors");
    screen("along", between(p, 0, 0.05));
    frame({ push: 0, down: 0, off: 0 });
    const m = between(p, 0.04, 0.95) * 56;
    const near = spoken(m, 1 - between(p, 0.96, 1));
    seats([0, 0, 0, 1], near.map((v, i) => (i === 3 ? 0 : v)));
    $(".clock b").textContent = `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, "0")}`;
    put($(".clock u"), { sx: Math.max(0.001, m / 62) });
    wordsOf("along", p);
  },
  night(p) {
    tune("traitors");
    const t = both(between(p, 0, 0.16));
    screen("night", between(p, 0.02, 0.14));
    seats([t, t, t, 1]);
    frame({ push: t, down: t, off: 0 });
    wordsOf("night", p, 0.03);
  },
  typed(p) {
    tune("loveisland");
    screen("typed", between(p, 0, 0.1));
    frame({ push: 1, down: 1, off: 0 });
    wordsOf("typed", p);
  },
  sport(p) {
    light("#1d5fd0", "#ff8a4a", "#050d22");
    screen("sport", between(p, 0, 0.05));
    frame({ push: 1, down: 1, off: 0 });
    const t = out(between(p, 0, 0.18));
    put(halves[0], { x: mix(-300, 0, t) });
    put(halves[1], { x: mix(300, 0, t) });
    put($(".m-bug"), { y: mix(20, 0, between(p, 0.16, 0.26)), o: between(p, 0.16, 0.24) });
    wordsOf("sport", p);
  },
  week(p) {
    tune("dragrace");
    screen("week", between(p, 0, 0.08));
    frame({ push: 1, down: 1, off: 0 });
    const w = $(".run").clientWidth - 26;
    rows.forEach((li, i) => slide(li, i, p, 0.02, 0.06, 300));
    runs.forEach((r, i) => put(r.el, { x: w * r.to * out(between(p, 0.14 + (i % 4) * 0.03, 0.4 + (i % 4) * 0.03)) }));
    put(say("week"), { y: mix(30, 0, out(between(p, 0, 0.1))), o: during(p, 0, 0.08, 0.6, 0.7) });
  },
  end(p) {
    tune("survivor");
    // The lights come up, and the couch comes to you with room on it.
    fade(words, between(p, 0, 0.1));
    screen("made", 0);
    const t = 1 - both(between(p, 0, 0.12));
    frame({ push: t, down: t, off: 0 });
  },
};
/** Out of our window and into Sam's: the wall comes past till that one's all there is. */
const street = $(".street");
function dive(t) {
  const p = PANE();
  const x = p.left + p.w + p.gap;
  const y = p.top + p.h + (wide ? 74 : 52);
  const s = mix(1, 1 / p.s, t);
  street.style.willChange = t > 0 && t < 1 ? "transform" : "";
  put(street, { x: -x * s * t, y: -y * s * t, s });
}
/** Nothing of the last part is left in the next. */
const clear = () => {
  fade(words, 0);
  spoken(0, 0);
  seats(ALL);
  panes.style.opacity = 0;
  tags.forEach((t) => fade(t.el, 0));
  $$(".b-say").forEach((x) => fade(x, 0));
  dive(0);
};
const names9 = Object.keys(SCENES);
let tops = [];
const measureParts = () =>
  (tops = names9.map((n) => {
    const b = part(n).getBoundingClientRect();
    // The way in comes up over the last of the week.
    return { top: b.top + scrollY - (n === "end" ? innerHeight * 0.7 : 0), h: b.height };
  }));
let was = null;
const parts = [
  { el: $("#page"), run: (_, y) => {
    let i = 0;
    while (i < tops.length - 1 && y >= tops[i + 1].top) i++;
    if (!tops.length) return;
    if (was !== i) clear();
    was = i;
    SCENES[names9[i]](clamp((y - tops[i].top) / tops[i].h));
  } },
];


tune(ROLL.includes(location.hash.slice(1)) ? location.hash.slice(1) : "survivor");
$$(".b-part").forEach((s) => s.style.getPropertyValue("--long") && (s.style.height = `${s.style.getPropertyValue("--long")}svh`));
Object.values(pieces).forEach((x) => fade(x, 0));
$$(".b-say").forEach((x) => fade(x, x.closest(".b-hero") ? 1 : 0));
const measure = () => {
  fit();
  lay();
  table.measure();
  seatSays();
  measureParts();
};
measure();
const clock = scroller(parts);
document.fonts.ready.then(() => {
  measure();
  clock.size();
});
addEventListener("resize", measure);

// By itself, the TV changes channel only while the headline's on it.
if (!reduce && !location.hash) {
  let i = 0;
  const next = () => {
    const k = ROLL[++i % ROLL.length];
    draw(k).then(() =>
        setTimeout(() => {
          if (!document.hidden && scrollY < innerHeight * 0.3) tune(k);
          next();
        }, 2400)
      );
  };
  addEventListener("load", next);
}
addEventListener("load", () => setTimeout(() => ["traitors", "loveisland", "dragrace"].reduce((p, k) => p.then(() => draw(k)), Promise.resolve()), 900));
let once = false;
whileSeen(part("typed"), () => {
  if (once) return;
  once = true;
  type.play(art.say);
}, null, 0.2);
doors(part("end"));
const bared = follow($(".b-bar"), $("#hero"), part("end"));
addEventListener("scroll", () => bared(scrollY), { passive: true });
