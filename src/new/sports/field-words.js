// What's painted on the football field's grass (the user's pick, December 31, 2026): one word at a time for what's happening, every kind of play its own, in the end zones' own block letters, flat and see-through,
// under the lines, the numbers, the ball and everything it leaves behind. field-motion.js says which word and when as it reads a play; this is how one's drawn and how a play's words take turns.
import { CHARS, FACE, ROOM, WIDE } from "../../lib/team-look/glyphs";

/** How strong each is: a play as it goes, quiet (the eye's on the ball); what changes who has it or what they must do next, or has points in it; and while nothing's moving, strong. */
const TIERS = { play: { alpha: 0.17, tall: 30 }, big: { alpha: 0.29, tall: 40 }, stop: { alpha: 0.46, tall: 40 } };
/** A word has the grass this long before the next takes it (a run that's a first down at once still says RUN), but for one that can't wait (`soon`: the ball's loose); it's wiped on this fast, and gone this
 *  soon after the next snap. */
const LEAST = 700, SOON = 250, WIPE = 380, GONE = 160;

const LEVELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const LEAN = 176, SPACE = 300;
const shapes = new Map();
/** The words as one shape, a thousand high. (Our block letters have no 1, 2, 3: nothing painted has a number in it.) */
function shapeOf(text) {
  let w = shapes.get(text);
  if (!w) {
    let x = 0, d = "", last = -1;
    for (const c of text) {
      const i = CHARS.indexOf(c);
      if (i < 0) { x += SPACE; last = -1; continue; }
      if (last >= 0) x += (LEVELS.indexOf(ROOM[last * CHARS.length + i]) - 60) * 10;
      d += `M${x} 0${FACE[c]}`;
      x += WIDE[c];
      last = i;
    }
    shapes.set(text, (w = { d, wide: x + LEAN }));
  }
  return w;
}
/** The grass, in the field's own units (358 by 96): its middle, the room across, where it starts and ends, and the band a word stands in, under the flag and over the yard numbers. */
const MID = 179, ACROSS = 286, GRASS = [33, 325], BAND = [34, 74];
/** Where a word this wide goes, and how much room it has there: a long one has the whole field, a short one the open side of what's happening (`busy`, from and to), so nothing's across it. */
function placeFor(across, busy) {
  if (!busy || across > 215) return { mid: () => MID, room: ACROSS };
  const left = busy[0] - GRASS[0] >= GRASS[1] - busy[1];
  const [a, b] = left ? [GRASS[0], busy[0]] : [busy[1], GRASS[1]];
  return { mid: (w) => (b - a >= w ? (a + b) / 2 : left ? GRASS[0] + w / 2 : GRASS[1] - w / 2), room: b - a };
}
/** One word, `seen` of the way on (0 to 1), wiped the way the ball's going (`dir`), and `left` of it there. */
function drawn(w, { seen = 1, left = 1, dir = 1, busy = null, id }) {
  const { d, wide } = shapeOf(w.text), { alpha, tall } = TIERS[w.tier];
  const most = Math.min(tall, (ACROSS / wide) * 1000), { mid, room } = placeFor((wide * most) / 1000, busy);
  // (An ordinary play's word gives a little where the open side's just short of it, so the yards by the ball never stand on it.)
  const high = w.tier === "play" ? Math.max(most * 0.75, Math.min(most, (room / wide) * 1000)) : most, k = high / 1000, across = wide * k;
  const x = mid(across) - across / 2, y = (BAND[0] + BAND[1] - high) / 2, on = across * seen;
  const path = `<path data-fp-word="${w.text}" data-tier="${w.tier}" fill="#fff" fill-opacity="${(alpha * left).toFixed(3)}" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(5)})" d="${d}"/>`;
  return seen >= 1 ? path : `<clipPath id="${id}"><rect x="${(dir > 0 ? x : x + across - on).toFixed(2)}" y="${y - 2}" width="${on.toFixed(2)}" height="${high + 4}"/></clipPath><g clip-path="url(#${id})">${path}</g>`;
}

/** A play's words in the order they're said, each `{ text, t, tier, soon }`: none sooner than the one before it has had its moment. One with no text leaves the grass clear. */
export function inTurn(words) {
  const out = [];
  for (const w of words) {
    const was = out[out.length - 1];
    out.push({ ...w, text: w.text && w.text.toUpperCase(), t: Math.max(w.t, was?.text && w.text ? was.t + (w.soon ? SOON : LEAST) : 0) });
  }
  return out;
}
/** When the last of them is on. */
export const wordsDone = (words) => (words.length ? words[words.length - 1].t + WIPE : 0);
/** What the grass says at `t`. */
export const wordAt = (words, t) => words.findLast((w) => t >= w.t)?.text || null;
const expo = (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u));
/**
 * The grass at `t`, as SVG: the word of the moment coming on as the one before it goes. `was`, the word it had when this play began (and where that stood), goes at the snap. `still`: nothing moves.
 */
export function grassAt(words, t, { dir, busy, was, still }) {
  const i = words.findLastIndex((w) => t >= w.t), now = words[i];
  let s = "";
  if (was && !still && t < GONE) s += drawn(was, { busy: was.busy, left: 1 - t / GONE });
  const before = words[i - 1];
  if (before?.text && !still && t - now.t < GONE) s += drawn(before, { busy, left: 1 - (t - now.t) / GONE });
  if (now?.text) s += drawn(now, { seen: still ? 1 : expo((t - now.t) / WIPE), dir, busy, id: "fp-wipe" });
  return s;
}
