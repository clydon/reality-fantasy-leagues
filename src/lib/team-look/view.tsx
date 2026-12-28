// A team's letters, a sport's mark and a game's card, on a React page (draw.ts draws them; colours.ts says in what). Nothing of the app's is in here, only React, so the party and the front page bundle the same file.
// Somebody's own picture for a team always comes before its letters: the app's TeamMark and HalfLogo (sports/parts.tsx, team-half.tsx) see to that and draw these where there's none; a card is handed the picture.
import { memo, type CSSProperties, type ReactNode } from "react";
import { fieldOf, GROUND, sidesOf, teamLook, type Team } from "./colours";
import { lettersInside, markInside, splitOf, sportOf, wideOf, type Sport } from "./draw";

/** What anything that draws a team is told of it. */
export interface TeamColours { abbr: string | null | undefined; color: string | null | undefined; alt?: string | null }

/** A team's letters. `h`: how high in px. `on`: the colour behind them (its own field, unless it's said). `most`: the room there is across; three wide letters step down to it. */
export const Letters = memo(function Letters({ abbr, color, alt, h, on, most, className = "", style }: TeamColours & { h: number; on?: string; most?: number; className?: string; style?: CSSProperties }) {
  const t = teamLook({ abbr, color, alt });
  const wide = wideOf(t.abbr);
  const high = most ? Math.min(h, most / wide) : h;
  return (
    <svg data-letters={t.abbr} aria-hidden viewBox={`0 0 ${Math.round(wide * 1000)} 1000`} width={Math.round(wide * high * 10) / 10} height={Math.round(high * 10) / 10} className={className} style={{ overflow: "visible", flex: "none", display: "block", ...style }} dangerouslySetInnerHTML={{ __html: lettersInside(t, on ?? fieldOf(t), high < 26) }} />
  );
});

/** The same, filling a box somebody else has sized (a mark's square, a logo's place): as wide and as high as it goes, in the middle or at one edge. */
export const LettersIn = memo(function LettersIn({ abbr, color, alt, on, small = true, at = "mid", className = "", style }: TeamColours & { on?: string; small?: boolean; at?: "mid" | "left" | "right"; className?: string; style?: CSSProperties }) {
  const t = teamLook({ abbr, color, alt });
  return (
    <svg data-letters={t.abbr} aria-hidden viewBox={`0 0 ${Math.round(wideOf(t.abbr) * 1000)} 1000`} preserveAspectRatio={at === "left" ? "xMinYMid" : at === "right" ? "xMaxYMid" : "xMidYMid"} className={className} style={{ overflow: "visible", display: "block", ...style }} dangerouslySetInnerHTML={{ __html: lettersInside(t, on ?? fieldOf(t), small) }} />
  );
});

/** A sport's mark. `ring`: the split opens round it. `cut`: what shows through its lines, where it isn't the page. */
export const SportMark = memo(function SportMark({ sport, size, color, cut, ring = false, className = "", style }: { sport: Sport; size: number; color?: string; cut?: string; ring?: boolean; className?: string; style?: CSSProperties }) {
  return <svg data-sport-mark={sport} aria-hidden viewBox="-4 -4 108 108" width={size} height={size} className={className} style={{ display: "block", flex: "none", overflow: "visible", ...style }} dangerouslySetInnerHTML={{ __html: markInside(sport, { small: size < 24, color, cut, ring: ring ? (size < 40 ? 15 : 12) : 0 }) }} />;
});

export type State = { is: "live"; at?: string } | { is: "soon"; at: string } | { is: "score"; away: number; home: number; at: string; live?: boolean } | { is: "hidden" };
export interface CardTeam extends TeamColours { /** Somebody's own picture of it, drawn whole in the letters' place. */ picture?: ReactNode }
export interface CardGame { league: string; away: CardTeam; home: CardTeam; state?: State }

const num: CSSProperties = { fontStyle: "italic", fontWeight: 900, fontStretch: "100%", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em" };
const Dot = ({ size }: { size: number }) => <i style={{ width: size, height: size, borderRadius: 99, background: "#ff4d5e", flex: "none" }} />;

/** What's true of a game now, along a card's foot: one place at every size. */
function Foot({ s, h, px }: { s: State; h: number; px: number }) {
  const row: CSSProperties = { height: h, display: "flex", alignItems: "center", justifyContent: "center", gap: px * 0.45, background: GROUND, color: "#f3f6fb", fontSize: px, fontWeight: 700, lineHeight: 1, whiteSpace: "nowrap" };
  if (s.is === "live") return <span style={row}><Dot size={px * 0.6} />{s.at ?? "Live"}</span>;
  if (s.is === "soon") return <span style={row}>{s.at}</span>;
  if (s.is === "hidden") return <span style={{ ...row, color: "#aab3c6" }}>Score hidden</span>;
  return (
    <span style={{ ...row, justifyContent: "space-between", padding: `0 ${px * 0.8}px` }}>
      <b style={{ ...num, fontSize: px * 1.35 }}>{s.away}</b>
      <span style={{ display: "flex", alignItems: "center", gap: px * 0.35, fontSize: px * 0.92, color: "#aab3c6" }}>{s.live && <Dot size={px * 0.5} />}{s.at}</span>
      <b style={{ ...num, fontSize: px * 1.35 }}>{s.home}</b>
    </span>
  );
}

/** Two teams on their two fields, the split between them and the sport's mark on it. `lay`: a tall one steps its teams corner to corner, a wide one sets them side by side (and fills whatever height it's given
 *  where `h` is left out). */
export function Versus({ g, w, h, letters, mark, lay = "across", pad, className = "", style }: { g: CardGame; w: number; h?: number; letters: number; mark: number; lay?: "across" | "corners"; pad: number; className?: string; style?: CSSProperties }) {
  const kits: [Team, Team] = [teamLook(g.away), teamLook(g.home)];
  const fields = sidesOf(...kits);
  const sport = sportOf(g.league);
  const seat = sport ? mark : 6;
  const tall = h ?? 60;
  // Three wide letters step down to the room there is, so they never cross the split.
  const fit = lay === "across" ? w / 2 - seat * 0.5 - pad * 1.5 : w / 2 + tall * 0.1 - pad;
  const side = (i: 0 | 1) => {
    const t = i ? g.home : g.away;
    const high = Math.min(letters, fit / wideOf(kits[i].abbr));
    const box = Math.round(letters * (lay === "across" ? 1.75 : 1.5));
    const [bw, bh] = t.picture ? [box, box] : [wideOf(kits[i].abbr) * high, high];
    const x = lay === "across" ? (w / 2 - seat * 0.42) / 2 + 1 - bw / 2 : pad;
    return (
      <span key={i} style={{ position: "absolute", [i ? "right" : "left"]: x, ...(lay === "across" ? { top: "50%", marginTop: -bh / 2 } : i ? { bottom: pad } : { top: pad }), width: bw, height: bh }}>
        {t.picture ?? <Letters {...pick(t)} h={high} on={fields[i]} />}
      </span>
    );
  };
  return (
    <span data-versus aria-hidden className={className} style={{ position: "relative", display: "block", flex: "none", width: w, height: h, overflow: "hidden", background: splitOf(fields[0], fields[1], Math.max(1.5, Math.min(5, tall * 0.022))), ...style }}>
      {side(0)}
      {side(1)}
      {sport && <SportMark sport={sport} size={mark} ring style={{ position: "absolute", left: "50%", top: "50%", margin: -mark / 2 }} />}
    </span>
  );
}
const pick = ({ abbr, color, alt }: TeamColours): TeamColours => ({ abbr, color, alt });

const SIZES = {
  tile: { w: 89, h: 128, foot: 24, px: 12, letters: 23, mark: 30, lay: "corners", pad: 9 },
  wide: { w: 186, h: 96, foot: 25, px: 13, letters: 28, mark: 31, lay: "across", pad: 10 },
  half: { w: 412, h: 372, foot: 56, px: 20, letters: 88, mark: 82, lay: "corners", pad: 24 },
} as const;

/** A game's card: who's playing, what sport, and what's true of it now, in that order at every size. Its foot's ground is the score bug's, so its words read on anybody's colours; with no `state` it's all field. */
export function GameCard({ g, size, w: wide, h: high, className = "" }: { g: CardGame; size: keyof typeof SIZES; w?: number; h?: number; className?: string }) {
  const s = SIZES[size];
  const [w, h] = [wide ?? s.w, high ?? s.h];
  const foot = g.state ? s.foot : 0;
  return (
    <span data-card={size} className={className} style={{ display: "block", width: w, height: h, borderRadius: size === "half" ? 0 : 3, overflow: "hidden", flex: "none", background: GROUND }}>
      <Versus g={g} w={w} h={h - foot} letters={s.letters} mark={s.mark} lay={s.lay} pad={s.pad} />
      {g.state && <Foot s={g.state} h={foot} px={s.px} />}
    </span>
  );
}
