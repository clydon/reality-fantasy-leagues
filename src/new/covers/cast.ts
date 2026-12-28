// Who's drawn on a kind's cover (cover.tsx), pure: tests/covers.test.js. The rule for all of it: what a picture says of somebody is so, or it's nobody.

export interface CoverFace {
  name: string;
  photo: string | null;
  /** A sport's: their team's colour (hex, no #), what they stand on. */
  colour?: string | null;
  /** What they've made so far, as far as you've seen; null: nothing to say. */
  points?: number | null;
}
export interface CoverSeat {
  id: string;
  name: string;
  bot?: boolean;
}
export interface CoverTeam {
  abbr: string;
  color: string | null;
  alt?: string | null;
  /** Its key (team-badge.ts), for your couch's own picture of it. */
  key?: string | null;
}
export interface CoverWorld {
  sport: boolean;
  /** The show's picture, gone dark behind each cover; none: its colour. */
  art: string | null;
  colour?: string | null;
  /** Who's still in as far as you've seen, pictures first; a sport's best known, tonight's two teams' in turn. */
  people: CoverFace[];
  /** Who you've seen go. The only people ever drawn struck out. */
  gone: CoverFace[];
  /** You first, then your couch. */
  couch: CoverSeat[];
  /** A sport's: the two whose colours it's on. */
  teams: CoverTeam[];
  /** A sport's: tonight's total, what's counted, and what somebody does to score. */
  line?: number | null;
  stats?: string[];
  scores?: string;
  /** Who's in it isn't in yet: their places are held, and nobody's said to be missing. */
  waiting?: boolean;
}

/** The kinds in the order they stand on the wall take different people, a few on from the one before, so a face isn't on two covers side by side. */
export function startAt(kind: string, order: readonly string[], n: number, each = 3): number {
  if (!n) return 0;
  const at = order.indexOf(kind);
  return ((at < 0 ? [...kind].reduce((t, c) => t + c.charCodeAt(0), 0) : at) * each) % n;
}
/** The i-th person on a cover: never the same one twice on it. Past the last there is, nobody. */
export function faceAt(people: CoverFace[], start: number, i: number): CoverFace | null {
  return i < people.length ? people[(start + i) % people.length] : null;
}
/** The i-th of you: your couch, then the bots that make up the count where the kind needs more of you; past them, an empty seat. */
export function seatAt(couch: CoverSeat[], bots: number, i: number): CoverSeat | null {
  if (i < couch.length) return couch[i];
  return i < couch.length + bots ? { id: `bot-${i - couch.length + 1}`, name: "Bot", bot: true } : null;
}

/** Two teams' players in turn, one from each side at a time, so both are on every cover. */
export function inTurn<T>(a: T[], b: T[]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) out.push(a[i]);
    if (b[i]) out.push(b[i]);
  }
  return out;
}

/** The first of each kind in turn, then the second of each: a list in order that isn't all one kind. */
export function mixed<T>(xs: T[], kindOf: (x: T) => string): T[] {
  const by = new Map<string, T[]>();
  for (const x of xs) by.set(kindOf(x), [...(by.get(kindOf(x)) ?? []), x]);
  const rows = [...by.values()];
  const out: T[] = [];
  for (let i = 0; out.length < xs.length; i++) for (const r of rows) if (r[i] !== undefined) out.push(r[i]);
  return out;
}

type Stat = { name: string; first?: string; photo: string | null; out: number | null; finish?: unknown; points?: number | null };
/** A show's people for its covers, as far as somebody's seen: still in (or there at the end of it) and gone. Watched again from the start, they're all in. */
export function castFor(cast: Stat[], o: { again?: boolean; seen?: number } = {}): { people: CoverFace[]; gone: CoverFace[] } {
  const face = (c: Stat): CoverFace => ({ name: c.first ?? c.name, photo: c.photo, points: o.again || !o.seen ? null : (c.points ?? null) });
  const inn = (c: Stat) => !!o.again || c.out == null || !!c.finish;
  const pictured = (xs: Stat[]) => [...xs].sort((a, b) => Number(!!b.photo) - Number(!!a.photo));
  return { people: pictured(cast.filter(inn)).map(face), gone: pictured(cast.filter((c) => !inn(c))).map((c) => ({ ...face(c), points: null })) };
}

/** A colour as a team's field takes it: a table's has a # before it, a team's hasn't. */
export const hexOf = (c: string | null | undefined): string | null => c?.replace(/^#/, "") || null;

/** ESPN's headshots come at any size asked for: one size for every cover, so a player's is fetched once whatever he's drawn on. */
export const PX = 256;
export const sized = (photo: string | null): string | null => (photo && /espncdn\.com\/combiner\//.test(photo) ? photo.replace(/([?&][wh])=\d+/g, `$1=${PX}`) : photo);
