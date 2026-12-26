// A person's face in the new design (docs/PLAN-new-design.md step 15 part 1): their initial on their colour, or their picture.
// Shared by the server (what a colour may be) and the screens (ui/bars.tsx Avatar). Pure.

/**
 * The colours a person can be, in the order they're picked from (src/new/face-maker/maker.tsx): the face's own (src/lib/face/draw.ts), and their line on every graph. The six there
 * were before December 2026 are among them as they were. None is gold, teal or red (the user, 2026-11-15, docs/design-round/decisions.md): gold only ever means "due for
 * you", teal a win, and red somebody out. No two of them are so close that two lines side by side read as one (tests/people.test.js). Their names are what
 * somebody with none is called ("Quick Rose") and what goes beside a username that's taken (sam_lake), so each is one plain word.
 */
export const PALETTE = [
  { hex: "#8cc3dc", name: "Sky" },
  { hex: "#5089c9", name: "Lake" },
  { hex: "#3f5fc0", name: "Cobalt" },
  { hex: "#6c6fd0", name: "Iris" },
  { hex: "#8a5bd0", name: "Violet" },
  { hex: "#a76bb0", name: "Orchid" },
  { hex: "#c9a4e2", name: "Lilac" },
  { hex: "#f3b4cb", name: "Blush" },
  { hex: "#e86f9a", name: "Rose" },
  { hex: "#c2418c", name: "Berry" },
  { hex: "#a2466b", name: "Plum" },
  { hex: "#c9654a", name: "Brick" },
  { hex: "#f2804b", name: "Ember" },
  { hex: "#f7bd95", name: "Peach" },
  { hex: "#a9744f", name: "Cocoa" },
  { hex: "#8f8a45", name: "Olive" },
  { hex: "#8db85e", name: "Sage" },
  { hex: "#b7dcab", name: "Mint" },
  { hex: "#4c8a58", name: "Fern" },
  { hex: "#cfc8bb", name: "Pebble" },
  { hex: "#8590a6", name: "Slate" },
] as const;

/** The order they're given out in, where somebody needs one nobody here has: the first six as they always were, then each the furthest from those before it. */
export const SPREAD: readonly string[] = ["Orchid", "Ember", "Lake", "Rose", "Sage", "Pebble", "Cobalt", "Fern", "Lilac", "Brick", "Plum", "Violet", "Berry", "Peach", "Slate", "Mint", "Cocoa", "Blush", "Sky", "Iris", "Olive"].map((n) => PALETTE.find((c) => c.name === n)!.hex);

/** A colour's name: "Rose". */
export const colourName = (hex: string | null | undefined): string => PALETTE.find((c) => c.hex === hex)?.name ?? "Lake";

/** A retired colour someone chose, and the nearest hue left that their face wears instead (teal to Lake, gold to Ember). */
const RETIRED: Record<string, string> = { "#35b5a5": "#5089c9", "#e0b23a": "#f2804b" };

/**
 * The colours a face is on until its person picks one, by their id: the six every face had before step 15, in the same slots
 * so nobody else's face moves, with teal's slot now Sage and gold's Ember. (Teal's nearest hue is Lake, but Lake already has a
 * slot: Sage keeps five colours among faces nobody chose, where Lake twice would make more of a couch share one.)
 */
const FROM_ID = ["#8db85e", "#a76bb0", "#f2804b", "#5089c9", "#f2804b", "#e86f9a"];

/** Whether this is one of the palette's colours (what someone may choose now). */
export function isPaletteColour(hex: unknown): hex is string {
  return typeof hex === "string" && PALETTE.some((c) => c.hex === hex);
}

/** A stored choice as the palette has it today: itself, a retired colour's nearest hue, else null (off the palette). */
export function paletteColour(hex: unknown): string | null {
  if (isPaletteColour(hex)) return hex;
  return typeof hex === "string" && hex in RETIRED ? RETIRED[hex] : null;
}

/** Someone's colour: the one they chose, else the one their id picks. */
export function colourOf(id: string, chosen?: string | null): string {
  const picked = paletteColour(chosen);
  if (picked) return picked;
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FROM_ID[h % FROM_ID.length];
}

/**
 * Everybody's colour among these people (the same everyone, asked in the same places, as lib/faces.ts resolveNear: a face is all one colour, so it has to be the same one on
 * every page). One somebody chose is theirs, whoever else chose it. The rest keep their id's while it's theirs alone, else have the next one nobody here has; whoever's only
 * `passing` comes last. More people than there are colours, and everybody keeps their own.
 */
export function resolveColours(own: { id: string; colour: unknown }[], passing: { id: string; colour: unknown }[] = []): Map<string, string> {
  const seen = new Set<string>();
  const people = [own, passing].flatMap((xs) => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))).filter((p) => !seen.has(p.id) && seen.add(p.id));
  const out = new Map(people.flatMap((p) => ((c) => (c ? [[p.id, c] as const] : []))(paletteColour(p.colour))));
  const taken = new Set(out.values());
  for (const { id } of people) {
    if (out.has(id)) continue;
    const theirs = colourOf(id), colour = people.length > PALETTE.length || !taken.has(theirs) ? theirs : (SPREAD.find((c) => !taken.has(c)) ?? theirs);
    out.set(id, colour);
    taken.add(colour);
  }
  return out;
}

/** How bright a colour is, 0 to 1, as contrast is measured. */
const bright = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
/** What's written on a person's colour (a letter on a nameplate, a winner's place): dark, or white on the ones that are dark themselves. */
export const inkOn = (colour: string) => (bright(colour) < 0.197 ? "#ffffff" : "#121018");
const words = new Map<string, string>();
/** A person's colour as words, their name in the talk: a dark one a shade or two lighter, so it's as easy to read there as any (4.5 to 1 on a panel). */
export function colourAsText(colour: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(colour)) return colour;
  let at = words.get(colour) ?? colour;
  for (let k = 0.04; bright(at) < 0.217 && k < 0.7; k += 0.04) at = `#${[1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)).map((v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, "0")).join("")}`;
  words.set(colour, at);
  return at;
}

/** A name's first letter, for a face with nothing drawn on it; an emoji whole (its first half alone is a broken character). */
export const initialOf = (name: string): string => ([...name.trim()][0] ?? "").toUpperCase();

/** Where a picture is read from: its version (when it was saved, in ms) keeps a browser's copy right for good. */
export const pictureUrl = (userId: string, version: number) => `/api/people/${encodeURIComponent(userId)}/picture?v=${version}`;

/** A face as the screens draw it: their name, chosen colour (null: from their id), picture version (null: none) and face (src/lib/
 *  faces.ts: null for the one their id is dealt, "initial", or one they made). */
export interface Face {
  userId: string;
  name: string;
  colour: string | null;
  picture: number | null;
  face?: string | null;
}
