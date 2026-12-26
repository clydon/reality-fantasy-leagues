// Who a face can be (the user, 2026-12-25: "they should be whimsical"; "funny, normal"): people first, then whoever and whatever. Flat shapes in a box of a hundred.
// Each says where a hat sits on it, how far apart its eyes are, and where its mouth goes, so any top, eyes or mouth fits any of them.

export interface Inks { ground: string; face: string; ink: string; hair: string; hat: string; band: string; body: string; white: string; red: string; muzzle: string; inner: string; lens: string; glint: string }
export interface BaseShape {
  /** Under the head: shoulders and a neck, or nothing (it floats, or stands by itself). */
  body?: boolean;
  /** Behind the hat, over the hat, whatever the head's made of. */
  draw: (c: Inks, topped: boolean) => string;
  /** What its eyes stand in, where they stand up over its head and its hat (a frog). */
  sockets?: (c: Inks) => string;
  /** The hat's line on it: how high, how wide beside a person's head, and how flat. */
  hat: [number, number, number?];
  /** Where hair stops on it, where that isn't the hat's line: a hat sits on top of a flat head, hair comes down its front. */
  brow?: [number, number, number];
  /** The top of its head, where something can sit or stand: how high, and how big it can be. */
  crown: [number, number];
  /** Half its width, and how high its ears would be: headphones, the arms of glasses, a patch's strap. */
  side: [number, number];
  /** Its head's outline, for hair that hugs it. A person's hair is drawn by hand, and one with ears has it between them. */
  dome?: string;
  /** That outline is its chin too, so a beard follows it. */
  jaw?: true;
  /** A person's own face, so a beard follows it. */
  chin?: string;
  /** A round head: under a hat with a narrow crown, what's over the hat's line is inside it. */
  round?: true;
  /** What doesn't work on it. */
  no?: string[];
  /** A single eye: how much higher it sits, clear of a nose. */
  single?: number;
  /** The eyes: half the way between them, how high, how big, and half the head's width there where it isn't its ears'. */
  eyes: [number, number, number?, number?];
  /** The mouth: how high, how big. */
  mouth: [number, number];
}
const P = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}"${more}/>`;
const O = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const L = (d: string, c: string, w = 3) => `<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const R = (x: number, y: number, w: number, h: number, r: number, fill: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const ears = (c: Inks) => O(27.5, 53, 5.5, c.face) + O(72.5, 53, 5.5, c.face);
const nose = (c: Inks) => `<ellipse cx="50" cy="65" rx="13.500" ry="11" fill="${c.muzzle}"/>${P("M45.500 57 L54.500 57 L50 62 Z", c.ink, ` stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"`)}`;
/** Fur: a round with a ragged edge. */
const fur = (cx: number, cy: number, a: number, b: number, n: number) => Array.from({ length: n * 2 }, (_, i) => { const t = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? a : b; return `${i ? "L" : "M"}${(cx + Math.cos(t) * r).toFixed(1)} ${(cy + Math.sin(t) * r * 0.96).toFixed(1)}`; }).join(" ") + " Z";

const ring = (x: number, y: number, a: number, b = a) => `M${x - a} ${y} A${a} ${b} 0 0 1 ${x + a} ${y} A${a} ${b} 0 0 1 ${x - a} ${y} Z`;
const D = {
  alien: "M18 40 C18 20 32 11 50 11 C68 11 82 20 82 40 C82 62 62 84 50 84 C38 84 18 62 18 40 Z",
  ghost: "M24 87 L24 42 C24 22 35 11 50 11 C65 11 76 22 76 42 L76 87 Z",
  skull: "M23 44 C23 21 35 11 50 11 C65 11 77 21 77 44 C77 54 73 60 69 64 L69 78 C69 82 67 84 63 84 L37 84 C33 84 31 82 31 78 L31 64 C27 60 23 54 23 44 Z",
  pumpkin: ring(50, 56, 37, 28),
  tv: "M24 24 L76 24 Q85 24 85 33 L85 73 Q85 82 76 82 L24 82 Q15 82 15 73 L15 33 Q15 24 24 24 Z",
  toast: "M21 42 C11 36 14 15 32 15 L68 15 C86 15 89 36 79 42 L79 78 Q79 83 74 83 L26 83 Q21 83 21 78 Z",
  cactus: "M32 100 L32 32 C32 18 39 11 50 11 C61 11 68 18 68 32 L68 100 Z",
  popcorn: "M21 44 C17 34 23 25 32 25 C32 17 41 15 44 17 C47 12 53 12 56 17 C59 15 68 17 68 25 C77 25 83 34 79 44 Z",
  octopus: "M21 48 C21 24 33 10 50 10 C67 10 79 24 79 48 C79 64 68 74 50 74 C32 74 21 64 21 48 Z",
  pizza: "M15 30 C13 18 32 13 50 13 C68 13 87 18 85 30 C85 34 80 35 77 32 L23 32 C20 35 15 34 15 30 Z",
  monster: fur(50, 52, 31, 37, 20),
  donut: ring(50, 48, 35),
};
const E = {
  snowman: ring(50, 52, 33), egg: "M50 10 C68 10 80 38 80 58 C80 77 67 88 50 88 C33 88 20 77 20 58 C20 38 32 10 50 10 Z", burger: "M16 45 C16 23 32 14 50 14 C68 14 84 23 84 45 Z",
  avocado: "M50 10 C62 10 66 26 74 42 C84 60 76 89 50 89 C24 89 16 60 26 42 C34 26 38 10 50 10 Z", pineapple: ring(50, 60, 28, 30), icecream: ring(50, 38, 27, 26), mug: "M24 27 L76 27 L76 78 Q76 85 69 85 L31 85 Q24 85 24 78 Z",
  planet: ring(50, 50, 28), football: "M50 7 C73 20 81 38 81 52 C81 67 73 83 50 95 C27 83 19 67 19 52 C19 38 27 20 50 7 Z", bag: "M25 20 L31 15 L37 20 L43.500 14 L50 19 L56.500 14 L63 20 L69 15 L75 20 L77 84 L23 84 Z",
  mummy: "M28 42 C28 24 37 17 50 17 C63 17 72 24 72 42 L72 58 C72 74 62 83 50 83 C38 83 28 74 28 58 Z", astronaut: ring(50, 47, 36), dino: "M28 34 C28 22 38 16 50 16 C62 16 72 22 72 34 L77 57 C78 73 66 82 50 82 C34 82 22 73 23 57 Z",
  shark: "M50 16 C70 16 81 32 81 54 C81 76 68 88 50 88 C32 88 19 76 19 54 C19 32 30 16 50 16 Z",
};
const CHIN = {
  woman: "M29 42 C29 24 38 17 50 17 C62 17 71 24 71 42 C71 66 62 83 50 83 C38 83 29 66 29 42 Z",
  man: "M28 42 C28 24 37 17 50 17 C63 17 72 24 72 42 L72 58 C72 74 62 83 50 83 C38 83 28 74 28 58 Z",
  older: "M28 42 C28 24 37 17 50 17 C63 17 72 24 72 42 L72 60 C72 75 62 84 50 84 C38 84 28 75 28 60 Z",
  round: "M25 48 C25 28 35 18 50 18 C65 18 75 28 75 48 C75 70 65 83 50 83 C35 83 25 70 25 48 Z",
  square: "M27 40 C27 24 36 17 50 17 C64 17 73 24 73 40 L73 63 C73 75 67 83 58 83 L42 83 C33 83 27 75 27 63 Z",
  long: "M30 40 C30 21 38 12.500 50 12.500 C62 12.500 70 21 70 40 L70 63 C70 78 61 87 50 87 C39 87 30 78 30 63 Z",
};
const two = (f: (side: -1 | 1) => string) => f(-1) + f(1);
/** The same shape on the other side. */
const flip = (x: string) => `<g transform="translate(100 0) scale(-1 1)">${x}</g>`;
/** With ears of its own, what goes round a head or hangs from it has nowhere to go. */
const EARED = ["long", "bob", "afro", "spacebuns", "pigtails", "wavy", "bangs", "shoulder", "ponytail", "braids", "mullet", "locs", "ringlets", "helmet", "trapper"];
/** Hair that sits between two ears, and has nowhere to sit where there's no room between them. */
const BETWEEN = ["crop", "part", "curls", "bun", "beehive", "pixie", "buzz", "slick", "quiff", "bowl", "widow", "hightop"];

export const SHAPES: Record<string, BaseShape> = {
  woman: { chin: CHIN.woman, round: true, crown: [17, 1], side: [22.5, 53], body: true, hat: [33, 1], eyes: [10, 50], mouth: [68, 1], draw: (c) => ears(c) + P(CHIN.woman, c.face) },
  man: { chin: CHIN.man, round: true, crown: [17, 1], side: [22.5, 53], body: true, hat: [33, 1], eyes: [10, 50], mouth: [68, 1], draw: (c) => ears(c) + P(CHIN.man, c.face) },
  older: { chin: CHIN.older, round: true, crown: [17, 1], side: [22.5, 53], body: true, hat: [33, 1], eyes: [10, 50], mouth: [68, 1], draw: (c) => ears(c) + P(CHIN.older, c.face) + L("M41 33 L59 33 M43 28 L57 28", c.inner, 2.2) },
  alien: { round: true, crown: [11, 1.05], side: [31.5, 44], jaw: true, dome: D.alien, body: true, hat: [28, 1.3], eyes: [13, 49, 1.1], mouth: [69, 0.85], draw: (c) => P("M18 40 C18 20 32 11 50 11 C68 11 82 20 82 40 C82 62 62 84 50 84 C38 84 18 62 18 40 Z", c.face) },
  cat: { crown: [24, 0.82], side: [29.5, 50], single: -7, no: EARED, body: true, hat: [31, 0.72, 0.82], eyes: [11, 48], mouth: [69, 0.7], draw: (c) => P("M22 14 L40 24 L60 24 L78 14 L79 46 C79 68 66 80 50 80 C34 80 21 68 21 46 Z", c.face, ` stroke="${c.face}" stroke-width="4" stroke-linejoin="round"`) + nose(c) + L("M27 61 L17 59 M27 66 L18 68 M73 61 L83 59 M73 66 L82 68", c.ink, 1.8) },
  bear: { crown: [20.5, 0.9], side: [30, 50], single: -7, no: EARED, body: true, hat: [32, 0.84, 0.82], eyes: [11, 48], mouth: [69, 0.7], draw: (c) => [27, 73].map((x) => O(x, 26, 11, c.face) + O(x, 26, 5, c.inner)).join("") + P("M50 20 C72 20 80 34 80 50 C80 68 66 80 50 80 C34 80 20 68 20 50 C20 34 28 20 50 20 Z", c.face) + nose(c) },
  frog: { crown: [32, 0.95], side: [36, 58], no: [...EARED, ...BETWEEN, "spikes", "headband"], body: true, hat: [21, 1.2, 0.95], eyes: [18, 34, 1.05, 31], mouth: [66, 1.3], sockets: (c) => O(32, 35, 13.5, c.face) + O(68, 35, 13.5, c.face), draw: (c) => `<ellipse cx="50" cy="59" rx="36" ry="24" fill="${c.face}"/>` + O(46.5, 53, 1.5, c.inner) + O(53.5, 53, 1.5, c.inner) },
  ghost: { round: true, crown: [11, 1], side: [26, 46], dome: D.ghost, hat: [29, 1.09], eyes: [10, 45], mouth: [61, 1], draw: (c) => P("M24 87 L24 42 C24 22 35 11 50 11 C65 11 76 22 76 42 L76 87 L67.500 79 L59 87 L50 79 L41 87 L32.500 79 Z", c.face, ` stroke="${c.face}" stroke-width="3" stroke-linejoin="round"`) },
  skull: { round: true, crown: [11, 1], side: [27, 46], jaw: true, dome: D.skull, body: true, hat: [30, 1.12], eyes: [11.5, 48], mouth: [72, 0.72], draw: (c) => P("M23 44 C23 21 35 11 50 11 C65 11 77 21 77 44 C77 54 73 60 69 64 L69 78 C69 82 67 84 63 84 L37 84 C33 84 31 82 31 78 L31 64 C27 60 23 54 23 44 Z", c.face) + O(38.5, 48, 9, c.inner) + O(61.5, 48, 9, c.inner) + P("M50 57 L53.500 63 L46.500 63 Z", c.inner, ` stroke="${c.inner}" stroke-width="1.500" stroke-linejoin="round"`) },
  pumpkin: { round: true, crown: [29, 1], side: [37, 56], jaw: true, dome: D.pumpkin, body: true, hat: [34, 1.06], eyes: [12.5, 52, 1.05], mouth: [69, 1.05], draw: (c, topped) => (topped ? "" : L("M50 32 C49 25 50 21 56 17", c.band, 7)) + `<ellipse cx="50" cy="56" rx="37" ry="28" fill="${c.face}"/>` + L("M50 29 L50 41 M37 31 C29 42 28 68 36 81 M63 31 C71 42 72 68 64 81", c.inner, 2.2) },
  tv: { brow: [36, 1.2, 0.6], crown: [25, 1], side: [35, 52], dome: D.tv, body: true, hat: [25.5, 1.18], eyes: [10, 46], mouth: [60, 0.8], draw: (c, topped) => (topped ? "" : L("M50 26 L35 9 M50 26 L65 9", c.ink, 3) + O(35, 9, 3.6, c.hat) + O(65, 9, 3.6, c.hat)) + R(15, 24, 70, 58, 9, c.face) + R(23, 31, 54, 38, 7, c.muzzle) + O(30, 75.5, 2.8, c.ink) + O(39, 75.5, 2.8, c.ink) + L("M54 75.500 L74 75.500", c.inner, 3) },
  toast: { brow: [31, 1.26, 0.86], crown: [15.5, 1], side: [30, 54], dome: D.toast, body: true, hat: [19, 1.18], eyes: [11, 49], mouth: [65, 0.95], draw: (c) => P("M21 42 C11 36 14 15 32 15 L68 15 C86 15 89 36 79 42 L79 78 Q79 83 74 83 L26 83 Q21 83 21 78 Z", c.inner) + P("M26.500 40 C17 33 21 20.500 33 20.500 L67 20.500 C79 20.500 83 33 73.500 40 L73.500 75 Q73.500 77.500 71 77.500 L29 77.500 Q26.500 77.500 26.500 75 Z", c.face) },
  cactus: { round: true, crown: [11, 0.86], side: [18, 42], dome: D.cactus, no: ["long", "pigtails", "wavy", "shoulder", "ponytail", "braids", "ringlets", "mullet", "locs", "bangs"], hat: [27, 0.85], eyes: [8, 45, 0.92], mouth: [60, 0.76], draw: (c) => L("M35 66 L24 66 Q18 66 18 60 L18 47 M65 57 L76 57 Q82 57 82 51 L82 37", c.face, 12) + P("M32 100 L32 32 C32 18 39 11 50 11 C61 11 68 18 68 32 L68 100 Z", c.face) + L("M41 18 L41 27 M59 18 L59 27 M41 72 L41 96 M50 74 L50 96 M59 72 L59 96", c.inner, 2.2) },
  popcorn: { brow: [30, 1.08, 0.95], crown: [13.5, 1], side: [27, 54], dome: D.popcorn, hat: [23.5, 1.02], eyes: [9.5, 60, 0.95], mouth: [74, 0.8], draw: (c) => [[32, 36, 10], [68, 36, 10], [41, 27, 10], [59, 27, 10], [50, 22, 9], [50, 36, 12]].map(([x, y, r]) => O(x, y, r, c.band)).join("") + L("M38 28 Q42 24 45 29 M56 25 Q60 23 61 28 M30 37 Q34 33 37 38 M62 37 Q66 34 69 39", c.face, 2) + P("M22 42 L78 42 L70 94 L30 94 Z", c.face, ` stroke="${c.face}" stroke-width="3" stroke-linejoin="round"`) + P("M22 42 L31 42 L35 94 L30 94 Z M69 42 L78 42 L70 94 L65 94 Z", c.inner) },
  octopus: { round: true, crown: [10, 1], side: [29, 46], jaw: true, dome: D.octopus, hat: [28, 1.14], eyes: [11, 47, 1.05], mouth: [63, 0.85], draw: (c) => L("M27 62 Q24 78 14 82 M38 68 Q38 82 31 92 M50 70 L50 94 M62 68 Q62 82 69 92 M73 62 Q76 78 86 82", c.face, 10) + P("M21 48 C21 24 33 10 50 10 C67 10 79 24 79 48 C79 64 68 74 50 74 C32 74 21 64 21 48 Z", c.face) },
  pizza: { brow: [28.5, 1.3, 0.76], crown: [14, 1.1], side: [34, 31], dome: D.pizza, body: true, hat: [19.5, 1.2], eyes: [10.5, 42, 1, 25.5], mouth: [57, 0.78], draw: (c) => P("M20 30 L80 30 L53 84 Q50 89 47 84 Z", c.face, ` stroke="${c.face}" stroke-width="4" stroke-linejoin="round"`) + O(69, 36, 5, c.inner) + O(31.500, 36.500, 4.500, c.inner) + O(50, 73, 4.500, c.inner) + P("M15 30 C13 18 32 13 50 13 C68 13 87 18 85 30 C85 34 80 35 77 32 C68 26 32 26 23 32 C20 35 15 34 15 30 Z", c.muzzle) },
  monster: { round: true, crown: [18, 1], side: [34, 52], jaw: true, dome: D.monster, hat: [31, 1.24], body: true, eyes: [11, 48, 1.05], mouth: [66, 1], draw: (c) => P("M30 30 C22 24 21 14 25 8 C29 16 36 19 41 21 Z M70 30 C78 24 79 14 75 8 C71 16 64 19 59 21 Z", c.band) + P(fur(50, 52, 31, 37, 20), c.face, ` stroke="${c.face}" stroke-width="2" stroke-linejoin="round"`) },
  donut: { round: true, crown: [13, 1], side: [35, 48], single: -5, dome: D.donut, body: true, hat: [27, 1.3], eyes: [14, 40], mouth: [67, 0.8], draw: (c) => O(50, 48, 35, c.inner) + P("M50 16 C70 16 82 30 81 48 C81 56 77 58 75 64 C72 72 66 68 62 73 C57 79 52 74 46 77 C39 80 36 73 31 71 C24 69 25 61 21 56 C18 51 18 47 19 43 C21 27 33 16 50 16 Z", c.face) + O(50, 51, 7, c.ground) + [[28, 34, 20], [38, 24, -40], [62, 25, 35], [73, 36, -20], [70, 56, 60], [29, 58, -50], [50, 30, 0]].map(([x, y, t]) => `<rect x="${x - 3.6}" y="${y - 1.3}" width="7.200" height="2.600" rx="1.300" fill="${c.hat}" transform="rotate(${t} ${x} ${y})"/>`).join("") },
  // ---- people, again
  round: { chin: CHIN.round, round: true, crown: [18, 1.05], side: [25.5, 53], body: true, hat: [33, 1.1, 1], eyes: [11, 50], mouth: [68, 1.05], draw: (c) => two((k) => O(50 + k * 25.5, 53, 5.5, c.face)) + P(CHIN.round, c.face) },
  square: { chin: CHIN.square, round: true, crown: [17, 1], side: [23.5, 53], body: true, hat: [33, 1.05, 1], eyes: [11, 50], mouth: [69, 1.05], draw: (c) => two((k) => O(50 + k * 23.5, 53, 5.5, c.face)) + P(CHIN.square, c.face) },
  long: { chin: CHIN.long, round: true, crown: [12.5, 0.95], side: [20.5, 52], body: true, hat: [29, 0.93, 1], eyes: [9, 48], mouth: [70, 0.92], draw: (c) => two((k) => O(50 + k * 20.5, 52, 5.2, c.face)) + P(CHIN.long, c.face) },
  freckles: { chin: CHIN.woman, round: true, crown: [17, 1], side: [22.5, 53], body: true, hat: [33, 1], eyes: [10, 50], mouth: [69, 0.95], draw: (c) => SHAPES.woman.draw(c, false) + two((k) => [[8, 58.5], [13, 60], [16.5, 57], [11, 63]].map(([x, y]) => O(50 + k * x, y, 1.25, c.inner)).join("")) },
  // ---- animals, again
  dog: { crown: [21, 0.92], side: [26, 50], single: -7, no: EARED, body: true, hat: [31, 0.92, 0.85], eyes: [10.5, 47], mouth: [70, 0.72], draw: (c) => P("M28 40 C28 27 37 21 50 21 C63 21 72 27 72 40 L75 57 C75 73 64 81 50 81 C36 81 25 73 25 57 Z", c.face) + two((k) => (k < 0 ? P("M33 23 C20 17 9 28 10 48 C11 61 21 65 26 55 C30 46 30 35 35 28 Z", c.inner) : flip(P("M33 23 C20 17 9 28 10 48 C11 61 21 65 26 55 C30 46 30 35 35 28 Z", c.inner)))) + `<ellipse cx="50" cy="65" rx="15" ry="12" fill="${c.muzzle}"/><ellipse cx="50" cy="57.500" rx="6" ry="4.200" fill="${c.ink}"/>` },
  rabbit: { crown: [36, 0.8], side: [25.5, 60], single: -5, no: [...EARED, ...BETWEEN, "headband"], body: true, hat: [43, 0.72, 0.78], eyes: [10.5, 54], mouth: [72, 0.68], draw: (c) => two((k) => `<g transform="rotate(${k * 9} ${50 + k * 12} 40)"><ellipse cx="${50 + k * 12}" cy="24" rx="7.800" ry="19.500" fill="${c.face}"/><ellipse cx="${50 + k * 12}" cy="25" rx="3.600" ry="13" fill="${c.inner}"/></g>`) + P("M50 34 C66 34 75.500 44 75.500 58 C75.500 73 64 82 50 82 C36 82 24.500 73 24.500 58 C24.500 44 34 34 50 34 Z", c.face) + P("M46.500 62 L53.500 62 L50 65.800 Z", c.ink, ` stroke="${c.ink}" stroke-width="2" stroke-linejoin="round"`) },
  fox: { crown: [30, 0.8], side: [30, 46], single: -6, no: [...EARED, "bowl"], body: true, hat: [36, 0.72, 0.8], eyes: [11.5, 48], mouth: [73.5, 0.56], draw: (c) => P("M17 16 L38 30 L62 30 L83 16 L81 50 C77 66 60 82 50 84 C40 82 23 66 19 50 Z", c.face, ` stroke="${c.face}" stroke-width="4" stroke-linejoin="round"`) + P("M22 23 L31 29 L24 38 Z M78 23 L69 29 L76 38 Z", c.inner) + P("M19 52 C32 50 42 57 50 68 C58 57 68 50 81 52 C76 67 60 82 50 84 C40 82 24 67 19 52 Z", c.muzzle) + `<ellipse cx="50" cy="66" rx="4.600" ry="3.400" fill="${c.ink}"/>` },
  panda: { crown: [20.5, 0.9], side: [30, 50], single: -7, no: EARED, body: true, hat: [32, 0.84, 0.82], eyes: [11.5, 48], mouth: [69, 0.7], draw: (c) => two((k) => O(50 + k * 23, 26, 11.5, c.inner)) + P("M50 20 C72 20 80 34 80 50 C80 68 66 80 50 80 C34 80 20 68 20 50 C20 34 28 20 50 20 Z", c.face) + two((k) => `<ellipse cx="${50 + k * 12.500}" cy="49.500" rx="9" ry="11.500" fill="${c.inner}" transform="rotate(${k * -24} ${50 + k * 12.5} 49.500)"/>`) + nose(c) },
  pig: { crown: [22, 0.88], side: [30, 50], single: -6, no: EARED, body: true, hat: [33, 0.84, 0.82], eyes: [12.5, 45], mouth: [75, 0.62], draw: (c) => P("M50 22 C70 22 80 36 80 52 C80 70 66 81 50 81 C34 81 20 70 20 52 C20 36 30 22 50 22 Z", c.face) + two((k) => (k < 0 ? P("M25 37 C18 30 17 19 21 14 C28 14 38 19 41 25 Z", c.inner) : flip(P("M25 37 C18 30 17 19 21 14 C28 14 38 19 41 25 Z", c.inner)))) + `<ellipse cx="50" cy="61" rx="13" ry="9" fill="${c.muzzle}"/>` + O(45.5, 61, 2.2, c.ink) + O(54.5, 61, 2.2, c.ink) },
  owl: { crown: [15, 0.9], side: [32, 52], no: EARED, hat: [27, 0.92, 0.85], eyes: [13.5, 46, 1.05], mouth: [73, 0.72], single: -4, draw: (c) => P("M24 30 L17 6 L42 17 Z M76 30 L83 6 L58 17 Z", c.face, ` stroke="${c.face}" stroke-width="3" stroke-linejoin="round"`) + P("M50 14 C72 14 82 30 82 54 C82 78 68 90 50 90 C32 90 18 78 18 54 C18 30 28 14 50 14 Z", c.face) + O(36.5, 46, 14.5, c.muzzle) + O(63.5, 46, 14.5, c.muzzle) + P("M45 56 L55 56 L50 65 Z", c.ink, ` stroke="${c.ink}" stroke-width="2.500" stroke-linejoin="round"`) },
  shark: { round: true, crown: [16.5, 0.95], side: [30.5, 54], jaw: true, dome: E.shark, hat: [33, 1.2], eyes: [15, 45], mouth: [70, 1.15], single: -2, draw: (c, topped) => (topped ? "" : P("M35 23 C41 14 48 7.500 59 4.500 C58 11 59.500 17 64 23 Z", c.face, ` stroke="${c.face}" stroke-width="2" stroke-linejoin="round"`)) + two((k) => (k < 0 ? P("M22 60 C13 62 7 70 6 81 C13 80 21 78 27 73 Z", c.inner, ` stroke="${c.inner}" stroke-width="2" stroke-linejoin="round"`) : flip(P("M22 60 C13 62 7 70 6 81 C13 80 21 78 27 73 Z", c.inner, ` stroke="${c.inner}" stroke-width="2" stroke-linejoin="round"`)))) + P(E.shark, c.face) + P("M20 60 C26 52 36 58 50 58 C64 58 74 52 80 60 C79 78 67 88 50 88 C33 88 21 78 20 60 Z", c.muzzle) + L("M23.500 41 L29 44 M22 47.500 L27.500 50.500 M76.500 41 L71 44 M78 47.500 L72.500 50.500", c.inner, 2.4) },
  dino: { crown: [16.5, 1], side: [25, 48], jaw: true, dome: E.dino, body: true, round: true, hat: [29, 1.02], eyes: [13, 41], mouth: [67, 1.2], single: -3, draw: (c, topped) => [-78, -52, -26, 0, 26, 52, 78].filter((t) => !topped || Math.abs(t) > 40).map((t) => `<g transform="rotate(${t} 50 46)">${P("M42.500 19 L50 4 L57.500 19 Z", c.band, ` stroke="${c.band}" stroke-width="2" stroke-linejoin="round"`)}</g>`).join("") + P(E.dino, c.face) + O(44.5, 54, 2.1, c.inner) + O(55.5, 54, 2.1, c.inner) },
  // ---- things, again
  snowman: { crown: [19.5, 1], side: [33, 52], jaw: true, dome: E.snowman, round: true, hat: [30, 1.24], eyes: [11.5, 45], mouth: [72, 0.9], single: -5, draw: (c) => `<ellipse cx="50" cy="106" rx="43" ry="24" fill="${c.face}"/>` + O(50, 52, 33, c.face) + P("M22 78 C34 88 66 88 78 78 L80 86 C66 96 34 96 20 86 Z M62 88 L72 86 L75 102 L65 103 Z", c.band) + P("M48 55 L74 61.500 L48 64 Z", c.hat, ` stroke="${c.hat}" stroke-width="2.600" stroke-linejoin="round"`) + L("M53 59 L56.500 58.600 M58 62 L61 61.600", c.band, 1.6) },
  egg: { crown: [11, 0.85], side: [29, 54], jaw: true, dome: E.egg, round: true, hat: [31, 1.1], eyes: [11, 51], mouth: [68, 1], draw: (c, topped) => P(E.egg, c.face) + (topped ? "" : L("M33 27 L39 32 L43 25 L49 33 L54 26 L59 32 L66 26", c.inner, 2.4)) },
  burger: { no: ["helmet", "trapper"], brow: [21.5, 1.32, 0.42], crown: [15, 1], side: [34, 36], dome: E.burger, body: true, hat: [19, 1.12], eyes: [12, 33], mouth: [71, 0.72], single: 2, draw: (c) => P("M17 58 L83 58 L83 70 Q83 83 70 83 L30 83 Q17 83 17 70 Z", c.face) + R(15, 51, 70, 11, 5.5, c.ink) + P("M20 50 L80 50 L70 58 L60 52.500 L50 60 L40 52.500 L30 58 Z", c.hat) + P("M13 47 Q18 53 24 48 Q30 54 37 48 Q43 54 50 48 Q57 54 63 48 Q70 54 76 48 Q82 53 87 47 L86 42 L14 42 Z", c.band) + P(E.burger, c.face) + [[33, 23, -24], [44, 19, 12], [57, 19, -12], [68, 24, 24], [50, 24, 0]].map(([x, y, t]) => `<ellipse cx="${x}" cy="${y}" rx="2.400" ry="1.400" fill="${c.hat}" transform="rotate(${t} ${x} ${y})"/>`).join("") },
  avocado: { crown: [11, 0.74], side: [22, 42], dome: E.avocado, round: true, hat: [28, 0.8], eyes: [9, 41], mouth: [54.5, 0.74], draw: (c) => P(E.avocado, c.inner) + `<g transform="translate(50 50) scale(.860) translate(-50 -49)">${P(E.avocado, c.face)}</g>` + O(50, 73, 11.5, c.inner) + L("M44 70 Q45.500 66 49 65", c.band, 2) },
  pineapple: { crown: [30, 0.95], side: [27.5, 60], jaw: true, dome: E.pineapple, round: true, hat: [41, 1.06], eyes: [10.5, 57], mouth: [73, 0.9], draw: (c, topped) => (topped ? "" : P("M50 34 C40 31 32.500 22 31 12.500 C37 14.500 41 18 44 22.500 C43 15.500 46 9.500 50 5 C54 9.500 57 15.500 56 22.500 C59 18 63 14.500 69 12.500 C67.500 22 60 31 50 34 Z", c.band, ` stroke="${c.band}" stroke-width="1.500" stroke-linejoin="round"`)) + `<ellipse cx="50" cy="60" rx="28" ry="30" fill="${c.face}"/>` + L("M31 41 L41 33 M25 52 L33 45 M69 41 L59 33 M75 52 L67 45 M24 69 L31 78 M37 88 L31 80 M76 69 L69 78 M63 88 L69 80 M44 32 L38 40 M56 32 L62 40", c.inner, 2) },
  icecream: { crown: [12.5, 0.9], side: [26.5, 40], dome: E.icecream, round: true, hat: [25, 1.06], eyes: [10, 38], mouth: [52, 0.78], single: -2, draw: (c) => P("M30 58 L70 58 L52 101 Q50 104 48 101 Z", c.inner, ` stroke="${c.inner}" stroke-width="3" stroke-linejoin="round"`) + L("M38 60 L57 88 M50 60 L62 78 M62 60 L43 88 M50 60 L38 78", c.face, 1.8) + P("M23 40 C22 22 34 12 50 12 C66 12 78 22 77 40 C81 46 80 56 74 60 C70 63 67 59 65 60 C61 67 55 65 53 61 C50 58 47 61 45 66 C41 69 37 66 36 61 C32 58 29 63 25 60 C20 55 19 46 23 40 Z", c.face) },
  mug: { brow: [36, 1.12, 0.6], crown: [24, 1], side: [26, 54], dome: E.mug, hat: [27.5, 1.06], eyes: [10.5, 50], mouth: [67, 0.92], draw: (c, topped) => (topped ? "" : L("M42 20 Q37.500 15.500 42 11.500 Q46 8 42 4 M58 20 Q53.500 15.500 58 11.500 Q62 8 58 4", c.hat, 3)) + `<path d="M75 38 C96 34 97 70 75 68" fill="none" stroke="${c.inner}" stroke-width="7"/>` + P(E.mug, c.face) + `<ellipse cx="50" cy="28" rx="26" ry="6" fill="${c.muzzle}"/><ellipse cx="50" cy="28.500" rx="21.500" ry="4" fill="${c.ink}"/>` },
  planet: { crown: [22.5, 0.95], side: [27.5, 50], dome: E.planet, round: true, hat: [33, 1.04], eyes: [10, 45], mouth: [58.5, 0.8], draw: (c) => `<g transform="rotate(-14 50 57)"><ellipse cx="50" cy="57" rx="42" ry="12.500" fill="none" stroke="${c.band}" stroke-width="5.500"/></g>` + O(50, 50, 28, c.face) + O(33, 37, 3.2, c.inner) + O(66, 32, 2.4, c.inner) + O(70, 45, 1.8, c.inner) + `<g transform="rotate(-14 50 57)"><path d="M8 57 A42 12.500 0 0 0 92 57" fill="none" stroke="${c.hat}" stroke-width="5.500" stroke-linecap="round"/></g>` },
  football: { crown: [9.5, 0.72], side: [29.5, 54], jaw: true, dome: E.football, round: true, hat: [31, 1.12], eyes: [11.5, 53], mouth: [70, 1], draw: (c, topped) => P(E.football, c.face) + L("M36.500 18.500 Q50 24 63.500 18.500 M35.500 84 Q50 78.500 64.500 84", c.hat, 3) + (topped ? "" : L("M50 24 L50 42 M45.500 28 L54.500 28 M45.500 33 L54.500 33 M45.500 38 L54.500 38", c.hat, 2.6)) },
  bag: { brow: [30, 1.16, 0.8], crown: [17, 1], side: [26, 52], dome: E.bag, body: true, hat: [22, 1.1], eyes: [11, 47], mouth: [66, 1], draw: (c) => P(E.bag, c.face, ` stroke="${c.face}" stroke-width="1.500" stroke-linejoin="round"`) + P("M24 83 L25.600 21 L32 26.500 L31.500 83 Z", c.inner, ` stroke="${c.inner}" stroke-width="1" stroke-linejoin="round"`) + L("M33 27.200 L74.500 27.200", c.inner, 1.8) },
  mummy: { crown: [17, 1], side: [23, 53], jaw: true, dome: E.mummy, round: true, body: true, hat: [33, 1], eyes: [10, 49], mouth: [70, 0.92], draw: (c) => P(E.mummy, c.face) + L("M33 27.500 L65.500 23 M30.500 34.500 L69.500 31.500 M30 62 L69.500 65.500 M32 69.500 L46 71 M55.500 72 L67 73 M39 78 L59 79.500", c.inner, 2.2) + P("M27.500 41.500 L72.500 39 L72.500 56 L27.500 58 Z", c.inner, ` stroke="${c.inner}" stroke-width="2.500" stroke-linejoin="round"`) },
  astronaut: { crown: [11, 1], side: [36, 47], dome: E.astronaut, body: true, hat: [21, 1.2], eyes: [11, 45], mouth: [58, 0.8], draw: (c) => O(50, 47, 36, c.hat) + two((k) => R(k < 0 ? 9 : 81, 38, 10, 20, 4, c.band)) + `<rect x="20.500" y="24" width="59" height="46" rx="21" fill="${c.face}"/>` + L("M29 40 Q31 31 39 29.500", c.band, 3) },
};
/** A computer player's, and nobody else's: a visor its eyes are lit on. Its aerial makes way for a hat, and then it has bolts. */
export const ROBOT: BaseShape = { brow: [32, 1.1, 0.7], crown: [24.5, 0.95], side: [25, 47], dome: "M26 30 Q26 24 32 24 L68 24 Q74 24 74 30 L74 74 Q74 80 68 80 L32 80 Q26 80 26 74 Z", body: true, hat: [27, 1.12], eyes: [8, 46.5], mouth: [67.5, 0.82], draw: (c, topped) => (topped ? R(20.5, 41, 7, 12, 2, c.band) + R(72.5, 41, 7, 12, 2, c.band) : L("M50 24 L50 13", c.hat, 3.6) + O(50, 11, 4.6, c.white)) + R(26, 24, 48, 56, 6, c.face) + R(32, 38, 36, 17, 4, c.lens) };
export const BASES = Object.keys(SHAPES);
export const isHuman = (b: string) => ["woman", "man", "older", "round", "square", "long", "freckles"].includes(b);
