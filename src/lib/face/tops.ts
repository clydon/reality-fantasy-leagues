// What's on top (BACKLOG 1020): hair, hats, and things that have no business on a head. Drawn on a person's head: a hat's line at 33, the crown of it at 17; the base it's on moves and sizes it. `up`: the highest it goes, and `wide` how far out, so whoever wears it stands just low enough for all of it to show.
import type { Inks } from "./bases";

type C = Inks;
export interface Top { up?: number; wide?: number; hair?: true; /** It sits or stands on the top of a head (17), not round it. */ crown?: true; /** Its own crown is narrower than a head: the head stops at its line. */ slim?: true;  behind?: (c: C) => string; over?: (c: C) => string }
const dot = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const line = (d: string, c: string, w = 3.2) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const fill = (d: string, c: string, edge = 0) => `<path d="${d}" fill="${c}"${edge ? ` stroke="${c}" stroke-width="${edge}" stroke-linejoin="round"` : ""}/>`;
const rect = (x: number, y: number, w: number, h: number, r: number, c: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const oval = (x: number, y: number, a: number, b: number, c: string, turn = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ""}/>`;
/** A thing's own colour, where the look has more than one; else the colour's light, middle or dark. */
const own = (c: C, natural: string, one: string) => (c.one ? one : natural);
const star = (x: number, y: number, r: number, c: string) => fill(Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; return `${i ? "L" : "M"}${(x + Math.cos(t) * q).toFixed(1)} ${(y + Math.sin(t) * q).toFixed(1)}`; }).join(" ") + " Z", c, 1);

export const TOPS: Record<string, Top> = {
  none: {},
  crop: { up: 11, hair: true, over: (c) => fill("M27 42 C25 20 36 11 50 11 C64 11 75 20 73 42 C70 33 65 30 50 30 C35 30 30 33 27 42 Z", c.hair) },
  part: { up: 9, hair: true, over: (c) => fill("M27 44 C22 20 34 9 52 9 C70 9 78 22 73 44 C71 33 66 30 58 30 C48 30 42 27 38 20 C38 30 30 32 27 44 Z", c.hair) },
  curls: { up: 9, hair: true, over: (c) => fill("M27 44 A8 8 0 0 1 23 32 A9 9 0 0 1 30 18 A10 10 0 0 1 46 11 A10 10 0 0 1 63 13 A9 9 0 0 1 75 24 A8 8 0 0 1 75 39 L73 44 C71 35 66 31 50 31 C34 31 29 35 27 44 Z", c.hair) },
  afro: { up: 2, hair: true, behind: (c) => fill("M50 2 C78 2 90 20 87 40 C85 56 74 62 66 62 L34 62 C26 62 15 56 13 40 C10 20 22 2 50 2 Z", c.hair), over: (c) => fill("M28 44 C28 34 36 29 50 29 C64 29 72 34 72 44 L76 44 C80 22 68 10 50 10 C32 10 20 22 24 44 Z", c.hair) },
  long: { up: 9, hair: true, behind: (c) => fill("M50 9 C74 9 80 26 80 44 L82 88 L18 88 L20 44 C20 26 26 9 50 9 Z", c.hair), over: (c) => fill("M28 46 C24 22 36 11 50 11 C64 11 76 22 72 46 C70 34 62 27 54 22 C48 32 34 34 28 46 Z", c.hair) },
  bob: { up: 9, hair: true, behind: (c) => fill("M50 9 C74 9 81 26 80 44 L80 66 L20 66 L20 44 C19 26 26 9 50 9 Z", c.hair), over: (c) => fill("M27 40 C26 20 36 11 50 11 C64 11 74 20 73 40 L73 36 L27 36 Z", c.hair) },
  bun: { up: -2, hair: true, behind: (c) => dot(50, 8, 10, c.hair), over: (c) => fill("M27 42 C25 21 36 12 50 12 C64 12 75 21 73 42 C69 31 62 27 50 27 C38 27 31 31 27 42 Z", c.hair) },
  spacebuns: { up: 5, hair: true, behind: (c) => dot(28, 16, 11, c.hair) + dot(72, 16, 11, c.hair), over: (c) => fill("M27 42 C25 21 36 12 50 12 C64 12 75 21 73 42 C70 33 60 30 50 22 C40 30 30 33 27 42 Z", c.hair) },
  pigtails: { up: 11, wide: 43, hair: true, behind: (c) => fill("M24 40 C10 36 6 52 9 66 C11 74 18 72 19 64 C20 56 22 50 28 48 Z M76 40 C90 36 94 52 91 66 C89 74 82 72 81 64 C80 56 78 50 72 48 Z", c.hair, 2) + dot(23.5, 43, 4, c.band) + dot(76.5, 43, 4, c.band), over: (c) => fill("M27 42 C25 20 36 11 50 11 C64 11 75 20 73 42 C71 32 62 30 50 20 C38 30 29 32 27 42 Z", c.hair) },
  mohawk: { up: -4, crown: true, hair: true, over: (c) => fill("M41 32 L39 13 L44 16 L43 3 L48 9 L50 -3 L53 9 L58 3 L57 16 L61 13 L59 32 Q50 27 41 32 Z", c.one ? c.hat : c.hair, 1.5) },
  spikes: { up: 1, hair: true, over: (c) => fill("M27 43 L18 33 L27 30 L20 17 L32 19 L32 6 L43 13 L51 2 L57 13 L69 6 L68 19 L80 18 L73 30 L82 34 L73 43 C71 34 66 32 60 33 L56 27 L50 34 L43 27 L39 34 C33 33 29 36 27 43 Z", c.hair, 1.5) },
  beehive: { up: -8, hair: true, over: (c) => fill("M27 42 C19 26 24 -8 50 -8 C76 -8 81 26 73 42 C69 32 62 28 50 28 C38 28 31 32 27 42 Z", c.hair) + line("M27 20 Q50 28 73 17 M31 7 Q50 14 69 5", c.one ? c.inner : "#ffffff55", 2.4) },
  sides: { up: 33, hair: true, over: (c) => fill("M28 38 C22 42 22 52 27 58 L31 54 C29 48 30 43 31 38 Z M72 38 C78 42 78 52 73 58 L69 54 C71 48 70 43 69 38 Z", c.hair) },
  cap: { up: 9, over: (c) => fill("M26 36 C25 17 36 9 50 9 C64 9 75 17 74 36 Z", c.hat) + fill("M26 32 L74 32 C84 32 92 35 95 40 L26 40 Z", c.band) },
  beanie: { up: 7, over: (c) => fill("M26 34 C25 14 37 7 50 7 C63 7 75 14 74 34 Z", c.hat) + rect(23, 28, 54, 11, 2, c.band) },
  tophat: { up: -3, slim: true, over: (c) => fill("M34 30 L32 -2 L68 -2 L66 30 Z", own(c, "#1d212c", c.ink), 2) + rect(32.6, 20, 34.8, 8, 0, c.band) + rect(19, 28, 62, 7, 3.5, own(c, "#1d212c", c.ink)) },
  cowboy: { up: 5, slim: true, wide: 40, over: (c) => fill("M32 33 C32 14 37 5 44 9 Q50 12.500 56 9 C63 5 68 14 68 33 Z", own(c, "#a9744a", c.hat)) + fill("M31.500 25 Q50 30 68.500 25 L69 32 L31 32 Z", own(c, "#6b4327", c.band)) + fill("M10 27 Q20 34 50 33 Q80 34 90 27 Q88 41 50 41 Q12 41 10 27 Z", own(c, "#a9744a", c.hat), 1.5) },
  party: { up: -17, crown: true, over: (c) => fill("M50 -12 L65.500 20 Q50 25.500 34.500 20 Z", c.band, 2) + dot(49, 1, 2.4, c.hat) + dot(44.5, 11, 2.4, c.hat) + dot(56, 9.5, 2.4, c.hat) + dot(51, 18, 2.4, c.hat) + dot(50, -12, 4.8, c.hat) },
  wizard: { up: -8, slim: true, over: (c) => fill("M27 32 Q41 20 45 4 Q49 -8 62 -5 Q55 1 60 12 Q64 24 73 32 Q50 40 27 32 Z", own(c, "#4a4fae", c.band), 1.5) + oval(50, 34, 34, 5.6, own(c, "#4a4fae", c.band)) + star(47, 22, 5, own(c, "#f6d25a", c.hat)) + star(58, 13, 2.8, own(c, "#f6d25a", c.hat)) },
  viking: { up: 2, wide: 41, over: (c) => fill("M29 28 C15 29 7 17 10 3 C16 12 23 15 32 16 Z M71 28 C85 29 93 17 90 3 C84 12 77 15 68 16 Z", own(c, "#f1ead6", c.hat), 1.5) + fill("M26 35 C26 16 37 8 50 8 C63 8 74 16 74 35 Z", own(c, "#8b95a6", c.band)) + rect(24, 30, 52, 8, 2, own(c, "#5c6577", c.inner)) + fill("M47 9 L53 9 L53 32 L47 32 Z", own(c, "#5c6577", c.inner)) },
  propeller: { up: -4, over: (c) => fill("M26 36 C25 17 36 10 50 10 C64 10 75 17 74 36 Z", own(c, "#e2574c", c.hat)) + fill("M41 11 Q38 22 39 36 L61 36 Q62 22 59 11 Q50 8.500 41 11 Z", own(c, "#f6c944", c.band)) + line("M50 10 L50 1", c.ink, 2.6) + oval(38, 0, 11, 3.4, own(c, "#5aa9e6", c.hat), 8) + oval(62, 0, 11, 3.4, own(c, "#5aa9e6", c.hat), -8) + dot(50, 0, 3, c.ink) },
  chef: { up: -10, slim: true, over: (c) => dot(33, 11, 12, c.hat) + dot(67, 11, 12, c.hat) + dot(50, 4, 14, c.hat) + rect(30, 9, 40, 27, 2, c.hat) + line("M42 17 L42 27 M50 15 L50 27 M58 17 L58 27", own(c, "#c9d0dc", c.band), 2) + rect(28, 29, 44, 8, 2, own(c, "#dde2ea", c.band)) },
  headphones: {},
  jester: { up: -8, slim: true, wide: 47, over: (c) => fill("M27 35 C27 20 20 9 5 14 C9 20 9 26 13 33 Z", c.band, 1.5) + fill("M73 35 C73 20 80 9 95 14 C91 20 91 26 87 33 Z", c.band, 1.5) + fill("M31 35 C30 18 38 4 52 -4 C56 8 71 18 69 35 Z", c.hat, 1.5) + rect(25, 30, 50, 8, 3, c.inner) + dot(6, 16, 4, own(c, "#f6d25a", c.hat)) + dot(94, 16, 4, own(c, "#f6d25a", c.hat)) + dot(52, -4, 4, own(c, "#f6d25a", c.band)) },
  flower: { up: 6, crown: true, over: (c) => [0, 1, 2, 3, 4, 5].map((i) => oval(64 + Math.cos((i * Math.PI) / 3) * 8.5, 20 + Math.sin((i * Math.PI) / 3) * 8.5, 6.2, 5, c.hat, i * 60)).join("") + dot(64, 20, 5.4, own(c, "#f6c944", c.band)) },
  sprout: { up: -11, crown: true, over: (c) => line("M50 18 Q51 8 49 -1", own(c, "#5aa66b", c.hat), 3.4) + fill("M49 2 C40 6 31 1 29 -7 C39 -10 48 -6 49 2 Z M50 0 C57 5 67 1 70 -7 C60 -12 51 -8 50 0 Z", own(c, "#7cc36a", c.hat), 1.5) },
  egg: { up: 5, crown: true, over: (c) => fill("M25 27 C18 16 32 8 42 12 C48 3 63 3 66 12 C78 11 84 22 75 29 C70 35 63 29 57 34 C50 39 44 31 38 33 C33 35 28 32 25 27 Z", c.hat, 2) + dot(51, 20, 8, own(c, "#f5b53a", c.band)) + line("M47 16.500 Q49 14.400 51.500 14.600", c.hat, 2) },
  duck: { up: -7, crown: true, over: (c) => fill("M31 9 Q34 14 40 12 C44 10 48 9 52 8 L66 8 C70 14 68 23 58 24 L42 24 C33 24 28 17 31 9 Z", own(c, "#f7cd45", c.hat), 1.5) + dot(59, 2, 8.5, own(c, "#f7cd45", c.hat)) + fill("M66 0 L75 2.500 L66 6 Z", own(c, "#ee8b33", c.band), 2) + dot(61, 0, 1.6, c.ink) + line("M43 15 Q49 20 55 15", own(c, "#d9a92a", c.band), 2) },
  halo: { up: -4, crown: true, over: (c) => `<ellipse cx="50" cy="4" rx="19" ry="5.500" fill="none" stroke="${own(c, "#f8dc7a", c.hat)}" stroke-width="4.200"/>` },
  horn: { up: -10, crown: true, over: (c) => fill("M43 22 L54 -9 L59 21 Q51 25 43 22 Z", own(c, "#f3e3f7", c.hat), 1.5) + line("M45.500 16 L58 13 M48.500 7 L56.500 4.500", own(c, "#c59ad8", c.band), 2.4) },
  mushroom: { up: -4, wide: 37, over: (c) => fill("M14 32 C12 8 32 -3 50 -3 C68 -3 88 8 86 32 Q50 43 14 32 Z", own(c, "#d8483f", c.band), 1.5) + dot(34, 14, 5.4, c.hat) + dot(56, 8, 6.4, c.hat) + dot(71, 22, 5, c.hat) + dot(49, 26, 4.4, c.hat) + dot(25, 27, 3.6, c.hat) },
  bow: { up: 2, crown: true, over: (c) => fill("M50 15 C44 4 33 2 28 6 C25 14 25 20 28 26 C34 29 45 26 50 15 Z M50 15 C56 4 67 2 72 6 C75 14 75 20 72 26 C66 29 55 26 50 15 Z", own(c, "#ee5f8d", c.hat), 1.5) + rect(44.5, 9, 11, 13, 4.5, own(c, "#c23c69", c.band)) },
  cone: { up: -15, crown: true, over: (c) => fill("M46.500 -14 L53.500 -14 L62.500 15 L37.500 15 Z", own(c, "#ee7a32", c.band), 2) + fill("M43.900 -5 L56.100 -5 L58.500 3 L41.500 3 Z", c.hat) + rect(30, 14, 40, 6.5, 2.4, own(c, "#ee7a32", c.band)) },
  raincloud: { up: -12, crown: true, over: (c) => dot(37, 4, 8.5, c.hat) + dot(50, -1, 11, c.hat) + dot(64, 4, 8, c.hat) + rect(29, 3, 43, 9.5, 4.7, c.hat) + line("M39 17 L37 23 M50 17 L48 23 M61 17 L59 23", own(c, "#6db6ec", c.hat), 2.6) },
  flame: { up: -11, crown: true, over: (c) => fill("M31 31 C22 18 33 12 32 0 C40 4 43 9 45 5 C48 0 46 -5 48 -10 C59 -5 61 4 60 9 C64 8 65 3 65 0 C76 10 78 22 69 31 Q50 25 31 31 Z", own(c, "#ef6b2e", c.band), 1.5) + fill("M40 29 C35 21 42 17 44 10 C49 14 50 17 53 12 C61 18 63 24 60 29 Q50 25.500 40 29 Z", own(c, "#fbc441", c.hat), 1) },
  antlers: { up: -8, crown: true, over: (c) => line("M40 20 Q34 10 22 -4 M34 9 L21 11 M29 3 L31 -7 M60 20 Q66 10 78 -4 M66 9 L79 11 M71 3 L69 -7", own(c, "#a9784c", c.hat), 4.4) },
  fin: { up: -4, crown: true, over: (c) => fill("M34 21 C40 5 50 -3 66 -3 C59 7 60 15 66 21 Q50 14 34 21 Z", own(c, "#7f8ea6", c.band), 1.5) },
};
export const TOP = Object.keys(TOPS);
/** Headphones, over any head: as wide as it is, and its ears' height. */
export const phones = (c: C, w: number, y: number, crown: number) => line(`M${50 - w - 0.5} ${y} C${50 - w * 1.06} ${crown - (y - crown) * 0.42} ${50 + w * 1.06} ${crown - (y - crown) * 0.42} ${50 + w + 0.5} ${y}`, own(c, "#1d212c", c.hat), 5.5) + rect(50 - w - 6, y - 11.5, 12.5, 23, 6, c.one ? c.band : c.hat) + rect(50 + w - 6.5, y - 11.5, 12.5, 23, 6, c.one ? c.band : c.hat);
/** Where hair stops on a forehead, on a person's own: everything over it is hair. */
const LINE: Record<string, string> = {
  crop: "M-40 -60 H140 V44 H73 C70 33 65 30 50 30 C35 30 30 33 27 44 H-40 Z",
  part: "M-40 -60 H140 V46 H73 C71 33 66 30 58 30 C48 30 42 27 38 20 C38 30 30 32 27 46 H-40 Z",
  long: "M-40 -60 H140 V50 H73 C70 34 62 27 54 21 C48 32 34 34 27 50 H-40 Z",
  bob: "M-40 -60 H140 V37 H-40 Z",
  middle: "M-40 -60 H140 V46 H73 C70 33 60 30 50 21 C40 30 30 33 27 46 H-40 Z",
};
const KIND: Record<string, [line: string, thick: number]> = { crop: ["crop", 4], part: ["part", 6], curls: ["crop", 4], afro: ["crop", 5], long: ["long", 6], bob: ["bob", 6], bun: ["crop", 4], spacebuns: ["middle", 4], pigtails: ["middle", 4], spikes: ["crop", 5], beehive: ["crop", 4] };
/** How big pigtails can be beside a head that wide. */
export const tails = (w: number) => Math.max(0.6, Math.min(1, (47 - w) / 17));
/** Hair on a head that isn't a person's: its own outline, a little thicker, down to the hair's line; and what stands up or hangs down from it. */
export function hairOn(kind: string, c: C, id: string, dome: string, line0: string, w: number, y: number, crown: number, stood: (x: string) => string): { behind: string; over: string } | null {
  const [cut, thick] = KIND[kind] ?? [];
  if (!cut) return null;
  const clip = `<clipPath id="${id}"><path d="${LINE[cut]}" transform="${line0}"/></clipPath>`, on = (x: string) => `${clip}<g clip-path="url(#${id})">${x}</g>`;
  const shell = `<path d="${dome}" fill="${c.hair}" stroke="${c.hair}" stroke-width="${thick}" stroke-linejoin="round"/>`;
  const beads = kind === "curls" ? `<path d="${dome}" fill="none" stroke="${c.hair}" stroke-width="15" stroke-linecap="round" stroke-dasharray=".1 9.800"/>` : "";
  const fall = (to: number, out: number) => fill(`M${50 - w - out} ${to} L${50 - w - out + 2} ${y - 6} C${50 - w - out + 2} ${crown - 2} ${50 - w * 0.55} ${crown - 6} 50 ${crown - 6} C${50 + w * 0.55} ${crown - 6} ${50 + w + out - 2} ${crown - 2} ${50 + w + out - 2} ${y - 6} L${50 + w + out} ${to} Z`, c.hair, 2);
  const t = tails(w), tail = (s: 1 | -1) => `<g transform="translate(${50 + s * (w + 0.5)} ${y - 7}) scale(${(s * t).toFixed(2)} ${t.toFixed(2)})">${fill("M0 -2 c12 -4 17 10 14 24 c-2 8 -10 7 -11 -1 c-.5 -7 -1 -11 -4 -13 Z", c.hair, 2)}${dot(0.5, 1, 4, c.band)}</g>`;
  // (An afro's round, and stops about the ears.)
  const ball = (W: number, a: number, b: number) => { const m = a + (b - a) * 0.6; return fill(`M50 ${a} C${50 + W * 0.74} ${a} ${50 + W * 1.05} ${a + (m - a) * 0.5} ${50 + W} ${m} C${50 + W * 0.95} ${b - 5} ${50 + W * 0.7} ${b} ${50 + W * 0.45} ${b} L${50 - W * 0.45} ${b} C${50 - W * 0.7} ${b} ${50 - W * 0.95} ${b - 5} ${50 - W} ${m} C${50 - W * 1.05} ${a + (m - a) * 0.5} ${50 - W * 0.74} ${a} 50 ${a} Z`, c.hair); };
  const behind = kind === "afro" ? ball(w + 11, crown - 11, Math.min(y + 12, 74))
    : kind === "long" ? fall(88, 7) : kind === "bob" ? fall(Math.min(y + 18, 74), 6) : kind === "bun" ? dot(50, crown - 8, 9.5, c.hair) : kind === "spacebuns" ? dot(50 - w * 0.78, crown + 1.5, 10.5, c.hair) + dot(50 + w * 0.78, crown + 1.5, 10.5, c.hair) : kind === "pigtails" ? tail(-1) + tail(1) : "";
  return { behind, over: on(shell + beads) + (kind === "spikes" || kind === "beehive" ? stood(TOPS[kind].over!(c)) : "") };
}
