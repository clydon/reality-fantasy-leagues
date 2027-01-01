import { castOrder } from "@/lib/game/cast-order.js";
import { after } from "next/server";
import { askedAs } from "@/lib/game/show-asked.js";
import type { PoolClient } from "pg";
import { buildCastPrompt, parseCastImport } from "@/lib/game/formats/cast-prompt.js";
import { formatForRulebook, type FormatData } from "@/lib/game/formats/index.js";
import { LIBRARY } from "@/lib/game/formats/library/index.js";
import { compileRulebook } from "@/lib/game/formats/rulebook-compile.js";
import { howItWorks, type HowItWorks } from "@/lib/game/formats/rulebook-describe.js";
import { buildRulebookPrompt, parseRulebookAnswer, reviewRulebook } from "@/lib/game/formats/rulebook-research.js";
import { KINDS, cap, castProperties, kindOf, withGender, type RulebookBlocks, type RulebookKind } from "@/lib/game/formats/rulebook-schema.js";
import {
  castFromListing,
  foundLines,
  kindName,
  needsCast,
  salvage,
  scrubNames,
  startOf,
  templateBlocks,
  templateFor,
  withKind,
  type MadeCastRow,
  type SeriesStart,
  type TemplateRef,
} from "@/lib/game/make-game";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import { createRulebook, ensureLibraryEntry, ensureTemplate, getRulebook, inForceEdits, sourceFor } from "@db/rulebooks.js";
import { askBot, askBotStatus } from "./ask-bot";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { pool, HttpError } from "./db";
import { logDesk } from "./desk";
import { seenThrough } from "./guard";
import { ListingsUnavailable, showCast } from "./listings";
import { CURRENT_MS, castAnchor, castPhotosFor, charactersOf, findArtLater, notThisSeason } from "./show-art";
import { followSeason } from "./sports/season";
import { NAMES_CAME } from "./season-cast";
import { seasonHeaders, type SeasonHeader } from "./show-space";
import { libraryTemplates, otherSeasonRulebook } from "./templates";
import { askedSeason, seasonTail } from "@/lib/game/season-name.js";
import { bookKind } from "@/lib/game/listing";
import { awardsBlocks } from "@/lib/game/awards/rulebook.js";

// Make it a game (docs/PLAN-new-design.md step 10 part 2a; the mock's rulebook.js makeGame; GET/POST
// /api/seasons/[id]/make). A show someone added to follow ("Not a game yet", shows.set_up_at NULL) becomes a game for
// every couch from two answers: how it works (rulebook-research.js's prompt, starting from the nearest rulebook we have)
// and who's in it (cast-prompt.js's, or TVmaze's cast for a scripted series or a talk show). Anyone signed in can do it, free:
//
//   Ask ChatGPT for me: our bot (ask-bot.ts) asks after the request has answered (`after`, within the route's 300 s), the
//     how-it-works question first, then the cast; the page polls a version. Two asks that don't both fit in one request's
//     time pause between them, and the page that's open carries on (POST continue). A second tap joins the ask in flight.
//   Copy and paste it yourself: the same two questions, through Ask an AI's sheet (a /b/<code> brief), pasted back.
//
// The answers are kept as they came (db/migrations/0122 show_setups), one attempt per season shared by everyone who opens
// it; the review is worked out from them each time it's read: ChatGPT's kind (else the listing's guess), unless someone
// chose another with Change; what doesn't fit left out and listed (make-game.ts salvage); no names in the rulebook
// (scrubNames). Looks right sets the show up for everyone, in one transaction: the season's rulebook from the blocks (its
// maker its creator, new until another couch checks it; its parent the template it started from), the season playing by
// its rulebook (show_seasons.rulebook_live), the approved season cast, the compiled rules as the show's stored format (so
// every older path reads the same rules), and shows.set_up_at with its kind and words.

type Stage = "rules" | "cast" | "ready" | "failed" | "done";

interface SetupRow {
  id: string;
  season_id: string;
  started_by: string | null;
  couch_id: string | null;
  via: "bot" | "paste" | "template";
  stage: Stage;
  asking_at: Date | null;
  message: string | null;
  rules_answer: string | null;
  cast_answer: string | null;
  cast_from: "chat" | "listing" | null;
  kind: RulebookKind | null;
  start: SeriesStart | null;
  seconds: number | null;
  rulebook_id: string | null;
  done_by: string | null;
  done_at: Date | null;
  updated_at: Date;
  who: string | null;
}

export interface MakeReview {
  /** The kind as the review's one line says it, what ChatGPT (else the listing) said, and whether someone changed it. */
  kind: { key: RulebookKind; start: SeriesStart | null; name: string; tagline: string | null; guess: { key: RulebookKind; start: SeriesStart | null }; changed: boolean };
  /** How the whole season works, from these answers (rulebook-describe.js), spoiler-safe at where you are. */
  how: HowItWorks;
  /** The cast's heading for this kind, how many, what they're called ("crew members"), and each one. */
  cast: { label: string; count: number; unit: string; faces: { name: string; photo: string | null; line: string | null }[] };
  /** The kind needs a cast and there's none yet. */
  needsCast: boolean;
  /** What was left out because it didn't fit (a moment, a twist, a part of an episode). */
  dropped: string[];
  /** What can't be left out, so the answer has to be asked again. */
  problems: string[];
  /** What ChatGPT said didn't fit the choices. */
  leftOut: string[];
  approvable: boolean;
}

export interface MakeState {
  seasonId: string;
  /** "ZT Yacht Life 2". */
  label: string;
  /** Set up as a game already. */
  ready: boolean;
  /** Whoever set it up (once it's done), on your couch; else null. */
  madeBy: string | null;
  /** The season's rulebook, once it's set up (the desk's page for it). */
  rulebookId: string | null;
  setup: {
    id: string;
    via: "bot" | "paste" | "template";
    stage: Stage;
    /** Our bot is asking right now. */
    asking: boolean;
    /** Who started it, when it's someone on your couch (someone elsewhere: null, and `mine` false). */
    by: string | null;
    mine: boolean;
    message: string | null;
    /** What's been found so far, a line each. */
    found: string[];
    /** What a paste still needs: how it works, then (for every kind but talk) who's in it. */
    needs: "rules" | "cast" | null;
  } | null;
  review: MakeReview | null;
  bot: { available: boolean };
  /** Changes when anything here does (what the page polls). */
  v: string;
}

/** New attempts one person can start in a day (each can ask our bot). */
export const MAKES_A_DAY = 5;
/** An ask still marked as running after this was cut off (the route stops at 300 s). */
const ASK_STALE_MS = 6 * 60_000;
/** What one request may spend asking (the route's 300 s, less room to save what came back). */
const BUDGET_MS = 280_000;
/** Don't start the cast's ask with less than this left: pause, and the page carries on. */
const CAST_NEEDS_MS = 90_000;

const ROW = `s.*, left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who`;

async function openRow(seasonId: string): Promise<SetupRow | null> {
  const { rows } = await pool.query<SetupRow>(`SELECT ${ROW} FROM show_setups s LEFT JOIN "user" u ON u.id = s.started_by WHERE s.season_id = $1 AND s.done_at IS NULL`, [seasonId]);
  return rows[0] ?? null;
}

async function rowById(id: string): Promise<SetupRow> {
  const { rows } = await pool.query<SetupRow>(`SELECT ${ROW} FROM show_setups s LEFT JOIN "user" u ON u.id = s.started_by WHERE s.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, "That's gone: start again");
  return rows[0];
}

interface Show {
  header: SeasonHeader;
  tvmazeId: number | null;
  type: string | null;
  /** Its name as ChatGPT is asked about it: with its country (show-asked.js). */
  askedAs: string;
}

async function showOf(seasonId: string): Promise<Show> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const header = (await seasonHeaders([seasonId])).get(seasonId);
  if (!header) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query("SELECT tvmaze_id, listing, listing->>'type' AS type FROM shows WHERE id = $1", [header.show.id]);
  return { header, tvmazeId: rows[0]?.tvmaze_id ?? null, type: rows[0]?.type ?? null, askedAs: askedAs({ name: header.show.name, listing: rows[0]?.listing }) };
}

/** "The Traitors (US)" as people say it, with its season: "The Traitors 5". */
const labelOf = (h: SeasonHeader) => `${h.show.name.replace(/\s*\([^)]*\)\s*$/, "").trim() || h.show.name}${seasonTail(h)}`;
/** A season as it's asked about: "season 19", its own name beside it where it has one that doesn't say the number ("season 3, "November 12""),
 *  and by the number its network gives where that isn't the listings'. */
const seasonWords = (h: SeasonHeader) => {
  const [name, called] = [h.seasonName?.trim(), h.seasonCalled?.trim()];
  if (called && h.seasonNumber != null) return `season ${askedSeason({ season_number: h.seasonNumber, called })}`;
  if (h.seasonNumber == null) return name || "this season";
  if (name && new RegExp(`(^|\\D)${h.seasonNumber}(\\D|$)`).test(name)) return name;
  return `season ${h.seasonNumber}${name ? `, "${name}"` : ""}`;
};

// ---- the questions ----

/**
 * The rulebook it starts from: the same show's other season, else the desk's library and ours (make-game.ts templateFor: a
 * template for this show's family, one we have by name, else the nearest of its kind).
 */
async function templateOf(show: Show): Promise<{ ref: TemplateRef; blocks: RulebookBlocks } | null> {
  const other = await otherSeasonRulebook(pool, show.header.show.id, show.header.seasonId);
  if (other) return { ref: { from: "rulebook", id: other.id }, blocks: other.blocks };
  const library = await libraryTemplates();
  const ref = templateFor({ name: show.header.show.name, kind: bookKind(show.header.show.kind) as RulebookKind, type: show.type }, library);
  const blocks = templateBlocks(ref, library);
  return ref && blocks ? { ref, blocks } : null;
}

/** What was wrong with an answer that couldn't be used, kept on its attempt till it's asked again. */
const UNUSED = "Couldn't be used: ";
/** What's wrong with an answer, in the check's own words. */
const whyNot = (w: Worked | null) => [...(w?.review.problems ?? ["it couldn't be read"]), ...(w?.review.needsCast && !w.review.problems.length ? ["who's in it is missing"] : [])].join("; ").slice(0, 280);
/** The same question, told what was wrong with the last answer to it. */
const againLines = (wrong: string | null) => (wrong ? `\n\nYou've answered this once and it couldn't be used: ${wrong}. Send the whole JSON again with that put right. Every field asked for is in it, each with one of its listed values.` : "");

async function rulesPrompt(show: Show): Promise<string> {
  const h = show.header;
  return buildRulebookPrompt({ show: show.askedAs, season: seasonWords(h), airing: h.status === "airing", template: (await templateOf(show))?.blocks ?? null });
}

/** What the research says one part of a sport's season is called ("race": the rulebook's "parts", 0142's shows.episode_term), or null
 *  when the show is made of episodes, whatever goes on in one (a leg of The Amazing Race is what's raced, never what's watched). */
function episodeWordOf(blocks: RulebookBlocks): string | null {
  const word = kindOf(blocks) === "sport" ? (blocks as { parts?: { singular?: unknown } }).parts?.singular : null;
  return typeof word === "string" && word.trim() && word.trim().length <= 40 ? cap(word.trim()) : null;
}

/** The rules a cast is read against: the answer's terms, groups and roles, and the properties its blocks declare. */
const castFormatOf = (data: FormatData, blocks?: RulebookBlocks | null) => ({ ...formatForRulebook(data, "research"), properties: withGender(castProperties(blocks ?? null)), pairs: blocks?.cast?.unit === "pairs", partner: blocks?.cast?.partner?.singular ?? null });

// ---- the review ----

interface Worked {
  blocks: RulebookBlocks;
  data: FormatData | null;
  phaseStarts: Record<string, number>;
  cast: MadeCastRow[];
  review: MakeReview;
}

const formatIdOf = (h: SeasonHeader) => `made-${h.show.slug}`.replace(/[^a-z0-9-]/g, "-").slice(0, 60);

/** The cast as answered: TVmaze's rows as kept, or the chat's JSON read against the rules (rows with a problem left out). */
function castOf(row: SetupRow, data: FormatData | null, blocks?: RulebookBlocks | null): MadeCastRow[] {
  if (!row.cast_answer) return [];
  if (row.cast_from === "listing") {
    try {
      return JSON.parse(row.cast_answer) as MadeCastRow[];
    } catch {
      return [];
    }
  }
  if (!data) return [];
  try {
    const parsed = parseCastImport(row.cast_answer, castFormatOf(data, blocks));
    return parsed.castaways
      .filter((c) => !c.problems.length)
      .map((c) => ({ name: c.name, photoUrl: c.photoUrl || null, group: c.startingGroup?.trim() || null, note: null, props: c.props, bio: c.bio, goesBy: c.goesBy ?? null }));
  } catch {
    return [];
  }
}

/** The review, worked out from the answers: null until how it works is in. `seen`: where the reader is (guard.ts). */
function workOut(row: SetupRow, show: Show, seen: number): Worked | null {
  if (!row.rules_answer) return null;
  const h = show.header;
  let answer: Record<string, unknown>;
  try {
    answer = parseRulebookAnswer(row.rules_answer);
  } catch {
    return null;
  }
  // The cast's names first (from a first read of the rules), so the rulebook's check for names knows them.
  const firstRead = reviewRulebook(answer);
  let firstData: FormatData | null = null;
  try {
    const first = compileRulebook(salvage(firstRead.blocks as RulebookBlocks).blocks, { id: formatIdOf(h), reader: "research" });
    firstData = first.problems.length ? null : first.data;
  } catch {
    /* read the cast without its terms, then */
  }
  const castNames = castOf(row, firstData, firstRead.blocks as RulebookBlocks).map((c) => c.name);
  const read = reviewRulebook(answer, { castNames });
  const guessKey: RulebookKind = KINDS[read.blocks.kind as RulebookKind] ? (read.blocks.kind as RulebookKind) : ((bookKind(h.show.kind) as RulebookKind) ?? "competition");
  const guessStart: SeriesStart | null = guessKey === "series" ? ((read.blocks.start as SeriesStart) ?? startOf(show.type) ?? "reality") : null;
  const key = row.kind ?? guessKey;
  const start = key === "series" ? (row.start ?? (guessKey === "series" ? guessStart : startOf(show.type)) ?? "reality") : null;
  const { blocks: clean } = scrubNames(read.blocks as RulebookBlocks, read.problems);
  const kinded = withKind({ ...clean, show: typeof clean.show === "string" && clean.show.trim() ? clean.show : h.show.name }, key, start);
  const { blocks, dropped, problems } = salvage(kinded);
  const compiled = problems.length ? null : compileRulebook(blocks, { id: formatIdOf(h), reader: "research", phaseStarts: read.phaseStarts });
  const data = compiled && !compiled.problems.length ? compiled.data : null;
  const cast = castOf(row, data ?? firstData, blocks);
  const missingCast = needsCast(key) && cast.length < 2;
  const how = howItWorks(blocks, {
    compiled: data ?? undefined,
    seen,
    episodeCount: h.episodeCount,
    phaseStarts: read.phaseStarts,
    castCount: cast.length || undefined,
    updates: [],
    lineage: null,
  });
  const label = KINDS[key].labels.cast ?? "The cast";
  const review: MakeReview = {
    kind: { key, start, name: kindName(key, start), tagline: typeof blocks.tagline === "string" ? blocks.tagline : null, guess: { key: guessKey, start: guessStart }, changed: key !== guessKey || (key === "series" && start !== guessStart) },
    how,
    cast: {
      label,
      count: cast.length,
      unit: (cast.length === 1 ? blocks.cast?.singular : blocks.cast?.plural)?.trim() || (cast.length === 1 ? "person" : "people"),
      faces: cast.map((c) => ({ name: c.name, photo: c.photoUrl, line: c.group ?? c.note ?? (row.cast_from === "listing" ? "From the TV listing" : null) })),
    },
    needsCast: missingCast,
    dropped,
    problems: [...problems.map((p) => p.message), ...(compiled?.problems ?? [])],
    leftOut: (blocks.leftOut ?? []).filter((x) => typeof x === "string"),
    approvable: !problems.length && !!data && !missingCast,
  };
  return { blocks, data, phaseStarts: read.phaseStarts, cast, review };
}

/**
 * A cast from a listing ([] for any other kind, with none, or with the listings down): a scripted series' or talk show's from
 * TVmaze, a sport's from its linked games (sports/cast.ts: the provider's rosters, filled in when the sport was added, else
 * now). ChatGPT is asked only when there's none: it can't know a season's rosters as they are (the World Series, 2026-10-27).
 *
 * Never a reality series' (the user, 2026-11-05: Below Deck 13 got 40 crew, Captain Lee and Ben Robinson among them). TVmaze's
 * cast of a show is everyone who was ever its main cast, with no season to it: right for a scripted show's characters, and the
 * whole run of a reality series whose cast turns over. Its names come from the wiki through the cast prompt instead, anchored
 * to this season (castAnchor), and its photos from the season's credits (withPhotos: TMDB's, else TVmaze's).
 */
async function listingCast(show: Show, kind: RulebookKind, start: SeriesStart | null, base: string): Promise<MadeCastRow[]> {
  // Somebody's in it already (a season the show library listed with its people: library/import.ts): that's who's in it, and nobody's asked again.
  if (kind !== "sport") {
    const { rows } = await pool.query(`SELECT name, tribe_name AS "group", photo_url AS "photoUrl", props, bio, goes_by AS "goesBy" FROM season_cast WHERE season_id = $1 ORDER BY ${castOrder()}`, [show.header.seasonId]);
    if (rows.length) return rows.map((r) => ({ ...r, note: null }));
  }
  if (kind === "sport") return sportsCast(show.header.seasonId);
  if ((kind !== "series" && kind !== "talk") || !show.tvmazeId) return [];
  if (kind === "series" && start !== "scripted") return [];
  // A scripted season's own people, where TMDB has them; TVmaze's are the whole show's, right for a first season and the best there is for another.
  if (start === "scripted") {
    const own = await charactersOf(show.header.seasonId, base).catch((e) => (console.error("[make-game] characters:", e), []));
    if (own.length >= 3) return own.map((c) => ({ ...c, ...(c.note && { bio: { playedBy: c.note } }) }));
  }
  try {
    // An older season gets the actors' faces: the listing's pictures of them in the part can be the last season's.
    const old = !!show.header.premiereDate && Date.parse(show.header.premiereDate) < Date.now() - CURRENT_MS;
    return castFromListing(await showCast(show.tvmazeId, base), start, { faces: old });
  } catch (e) {
    if (e instanceof ListingsUnavailable) return [];
    throw e;
  }
}

/**
 * A scripted show's characters as it's added, from the listing (the season's own, with who plays them): nobody has to be asked, so the page that says who's in it is never empty while how it
 * works is found out, nor if it can't be. Setting it up finds them there (listingCast). Any other kind waits for its answer: a listing has everybody a reality show ever had.
 */
export async function castAtOnce(seasonId: string, base: string): Promise<number> {
  const show = await showOf(seasonId);
  if (show.header.ready || startOf(show.type) !== "scripted") return 0;
  const listed = await listingCast(show, "series", "scripted", base);
  for (const [i, p] of listed.entries())
    await pool.query("INSERT INTO season_cast (season_id, name, tribe_name, photo_url, bio, sort_order) VALUES ($1, $2, $3, $4, $5::jsonb, $6) ON CONFLICT (season_id, lower(name)) WHERE provider_ids IS NULL DO NOTHING", [
      seasonId,
      p.name.slice(0, 120),
      p.group,
      p.photoUrl,
      p.bio ? JSON.stringify(p.bio) : null,
      i,
    ]);
  return listed.length;
}

/** A sport's people from its linked games, team by team (their position as the line); linked and filled now when there are none. */
async function sportsCast(seasonId: string): Promise<MadeCastRow[]> {
  const read = async () =>
    (
      await pool.query(`SELECT name, tribe_name, role, photo_url FROM season_cast WHERE season_id = $1 AND provider_ids IS NOT NULL ORDER BY ${castOrder()}`, [seasonId])
    ).rows.map((r) => ({ name: r.name as string, photoUrl: (r.photo_url as string | null) ?? null, group: (r.tribe_name as string | null) ?? null, note: (r.role as string | null) ?? null }));
  const had = await read();
  if (had.length) return had;
  try {
    await followSeason(seasonId);
  } catch (e) {
    console.error("[make-game] sports cast", seasonId, e);
  }
  return read();
}

// ---- reading it ----

async function onCouch(userId: string, couchId: string | null): Promise<string | null> {
  if (!couchId || !isUuid(couchId)) return null;
  const { rows } = await pool.query("SELECT 1 FROM couch_members WHERE couch_id = $1 AND user_id = $2", [couchId, userId]);
  return rows.length ? couchId : null;
}

let health: { key: string; at: number; available: boolean } | null = null;
async function botAvailable(bot?: string): Promise<boolean> {
  // A check's stand-in (next dev only) answers at once: asked every time, so it going down is seen at once.
  if (bot) return (await askBotStatus({ bot })).available;
  const key = "";
  if (health && health.key === key && Date.now() - health.at < 20_000) return health.available;
  const { available } = await askBotStatus({ bot });
  health = { key, at: Date.now(), available };
  return available;
}

const askingNow = (row: SetupRow) => !!row.asking_at && Date.now() - row.asking_at.getTime() < ASK_STALE_MS;
const versionOf = (row: SetupRow | null, ready: boolean) => (row ? `${row.id}:${row.stage}:${askingNow(row) ? 1 : 0}:${row.updated_at.getTime()}` : ready ? "ready" : "none");

/** What a paste still needs. */
function needsOf(row: SetupRow, worked: Worked | null): "rules" | "cast" | null {
  if (!row.rules_answer || !worked) return "rules";
  return worked.review.needsCast ? "cast" : null;
}

/**
 * The faces an answer gave no photo: the season's credits' (show-art.ts castPhotosFor), shown in the review straight away and
 * saved with the cast by Looks right. Never written before that. The answer's own come first: the listings keep one headshot a
 * person, however old, and the answer's are this season's, from one page, so they match (the user, 2026-11-05).
 */
async function withPhotos(seasonId: string, worked: Worked, base?: string): Promise<void> {
  const want = worked.cast.filter((c) => !c.photoUrl).map((c) => c.name);
  if (!want.length) return;
  const found = await castPhotosFor(seasonId, want, base);
  if (!found.size) return;
  worked.cast = worked.cast.map((c) => (c.photoUrl || !found.has(c.name) ? c : { ...c, photoUrl: found.get(c.name)! }));
  for (const f of worked.review.cast.faces) if (!f.photo && found.has(f.name)) f.photo = found.get(f.name)!;
}

/** Make it a game for this season, as you see it: who's at it, how far, and the review once how it works is in. `base`: the
 *  TV listings (a check's stand-in), where the review's photos are looked for. */
export async function makeState(user: SessionUser, seasonId: string, couchId: string | null, bot?: string, base?: string): Promise<MakeState> {
  let show = await showOf(seasonId);
  const couch = await onCouch(user.id, couchId);
  // (Nobody's asked how an award show works.)
  if (show.header.show.kind === "awards" && !show.header.ready) {
    await makeAwards(seasonId);
    show = await showOf(seasonId);
  }
  const ready = show.header.ready;
  const row = ready ? null : await openRow(seasonId);
  let madeBy: string | null = null;
  let rulebookId: string | null = null;
  if (ready) {
    const { rows } = await pool.query(
      `SELECT left(split_part(COALESCE(NULLIF(trim(u.name), ''), u.username), ' ', 1), 15) AS who, s.couch_id, s.rulebook_id FROM show_setups s LEFT JOIN "user" u ON u.id = s.done_by WHERE s.season_id = $1 AND s.done_at IS NOT NULL ORDER BY s.done_at DESC LIMIT 1`,
      [seasonId]
    );
    madeBy = rows[0] && (rows[0].couch_id === couch || !rows[0].couch_id) ? rows[0].who : null;
    rulebookId = rows[0]?.rulebook_id ?? null;
  }
  const worked = row ? workOut(row, show, await seenThrough(user.id, seasonId)) : null;
  if (worked) await withPhotos(seasonId, worked, base);
  const mine = !!row && row.started_by === user.id;
  return {
    seasonId,
    label: labelOf(show.header),
    ready,
    madeBy,
    rulebookId,
    setup: row && {
      id: row.id,
      via: row.via,
      stage: row.stage,
      asking: askingNow(row),
      by: mine ? null : row.couch_id && row.couch_id === couch ? row.who : null,
      mine,
      message: row.message,
      found: worked ? foundLines(worked.blocks, worked.cast.length ? worked.cast : null) : [],
      needs: needsOf(row, worked),
    },
    review: worked?.review ?? null,
    bot: { available: ready ? false : await botAvailable(bot) },
    v: versionOf(row, ready),
  };
}

/** What the page polls while our bot asks: the version, and whether it's still asking (one small row). */
export async function makePoll(seasonId: string): Promise<{ v: string; asking: boolean; stage: Stage | null }> {
  if (!isUuid(seasonId)) throw new HttpError(404, "Season not found");
  const { rows } = await pool.query<SetupRow & { ready: boolean }>(
    `SELECT s.id, s.stage, s.asking_at, s.updated_at, sh.set_up_at IS NOT NULL AS ready
       FROM show_seasons ss JOIN shows sh ON sh.id = ss.show_id LEFT JOIN show_setups s ON s.season_id = ss.id AND s.done_at IS NULL
      WHERE ss.id = $1`,
    [seasonId]
  );
  if (!rows.length) throw new HttpError(404, "Season not found");
  const r = rows[0];
  const row = r.id ? r : null;
  return { v: versionOf(row, r.ready), asking: !!row && askingNow(row), stage: row?.stage ?? null };
}

/** A question to copy into your own chat: how it works, or (once that's in) who's in it. */
export async function makePrompt(user: SessionUser, seasonId: string, part: string | null): Promise<{ prompt: string; task: string }> {
  const show = await showOf(seasonId);
  if (show.header.ready) throw new HttpError(409, "It's a game already");
  const h = show.header;
  if (part === "rules") return { prompt: await rulesPrompt(show), task: `finding out how ${h.show.name} works` };
  if (part !== "cast") throw new HttpError(400, "part is rules or cast");
  const row = await openRow(seasonId);
  const worked = row ? workOut(row, show, await seenThrough(user.id, seasonId)) : null;
  if (!worked?.data) throw new HttpError(409, `First, how ${h.show.name} works`);
  const a = await castAnchor(seasonId);
  return {
    prompt: buildCastPrompt(castFormatOf(worked.data, worked.blocks), { seasonName: a.season ?? cap(seasonWords(h)), showName: show.askedAs, year: a.year, known: a.credits.map((c) => c.names[0]) }),
    task: `finding who's in ${labelOf(h)}`,
  };
}

// ---- asking, pasting, choosing ----

/** The season's open attempt, made if there's none (capped per person a day, except for the desk), for `via`. */
async function attempt(user: SessionUser, seasonId: string, couchId: string | null, via: "bot" | "paste" | "template"): Promise<SetupRow> {
  const found = await openRow(seasonId);
  if (found) return found;
  const { rows: today } = await pool.query("SELECT count(*)::int AS n FROM show_setups WHERE started_by = $1 AND created_at > now() - interval '1 day'", [user.id]);
  if (today[0].n >= MAKES_A_DAY && !isSuperAdminUser(user)) throw new HttpError(429, `You've made ${MAKES_A_DAY} shows into games today. Try again tomorrow.`);
  const couch = await onCouch(user.id, couchId);
  const { rows } = await pool.query("INSERT INTO show_setups (season_id, started_by, couch_id, via) VALUES ($1, $2, $3, $4) ON CONFLICT (season_id) WHERE done_at IS NULL DO NOTHING RETURNING id", [
    seasonId,
    user.id,
    couch,
    via,
  ]);
  return rowById(rows[0]?.id ?? (await openRow(seasonId))!.id);
}

async function notReady(seasonId: string): Promise<Show> {
  const show = await showOf(seasonId);
  if (show.header.ready) throw new HttpError(409, "It's a game already");
  return show;
}

/**
 * Ask ChatGPT for me: our bot asks what's still missing (how it works, then who's in it), after this answers. `again`:
 * ask how it works over (an answer that couldn't be used). An ask already going is joined.
 */
export async function askMake(user: SessionUser, seasonId: string, couchId: string | null, body: { again?: unknown }, base: string, bot?: string): Promise<MakeState> {
  await notReady(seasonId);
  if (!(await botAvailable(bot))) throw new HttpError(503, "Our bot isn't answering right now. Copy and paste works.");
  const row = await attempt(user, seasonId, couchId, "bot");
  if (askingNow(row)) return makeState(user, seasonId, couchId, bot, base);
  if (body.again === "rules") await pool.query("UPDATE show_setups SET rules_answer = NULL, kind = NULL, start = NULL, cast_answer = CASE WHEN cast_from = 'chat' THEN NULL ELSE cast_answer END WHERE id = $1", [row.id]);
  if (body.again === "cast") await pool.query("UPDATE show_setups SET cast_answer = NULL, cast_from = NULL WHERE id = $1", [row.id]);
  // Only one ask at a time, whoever tapped.
  const { rowCount } = await pool.query(
    `UPDATE show_setups SET via = 'bot', asking_at = now(), message = NULL, stage = CASE WHEN rules_answer IS NULL THEN 'rules' ELSE 'cast' END, updated_at = now()
      WHERE id = $1 AND (asking_at IS NULL OR asking_at < now() - make_interval(secs => $2))`,
    [row.id, ASK_STALE_MS / 1000]
  );
  if (rowCount) after(() => runAsk(row.id, seasonId, base, bot));
  return makeState(user, seasonId, couchId, bot, base);
}

/** Our bot's ask, after the response: how it works, then the cast (TVmaze's for a scripted series or talk show), as time allows. */
async function runAsk(id: string, seasonId: string, base: string, bot?: string, wrong: string | null = null): Promise<void> {
  const t0 = Date.now();
  const left = () => BUDGET_MS - (Date.now() - t0);
  const set = (fields: string, values: unknown[]) => pool.query(`UPDATE show_setups SET ${fields}, updated_at = now() WHERE id = $1`, [id, ...values]);
  try {
    const show = await showOf(seasonId);
    let row = await rowById(id);
    if (!row.rules_answer) {
      const { answer } = await askBot((await rulesPrompt(show)) + againLines(wrong), { bot, budgetMs: left() - 5_000, use: { feature: "make-rules", seasonId } });
      const parsed = parseRulebookAnswer(answer);
      if (!parsed.cast && !parsed.segments) throw new Error("ChatGPT answered something else. Ask again.");
      await set("rules_answer = $2, stage = 'cast'", [answer]);
      row = await rowById(id);
    }
    const worked = workOut(row, show, Infinity);
    if (!worked) throw new Error("ChatGPT's answer can't be read. Ask again.");
    const { key, start } = worked.review.kind;
    if (!row.cast_answer && (needsCast(key) || key === "talk")) {
      const listed = await listingCast(show, key, start, base);
      if (listed.length) await set("cast_answer = $2, cast_from = 'listing'", [JSON.stringify(listed)]);
      else if (needsCast(key)) {
        if (!worked.data) {
          // Not kept: with it there, asking again only read it again.
          await set("rules_answer = NULL", []);
          throw new Error(UNUSED + whyNot(worked));
        }
        // Not enough time left in this request for a second ask: the page that's open carries on.
        if (left() < CAST_NEEDS_MS) return void (await set("stage = 'cast', asking_at = NULL, seconds = $2", [Math.round((Date.now() - t0) / 1000)]));
        // This season and no other (show-art.ts castAnchor): a season named like an older one got the older one's cast.
        const a = await castAnchor(seasonId, base);
        const prompt = buildCastPrompt(castFormatOf(worked.data, worked.blocks), { seasonName: a.season ?? cap(seasonWords(show.header)), showName: show.askedAs, year: a.year, known: a.credits.map((c) => c.names[0]) });
        const { answer } = await askBot(prompt, { bot, budgetMs: left() - 5_000, use: { feature: "make-cast", seasonId } });
        const cast = parseCastImport(answer, castFormatOf(worked.data, worked.blocks));
        if (!cast.castaways.some((c) => !c.problems.length)) throw new Error("ChatGPT didn't find who's in it. Ask again, or paste it.");
        const wrong = notThisSeason(cast.castaways.filter((c) => !c.problems.length).map((c) => c.name), a.credits);
        if (wrong) throw new Error(`${wrong} Ask again.`);
        await set("cast_answer = $2, cast_from = 'chat'", [answer]);
      }
    }
    await set("stage = 'ready', asking_at = NULL, seconds = $2", [Math.round((Date.now() - t0) / 1000)]);
  } catch (e) {
    const message = e instanceof Error ? e.message : "ChatGPT didn't answer";
    await set("stage = 'failed', asking_at = NULL, message = $2, seconds = $3", [message.slice(0, 300), Math.round((Date.now() - t0) / 1000)]).catch((err) =>
      console.error("[make-game] couldn't record", id, err)
    );
  }
}

/**
 * Getting it ready (season-fill.ts, docs/PLAN-getting-it-ready.md): a brand-new show made a game by itself as it's added, as
 * whoever added it (no day's limit: it's one per show added). Our bot asks what's still missing, now: how it works, then who's
 * in it. When our check passes it's set up as Looks right sets it up, new until another couch checks it (never the desk's,
 * whoever added it). "done" once it's a game; "paused" when the time ran out between the two asks (the next run carries on),
 * or with `ask` false (our bot's away) while what's been pasted isn't both answers yet; "busy" while an ask is going already
 * (someone's own, from Make it a game); "needs" when the answer needs a person (Make it a game shows the review). With `again`, an answer
 * of our bot's that can't be used is a failed ask, and the next one is told what was wrong with it: nobody has to look at what asking again
 * puts right (the user, 2026-12-26, of a show left with nothing: "is this what a user should expect? Feels barren"). A failed ask
 * throws its reason. Copy and paste (season-fill.ts fillPaste, the free way) fills the same attempt, so answers pasted there
 * are set up here too, with no bot.
 */
export async function autoMake(userId: string, seasonId: string, base: string, bot?: string, o: { ask?: boolean; again?: boolean } = {}): Promise<"done" | "paused" | "busy" | "needs"> {
  const show = await showOf(seasonId);
  if (show.header.ready) return "done";
  await pool.query("INSERT INTO show_setups (season_id, started_by, via) VALUES ($1, $2, 'bot') ON CONFLICT (season_id) WHERE done_at IS NULL DO NOTHING", [seasonId, userId]);
  let row = await openRow(seasonId);
  if (!row || askingNow(row)) return "busy";
  if (row.stage !== "ready" && o.ask === false) return "paused";
  if (row.stage !== "ready") {
    const wrong = row.message?.startsWith(UNUSED) ? row.message.slice(UNUSED.length) : null;
    const { rowCount } = await pool.query(
      `UPDATE show_setups SET via = 'bot', asking_at = now(), message = NULL, stage = CASE WHEN rules_answer IS NULL THEN 'rules' ELSE 'cast' END, updated_at = now()
        WHERE id = $1 AND (asking_at IS NULL OR asking_at < now() - make_interval(secs => $2))`,
      [row.id, ASK_STALE_MS / 1000]
    );
    if (!rowCount) return "busy";
    await runAsk(row.id, seasonId, base, bot, wrong);
    row = await rowById(row.id);
    if (row.stage === "failed") throw new Error(row.message?.startsWith(UNUSED) ? "ChatGPT's answer couldn't be used." : (row.message ?? "ChatGPT didn't answer"));
    if (row.stage !== "ready") return "paused";
  }
  const worked = workOut(row, show, Infinity);
  if (!worked?.review.approvable) {
    if (!o.again || row.via !== "bot") return "needs";
    // What's wrong is said to the next ask; a cast that's in stays where only how it works couldn't be used.
    const rules = !worked || worked.review.problems.length > 0;
    await pool.query(
      `UPDATE show_setups SET stage = 'failed', message = $2, rules_answer = CASE WHEN $3 THEN NULL ELSE rules_answer END,
              cast_answer = CASE WHEN $4 THEN NULL ELSE cast_answer END, cast_from = CASE WHEN $4 THEN NULL ELSE cast_from END, updated_at = now() WHERE id = $1`,
      [row.id, UNUSED + whyNot(worked), rules, !!worked?.review.needsCast]
    );
    throw new Error("ChatGPT's answer couldn't be used.");
  }
  // Whoever added it, as plain someone: what it makes is new until another couch checks it, even when they run the desk.
  await confirmMake({ id: userId } as SessionUser, seasonId, null, base, { auto: true });
  return "done";
}

/** Copy and paste it yourself: an answer to how it works (`part: "rules"`) or to who's in it (`"cast"`). */
export async function pasteMake(user: SessionUser, seasonId: string, couchId: string | null, body: { part?: unknown; answer?: unknown }, base: string): Promise<MakeState> {
  const show = await notReady(seasonId);
  const answer = typeof body.answer === "string" ? body.answer.trim() : "";
  if (!answer) throw new HttpError(400, "Paste the AI's whole answer");
  if (answer.length > 200_000) throw new HttpError(400, "That's too long to be the answer");
  let row = await attempt(user, seasonId, couchId, "paste");
  if (askingNow(row)) throw new HttpError(409, "Our bot is asking right now. It'll be ready in a minute or two.");
  if (body.part === "rules") {
    let parsed: Record<string, unknown>;
    try {
      parsed = parseRulebookAnswer(answer);
    } catch (e) {
      throw new HttpError(400, (e as Error).message);
    }
    if (!parsed.cast && !parsed.segments) throw new HttpError(400, "That's an answer to something else. Paste the answer to how the show works.");
    await pool.query("UPDATE show_setups SET via = 'paste', rules_answer = $2, kind = NULL, start = NULL, message = NULL, stage = 'cast', updated_at = now() WHERE id = $1", [row.id, answer]);
  } else if (body.part === "cast") {
    const worked = workOut(row, show, Infinity);
    if (!worked?.data) throw new HttpError(409, "First, how the show works");
    const cast = parseCastImport(answer, castFormatOf(worked.data, worked.blocks));
    const ok = cast.castaways.filter((c) => !c.problems.length);
    if (!ok.length) throw new HttpError(400, cast.castaways.length ? `None of them could be read: ${cast.castaways[0].problems[0]}` : "There's nobody in that answer. Paste the answer to who's in it.");
    await pool.query("UPDATE show_setups SET via = 'paste', cast_answer = $2, cast_from = 'chat', message = NULL, updated_at = now() WHERE id = $1", [row.id, answer]);
  } else throw new HttpError(400, "part is rules or cast");
  row = await rowById(row.id);
  await settleStage(row, show, base);
  return makeState(user, seasonId, couchId, undefined, base);
}

/**
 * Start from a template (the desk's New show flow, step 10 part 3): a rulebook from the library (or the same show's other
 * season) is the answer to how the show works, named for this show, its tagline left behind; the cast is then asked for,
 * pasted or read from the listing as for any answer, and Looks right sets it up with the template as its parent. The desk's.
 */
export async function templateMake(user: SessionUser, seasonId: string, couchId: string | null, body: { template?: unknown }, base: string): Promise<MakeState> {
  if (!isSuperAdminUser(user)) throw new HttpError(403, "Starting from a template is the desk's");
  const show = await notReady(seasonId);
  const id = String(body.template ?? "");
  if (!isUuid(id)) throw new HttpError(400, "Which template?");
  const t = await getRulebook(pool, id);
  if (!t || t.status === "archived" || !t.blocks) throw new HttpError(404, "That template's gone");
  if (t.ownerKind === "league") throw new HttpError(400, "A couch's own copy isn't a starting point");
  const blocks = { ...(blocksAt(t.blocks, await inForceEdits(pool, id), Infinity) as RulebookBlocks), show: show.header.show.name, derivedFrom: `rulebook:${id}` };
  delete blocks.tagline;
  let row = await attempt(user, seasonId, couchId, "template");
  if (askingNow(row)) throw new HttpError(409, "Our bot is asking right now. It'll be ready in a minute or two.");
  await pool.query(
    `UPDATE show_setups SET via = 'template', rules_answer = $2, kind = NULL, start = NULL, message = NULL, stage = 'cast',
            cast_answer = CASE WHEN cast_from = 'listing' THEN NULL ELSE cast_answer END, cast_from = CASE WHEN cast_from = 'listing' THEN NULL ELSE cast_from END, updated_at = now()
      WHERE id = $1`,
    [row.id, JSON.stringify(blocks)]
  );
  row = await rowById(row.id);
  await settleStage(row, show, base);
  return makeState(user, seasonId, couchId, undefined, base);
}

/** After an answer or a kind: the cast from the listing when it can come from there, then ready or still needing the cast. */
async function settleStage(row: SetupRow, show: Show, base: string): Promise<void> {
  const worked = workOut(row, show, Infinity);
  if (!worked) return;
  const { key, start } = worked.review.kind;
  if (!row.cast_answer && (needsCast(key) || key === "talk")) {
    const listed = await listingCast(show, key, start, base);
    if (listed.length) {
      await pool.query("UPDATE show_setups SET cast_answer = $2, cast_from = 'listing' WHERE id = $1", [row.id, JSON.stringify(listed)]);
      row = await rowById(row.id);
    }
  }
  const after_ = workOut(row, show, Infinity);
  await pool.query("UPDATE show_setups SET stage = $2, updated_at = now() WHERE id = $1", [row.id, after_?.review.needsCast ? "cast" : "ready"]);
}

/** Change on the review: another kind of show (a series picks reality or scripted). Nothing ChatGPT found is lost. */
export async function kindMake(user: SessionUser, seasonId: string, couchId: string | null, body: { kind?: unknown; start?: unknown }, base: string): Promise<MakeState> {
  const show = await notReady(seasonId);
  if (typeof body.kind !== "string" || !KINDS[body.kind as RulebookKind]) throw new HttpError(400, "kind is competition, series, talk or sport");
  const kind = body.kind as RulebookKind;
  const start = kind === "series" ? (body.start === "scripted" ? "scripted" : "reality") : null;
  const row = await openRow(seasonId);
  if (!row?.rules_answer) throw new HttpError(409, "First, how the show works");
  // A cast from the listing was read for the old kind (a scripted series' characters): read again for this one.
  await pool.query(
    "UPDATE show_setups SET kind = $2, start = $3, cast_answer = CASE WHEN cast_from = 'listing' THEN NULL ELSE cast_answer END, cast_from = CASE WHEN cast_from = 'listing' THEN NULL ELSE cast_from END, updated_at = now() WHERE id = $1",
    [row.id, kind, start]
  );
  if (!askingNow(row)) await settleStage(await rowById(row.id), show, base);
  return makeState(user, seasonId, couchId, undefined, base);
}

/** Start over: forget how it works (and the kind), the cast, or the whole attempt. */
export async function restartMake(user: SessionUser, seasonId: string, couchId: string | null, body: { part?: unknown }, base?: string): Promise<MakeState> {
  await notReady(seasonId);
  const row = await openRow(seasonId);
  if (row && askingNow(row)) throw new HttpError(409, "Our bot is asking right now. It'll be ready in a minute or two.");
  if (row) {
    if (body.part === "cast") await pool.query("UPDATE show_setups SET cast_answer = NULL, cast_from = NULL, stage = 'cast', message = NULL, updated_at = now() WHERE id = $1", [row.id]);
    else await pool.query("DELETE FROM show_setups WHERE id = $1 AND done_at IS NULL", [row.id]);
  }
  return makeState(user, seasonId, couchId, undefined, base);
}

// ---- Looks right: the show set up for everyone ----

/** The rulebook it started from, as a row (the made rulebook's parent): a built-in's template, a library file's entry, or a
 *  rulebook row (the desk's library, the same show's other season, or the template it was started from). */
async function templateRow(c: PoolClient, ref: TemplateRef | null): Promise<{ id: string; version: number } | null> {
  if (!ref) return null;
  if (ref.from === "builtin") return (await ensureTemplate(c, await sourceFor(c, ref.id))).row;
  if (ref.from === "rulebook") {
    const { rows } = await c.query("SELECT id, version FROM rulebooks WHERE id = $1", [ref.id]);
    return rows[0] ?? null;
  }
  const entry = LIBRARY[ref.id];
  return entry ? (await ensureLibraryEntry(c, entry)).row : null;
}

/** The template a rulebook answer was started from (Start from a template writes "rulebook:<id>" into derivedFrom). */
const startedFrom = (blocks: RulebookBlocks): TemplateRef | null => {
  const m = typeof blocks.derivedFrom === "string" ? blocks.derivedFrom.match(/^rulebook:([0-9a-f-]{36})$/) : null;
  return m ? { from: "rulebook", id: m[1] } : null;
};

/** Looks right: the season's rulebook and cast (with the photos the review showed), and the show set up for every couch.
 *  `auto`: nobody tapped it (Getting it ready, autoMake): so its History line and the rulebook's provenance say. */
export async function confirmMake(user: SessionUser, seasonId: string, couchId: string | null, base?: string, o: { auto?: boolean } = {}): Promise<MakeState> {
  await setUp(user, seasonId, couchId, base, o);
  return makeState(user, seasonId, couchId, undefined, base);
}

/**
 * A season's file from the show library (library/import.ts): how it works and who's in it as they came in the file, set up as Looks right sets
 * them up, as the desk's own (they were checked before the file was made). A season that hasn't said who's in it yet is set up without a cast,
 * as a game's next season is. Nothing outside is asked: the file has the photos.
 */
export async function makeFromFile(seasonId: string, file: { rules: string; cast: string | null; castFrom: "chat" | "listing" | null }): Promise<void> {
  await pool.query("INSERT INTO show_setups (season_id, started_by, via, stage, rules_answer, cast_answer, cast_from) VALUES ($1, NULL, 'paste', 'ready', $2, $3, $4)", [
    seasonId,
    file.rules,
    file.cast,
    file.cast ? file.castFrom : null,
  ]);
  await setUp({ id: null as unknown as string } as SessionUser, seasonId, null, undefined, { library: true, castLater: !file.cast });
}

/** An award show's rules, written here and asked of nobody (lib/game/awards/rulebook.js): every one of them is the same night. */
export async function makeAwards(seasonId: string): Promise<void> {
  const h = (await showOf(seasonId)).header;
  await pool.query("INSERT INTO show_setups (season_id, started_by, via, stage, rules_answer) SELECT $1, NULL, 'paste', 'ready', $2 WHERE NOT EXISTS (SELECT 1 FROM show_setups WHERE season_id = $1 AND done_at IS NULL)", [
    seasonId,
    JSON.stringify(awardsBlocks({ show: h.show.name })),
  ]);
  await pool.query("UPDATE show_setups SET via = 'paste', stage = 'ready', rules_answer = $2, cast_answer = NULL, cast_from = NULL WHERE season_id = $1 AND done_at IS NULL", [seasonId, JSON.stringify(awardsBlocks({ show: h.show.name }))]);
  await setUp({ id: null as unknown as string } as SessionUser, seasonId, null, undefined, { library: true, castLater: true, awards: true });
}

/** What a file's answers make, nothing written: why they can't be used, or their blocks (to hold beside a rulebook that's there). */
export async function readFileRules(seasonId: string, rules: string, cast: string | null): Promise<{ blocks: RulebookBlocks; problems: string[]; dropped: string[]; leftOut: string[] } | null> {
  const row = { rules_answer: rules, cast_answer: cast, cast_from: cast ? "chat" : null, kind: null, start: null } as SetupRow;
  const worked = workOut(row, await showOf(seasonId), Infinity);
  return worked && { blocks: worked.blocks, problems: worked.review.problems, dropped: worked.review.dropped, leftOut: worked.review.leftOut };
}

async function setUp(user: SessionUser, seasonId: string, couchId: string | null, base: string | undefined, o: { auto?: boolean; library?: boolean; castLater?: boolean; awards?: boolean }): Promise<void> {
  const show = await notReady(seasonId);
  const h = show.header;
  const row = await openRow(seasonId);
  if (!row) throw new HttpError(409, "Nothing to set up yet");
  if (askingNow(row)) throw new HttpError(409, "Our bot is asking right now. It'll be ready in a minute or two.");
  const worked = workOut(row, show, Infinity);
  const usable = !!worked && (worked.review.approvable || (!!o.castLater && !worked.review.problems.length));
  if (!worked || !usable || !worked.data) throw new HttpError(409, worked?.review.needsCast ? "Who's in it is still missing" : "That answer can't be used. Ask again.");
  if (!o.library) await withPhotos(seasonId, worked, base);
  const { blocks, data, phaseStarts, cast } = worked;
  const { key } = worked.review.kind;
  const formatId = data.id;
  const template = row.via === "template" ? startedFrom(blocks) : ((await templateOf(show))?.ref ?? null);
  // The desk's own (a site admin made it): it's checked as it's made. Anyone else's is new until another couch checks it.
  const desk = !!o.library || isSuperAdminUser(user);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const { rows: lock } = await c.query("SELECT set_up_at FROM shows WHERE id = $1 FOR UPDATE", [h.show.id]);
    if (lock[0]?.set_up_at) throw new HttpError(409, "Someone made it a game a moment ago");
    const parent = await templateRow(c, template);
    // Anything the season had (a mirror of the show's default format, made before it was a game) steps aside.
    await c.query("UPDATE rulebooks SET status = 'archived', updated_at = now() WHERE owner_kind = 'season' AND season_id = $1 AND status <> 'archived'", [seasonId]);
    const book = await createRulebook(c, {
      name: labelOf(h),
      kind: key,
      ownerKind: "season",
      seasonId,
      isTemplate: false,
      status: "in_force",
      parentKind: parent ? "rulebook" : "none",
      parentId: parent?.id ?? null,
      parentVersion: parent?.version ?? null,
      reader: "research",
      blocks,
      compiled: data,
      compiledSource: "blocks",
      base: null,
      aliases: { events: {}, exits: {} },
      phaseStarts,
      provenance: { from: "made", via: row.via, by: user.id, couch: row.couch_id, setup: row.id, template, dropped: worked.review.dropped, leftOut: worked.review.leftOut, ...(o.auto ? { auto: true } : {}), ...(o.awards ? { awards: true } : o.library ? { library: true } : {}) },
      reviewStatus: desk ? "reviewed" : "unreviewed",
      createdBy: user.id,
      ...(desk ? { approvedBy: user.id, approvedAt: new Date().toISOString() } : {}),
    });
    // The cast: the season's, approved, finished (only the desk changes it from here).
    for (const [i, p] of cast.entries()) {
      await c.query(
        "INSERT INTO season_cast (season_id, name, tribe_name, photo_url, props, bio, sort_order, goes_by) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8) ON CONFLICT (season_id, lower(name)) WHERE provider_ids IS NULL DO NOTHING",
        [seasonId, p.name.slice(0, 120), p.group, p.photoUrl, JSON.stringify(p.props ?? {}), p.bio ? JSON.stringify(p.bio) : null, i, p.goesBy ?? null]
      );
    }
    if (cast.length) {
      await c.query("INSERT INTO season_cast_changes (season_id, field, after, changed_by) VALUES ($1, 'created', $2, $3)", [seasonId, String(cast.length), user.id]);
      if (row.cast_from !== "listing" && row.cast_answer?.includes('"goesBy"')) await c.query(NAMES_CAME, [seasonId]);
    }
    await c.query(
      `UPDATE show_seasons SET rulebook_id = $2, rulebook_live = true, cast_size = $3, cast_approved_at = CASE WHEN $3 > 0 THEN now() END,
              cast_approved_by = CASE WHEN $3 > 0 THEN $4 END, cast_locked_at = CASE WHEN $3 > 0 THEN now() END, cast_tribes_confirmed = true,
              tribes_from_episode = NULL, updated_at = now()
        WHERE id = $1`,
      [seasonId, book.id, o.castLater ? null : cast.length, user.id]
    );
    // The compiled rules as the show's stored format too, so whatever still reads a show's format reads these rules.
    await c.query(
      `INSERT INTO show_formats (id, name, status, proposal, data, created_by, approved_by, approved_at) VALUES ($1, $2, 'approved', $3, $4, $5, $5, now())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, status = 'approved', version = show_formats.version + 1, approved_at = now(), updated_at = now()`,
      [formatId, data.name, JSON.stringify({ madeFrom: "rulebook", rulebookId: book.id }), JSON.stringify(data), user.id]
    );
    await c.query(
      // Its word for an episode (0142): the research's own ("race"), else a sport keeps what its listing said, else Episode.
      `UPDATE shows SET set_up_at = now(), kind = $2, format = $3, castaway_term = $4, tribe_term = $5,
              episode_term = COALESCE($6, CASE WHEN $2 IN ('sport', 'awards') THEN episode_term ELSE 'Episode' END), updated_at = now()
        WHERE id = $1`,
      // (An award show stays one: its rulebook is a talk show's.)
      [h.show.id, key === "talk" && h.show.kind === "awards" ? "awards" : key, formatId, data.terms.castaway, data.terms.tribe, episodeWordOf(blocks)]
    );
    await c.query("UPDATE show_setups SET stage = 'done', done_at = now(), done_by = $2, rulebook_id = $3, updated_at = now() WHERE id = $1", [row.id, user.id, book.id]);
    await logDesk(c, {
      entity: "rulebook",
      entityId: book.id,
      action: "made",
      text: `${labelOf(h)} made a game (${o.awards ? "by itself: every award show is played the same way" : o.library ? "from the show library" : o.auto ? "by itself, as it was added" : row.via === "bot" ? "Ask ChatGPT for me" : row.via === "template" ? "from a template" : "copy and paste"}): ${kindName(key, worked.review.kind.start).toLowerCase()}, ${cast.length} in the cast`,
      userId: user.id,
    });
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
  // The show's art, the season's poster and the cast's photos (anyone still without one), found after the answer (show-art.ts).
  if (!o.library) findArtLater({ showId: h.show.id, seasonId }, base);
}
