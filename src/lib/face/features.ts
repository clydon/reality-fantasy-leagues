// Eyes and mouths, drawn about the middle of a box of a hundred: eyes at a height of 50, `g` to either side; a mouth at 68. The base they're on moves and sizes them.
import type { Inks } from "./bases";

type C = Inks;
const dot = (x: number, y: number, c: string, r = 3.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const line = (d: string, c: string, w = 3.6) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const fill = (d: string, c: string, edge = 0) => `<path d="${d}" fill="${c}"${edge ? ` stroke="${c}" stroke-width="${edge}" stroke-linejoin="round"` : ""}/>`;
const star = (x: number, y: number, r: number, c: string, edge = 2) => fill(Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.46 : r; return `${i ? "L" : "M"}${(x + Math.cos(t) * q).toFixed(1)} ${(y + Math.sin(t) * q).toFixed(1)}`; }).join(" ") + " Z", c, edge);
const heart = (x: number, y: number, s: number, c: string) => fill(`M${x} ${y + s * 0.9} C${x - s * 1.5} ${y - s * 0.1} ${x - s * 0.8} ${y - s * 1.1} ${x} ${y - s * 0.35} C${x + s * 0.8} ${y - s * 1.1} ${x + s * 1.5} ${y - s * 0.1} ${x} ${y + s * 0.9} Z`, c, 1.2);
const swirl = (x: number, y: number, c: string, k: 1 | -1 = 1) => line(Array.from({ length: 26 }, (_, i) => { const t = i * 0.52, r = 0.6 + i * 0.27; return `${i ? "L" : "M"}${(x + k * Math.cos(t) * r).toFixed(1)} ${(y + Math.sin(t) * r).toFixed(1)}`; }).join(" "), c, 2);
const both = (g: number, f: (x: number, side: -1 | 1) => string) => f(50 - g, -1) + f(50 + g, 1);

/** The arms of a pair of glasses, out to the sides of a head wider than they are. */
const arms = (g: number, w: number, from: number, y: number, c: string, t = 3) => (w > from + 2.5 ? both(0, (x, s) => line(`M${x + s * from} ${y} L${x + s * (w - 1)} ${y - 1.5}`, c, t)) : "");
/** `g`: half the way between the eyes; `w`: half the head's width there. */
export const EYE: Record<string, (c: C, g: number, w: number) => string> = {
  open: (c, g) => both(g, (x) => dot(x, 50, c.ink)),
  happy: (c, g) => both(g, (x) => line(`M${x - 5} 52.500 Q${x} 45 ${x + 5} 52.500`, c.ink)),
  calm: (c, g) => both(g, (x) => line(`M${x - 4.5} 50 Q${x} 54.500 ${x + 4.5} 50`, c.ink)),
  wink: (c, g) => dot(50 - g, 50, c.ink) + line(`M${50 + g - 4.5} 50 L${50 + g + 4.5} 50`, c.ink),
  sharp: (c, g) => both(g, (x, s) => dot(x, 52, c.ink) + line(`M${x + s * 6} 43 L${x - s * 5} 47.500`, c.ink)),
  lashes: (c, g) => both(g, (x, s) => dot(x, 51, c.ink) + line(`M${x - s * 5} 49.500 Q${x} 43.800 ${x + s * 5} 48.500 L${x + s * 8} 46.200 M${x + s * 2.6} 46.200 L${x + s * 4.4} 43`, c.ink, 2)),
  side: (c, g) => both(g, (x) => dot(x, 50, c.white, 7.6) + dot(x + 3.4, 51.2, c.ink, 3.6) + fill(`M${x - 8.4} 50 A8.400 8.400 0 0 1 ${x + 8.4} 50 L${x + 8.4} 47 L${x - 8.4} 47 Z`, c.inner) + line(`M${x - 8} 48.600 L${x + 8} 48.600`, c.ink, 2.4)),
  googly: (c, g) => dot(50 - g - 0.6, 49, c.white, 9) + dot(50 + g + 0.6, 49, c.white, 9) + dot(50 - g - 3, 52, c.ink, 4) + dot(50 + g + 3.4, 46.4, c.ink, 4),
  cyclops: (c) => dot(50, 47, c.white, 13) + dot(50, 48, c.ink, 6) + dot(52.4, 45.4, c.white, 1.7),
  three: (c, g) => both(g + 2, (x) => dot(x, 53, c.ink, 3.6)) + dot(50, 42.5, c.ink, 3.6),
  tear: (c, g) => both(g, (x, s) => dot(x, 50, c.ink) + line(`M${x - s * 4} 42 L${x + s * 5} 44.600`, c.ink, 2.4)) + fill(`M${50 + g + 1} 56 C${50 + g + 5} 61 ${50 + g + 4.6} 65.500 ${50 + g + 1} 65.500 C${50 + g - 2.6} 65.500 ${50 + g - 3} 61 ${50 + g + 1} 56 Z`, c.white),
  hearts: (c, g) => both(g, (x) => heart(x, 50, 6.4, c.red)),
  stars: (c, g) => both(g, (x) => star(x, 50, 7.4, c.white)),
  dizzy: (c, g) => both(g, (x, s) => swirl(x, 50, c.ink, s)),
  crosses: (c, g) => both(g, (x) => line(`M${x - 4} 46 L${x + 4} 54 M${x + 4} 46 L${x - 4} 54`, c.ink)),
  glasses: (c, g, w) => arms(g, w, g + 11, 48.5, c.ink) + both(g + 1, (x) => dot(x, 50, c.ink, 3.2) + `<circle cx="${x}" cy="50" r="9" fill="none" stroke="${c.ink}" stroke-width="3"/>`) + line(`M${50 - g + 8.5} 50 L${50 + g - 8.5} 50`, c.ink, 3),
  shades: (c, g, w) => arms(g, w, g + 10, 45, c.lens) + both(g, (x, s) => fill(`M${x + s * 11.5} 43 L${x - s * 9.5} 43 L${x - s * 8.8} 49 Q${x - s * 7} 58 ${x} 58.500 Q${x + s * 7.5} 58.500 ${x + s * 10} 52 Z`, c.lens)) + line(`M${50 - g - 11} 44.400 L${50 + g + 11} 44.400`, c.lens, 3),
  visor: (c, g, w) => `<rect x="${50 - Math.min(Math.max(g + 16, w - 3), g + 21)}" y="42" width="${2 * Math.min(Math.max(g + 16, w - 3), g + 21)}" height="16" rx="8" fill="${c.lens}"/>${line(`M${50 - g - 7} 47 L${50 - g + 6} 47`, c.glint, 3.2)}`,
  starshades: (c, g, w) => arms(g, w, g + 11, 47, c.hat) + both(g + 1.5, (x) => star(x, 50, 12, c.hat, 3) + star(x, 50.5, 7, c.lens, 1)) + line(`M${50 - g + 6} 47 L${50 + g - 6} 47`, c.hat, 3),
  movie: (c, g, w) => arms(g, w, g + 12, 46.5, c.white) + `<rect x="${50 - g - 13}" y="41" width="${g * 2 + 26}" height="18" rx="3" fill="${c.white}"/><rect x="${50 - g - 9.5}" y="44.500" width="${g + 6}" height="11" rx="2" fill="${c.band}"/><rect x="${53.5}" y="44.500" width="${g + 6}" height="11" rx="2" fill="${c.ink}"/>`,
  monocle: (c, g) => both(g, (x) => dot(x, 50, c.ink)) + `<circle cx="${50 + g}" cy="50" r="9.200" fill="none" stroke="${c.white}" stroke-width="2.600"/>` + line(`M${50 + g + 8} 55 Q${50 + g + 11} 66 ${50 + g + 6} 78`, c.white, 1.8) + line(`M${50 - g - 5} 42.500 L${50 - g + 4} 43.500`, c.ink, 2.4),
  patch: (c, g, w) => dot(50 - g, 50, c.ink) + line(`M${50 - w + 2.5} 35 L${50 + w - 1.5} 47.500`, c.lens, 2.6) + fill(`M${50 + g - 8.5} 43 Q${50 + g} 40.500 ${50 + g + 8.5} 45 Q${50 + g + 8} 58 ${50 + g} 58.500 Q${50 + g - 8} 57 ${50 + g - 8.5} 43 Z`, c.lens),
  // ---- again: the everyday ones, then the rest
  brows: (c, g) => both(g, (x, s) => dot(x, 51.5, c.ink) + line(`M${x - s * 5} 44 Q${x} 40.500 ${x + s * 5.5} 43.500`, c.ink, 2.8)),
  skeptic: (c, g) => dot(50 - g, 51.5, c.ink) + dot(50 + g, 51.5, c.ink) + line(`M${50 - g - 5} 45.500 L${50 - g + 5} 46.500 M${50 + g - 5} 42.500 Q${50 + g} 37.500 ${50 + g + 6} 41`, c.ink, 2.8),
  worried: (c, g) => both(g, (x, s) => dot(x, 51.5, c.ink) + line(`M${x - s * 5.5} 42.500 L${x + s * 5} 45.500`, c.ink, 2.8)),
  small: (c, g) => both(g, (x) => dot(x, 50, c.ink, 2.2)),
  wide: (c, g) => both(g, (x) => dot(x, 50, c.white, 7.6) + dot(x, 50, c.ink, 3.4)),
  lookup: (c, g) => both(g, (x) => dot(x, 50, c.white, 7.6) + dot(x, 46.4, c.ink, 3.6)),
  sleepy: (c, g) => both(g, (x) => dot(x, 51, c.ink, 4) + fill(`M${x - 6.5} 51 A6.500 6.500 0 0 1 ${x + 6.5} 51 L${x + 6.5} 50.500 L${x - 6.5} 50.500 Z`, c.inner) + line(`M${x - 6.5} 50.600 L${x + 6.5} 50.600`, c.ink, 2.4)),
  tired: (c, g) => both(g, (x) => dot(x, 49.5, c.ink) + line(`M${x - 5} 56.500 Q${x} 60 ${x + 5} 56.500`, c.inner, 2.2) + line(`M${x - 6} 44.800 L${x + 6} 44.800`, c.ink, 2.2)),
  shadow: (c, g) => both(g, (x, s) => fill(`M${x - 7.5} 50 Q${x} 37.500 ${x + 7.5} 50 Z`, c.band) + dot(x, 50.5, c.ink) + line(`M${x - 7} 49.500 Q${x} 43.500 ${x + 7} 49.500 L${x + s * 9.5} 46.500`, c.ink, 2.2)),
  unibrow: (c, g) => both(g, (x) => dot(x, 51.5, c.ink)) + line(`M${50 - g - 6} 44.500 Q${50 - g} 41 50 45 Q${50 + g} 41 ${50 + g + 6} 44.500`, c.ink, 4),
  crossed: (c, g) => both(g, (x, s) => dot(x, 49.5, c.white, 8) + dot(x - s * 4, 51.2, c.ink, 3.6)),
  waterfall: (c, g) => both(g, (x, s) => line(`M${x - 5} 51.500 Q${x} 46.500 ${x + 5} 51.500`, c.ink) + fill(`M${x + s * 1 - 3} 53.500 L${x + s * 1 + 3} 53.500 L${x + s * 1 + 3} 67 Q${x + s * 1 + 3} 70 ${x + s * 1} 70 Q${x + s * 1 - 3} 70 ${x + s * 1 - 3} 67 Z`, c.white)),
  fiery: (c, g) => both(g, (x) => fill(`M${x - 6} 53 C${x - 7} 46 ${x - 2.5} 45 ${x - 2.5} 39 C${x + 1.5} 41 ${x + 2} 44 ${x + 3} 43 C${x + 6.5} 47 ${x + 7.5} 58.500 ${x} 58.500 C${x - 3.5} 58.500 ${x - 5.6} 56.500 ${x - 6} 53 Z`, c.white, 1) + dot(x, 53, c.ink, 2.6)),
  dollars: (c, g) => both(g, (x) => line(`M${x + 4} 46.500 Q${x - 4.6} 43.500 ${x - 3.6} 48 Q${x - 2} 50 ${x} 50 Q${x + 4.4} 50.600 ${x + 3.8} 53 Q${x + 3} 56.600 ${x - 4.2} 54 M${x} 42.500 L${x} 58`, c.ink, 2.4)),
  laser: (c, g) => both(g, (x) => `<ellipse cx="${x}" cy="50" rx="${g + 7}" ry="1.700" fill="${c.white}"/><ellipse cx="${x}" cy="50" rx="2" ry="9" fill="${c.white}"/>` + dot(x, 50, c.white, 5)),
  springs: (c, g) => both(g, (x, s) => line(`M${x} 50 L${x + s * 2} 47 L${x - s * 1} 45 L${x + s * 4} 42 L${x + s * 1} 40 L${x + s * 5} 37`, c.ink, 2) + dot(x + s * 6, 31, c.white, 7.6) + dot(x + s * 7.4, 32.4, c.ink, 3.4)),
  square: (c, g, w) => arms(g, w, g + 11, 48, c.ink) + both(g + 1, (x) => dot(x, 50, c.ink, 3) + `<rect x="${x - 9}" y="42.500" width="18" height="15" rx="3" fill="none" stroke="${c.ink}" stroke-width="3"/>`) + line(`M${50 - g + 8.5} 48 L${50 + g - 8.5} 48`, c.ink, 3),
  lennon: (c, g, w) => arms(g, w, g + 9, 48.5, c.lens, 2) + both(g, (x) => dot(x, 50, c.lens, 7.6) + line(`M${x - 3.6} 47.500 Q${x - 2} 45.400 ${x + 0.6} 45.400`, c.glint, 1.8)) + line(`M${50 - g + 7} 48.500 Q50 45.500 ${50 + g - 7} 48.500`, c.lens, 2),
  aviators: (c, g, w) => arms(g, w, g + 10, 44.5, c.white, 2) + both(g + 0.5, (x, s) => `<path d="M${x + s * 9.5} 43.500 L${x - s * 8} 43.500 Q${x - s * 8.6} 53 ${x - s * 2} 58.500 Q${x + s * 8} 60 ${x + s * 10} 50 Z" fill="${c.lens}" stroke="${c.white}" stroke-width="2" stroke-linejoin="round"/>`) + line(`M${50 - g + 6} 43.500 L${50 + g - 6} 43.500`, c.white, 2),
  reading: (c, g, w) => both(g, (x) => dot(x, 47, c.ink)) + arms(g, w, g + 8, 53, c.ink, 2.2) + both(g, (x) => `<path d="M${x - 7.5} 53 L${x + 7.5} 53 Q${x + 7} 60.500 ${x} 60.500 Q${x - 7} 60.500 ${x - 7.5} 53 Z" fill="none" stroke="${c.ink}" stroke-width="2.400" stroke-linejoin="round"/>`) + line(`M${50 - g + 7.5} 54 L${50 + g - 7.5} 54`, c.ink, 2.2),
  cateye: (c, g, w) => arms(g, w, g + 12, 45, c.hat) + both(g + 1, (x, s) => dot(x, 50.5, c.ink, 3) + `<path d="M${x + s * 11.5} 41 L${x - s * 8} 44.500 Q${x - s * 9} 57.500 ${x} 58 Q${x + s * 9.5} 57 ${x + s * 11.5} 41 Z" fill="none" stroke="${c.hat}" stroke-width="3" stroke-linejoin="round"/>`) + line(`M${50 - g + 7.5} 46.500 L${50 + g - 7.5} 46.500`, c.hat, 3),
  hearted: (c, g, w) => arms(g, w, g + 10, 46.5, c.hat) + both(g + 1, (x) => heart(x, 50.5, 9.6, c.hat) + heart(x, 50.5, 6, c.lens)) + line(`M${50 - g + 6} 47 L${50 + g - 6} 47`, c.hat, 3),
  goggles: (c, g, w) => line(`M${50 - w + 1} 49 L${50 + w - 1} 49`, c.lens, 5) + `<rect x="${50 - g - 14}" y="39" width="${g * 2 + 28}" height="22" rx="9" fill="${c.hat}"/><rect x="${50 - g - 10.5}" y="42.500" width="${g * 2 + 21}" height="15" rx="6" fill="${c.lens}"/>${line(`M${50 - g - 4} 55 L${50 - g + 4} 45 M${50 - g + 3} 55 L${50 - g + 11} 45`, c.glint, 2.6)}`,
  bandit: (c, g, w) => fill(`M${50 - Math.max(w - 1, g + 12)} 44 Q${50 - g} 38.500 50 45 Q${50 + g} 38.500 ${50 + Math.max(w - 1, g + 12)} 44 L${50 + Math.max(w - 2, g + 11)} 53 Q${50 + g} 63.500 50 54 Q${50 - g} 63.500 ${50 - Math.max(w - 2, g + 11)} 53 Z`, c.lens) + both(g, (x) => dot(x, 50.5, c.white, 5.2) + dot(x, 50.5, c.ink, 2.6)),
  sleepmask: (c, g, w) => line(`M${50 - w + 1.5} 46 L${50 + w - 1.5} 46`, c.inner, 4) + fill(`M${50 - g - 12} 43 Q50 39 ${50 + g + 12} 43 Q${50 + g + 13} 58 ${50 + g} 58.500 Q52 58 50 53.500 Q48 58 ${50 - g} 58.500 Q${50 - g - 13} 58 ${50 - g - 12} 43 Z`, c.hat, 1.5) + both(g, (x, s) => line(`M${x - 5} 49 Q${x} 54 ${x + 5} 49 M${x - s * 1} 52.500 L${x} 55 M${x + s * 4} 51 L${x + s * 6} 53`, c.ink, 2)),
  eyeblack: (c, g) => both(g, (x, s) => dot(x, 48.5, c.ink) + line(`M${x - s * 5} 56.500 L${x + s * 6} 55`, c.ink, 4.4)),
  pixels: (c, g, w) => { const a = Math.max(w, g + 12), r = (x: number, y: number, W: number, h: number, q: string) => `<rect x="${x}" y="${y}" width="${W}" height="${h}" fill="${q}"/>`; return r(50 - a, 43, a * 2, 4, c.lens) + both(g + 0.5, (x) => r(x - 10, 46.6, 20, 4.6, c.lens) + r(x - 8, 50.8, 16, 4.4, c.lens) + r(x - 4, 54.8, 8, 4.2, c.lens) + r(x - 6, 47, 4, 4, c.white) + r(x - 2, 51, 4, 4, c.white)); },
};

export const MOUTHS: Record<string, (c: C) => string> = {
  smile: (c) => line("M41 65.500 Q50 74.500 59 65.500", c.ink),
  flat: (c) => line("M43 68 L57 68", c.ink),
  smirk: (c) => line("M42 69 Q52 72 58.500 63.500", c.ink),
  grump: (c) => line("M41.500 71.500 Q50 63.500 58.500 71.500", c.ink),
  oh: (c) => `<ellipse cx="50" cy="68.500" rx="4.400" ry="5.200" fill="${c.ink}"/>`,
  grin: (c) => `<path d="M38.500 63.500 L61.500 63.500 Q60 75.500 50 75.500 Q40 75.500 38.500 63.500 Z" fill="${c.white}" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/>`,
  teeth: (c) => `<rect x="37.500" y="62.500" width="25" height="11.500" rx="4.500" fill="${c.white}" stroke="${c.ink}" stroke-width="3"/>${line("M44 62.500 L44 74 M50 62.500 L50 74 M56 62.500 L56 74 M37.500 68.200 L62.500 68.200", c.ink, 1.7)}`,
  buck: (c) => line("M40 64.500 Q50 71.500 60 64.500", c.ink) + `<path d="M44.500 67.600 L55.500 67.600 L55 77 L45 77 Z" fill="${c.white}" stroke="${c.ink}" stroke-width="1.800" stroke-linejoin="round"/>${line("M50 68 L50 76.500", c.ink, 1.6)}`,
  fangs: (c) => fill("M43 66.500 L46.200 76 L49 67.600 Z M57 66.500 L53.800 76 L51 67.600 Z", c.white, 1) + line("M39 64 Q50 70.500 61 64", c.ink),
  tongue: (c) => fill("M49.500 69 L58.500 67 L59 74.500 Q58.500 80.500 54 80.500 Q49.500 80.500 49.500 75 Z", c.inner, 1) + line("M54.200 70 L54.200 75.500", c.ink, 1.6) + line("M40.500 65 Q50 72.500 60.500 65", c.ink),
  zigzag: (c) => line("M38 67 L43 71 L47.500 65.500 L52 71 L56.500 65.500 L62 70", c.ink, 3.2),
  lips: (c) => fill("M41 68 Q45.500 62.500 50 65.500 Q54.500 62.500 59 68 Q50 76.500 41 68 Z", c.red) + line("M43.500 68 Q50 69.800 56.500 68", c.face, 1.3),
  gum: (c) => dot(50, 71, c.inner, 11.3) + dot(50, 71, c.hat, 9.8) + line("M44 68.500 Q45 65 48 64.500", c.band, 2.2),
  whistle: (c) => dot(47, 69, c.ink, 3.4) + line("M66 71 L66 58 L74 56 L74 68", c.white, 2.4) + `<ellipse cx="63.600" cy="71.600" rx="3.400" ry="2.700" fill="${c.white}"/><ellipse cx="71.600" cy="68.600" rx="3.400" ry="2.700" fill="${c.white}"/>`,
  pipe: (c) => line("M43 67.500 Q48 69.500 53 68.500", c.ink, 3.4) + line("M54 68.500 Q62 70 66.500 75", c.band, 3.4) + fill("M62.500 68 L76 68 L74.500 78.500 Q69.500 82 65 78.500 Z", c.band, 1.5) + `<g fill="none" stroke="${c.white}" stroke-width="1.900"><circle cx="69" cy="61" r="4"/><circle cx="76" cy="54.500" r="3"/><circle cx="70.500" cy="48.500" r="2.200"/></g>`,
  rose: (c) => line("M36 70 L64 66.500", c.ink, 2.6) + line("M56 67.400 L60.500 62.500", c.ink, 2.2) + dot(34.5, 69.5, c.white, 6) + line("M31.500 69 Q34.500 65.500 37 69 Q36 73 33 71", c.inner, 1.6),
  bill: (c) => fill("M33 66.500 Q41 65 45.500 60.500 Q50 57.500 54.500 60.500 Q59 65 67 66.500 Q71 72 60 75.500 Q50 78.500 40 75.500 Q29 72 33 66.500 Z", c.hat, 1.5) + line("M34 69.500 Q50 74 66 69.500", c.inner, 2) + dot(47, 63.6, c.inner, 0.9) + dot(53, 63.6, c.inner, 0.9),
  mustache: (c) => fill("M36 68 Q43 60 50 64 Q57 60 64 68 Q57 70 50 68 Q43 70 36 68 Z", c.hair) + line("M46 74 L54 74", c.ink, 3),
  handlebar: (c) => line("M50 65.500 Q43 72.500 36 69.500 Q30.500 66 33.500 61.500 Q37 59.500 37.500 63.500 M50 65.500 Q57 72.500 64 69.500 Q69.500 66 66.500 61.500 Q63 59.500 62.500 63.500", c.hair, 3.4) + line("M46.500 75 L53.500 75", c.ink, 3),
  // (On a chin of its own the outline's cut to it: draw.ts BEARD.)
  beard: (c) => fill("M28 54 L33 58 Q40 63 50 60 Q60 63 67 58 L72 54 L72 60 C72 76 62 86 50 86 C38 86 28 76 28 60 Z", c.hair) + line("M44 69 L56 69", c.face, 3.2),
  longbeard: (c) => fill("M30 58 Q38 63 44 61 Q50 57.500 56 61 Q62 63 70 58 Q73 78 60 90 Q54 96 50 104 Q46 96 40 90 Q27 78 30 58 Z", c.hat, 1.5) + line("M45.500 68.500 L54.500 68.500", c.ink, 3) + line("M42 76 Q44 84 48 90 M58 76 Q56 84 52 90", c.band, 1.7),
  // ---- again: the everyday ones, then the rest
  half: (c) => line("M45 67 Q50 71.500 55 67", c.ink),
  laugh: (c) => `<path d="M36.500 61.500 L63.500 61.500 Q63 79.500 50 79.500 Q37 79.500 36.500 61.500 Z" fill="${c.ink}" stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"/><path d="M39.500 62.500 L60.500 62.500 L60 66.500 L40 66.500 Z" fill="${c.white}"/><path d="M42.500 76 Q50 69.500 57.500 76 Q54.500 78.500 50 78.500 Q45.500 78.500 42.500 76 Z" fill="${c.face}"/>`,
  gasp: (c) => `<ellipse cx="50" cy="70" rx="7.500" ry="9" fill="${c.ink}"/><ellipse cx="50" cy="75" rx="4.600" ry="3" fill="${c.face}"/>`,
  nervous: (c) => line("M39.500 68 Q42 65 44.700 68 T50 68 T55.300 68 T60.500 68", c.ink, 3.2),
  pout: (c) => line("M46 67 Q50 64.500 54 67 M47 72 Q50 73.500 53 72", c.ink, 3),
  braces: (c) => `<path d="M38 63 L62 63 Q61 75.500 50 75.500 Q39 75.500 38 63 Z" fill="${c.white}" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/>${line("M40.500 68 L59.500 68", c.inner, 1.6)}${[43, 48, 53, 58].map((x) => `<rect x="${x - 2}" y="66.200" width="3.400" height="3.600" rx=".6" fill="${c.inner}"/>`).join("")}`,
  gap: (c) => `<path d="M38.500 63.500 L61.500 63.500 Q60 75.500 50 75.500 Q40 75.500 38.500 63.500 Z" fill="${c.ink}" stroke="${c.ink}" stroke-width="3" stroke-linejoin="round"/><path d="M41 64.500 L48 64.500 L48 70 L42.500 69.500 Z M52 64.500 L59 64.500 L57.500 69.500 L52 70 Z" fill="${c.white}"/>`,
  drool: (c) => line("M41 67 Q50 71 59 65.500", c.ink) + fill("M55 68.500 L58.800 67 L59 74 C60.500 77.500 59.500 80 57 80 C54.500 80 53.600 77.500 55 74 Z", c.white),
  stubble: (c) => line("M43 67 Q50 71.500 57 67", c.ink) + [[34, 64], [37, 70], [41, 75.5], [46, 78.5], [51, 79.5], [56, 78], [60, 75], [64, 69.5], [66, 64], [43, 62], [48, 61], [53, 61], [57.5, 62], [38.5, 65.5], [62, 65.5], [45, 74.5], [54.5, 74.5]].map(([x, y]) => dot(x, y, c.inner, 1.05)).join(""),
  goatee: (c) => `<path fill-rule="evenodd" d="M39 65.500 Q42 58.500 50 60.500 Q58 58.500 61 65.500 L62 74 Q60 87 50 89 Q40 87 38 74 Z M43.500 66.500 L43 73 Q50 76 57 73 L56.500 66.500 Q50 63.500 43.500 66.500 Z" fill="${c.hair}"/>` + line("M45.500 69.800 L54.500 69.800", c.ink, 3),
  pencil: (c) => line("M39 65 Q45 62.500 49 63.800 M61 65 Q55 62.500 51 63.800", c.hair, 2.4) + line("M43.500 70 Q50 74.500 56.500 70", c.ink),
  walrus: (c) => fill("M50 60 C58 57.500 66 61 68 70 C66 77.500 60.500 76 58.500 71.500 C56 74.500 52 74.500 50 71.500 C48 74.500 44 74.500 41.500 71.500 C39.500 76 34 77.500 32 70 C34 61 42 57.500 50 60 Z", c.hair, 1),
  muttonchops: (c) => both(0, (x, s) => fill(`M${x + s * 23} 50 L${x + s * 17} 54 Q${x + s * 19} 62 ${x + s * 12} 66 Q${x + s * 8} 71 ${x + s * 12} 76 Q${x + s * 20} 75 ${x + s * 22.5} 62 Z`, c.hair, 1)) + line("M44 68.500 Q50 72 56 68.500", c.ink),
  zipped: (c) => line("M37 68.500 L61 68.500", c.ink, 2.8) + [39.5, 44, 48.5, 53, 57.5].map((x) => line(`M${x} 66 L${x} 71`, c.ink, 2)).join("") + `<rect x="60" y="65.500" width="6.500" height="6" rx="1.500" fill="${c.white}"/>` + line("M63.200 71.500 L63.200 77", c.white, 2.6),
  toothpick: (c) => line("M42 67.500 Q50 71.500 58 66.500", c.ink) + line("M55 68 L73 61", c.white, 2.4),
  lollipop: (c) => line("M53 68 L68 75", c.white, 2.6) + dot(48.5, 67, c.hat, 8) + line("M48.500 67 Q51.500 64.500 52 67.500 Q51 72 46 71 Q41.500 68 44.500 63.500 Q48 60.500 52.500 62.500", c.inner, 1.8),
  straw: (c) => line("M44 68 Q46.500 66 49 67.500", c.ink) + line("M50 66.500 L56 63.500 L66 82", c.white, 3.4) + `<path d="M57 79 L77 79 L74.500 97 L59.500 97 Z" fill="${c.hat}"/><path d="M58 85 L76 85 L74.500 97 L59.500 97 Z" fill="${c.inner}"/>`,
  munch: (c) => line("M35 63 Q32.500 68 36 72.500 M65 63 Q67.500 68 64 72.500", c.inner, 2) + line("M44.500 68.500 Q47 66.500 50 68.500 T55.500 68.500", c.ink, 3) + `<path d="M55 71 a8.500 8.500 0 1 1 11 8.500 q-1 -3.500 -4.500 -2.500 q0 -3.500 -3.500 -3 q-.5 -2.500 -3 -3 Z" fill="${c.hat}"/>` + dot(66, 70.5, c.inner, 1.3) + dot(69, 75, c.inner, 1.3) + dot(61.5, 69, c.inner, 1.2),
  blower: (c) => dot(47, 69, c.ink, 3) + `<path d="M48 67 L70 62 L70.500 69.500 L48.500 71 Z" fill="${c.hat}"/>` + line("M54.500 66 L55 70 M61.500 64.500 L62 69.500", c.inner, 2) + `<path d="M70 65.700 C82 63 86 52 77.500 49.500 C70.500 48.500 70 57 76 57" fill="none" stroke="${c.band}" stroke-width="5" stroke-linecap="round"/>`,
  pacifier: (c) => `<ellipse cx="50" cy="68.500" rx="12.500" ry="8.500" fill="${c.hat}"/>` + dot(50, 68.5, c.inner, 4) + `<circle cx="50" cy="76" r="5" fill="none" stroke="${c.white}" stroke-width="2.600"/>`,
  harmonica: (c) => `<rect x="33" y="63" width="34" height="11" rx="3" fill="${c.hat}"/>` + line("M36 66 L64 66", c.inner, 1.6) + [38, 43, 48, 53, 58, 63].map((x) => `<rect x="${x - 1.7}" y="68.500" width="3.400" height="3" fill="${c.ink}"/>`).join(""),
  beak: (c) => fill("M38 62.500 Q50 56 62 62.500 L51.500 74 Q50 75.200 48.500 74 Z", c.hat, 2) + line("M39 64 Q50 68 61 64", c.inner, 2) + dot(47, 61.6, c.inner, 0.9) + dot(53, 61.6, c.inner, 0.9),
  tusks: (c) => line("M39.500 66 Q44.500 71 50 66.500 Q55.500 71 60.500 66", c.ink, 3.4) + fill("M42 68.500 L47.500 69 L45 86 Q42.500 84 42 78 Z M58 68.500 L52.500 69 L55 86 Q57.500 84 58 78 Z", c.white, 1.2),
  forked: (c) => line("M40.500 66 Q50 72.500 59.500 66", c.ink) + `<path d="M50 70 L50 75 L46 79.500 M50 75 L54 79.500" fill="none" stroke="${c.inner}" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/>`,
  kiss: (c) => fill("M44.500 67.500 Q47 62.500 50 65 Q53 62.500 55.500 67.500 Q53.500 74 50 74 Q46.500 74 44.500 67.500 Z", c.red, 0.5) + dot(50, 69, c.face, 1.4) + heart(66, 60, 4.6, c.white) + heart(74, 51, 3.2, c.white),
};
export const EYES = Object.keys(EYE);
export const MOUTH = Object.keys(MOUTHS);
