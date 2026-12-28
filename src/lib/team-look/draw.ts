// A team's letters and a sport's mark, drawn (the owner's pick, 2026-12-28: block letters standing off the card, and a mark the card's own split runs through). Everything here gives back plain SVG, so the app, the
// party, the front page and a link's picture draw the same thing from the one place: view.tsx puts it on a React page, and a script can write it into a file.
// Ours, in our own typeface and lean: never a team's own lettering, monogram or stripe, nor a league's emblem.
import { contrast, darker, GROUND, lch, wearOf, type Team } from "./colours";
import { BLOCK, CHARS, FACE, ROOM, WIDE } from "./glyphs";

/** How far the letters lean past their own width at the top, in thousandths of their height. */
const LEAN = 176;
const LEVELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
interface Word { face: string; block: string; wide: number }
const words = new Map<string, Word>();
/** A team's letters set as one shape: anything we've no letter for (an accent goes, a full stop, a space) is left out. */
function wordOf(abbr: string): Word {
  let w = words.get(abbr);
  if (!w) {
    let [x, face, block, last] = [0, "", "", -1];
    for (const c of abbr.normalize("NFD").toUpperCase()) {
      const i = CHARS.indexOf(c);
      if (i < 0) continue;
      if (last >= 0) x += (LEVELS.indexOf(ROOM[last * CHARS.length + i]) - 60) * 10;
      face += `M${x} 0${FACE[c]}`;
      block += `M${x} 0${BLOCK[c]}`;
      x += WIDE[c];
      last = i;
    }
    words.set(abbr, (w = { face, block, wide: x + LEAN }));
  }
  return w;
}
/** How wide a team's letters are for each px of their height. */
export const wideOf = (abbr: string) => wordOf(abbr).wide / 1000;

const drawn = new Map<string, string>();
/** The inside of a team's letters on a colour (`on`, a hex), in a box `wideOf` by 1, a thousand to the unit. The block hangs below and to the left of the box, so letters line up whatever they wear. */
export function lettersInside(t: Team, on: string, small: boolean): string {
  const key = `${t.abbr}${t.main}${t.alt}${on}${small}`;
  let s = drawn.get(key);
  if (!s) {
    const { face, block } = wordOf(t.abbr);
    const wear = wearOf(t, on);
    const front = wear.bright ?? "#ffffff";
    const own = wear.bright || wear.plain ? wear.under : wear.pop;
    // A silver's too near white to be its side: it goes a step down. And a light side has a line between it and the face, so the letters stay sharp.
    const side = contrast(front, own) < 2.2 && lch(own).c < 0.045 ? darker(own, 0.78) : own;
    const line = contrast(front, side) < 3 ? ` stroke="${darker(side, 0.55)}" stroke-width="${small ? 50 : 35}" stroke-linejoin="round" paint-order="stroke"` : "";
    s = `<path fill="${side}" d="${block}"/><path fill="${front}"${line} d="${face}"/>`;
    drawn.set(key, s);
  }
  return s;
}

export type Sport = "football" | "basketball" | "baseball" | "hockey";
/** Which mark a league's games wear ("football/nfl", a college's too), or none: a sport we've drawn nothing for keeps its league's name. */
export const sportOf = (league: string | null | undefined): Sport | null => {
  const s = (league ?? "").split("/")[0];
  return s === "football" || s === "basketball" || s === "baseball" || s === "hockey" ? s : null;
};

/** The mark says the league too, on its four own leagues; a college's or a women's game wears the same one, and keeps its league's name beside it. */
export const markSays = (league: string | null | undefined) => /^(football\/nfl|basketball\/nba|baseball\/mlb|hockey\/nhl)$/.test(league ?? "");

const TURN = "rotate(21.8 50 50)";
const BALL = '<circle cx="50" cy="50" r="48.5"';
/** Each one's outside, and what's cut into it: the football's laces, the basketball's straight seam and the stick's shaft lie on the split's own line. */
const OUTSIDE: Record<Sport, string> = {
  football: `<path transform="${TURN}" d="M50-3C76 13 82 32 82 50S76 87 50 103C24 87 18 68 18 50S24 13 50-3Z"`,
  basketball: BALL,
  baseball: BALL,
  hockey: '<path d="M82 0H97L64 82.500Q59.500 94 47 94H13Q1 94 1 83.500Q1 74 11 72.500L44 68Q53.500 66.500 57 59.500ZM69 78.500C69 73 98 73 98 78.500V88.500C98 95.500 69 95.500 69 88.500Z"',
};
/** A baseball's stitches: a chevron at each step along its seam (a circle of 46 about `cx`), pointing down it. */
const stitches = (cx: number, from: number, way: 1 | -1) =>
  Array.from({ length: 5 }, (_, i) => {
    const a = ((from + (84 * (i + 0.5)) / 5) * Math.PI) / 180;
    const p = (r: number, q: number) => `${(cx + r * Math.cos(q)).toFixed(1)} ${(50 + r * Math.sin(q)).toFixed(1)}`;
    const b = a + (way * 8 * 0.62) / 46;
    return `M${p(38, b)}L${p(46, a)}L${p(54, b)}`;
  }).join("");
/** [the lines cut in, how wide]: large, then small (fewer, and wider). */
const CUTS: Record<Sport, [[string, number][], [string, number][]]> = {
  football: [
    [["M20.500 21.500Q50 9 79.500 21.500M20.500 78.500Q50 91 79.500 78.500M50 28V72M37 35H63M37 45H63M37 55H63M37 65H63", 5.5]],
    [["M20.500 21.500Q50 9 79.500 21.500M20.500 78.500Q50 91 79.500 78.500M50 27V73M36 41H64M36 59H64", 7.5]],
  ],
  basketball: [[["M50 2V98M2 50H98M19 14Q47 50 19 86M81 14Q53 50 81 86", 5.5]], [["M50 2V98M2 50H98M19 14Q47 50 19 86M81 14Q53 50 81 86", 7.5]]],
  baseball: [
    [["M13 19.500A46 46 0 0 1 13 80.500M87 19.500A46 46 0 0 0 87 80.500", 4.2], [stitches(-14, -42, 1) + stitches(114, 138, -1), 4.2]],
    [["M13 19.500A46 46 0 0 1 13 80.500M87 19.500A46 46 0 0 0 87 80.500", 5.8], ["M19 33L41 28M22 50H44M19 67L41 72M81 33L59 28M78 50H56M81 67L59 72", 6]],
  ],
  hockey: [
    [["M22 67L12 92M34.500 66L23.500 93.500M46 65L34.500 93.500", 4.5], ["M69 81.500C73 86 94 86 98 81.500", 4]],
    [["M31.500 67L21 93.500", 6.3], ["M69 81.500C73 86 94 86 98 81.500", 5]],
  ],
};
/** The inside of a sport's mark in one flat colour, in a box of -4 -4 108 108. `cut`: what shows through it (what it stands on). `ring`: the ground the split opens round it. */
export function markInside(sport: Sport, { small = false, color = "#fff", cut = GROUND, ring = 0 }: { small?: boolean; color?: string; cut?: string; ring?: number } = {}): string {
  const lines = CUTS[sport][small ? 1 : 0].map(([d, w]) => `<path d="${d}" stroke-width="${w}"/>`).join("");
  return (
    (ring ? `${OUTSIDE[sport]} fill="${GROUND}" stroke="${GROUND}" stroke-width="${ring}" stroke-linejoin="round"/>` : "") +
    `${OUTSIDE[sport]} fill="${color}"/><g fill="none" stroke="${cut}"${sport === "hockey" ? "" : ` transform="${TURN}"`}>${lines}</g>`
  );
}

/** Whole pictures, for a file or a page with no React. */
export const lettersSvg = (t: Team, h: number, on: string, more = "") => `<svg ${more} viewBox="0 0 ${wordOf(t.abbr).wide} 1000" width="${(wideOf(t.abbr) * h).toFixed(1)}" height="${h}" style="overflow:visible">${lettersInside(t, on, h < 26)}</svg>`;
export const markSvg = (sport: Sport, size: number, look: { color?: string; cut?: string; ring?: boolean } = {}, more = "") =>
  `<svg ${more} viewBox="-4 -4 108 108" width="${size}" height="${size}" style="overflow:visible">${markInside(sport, { ...look, small: size < 24, ring: look.ring ? (size < 40 ? 15 : 12) : 0 })}</svg>`;

/** A team's mark as a picture, for where a photo goes (its defense in a list of players): the square the app draws, as a data: URL. */
export function badgeSrc(t: Team, on: string): string {
  const wide = wideOf(t.abbr);
  const h = Math.min(46, 84 / wide);
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M0 0H100V72L80 100H0Z" fill="${on}"/><g transform="translate(${((100 - wide * h) / 2 + h * 0.03).toFixed(1)} ${((100 - h) / 2).toFixed(1)}) scale(${(h / 1000).toFixed(5)})">${lettersInside(t, on, true)}</g></svg>`)}`;
}

/** The two fields meeting on our slant, as a CSS background: no height to know, no shape to draw. `line`: the split's own width. */
export const splitOf = (away: string, home: string, line = 2) =>
  `linear-gradient(111.8deg, ${away} calc(50% - ${line / 2 + 0.4}px), ${GROUND} calc(50% - ${line / 2 - 0.4}px), ${GROUND} calc(50% + ${line / 2 - 0.4}px), ${home} calc(50% + ${line / 2 + 0.4}px))`;
