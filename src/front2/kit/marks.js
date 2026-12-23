// A side, in letters: its city's short name, set as a mark in its colours. No logo, no nickname, nothing off a uniform or in anybody's own lettering: what cuts
// through each is the city's (a ridge for Denver, the wind off the lake for Buffalo, a bridge's cables for San Francisco). The same hand makes a show nobody's
// told us about its initials.
let n = 0;
/** What runs through the letters, drawn in a space 320 by 250: [shape in the second colour, a line in the third]. */
const CUTS = {
  wind: (b, c) => `<g transform="rotate(-21 160 125)"><path fill="${b}" d="M-60 118H400V166H-60z"/><path fill="${c}" d="M-60 106H400V113H-60zM-60 171H400V178H-60z"/><path fill="${b}" d="M-60 186H400V196H-60zM-60 204H400V209H-60z"/></g>`,
  ridge: (b, c) => `<path fill="${b}" d="M-10 186 34 128 58 156 112 74 150 142 178 112 212 160 262 88 330 172V260H-10z"/><path fill="${c}" d="M112 74 128 103 117 98 110 112 101 98 93 103zM262 88 279 109 269 107 262 118 253 106 246 111z"/><path fill="none" stroke="${c}" stroke-width="4.5" d="M-10 186 34 128 58 156 112 74 150 142 178 112 212 160 262 88 330 172"/>`,
  jets: (b, c) => `${[34, 66, 98, 130, 162].map((r, i) => `<path fill="none" stroke="${i % 2 ? c : b}" stroke-width="${i % 2 ? 5 : 15}" d="M${160 - r} 262A${r} ${r * 1.35} 0 0 1 ${160 + r} 262"/>`).join("")}`,
  crack: (b, c) => `<path fill="${b}" d="M176-10 152 60 176 82 146 142 172 164 150 260H340V-10z"/><path fill="none" stroke="${c}" stroke-width="6" d="M176-10 152 60 176 82 146 142 172 164 150 260"/>`,
  road: (b, c) => `<path fill="${b}" d="M-10 122H330V152H-10zM-10 162H330V178H-10zM-10 187H330V196H-10zM-10 204H330V209H-10z"/><path fill="${c}" d="M-10 112H330V116H-10z"/>`,
  harbor: (b, c) => `<path fill="${b}" d="M-10 150C24 122 46 122 80 150S136 178 170 150 226 122 260 150 316 178 340 150V260H-10z"/><path fill="none" stroke="${c}" stroke-width="6" d="M-10 132C24 104 46 104 80 132S136 160 170 132 226 104 260 132 316 160 340 132"/>`,
  span: (b, c) => `<path fill="none" stroke="${b}" stroke-width="13" d="M-20 40Q70 250 160 60T340 40"/><path fill="none" stroke="${c}" stroke-width="4" d="${Array.from({ length: 15 }, (_, i) => `M${6 + i * 22} 0V260`).join("")}" opacity=".55"/><path fill="${b}" d="M-10 184H330V198H-10z"/>`,
  north: (b, c) => `<path fill="${b}" d="M-10 92H330V146H-10z"/><path fill="${c}" d="M-10 80H330V87H-10zM-10 151H330V158H-10z"/>`,
};
/** Sides, by their city: [its colours: letters, second, line; behind them], what cuts it. */
export const SIDES = {
  BUF: ["Buffalo", "#1a56c4", "#d3202f", "#ffffff", "#071c48", "wind"],
  DEN: ["Denver", "#f2561d", "#10264d", "#ffffff", "#3b1206", "ridge"],
  KC: ["Kansas City", "#e01b36", "#ffc02e", "#ffffff", "#3d0610", "jets"],
  PHI: ["Philadelphia", "#0b6b6f", "#0b2f36", "#cfd8dc", "#04191c", "crack"],
  DET: ["Detroit", "#1787cf", "#dfe6ea", "#ffffff", "#052a45", "road"],
  BAL: ["Baltimore", "#5a2fb4", "#d2a63a", "#ffffff", "#190a3a", "harbor"],
  SF: ["San Francisco", "#c3222d", "#d9b36a", "#ffffff", "#370a0d", "span"],
  GB: ["Green Bay", "#1f6b4a", "#ffc02e", "#ffffff", "#06211a", "north"],
};
/** Letters with a body to them: thrown back on the house's slant, edged twice, lit from above, and cut. */
export function mark(letters, [a, b, c, back], cut = "wind", cls = "") {
  const id = `k${++n}`;
  const wide = letters.length > 2 ? 292 : letters.length === 2 ? 258 : 168;
  const t = (more) => `<text x="${160 - 6}" y="206" text-anchor="middle" font-size="238" textLength="${wide}" lengthAdjust="spacingAndGlyphs" ${more}>${letters}</text>`;
  return `<svg class="mark ${cls}" viewBox="-14 0 350 262" role="img" aria-label="${letters}"><defs><clipPath id="${id}">${t("")}</clipPath></defs>
    ${[14, 11, 8, 5].map((k) => t(`fill="${back}" stroke="${back}" stroke-width="20" transform="translate(${k} ${k * 1.25})"`)).join("")}
    ${t(`fill="${c}" stroke="${c}" stroke-width="21"`)}${t(`fill="${b}" stroke="${b}" stroke-width="10"`)}${t(`fill="${a}"`)}
    <g clip-path="url(#${id})"><path fill="#fff" opacity=".17" d="M-20-10H350V84L-20 142z"/>${CUTS[cut](b, c)}<path fill="#000" opacity=".16" d="M-20 188 350 160V270H-20z"/></g></svg>`;
}
export const side = (abbr, cls) => mark(abbr, SIDES[abbr].slice(1, 5), SIDES[abbr][5], cls);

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
  const k = Object.keys(CUTS);
  const l = initials(s.name);
  return mark(l, [s.c, s.deep, s.glow, "#07080d"], k[[...s.name].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 3) % k.length], cls);
}
