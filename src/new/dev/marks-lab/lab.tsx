// Every team's letters, the sports' marks and the cards they make, at the sizes the app has them (src/lib/team-look, the owner's pick of 2026-12-28): ?f=letters | marks | cards | all. Drawn by
// scripts/dev-test/marks-lab-shots.js, which needs no server; lab-static.js opens it too. A change to a letter, a colour rule or a mark is looked at here first: they're on every sports screen there is.
import type { CSSProperties, ReactNode } from "react";
import { fieldOf, GROUND, teamLook } from "@/lib/team-look/colours";
import type { Sport } from "@/lib/team-look/draw";
import { SECONDS } from "@/lib/team-look/seconds";
import { GameCard, Letters, SportMark, Versus, type CardGame, type State } from "@/lib/team-look/view";

const page: CSSProperties = { width: 412, background: GROUND, color: "#f3f6fb", fontFamily: "Archivo, system-ui, sans-serif", padding: "18px 16px 22px", boxSizing: "border-box" };
const H = ({ children }: { children: ReactNode }) => <b style={{ display: "block", margin: "0 0 12px", fontSize: 24, fontWeight: 900, fontStretch: "62%", textTransform: "uppercase", letterSpacing: ".01em", lineHeight: 1 }}>{children}</b>;
/** Each of the four leagues' teams once: Pittsburgh's three share theirs. */
const TEAMS = Object.entries(SECONDS).map(([k, alt]) => ({ abbr: k.slice(0, -6), color: k.slice(-6), alt }));
const T = (abbr: string, color: string) => TEAMS.find((t) => t.abbr === abbr && t.color === color) ?? { abbr, color, alt: null };
const [ARI, SF, DAL, NE, LV, NYJ, PIT, VAN] = [T("ARI", "a40227"), T("SF", "aa0000"), T("DAL", "002a5c"), T("NE", "002a5c"), T("LV", "000000"), T("NYJ", "115740"), T("PIT", "000000"), T("VAN", "003e7e")];
const [NYG, DET, CLE, BOS, GS, PHX, LAD, SD] = [T("NYG", "003c7f"), T("DET", "0076b6"), T("CLE", "860038"), T("BOS", "008348"), T("GS", "fdb927"), T("PHX", "29127a"), T("LAD", "005a9c"), T("SD", "2f241d")];
/** Two reds, two of the same navy, black and silver, white and green, yellow on black. */
const HARD = [ARI, SF, DAL, NE, LV, NYJ, PIT, VAN];

const LettersFrame = () => (
  <div data-frame="letters" style={page}>
    <H>Letters</H>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{[0, 2, 4, 6].map((i) => <Versus key={i} g={{ league: "", away: HARD[i], home: HARD[i + 1] }} w={186} h={76} letters={34} mark={0} pad={6} style={{ borderRadius: 3 }} />)}</div>
    {[30, 14].map((h) => <div key={h} style={{ display: "flex", flexWrap: "wrap", gap: "14px 22px", margin: "20px 4px" }}>{HARD.map((t) => <Letters key={t.abbr} {...t} h={h} on={GROUND} />)}</div>)}
    <H>No second colour, no colour, four letters</H>
    <div style={{ display: "flex", gap: 14 }}>{[{ abbr: "IOWA", color: "000000" }, { abbr: "OKST", color: "fe5c00" }, { abbr: "MIZ", color: "f1b82d" }, { abbr: "TA&M", color: "500000" }, { abbr: "ZTR", color: null }].map((t) => <span key={t.abbr} style={{ width: 64, height: 48, display: "grid", placeItems: "center", background: fieldOf(teamLook(t)) }}><Letters {...t} h={22} most={52} /></span>)}</div>
  </div>
);
const SPORTS: Sport[] = ["football", "basketball", "baseball", "hockey"];
const MarksFrame = () => (
  <div data-frame="marks" style={page}>
    <H>Marks</H>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "22px 0", placeItems: "center", margin: "18px 0 20px" }}>{SPORTS.map((s) => <SportMark key={s} sport={s} size={112} />)}</div>
    {["#0076b6", "#860038"].map((c) => <div key={c} style={{ display: "flex", justifyContent: "space-around", alignItems: "center", background: c, height: 68, marginBottom: 8 }}>{SPORTS.map((s) => <SportMark key={s} sport={s} size={40} cut={c} />)}</div>)}
    <div style={{ display: "flex", justifyContent: "space-around", alignItems: "center", height: 34 }}>{[24, 16].flatMap((n) => SPORTS.map((s) => <SportMark key={`${n}${s}`} sport={s} size={n} />))}</div>
  </div>
);

/** A picture a couch might have put up: made up, a finished square on the team's colour as every one of theirs is. */
const Heron = () => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ display: "block", borderRadius: 3 }}>
    <rect width="100" height="100" fill="#0076b6" />
    <circle cx="50" cy="50" r="46" fill="#f4e9d0" />
    <path d="M58 16C47 13 40 20 41 29C42 38 52 41 52 50C52 58 40 58 30 66C44 70 66 70 74 56C78 48 72 40 63 36C57 33 52 30 54 25L84 27Z" fill="#c4502e" />
    <path d="M50 68L46 90M58 67L60 90" stroke="#26344f" strokeWidth="4" />
  </svg>
);
const G = (league: string, away: CardGame["away"], home: CardGame["home"], state: State): CardGame => ({ league, away, home, state });
const CARDS = [G("football/nfl", NYG, DET, { is: "live" }), G("basketball/nba", CLE, BOS, { is: "soon", at: "7:30" }), G("baseball/mlb", LAD, SD, { is: "score", away: 4, home: 2, at: "", live: true }), G("hockey/nhl", PIT, VAN, { is: "hidden" })];
const WIDE = [G("football/nfl", ARI, SF, { is: "soon", at: "4:25" }), G("basketball/nba", GS, PHX, { is: "score", away: 88, home: 91, at: "4th", live: true }), G("football/nfl", DAL, NE, { is: "score", away: 13, home: 15, at: "Final" }), G("football/nfl", NYG, { ...DET, picture: <Heron /> }, { is: "live" })];
const CardsFrame = () => (
  <div data-frame="cards" style={page}>
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>{CARDS.map((g) => <GameCard key={g.league} g={g} size="tile" />)}</div>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>{WIDE.map((g, i) => <GameCard key={i} g={g} size="wide" />)}</div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>{[...CARDS, ...WIDE].map((g, i) => <Versus key={i} g={g} w={89} h={44} letters={14} mark={19} pad={4} style={{ borderRadius: 3 }} />)}</div>
    <div style={{ margin: "0 -16px" }}><GameCard g={G("football/nfl", NYG, DET, { is: "score", away: 17, home: 20, at: "3rd 4:12", live: true })} size="half" /></div>
    <p style={{ margin: "14px 0 0", fontSize: 13, color: "#aab3c6" }}>Every score here is made up.</p>
  </div>
);
/** Every team of the four leagues on its own colour, to look for one that's come out wrong. */
const AllFrame = () => (
  <div data-frame="all" style={{ ...page, width: 900, display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 4 }}>{TEAMS.map((t) => ((on) => <span key={t.abbr + t.color} style={{ background: on, height: 50, display: "grid", placeItems: "center" }}><Letters {...t} h={22} on={on} /></span>)(fieldOf(teamLook(t))))}</div>
);

export function Lab({ q }: { q: Record<string, string | undefined> }) {
  const F = { letters: LettersFrame, marks: MarksFrame, cards: CardsFrame, all: AllFrame }[q.f ?? "cards"] ?? CardsFrame;
  return <F />;
}
