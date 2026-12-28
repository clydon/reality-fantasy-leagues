// A side, in letters: its city's short name in our own block lettering and its two colours, as the app draws a team everywhere (lib/team-look). No logo, no nickname, nothing off a uniform or in anybody's own lettering.
// The same hand makes a show nobody's told us about its initials, set as a mark with something of its own cut into the letters.
import { fieldOf, teamLook } from "../../lib/team-look/colours.ts";
import { lettersInside, wideOf } from "../../lib/team-look/draw.ts";

let n = 0;
const P = (d, fill, more = "") => `<path fill="${fill}" d="${d}" ${more}/>`;
const L = (d, line, w, more = "") => `<path fill="none" stroke="${line}" stroke-width="${w}" d="${d}" ${more}/>`;
/** What runs through the letters, drawn in a space 320 by 250: a shape in the second colour, a line in the third. */
const CUTS = {
  wind: (b, c) => `<g transform="rotate(-21 160 125)">${P("M-60 118H400V166H-60z", b)}${P("M-60 106H400V113H-60zM-60 171H400V178H-60z", c)}${P("M-60 186H400V196H-60zM-60 204H400V209H-60z", b)}</g>`,
  ridge: (b, c) => `${P("M-10 186 34 128 58 156 112 74 150 142 178 112 212 160 262 88 330 172V260H-10z", b)}${P("M112 74 128 103 117 98 110 112 101 98 93 103zM262 88 279 109 269 107 262 118 253 106 246 111z", c)}${L("M-10 186 34 128 58 156 112 74 150 142 178 112 212 160 262 88 330 172", c, 4.5)}`,
  jets: (b, c) => [34, 66, 98, 130, 162].map((r, i) => L(`M${160 - r} 262A${r} ${r * 1.35} 0 0 1 ${160 + r} 262`, i % 2 ? c : b, i % 2 ? 5 : 15)).join(""),
  crack: (b, c) => `${P("M176-10 152 60 176 82 146 142 172 164 150 260H340V-10z", b)}${L("M176-10 152 60 176 82 146 142 172 164 150 260", c, 6)}`,
  road: (b, c) => `${P("M-10 122H330V152H-10zM-10 162H330V178H-10zM-10 187H330V196H-10zM-10 204H330V209H-10z", b)}${P("M-10 112H330V116H-10z", c)}`,
  harbor: (b, c) => `${P("M-10 150C24 122 46 122 80 150S136 178 170 150 226 122 260 150 316 178 340 150V260H-10z", b)}${L("M-10 132C24 104 46 104 80 132S136 160 170 132 226 104 260 132 316 160 340 132", c, 6)}`,
  span: (b, c) => `${L("M-20 40Q70 250 160 60T340 40", b, 13)}${L(Array.from({ length: 15 }, (_, i) => `M${6 + i * 22} 0V260`).join(""), c, 4, 'opacity=".55"')}${P("M-10 184H330V198H-10z", b)}`,
  north: (b, c) => `${P("M-10 92H330V146H-10z", b)}${P("M-10 80H330V87H-10zM-10 151H330V158H-10z", c)}`,
  towers: (b, c) => `${P("M-10 260V168H18V132H44V160H66V96H78V70H86V96H98V150H124V118H150V178H172V104H196V84H204V104H226V146H248V122H276V164H300V140H330V260z", b)}${L("M-10 168H18V132H44V160H66V96H78V70H86V96H98V150H124V118H150V178H172V104H196V84H204V104H226V146H248V122H276V164H300V140H330", c, 4.5)}`,
  rivers: (b, c) => `${P("M-20 70 150 142 330 60V100L176 172V260H128V172L-20 110z", b)}${L("M-20 60 152 132 330 50M-20 120 118 178V260M330 110 186 178V260", c, 5)}`,
  rain: (b, c) => `${P("M-10 150H330V260H-10z", b)}${L(Array.from({ length: 24 }, (_, i) => `M${(i * 53) % 330} ${60 + ((i * 37) % 130)}l-12 34`).join(""), c, 5)}`,
  lakes: (b, c) => [[64, 150, 62, 20], [196, 116, 74, 22], [150, 186, 92, 18], [286, 172, 48, 16]].map(([x, y, w, h]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${b}" stroke="${c}" stroke-width="5"/>`).join(""),
};

/** Sides, a league at a time, by their city's letters: [its city, its two colours]. Leagues with two
 *  teams in one city use the same letters for both, so none of those is here. */
export const SIDES = {
  nfl: {
    BUF: ["Buffalo", "#1a56c4", "#d3202f"], DEN: ["Denver", "#f2561d", "#10264d"],
    KC: ["Kansas City", "#e01b36", "#ffc02e"], PHI: ["Philadelphia", "#0b6b6f", "#0b2f36"],
    DET: ["Detroit", "#1787cf", "#dfe6ea"], BAL: ["Baltimore", "#5a2fb4", "#d2a63a"],
    SF: ["San Francisco", "#c3222d", "#d9b36a"], GB: ["Green Bay", "#1f6b4a", "#ffc02e"],
    CHI: ["Chicago", "#e8571c", "#14264a"], PIT: ["Pittsburgh", "#ffc02e", "#20242c"],
    SEA: ["Seattle", "#5fb233", "#12305a"], MIN: ["Minneapolis", "#6a35b0", "#ffc531"],
  },
  nba: {
    BOS: ["Boston", "#0f8a4c", "#0a3d24"], PHX: ["Phoenix", "#5b2ba0", "#f08a24"],
    OKC: ["Oklahoma City", "#1f93dd", "#f25a2b"], MIA: ["Miami", "#c1163c", "#f7a51c"],
    MIL: ["Milwaukee", "#1c6a3c", "#e9dfc2"], DEN: ["Denver", "#1d3f7a", "#ffc531"],
    CLE: ["Cleveland", "#8c1d3f", "#ffb91f"], SAS: ["San Antonio", "#c9d0d6", "#23272e"],
    TOR: ["Toronto", "#d21f3c", "#23242a"], MIN: ["Minneapolis", "#1f4e8c", "#76c043"],
    HOU: ["Houston", "#d8202f", "#c5ccd3"], DET: ["Detroit", "#2256c2", "#d3223f"],
  },
  mlb: {
    SEA: ["Seattle", "#0b7f86", "#0c2c50"], ATL: ["Atlanta", "#d0203c", "#14294f"],
    HOU: ["Houston", "#ef6a1b", "#12294e"], TOR: ["Toronto", "#1f5fc6", "#e9eef5"],
    PHI: ["Philadelphia", "#d1203a", "#1f4fa0"], SD: ["San Diego", "#6a4526", "#ffc531"],
    CLE: ["Cleveland", "#16335f", "#dc2a3e"], DET: ["Detroit", "#153a6e", "#f0661f"],
    MIL: ["Milwaukee", "#1a3f7c", "#ffc02e"], STL: ["St. Louis", "#c81f36", "#16315e"],
    BOS: ["Boston", "#c4213a", "#13294c"], BAL: ["Baltimore", "#f0641e", "#1f1f23"],
  },
  nhl: {
    MTL: ["Montreal", "#c41f38", "#1f3f8c"], BOS: ["Boston", "#ffbf2b", "#1d1f25"],
    TOR: ["Toronto", "#1d4fa8", "#dfe9f5"], EDM: ["Edmonton", "#f26a1d", "#163a78"],
    VAN: ["Vancouver", "#1c6aa8", "#1d9a5a"], WPG: ["Winnipeg", "#1b4a86", "#a9b8c8"],
    CGY: ["Calgary", "#d4252f", "#f5b52c"], PIT: ["Pittsburgh", "#ffc531", "#26282e"],
    DET: ["Detroit", "#d01f34", "#f0f3f7"], DAL: ["Dallas", "#0f7d50", "#c3ccd3"],
    SEA: ["Seattle", "#2f8f9d", "#0c2a3e"], OTT: ["Ottawa", "#c8223a", "#caa65a"],
  },
};
/** Letters with a body to them: thrown back on the house's slant, edged twice, lit from above, and cut (`cut`: what's drawn inside them). */
export function mark(letters, [a, b, c, back], cut, cls = "") {
  const id = `k${++n}`;
  const wide = letters.length > 2 ? 292 : letters.length === 2 ? 258 : 168;
  const t = (more) => `<text x="${160 - 6}" y="206" text-anchor="middle" font-size="238" textLength="${wide}" lengthAdjust="spacingAndGlyphs" ${more}>${letters}</text>`;
  return `<svg class="mark ${cls}" viewBox="-14 0 350 262" role="img" aria-label="${letters}"><defs><clipPath id="${id}">${t("")}</clipPath></defs>
    ${[14, 11, 8, 5].map((k) => t(`fill="${back}" stroke="${back}" stroke-width="20" transform="translate(${k} ${k * 1.25})"`)).join("")}
    ${t(`fill="${c}" stroke="${c}" stroke-width="21"`)}${t(`fill="${b}" stroke="${b}" stroke-width="10"`)}${t(`fill="${a}"`)}
    <g clip-path="url(#${id})"><path fill="#fff" opacity=".17" d="M-20-10H350V84L-20 142z"/>${cut}<path fill="#000" opacity=".16" d="M-20 188 350 160V270H-20z"/></g></svg>`;
}
const lookOf = (league, abbr) => teamLook({ abbr, color: SIDES[league][abbr][1], alt: SIDES[league][abbr][2] });
/** A side by its league and its city's letters, in the box a show's mark has. */
export function side(league, abbr, cls = "") {
  const t = lookOf(league, abbr);
  const h = Math.min(150, 316 / wideOf(t.abbr));
  return `<svg class="mark ${cls}" viewBox="-14 0 350 262" role="img" aria-label="${abbr}"><g transform="translate(${(163 - (wideOf(t.abbr) * h) / 2).toFixed(1)} ${(126 - h / 2).toFixed(1)}) scale(${(h / 1000).toFixed(4)})">${lettersInside(t, fieldOf(t), false)}</g></svg>`;
}
/** Its own light, for what's behind it. */
export const lightOf = (league, abbr) => fieldOf(lookOf(league, abbr));
export const cityOf = (league, abbr) => SIDES[league][abbr][0];

const SMALL = new Set(["the", "a", "an", "of", "and", "with", "in", "on", "to", "at", "for", "my", "is", "it"]);
const NOT = new Set(["ass", "fag", "kkk", "nig", "cum", "tit", "sex", "std", "wtf", "fuk", "gay", "hiv", "isi", "ss", "bj"]);
/** A show's own: its initials, up to three of them, in its light. */
export function initials(name) {
  const words = name.replace(/[’']s\b/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const said = words.filter((w) => !SMALL.has(w.toLowerCase()));
  const all = (said.length ? said : words).slice(0, 3).map((w) => w[0].toUpperCase()).join("");
  return NOT.has(all.toLowerCase()) ? all[0] : all || "?";
}
export function own(s, cls) {
  const k = Object.keys(CUTS).slice(0, 8);
  const l = initials(s.name);
  return mark(l, [s.c, s.deep, s.glow, "#07080d"], CUTS[k[[...s.name].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 3) % k.length]](s.deep, s.glow), cls);
}
