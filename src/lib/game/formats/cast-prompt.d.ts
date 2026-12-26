// Types for formats/cast-prompt.js: the "Import a cast" paste flow (docs/PLAN-cast-import-prompt.md).
import type { GameFormat } from "./index";
import type { RulebookCastProperty } from "./rulebook-schema";

/** What the cast flow reads off a format -- a whole GameFormat, or one with the show's own terms swapped in. */
export type CastFormat = Pick<GameFormat, "terms" | "hasGroups" | "roles"> & { name?: string; properties?: RulebookCastProperty[]; /** Teams of two: a row a team (the rulebook's cast.unit "pairs"). */ pairs?: boolean; /** What the show calls the one who's with each of them (the rulebook's cast.partner: "pro"). */ partner?: string | null };

/** Who someone is, as the show bills them (season_cast.bio): only what's stated. */
export interface CastBio {
  hometown?: string;
  residence?: string;
  age?: number;
  occupation?: string;
  line?: string;
  source?: string;
  /** A team of two who play as one (a rulebook's cast of pairs), whose row is named for both ("Erin & Javi"): each of them. */
  two?: { name: string; photo: string | null }[];
  /** Whoever is with them and isn't playing for themselves (a rulebook's cast.partner: a dancer's pro). */
  partner?: { name: string; photo: string | null };
  /** A scripted show's: who plays them, as its listing has it. */
  playedBy?: string;
}

export interface CastRow {
  name: string;
  /** What the show calls them for short, where it isn't their first name (season_cast.goes_by). */
  goesBy?: string;
  photoUrl: string;
  /** Only present when the format has groups. */
  startingGroup?: string;
  /** Only present when the format has roles: the default or one of format.roles.values. */
  startingRole?: string;
  /** Each declared property's value by key (season_cast.props), only those stated. */
  props: Record<string, string>;
  /** Their bio as billed, or null. */
  bio: CastBio | null;
  /** Why this row won't be imported; empty when it will. */
  problems: string[];
}

export interface ParsedCast {
  castaways: CastRow[];
  repairs: { at: string; message: string }[];
  sources: string[];
}

/** `year`: when the season premiered; `known`: who the TV listings credit in it (server/show-art.ts castAnchor), so an older season
 *  with the same name isn't the answer. */
export function buildCastPrompt(format: CastFormat, opts?: { seasonName?: string; showName?: string; year?: number | null; known?: string[] }): string;
export function parseCastImport(raw: unknown, format: CastFormat): ParsedCast;
export function cleanBio(raw: unknown, repairs: { at: string; message: string }[], at: string): CastBio | null;
export function cleanProps(raw: unknown, props: RulebookCastProperty[], repairs: { at: string; message: string }[], at: string): Record<string, string>;
/** What someone goes by as answered, or null where their first name says it (or it isn't stated). */
export function cleanGoesBy(raw: unknown, name: string): string | null;
/** The same as a person sets it by hand: what they type, or null for nothing and for what the name says by itself. */
export function setGoesBy(raw: unknown, name: string): string | null;
/** What someone goes by, in the words every question asks it with. */
export const GOES_BY: { ask: string; only: string; none: string; strict: string };
export const BIO_KEYS: (keyof CastBio)[];
