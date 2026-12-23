// The Cast (docs/design-round/front-page-2.md, A): twelve of Survivor 49, never off the screen. A part of the page is only a place for each of them (PLACES);
// between two parts they walk from one to the next under your thumb, and the ground changes colour behind them.
import { $, $$, between, both, clamp, during, fade, make, mix, out, put, reduce, scroller, shortScreen, src, whileSeen, wideScreen } from "../kit/kit.js";
import { FACES49, GAMES, deal } from "../kit/deal.js";
import { SAYINGS, doors, follow, match, night, talk, typed } from "../kit/pieces.js";
import { SHOWS, face } from "../kit/shows.js";

const wide = wideScreen();
const short = shortScreen();
const TOP = short ? 206 : 270;
const part = (n) => $(`[data-part="${n}"]`);
const cast = $(".cast");
const HOLD = 0.62;

// ---------- where everybody stands ----------

const game = (id) => GAMES.find((g) => g.id === id).at;
/** The stage under the words: what a game's own places are measured in. On a computer it's the right-hand side. */
const room = () => (wide ? { x: innerWidth * 0.5, y: 100, w: innerWidth * 0.5 - 60, h: innerHeight - 190 } : { x: 14, y: TOP, w: innerWidth - 28, h: innerHeight - TOP - (short ? 82 : 96) });
const inRoom = (at) => (i, w, h, p) => {
  const r = room();
  const o = at(i, r.w, r.h, p);
  return { ...o, x: o.x + r.x, y: o.y + r.y };
};
const NAMES = ["Savannah", "Jawan", "Sophi", "Steven", "MC", "Alex", "Rizo", "Kristina", "Nate", "Sage", "Jason", "Shannon"];
/** Rows of three: whose, and the first episode they haven't seen. */
const ROWS = [["riley", 6], ["you", 4], ["sam", 3]];
const PLACES = {
  // Seven, big, two rows deep, one fire lighting all of them.
  hero(i, w, h) {
    const front = [4, 0, 6].indexOf(i);
    const back = [1, 2, 7, 3].indexOf(i);
    if (front >= 0) return wide ? { x: w * (0.585 + front * 0.17), y: h * 0.66, s: 3.7, plate: 0, z: front === 1 ? 10 : 9 } : { x: w * (0.16 + front * 0.34), y: 108 + w * 1.03, s: (w * 0.62) / 100, plate: 0, z: front === 1 ? 10 : 9 };
    if (back >= 0) return wide ? { x: w * (0.63 + back * 0.125), y: h * 0.42, s: 2.7, plate: 0, z: 4 } : { x: w * (0.1 + back * 0.27), y: 108 + w * 0.61, s: (w * 0.46) / 100, plate: 0, z: 4 };
    return { x: w * (0.1 + (i % 5) * 0.2), y: h * 0.7, s: 0.6, o: 0, plate: 0 };
  },
  found: inRoom((i, w, h) => {
    const s = Math.min(w / 4 - 9, (h * (wide ? 0.8 : 0.6)) / 3.36) / 100;
    return { x: (w * ((i % 4) + 0.5)) / 4, y: 118 * s * 0.5 + Math.floor(i / 4) * (118 * s + 17), s, tag: NAMES[i], z: 3 };
  }),
  teams: inRoom(game("teams")),
  pool: inRoom(game("pool")),
  pickem: inRoom(game("pickem")),
  bracket: inRoom(game("bracket")),
  bingo: inRoom(game("bingo")),
  count(i, w, h) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    return wide ? { x: w / 2 + Math.cos(a) * w * 0.42, y: h / 2 + Math.sin(a) * h * 0.42, s: 0.95, r: Math.cos(a) * 9 } : { x: w / 2 + Math.cos(a) * w * 0.43, y: h * 0.47 + Math.sin(a) * h * 0.32, s: 0.62, r: Math.cos(a) * 11 };
  },
  typed: inRoom((i, w, h) => {
    const at = [0, 4, 6].indexOf(i);
    return at < 0 ? { x: w / 2, y: h * 1.25, s: 0.4, o: 0 } : { x: w * (0.2 + at * 0.3), y: h * (wide ? 0.8 : 0.69), s: Math.min(w * 0.25, h * 0.19) / 100, r: [-4, 1, 4][at], z: 6 };
  }),
  // Three friends, the same four episodes: what they've seen is face up, and it turns over the day they watch it.
  pace: inRoom((i, w, h, p = 0) => {
    const [row, col] = [Math.floor(i / 4), i % 4];
    const left = wide ? 0.2 : 0.23;
    const s = Math.min((w * (1 - left)) / 4 - 8, (h - 40) / 3 / 1.18 - 12) / 100;
    // Episodes 3 to 6. Riley's seen them all. You turn yours over; then Sam does, all in one go.
    const when = [[0, 0, 0, 0], [0, 0, 0.3, 0.4], [0, 0.56, 0.6, 0.64]][row][col];
    return { x: w * left + ((w * (1 - left)) / 4) * (col + 0.5), y: 34 + ((h - 40) / 3) * (row + 0.5), s, down: when ? 1 - between(p, when, when + 0.05) : 0, z: 3 };
  }),
  // The episode going by, a frame at a time.
  along(i, w, h, p = 0) {
    const s = wide ? 1.5 : short ? 0.82 : 0.98;
    const step = 100 * s + 10;
    const span = step * 12;
    const x = ((((i * step - p * step * 9) % span) + span) % span) - step;
    return { x: x + (wide ? w * 0.42 : 0), y: wide ? 230 : short ? 256 : 330, s, z: 3, o: wide ? clamp((x + w * 0.42 - w * 0.48) / 90) : 1 };
  },
  night(i, w, h) {
    if (i === 4) return wide ? { x: w * 0.74, y: h * 0.48, s: 4, z: 9, down: 1 } : { x: w / 2, y: h * 0.52 + (short ? 7 : 0), s: short ? 2.2 : 2.6, z: 9, down: 1 };
    return { x: w * (i % 2 ? 1.2 : -0.2), y: h * (0.2 + (i % 6) * 0.13), s: 0.7, o: 0 };
  },
  sport: (i, w, h) => ({ x: w * (i % 2 ? 1.25 : -0.25), y: h * (0.1 + (i % 6) * 0.16), s: 0.8, r: i % 2 ? 20 : -20, o: 0 }),
  // All of them are one show, on one shelf.
  couch(i, w) {
    const b = $(".shelf li")?.getBoundingClientRect() ?? { left: 0, top: 0 };
    return { x: (wide ? w * 0.5 : 14) + 42, y: b.top + (short ? 38 : 56), s: short ? 0.62 : 0.84, r: (i % 5) - 2, z: 12 - i, o: 1 };
  },
};
const ORDER = Object.keys(PLACES);
const table = deal(cast, { faces: FACES49.map((n) => `a/cast/survivor-49/${n}.webp`), squares: SHOWS.survivor.bingo, games: ORDER.map((id) => ({ id, at: PLACES[id] })), now: true });

// ---------- the ground, a colour for each part ----------

const GROUND = {
  hero: "radial-gradient(130% 50% at 50% 74%, #ffb055, #f2662b 40%, transparent 78%), linear-gradient(180deg, #06343d, #0c6c70 28%, #e8763a 62%, #2a0c08 88%)",
  found: "linear-gradient(165deg, #0f7d80, #0a4a58 60%, #06252f)",
  teams: "linear-gradient(165deg, #2557d6, #1a2f86 60%, #0b1236)",
  pool: "linear-gradient(165deg, #0d8f5f, #0a5a49 60%, #052a27)",
  pickem: "linear-gradient(165deg, #d42c6e, #7d1552 60%, #2c0722)",
  bracket: "linear-gradient(165deg, #7a3be0, #45209a 60%, #180a3d)",
  bingo: "linear-gradient(165deg, #e2561c, #8f2f12 60%, #300f08)",
  count: "radial-gradient(100% 60% at 50% 46%, #f0552b, #a02416 60%, #3a0b0a)",
  typed: "linear-gradient(165deg, #0a86c9, #0b4a83 60%, #061d38)",
  pace: "linear-gradient(170deg, #1d2a4d, #141b33 55%, #090c18)",
  along: "linear-gradient(180deg, #10131f, #0c0e18 40%, #1a1030)",
  night: "radial-gradient(90% 50% at 50% 52%, #e0592a, #6c1d1c 62%, #1b0809)",
  sport: "linear-gradient(180deg, #07080c, #07080c)",
  couch: "linear-gradient(168deg, #0d6b63, #0a3f47 55%, #061f27)",
  end: "linear-gradient(168deg, #0a3f47, #061f27)",
};
const grounds = $(".grounds");
const lays = Object.fromEntries(Object.entries(GROUND).map(([k, g]) => {
  const el = make(`<i style="background:${g}"></i>`);
  grounds.append(el);
  fade(el, Number(k === "hero"));
  return [k, el];
}));

// ---------- the pieces that aren't people ----------

const worth = $(".worth");
worth.innerHTML = SHOWS.survivor.score.map(([n, t]) => `<p${n.startsWith("−") ? ' class="bad"' : ""}><b class="wide">${n}</b><span class="cap">${t}</span></p>`).join("");
const worths = [...worth.children];
const seen = $(".seen");
seen.innerHTML = `<p class="eps">${[3, 4, 5, 6].map((n) => `<b class="num">Ep ${n}</b>`).join("")}</p>${ROWS.map(([who]) => `<p class="row">${face(who, 46)}<b>${who[0].toUpperCase() + who.slice(1)}</b></p>`).join("")}`;
const chat = talk($(".chat"), SHOWS.survivor.chat);
const type = typed($(".say-it"));
let said = 0;
$("[data-again]").addEventListener("click", () => type.play([SHOWS.survivor.say, ...SAYINGS][++said % (SAYINGS.length + 1)]));
const told = night($(".told"));
$("[data-show-night]").addEventListener("click", () => told.show(0));
match($("#page"));
const halves = $$(".m-half");
const SHELF = [["survivor", "Wednesdays", [["maya", 1], ["dev", 0.88], ["you", 0.6], ["sam", 0.3]]], ["dragrace", "Tonight, 8 PM", [["riley", 0.9], ["you", 0.75], ["maya", 0.45]]], ["bear", "Whenever", [["sam", 1], ["dev", 0.35]]], ["bakeoff", "Sundays", [["riley", 0.8], ["you", 0.66]]]];
$(".shelf").innerHTML = `<ul>${SHELF.map(([k, when, who]) => `<li style="--c:${SHOWS[k].colour}"><img ${src(`a/${k}.poster.webp`)} alt=""><div><b class="cap">${SHOWS[k].name}</b><small>${when}</small><p class="run"><i></i>${who.map(([f, x]) => `<span data-to="${x}">${face(f, 32)}</span>`).join("")}</p></div></li>`).join("")}</ul>`;
const rows = $$(".shelf li");
const runs = $$(".run span").map((el) => ({ el, to: Number(el.dataset.to) }));
const words = Object.fromEntries([...ORDER].map((n) => [n, { say: $(".a-say", part(n)), under: $(".a-under", part(n)), two: $(".a-two", part(n)) }]));

/** What else is on the stage in each part, for how far through it you are. */
const EXTRA = {
  hero(p) {
    put($(".behind"), { y: -p * 90, o: 1 - between(p, 0.35, 0.7) });
    fade($(".shade"), 1 - between(p, 0.3, 0.8));
    fade($(".fire"), 1 - between(p, 0.2, 0.7));
    put($(".a-foot"), { y: -p * 60, o: 1 - between(p, 0.1, 0.45) });
  },
  found(p) {
    worths.forEach((w, i) => put(w, { x: mix(innerWidth, 0, out(between(p, 0.12 + i * 0.07, 0.24 + i * 0.07))), o: 1 - between(p, 0.66, 0.74) }));
  },
  count(p) {
    put($(".count"), { s: mix(0.6, 1, out(between(p, 0, 0.16))), o: during(p, 0.0, 0.1, 0.68, 0.78) });
  },
  typed(p) {
    put($(".say-it"), { y: mix(30, 0, out(between(p, 0, 0.1))), o: during(p, 0, 0.08, 0.66, 0.74) });
  },
  pace(p) {
    put(seen, { o: during(p, 0, 0.05, 0.82, 0.86) });
  },
  along(p) {
    const m = between(p, 0.02, 0.8) * 60;
    chat.at(m);
    $(".clock b").textContent = `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, "0")}`;
    put($(".clock u"), { sx: Math.max(0.001, m / 62) });
    const o = during(p, 0, 0.05, 0.82, 0.88);
    fade($(".chat"), o);
    fade($(".clock"), o);
    fade($(".reel"), o);
  },
  night(p) {
    fade($(".told"), during(p, 0, 0.03, 0.6, 0.64));
  },
  sport(p) {
    const t = out(between(p, 0, 0.16));
    const away = both(between(p, 0.76, 0.96));
    put(halves[0], { x: mix(-innerWidth * 0.62, 0, t) - away * innerWidth * 0.62 });
    put(halves[1], { x: mix(innerWidth * 0.62, 0, t) + away * innerWidth * 0.62 });
    put($(".m-bug"), { y: mix(20, 0, between(p, 0.14, 0.22)), o: during(p, 0.14, 0.2, 0.74, 0.78) });
    fade($(".match"), 1);
  },
  couch(p) {
    fade($(".shelf"), 1);
    const w = $(".run").clientWidth - 32;
    rows.forEach((li, i) => put(li, { x: i ? mix(innerWidth, 0, out(between(p, 0.02 + i * 0.05, 0.18 + i * 0.05))) : 0, o: i ? 1 : between(p, 0, 0.08) }));
    runs.forEach((r, i) => put(r.el, { x: w * r.to * out(between(p, 0.1 + (i % 5) * 0.02, 0.34 + (i % 5) * 0.02)) }));
  },
};
/** Nothing of the last part is left in the next. */
const THINGS = [".behind", ".shade", ".fire", ".count", ".say-it", ".seen", ".chat", ".clock", ".reel", ".told", ".match", ".shelf"].map((s) => $(s));
const clear = () => {
  THINGS.forEach((x) => fade(x, 0));
  worths.forEach((x) => fade(x, 0));
  $$(".a-say, .a-under, .a-foot").forEach((x) => fade(x, 0));
  Object.values(lays).forEach((x) => fade(x, 0));
};

// ---------- under your thumb ----------

let tops = [];
const measure = () => {
  tops = [...ORDER, "end"].map((n) => {
    const b = part(n).getBoundingClientRect();
    return { n, top: b.top + scrollY, h: b.height };
  });
  table.measure();
  chat.measure();
  settle();
};
let was = -1;
function run(_, y) {
  let i = 0;
  while (i < tops.length - 1 && y >= tops[i + 1].top) i++;
  if (!tops.length) return;
  const { n, top, h } = tops[i];
  const p = clamp((y - top) / h);
  if (i !== was) clear();
  was = i;
  if (n === "end") {
    fade(lays.end, 1);
    fade(cast, 0);
    return;
  }
  // The way in comes up over the shelf and takes it along.
  const lift = n === "couch" ? Math.max(0, y + innerHeight - tops[i + 1].top) : 0;
  put($(".stage"), { y: -lift });
  fade(cast, 1);
  const next = tops[i + 1].n;
  const f = n === "couch" ? 0 : clamp((p - HOLD) / (1 - HOLD));
  const step = reduce ? Number(f > 0.5) : f;
  // How far through its own middle a part is, for the ones where something happens while they stand there.
  table.go(i, Math.min(i + 1, ORDER.length - 1), step, i + step, n === "pace" || n === "along" ? clamp(p / HOLD) * (n === "along" ? 1 : 1) : p);
  fade(lays[n], 1);
  fade(lays[next], both(f));
  const w = words[n];
  put(w.say, { y: p < 0.3 ? mix(26, 0, out(between(p, 0, 0.09))) : mix(0, -30, between(p, HOLD, 0.8)), o: w.two ? during(p, 0, 0.07, 0.44, 0.47) : during(p, 0, 0.07, HOLD + 0.04, HOLD + 0.16) });
  if (w.two) put(w.two, { y: mix(26, 0, out(between(p, 0.47, 0.52))), o: during(p, 0.47, 0.51, HOLD + 0.12, HOLD + 0.2) });
  put(w.under, { y: mix(20, 0, out(between(p, 0.05, 0.14))), o: during(p, 0.05, 0.12, HOLD + 0.02, HOLD + 0.12) });
  EXTRA[n]?.(p);
}
// The deal's own headings (whose team, how many points) stand where the stage does.
function settle() {
  const [heads, lines] = [$(".d-heads", cast), $(".d-lines", cast)];
  const r = room();
  Object.assign(heads.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, right: "auto" });
  Object.assign(lines.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  table.lines(r.w, r.h);
  Object.assign($(".seen").style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
}
measure();
const clock = scroller([{ el: $("#page"), run }]);
document.fonts.ready.then(() => {
  measure();
  clock.size();
});
addEventListener("resize", measure);

let once = false;
whileSeen(part("typed"), () => {
  if (once) return;
  once = true;
  type.play(SHOWS.survivor.say);
}, null, 0.1);
doors(part("end"));
const bared = follow($(".a-bar"), $("#hero"), part("end"));
addEventListener("scroll", () => bared(scrollY), { passive: true });
