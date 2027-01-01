// What's painted on the grass: one word for what just happened, in the end zones' own block letters, flat and see-through, under the lines, the numbers, the ball and everything it leaves
// behind. As wide as the grass between the end zones lets it be, and never taller than the band between the flag and the yard numbers.
import { CHARS, FACE, ROOM, WIDE } from "../../../lib/team-look/glyphs";

const LEVELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const LEAN = 176, SPACE = 300;
const set = new Map();
/** The words as one shape, a thousand high. */
function shapeOf(text) {
  let w = set.get(text);
  if (!w) {
    let x = 0, d = "", last = -1;
    for (const c of text.toUpperCase()) {
      const i = CHARS.indexOf(c);
      if (i < 0) { x += SPACE; last = -1; continue; }
      if (last >= 0) x += (LEVELS.indexOf(ROOM[last * CHARS.length + i]) - 60) * 10;
      d += `M${x} 0${FACE[c]}`;
      x += WIDE[c];
      last = i;
    }
    set.set(text, (w = { d, wide: x + LEAN }));
  }
  return w;
}
/** The grass: its middle, the room across, and the band the word stands in (field units, 358 by 96). */
const MID = 179, ACROSS = 286, TOP = 34, TALL = 40;
const GRASS = [33, 325];
/** Where a word this wide goes: the middle, but a short one stands on the open side of whatever's happened (`busy`, from and to), so nothing's across it. A long one has the whole field. */
function middleFor(across, busy) {
  if (!busy || across > 215) return MID;
  const left = busy[0] - GRASS[0] >= GRASS[1] - busy[1];
  const [a, b] = left ? [GRASS[0], busy[0]] : [busy[1], GRASS[1]];
  return b - a >= across ? (a + b) / 2 : left ? GRASS[0] + across / 2 : GRASS[1] - across / 2;
}
/** The word, `seen` of the way there (0 to 1) and as strong as `alpha`; it's wiped on the way the ball was going (`dir`). */
export function wordOnGrass(text, { seen = 1, alpha = 0.3, dir = 1, busy = null }) {
  const { d, wide } = shapeOf(text);
  const high = Math.min(TALL, (ACROSS / wide) * 1000), k = high / 1000, across = wide * k;
  const x = middleFor(across, busy) - across / 2, y = TOP + (TALL - high) / 2, on = across * seen;
  return `<clipPath id="fp-wipe"><rect x="${dir > 0 ? x : x + across - on}" y="${y - 2}" width="${on}" height="${high + 4}"/></clipPath><g clip-path="url(#fp-wipe)"><path data-fp-paint="${text}" fill="#fff" fill-opacity="${alpha}" transform="translate(${x} ${y}) scale(${k})" d="${d}"/></g>`;
}
/** The down in the same place and at the same height (C). (Our block letters have no 1, 2, 3: the same typeface, as type.) */
export const downOnGrass = (text, { seen = 1, alpha = 0.42, busy = null }) =>
  `<text data-fp-down="${text}" x="${middleFor(23 * text.length, busy)}" y="${TOP + TALL}" text-anchor="middle" fill="#fff" fill-opacity="${alpha * seen}" style="font:italic 900 57px var(--font-archivo),sans-serif;font-stretch:62%">${text.replace("&", "&amp;")}</text>`;

/** What the grass says of a play, and from when: every play, runs and catches too (the user, 2026-12-31), but a kneel and anything with points in it (a touchdown, a field goal and a safety have their own). */
export function paintOf(c, p) {
  const { ctx } = c, L = ctx.land ?? c.t;
  const lost = ctx.before.down === 4 && ctx.after.team !== ctx.before.team && !ctx.pts;
  const caught = c.ev.find((e) => e.type === "flip")?.t;
  switch (ctx.kind) {
    case "incomplete": return { text: "Incomplete", t: L + 60 };
    case "sack": return { text: "Sack", t: L };
    case "interception": return ctx.pts ? null : { text: "Interception", t: caught ?? L };
    case "fumble": return { text: "Fumble", t: L };
    case "fg": return ctx.pts ? null : { text: "No good", t: L + 60 };
    case "flag":
    case "flag-wiped": return { text: "Flag", t: (c.ev.find((e) => e.type === "flag")?.t1 ?? 0) + 40 };
    case "break": return { text: /two-minute/i.test(p.type) ? "Two minute warning" : (p.say ?? "Timeout").replace(/^End of the .*/, "End of quarter"), t: 60, stop: true };
    case "run":
    case "pass": return ctx.pts ? null : ctx.firstDown ? { text: "First down", t: L + 150 } : lost ? { text: "Turnover", t: L + 150 } : { text: ctx.kind === "run" ? "Run" : "Catch", t: L + 60 };
    case "punt": return { text: "Punt", t: L + 60 };
    case "kickoff": return { text: "Kickoff", t: L + 60 };
    default: return null;
  }
}
/** What the grass has said already goes from everywhere else it's said today: the white plates and the lower thirds (never a touchdown's, a field goal's or a safety's). */
export const saidTwice = (e) => e.type === "dim" || (e.type === "plate" && /^(Flag|No play|1st down)$/.test(e.text)) || (e.type === "caption" && /^(Intercepted|Fumble|No good)/.test(e.text));

/** The one line over the field: who did it, as a sentence, and nothing the grass or the yards beside the ball have. */
export function lineOf(c) {
  const { ctx } = c, r = ctx.result;
  if (!r) return "";
  const l2 = r.l2.replace(/ · /g, ", ").replace(/(\d) yds\b/g, "$1 yards");
  if (ctx.kind === "sack") return `${l2} sacks ${ctx.sacked || "the quarterback"}`;
  if (ctx.kind === "flag" || ctx.kind === "flag-wiped") return `${r.l1.replace("⚑ ", "")}, ${l2}`;
  if (ctx.kind === "break") return /left/.test(l2) ? `${c.ctx.game.sides.find((s) => s.id === r.tag)?.short ?? ""}, ${l2}` : "";
  if (/^(punt|kickoff)$/.test(ctx.kind) || ctx.pts) return `${r.l1.replace(/ · /g, ", ").replace(/ yds/, " yards")}, ${l2.replace(/^T/, "t")}`;
  return l2;
}
