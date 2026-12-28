// A sport's mark: one flat colour, by one hand. Two families to choose from. "Split": the thing itself, turned so the card's own split runs down it: the football's laces, the basketball's straight seam, between
// the baseball's two rows of stitches, the hockey stick's shaft. "Plate": the thing seen so close it fills our slanted tag (the one round YOUR in our name).
import { useId, type CSSProperties } from "react";
import type { League } from "./teams";

export type Family = "split" | "plate";
export const LEAGUES: League[] = ["nfl", "nba", "mlb", "nhl"];
/** The split leans this far for each step up: every cut here is the same one. */
export const SLANT = 0.4;
const TURN = 21.8;

const K = { fill: "none", stroke: "#000", strokeLinecap: "butt" } as const;
const W = "#fff";

/** A chevron stitch at each angle along a baseball's seam: the seam's a circle of radius `r` about (cx, cy), and its stitches point down it. */
function stitches(cx: number, cy: number, r: number, from: number, to: number, n: number, out: number, flip = 1) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((from + ((to - from) * (i + 0.5)) / n) * Math.PI) / 180;
    const b = a + (flip * out * 0.62) / r;
    const p = (k: number, q: number) => `${(cx + k * Math.cos(q)).toFixed(1)} ${(cy + k * Math.sin(q)).toFixed(1)}`;
    return `M${p(r - out, b)}L${p(r, a)}L${p(r + out, b)}`;
  }).join("");
}

/** A baseball's seam and its stitches, bulging `way` (1 to the right), its middle at (x, 50). */
const seam = (x: number, r: number, way: 1 | -1, n: number, half: number, out: number) => stitches(x - way * r, 50, r, way > 0 ? -half : 180 - half, way > 0 ? half : 180 + half, n, out, way);
const TURNED = `rotate(${TURN} 50 50)`;
const PLATE = "M36.500 0H103.500Q106.500 0 105.500 3L67.500 97Q66.500 100 63.500 100H-3.500Q-6.500 100 -5.500 97L32.500 3Q33.500 0 36.500 0Z";
/** The puck and stick, the shaft on the split's own line. */
const STICK = "M82 0H97L64 82.500Q59.500 94 47 94H13Q1 94 1 83.500Q1 74 11 72.500L44 68Q53.500 66.500 57 59.500Z";
const PUCK = "M69 78.500C69 73 98 73 98 78.500V88.500C98 95.500 69 95.500 69 88.500Z";

/** Its outside, for the ground the split opens round it. */
function Outside({ league, family }: { league: League; family: Family }) {
  if (family === "plate") return <path d={PLATE} />;
  if (league === "nhl") return <path d={STICK + PUCK} />;
  return league === "nfl" ? <path d="M50-3C76 13 82 32 82 50S76 87 50 103C24 87 18 68 18 50S24 13 50-3Z" transform={TURNED} /> : <circle cx="50" cy="50" r="49" />;
}

function Shape({ league, family, small }: { league: League; family: Family; small: boolean }) {
  const s = small ? 1.4 : 1;
  const plate = family === "plate";
  return (
    <>
      <g fill={W}><Outside league={league} family={family} /></g>
      {league === "nhl" && !plate && (
        <>
          <path {...K} strokeWidth={4.5 * s} d={small ? "M34 60L18 100" : "M24 62L10 97M36 62L22 97M48 62L34 97"} />
          <path {...K} strokeWidth={4 * s} d="M66 80.500C72 86 95 86 101 80.500" />
        </>
      )}
      {league === "nhl" && plate && (
        // Near enough that the shaft runs off the top.
        <g transform="translate(9.500 21) scale(.61)">
          <path fill="#000" d={STICK.replace("M82 0H97", "M98-40H113")} />
          <path fill="#000" d={PUCK} />
          {!small && <path {...K} stroke={W} strokeWidth={6} d="M26 60L11 97M41 60L26 97" />}
          <path {...K} stroke={W} strokeWidth={5} d="M66 80.500C72 86 95 86 101 80.500" />
        </g>
      )}
      {league !== "nhl" && (
        <g transform={TURNED}>
          {league === "nfl" && !plate && (
            <>
              <path {...K} strokeWidth={5.5 * s} d="M16 23Q50 9 84 23M16 77Q50 91 84 77" />
              <path {...K} strokeWidth={5.5 * s} d={small ? "M50 27V73M36 41H64M36 59H64" : "M50 28V72M37 35H63M37 45H63M37 55H63M37 65H63"} />
            </>
          )}
          {league === "nfl" && plate && <path {...K} strokeWidth={8 * (small ? 1.2 : 1)} d={small ? "M50-10V110M31 36H69M31 64H69" : "M50-10V110M32 23H68M32 41H68M32 59H68M32 77H68"} />}
          {league === "nba" && !plate && <path {...K} strokeWidth={5.5 * s} d="M50-2V102M-2 50H102M17 4Q47 50 17 96M83 4Q53 50 83 96" />}
          {league === "nba" && plate && <path {...K} strokeWidth={7 * (small ? 1.2 : 1)} d="M50-10V110M0 50H100M14-8Q50 50 14 108M86-8Q50 50 86 108" />}
          {league === "mlb" && !plate && (
            <>
              <path {...K} strokeWidth={4.2 * s} d="M-8 5.500A46 46 0 0 1-8 94.500M108 5.500A46 46 0 0 0 108 94.500" transform="translate(3.500 0) scale(.93 1)" />
              {small ? <path {...K} strokeWidth={6} d="M19 33L41 28M22 50H44M19 67L41 72M81 33L59 28M78 50H56M81 67L59 72" /> : <path {...K} strokeWidth={4.2} d={`${seam(32, 46, 1, 5, 42, 8)}${seam(68, 46, -1, 5, 42, 8)}`} />}
            </>
          )}
          {league === "mlb" && plate && (
            <>
              <circle {...K} cx="-16" cy="50" r="75" strokeWidth={6.5 * (small ? 1.2 : 1)} />
              {small ? <path {...K} strokeWidth={8.5} d="M40 24L68 14M43 50H75M40 76L68 86" /> : <path {...K} strokeWidth={6.5} d={seam(59, 75, 1, 5, 42, 14)} />}
            </>
          )}
        </g>
      )}
    </>
  );
}

/** Tried beside the puck and stick: a skater, for the owner to compare. */
const Skater = () => (
  <g fill="none" stroke={W} strokeWidth="13" strokeLinejoin="round" strokeLinecap="butt" transform="translate(4 2) scale(.9)">
    <circle cx="35" cy="14" r="10" fill={W} stroke="none" />
    <path d="M36 32L68 45" strokeWidth="21" strokeLinecap="round" />
    <path d="M68 47L46 62L54 86" />
    <path d="M70 46L82 66L98 76" />
    <path d="M36 34L28 54L42 58" strokeWidth="10" />
    <path d="M46 44L6 92H-4" strokeWidth="6" />
    <path d="M43 94H67M99 89L111 71" strokeWidth="6" />
  </g>
);

/** `size`: how high it is in px. */
export function SportMark({ league, family, size, color = "#fff", ring, skater = false, style }: { league: League; family: Family; size: number; color?: string; /** The ground it opens round itself, on a split. */ ring?: string; skater?: boolean; style?: CSSProperties }) {
  const id = useId();
  return (
    <svg data-sport={league} viewBox="-4 -4 108 108" width={size} height={size} style={{ display: "block", flex: "none", overflow: "visible", ...style }} aria-hidden>
      {ring && <g fill={ring} stroke={ring} strokeWidth={size < 40 ? 15 : 12} strokeLinejoin="round"><Outside league={league} family={family} /></g>}
      <mask id={id} maskUnits="userSpaceOnUse" x="-20" y="-20" width="140" height="140" style={{ maskType: "luminance" }}>
        {skater ? <Skater /> : <Shape league={league} family={family} small={size < 24} />}
      </mask>
      <rect x="-20" y="-20" width="140" height="140" fill={color} mask={`url(#${id})`} />
    </svg>
  );
}
