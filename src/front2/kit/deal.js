// One cast dealing itself into every kind of game: twelve people, and a place for each of them in each. Between two games they walk from one place to the next,
// as far as you've scrolled. Real faces where the season's over (Survivor 49), the shape of somebody where there's no picture we may use.
import { both, clamp, fade, make, mix, put, reduce, src, wideScreen } from "./kit.js";
import { face } from "./shows.js";

/** Four people from behind or in front, by their shape: on the couch, in a show we've no picture of. [path, left, width] in a 210-tall drawing. */
export const PALS = [
  ["M54 62c-9-2-13-10-10-18 3-9 14-13 23-9 7 3 11 11 8 18 14 5 22 17 22 33 0 8-2 16-5 22 1 8 3 12 9 15 16 6 26 15 30 32v60H-14v-52c4-22 13-34 32-41 7-3 9-7 10-14-4-7-6-14-6-22 0-13 6-21 32-24z", -14, 145],
  ["M158 18c11-9 27-9 37 0 12-1 22 9 22 20 9 7 10 21 3 30 0 12-8 21-19 23-1 9 1 13 8 16 19 7 31 17 35 38v70H112v-70c4-20 15-31 33-38 8-3 10-7 9-16-12-2-20-11-20-23-8-9-6-23 3-30 0-11 9-21 21-20z", 112, 132],
  ["M256 44c24-7 45 7 48 32 2 16 1 32 6 48 3 9 9 14 17 19 9 6 13 14 14 26v46H216v-46c1-13 6-21 15-27 8-5 12-11 14-20 4-15 1-30 2-46 1-17-5-26 9-32z", 216, 125],
  ["M334 42c5-13 20-20 34-17 15 3 24 15 24 30 0 4 0 7-1 10 4 1 6 5 4 10-1 5-4 8-8 8-3 9-7 15-12 19v9c1 5 4 8 10 10 18 7 28 17 31 38v56H300v-52c3-22 13-34 31-42 7-3 10-6 11-12v-8c-5-4-9-10-11-18-4 0-7-3-8-8s0-9 4-10c0-8 3-16 7-23z", 300, 116],
];
export const pal = (i) => `<svg viewBox="${PALS[i % 4][1]} 6 ${PALS[i % 4][2]} 150" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="${PALS[i % 4][0]}"/></svg>`;
/** Twelve of Survivor 49's, by their pictures' names. */
export const FACES49 = ["savannah-louie", "jawan-pitts", "sophi-balerdi", "steven-ramm", "mc-chukwujekwu", "alex-moore", "rizo-velovic", "kristina-mills", "nate-moore", "sage-ahrens-nichols", "jason-treul", "shannon-fairweather"];

const W0 = 100;
const H0 = 118;
/** Every game: its name, how it's played in a breath, and where twelve people stand in a box of w by h: { x, y } is their middle, `s` how many times 100 wide. */
export const GAMES = [
  {
    id: "teams", name: "Fantasy league", line: "Pick a team of them. When they do well, you score.",
    at(i, w, h) {
      const [col, row] = [i % 3, Math.floor(i / 3)];
      const s = Math.min(w / 3 - 12, (h - 56) / 3.1) / W0;
      return { x: w / 6 + (col * w) / 3, y: 56 + H0 * s * 0.5 + row * Math.min(H0 * s * 0.62, (h - 56 - H0 * s) / 3), s, tag: null, z: row };
    },
  },
  {
    id: "pool", name: "Survival pool", line: "Say who’s safe this week. Get it wrong and you’re out.",
    at(i, w, h) {
      if (i === 4) return { x: w / 2, y: h * 0.36, s: Math.min(w * 0.5, h * 0.5) / W0, tag: "Your pick", z: 20 };
      const past = [1, 7, 9].indexOf(i);
      if (past >= 0) return { x: w * (0.18 + past * 0.32), y: h * 0.84, s: Math.min(w * 0.24, h * 0.22) / W0, tag: ["Maya", "Dev", "Riley"][past], z: 10 };
      return { x: w * (i % 2 ? 1.12 : -0.12), y: h * (0.15 + (i % 5) * 0.16), s: 0.6, o: 0 };
    },
  },
  {
    id: "pickem", name: "Pick’em", line: "This one or that one? Everybody calls it before it airs.",
    at(i, w, h) {
      const s = Math.min(w * 0.47, h * 0.66) / W0;
      if (i === 4 || i === 2) return { x: w * (i === 4 ? 0.25 : 0.75), y: h * (i === 4 ? 0.4 : 0.54), s, r: i === 4 ? -3 : 3, z: 20, dim: i === 2 ? 0.55 : 0, tag: i === 4 ? "Your pick" : null };
      return { x: w * (i % 2 ? 1.2 : -0.2), y: h * (0.2 + (i % 4) * 0.2), s: 0.5, o: 0 };
    },
  },
  {
    id: "bracket", name: "Bracket", line: "Guess who beats who, all the way to the winner.",
    at(i, w, h) {
      // Eight of them, each as far as they got: the slots are drawn behind (slots below).
      const to = { 0: [0, 0], 1: [0, 3], 5: [0, 4], 10: [0, 7], 9: [1, 1], 7: [1, 2], 2: [2, 1], 4: [3, 0] }[i];
      if (!to) return { x: w / 2, y: h * 1.2, s: 0.4, o: 0 };
      return { ...slot(to[0], to[1], w, h), z: 10 + to[0], dim: to[0] < 3 ? 0.5 : 0, tag: to[0] === 3 ? "Yours" : null };
    },
  },
  {
    id: "bingo", name: "Bingo", line: "Tick off what always happens. First line wins.",
    at(i, w, h) {
      if (i > 8) return { x: w * (0.2 + (i - 9) * 0.3), y: h * 1.25, s: 0.5, o: 0 };
      const g = Math.min(w, h * 0.98);
      return { x: w / 2 + ((i % 3) - 1) * (g / 3), y: h / 2 + (Math.floor(i / 3) - 1) * (g / 3), s: (g / 3 - 7) / W0, sq: [2, 4, 6, 1, 5].includes(i) ? 2 : 1, z: 5 };
    },
  },
  {
    id: "all", name: "", line: "",
    at(i, w, h) {
      // Out past the number, all the way round it.
      const a = (i / 12) * Math.PI * 2 + 0.35;
      return { x: w / 2 + Math.cos(a) * w * 0.5, y: h * 0.5 + Math.sin(a) * h * 0.56, s: 0.52, r: Math.cos(a) * 12, dim: 0.25 };
    },
  },
];
/** A place in the bracket: four rounds across, eight down to one. */
export function slot(round, n, w, h) {
  const rows = 8 / 2 ** round;
  const s = [0.5, 0.58, 0.7, 1.15][round] * Math.min(wideScreen() ? 1.5 : 1, w / 370, h / 400);
  return { x: w * [0.09, 0.34, 0.6, 0.86][round], y: (h * (n + 0.5)) / rows, s };
}

/** Puts them in a box and says how to move them. `faces`: twelve pictures, or none for shapes. Or `sets`: twelve pieces of markup a set, for games that aren't all
 *  on one show: a game says which (`set`), and a card whose set changes on the way turns over as it goes. */
export function deal(box, { faces = null, sets = null, squares = [], colour, games = GAMES, now = false, on = null }) {
  box.classList.add("d-box");
  box.innerHTML = `<svg class="d-lines" aria-hidden="true"></svg><div class="d-heads">${["you", "maya", "dev"].map((p, i) => `<span>${face(p, 34)}<b class="num" data-to="${[31, 24, 19][i]}">0</b></span>`).join("")}</div>`;
  const toks = Array.from({ length: 12 }, (_, i) => {
    const t = make(`<div class="d-tok"><i class="d-plate"></i><span class="d-who">${sets ? sets.map((s, k) => `<span data-set="${k}" style="visibility:hidden">${s[i] ?? ""}</span>`).join("") : faces ? `<img ${now ? `src="${faces[i]}"` : src(faces[i])} alt="">` : ""}${sets ? "" : pal(i * 7 + (i >> 2))}</span><i class="d-dim"></i><span class="d-sq"><b></b></span><i class="d-back"></i><em class="d-tag cap"></em></div>`);
    box.append(t);
    const [plate, who, dim, sq, back, tag] = t.children;
    return { el: t, plate, dim, sq, back, tag, sets: sets ? [...who.children] : null, set: -1 };
  });
  const lines = box.querySelector(".d-lines");
  const heads = box.querySelector(".d-heads");
  const points = [...heads.querySelectorAll("b")];
  const words = (list) => toks.forEach((t, i) => i < 9 && list[i] && (t.sq.firstChild.textContent = list[i]));
  words(squares);
  // What's drawn with them: a game's own, there while it is.
  const over = games.map((g) => (g.over ? box.appendChild(make(`<div class="d-over v-${g.id}">${g.over}</div>`)) : null));
  if (colour) box.style.setProperty("--c", colour);
  let size = [0, 0];
  const measure = () => {
    size = [box.clientWidth, box.clientHeight];
    draw(...size);
  };
  const draw = (w, h) => {
    lines.setAttribute("viewBox", `0 0 ${w} ${h}`);
    let d = "";
    for (let r = 0; r < 3; r++)
      for (let n = 0; n < 8 / 2 ** r; n++) {
        const [a, b] = [slot(r, n, w, h), slot(r + 1, n >> 1, w, h)];
        const mid = (a.x + b.x) / 2;
        d += `M${a.x} ${a.y}H${mid}V${b.y}H${b.x}`;
      }
    lines.innerHTML = `<path d="${d}"/>${[0, 1, 2].map((r) => Array.from({ length: 8 / 2 ** r }, (_, n) => { const p = slot(r, n, w, h); return `<rect x="${p.x - 50 * p.s}" y="${p.y - 59 * p.s}" width="${100 * p.s}" height="${118 * p.s}" rx="3"/>`; }).join("")).join("")}`;
  };
  measure();
  let tags = -1;
  let was = null;
  let stood = null;
  /** `t`: which game, and how far on the way to the next: 1.0 is the second one, standing still. */
  function run(t) {
    const a = clamp(Math.floor(t), 0, games.length - 1);
    go(a, Math.min(a + 1, games.length - 1), reduce ? Number(t - a > 0.5) : clamp((t - a - 0.42) / 0.58), t);
  }
  /** From one place to another, `f` of the way there; `p`: how far through the game itself, for one that has a middle. */
  function go(a, b, f, t = a + f, more = 0) {
    const [w, h] = size;
    const near = f > 0.5 ? b : a;
    // Standing still, there's nothing to work out again: most of a game's time is that.
    const key = on ? `${a} ${b} ${f} ${on[a]} ${on[b]} ${w} ${h}` : null;
    if (key && key === stood) return;
    stood = key;
    was = [a, b, f, t, more];
    const at = (g, i) => (on ? games[g].at(i, w, h, on[g] ?? []) : games[g].at(i, w, h, more));
    over.forEach((el, g) => {
      if (!el) return;
      const o = g === a ? 1 - clamp(f * 3) : g === b ? clamp(f * 3 - 2) : 0;
      fade(el, o);
      if (o) games[g].moved(el, w, h, on[g]);
    });
    toks.forEach((k, i) => {
      const [p, q] = [at(a, i), at(b, i)];
      const g = reduce ? f : both(clamp(f * 1.45 - (i / 12) * 0.45));
      const arc = Math.sin(g * Math.PI);
      // Face down is a card's back: it turns on its middle.
      const down = mix(p.down ?? 0, q.down ?? 0, g);
      const over = sets && games[a].set != null && games[b].set != null && games[a].set !== games[b].set;
      if (k.sets) {
        const set = (g > 0.5 ? games[b].set : games[a].set) ?? k.set;
        if (k.set !== set) {
          k.set = set;
          k.sets.forEach((x, m) => (x.style.visibility = m === set ? "" : "hidden"));
        }
      }
      put(k.el, { x: mix(p.x, q.x, g) - W0 / 2, y: mix(p.y, q.y, g) - H0 / 2 - arc * 34, s: mix(p.s, q.s, g) * (1 + arc * 0.08), sx: down > 0 && down < 1 ? Math.max(0.03, Math.abs(Math.cos(down * Math.PI))) : over && g > 0 && g < 1 ? Math.max(0.03, Math.abs(Math.cos(g * Math.PI))) : 1, r: mix(p.r ?? 0, q.r ?? 0, g) + arc * (i % 2 ? 7 : -7), o: mix(p.o ?? 1, q.o ?? 1, g) });
      fade(k.back, Number(down > 0.5));
      fade(k.plate, on ? Number((g > 0.5 ? (q.plate ?? 1) : (p.plate ?? 1)) > 0.5) : mix(p.plate ?? 1, q.plate ?? 1, g));
      fade(k.dim, mix(p.dim ?? 0, q.dim ?? 0, g));
      fade(k.sq, mix(p.sq ? 1 : 0, q.sq ? 1 : 0, g));
      const s = near === a ? p : q;
      if (k.said !== (s.tag ?? "")) {
        k.said = s.tag ?? "";
        k.tag.textContent = k.said;
        fade(k.tag, Number(!!s.tag));
      }
      if (near !== tags) {
        k.el.style.zIndex = s.z ?? 1;
        k.el.classList.toggle("hit", s.sq === 2);
      }
    });
    tags = near;
    const seen = (id) => clamp(1 - Math.abs(t - games.findIndex((x) => x.id === id)) * 2.4);
    fade(lines, on ? (games[a].id === "bracket" ? 1 - clamp(f * 3) : games[b].id === "bracket" ? clamp(f * 3 - 2) : 0) : seen("bracket"));
    const first = games[0].id === "teams";
    fade(heads, on ? 0 : first ? clamp(1.4 - t * 2.6) : seen("teams"));
    const n = first ? clamp(t * 2.4 + 0.25) : clamp(more * 2);
    if (!on)
      points.forEach((p) => {
        const v = String(Math.round(p.dataset.to * n));
        if (p.textContent !== v) p.textContent = v;
      });
  }
  return { run, go, measure, words, lines: draw, again: () => was && go(...was) };
}
