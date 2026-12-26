// Cast properties on the server (docs/PLAN-cast-properties.md): which properties a season's people have (its rulebook's
// cast.properties) and each person's values and bio (season_cast.props, season_cast.bio). Read per request, never copied into a
// league's state, so every game on a season reads the one set of values the desk keeps (decided item 4).
import { castProperties, mainProperty, propertyPlural, withGender, type RulebookCastProperty } from "@/lib/game/formats/rulebook-schema.js";
import type { CastBio } from "@/lib/game/formats/cast-prompt";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { groupsOverOf, type GroupsOver } from "@/lib/game/one-group";
import { publicMediaSrc } from "@/lib/game/selectors";
import { pool } from "./db";
import { once } from "./request-once";

type Db = { query: typeof pool.query };

/** A season's cast properties: its rulebook's, then Gender, which every season has (the user, 2026-11-16). */
export async function seasonCastProperties(seasonId: string, db: Db = pool): Promise<RulebookCastProperty[]> {
  return (await seasonCastRules(seasonId, db)).properties;
}

/** The same, whether its people play in teams of two, and what the show calls the one who's with each of them (a dancer's "pro"): what a cast is
 *  asked for and read against. */
export async function seasonCastAsked(seasonId: string, db: Db = pool): Promise<{ properties: RulebookCastProperty[]; pairs: boolean; partner: string | null }> {
  const { properties, pairs, partner } = await seasonCastRules(seasonId, db);
  return { properties, pairs, partner };
}

/** What a rulebook's cast calls the one who's with each of them (cast.partner), or null. */
const partnerWord = (cast: unknown): string | null => {
  const word = (cast as { partner?: { singular?: unknown } } | null | undefined)?.partner?.singular;
  return typeof word === "string" && word.trim() ? word.trim() : null;
};
/** What a season's rulebook says of its people: their properties, whether they're teams of two, who's with each, and the phases that end their
 *  groups (one-group.ts: the merge). */
async function seasonCastRules(seasonId: string, db: Db): Promise<{ properties: RulebookCastProperty[]; pairs: boolean; partner: string | null; over: GroupsOver[] }> {
  const { rows } = await db.query(
    "SELECT blocks->'cast' AS cast, blocks->'season' AS season, phase_starts FROM rulebooks WHERE owner_kind = 'season' AND season_id = $1 AND status <> 'archived' ORDER BY updated_at DESC LIMIT 1",
    [seasonId]
  );
  const r = rows[0] as { cast: unknown; season: RulebookBlocks["season"] | null; phase_starts: Record<string, number> | null } | undefined;
  return { properties: withGender(castProperties({ cast: r?.cast ?? null } as never)), pairs: (r?.cast as { unit?: unknown } | null | undefined)?.unit === "pairs", partner: partnerWord(r?.cast), over: r?.season ? groupsOverOf({ season: r.season }, r.phase_starts) : [] };
}

/** What a page needs to show a season's properties: each one's key, its names, its values, and which is shown under a name. */
export interface CastPropertyView {
  key: string;
  name: string;
  plural: string;
  values: string[] | null;
  /** Shown under a person's name. */
  main: boolean;
  of: string | null;
  /** A value that also counts as others (Nonbinary as a man or a woman). */
  flex: Record<string, string[]> | null;
  /** A value's word for more than one (Men), where it has one. */
  plurals: Record<string, string> | null;
}

export function propertyViews(props: RulebookCastProperty[]): CastPropertyView[] {
  // The one shown under a name is the rulebook's own (Gender only when it marks it main): a crew's job, not their gender.
  const own = props.filter((p) => p.key !== "gender" || p.main);
  const main = own.length ? mainProperty({ cast: { properties: own } } as never) : null;
  return props.map((p) => ({ key: p.key, name: p.name, plural: propertyPlural(p), values: Array.isArray(p.values) ? [...p.values] : null, main: p === main, of: p.of ?? null, flex: p.flex ?? null, plurals: p.plurals ?? null }));
}

/**
 * Stamps a game's state with its season's cast properties, per read and never saved (db.ts leaves the keys out:
 * StatsLogic.stampedKeys): `castProps`, each castaway's values by their id (a sport's roster position as `position`), and
 * `castPropDefs`, the season's properties, and `groupsOver`, the phases that end its groups (one-group.ts). Read from the season's cast through each castaway's link, so every game
 * on the season reads the one set the desk keeps. A game with nobody linked to a season's cast gets nothing.
 */
export async function stampCastProps<S extends { castaways?: { id: string; seasonCastId?: string | null }[] }>(state: S, db: Db = pool): Promise<S> {
  const st = state as S & { castProps?: Record<string, Record<string, string>>; castPropDefs?: CastPropertyView[] };
  const links = (state.castaways ?? []).filter((c) => c.seasonCastId);
  if (!links.length) return state;
  // A read (not a write's own transaction) takes the season's people from the copy kept between reads; anyone it hasn't got is asked for.
  const kept = db === pool ? await seasonPeople(links[0].seasonCastId!) : null;
  if (kept && links.every((c) => kept.people.has(c.seasonCastId!))) return stampFrom(st, links, kept.people, kept.defs, kept.over);
  const { rows } = await db.query("SELECT id, season_id, props, role, injury, eligible, jersey, last_name FROM season_cast WHERE id = ANY($1::uuid[])", [links.map((c) => c.seasonCastId)]);
  if (!rows.length) return state;
  const rules = await seasonCastRules(rows[0].season_id, db);
  return stampFrom(st, links, new Map(rows.map((r) => [r.id as string, r])), propertyViews(rules.properties), rules.over);
}

interface CastRow {
  props: unknown;
  role: string | null;
  injury: { code: string; status: string; date: string | null } | null;
  eligible: string[] | null;
  jersey: string | null;
  last_name: string | null;
}

/** A season as the stamp reads it: its people by row, its properties and the phases that end its groups. */
interface SeasonPeople {
  people: Map<string, CastRow>;
  defs: CastPropertyView[];
  over: GroupsOver[];
}

/** Each season's people and property definitions as the stamp reads them, kept while nothing about them changes. Every game on a
 *  season asked for its whole cast again on every read: a home read with 18 NFL games fetched 2,673 rows eighteen times (2026-12-17). */
const keptPeople = new Map<string, SeasonPeople & { v: string }>();
const MAX_KEPT_SEASONS = 12;
/** Which season a cast row is in (a row never moves). */
const seasonOfRow = new Map<string, string>();
const asking = new Map<string, Promise<SeasonPeople | null>>();

async function seasonPeople(anyRow: string) {
  let season = seasonOfRow.get(anyRow);
  if (!season) {
    const { rows } = await pool.query("SELECT season_id FROM season_cast WHERE id = $1", [anyRow]);
    season = rows[0]?.season_id as string | undefined;
    if (!season) return null;
    seasonOfRow.set(anyRow, season);
  }
  const of = season;
  return once(`season-people:${of}`, () => {
    // Games read side by side ask once between them; a request's, one after another, once for the request.
    const going = asking.get(of);
    if (going) return going;
    const ask = readSeasonPeople(of).finally(() => asking.delete(of));
    asking.set(of, ask);
    return ask;
  });
}

async function readSeasonPeople(season: string) {
  // The rows' versions (Postgres's own: any insert, update or delete moves them) and the rulebook's, never the rows themselves.
  const { rows: ver } = await pool.query(
    `SELECT (SELECT count(*)::text || ':' || coalesce(sum(hashtext(c.ctid::text || c.xmin::text)::bigint), 0)::text FROM season_cast c WHERE c.season_id = $1) AS people,
            (SELECT r.id::text || r.updated_at::text FROM rulebooks r WHERE r.owner_kind = 'season' AND r.season_id = $1 AND r.status <> 'archived' ORDER BY r.updated_at DESC LIMIT 1) AS rules`,
    [season]
  );
  const v = `${ver[0]?.people}|${ver[0]?.rules}`;
  const hit = keptPeople.get(season);
  if (hit && hit.v === v) return hit;
  const [{ rows }, rules] = await Promise.all([
    pool.query("SELECT id, props, role, injury, eligible, jersey, last_name FROM season_cast WHERE season_id = $1", [season]),
    seasonCastRules(season, pool),
  ]);
  const next = { v, people: new Map(rows.map((r) => [r.id as string, r as unknown as CastRow])), defs: propertyViews(rules.properties), over: rules.over };
  keptPeople.delete(season);
  keptPeople.set(season, next);
  if (keptPeople.size > MAX_KEPT_SEASONS) keptPeople.delete(keptPeople.keys().next().value!);
  return next;
}

/** The stamp itself, from the season's rows by id. */
function stampFrom<S>(
  st: S & { castProps?: Record<string, Record<string, string>>; castPropDefs?: CastPropertyView[] },
  links: { id: string; seasonCastId?: string | null }[],
  byId: Map<string, CastRow>,
  defs: CastPropertyView[],
  over: GroupsOver[]
): S {
  const out: Record<string, Record<string, string>> = {};
  // A sport's player's injury as their roster says it now (step 1.5: season_cast.injury), by castaway: a fact the lineup editor and
  // the draft room show (the design round), never saved.
  const injuries: Record<string, { code: string; status: string; date: string | null }> = {};
  // Step 2.3: the other positions a sport's player fills (season_cast.eligible: their league's rule over their roster's list), for a
  // lineup's slots (SlotLogic.fits), never saved.
  const eligible: Record<string, string[]> = {};
  // A sport's player's jersey number (season_cast.jersey, from their roster), shown with his last name (the user, 2026-12-12).
  const numbers: Record<string, string> = {};
  // Their last name as the roster gives it (season_cast.last_name; lane 6 part 53), for the surname a face shows.
  const lasts: Record<string, string> = {};
  for (const c of links) {
    const r = byId.get(c.seasonCastId!);
    if (!r) continue;
    if (r.injury && typeof r.injury === "object" && typeof r.injury.code === "string") injuries[c.id] = { ...r.injury };
    if (Array.isArray(r.eligible) && r.eligible.length) eligible[c.id] = r.eligible.filter((x: unknown) => typeof x === "string");
    if (typeof r.jersey === "string" && r.jersey.trim()) numbers[c.id] = r.jersey.trim();
    if (typeof r.last_name === "string" && r.last_name.trim()) lasts[c.id] = r.last_name.trim();
    const p = propsOf(r.props);
    if (typeof r.role === "string" && r.role.trim() && !p.position) p.position = r.role.trim();
    if (Object.keys(p).length) out[c.id] = p;
  }
  st.castProps = out;
  // Stamped even when nobody's hurt (step 2.4: IR reads someone missing from it as healthy; a copy without it can't tell).
  (st as { castInjuries?: typeof injuries }).castInjuries = injuries;
  if (Object.keys(eligible).length) (st as { castEligible?: typeof eligible }).castEligible = eligible;
  if (Object.keys(numbers).length) (st as { castNumbers?: typeof numbers }).castNumbers = numbers;
  if (Object.keys(lasts).length) (st as { castLast?: typeof lasts }).castLast = lasts;
  if (over.length) (st as { groupsOver?: GroupsOver[] }).groupsOver = structuredClone(over);
  st.castPropDefs = structuredClone(defs);
  return st;
}

/** A props column as read: only string values, by key. */
export function propsOf(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === "string" && x.trim()).map(([k, x]) => [k, (x as string).trim()]));
}

/** A bio column as read, or null. */
export function bioOf(v: unknown): CastBio | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const b = v as Record<string, unknown>;
  const out: CastBio = {};
  for (const k of ["hometown", "residence", "occupation", "line", "source", "playedBy"] as const) if (typeof b[k] === "string" && (b[k] as string).trim()) out[k] = (b[k] as string).trim();
  if (Number.isInteger(b.age)) out.age = b.age as number;
  // A team of two (season_cast.bio.two): each of them by name, with a face where there's one.
  const two = Array.isArray(b.two) ? (b.two as { name?: unknown; photo?: unknown }[]).filter((x) => typeof x?.name === "string" && x.name.trim()).map((x) => ({ name: (x.name as string).trim(), photo: typeof x.photo === "string" ? publicMediaSrc(x.photo) : null })) : [];
  if (two.length === 2) out.two = two;
  // Whoever is with them (season_cast.bio.partner: a dancer's pro).
  const p = b.partner as { name?: unknown; photo?: unknown } | null | undefined;
  if (typeof p?.name === "string" && p.name.trim()) out.partner = { name: p.name.trim(), photo: typeof p.photo === "string" ? publicMediaSrc(p.photo) : null };
  return Object.keys(out).some((k) => k !== "source") ? out : null;
}
