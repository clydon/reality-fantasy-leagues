// A team's letters as lettering, three ways to choose from (the owner, 2026-12-28: "NYG and DET should have their abbreviation styled with their team colors"). Our own typeface's shapes at our own lean, in the
// team's two colours by rule (colours.ts): never a team's own lettering, monogram or stripe. Shapes, not type, so nothing waits for a font.
import type { CSSProperties } from "react";
import { apart, contrast, darker, lch, wearOf } from "./colours";
import { GLYPHS } from "./glyphs";
import type { Team } from "./teams";

export type Way = "patch" | "cut" | "block";
const LEAN = 17.6;
/** Where each letter stands, and how wide they all are. */
function set(word: string) {
  const g = GLYPHS.tight;
  let x = 0;
  const parts = [...word.toUpperCase()].filter((c) => g.paths[c]).map((c, i, all) => {
    if (i) x += g.gap[all[i - 1]][c.charCodeAt(0) - 65];
    const p = { d: g.paths[c][0], x };
    x += g.paths[c][1];
    return p;
  });
  return { parts, w: x + LEAN };
}
/** What each way needs round the letters, in hundredths of their height. */
const ROOM: Record<Way, [number, number, number, number]> = { patch: [15, 15, 15, 15], cut: [2, 4, 2, 4], block: [3, 4, 20, 12] };
export const widthOf = (word: string) => set(word).w / 100;

/** `h`: how high the letters are in px. `on`: the colour behind them. The picture's box is the letters and nothing more; an outline or a shadow hangs outside it, so letters line up whatever they wear. */
export function Letters({ t, way, h, on, style, className = "" }: { t: Team; way: Way; h: number; on: string; style?: CSSProperties; className?: string }) {
  const { parts, w } = set(t.abbr);
  const wear = wearOf(t, on);
  const small = h < 26;
  const [up, right, down, left] = ROOM[way];
  const all = (more: object, dx = 0, dy = 0) => parts.map((p, i) => <path key={i} d={p.d} transform={`translate(${(p.x + dx).toFixed(1)} ${dy.toFixed(1)})`} strokeLinejoin="round" {...more} />);
  const id = `ml-${t.abbr}-${t.main.slice(1)}-${way}-${on.slice(1)}-${Math.round(h)}`;
  let art;
  if (way === "patch") {
    // White, a breath of the ground, and one line round the whole word in the team's second colour. Small, the line sits straight on the letters.
    const line = small && wear.plain ? wear.shade : wear.pop;
    // Where that colour's dark there'd be two darks together, so the breath between is the field itself.
    const breath = apart(line, wear.shade) < 0.34 ? on : wear.shade;
    art = small ? (
      <>{all({ fill: line, stroke: line, strokeWidth: h < 18 ? 11 : 15 })}{all({ fill: wear.white })}</>
    ) : (
      <>{all({ fill: line, stroke: line, strokeWidth: 25 })}{all({ fill: breath, stroke: breath, strokeWidth: 13 })}{all({ fill: wear.white })}</>
    );
  } else if (way === "cut") {
    // One slash through the word, rising as the split does: white over the team's colour, and the lower half slipped forward along it.
    const lower = wear.bright ?? (!wear.plain && contrast(wear.pop, on) >= 2.4 ? wear.pop : wear.soft);
    const [y0, y1, gap] = [68, 36, small ? 7 : 5];
    const off = 20 * ((y0 - y1) / w);
    const [low, high] = [(k: number) => `-20 ${y0 + k + off}`, (k: number) => `${w + 20} ${y1 + k - off}`];
    art = (
      <>
        <clipPath id={`${id}-a`}><path d={`M-20-20H${w + 20}L${high(-gap / 2)}L${low(-gap / 2)}Z`} /></clipPath>
        <clipPath id={`${id}-b`}><path d={`M${low(gap / 2)}L${high(gap / 2)}V130H-20Z`} /></clipPath>
        <g clipPath={`url(#${id}-a)`}>{all({ fill: wear.white })}</g>
        <g transform="translate(-3 0)"><g clipPath={`url(#${id}-b)`}>{all({ fill: lower })}</g></g>
      </>
    );
  } else {
    // A solid block standing out of the card, its side running back down the split's own slant.
    const face = wear.bright ?? wear.white;
    const own = wear.bright || wear.plain ? wear.under : wear.pop;
    // A silver's too near white to be its side: it goes a step down. And a light side has a line between it and the face, so the letters stay sharp.
    const side = contrast(face, own) < 2.2 && lch(own).c < 0.045 ? darker(own, 0.78) : own;
    const edge = contrast(face, side) < 3 ? darker(side, 0.55) : side;
    const [n, deepBy] = [small ? 4 : 9, small ? 13 : 17];
    art = (
      <>
        {Array.from({ length: n }, (_, i) => <g key={i}>{all({ fill: side, stroke: side, strokeWidth: 2.5 }, (-0.4 * deepBy * (n - i)) / n, (deepBy * (n - i)) / n)}</g>)}
        {edge !== side && all({ fill: edge, stroke: edge, strokeWidth: small ? 5 : 3.5 })}
        {all({ fill: face })}
      </>
    );
  }
  return (
    <svg data-letters={t.abbr} viewBox={`0 0 ${w.toFixed(1)} 100`} width={((w * h) / 100).toFixed(2)} height={h} className={className} style={{ overflow: "visible", flex: "none", display: "block", ...style }} role="img" aria-label={t.abbr} data-room={`${up} ${right} ${down} ${left}`}>
      {art}
    </svg>
  );
}
