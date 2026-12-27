// A GIF in a private room (docs/PLAN-guests.md, "A GIF in a private room"; the user, 2026-12-27). The room takes lines of words and nothing else, so it goes as one: "Sent a GIF", and after
// it where the picture is, in marks that are nobody's letters or figures, so the room's filter has only the words to read. A page from before this shows the words and the marks, and nothing's
// broken by it. Only ever KLIPY's own pictures: what's written down is the few parts of one's address that change, and the host and the rest are put back here.
//
// Never drawn in a public room, whatever comes: a line there is a stranger's, and one made by hand could name any picture KLIPY has, not only what our search would find.
export interface LineGif {
  url: string;
  w: number;
  h: number;
}
const WORDS = "Sent a GIF";
const HOST = "https://static.klipy.com/ii/";
const URL_OF = /^https:\/\/static\.klipy\.com\/ii\/([0-9a-f]{32})\/([0-9a-f]{2})\/([0-9a-f]{2})\/([A-Za-z0-9_-]{4,40})\.gif$/;
const LINE = new RegExp(`^${WORDS} ([\\u2800-\\u28ff]{26,62})$`);
/** A byte each: there are 256 of these, and they're dots. */
const dots = (bytes: number[]) => String.fromCharCode(...bytes.map((b) => 0x2800 + b));
const hex = (x: string) => x.match(/../g)!.map((b) => parseInt(b, 16));
const side = (n: number) => Number.isInteger(n) && n > 0 && n <= 2000;

/** The line it goes as; null for one that isn't where KLIPY keeps them, or that the room would tidy (a letter held down is three of it, a dot too). */
export function gifLine(g: LineGif): string | null {
  const m = URL_OF.exec(g.url);
  if (!m || !side(g.w) || !side(g.h)) return null;
  const x = dots([...hex(m[1]), ...hex(m[2]), ...hex(m[3]), g.w >> 8, g.w & 255, g.h >> 8, g.h & 255, ...[...m[4]].map((c) => c.charCodeAt(0))]);
  return /(.)\1{3}/u.test(x) ? null : `${WORDS} ${x}`;
}
/** What a line's picture is, or null: it's words. */
export function gifOf(text: string): LineGif | null {
  const m = LINE.exec(text);
  if (!m) return null;
  const b = [...m[1]].map((c) => c.charCodeAt(0) - 0x2800);
  const [w, h] = [(b[18] << 8) | b[19], (b[20] << 8) | b[21]];
  const at = (from: number, to: number) => b.slice(from, to).map((n) => n.toString(16).padStart(2, "0")).join("");
  const url = `${HOST}${at(0, 16)}/${at(16, 17)}/${at(17, 18)}/${String.fromCharCode(...b.slice(22))}.gif`;
  return URL_OF.test(url) && side(w) && side(h) ? { url, w, h } : null;
}
/** A line in words alone: where there's no room for a picture, or none's drawn. */
export const inWords = (text: string) => (LINE.test(text) ? WORDS : text);
