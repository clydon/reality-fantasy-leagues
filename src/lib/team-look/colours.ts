// A team's two colours, made to work: what stands behind its letters, and what the letters wear, worked out by rule for every team a feed sends us, with nobody touching one (the owner's pick, 2026-12-28).
// Plain colour sums with plain hex out, and nothing of the app's in here, so the same rule draws a page, the party's own files, the front page and a link's picture.
import { SECONDS } from "./seconds";

/** A team as its look needs it: its letters and its two colours, with their #. */
export interface Team { abbr: string; main: string; alt: string }
const HEX = /^#?[0-9a-f]{6}$/i;
const hash = (c: string | null | undefined) => (c && HEX.test(c) ? `#${c.replace("#", "").toLowerCase()}` : null);
const kits = new Map<string, Team>();
/** A team from whatever a feed or a phone's kept read has of it. With no second colour (one read before we kept them): the four leagues' are known by their letters and first colour; for anybody else white, or black
 *  for a team in a pale one. With no colour at all it's our own slate. */
export function teamLook(t: { abbr: string | null | undefined; color: string | null | undefined; alt?: string | null }): Team {
  const key = `${t.abbr}|${t.color}|${t.alt}`;
  let kit = kits.get(key);
  if (!kit) {
    const abbr = (t.abbr ?? "").toUpperCase().slice(0, 4);
    const main = hash(t.color) ?? "#3a4560";
    const given = hash(t.alt);
    const known = given ?? hash(SECONDS[`${abbr}${main.slice(1)}`]);
    kit = { abbr, main, alt: known && apart(known, main) > 0.08 ? known : lch(main).l > 0.72 ? "#101010" : WHITE };
    kits.set(key, kit);
  }
  return kit;
}

/** The page: the split between two teams is a line of it. */
export const GROUND = "#0b0e15";
const WHITE = "#ffffff";

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (hex: string) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
interface Lch { l: number; c: number; h: number }
const known = new Map<string, Lch>();
export function lch(hex: string): Lch {
  let x = known.get(hex);
  if (!x) known.set(hex, (x = lchOf(hex)));
  return x;
}
function lchOf(hex: string): Lch {
  const [r, g, b] = rgb(hex);
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  const [A, B] = [1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: Math.atan2(B, A) };
}
export function hex({ l, c, h }: Lch): string {
  for (let k = c; ; k *= 0.94) {
    const [A, B] = [k * Math.cos(h), k * Math.sin(h)];
    const [L, M, S] = [l + 0.3963377774 * A + 0.2158037573 * B, l - 0.1055613458 * A - 0.0638541728 * B, l - 0.0894841775 * A - 1.291485548 * B].map((v) => v ** 3);
    const out = [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
    if (k < 0.002 || out.every((v) => v > -0.002 && v < 1.002)) return `#${out.map((v) => Math.round(255 * gam(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, "0")).join("")}`;
  }
}
const light = (h: string) => rgb(h).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
export const darker = (h: string, by: number) => at(h, (l) => l * by);
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** How far apart two colours look. */
export const apart = (a: string, b: string) => { const [p, q] = [lch(a), lch(b)]; return Math.hypot(p.l - q.l, p.c * Math.cos(p.h) - q.c * Math.cos(q.h), p.c * Math.sin(p.h) - q.c * Math.sin(q.h)); };
const at = (h: string, l: (l: number) => number, c = 1) => { const x = lch(h); return hex({ l: l(x.l), c: x.c * c, h: x.h }); };
/** The same colour, lifted till it can be read on what's behind it. */
const lifted = (h: string, on: string, need: number) => { let x = h; for (let i = 0; i < 40 && contrast(x, on) < need; i++) x = at(x, (l) => Math.min(0.97, l + 0.02)); return x; };

const deep = (h: string) => at(h, (l) => Math.min(0.6, Math.max(0.215, l)));
/** The colour a team stands on: its own first one, held where white can be read on it. A team in yellow or old gold stands on its other colour and wears the yellow (yellow's the button here). */
export const fieldOf = (t: Team) => deep(lch(t.main).l > 0.72 && lch(t.alt).l < 0.6 ? t.alt : t.main);

/** Whether two fields would be taken for the same team's: near each other, or two of one hue (two blues, a wine and a red) that aren't far apart. (A blue and a teal are two teams.) */
export function alike(a: string, b: string): boolean {
  const [p, q, by] = [lch(a), lch(b), apart(a, b)];
  const turn = Math.abs(((p.h - q.h + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
  const hued = p.c > 0.05 && q.c > 0.05;
  return by < (hued ? 0.09 : 0.15) || (hued && turn < 0.6 && by < 0.24);
}
/** What a team could stand on, and how far each is from being itself: its own colour, its other one where that's a colour (never a yellow), its other one in grey or black, its own a step up or down. None is
 *  lighter than white can be read on. */
function standsOn(t: Team): { c: string; cost: number; wears: string }[] {
  const own = fieldOf(t);
  const second = own === deep(t.alt) ? t.main : t.alt;
  const o = lch(second);
  const yellow = o.c > 0.09 && o.h > 1.2 && o.h < 1.95 && o.l > 0.76;
  const other = deep(second);
  return [
    { c: own, cost: 0, wears: own === deep(t.alt) ? t.main : t.alt },
    ...(o.l > 0.95 || yellow || apart(other, own) < 0.1 ? [] : [{ c: other, cost: lch(other).c > 0.06 ? 1 : 1.5, wears: own === deep(t.alt) ? t.alt : t.main }]),
    { c: at(own, (l) => (l > 0.42 ? l - 0.2 : l + 0.2)), cost: 1.4, wears: t.alt },
    // Two greens with a gold each, say: one of them nearly black, the other lifted.
    { c: at(own, () => 0.2, 0.45), cost: 1.9, wears: t.alt },
    { c: at(own, () => 0.56, 0.9), cost: 1.9, wears: t.alt },
    // (Held as `fieldOf` holds one: what's picked here is then what every page draws.)
  ].map((s) => ({ ...s, c: deep(s.c) }));
}
/** The one or two colours a team really has, as it stands on them: its own, and its other where it ever stands on that (never a yellow or a white). `second`: it's the second of the two it came with. */
export const coloursOf = (t: Team): { c: string; second: boolean }[] => {
  const own = fieldOf(t), other = standsOn(t)[1];
  const turned = own !== deep(t.main);
  return [{ c: own, second: turned }, ...(other.cost === 1 || other.cost === 1.5 ? [{ c: other.c, second: !turned }] : [])];
};
/** Which of these a colour's nearest to. */
export const nearest = <T,>(c: string, among: T[], of: (x: T) => string): T | null => among.reduce<T | null>((best, x) => (!best || apart(c, of(x)) < apart(c, of(best)) ? x : best), null);
/** The two sides of a game. Where they'd look alike (two reds, two navies), one of them changes, both if it must be: the least change that tells them apart. */
export const sidesOf = (away: Team, home: Team): [string, string] => told(away, home).map((x) => x.c) as [string, string];
type Stand = { c: string; wears: string };
const pairs = new Map<string, [Stand, Stand]>();
function told(away: Team, home: Team): [Stand, Stand] {
  const key = `${away.main}${away.alt}${home.main}${home.alt}`;
  let two = pairs.get(key);
  if (!two) pairs.set(key, (two = tellApart(away, home)));
  return two;
}
function tellApart(away: Team, home: Team): [Stand, Stand] {
  const all = standsOn(away).flatMap((a) => standsOn(home).map((h) => ({ a, h, cost: a.cost + h.cost + (alike(a.c, h.c) ? 10 : 0) - apart(a.c, h.c) })));
  const best = all.sort((x, y) => x.cost - y.cost)[0];
  return [best.a, best.h];
}

/** A side's own field as a picture has it: the whole colour, where nothing's said by how lit it is. */
export const ground = (x: { color: string | null; alt?: string | null } | null | undefined) => fieldOf(teamLook({ abbr: (x as { abbr?: string | null })?.abbr ?? (x as { abbreviation?: string | null })?.abbreviation, color: x?.color, alt: x?.alt }));
/** Two sides of a game in the colours they face each other in: where they'd look alike, one has its two colours the other way round (the Giants red at the Lions), so everything drawn of that game after says the
 *  same of them. Each keeps whatever else it has. A side with no colour of its own is left as it is. */
export function facing<A extends Coloured, H extends Coloured>(away: A, home: H): [A, H] {
  if (!hash(away.color) || !hash(home.color)) return [away, home];
  const [k, j] = [kitOf(away), kitOf(home)];
  const [a, h] = told(k, j);
  return [standAs(away, k, a), standAs(home, j, h)];
}
type Coloured = { color: string | null; alt?: string | null };
const kitOf = (x: Coloured) => teamLook({ abbr: (x as { abbr?: string | null }).abbr ?? (x as { abbreviation?: string | null }).abbreviation, color: x.color, alt: x.alt });
/** As it came where that's what `ground` draws it on anyway, and in the colour picked for tonight where it isn't. (The Saints' gold is light enough that a side left as it came goes back to its black.) */
const standAs = <T extends Coloured>(x: T, t: Team, s: Stand): T => (s.c === deep(t.main) && s.c === fieldOf(t) ? x : { ...x, color: s.c.slice(1), alt: s.wears.slice(1) });
/** One team by itself, in the colour it stands on: its own, but for a yellow or an old gold, which has its two the other way round. */
export const standing = <T extends Coloured>(x: T): T => (hash(x.color) ? ((t) => standAs(x, t, { c: fieldOf(t), wears: t.main }))(kitOf(x)) : x);

/** What a team's letters wear on a colour. `pop`: the one of its two colours that shows best there, its second before its first, as it is wherever it can be (lifted only off a dark ground: a red lifted off a
 *  red goes pink). `plain`: that's only white. `bright`: a colour light and strong enough to be the letters themselves (a gold, an orange on navy).  `shade`: what's under them. */
export function wearOf(t: Team, on: string) {
  const ground = lch(on).l;
  const take = (c: string) => {
    const x = lch(c);
    if (x.l > 0.95) return null;
    // (A red on a blue as light as it is still shows: it's the block's side, never the letters.)
    if (apart(c, on) > (contrast(c, on) >= 1.5 ? 0.2 : 0.24)) return c;
    return ground < 0.32 && x.c > 0.03 && apart(c, on) > 0.04 ? lifted(c, on, 2.3) : null;
  };
  const pop = take(t.alt) ?? take(t.main);
  const strong = pop && contrast(pop, on) >= 4 && lch(pop).l > 0.62 && lch(pop).c > 0.09 ? pop : null;
  return {
    white: WHITE,
    pop: pop ?? WHITE,
    plain: !pop,
    bright: strong,
    shade: ground < 0.32 ? at(on, (l) => l * 0.4, 0.8) : at(on, (l) => l * 0.45, 0.8),
    under: strong ? at(strong, (l) => l * 0.5, 0.9) : ground < 0.32 ? at(on, (l) => l + 0.22) : at(on, (l) => l * 0.45, 0.8),
  };
}

/** A field at the app's three steps (sports/team-field.ts says what each means, and draws the same in CSS): what letters on it are read against. */
export function stepped(h: string, state: "rest" | "lit" | "lost"): string {
  const x = lch(h);
  const hold = (a: number, v: number, b: number) => Math.min(b, Math.max(a, v));
  if (state === "lost") return hex({ l: hold(0.17, x.l * 0.42, 0.21), c: x.c * 0.28, h: x.h });
  if (state === "lit") return hex({ l: hold(0.46, x.l, 0.6), c: Math.max(x.c, Math.min(0.1, x.c * 4)), h: x.h });
  return hex({ l: hold(0.22, x.l * 0.62, 0.32), c: x.c * 0.8, h: x.h });
}
