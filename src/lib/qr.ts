// A link as a QR code (ISO/IEC 18004), for a phone's camera across a room: bytes, error correction M (a seventh of it may be lost), the smallest of
// versions 1 to 6 that holds it, which is 106 letters. Our own rather than a package's: an invite's link is all it ever draws.

/** By version, from 1: codewords in all, those for correction in each block, and the blocks. */
const SIZES = [[26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4]] as const;

// The field the correction is worked out in: powers of 2 and their logs, modulo x^8 + x^4 + x^3 + x^2 + 1.
const EXP: number[] = [];
const LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++, x = x & 128 ? (x << 1) ^ 0x11d : x << 1) {
  EXP[i] = x;
  LOG[x] = i;
}
const times = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

/** A block's correction codewords. */
function correction(data: number[], n: number): number[] {
  let by = [1];
  for (let i = 0; i < n; i++) by = [...by, 0].map((c, k) => c ^ (k ? times(by[k - 1], EXP[i]) : 0));
  const left = [...data, ...Array<number>(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const c = left[i];
    if (c) by.forEach((b, k) => (left[i + k] ^= times(b, c)));
  }
  return left.slice(data.length);
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** How hard a pattern is to read: long runs, solid squares, what looks like a corner's mark, and too much of one shade. */
function hard(m: boolean[][]): number {
  const n = m.length;
  let score = 0;
  for (const lines of [m, m[0].map((_, c) => m.map((row) => row[c]))])
    for (const line of lines) {
      for (let i = 0, run = 1; i < n; i++, run++)
        if (line[i] !== line[i + 1]) {
          if (run >= 5) score += run - 2;
          run = 0;
        }
      const s = line.map(Number).join("");
      for (let i = 0; i + 11 <= n; i++) if (["10111010000", "00001011101"].includes(s.slice(i, i + 11))) score += 40;
    }
  for (let r = 1; r < n; r++) for (let c = 1; c < n; c++) if (m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) score += 3;
  return score + Math.floor(Math.abs((m.flat().filter(Boolean).length / (n * n)) * 20 - 10)) * 10;
}

/** The code's squares, a row at a time, true where it's dark; null for a link too long for it. Whoever draws it leaves four squares clear all round. */
export function qrOf(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  const v = SIZES.findIndex(([all, ecc, blocks]) => bytes.length + 2 <= all - ecc * blocks);
  if (v < 0) return null;
  const [all, ecc, blocks] = SIZES[v];
  const room = all - ecc * blocks;
  // Bytes (0100), how many, and them; then the end, and filler.
  const bits = `0100${[bytes.length, ...bytes].map((b) => b.toString(2).padStart(8, "0")).join("")}0000`;
  const data = Array.from({ length: bits.length / 8 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  for (let i = 0; data.length < room; i++) data.push(i % 2 ? 0x11 : 0xec);
  // (In these versions every block is the same length.)
  const each = Array.from({ length: blocks }, (_, b) => data.slice((b * room) / blocks, ((b + 1) * room) / blocks));
  const fix = each.map((d) => correction(d, ecc));
  const words = [each, fix].flatMap((set) => set[0].flatMap((_, i) => set.map((b) => b[i])));
  const stream = words.map((w) => w.toString(2).padStart(8, "0")).join("");

  const n = 21 + v * 4;
  const grid: (boolean | null)[][] = Array.from({ length: n }, () => Array<boolean | null>(n).fill(null));
  // The three corners, each with its clear edge.
  for (const [top, left] of [[0, 0], [0, n - 7], [n - 7, 0]])
    for (let r = -1; r <= 7; r++)
      for (let c = -1; c <= 7; c++) {
        const far = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        if (grid[top + r]?.[left + c] !== undefined) grid[top + r][left + c] = far !== 2 && far !== 4;
      }
  for (let i = 8; i < n - 8; i++) grid[6][i] = grid[i][6] = i % 2 === 0;
  if (v) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) grid[n - 7 + r][n - 7 + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1;
  // How it's written, twice: M, and the mask.
  const format = (g: (boolean | null)[][], mask: number) => {
    let rem = mask << 10;
    for (let i = 14; i >= 10; i--) if (rem & (1 << i)) rem ^= 0x537 << (i - 10);
    const f = ((mask << 10) | rem) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const on = !!(f & (1 << i));
      if (i < 6) g[i][8] = on;
      else if (i < 8) g[i + 1][8] = on;
      else g[n - 15 + i][8] = on;
      if (i < 8) g[8][n - 1 - i] = on;
      else g[8][i === 8 ? 7 : 14 - i] = on;
    }
    g[n - 8][8] = true;
  };
  format(grid, 0);
  // The rest, in pairs of columns from the right, up one and down the next, round the upright line of dots.
  const spots: [number, number][] = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i++) for (const c of [right, right - 1]) if (grid[up ? n - 1 - i : i][c] === null) spots.push([up ? n - 1 - i : i, c]);
  }
  return MASKS.map((mask, k) => {
    const g = grid.map((row) => [...row]);
    format(g, k);
    spots.forEach(([r, c], i) => (g[r][c] = (stream[i] === "1") !== mask(r, c)));
    return g as boolean[][];
  }).reduce((a, b) => (hard(b) < hard(a) ? b : a));
}
