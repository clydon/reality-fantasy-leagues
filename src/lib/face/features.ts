// Eyes and mouths (BACKLOG 1020), drawn about the middle of a box of a hundred: eyes at a height of 50, `g` to either side; a mouth at 68. The base they're on moves and sizes them.
import type { Inks } from "./bases";

type C = Inks;
const dot = (x: number, y: number, c: string, r = 3.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const line = (d: string, c: string, w = 3.6) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const fill = (d: string, c: string, edge = 0) => `<path d="${d}" fill="${c}"${edge ? ` stroke="${c}" stroke-width="${edge}" stroke-linejoin="round"` : ""}/>`;
const star = (x: number, y: number, r: number, c: string, edge = 2) => fill(Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.46 : r; return `${i ? "L" : "M"}${(x + Math.cos(t) * q).toFixed(1)} ${(y + Math.sin(t) * q).toFixed(1)}`; }).join(" ") + " Z", c, edge);
const heart = (x: number, y: number, s: number, c: string) => fill(`M${x} ${y + s * 0.9} C${x - s * 1.5} ${y - s * 0.1} ${x - s * 0.8} ${y - s * 1.1} ${x} ${y - s * 0.35} C${x + s * 0.8} ${y - s * 1.1} ${x + s * 1.5} ${y - s * 0.1} ${x} ${y + s * 0.9} Z`, c, 1.2);
const swirl = (x: number, y: number, c: string) => line(Array.from({ length: 26 }, (_, i) => { const t = i * 0.52, r = 0.6 + i * 0.27; return `${i ? "L" : "M"}${(x + Math.cos(t) * r).toFixed(1)} ${(y + Math.sin(t) * r).toFixed(1)}`; }).join(" "), c, 2);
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
  lashes: (c, g) => both(g, (x, s) => dot(x, 51, c.ink) + line(`M${x - s * 1} 46 L${x - s * 2} 42.500 M${x + s * 2.6} 47 L${x + s * 4.4} 43.600 M${x + s * 4} 49.600 L${x + s * 7.4} 47.600`, c.ink, 2)),
  side: (c, g) => both(g, (x) => dot(x, 50, c.white, 7.6) + dot(x + 3.4, 51.2, c.ink, 3.6) + fill(`M${x - 8.4} 50 A8.400 8.400 0 0 1 ${x + 8.4} 50 L${x + 8.4} 47 L${x - 8.4} 47 Z`, c.inner) + line(`M${x - 8} 48.600 L${x + 8} 48.600`, c.ink, 2.4)),
  googly: (c, g) => dot(50 - g - 0.6, 49, c.white, 9) + dot(50 + g + 0.6, 49, c.white, 9) + dot(50 - g - 3, 52, c.ink, 4) + dot(50 + g + 3.4, 46.4, c.ink, 4),
  cyclops: (c) => dot(50, 47, c.white, 13) + dot(50, 48, c.ink, 6) + dot(52.4, 45.4, c.white, 1.7),
  three: (c, g) => both(g + 2, (x) => dot(x, 53, c.ink, 3.6)) + dot(50, 42.5, c.ink, 3.6),
  tear: (c, g) => both(g, (x, s) => dot(x, 50, c.ink) + line(`M${x - s * 4} 42 L${x + s * 5} 44.600`, c.ink, 2.4)) + fill(`M${50 + g + 1} 56 C${50 + g + 5} 61 ${50 + g + 4.6} 65.500 ${50 + g + 1} 65.500 C${50 + g - 2.6} 65.500 ${50 + g - 3} 61 ${50 + g + 1} 56 Z`, c.one ? c.white : "#8fd0f2"),
  hearts: (c, g) => both(g, (x) => heart(x, 50, 6.4, c.red)),
  stars: (c, g) => both(g, (x) => star(x, 50, 7.4, c.one ? c.white : "#f6c944")),
  dizzy: (c, g) => both(g, (x) => swirl(x, 50, c.ink)),
  crosses: (c, g) => both(g, (x) => line(`M${x - 4} 46 L${x + 4} 54 M${x + 4} 46 L${x - 4} 54`, c.ink)),
  glasses: (c, g, w) => arms(g, w, g + 11, 48.5, c.ink) + both(g + 1, (x) => dot(x, 50, c.ink, 3.2) + `<circle cx="${x}" cy="50" r="9" fill="none" stroke="${c.ink}" stroke-width="3"/>`) + line(`M${50 - g + 8.5} 50 L${50 + g - 8.5} 50`, c.ink, 3),
  shades: (c, g, w) => arms(g, w, g + 10, 45, c.lens) + both(g, (x, s) => fill(`M${x + s * 11.5} 43 L${x - s * 9.5} 43 L${x - s * 8.8} 49 Q${x - s * 7} 58 ${x} 58.500 Q${x + s * 7.5} 58.500 ${x + s * 10} 52 Z`, c.lens)) + line(`M${50 - g - 11} 44.400 L${50 + g + 11} 44.400`, c.lens, 3),
  visor: (c, g, w) => `<rect x="${50 - Math.min(Math.max(g + 16, w - 3), g + 21)}" y="42" width="${2 * Math.min(Math.max(g + 16, w - 3), g + 21)}" height="16" rx="8" fill="${c.lens}"/>${line(`M${50 - g - 7} 47 L${50 - g + 6} 47`, c.glint, 3.2)}`,
  starshades: (c, g, w) => arms(g, w, g + 11, 47, c.one ? c.hat : "#f0609c") + both(g + 1.5, (x) => star(x, 50, 12, c.one ? c.hat : "#f0609c", 3) + star(x, 50.5, 7, c.lens, 1)) + line(`M${50 - g + 6} 47 L${50 + g - 6} 47`, c.one ? c.hat : "#f0609c", 3),
  movie: (c, g, w) => arms(g, w, g + 12, 46.5, c.white) + `<rect x="${50 - g - 13}" y="41" width="${g * 2 + 26}" height="18" rx="3" fill="${c.white}"/><rect x="${50 - g - 9.5}" y="44.500" width="${g + 6}" height="11" rx="2" fill="${c.one ? c.band : "#e2475a"}"/><rect x="${53.5}" y="44.500" width="${g + 6}" height="11" rx="2" fill="${c.one ? c.ink : "#3f8fd6"}"/>`,
  monocle: (c, g) => both(g, (x) => dot(x, 50, c.ink)) + `<circle cx="${50 + g}" cy="50" r="9.200" fill="none" stroke="${c.one ? c.white : "#e8c75a"}" stroke-width="2.600"/>` + line(`M${50 + g + 8} 55 Q${50 + g + 11} 66 ${50 + g + 6} 78`, c.one ? c.white : "#e8c75a", 1.8) + line(`M${50 - g - 5} 42.500 L${50 - g + 4} 43.500`, c.ink, 2.4),
  patch: (c, g, w) => dot(50 - g, 50, c.ink) + line(`M${50 - w + 2.5} 35 L${50 + w - 1.5} 47.500`, c.lens, 2.6) + fill(`M${50 + g - 8.5} 43 Q${50 + g} 40.500 ${50 + g + 8.5} 45 Q${50 + g + 8} 58 ${50 + g} 58.500 Q${50 + g - 8} 57 ${50 + g - 8.5} 43 Z`, c.lens),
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
  tongue: (c) => fill("M49.500 69 L58.500 67 L59 74.500 Q58.500 80.500 54 80.500 Q49.500 80.500 49.500 75 Z", c.one ? c.inner : "#e4607a", 1) + line("M54.200 70 L54.200 75.500", c.one ? c.ink : "#b93f5c", 1.6) + line("M40.500 65 Q50 72.500 60.500 65", c.ink),
  zigzag: (c) => line("M38 67 L43 71 L47.500 65.500 L52 71 L56.500 65.500 L62 70", c.ink, 3.2),
  lips: (c) => fill("M41 68 Q45.500 62.500 50 65.500 Q54.500 62.500 59 68 Q50 76.500 41 68 Z", c.red) + line("M43.500 68 Q50 69.800 56.500 68", c.one ? c.face : "#8d2233", 1.3),
  gum: (c) => dot(50, 71, c.one ? c.inner : "#e0679a", 11.3) + dot(50, 71, c.one ? c.hat : "#f58fb8", 9.8) + line("M44 68.500 Q45 65 48 64.500", c.one ? c.band : c.white, 2.2),
  whistle: (c) => dot(47, 69, c.ink, 3.4) + line("M66 71 L66 58 L74 56 L74 68", c.one ? c.white : c.ink, 2.4) + `<ellipse cx="63.600" cy="71.600" rx="3.400" ry="2.700" fill="${c.one ? c.white : c.ink}"/><ellipse cx="71.600" cy="68.600" rx="3.400" ry="2.700" fill="${c.one ? c.white : c.ink}"/>`,
  pipe: (c) => line("M46 68.500 L58 69.500 Q64 71 67 75", c.ink, 3.4) + fill("M62.500 68 L76 68 L74.500 78.500 Q69.500 82 65 78.500 Z", c.ink, 1.5) + `<g fill="none" stroke="${c.white}" stroke-width="1.700"><circle cx="69" cy="61" r="4"/><circle cx="76" cy="54.500" r="3"/><circle cx="70.500" cy="48.500" r="2.200"/></g>`,
  rose: (c) => line("M36 70 L64 66.500", c.one ? c.ink : "#3f7f4d", 2.6) + line("M56 67.400 L60.500 62.500", c.one ? c.ink : "#3f7f4d", 2.2) + dot(34.5, 69.5, c.one ? c.white : "#d9405a", 6) + line("M31.500 69 Q34.500 65.500 37 69 Q36 73 33 71", c.one ? c.inner : "#8d2233", 1.6),
  bill: (c) => fill("M33 66.500 Q41 65 45.500 60.500 Q50 57.500 54.500 60.500 Q59 65 67 66.500 Q71 72 60 75.500 Q50 78.500 40 75.500 Q29 72 33 66.500 Z", c.one ? c.hat : "#f2a03c", 1.5) + line("M34 69.500 Q50 74 66 69.500", c.one ? c.inner : "#b86a1c", 2) + dot(47, 63.6, c.one ? c.inner : "#b86a1c", 0.9) + dot(53, 63.6, c.one ? c.inner : "#b86a1c", 0.9),
  mustache: (c) => fill("M36 68 Q43 60 50 64 Q57 60 64 68 Q57 70 50 68 Q43 70 36 68 Z", c.hair) + line("M46 74 L54 74", c.ink, 3),
  handlebar: (c) => line("M50 65.500 Q43 72.500 36 69.500 Q30.500 66 33.500 61.500 Q37 59.500 37.500 63.500 M50 65.500 Q57 72.500 64 69.500 Q69.500 66 66.500 61.500 Q63 59.500 62.500 63.500", c.hair, 3.4) + line("M46.500 75 L53.500 75", c.ink, 3),
  // (On a chin of its own the outline's cut to it: draw.ts BEARD.)
  beard: (c) => fill("M28 54 L33 58 Q40 63 50 60 Q60 63 67 58 L72 54 L72 60 C72 76 62 86 50 86 C38 86 28 76 28 60 Z", c.hair) + line("M44 69 L56 69", c.face, 3.2),
  longbeard: (c) => fill("M30 58 Q38 63 44 61 Q50 57.500 56 61 Q62 63 70 58 Q73 78 60 90 Q54 96 50 104 Q46 96 40 90 Q27 78 30 58 Z", c.one ? c.hat : "#eceff4", 1.5) + line("M45.500 68.500 L54.500 68.500", c.ink, 3) + line("M42 76 Q44 84 48 90 M58 76 Q56 84 52 90", c.one ? c.band : "#bcc3cf", 1.7),
};
export const EYES = Object.keys(EYE);
export const MOUTH = Object.keys(MOUTHS);
