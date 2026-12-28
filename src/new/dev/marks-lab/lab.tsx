// The team marks round's pictures, one a frame: ?f=letters | marks | cards | cards-2 | all. Drawn by scripts/dev-test/marks-lab-shots.js, which needs no server; lab-static.js opens it too.
// First round, to choose from: nothing here is used by the app yet.
import type { CSSProperties, ReactNode } from "react";
import { fieldOf, GROUND, sidesOf } from "./colours";
import { GameCard, GameRow, type Game, type State } from "./card";
import { Letters, type Way } from "./letters";
import { LEAGUES, SLANT, SportMark, type Family } from "./marks";
import { team, TEAMS, type League, type Team } from "./teams";

const page: CSSProperties = { width: 412, background: GROUND, color: "#f3f6fb", fontFamily: "Archivo, system-ui, sans-serif", padding: "18px 16px 22px", boxSizing: "border-box" };
const H = ({ children, sub }: { children: ReactNode; sub?: string }) => (
  <div style={{ margin: "0 0 12px" }}>
    <b style={{ display: "block", fontSize: 24, fontWeight: 900, fontStretch: "62%", textTransform: "uppercase", letterSpacing: ".01em", lineHeight: 1 }}>{children}</b>
    {sub && <span style={{ display: "block", marginTop: 5, fontSize: 14, color: "#aab3c6", lineHeight: 1.35 }}>{sub}</span>}
  </div>
);

const WAYS: [Way, string, string][] = [
  ["patch", "A. Outlined", "White letters, a line round them in the team’s second colour."],
  ["cut", "B. Cut", "One slash through the word, in both colours."],
  ["block", "C. Block", "Solid letters standing off the card."],
];
/** The eight that break things: two reds, two of the same navy, black and silver, white and green, yellow, and a second colour close to its first. */
const HARD: [League, string, string][] = [["nfl", "ARI", "SF"], ["nfl", "DAL", "NE"], ["nfl", "LV", "NYJ"], ["nhl", "PIT", "VAN"]];

function Pair({ a, b, way, w = 186, h = 76, letters = 34 }: { a: Team; b: Team; way: Way; w?: number; h?: number; letters?: number }) {
  const [x, y] = sidesOf(a, b);
  const lean = (h * SLANT) / 2;
  const cell = (t: Team, on: string, left: boolean) => <span style={{ position: "absolute", top: 0, bottom: 0, [left ? "left" : "right"]: 0, width: "50%", display: "grid", placeItems: "center", paddingRight: left ? 4 : 0, paddingLeft: left ? 0 : 4 }}><Letters t={t} way={way} h={letters} on={on} /></span>;
  return (
    <div style={{ position: "relative", width: w, height: h, overflow: "hidden", borderRadius: 3 }}>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
        <path d={`M0 0H${w / 2 + lean}L${w / 2 - lean} ${h}H0Z`} fill={x} />
        <path d={`M${w} 0H${w / 2 + lean}L${w / 2 - lean} ${h}H${w}Z`} fill={y} />
        <path d={`M${w / 2 + lean} 0L${w / 2 - lean} ${h}`} stroke={GROUND} strokeWidth={2} />
      </svg>
      {cell(a, x, true)}
      {cell(b, y, false)}
    </div>
  );
}

const LettersFrame = ({ way, big = "SF" }: { way: (typeof WAYS)[number]; big?: string }) => {
  const [w, name, sub] = way;
  const hard = HARD.flatMap(([l, a, b]) => [team(l, a), team(l, b)]);
  const t = team("nfl", big);
  return (
    <div data-frame={`letters-${w}`} style={page}>
      <H sub={sub}>{name}</H>
      <div style={{ display: "grid", placeItems: "center", height: 150, background: fieldOf(t), borderRadius: 3, marginBottom: 8 }}><Letters t={t} way={w} h={92} on={fieldOf(t)} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{HARD.map(([l, a, b]) => <Pair key={a} a={team(l, a)} b={team(l, b)} way={w} />)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", marginTop: 8, borderRadius: 3, overflow: "hidden" }}>{HARD.flatMap(([l, a, b]) => [[team(l, a), team(l, b)], [team(l, b), team(l, a)]]).map(([x, on]) => <span key={x.abbr} style={{ height: 44, display: "grid", placeItems: "center", background: fieldOf(on) }}><Letters t={x} way={w} h={17} on={fieldOf(on)} /></span>)}</div>
      <span style={{ display: "block", marginTop: 6, fontSize: 13, color: "#aab3c6" }}>Each on the other one’s colour</span>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "20px 4px 18px" }}>{hard.slice(0, 4).map((x) => <Letters key={x.abbr} t={x} way={w} h={30} on={GROUND} />)}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 4px 18px" }}>{hard.slice(4).map((x) => <Letters key={x.abbr} t={x} way={w} h={30} on={GROUND} />)}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 4px" }}>{hard.map((x) => <Letters key={x.abbr} t={x} way={w} h={14} on={GROUND} />)}</div>
    </div>
  );
};

const FAMILIES: [Family, string, string][] = [["split", "1. On the split", "The card’s own split runs through each one."], ["plate", "2. Close up", "The ball so near it fills our slanted tag."]];
function MarksFrame() {
  const on = [fieldOf(team("nfl", "DET")), fieldOf(team("nba", "CLE"))];
  return (
    <div data-frame="marks" style={page}>
      {FAMILIES.map(([f, name, sub], i) => (
        <div key={f} style={{ marginTop: i ? 30 : 0 }}>
          <H sub={sub}>{name}</H>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "22px 0", placeItems: "center", margin: "18px 0 20px" }}>{LEAGUES.map((l) => <SportMark key={l} league={l} family={f} size={112} />)}</div>
          {on.map((c) => <div key={c} style={{ display: "flex", justifyContent: "space-around", alignItems: "center", background: c, height: 68, borderRadius: 3, marginBottom: 8 }}>{LEAGUES.map((l) => <SportMark key={l} league={l} family={f} size={40} />)}</div>)}
          <div style={{ display: "flex", justifyContent: "space-around", alignItems: "center", height: 34 }}>{LEAGUES.map((l) => <SportMark key={l} league={l} family={f} size={24} />)}{LEAGUES.map((l) => <SportMark key={l} league={l} family={f} size={16} />)}</div>
        </div>
      ))}
      <div style={{ marginTop: 28 }}><H sub="Or a skater for hockey.">The other hockey</H></div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around" }}><SportMark league="nhl" family="split" size={112} skater /><SportMark league="nhl" family="split" size={40} skater /><SportMark league="nhl" family="split" size={24} skater /><SportMark league="nhl" family="split" size={16} skater /></div>
    </div>
  );
}

/** A picture a couch might have put up for its team: made up, a finished square on the team's colour as every one of theirs is. */
const Heron = ({ on }: { on: string }) => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: "block", borderRadius: 3 }}>
    <rect width="100" height="100" fill={on} />
    <circle cx="50" cy="50" r="46" fill="#f4e9d0" />
    <path d="M58 16C47 13 40 20 41 29C42 38 52 41 52 50C52 58 40 58 30 66C44 70 66 70 74 56C78 48 72 40 63 36C57 33 52 30 54 25L84 27Z" fill="#c4502e" />
    <path d="M50 68L46 90M58 67L60 90" stroke="#26344f" strokeWidth="4" />
    <circle cx="51" cy="22" r="2.4" fill="#f4e9d0" />
  </svg>
);

const G = (league: League, a: string, h: string, state: State): Game => ({ league, away: team(league, a), home: team(league, h), state });
const WALL = [G("nfl", "NYG", "DET", { is: "live" }), G("nba", "CLE", "BOS", { is: "soon", at: "7:30" }), G("mlb", "LAD", "SD", { is: "score", away: 4, home: 2, at: "", live: true }), G("nhl", "LA", "VAN", { is: "hidden" })];
const WIDE = [G("nfl", "ARI", "SF", { is: "soon", at: "4:25" }), G("nba", "GS", "PHX", { is: "score", away: 88, home: 91, at: "4th", live: true }), G("mlb", "NYY", "BOS", { is: "score", away: 3, home: 5, at: "Final" }), G("nhl", "PIT", "BOS", { is: "hidden" })];
const ROWS: [Game, [string, string]][] = [[G("nfl", "GB", "LV", { is: "live" }), ["Packers", "Raiders"]], [G("nba", "NY", "OKC", { is: "soon", at: "8:00" }), ["Knicks", "Thunder"]], [G("mlb", "KC", "SEA", { is: "score", away: 1, home: 6, at: "Final" }), ["Royals", "Mariners"]], [G("nhl", "TOR", "TB", { is: "hidden" }), ["Maple Leafs", "Lightning"]]];

function CardsFrame({ name, way, family }: { name: string; way: Way; family: Family }) {
  const p = { way, family };
  const halves = [G("nfl", "NYG", "DET", { is: "score", away: 17, home: 20, at: "3rd 4:12", live: true }), G("mlb", "CHC", "STL", { is: "live" })];
  const own = G("nfl", "NYG", "DET", { is: "live" });
  own.logos = { home: <Heron on={sidesOf(own.away, own.home)[1]} /> };
  return (
    <div data-frame={name} style={{ ...page, paddingLeft: 0, paddingRight: 0 }}>
      <div style={{ padding: "0 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>{WALL.map((g) => <GameCard key={g.league} g={g} size="tile" {...p} />)}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>{WIDE.map((g) => <GameCard key={g.league} g={g} size="wide" {...p} />)}</div>
        <div style={{ display: "grid", gap: 8, marginBottom: 18 }}>{ROWS.map(([g, n]) => <GameRow key={g.league} g={g} names={n} {...p} />)}</div>
      </div>
      <GameCard g={halves[0]} size="half" {...p} />
      <div style={{ height: 14 }} />
      <GameCard g={halves[1]} size="half" {...p} />
      <div style={{ padding: "22px 16px 0" }}>
        <H sub="Detroit has a picture somebody put up. It stays as it is.">With your own logo</H>
        <div style={{ display: "flex", gap: 8 }}><GameCard g={own} size="tile" {...p} /><GameCard g={own} size="wide" w={283} {...p} /></div>
        <p style={{ margin: "18px 0 0", fontSize: 13, color: "#aab3c6" }}>Every score here is made up.</p>
      </div>
    </div>
  );
}

/** Every team of the four leagues on its own colour, to look for one that's come out wrong. */
const AllFrame = ({ way }: { way: Way }) => (
  <div data-frame={`all-${way}`} style={{ ...page, width: 900 }}>
    {LEAGUES.map((l) => <div key={l} style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 4, marginBottom: 12 }}>{TEAMS[l].map((t) => <div key={t.abbr} style={{ background: fieldOf(t), height: 50, display: "grid", placeItems: "center" }}><Letters t={t} way={way} h={24} on={fieldOf(t)} /></div>)}</div>)}
  </div>
);

export function Lab({ q }: { q: Record<string, string | undefined> }) {
  const f = q.f ?? "letters";
  const way = (q.way ?? "patch") as Way;
  const family = (q.family ?? "split") as Family;
  if (f === "marks") return <MarksFrame />;
  if (f === "cards") return <CardsFrame name="cards" way={way} family={family} />;
  if (f === "all") return <AllFrame way={way} />;
  return <div data-frame="letters">{WAYS.map((w) => <LettersFrame key={w[0]} way={w} />)}</div>;
}
