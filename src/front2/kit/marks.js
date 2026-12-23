// A side, in letters: its city's short name, set as a mark in its colours. No logo, no nickname, nothing off a uniform or in anybody's own lettering. What's cut
// into the letters says which sport it is with the colours gone: a football field's yards, a ball's seams, a stitched seam, a rink's scratches and tape. How
// it's cut is the city's own (in football a ridge for Denver, the wind off the lake for Buffalo), so no two are alike. The same hand makes a show nobody's told
// us about its initials.
let n = 0;
const P = (d, fill, more = "") => `<path fill="${fill}" d="${d}" ${more}/>`;
const L = (d, line, w, more = "") => `<path fill="none" stroke="${line}" stroke-width="${w}" d="${d}" ${more}/>`;
/** The same dice for the same letters, every time. */
const dice = (word) => {
  let h = [...word].reduce((x, ch) => Math.imul(x ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => ((h = (Math.imul(h, 1664525) + 1013904223) >>> 0), h / 2 ** 32);
};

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

/** Football: the city's own cut, and the yards along the top and foot of it, as they're marked down a field. */
const yards = (c) => L(`${Array.from({ length: 17 }, (_, i) => `M${4 + i * 20} 36l-5 13`).join("")}${Array.from({ length: 17 }, (_, i) => `M${-6 + i * 20} 214l-5 13`).join("")}`, c, 4.5, 'opacity=".9"');
/** Basketball: a ball too big for the letters, rolled a different way for each city. */
function ball(b, c, r) {
  const [x, y, s, turn] = [96 + r() * 130, 100 + r() * 60, 118 + r() * 26, r() * 180];
  return `<g transform="rotate(${turn.toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})"><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(0)}" fill="${b}"/>${L(
    `M${x - s} ${y}H${x + s}M${x} ${y - s}V${y + s}M${x - s * 0.72} ${y - s * 0.7}Q${x - s * 0.1} ${y} ${x - s * 0.72} ${y + s * 0.7}M${x + s * 0.72} ${y - s * 0.7}Q${x + s * 0.1} ${y} ${x + s * 0.72} ${y + s * 0.7}`.replace(/\d+\.\d+/g, (v) => (+v).toFixed(1)),
    c, 7
  )}<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(0)}" fill="none" stroke="${c}" stroke-width="7"/></g>`;
}
/** Baseball: a seam and its stitches, thrown across the letters on a curve of the city's own; past it, the other colour. */
function seam(b, c, r) {
  const up = r() < 0.5;
  const R = 190 + r() * 130;
  const [cx, cy] = [90 + r() * 140, up ? 112 + r() * 34 + R : 132 + r() * 30 - R];
  const at = (a, k) => [cx + Math.cos(a) * k, cy + Math.sin(a) * k];
  const mid = up ? -Math.PI / 2 : Math.PI / 2;
  const half = 220 / R;
  const step = 21 / R;
  let d = "";
  for (let a = mid - half; a < mid + half; a += step) {
    const [p, q, s] = [at(a, R), at(a + step * 0.62, R + 17), at(a + step * 0.62, R - 17)].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`);
    d += `M${q}L${p}L${s}`;
  }
  const disc = `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${R.toFixed(0)}"`;
  return `${disc} fill="${b}"/>${disc} fill="none" stroke="${c}" stroke-width="4"/>${L(d, c, 5.5, 'stroke-linecap="round"')}`;
}
/** Hockey: a stick's tape, wound round at the city's own slant, and skates' scratches over all of it. */
function tape(b, c, r) {
  const [turn, y, wraps] = [-34 + r() * 68, 96 + r() * 34, 3 + Math.floor(r() * 2)];
  const w = 24;
  let d = "";
  for (let i = 0; i < 9; i++) {
    const [x0, y0, lean, bow] = [-20 + r() * 260, 30 + r() * 190, -70 + r() * 140, -26 + r() * 52];
    d += `M${x0.toFixed(0)} ${y0.toFixed(0)}q${(60 + bow).toFixed(0)} ${(lean / 2 + bow).toFixed(0)} ${(120 + r() * 60).toFixed(0)} ${lean.toFixed(0)}`;
  }
  return `<g transform="rotate(${turn.toFixed(0)} 160 125)">${Array.from({ length: wraps }, (_, i) => `${P(`M-90 ${(y + i * (w + 5)).toFixed(0)}H410v${w}H-90z`, b)}${L(`M-90 ${(y + i * (w + 5) + w + 2.5).toFixed(0)}H410`, c, 3.5)}`).join("")}${L(`M-90 ${(y - 5).toFixed(0)}H410`, c, 6)}</g>${L(d, "#fff", 2.6, 'opacity=".72" stroke-linecap="round"')}`;
}

/** Sides, a league at a time, by their city's letters: [its city, its colours: letters, second, line, behind them; and in football, its cut]. Leagues with two
 *  teams in one city use the same letters for both, so none of those is here. */
export const SIDES = {
  nfl: {
    BUF: ["Buffalo", "#1a56c4", "#d3202f", "#ffffff", "#071c48", "wind"], DEN: ["Denver", "#f2561d", "#10264d", "#ffffff", "#3b1206", "ridge"],
    KC: ["Kansas City", "#e01b36", "#ffc02e", "#ffffff", "#3d0610", "jets"], PHI: ["Philadelphia", "#0b6b6f", "#0b2f36", "#cfd8dc", "#04191c", "crack"],
    DET: ["Detroit", "#1787cf", "#dfe6ea", "#ffffff", "#052a45", "road"], BAL: ["Baltimore", "#5a2fb4", "#d2a63a", "#ffffff", "#190a3a", "harbor"],
    SF: ["San Francisco", "#c3222d", "#d9b36a", "#ffffff", "#370a0d", "span"], GB: ["Green Bay", "#1f6b4a", "#ffc02e", "#ffffff", "#06211a", "north"],
    CHI: ["Chicago", "#e8571c", "#14264a", "#ffffff", "#0a1430", "towers"], PIT: ["Pittsburgh", "#ffc02e", "#20242c", "#ffffff", "#14161c", "rivers"],
    SEA: ["Seattle", "#5fb233", "#12305a", "#dfe9f2", "#081a33", "rain"], MIN: ["Minneapolis", "#6a35b0", "#ffc531", "#ffffff", "#1f0c3c", "lakes"],
  },
  nba: {
    BOS: ["Boston", "#0f8a4c", "#0a3d24", "#ffffff", "#04200f"], PHX: ["Phoenix", "#5b2ba0", "#f08a24", "#ffe9cf", "#1d0a3a"],
    OKC: ["Oklahoma City", "#1f93dd", "#f25a2b", "#ffffff", "#06263f"], MIA: ["Miami", "#c1163c", "#f7a51c", "#ffffff", "#2d0510"],
    MIL: ["Milwaukee", "#1c6a3c", "#e9dfc2", "#0b2616", "#07200f"], DEN: ["Denver", "#1d3f7a", "#ffc531", "#d8405a", "#081a38"],
    CLE: ["Cleveland", "#8c1d3f", "#ffb91f", "#ffffff", "#2b0713"], SAS: ["San Antonio", "#c9d0d6", "#23272e", "#ffffff", "#0d0f13"],
    TOR: ["Toronto", "#d21f3c", "#23242a", "#ffffff", "#2a060d"], MIN: ["Minneapolis", "#1f4e8c", "#76c043", "#ffffff", "#071b33"],
    HOU: ["Houston", "#d8202f", "#c5ccd3", "#ffffff", "#30060b"], DET: ["Detroit", "#2256c2", "#d3223f", "#ffffff", "#08193d"],
  },
  mlb: {
    SEA: ["Seattle", "#0b7f86", "#0c2c50", "#d9f1ef", "#041b26"], ATL: ["Atlanta", "#d0203c", "#14294f", "#ffffff", "#2d060e"],
    HOU: ["Houston", "#ef6a1b", "#12294e", "#ffffff", "#34130a"], TOR: ["Toronto", "#1f5fc6", "#e9eef5", "#d8263c", "#071c42"],
    PHI: ["Philadelphia", "#d1203a", "#1f4fa0", "#ffffff", "#2d060d"], SD: ["San Diego", "#6a4526", "#ffc531", "#ffffff", "#22130a"],
    CLE: ["Cleveland", "#16335f", "#dc2a3e", "#ffffff", "#071527"], DET: ["Detroit", "#153a6e", "#f0661f", "#ffffff", "#06162c"],
    MIL: ["Milwaukee", "#1a3f7c", "#ffc02e", "#ffffff", "#07183a"], STL: ["St. Louis", "#c81f36", "#16315e", "#ffd35a", "#2d060d"],
    BOS: ["Boston", "#c4213a", "#13294c", "#ffffff", "#2b070e"], BAL: ["Baltimore", "#f0641e", "#1f1f23", "#ffffff", "#2f1207"],
  },
  nhl: {
    MTL: ["Montreal", "#c41f38", "#1f3f8c", "#ffffff", "#2c0710"], BOS: ["Boston", "#ffbf2b", "#1d1f25", "#ffffff", "#1a1408"],
    TOR: ["Toronto", "#1d4fa8", "#dfe9f5", "#ffffff", "#071a3c"], EDM: ["Edmonton", "#f26a1d", "#163a78", "#ffffff", "#34140a"],
    VAN: ["Vancouver", "#1c6aa8", "#1d9a5a", "#ffffff", "#062238"], WPG: ["Winnipeg", "#1b4a86", "#a9b8c8", "#ffffff", "#071a30"],
    CGY: ["Calgary", "#d4252f", "#f5b52c", "#ffffff", "#30070b"], PIT: ["Pittsburgh", "#ffc531", "#26282e", "#ffffff", "#17150c"],
    DET: ["Detroit", "#d01f34", "#f0f3f7", "#ffffff", "#2f060c"], DAL: ["Dallas", "#0f7d50", "#c3ccd3", "#ffffff", "#04200f"],
    SEA: ["Seattle", "#2f8f9d", "#0c2a3e", "#e8445a", "#06202b"], OTT: ["Ottawa", "#c8223a", "#caa65a", "#ffffff", "#2b060d"],
  },
};
const SPORT = {
  nfl: ([, , b, c, , cut]) => CUTS[cut](b, c) + yards(c),
  nba: ([, , b, c], word) => ball(b, c, dice(`nba${word}`)),
  mlb: ([, , b, c], word) => seam(b, c, dice(`mlb${word}`)),
  nhl: ([, , b, c], word) => tape(b, c, dice(`nhl${word}`)),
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
/** A side by its league and its city's letters. */
export const side = (league, abbr, cls) => mark(abbr, SIDES[league][abbr].slice(1, 5), SPORT[league](SIDES[league][abbr], abbr), cls);
/** Its own light, for what's behind it. */
export const lightOf = (league, abbr) => SIDES[league][abbr][1];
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
