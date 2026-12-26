// A face you make (the user, 2026-12-25: "I think the animals are too juvenile"; "Minor customization (base, eyes, hair, mouth, color)"; "More simplistic. Lowfi."), put
// together: a few words in, an SVG out. Pure, and nothing anybody sends is ever in it but by way of the lists here (src/lib/faces.ts partsOf).
//   one    flat shapes in one colour, the person's, face and all: nobody's skin, so nothing to ask
//   dots   the same shapes, everything in its own colours, the person's behind it
// BASES, TOP, EYES and MOUTH are kept with people's faces ("own:cat.duck.shades.gum"), so a name on them is there for good: a new one is added, none is renamed.
import { BASES, isHuman, ROBOT, SHAPES, type Inks } from "./bases";
import { EYE, EYES, MOUTH, MOUTHS } from "./features";
import { hairOn, phones, tails, TOP, TOPS } from "./tops";

export { BASES, EYES, isHuman, MOUTH, TOP };
/** Hair, not a hat. */
export const isHair = (top: string) => !!TOPS[top]?.hair;
/** What a base can wear: anything that sits right on it. */
export const topsOf = (b: string): readonly string[] => (isHuman(b) ? TOP : TOP.filter((t) => t !== "sides" && !SHAPES[b]?.no?.includes(t)));
export type Look = "one" | "dots";
/** The one the app draws. (dots needs a person's skin and hair kept too, which a face's code hasn't.) */
export const LOOK: Look = "one";
/** A computer player's base, which isn't among the ones a person can be. */
export const BOT = "bot";
export interface FaceSpec {
  base: string;
  eyes: string;
  /** What's on top, hair or not. */
  hair: string;
  mouth: string;
  /** Null: a computer's own grey. */
  colour: string | null;
  /** For dots alone: which of SKINS and HAIRS. */
  skin?: number;
  hairColour?: number;
}
const shapeOf = (b: string) => (b === BOT ? ROBOT : (SHAPES[b] ?? SHAPES.cat));

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => { const [x, y] = [hex(a), hex(b)]; return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
const INK = "#14161d";
const bright = (h: string) => hex(h).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
/** A colour lifted till it's as easy to see as the rest: a cobalt face reads as well as a peach one. */
const lifted = (h: string) => { let t = 0.08; while (t < 0.6 && bright(mix(h, "#ffffff", t)) < 0.235) t += 0.02; return mix(h, "#ffffff", t); };
export const SKINS = ["#f6d9c0", "#e9bb92", "#cd9364", "#a96f45", "#7f4d2e", "#573524"];
export const HAIRS = ["#201c1e", "#5a3825", "#ac4c2f", "#dcab55", "#b4b9c4", "#f0f2f6", "#3f7fd0", "#d0508e"];

/** A computer with no colour of its own. */
const STEEL = "#7d8799";
function inks(look: Look, f: FaceSpec): Inks {
  const own = f.colour ?? STEEL, older = f.base === "older", light = mix(own, "#ffffff", 0.84), dark = mix(own, INK, 0.9);
  if (look === "one") {
    if (f.colour === null) return { one: true, ground: "#262c39", face: "#aab3c2", ink: INK, hair: INK, hat: "#e6eaf0", band: "#7d8796", body: INK, white: "#ffffff", red: INK, muzzle: "#d5dae3", inner: "#7d8796", lens: INK, glint: "#e6eaf0" };
    const face = lifted(own);
    return { one: true, ground: groundOf(own), face, ink: dark, hair: older ? light : dark, hat: light, band: mix(face, "#ffffff", 0.45), body: dark, white: "#ffffff", red: dark, muzzle: mix(face, "#ffffff", 0.5), inner: mix(face, INK, 0.34), lens: dark, glint: light };
  }
  const human = isHuman(f.base), face = human ? (SKINS[f.skin ?? 0] ?? SKINS[0]) : f.base === BOT ? "#aeb7c6" : shapeOf(f.base).own, hair = human ? (HAIRS[older ? 4 : (f.hairColour ?? 0)] ?? HAIRS[0]) : "#2a2326";
  return { one: false, ground: f.colour === null ? "#2a3142" : own, face, ink: human && (f.skin ?? 0) > 4 ? "#0d0d12" : INK, hair, hat: "#f3f5f9", band: mix(own, INK, 0.28), body: mix(own, INK, 0.62), white: "#ffffff", red: "#d9364f", muzzle: mix(face, "#ffffff", 0.55), inner: mix(face, INK, 0.28), lens: INK, glint: "#7f8ba3" };
}
/** What's behind a face on that colour: what a square is while its picture comes. */
export const groundOf = (colour: string) => mix(colour, INK, 0.62);

const put = (x: string, y: number, from: number, k = 1, ky = k) => (y === from && k === 1 && ky === 1 ? x : `<g transform="translate(50 ${y}) scale(${k} ${ky}) translate(-50 ${-from})">${x}</g>`);
/** Each part in a group of its own, so an arrow slides in just that one. */
const part = (name: string, inside: string) => (inside ? `<g class="fp fp-${name}">${inside}</g>` : "");
/** Where a beard starts, on a person: under it, a chin's own outline is all beard. */
const BEARD = "M-40 74 L12 62 L28 54 L33 58 Q40 63 50 60 Q60 63 67 58 L72 54 L88 62 L140 74 V150 H-40 Z";
/** One name for one drawing, so two of a kind on a page never cut each other's hair. */
const nameOf = (x: string) => { let h = 5381; for (const ch of x) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return `f${h.toString(36)}`; };

export function faceSvg(look: Look, f: FaceSpec): string {
  const c = inks(look, f), ground = `<rect x="-60" y="-60" width="220" height="220" fill="${c.ground}"/>`;
  const shoulders = `<path d="M12 130 L12 104 C12 92 26 87 50 87 C74 87 88 92 88 104 L88 130 Z" fill="${c.body}"/><rect x="42" y="74" width="16" height="17" fill="${c.inner}"/>`;
  const s = shapeOf(f.base), top = TOPS[f.hair] ?? {}, id = nameOf([look, f.base, f.hair, f.mouth, f.hairColour ?? 0, f.colour].join());
  const [hy, hk, hh = Math.min(hk, 1)] = s.hat, [cy, ck] = s.crown, [w, wy] = s.side, [g, ey, ek = 1, ew = w] = s.eyes, [my, mk] = s.mouth, frog = !!s.sockets;
  // On top: round the head at the hat's line, or standing on its crown; hair on a head that isn't a person's follows its outline.
  const [by, bk, bh] = s.brow ?? [hy, hk, hh];
  const round = (x: string) => put(x, hy, 33, hk, hh), own = s.dome && top.hair ? hairOn(f.hair, c, id, s.dome, `translate(50 ${by}) scale(${bk} ${bh}) translate(-50 -33)`, w, wy, cy, (x) => put(x, by, 33, bk, Math.max(bh, 0.86))) : null;
  const aside = f.hair === "flower" ? Math.max(0, w * 0.6 - 13.5) : 0;
  // (Behind a frog's eyes there's room for a duck; what's wide goes over them.)
  const raise = raised(f);
  const stand = (x: string) => (raise ? `<g transform="translate(0 ${-raise})">${put(x, cy, 17, ck)}</g>` : stood(x)), stood = (x: string) => (aside ? `<g transform="translate(${aside.toFixed(1)} ${(aside * 0.45).toFixed(1)})">${put(x, cy, 17, ck)}</g>` : put(x, cy, 17, ck));
  const behind = part("hair", own ? own.behind : top.behind ? round(top.behind(c)) : "");
  const over = part("hair", own ? own.over : f.hair === "headphones" ? phones(c, w, wy, frog ? 17 : cy) : top.over ? (top.crown ? stand : round)(top.over(c)) : "");
  // The eyes: an alien's own and a frog's, where nothing's been put on them; a single one clear of a nose.
  const white = (x: number, y: number, r: number, p: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.white}"/><circle cx="${x}" cy="${y}" r="${p}" fill="${c.ink}"/>`;
  const plain = f.eyes === "open" && f.base === "alien" ? `<ellipse cx="36" cy="50" rx="9.500" ry="6.500" transform="rotate(24 36 50)" fill="${c.ink}"/><ellipse cx="64" cy="50" rx="9.500" ry="6.500" transform="rotate(-24 64 50)" fill="${c.ink}"/>`
    : frog && f.eyes === "open" ? white(32, 50, 8.5, 4.4) + white(68, 50, 8.5, 4.4) : frog && f.eyes === "three" ? white(32, 50, 8.5, 4.4) + white(68, 50, 8.5, 4.4) + white(50, 63, 6, 3.2) : null;
  // (A robot's are lit, on its dark glass.)
  const lit = f.base === BOT ? { ...c, ink: c.hat, red: c.hat } : c;
  const eyes = part("eyes", plain ? put(plain, ey, 50) : put((EYE[f.eyes] ?? EYE.open)(lit, g / ek, ew / ek), ey + (f.eyes === "cyclops" ? s.single ?? 0 : 0), 50, ek));
  const nosed = s.single === -7;
  const mouth = part("mouth", f.mouth === "beard" && s.jaw && s.dome
    ? `<clipPath id="${id}b"><path d="${BEARD}" transform="translate(50 ${my}) scale(${mk}) translate(-50 -68)"/></clipPath><path d="${s.dome}" fill="${c.hair}" stroke="${c.hair}" stroke-width="3" clip-path="url(#${id}b)"/>${put(`<path d="M44 69 L56 69" stroke="${c.face}" stroke-width="3.200" stroke-linecap="round"/>`, my, 68, mk)}`
    : f.mouth === "bill" && nosed ? put(MOUTHS.bill(c), 63, 68, 0.95) : put((MOUTHS[f.mouth] ?? MOUTHS.smile)(c), my, 68, mk));
  const sockets = !frog ? "" : f.eyes === "cyclops" ? `<circle cx="50" cy="35" r="18" fill="${c.face}"/>` : s.sockets!(c);
  const cut = !!top.slim && !!s.round, skull = s.draw(c, f.hair !== "none");
  const under = f.mouth === "beard" || f.mouth === "longbeard", head = `${behind}${s.body ? shoulders : ""}${cut ? `<clipPath id="${id}c"><rect x="-60" y="${hy - 1.5}" width="220" height="220"/></clipPath><g clip-path="url(#${id}c)">${skull}</g>` : skull}`;
  const all = frog ? `${head}${mouth}${top.crown ? over : ""}${sockets}${eyes}${top.crown ? "" : over}` : `${head}${under ? mouth + eyes : eyes + mouth}${over}`;
  const low = standing(f);
  return `${ground}<g class="fp fp-base">${low < 1 ? `<g transform="translate(50 104) scale(${low.toFixed(3)}) translate(-50 -104)">${all}</g>` : all}</g>`;
}
const raised = (f: FaceSpec) => (SHAPES[f.base]?.sockets ? ({ halo: 11, bow: 11, raincloud: 11, flower: 11, antlers: 9, egg: 5 }[f.hair] ?? 0) : 0);
/** How big somebody's drawn so all of what's on their head shows: 1, or a little under. */
function standing(f: FaceSpec): number {
  const top = TOPS[f.hair], s = shapeOf(f.base);
  if (!top) return 1;
  const [hy, k, h = Math.min(k, 1)] = s.hat, [cy, ck] = s.crown, grown = !!s.dome && !!top.hair && !["spikes", "beehive", "mohawk"].includes(f.hair);
  const [by, , bh] = s.brow ?? [hy, k, h];
  const high = ["spikes", "beehive"].includes(f.hair) && s.dome ? by - (33 - (top.up ?? 9)) * Math.max(bh, 0.86) : f.hair === "none" ? 9 : f.hair === "headphones" ? cy - 7 : grown ? cy - ({ afro: 11, bun: 18, spacebuns: 9, curls: 8 }[f.hair] ?? 6) : top.crown ? cy - raised(f) - (17 - (top.up ?? 9)) * ck : hy - (33 - (top.up ?? 9)) * h;
  const wide = f.hair === "headphones" ? s.side[0] + 7 : grown ? s.side[0] + ({ afro: 12, pigtails: 2 + 16 * tails(s.side[0]), long: 8, bob: 7, curls: 7 }[f.hair] ?? 3) : top.wide ? top.wide * k : 0;
  return Math.max(0.74, Math.min(1, high < 4 ? 100 / (104 - high) : 1, wide > 44 ? 44 / wide : 1));
}
/** What of the drawing shows: a small one comes closer in, unless there's a tall hat to lose; a round one stands back, so a circle cuts nobody's ears. */
export const boxOf = (f: FaceSpec, size: number, round = false) => (round ? (size >= 40 ? "0 -3 100 100" : "4 1 92 92") : size >= 40 ? "4 0 92 92" : standing(f) < 1 || !shapeOf(f.base).body ? "8 2 84 84" : "11 5 78 78");
/** The drawing whole, as a file. */
export const svgOf = (f: FaceSpec, size: number, round = false, look: Look = LOOK) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${boxOf(f, size, round)}" width="${size}" height="${size}">${faceSvg(look, f)}</svg>`;
