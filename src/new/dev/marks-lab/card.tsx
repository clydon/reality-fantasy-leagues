// A game's card: the two teams on their two fields, the split between them with the sport's mark on it, and along the foot what's true of it now (live, its time, the score, or that the score's hidden).
// The same three things at every size, in the same order: who's playing, what sport, then the state. The foot is the score bug's own ground, so its words read on any team's colours.
import type { CSSProperties, ReactNode } from "react";
import { GROUND, sidesOf } from "./colours";
import { Letters, widthOf, type Way } from "./letters";
import { SLANT, SportMark, type Family } from "./marks";
import type { League, Team } from "./teams";

export type State = { is: "live"; at?: string } | { is: "soon"; at: string } | { is: "score"; away: number; home: number; at: string; live?: boolean } | { is: "hidden" };
export interface Game { league: League; away: Team; home: Team; state: State; /** The couch's own picture for a team, where somebody has put one up. */ logos?: { away?: ReactNode; home?: ReactNode } }

const num: CSSProperties = { fontStyle: "italic", fontWeight: 900, fontStretch: "100%", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em" };
const words: CSSProperties = { fontWeight: 700, letterSpacing: "0.005em" };
const Dot = ({ size }: { size: number }) => <i style={{ width: size, height: size, borderRadius: 99, background: "#ff4d5e", flex: "none" }} />;

function Foot({ s, h, px }: { s: State; h: number; px: number }) {
  const row: CSSProperties = { height: h, display: "flex", alignItems: "center", justifyContent: "center", gap: px * 0.45, background: GROUND, color: "#f3f6fb", fontSize: px, lineHeight: 1, whiteSpace: "nowrap", ...words };
  if (s.is === "live") return <div style={row}><Dot size={px * 0.6} />Live</div>;
  if (s.is === "soon") return <div style={row}>{s.at}</div>;
  if (s.is === "hidden") return <div style={{ ...row, color: "#aab3c6" }}>Score hidden</div>;
  return (
    <div style={{ ...row, justifyContent: "space-between", padding: `0 ${px * 0.8}px` }}>
      <b style={{ ...num, fontSize: px * 1.35 }}>{s.away}</b>
      <span style={{ display: "flex", alignItems: "center", gap: px * 0.35, fontSize: px * 0.92, color: "#aab3c6" }}>{s.live && <Dot size={px * 0.5} />}{s.at}</span>
      <b style={{ ...num, fontSize: px * 1.35 }}>{s.home}</b>
    </div>
  );
}

/** The two fields, the split and the mark. `lay`: a tall one steps its teams corner to corner, a wide one sets them side by side. */
export function Fields({ g, way, family, w, h, letters, mark, lay = "across", pad }: { g: Game; way: Way; family: Family; w: number; h: number; letters: number; mark: number; lay?: "across" | "corners"; pad: number }) {
  const [a, b] = sidesOf(g.away, g.home);
  const lean = (h * SLANT) / 2;
  const [top, foot] = [w / 2 + lean, w / 2 - lean];
  const seam = Math.max(1.5, Math.min(5, h * 0.022));
  const fit = lay === "across" ? w / 2 - mark * 0.5 - pad * 1.5 : w / 2 + lean * 0.5 - pad;
  const side = (t: Team, on: string, edge: "left" | "right", logo?: ReactNode) => {
    // Three wide ones (WSH) step down to the room there is, so they never cross the split.
    const size = Math.min(letters, fit / widthOf(t.abbr));
    const lw = widthOf(t.abbr) * size;
    const box = Math.round(letters * (lay === "across" ? 1.75 : 1.5));
    const high = logo ? box : size;
    const y = lay === "across" ? (h - high) / 2 : edge === "left" ? pad : h - pad - high;
    // Side by side, each word sits in the middle of the room it has at that height.
    const mid = edge === "left" ? (w / 2 - mark * 0.42) / 2 + 1 : w - (w / 2 - mark * 0.42) / 2 - 1;
    const x = lay === "across" ? mid - (logo ? box : lw) / 2 : edge === "left" ? pad : w - pad - (logo ? box : lw);
    return <div style={{ position: "absolute", left: x, top: y }}>{logo ? <div style={{ width: box, height: box }}>{logo}</div> : <Letters t={t} way={way} h={size} on={on} />}</div>;
  };
  return (
    <div style={{ position: "relative", width: w, height: h, overflow: "hidden", background: GROUND }}>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0, display: "block" }}>
        <path d={`M0 0H${top}L${foot} ${h}H0Z`} fill={a} />
        <path d={`M${w} 0H${top}L${foot} ${h}H${w}Z`} fill={b} />
        <path d={`M${top} 0L${foot} ${h}`} stroke={GROUND} strokeWidth={seam} />
      </svg>
      {side(g.away, a, "left", g.logos?.away)}
      {side(g.home, b, "right", g.logos?.home)}
      <Seat w={w} h={h} mark={mark} family={family} league={g.league} />
    </div>
  );
}

/** Where the mark sits: the split opens round it, by the split's own width. */
function Seat({ w, h, mark, family, league }: { w: number; h: number; mark: number; family: Family; league: League }) {
  return (
    <div style={{ position: "absolute", left: w / 2 - mark / 2, top: h / 2 - mark / 2 }}>
      <SportMark league={league} family={family} size={mark} ring={GROUND} />
    </div>
  );
}

const SIZES = {
  tile: { w: 89, h: 128, foot: 24, px: 12, letters: 23, mark: 30, lay: "corners", pad: 9 },
  wide: { w: 186, h: 96, foot: 25, px: 13, letters: 28, mark: 31, lay: "across", pad: 10 },
  half: { w: 412, h: 372, foot: 56, px: 20, letters: 88, mark: 82, lay: "corners", pad: 24 },
} as const;

export function GameCard({ g, size, way, family, w: wide }: { g: Game; size: keyof typeof SIZES; way: Way; family: Family; w?: number }) {
  const s = SIZES[size];
  const w = wide ?? s.w;
  return (
    <div data-card={size} style={{ width: w, height: s.h, borderRadius: size === "half" ? 0 : 3, overflow: "hidden", flex: "none", boxShadow: size === "half" ? undefined : "inset 0 0 0 1px #212839", background: GROUND }}>
      <Fields g={g} way={way} family={family} w={w} h={s.h - s.foot} letters={s.letters} mark={s.mark} lay={s.lay} pad={s.pad} />
      <Foot s={g.state} h={s.foot} px={s.px} />
    </div>
  );
}

/** One in a list: its two teams small on their fields, then in words, and the state at the end. */
export function GameRow({ g, way, family, names }: { g: Game; way: Way; family: Family; names: [string, string] }) {
  const s = g.state;
  return (
    <div data-card="row" style={{ display: "flex", alignItems: "center", gap: 12, height: 60, background: "#131824", borderRadius: 3, overflow: "hidden", paddingRight: 12, color: "#f3f6fb" }}>
      <Fields g={g} way={way} family={family} w={132} h={60} letters={18} mark={22} pad={6} />
      <span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: 1.25, fontWeight: 600 }}>{names[0]}<br />{names[1]}</span>
      {s.is === "score" ? (
        <span style={{ textAlign: "right", ...num, fontSize: 17, lineHeight: 1.15 }}>{s.away}<br />{s.home}</span>
      ) : (
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, ...words, color: s.is === "live" ? "#f3f6fb" : "#aab3c6" }}>{s.is === "live" && <Dot size={8} />}{s.is === "live" ? "Live" : s.is === "soon" ? s.at : "Score hidden"}</span>
      )}
    </div>
  );
}
