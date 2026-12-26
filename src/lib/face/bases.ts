// Who a face can be (BACKLOG 1020; the user, 2026-12-25: "At the bare minimum double the options for each, they should be whimsical"): eighteen bases, people first, then whoever and whatever. Flat shapes in a box of a hundred.
// Each says where a hat sits on it, how far apart its eyes are, and where its mouth goes, so any top, eyes or mouth fits any of them.

export interface Inks { ground: string; face: string; ink: string; hair: string; hat: string; band: string; body: string; white: string; red: string; muzzle: string; inner: string; lens: string; glint: string; one: boolean }
export interface BaseShape {
  /** Its own colour, where the look has more than one. */
  own: string;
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
/** With ears of its own, what goes round a head or hangs from it has nowhere to go. */
const EARED = ["sides", "long", "bob", "afro", "spacebuns", "pigtails"];

export const SHAPES: Record<string, BaseShape> = {
  woman: { own: "", round: true, crown: [17, 1], side: [22.5, 53], body: true, hat: [33, 1], eyes: [10, 50], mouth: [68, 1], draw: (c) => ears(c) + P("M29 42 C29 24 38 17 50 17 C62 17 71 24 71 42 C71 66 62 83 50 83 C38 83 29 66 29 42 Z", c.face) },
  man: { own: "", round: true, crown: [17, 1], side: [22.5, 53], body: true, hat: [33, 1], eyes: [10, 50], mouth: [68, 1], draw: (c) => ears(c) + P("M28 42 C28 24 37 17 50 17 C63 17 72 24 72 42 L72 58 C72 74 62 83 50 83 C38 83 28 74 28 58 Z", c.face) },
  older: { own: "", round: true, crown: [17, 1], side: [22.5, 53], body: true, hat: [33, 1], eyes: [10, 50], mouth: [68, 1], draw: (c) => ears(c) + P("M28 42 C28 24 37 17 50 17 C63 17 72 24 72 42 L72 60 C72 75 62 84 50 84 C38 84 28 75 28 60 Z", c.face) + L("M41 33 L59 33 M43 28 L57 28", c.inner, 2.2) },
  alien: { own: "#8fd08a", round: true, crown: [11, 1.05], side: [31.5, 44], jaw: true, dome: D.alien, body: true, hat: [28, 1.3], eyes: [13, 49, 1.1], mouth: [69, 0.85], draw: (c) => P("M18 40 C18 20 32 11 50 11 C68 11 82 20 82 40 C82 62 62 84 50 84 C38 84 18 62 18 40 Z", c.face) },
  cat: { own: "#d58d49", crown: [24, 0.82], side: [29.5, 50], single: -7, no: EARED, body: true, hat: [31, 0.72, 0.82], eyes: [11, 48], mouth: [69, 0.7], draw: (c) => P("M22 14 L40 24 L60 24 L78 14 L79 46 C79 68 66 80 50 80 C34 80 21 68 21 46 Z", c.face, ` stroke="${c.face}" stroke-width="4" stroke-linejoin="round"`) + nose(c) + L("M27 61 L17 59 M27 66 L18 68 M73 61 L83 59 M73 66 L82 68", c.ink, 1.8) },
  bear: { own: "#9a6b47", crown: [20.5, 0.9], side: [30, 50], single: -7, no: EARED, body: true, hat: [32, 0.84, 0.82], eyes: [11, 48], mouth: [69, 0.7], draw: (c) => [27, 73].map((x) => O(x, 26, 11, c.face) + O(x, 26, 5, c.inner)).join("") + P("M50 20 C72 20 80 34 80 50 C80 68 66 80 50 80 C34 80 20 68 20 50 C20 34 28 20 50 20 Z", c.face) + nose(c) },
  frog: { own: "#7dbb57", crown: [32, 0.95], side: [36, 58], no: [...EARED, "crop", "part", "curls", "spikes", "bun", "beehive"], body: true, hat: [21, 1.2, 0.95], eyes: [18, 34, 1.05, 31], mouth: [66, 1.3], sockets: (c) => O(32, 35, 13.5, c.face) + O(68, 35, 13.5, c.face), draw: (c) => `<ellipse cx="50" cy="59" rx="36" ry="24" fill="${c.face}"/>` + O(46.5, 53, 1.5, c.inner) + O(53.5, 53, 1.5, c.inner) },
  ghost: { own: "#eef1f8", round: true, crown: [11, 1], side: [26, 46], dome: D.ghost, hat: [29, 1.09], eyes: [10, 45], mouth: [61, 1], draw: (c) => P("M24 87 L24 42 C24 22 35 11 50 11 C65 11 76 22 76 42 L76 87 L67.500 79 L59 87 L50 79 L41 87 L32.500 79 Z", c.face, ` stroke="${c.face}" stroke-width="3" stroke-linejoin="round"`) },
  skull: { own: "#efe9da", round: true, crown: [11, 1], side: [27, 46], jaw: true, dome: D.skull, body: true, hat: [30, 1.12], eyes: [11.5, 48], mouth: [72, 0.72], draw: (c) => P("M23 44 C23 21 35 11 50 11 C65 11 77 21 77 44 C77 54 73 60 69 64 L69 78 C69 82 67 84 63 84 L37 84 C33 84 31 82 31 78 L31 64 C27 60 23 54 23 44 Z", c.face) + O(38.5, 48, 9, c.inner) + O(61.5, 48, 9, c.inner) + P("M50 57 L53.500 63 L46.500 63 Z", c.inner, ` stroke="${c.inner}" stroke-width="1.500" stroke-linejoin="round"`) },
  pumpkin: { own: "#ea8a3a", round: true, crown: [29, 1], side: [37, 56], jaw: true, dome: D.pumpkin, body: true, hat: [34, 1.06], eyes: [12.5, 52, 1.05], mouth: [69, 1.05], draw: (c, topped) => (topped ? "" : L("M50 32 C49 25 50 21 56 17", c.one ? c.band : "#5d8a45", 7)) + `<ellipse cx="50" cy="56" rx="37" ry="28" fill="${c.face}"/>` + L("M50 29 L50 41 M37 31 C29 42 28 68 36 81 M63 31 C71 42 72 68 64 81", c.inner, 2.2) },
  tv: { own: "#a8674a", brow: [36, 1.2, 0.6], crown: [25, 1], side: [35, 52], dome: D.tv, body: true, hat: [25.5, 1.18], eyes: [10, 46], mouth: [60, 0.8], draw: (c, topped) => (topped ? "" : L("M50 26 L35 9 M50 26 L65 9", c.ink, 3) + O(35, 9, 3.6, c.hat) + O(65, 9, 3.6, c.hat)) + R(15, 24, 70, 58, 9, c.face) + R(23, 31, 54, 38, 7, c.one ? c.muzzle : "#cfe4ec") + O(30, 75.5, 2.8, c.ink) + O(39, 75.5, 2.8, c.ink) + L("M54 75.500 L74 75.500", c.inner, 3) },
  toast: { own: "#e2ad6c", brow: [31, 1.26, 0.86], crown: [15.5, 1], side: [30, 54], dome: D.toast, body: true, hat: [19, 1.18], eyes: [11, 49], mouth: [65, 0.95], draw: (c) => P("M21 42 C11 36 14 15 32 15 L68 15 C86 15 89 36 79 42 L79 78 Q79 83 74 83 L26 83 Q21 83 21 78 Z", c.one ? c.inner : "#a9703a") + P("M26.500 40 C17 33 21 20.500 33 20.500 L67 20.500 C79 20.500 83 33 73.500 40 L73.500 75 Q73.500 77.500 71 77.500 L29 77.500 Q26.500 77.500 26.500 75 Z", c.face) },
  cactus: { own: "#5aa66b", round: true, crown: [11, 0.86], side: [18, 42], dome: D.cactus, no: ["sides", "long", "pigtails"], hat: [27, 0.85], eyes: [8, 45, 0.92], mouth: [60, 0.76], draw: (c) => L("M35 66 L24 66 Q18 66 18 60 L18 47 M65 57 L76 57 Q82 57 82 51 L82 37", c.face, 12) + P("M32 100 L32 32 C32 18 39 11 50 11 C61 11 68 18 68 32 L68 100 Z", c.face) + L("M41 18 L41 27 M59 18 L59 27 M41 72 L41 96 M50 74 L50 96 M59 72 L59 96", c.inner, 2.2) },
  popcorn: { own: "#f4dfa6", brow: [30, 1.08, 0.95], crown: [13.5, 1], side: [27, 54], dome: D.popcorn, hat: [23.5, 1.02], eyes: [9.5, 60, 0.95], mouth: [74, 0.8], draw: (c) => [[32, 36, 10], [68, 36, 10], [41, 27, 10], [59, 27, 10], [50, 22, 9], [50, 36, 12]].map(([x, y, r]) => O(x, y, r, c.one ? c.band : c.face)).join("") + L("M38 28 Q42 24 45 29 M56 25 Q60 23 61 28 M30 37 Q34 33 37 38 M62 37 Q66 34 69 39", c.one ? c.face : "#d8b15c", 2) + P("M22 42 L78 42 L70 94 L30 94 Z", c.one ? c.face : "#f3f4f7", ` stroke="${c.one ? c.face : "#f3f4f7"}" stroke-width="3" stroke-linejoin="round"`) + P("M22 42 L31 42 L35 94 L30 94 Z M69 42 L78 42 L70 94 L65 94 Z", c.one ? c.inner : "#cf4a50") },
  octopus: { own: "#c874b0", round: true, crown: [10, 1], side: [29, 46], jaw: true, dome: D.octopus, hat: [28, 1.14], eyes: [11, 47, 1.05], mouth: [63, 0.85], draw: (c) => L("M27 62 Q24 78 14 82 M38 68 Q38 82 31 92 M50 70 L50 94 M62 68 Q62 82 69 92 M73 62 Q76 78 86 82", c.face, 10) + P("M21 48 C21 24 33 10 50 10 C67 10 79 24 79 48 C79 64 68 74 50 74 C32 74 21 64 21 48 Z", c.face) },
  pizza: { own: "#f1c65f", brow: [28.5, 1.3, 0.76], crown: [14, 1.1], side: [34, 31], dome: D.pizza, body: true, hat: [19.5, 1.2], eyes: [10.5, 42, 1, 25.5], mouth: [57, 0.78], draw: (c) => P("M20 30 L80 30 L53 84 Q50 89 47 84 Z", c.face, ` stroke="${c.face}" stroke-width="4" stroke-linejoin="round"`) + O(69, 36, 5, c.one ? c.inner : "#c9503f") + O(31.500, 36.500, 4.500, c.one ? c.inner : "#c9503f") + O(50, 73, 4.500, c.one ? c.inner : "#c9503f") + P("M15 30 C13 18 32 13 50 13 C68 13 87 18 85 30 C85 34 80 35 77 32 C68 26 32 26 23 32 C20 35 15 34 15 30 Z", c.one ? c.muzzle : "#d99a52") },
  monster: { own: "#7b6fd6", round: true, crown: [18, 1], side: [34, 52], jaw: true, dome: D.monster, hat: [31, 1.24], body: true, eyes: [11, 48, 1.05], mouth: [66, 1], draw: (c) => P("M30 30 C22 24 21 14 25 8 C29 16 36 19 41 21 Z M70 30 C78 24 79 14 75 8 C71 16 64 19 59 21 Z", c.one ? c.band : "#f0e6c8") + P(fur(50, 52, 31, 37, 20), c.face, ` stroke="${c.face}" stroke-width="2" stroke-linejoin="round"`) },
  donut: { own: "#d99b5c", round: true, crown: [13, 1], side: [35, 48], single: -5, dome: D.donut, body: true, hat: [27, 1.3], eyes: [14, 40], mouth: [67, 0.8], draw: (c) => O(50, 48, 35, c.one ? c.inner : c.face) + P("M50 16 C70 16 82 30 81 48 C81 56 77 58 75 64 C72 72 66 68 62 73 C57 79 52 74 46 77 C39 80 36 73 31 71 C24 69 25 61 21 56 C18 51 18 47 19 43 C21 27 33 16 50 16 Z", c.one ? c.face : "#ee86ac") + O(50, 51, 7, c.ground) + [[28, 34, 20], [38, 24, -40], [62, 25, 35], [73, 36, -20], [70, 56, 60], [29, 58, -50], [50, 30, 0]].map(([x, y, t]) => `<rect x="${x - 3.6}" y="${y - 1.3}" width="7.200" height="2.600" rx="1.300" fill="${c.hat}" transform="rotate(${t} ${x} ${y})"/>`).join("") },
};
/** A computer player's, and nobody else's: a visor its eyes are lit on. Its aerial makes way for a hat, and then it has bolts. */
export const ROBOT: BaseShape = { own: "#aeb7c6", brow: [32, 1.1, 0.7], crown: [24.5, 0.95], side: [25, 47], dome: "M26 30 Q26 24 32 24 L68 24 Q74 24 74 30 L74 74 Q74 80 68 80 L32 80 Q26 80 26 74 Z", body: true, hat: [27, 1.12], eyes: [8, 46.5], mouth: [67.5, 0.82], draw: (c, topped) => (topped ? R(20.5, 41, 7, 12, 2, c.band) + R(72.5, 41, 7, 12, 2, c.band) : L("M50 24 L50 13", c.one ? c.hat : c.ink, 3.6) + O(50, 11, 4.6, c.one ? c.white : "#e0475a")) + R(26, 24, 48, 56, 6, c.face) + R(32, 38, 36, 17, 4, c.lens) };
export const BASES = Object.keys(SHAPES);
export const isHuman = (b: string) => b === "man" || b === "woman" || b === "older";
