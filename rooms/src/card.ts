// What a link to a room shows in a text (docs/PLAN-guests.md, "The link's picture"): which game it is, and what there is to do. Never a score, who's in it, whether it's begun or over (a chat keeps
// what it's shown for days), and nobody's name. The picture's put together from pieces drawn beforehand (scripts/play/link-cards.js, which says how they fit): copied one after another, with
// nothing drawn and nothing packed, so it's a few thousandths of a second whoever asks, and it's the same for everybody.
import bin from "./cards.bin";
import made from "./cards.json";
import type { GameOn } from "./protocol";
import { FOOTBALL, realTeams } from "./sports";

/** Where a piece is and how long; for a band, how many bytes are packed in it, their sum as a PNG adds them up, and where its colours are. */
type Piece = [at: number, long: number];
type Band = [...Piece, of: number, sum: number, colours: number, long: number];
/** A team's, over and under, in each size its name has room for, the smallest first. */
const { v, head, tail, foot, teams } = made as unknown as { v: string; head: Piece; tail: Piece; foot: Band; teams: Record<string, [over: Band[], under: Band[]]> };
export const TEAMS = Object.keys(teams);
const WHERE = "https://room.gameyourshow.com";
const SITE = "https://www.gameyourshow.com";

const MOD = 65_521;
/** The sum of one thing after another, from theirs (Adler-32). */
export function sumOf(a: number, b: number, of: number): number {
  const [a1, a2, b1, b2] = [a & 0xffff, a >>> 16, b & 0xffff, b >>> 16];
  const lo = (a1 + b1 + MOD - 1) % MOD;
  const hi = (a2 + b2 + (of % MOD) * ((a1 + MOD - 1) % MOD)) % MOD;
  return ((hi << 16) | lo) >>> 0;
}
function crcOf(x: Uint8Array): number {
  let c = ~0;
  for (const n of x) {
    c ^= n;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ~c >>> 0;
}
function chunk(name: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12);
  const d = new DataView(out.buffer);
  d.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = name.charCodeAt(i);
  out.set(data, 8);
  d.setUint32(8 + data.length, crcOf(out.subarray(4, 8 + data.length)));
  return out;
}
function joined(all: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(all.reduce((n, x) => n + x.length, 0));
  let at = 0;
  for (const x of all) out.set(x, at), (at += x.length);
  return out;
}
/** A game's picture, by its teams' names, the away one over the other, both the one size; null where that's not two teams there are. */
export function pictureOf(away: string, home: string): Uint8Array | null {
  const [over, under] = [Object.hasOwn(teams, away) && teams[away][0], Object.hasOwn(teams, home) && teams[home][1]];
  if (!over || !under || away === home) return null;
  const size = Math.min(over.length, under.length) - 1;
  const rows = [over[size], under[size], foot];
  const piece = (at: number, long: number) => new Uint8Array(bin, at, long);
  // The last of what's packed: an empty block that says it's the last, then the sum of it all.
  const end = new Uint8Array([3, 0, 0, 0, 0, 0]);
  new DataView(end.buffer).setUint32(2, rows.reduce((s, x) => sumOf(s, x[3], x[2]), 1));
  return joined([piece(...head), chunk("PLTE", joined(rows.map((x) => piece(x[4], x[5])))), ...rows.map((x) => piece(x[0], x[1])), chunk("IDAT", end), piece(...tail)]);
}
/** The tags a chat reads, or nothing where the game isn't two teams there are: whoever opens a friends' room says what its teams are called, and nobody writes on our name. Only football's teams are drawn:
 *  another sport's link is its words. */
export function tagsOf(code: string, game: GameOn, open: boolean): string {
  if (!realTeams(game)) return "";
  const [a, b] = game.teams.map((t) => t[0]);
  const both = `${a} at ${b}`;
  const title = open ? `${both}: call what happens next` : `Watch ${both} with me`;
  const line = `${open ? "" : "Call what happens next, together. "}The same question on every phone, at the same moment. Free, no account.`;
  return [
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Game Your Show">',
    `<meta property="og:url" content="${SITE}/${code}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${line}">`,
    ...(game.league === FOOTBALL
      ? [
          `<meta property="og:image" content="${WHERE}/link/${a}-${b}.png?v=${v}">`,
          '<meta property="og:image:type" content="image/png">',
          '<meta property="og:image:width" content="1200">',
          '<meta property="og:image:height" content="630">',
          `<meta property="og:image:alt" content="${both}. Call what happens next">`,
          '<meta name="twitter:card" content="summary_large_image">',
        ]
      : ['<meta name="twitter:card" content="summary">']),
  ].join("\n");
}
