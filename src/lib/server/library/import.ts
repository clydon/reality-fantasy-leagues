import type { PoolClient } from "pg";
import crypto from "node:crypto";
import { blocksAt, diffBlocks } from "@/lib/game/formats/rulebook-patch.js";
import { SCALE, scaledTable } from "@/lib/game/formats/scale";
import { cleanBio, parseCastImport } from "@/lib/game/formats/cast-prompt.js";
import { castProperties, type RulebookBlocks } from "@/lib/game/formats/rulebook-schema.js";
import { hitOf } from "@/lib/game/listing";
import { canonical, fileLabel, fileProblems, heldTogether, saidKey, withLater, type FileEpisode, type Reader, type Said, type SeasonFile } from "@/lib/game/season-file";
import { checklistKeys, researchFromPaste } from "@db/episode-research.js";
import { ensureSeasonRulebook, inForceEdits, saveChain } from "@db/rulebooks.js";
import { seasonFormat } from "@db/season-rule-changes.js";
import { listedSeason, makeShow, showForListing } from "../add-show";
import type { SessionUser } from "../auth-helpers";
import { fillShownFrom } from "../came-in";
import { factsOfRun } from "../bot-results";
import { fullCovers, submitIn, type SubmissionSource } from "../community-results";
import { HttpError, pool, tx } from "../db";
import { logDesk } from "../desk";
import { castFromFile } from "../desk-cast-page";
import { gamesWithPeople } from "../season-fill";
import { pasteScoresByItself } from "../desk-rulebooks";
import { saveRecaps } from "../episode-recaps";
import { makeFromFile, readFileRules } from "../make-game";
import { inOneTx } from "./one-tx";

// A season's file imported whole (docs/PLAN-show-library.md; POST /api/library/import, which only scripts/server/library.sh calls). It goes in
// by the app's own ways: a show made from its listing (add-show.ts), set up as a game (make-game.ts), its moments priced (desk-rulebooks.ts),
// its cast sent (desk-cast-page.ts), each reader's answers filed as a source of their own and settled with the rest (community-results.ts),
// all in one transaction (one-tx.ts). A try is the same thing taken back at the end, so what it says it would do is what it does.
//
// What it never does:
//   a season somebody plays   nothing's written on it at all; where the file says otherwise is a line on the desk
//   what's there              a rulebook, a cast, an episode anybody has answered, a write-up: left as it is. Only blanks are filled (a photo, a
//                             bio, a name they go by), never one a person emptied. The one exception is a cast the file says is wrong here
//                             (`cast.again`), and only while nobody has used the season and no result names anybody (startOver)
//   half a file               a result its readers still split on, or only one of them found, and the whole file is refused: imported results
//                             wait for nobody, so our bot has nothing to look up again (watched-results.ts, the tie-break)
// The same file twice changes nothing. What it added is kept with it (library_imports.added), so all of it can be taken back in one step while
// nobody follows or plays the season (takeBack; the season's History on the desk).

/** Where the file and the site say different things: where, and how many. Never what: an episode ahead of whoever reads the desk is a spoiler. */
export interface Differs {
  what: "name" | "rules" | "cast" | "episode" | "questions";
  episode?: number;
  /** In the file and not on the site, and the other way round. */
  file: number;
  site: number;
  line: string;
}

export interface ImportReport {
  label: string;
  hash: string;
  /** Written for good; else a try, or nothing to add. */
  kept: boolean;
  importId: string | null;
  seasonId: string | null;
  /** What it adds, a line each. */
  adds: string[];
  /** What's there already and the same, or left as it is. */
  leaves: string[];
  differs: Differs[];
  /** Why it can't go in (then nothing does). */
  problems: string[];
}

interface Added {
  show?: boolean;
  season?: boolean;
  /** A show that was here and not a game yet, set up by the file: how it was. */
  setUp?: { show: Record<string, unknown>; season: Record<string, unknown> };
  cast?: string[];
  /** Whoever was in it before a cast made again: their rows, which taking it back puts there again. */
  castWas?: Record<string, unknown>[];
  filled?: { id: string; field: "photo_url" | "goes_by" | "props" | "bio.partner"; to: unknown }[];
  episodes?: number[];
  recaps?: number[];
  /** What its network calls it. */
  called?: string;
}

const SOURCE: Record<Reader, SubmissionSource> = { a: "library-a", b: "library-b", c: "library-c" };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "3 to 5, 8". */
function runs(ns: number[]): string {
  const s = [...ns].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (s[j + 1] === s[j] + 1) j++;
    out.push(j - i > 1 ? `${s[i]} to ${s[j]}` : s.slice(i, j + 1).join(", "));
    i = j + 1;
  }
  return out.join(", ");
}

/** The file can't go in as it is: every reason, nothing written. */
class Refused extends Error {
  constructor(public problems: string[]) {
    super(problems[0]);
  }
}

export const hashOf = (file: SeasonFile) => crypto.createHash("sha256").update(canonical(file)).digest("hex");

/** Try a file, or (`go`) put it in. */
export async function importSeason(raw: unknown, o: { go: boolean; now?: Date }): Promise<ImportReport> {
  const bad = fileProblems(raw);
  const file = raw as SeasonFile;
  const report: ImportReport = { label: bad.length ? "This file" : fileLabel(file), hash: hashOf(file), kept: false, importId: null, seasonId: null, adds: [], leaves: [], differs: [], problems: bad };
  if (bad.length) return report;
  try {
    const done = await inOneTx(
      async (db) => {
        // One import at a time: two of the same file at once would each find nothing here.
        await db.query("SELECT pg_advisory_xact_lock(hashtext('library_imports'))");
        await write(db, file, report, o.now ?? new Date());
        report.kept = o.go && (report.adds.length > 0 || report.differs.length > 0);
        return report;
      },
      (r) => r.kept
    );
    // Whoever its answers say came in partway, before anybody opens it (came-in.ts).
    if (done.kept && done.seasonId) await fillShownFrom(done.seasonId).catch((e) => console.error("[library] who comes in later:", e));
    return done;
  } catch (e) {
    if (e instanceof Refused) return { ...report, adds: [], differs: [], problems: e.problems };
    // An answer the app's own readers refuse says why in words (HttpError, a parse).
    if (e instanceof HttpError && e.status < 500) return { ...report, adds: [], differs: [], problems: [e.message] };
    throw e;
  }
}

/** A season as a file laid it down: where its episodes go. */
export interface Laid {
  slug: string;
  showId: string;
  seasonId: string;
  number: number;
  /** How it's played is this database's own, not the file's: what's asked and read is in its words. */
  otherRules: boolean;
}

/** A file laid down in the caller's transaction, for what the app would ask next (library/make.ts): a file still being made. */
export async function layDown(db: PoolClient, file: SeasonFile): Promise<Laid> {
  const r: ImportReport = { label: "", hash: "", kept: false, importId: null, seasonId: null, adds: [], leaves: [], differs: [], problems: [] };
  await write(db, file, r, new Date());
  const { rows } = await db.query("SELECT s.id, s.slug FROM shows s JOIN show_seasons ss ON ss.show_id = s.id WHERE ss.id = $1", [r.seasonId]);
  return { slug: rows[0].slug, showId: rows[0].id, seasonId: r.seasonId!, number: file.season.tv.number, otherRules: r.differs.some((d) => d.what === "rules") };
}

async function write(db: PoolClient, file: SeasonFile, r: ImportReport, now: Date): Promise<void> {
  const added: Added = {};
  const hit = hitOf(file.show.tv);

  // ---- the show and its season ----
  let showId = await showForListing(hit, now.toISOString());
  if (!showId) {
    showId = await makeShow(db, null, hit.name, { hit, fetchedAt: now.toISOString() }, false);
    added.show = true;
    r.adds.push(`${hit.name}, with its art`);
  }
  // Held to the end, a minute or two on the server: nobody else changes the show meanwhile, and whatever only points at it goes on.
  const { rows: shows } = await db.query("SELECT * FROM shows WHERE id = $1 FOR NO KEY UPDATE", [showId]);
  const show = shows[0];
  if (show.kind === "sport") throw new Refused([`${hit.name} is a sport: its people and results come from the sports data`]);
  // Its art, where there's none: never over one somebody chose, nor any while it's off. A show it brings has the wide picture the file chose, or none
  // (the page uses the poster), held as chosen: TMDB's first can be years old (docs/IMPORT-A-SHOW.md).
  if (!show.art_off) {
    const { art } = file.show;
    await db.query(
      `UPDATE shows SET tmdb_id = COALESCE(tmdb_id, $2), art_url = CASE WHEN $6 THEN COALESCE($3, art_url) ELSE COALESCE(art_url, $3) END, backdrop_url = CASE WHEN $6 THEN $4 ELSE COALESCE(backdrop_url, $4) END, backdrop_by_hand = backdrop_by_hand OR $6,
              logo_url = COALESCE(logo_url, $5), art_checked_at = CASE WHEN $6 THEN now() ELSE art_checked_at END, subreddit = COALESCE(subreddit, $7) WHERE id = $1`,
      [showId, file.show.tmdb, art.poster, art.backdrop, art.logo, !!added.show, file.show.subreddit ?? null]
    );
  }
  const { rows: here } = await db.query("SELECT id FROM show_seasons WHERE show_id = $1 AND season_number = $2", [showId, file.season.tv.number]);
  let seasonId: string | undefined = here[0]?.id;
  if (!seasonId) {
    seasonId = await listedSeason(showId, file.show.tv, file.season.tv, "", now, null, file.season.episodes);
    await db.query("UPDATE show_seasons SET art_url = COALESCE($2, art_url), photos_checked_at = CASE WHEN $3 THEN now() END, tmdb_season = COALESCE($4, tmdb_season) WHERE id = $1", [seasonId, file.season.art, !!file.cast, file.season.tmdb ?? null]);
    // The reunion isn't an episode of the game: the listing would add it, and the last one has to be the one it's won in.
    if (file.season.leftOut?.length) await db.query("UPDATE show_seasons SET count_held_at = now() WHERE id = $1", [seasonId]);
    added.season = true;
    const n = file.season.episodes.filter((e) => e.number).length;
    r.adds.push(`Season ${file.season.tv.number}${n ? `, ${plural(n, "episode")} dated` : ", no dates yet"}`);
  }
  r.seasonId = seasonId;
  // What its network calls it: a name and nothing else, so even where it's played; never over one that's there.
  if (file.season.called) {
    const { rows: was } = await db.query<{ called: string | null }>("SELECT called FROM show_seasons WHERE id = $1", [seasonId]);
    if (was[0].called === null) {
      await db.query("UPDATE show_seasons SET called = $2, updated_at = now() WHERE id = $1", [seasonId, file.season.called.trim()]);
      added.called = file.season.called.trim();
      if (!added.season) r.adds.push(`Its name: ${r.label}`);
    } else if (was[0].called !== file.season.called.trim()) r.differs.push({ what: "name", file: 1, site: 1, line: `It's called "${was[0].called}" here and "${file.season.called.trim()}" in the file` });
  }
  const games = (await db.query("SELECT count(*)::int AS n FROM leagues l WHERE l.deleted_at IS NULL AND ((l.settings->>'showId' = $1 AND l.settings->>'wikiSeason' = $2) OR l.solo_season_id = $3)", [show.slug, String(file.season.tv.number), seasonId])).rows[0].n as number;
  const played = games > 0;
  if (played) r.leaves.push(`${plural(games, "game")} on it: nothing's changed there, only what differs is said`);

  // ---- how it's played ----
  const castAnswer = file.cast ? JSON.stringify(file.cast.answer) : null;
  const castCount = async () => (await db.query("SELECT count(*)::int AS n FROM season_cast WHERE season_id = $1", [seasonId])).rows[0].n as number;
  const listed = !show.set_up_at && !file.rules;
  if (listed && file.episodes.some((e) => e.readers.length)) throw new Refused([`${hit.name} isn't a game here yet: its results need how it's played`]);
  if (listed && (added.season || file.cast)) r.leaves.push("Not a game yet: the file doesn't say how it's played");
  else if (!show.set_up_at && !played) {
    const read = await readFileRules(seasonId, JSON.stringify(file.rules!.answer), castAnswer);
    if (!read) throw new Refused(["How it's played can't be read"]);
    if (read.problems.length) throw new Refused(read.problems.map((p) => `How it's played: ${p}`));
    if (!added.show) added.setUp = await asItWas(db, showId, seasonId);
    // Somebody's own try at making it a game steps aside for this one.
    await db.query("DELETE FROM show_setups WHERE season_id = $1 AND done_at IS NULL", [seasonId]);
    const had = await castCount();
    await makeFromFile(seasonId, { rules: JSON.stringify(file.rules!.answer), cast: castAnswer, castFrom: file.cast?.from ?? null });
    r.adds.push(`How it's played${read.dropped.length ? ` (left out: ${read.dropped.join(", ")})` : ""}`);
    const cast = await castCount();
    if (cast > had) {
      if (!added.season) added.cast = await castIds(db, seasonId);
      r.adds.push(`${plural(cast, "person", "people")} in it`);
    }
    const { rows: rb } = await db.query("SELECT rulebook_id FROM show_seasons WHERE id = $1", [seasonId]);
    if (had) await db.query("UPDATE show_seasons SET cast_size = $2, cast_approved_at = COALESCE(cast_approved_at, now()), cast_locked_at = COALESCE(cast_locked_at, now()) WHERE id = $1", [seasonId, cast]);
    if (file.scores) {
      await pasteScoresByItself(rb[0].rulebook_id, { id: null as unknown as string } as SessionUser, JSON.stringify(file.scores.answer));
      r.adds.push("What scores");
    }
  } else {
    if (!(await db.query("SELECT rulebook_id FROM show_seasons WHERE id = $1", [seasonId])).rows[0].rulebook_id && show.set_up_at) await ensureSeasonRulebook(pool, seasonId);
    if (file.rules) await rulesDiffer(db, seasonId, file, r);
    // An old season wasn't played as the show is today: its own rules, on a season this file makes and no other.
    if (file.season.rules?.blocks && added.season && show.set_up_at) {
      const own = await ensureSeasonRulebook(pool, seasonId);
      const saved = own?.row ? await saveChain(pool, own.row.id, { blocks: inPoints(file, file.season.rules.blocks) as unknown as RulebookBlocks, ...(file.season.rules.phaseStarts ? { phaseStarts: file.season.rules.phaseStarts } : {}) }) : null;
      if (!saved || "refused" in saved) throw new Refused((saved?.refused ?? [{ message: "there's no rulebook to say it in" }]).map((p) => `How this season was played: ${p.message}`));
      r.adds.push("How it was played that season");
    } else if (file.season.rules && !added.season) r.leaves.push("How it was played that season, as it is here");
  }
  // What the show sprang partway through: on the same season, once it's played as the file says.
  if (file.season.rules?.later?.length && !played && (added.season || (!show.set_up_at && !listed))) await sprung(db, seasonId, file, r);

  // ---- who's in it ----
  if (file.cast?.again && !added.season) await startOver(db, { showId, seasonId, number: file.season.tv.number }, file, r, added);
  if (file.cast) await castIn(db, seasonId, file, r, added, played, listed);

  // ---- what happened ----
  if (file.episodes.length) await episodesIn(db, { slug: show.slug, showId, seasonId, number: file.season.tv.number, otherRules: false }, file, r, added, played);

  if (!r.adds.length && !r.differs.length) return;
  // The same file again says the same differences: one line on the desk, not two.
  const { rows: before } = await db.query("SELECT id FROM library_imports WHERE season_id = $1 AND hash = $2 AND differs = $3::jsonb AND undone_at IS NULL LIMIT 1", [seasonId, r.hash, JSON.stringify(r.differs)]);
  if (!r.adds.length && before.length) {
    r.leaves.push("Its differences are on the desk already");
    r.differs = [];
    return;
  }
  const { rows } = await db.query(
    "INSERT INTO library_imports (show_id, season_id, label, tvmaze_id, season_number, hash, made, added, differs) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb) RETURNING id",
    [showId, seasonId, r.label, file.show.tv.id, file.season.tv.number, r.hash, file.made, JSON.stringify(added), JSON.stringify(r.differs)]
  );
  r.importId = rows[0].id;
  if (r.adds.length)
    await logDesk(db, {
      entity: added.season ? "show" : "season",
      entityId: added.season ? showId : seasonId,
      action: "import",
      text: `${r.label} imported from the show library: ${r.adds.join(", ")}`.slice(0, 600),
      undo: { type: "libraryImport", id: r.importId },
      userId: null,
    });
}

const castIds = async (db: PoolClient, seasonId: string): Promise<string[]> => (await db.query("SELECT id FROM season_cast WHERE season_id = $1", [seasonId])).rows.map((x) => x.id);

const SHOW_WAS = ["set_up_at", "kind", "format", "castaway_term", "tribe_term", "episode_term"] as const;
const SEASON_WAS = ["rulebook_id", "rulebook_live", "cast_size", "cast_approved_at", "cast_approved_by", "cast_locked_at", "cast_tribes_confirmed", "tribes_from_episode"] as const;
async function asItWas(db: PoolClient, showId: string, seasonId: string): Promise<NonNullable<Added["setUp"]>> {
  const [s, ss] = [await db.query(`SELECT ${SHOW_WAS.join(", ")} FROM shows WHERE id = $1`, [showId]), await db.query(`SELECT ${SEASON_WAS.join(", ")} FROM show_seasons WHERE id = $1`, [seasonId])];
  return { show: s.rows[0], season: ss.rows[0] };
}

/** A file's own rules, with its prices in points: one made before points were scaled has them in steps (formats/scale.js). */
const inPoints = (file: SeasonFile, blocks: Record<string, unknown>) => (blocks.points ? { ...blocks, points: scaledTable(blocks.points as RulebookBlocks["points"], SCALE / (file.season.rules?.scale ?? 1)) } : blocks);

/** Each change the show sprang (season-file.ts LaterRules), as a change from its episode: held back from anybody who hasn't seen it (told.js), and read by
 *  the results from it on. */
async function sprung(db: PoolClient, seasonId: string, file: SeasonFile, r: ImportReport): Promise<void> {
  const book = (await ensureSeasonRulebook(pool, seasonId))?.row;
  if (!book) throw new Refused(["What changed later: there's no rulebook to say it in"]);
  for (const l of file.season.rules!.later!) {
    const now = blocksAt(book.blocks as RulebookBlocks, await inForceEdits(pool, book.id), Infinity);
    const ops = diffBlocks(now, withLater(now, inPoints(file, l.blocks)));
    if (!ops.length) throw new Refused([`What changed from Episode ${l.from}: the rules say it from the start, which gives it away`]);
    await db.query(
      `INSERT INTO rulebook_edits (rulebook_id, kind, from_episode, status, ops, summary, reach, source, base_version, approved_at)
       VALUES ($1, 'show_changed', $2, 'in_force', $3::jsonb, $4, 'everyone', 'admin', $5, clock_timestamp())`,
      [book.id, l.from, JSON.stringify(ops), l.says.trim(), book.version]
    );
    const saved = await saveChain(pool, book.id, {});
    if (!saved || "refused" in saved) throw new Refused((saved?.refused ?? []).map((p) => `What changed from Episode ${l.from}: ${p.message.replace(/^From episode \d+: /, "")}`));
  }
  r.adds.push(`${plural(file.season.rules!.later!.length, "change")} the show sprang later, told from ${file.season.rules!.later!.map((l) => `Episode ${l.from}`).join(" and ")}`);
}

/** The file's rules beside the season's own: how many parts of the rulebook say something else. */
async function rulesDiffer(db: PoolClient, seasonId: string, file: SeasonFile, r: ImportReport): Promise<void> {
  const { rows } = await db.query("SELECT rb.blocks, rb.provenance FROM show_seasons ss JOIN rulebooks rb ON rb.id = ss.rulebook_id WHERE ss.id = $1", [seasonId]);
  const ours = rows[0]?.blocks as RulebookBlocks | undefined;
  const theirs = await readFileRules(seasonId, JSON.stringify(file.rules!.answer), file.cast ? JSON.stringify(file.cast.answer) : null);
  if (!ours || !theirs) return;
  // Set up from the library itself, and priced since: it's this file's own, however its points have moved.
  if (rows[0].provenance?.library) return void r.leaves.push("How it's played, as it is");
  const parts = new Set(diffBlocks(ours, theirs.blocks).map((op) => String((op as { block?: string }).block ?? "")).filter((b) => !["points", "research", "derivedFrom", "leftOut", "tagline"].includes(b)));
  if (!parts.size) return void r.leaves.push("How it's played, as it is");
  r.differs.push({ what: "rules", file: parts.size, site: parts.size, line: `How it's played differs in ${plural(parts.size, "part")}: ${[...parts].slice(0, 6).join(", ")}` });
}

/** The people a season has come out for the file's own, because the file says they're wrong. Refused once anybody has used the season, a result names
 *  somebody, or a person on the desk has locked one. The same file again finds its own people here and leaves them. */
async function startOver(db: PoolClient, at: { showId: string; seasonId: string; number: number }, file: SeasonFile, r: ImportReport, added: Added): Promise<void> {
  const key = (n: unknown) => String(n ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const { rows: was } = await db.query<Record<string, unknown> & { id: string; name: string; locked_at: Date | null }>("SELECT * FROM season_cast WHERE season_id = $1 ORDER BY sort_order", [at.seasonId]);
  const theirs = new Set(((file.cast!.answer as { castaways?: { name?: string }[] }).castaways ?? []).map((c) => key(c.name)));
  if (!was.length || (was.length === theirs.size && was.every((c) => theirs.has(key(c.name))))) return;
  const no = (why: string) => new Refused([`Its cast can't be made again: ${why}`]);
  for (const [sql, why] of USED) if ((await db.query(`${sql} LIMIT 1`, [at.seasonId])).rows.length) throw no(why);
  if ((await db.query("SELECT 1 FROM season_decisions WHERE season_id = $1 LIMIT 1", [at.seasonId])).rows.length || (await db.query("SELECT 1 FROM episode_research WHERE show_id = $1 AND season_number = $2 LIMIT 1", [at.showId, at.number])).rows.length)
    throw no("it has results, and they name the people here");
  if (was.some((c) => c.locked_at)) throw no("somebody on the desk locked one of them");
  await db.query("DELETE FROM season_cast WHERE season_id = $1", [at.seasonId]);
  for (const c of was) await db.query("INSERT INTO season_cast_changes (season_id, season_cast_id, field, before, after, changed_by) VALUES ($1, $2, 'removed', $3, NULL, NULL)", [at.seasonId, c.id, c.name]);
  added.castWas = was;
  r.adds.push(`Its cast made again: the ${was.length} here come out`);
}

/** Who's in it: everyone, where there's nobody; else blanks filled, and who's only on one side said. */
async function castIn(db: PoolClient, seasonId: string, file: SeasonFile, r: ImportReport, added: Added, played: boolean, listed: boolean): Promise<void> {
  type Theirs = { name?: string; two?: unknown; partner?: unknown; photoUrl?: string; goesBy?: string; bio?: Record<string, unknown>; properties?: Record<string, unknown> };
  const people = async () => (await db.query<{ id: string; name: string; photo_url: string | null; goes_by: string | null; props: Record<string, unknown>; locked: boolean }>("SELECT id, name, photo_url, goes_by, props, locked_at IS NOT NULL AS locked FROM season_cast WHERE season_id = $1", [seasonId])).rows;
  let ours = await people();
  // Games somebody started before anybody was announced have nobody in them either: they get their people with the season (sendCast), as from the desk.
  const waiting = played && !ours.length && (await db.query("SELECT 1 FROM show_seasons WHERE id = $1 AND status = 'upcoming'", [seasonId])).rows.length > 0 && !(await gamesWithPeople(seasonId));
  // A name they go by is only one where it says more than their first name does (cast-prompt.js cleanGoesBy), as an answer's is.
  const clean = file.cast!.from === "chat" ? new Map(parseCastImport(file.cast!.answer, {} as never).castaways.map((c) => [c.name, c.goesBy])) : null;
  const theirs = ((file.cast!.from === "chat" ? ((file.cast!.answer as { castaways?: Theirs[] }).castaways ?? []) : file.cast!.answer) as Theirs[]).map((t) => (clean ? { ...t, goesBy: clean.get(String(t.name ?? "").trim().replace(/\s+/g, " ")) } : t));
  if (!ours.length && (!played || waiting)) {
    // A scripted show's people, as its listing has them (make-game.ts castFromListing): they come with how it's played, but for a season only listed.
    if (file.cast!.from !== "chat")
      for (const [i, p] of theirs.entries())
        await db.query("INSERT INTO season_cast (season_id, name, photo_url, sort_order) VALUES ($1, $2, $3, $4) ON CONFLICT (season_id, lower(name)) WHERE provider_ids IS NULL DO NOTHING", [seasonId, String(p.name).slice(0, 120), p.photoUrl ?? null, i]);
    else await castFromFile(seasonId, JSON.stringify(file.cast!.answer), file.cast!.credits);
    ours = await people();
    if (!added.season) added.cast = ours.map((c) => c.id);
    r.adds.push(`${theirs.some((t) => t.two) ? plural(ours.length, "team of two", "teams of two") : plural(ours.length, "person", "people")} in it`);
  }
  // What they go by was asked with the cast, and again where the readers had the season to go on: our bot needn't.
  if (!played || waiting)
    for (const stage of file.episodes.some((e) => e.n >= 2) ? ["cast", "aired"] : ["cast"])
      await db.query("INSERT INTO season_name_asks (season_id, stage, done_at) VALUES ($1, $2, now()) ON CONFLICT (season_id, stage) DO UPDATE SET done_at = COALESCE(season_name_asks.done_at, now())", [seasonId, stage]);
  const key = (n: unknown) => String(n ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  const byName = new Map(ours.map((c) => [key(c.name), c]));
  const names = new Set(theirs.map((t) => key(t.name)));
  const onlyFile = theirs.filter((t) => t.name && !byName.has(key(t.name))).length;
  const onlySite = ours.filter((c) => !names.has(key(c.name))).length;
  if (onlyFile || onlySite) r.differs.push({ what: "cast", file: onlyFile, site: onlySite, line: `Who's in it: ${onlyFile} only in the file, ${onlySite} only here` });
  if (played) return;
  const filled: NonNullable<Added["filled"]> = [];
  for (const t of theirs) {
    const c = byName.get(key(t.name));
    if (!c || c.locked) continue;
    for (const [field, was, to, log] of [
      ["photo_url", c.photo_url, t.photoUrl, "photo"],
      ["goes_by", c.goes_by, t.goesBy, "goesBy"],
    ] as const) {
      if (was || !to || (field === "photo_url" && !/^https:\/\//.test(to))) continue;
      const { rowCount } = await db.query(
        `UPDATE season_cast SET ${field} = $2 WHERE id = $1 AND ${field} IS NULL AND NOT EXISTS (SELECT 1 FROM season_cast_changes h WHERE h.season_cast_id = $1 AND h.field = $3 AND h.changed_by IS NOT NULL)`,
        [c.id, to, log]
      );
      if (rowCount) filled.push({ id: c.id, field, to });
    }
  }
  // How the show sorts its people (a job, a veteran or a rookie), asked again once there was a rulebook to say what to ask: where nothing's said yet.
  if (!listed && !added.season && file.cast!.from === "chat") {
    const { rows: rb } = await db.query("SELECT r.blocks FROM show_seasons ss JOIN rulebooks r ON r.id = ss.rulebook_id WHERE ss.id = $1", [seasonId]);
    const known = new Set(["gender", "genderFrom", ...castProperties(rb[0]?.blocks ?? null).map((p) => p.key)]);
    for (const t of theirs) {
      const c = byName.get(key(t.name));
      const props = Object.fromEntries(Object.entries(t.properties ?? {}).filter(([k, v]) => known.has(k) && v));
      if (!c || c.locked || Object.keys(c.props ?? {}).length || !Object.keys(props).length) continue;
      const { rowCount } = await db.query(
        "UPDATE season_cast SET props = $2::jsonb WHERE id = $1 AND props = '{}'::jsonb AND NOT EXISTS (SELECT 1 FROM season_cast_changes h WHERE h.season_cast_id = $1 AND h.field = 'props' AND h.changed_by IS NOT NULL)",
        [c.id, JSON.stringify(props)]
      );
      if (rowCount) filled.push({ id: c.id, field: "props", to: props });
    }
  }
  // Whoever's with each of them (a dancer's pro), where the file says and nobody here has.
  for (const t of file.cast!.from === "chat" ? theirs : []) {
    const c = byName.get(key(t.name));
    const partner = t.partner && c && !c.locked ? cleanBio({ partner: t.partner }, [], "partner")?.partner : null;
    if (!partner) continue;
    const { rowCount } = await db.query(
      "UPDATE season_cast SET bio = COALESCE(bio, '{}'::jsonb) || $2::jsonb WHERE id = $1 AND NOT COALESCE(bio ? 'partner', false) AND NOT EXISTS (SELECT 1 FROM season_cast_changes h WHERE h.season_cast_id = $1 AND h.field = 'bio' AND h.changed_by IS NOT NULL)",
      [c!.id, JSON.stringify({ partner })]
    );
    if (rowCount) filled.push({ id: c!.id, field: "bio.partner", to: partner });
  }
  if (filled.length) {
    added.filled = filled;
    r.adds.push(plural(filled.length, "blank filled about its people", "blanks filled about its people"));
  }
}

/** Every question an answer was asked of each person: what it was made against. */
const askedOf = (e: FileEpisode) => new Set(e.readers.flatMap((x) => ((x.answer.castaways ?? []) as Record<string, unknown>[]).flatMap((c) => Object.keys(c))));

/** One reader's answer about an episode, read as a pasted one is; kept with the episode's others unless it's only being looked at (`dry`). */
async function readOf(s: Laid, e: FileEpisode, by: Reader, dry: boolean) {
  const answer = e.readers.find((x) => x.by === by)!.answer;
  try {
    return await researchFromPaste(pool, s.slug, s.number, e.n, JSON.stringify(answer), {
      structured: true,
      via: "library",
      checkEpisode: true,
      ...(dry ? { dry: true } : by === e.readers[0].by ? {} : { merge: true, fill: true }),
    });
  } catch (err) {
    throw new Refused([`Episode ${e.n}, reader ${by}: ${(err as Error).message}`]);
  }
}

/** Each of an episode's readers filed as a source of their own, and the episode settled from them. */
export async function putEpisode(db: PoolClient, s: Laid, e: FileEpisode, made: string): Promise<void> {
  for (const x of e.readers) {
    const run = await readOf(s, e, x.by, false);
    await submitIn(db, {
      seasonId: s.seasonId,
      episode: e.n,
      source: SOURCE[x.by],
      userId: null,
      couchId: null,
      covers: fullCovers(run as unknown as Parameters<typeof fullCovers>[0], run.submitted),
      facts: await factsOfRun(s.seasonId, run),
      payload: run.submitted,
      provenance: { via: "library", run: "full", reader: x.by, made, ...(x.from?.length ? { from: x.from } : {}) },
    });
  }
}

/** Each episode's answers, in order (who's asked about in one follows from who left before it), and its write-up. */
async function episodesIn(db: PoolClient, s: Laid, file: SeasonFile, r: ImportReport, added: Added, played: boolean): Promise<void> {
  const { rows: has } = await db.query<{ n: number }>(
    `SELECT episode_number AS n FROM episode_research WHERE show_id = $1 AND season_number = $2 AND withdrawn_at IS NULL
     UNION SELECT episode_number FROM season_decisions WHERE season_id = $3 AND NOT (kind = 'noexit' AND status = 'rejected')`,
    [s.showId, s.number, s.seasonId]
  );
  const there = new Set(has.map((x) => x.n));
  const eps = [...file.episodes].sort((a, b) => a.n - b.n);
  const wrong: string[] = [];
  const same: number[] = [];
  const put: number[] = [];
  let results = 0;
  for (const e of eps) {
    if (!e.readers.length) continue;
    const format = await seasonFormat(pool, s.seasonId, { episode: e.n });
    const asked = askedOf(e);
    const lacking = checklistKeys(format).filter((k) => !asked.has(k));
    if (lacking.length) {
      r.differs.push({ what: "questions", episode: e.n, file: 0, site: lacking.length, line: `Episode ${e.n}: this season's rulebook asks ${plural(lacking.length, "thing")} the file wasn't asked` });
      continue;
    }
    if (there.has(e.n) || played) {
      const said: { by: Reader; said: Said[] }[] = [];
      for (const x of e.readers) said.push({ by: x.by, said: (await factsOfRun(s.seasonId, await readOf(s, e, x.by, true))).map(saidOf) });
      const agreed = new Map(heldTogether(said).agreed.map((x) => [saidKey(x), x]));
      const { rows: ours } = await db.query<{ kind: string; name: string; method: string; event: string; units: number | null }>(
        "SELECT kind, castaway_name AS name, method, event_type AS event, units::float AS units FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted'",
        [s.seasonId, e.n]
      );
      const site = new Set(ours.map((x) => saidKey({ kind: x.kind, name: x.name, method: x.method, eventType: x.event, units: x.units })));
      const onlyFile = [...agreed.keys()].filter((k) => !site.has(k)).length;
      const onlySite = [...site].filter((k) => !agreed.has(k)).length;
      if (onlyFile || onlySite) r.differs.push({ what: "episode", episode: e.n, file: onlyFile, site: onlySite, line: `Episode ${e.n}: ${onlyFile} in the file and not here, ${onlySite} here and not in the file` });
      else same.push(e.n);
      continue;
    }
    await putEpisode(db, s, e, file.made);
    const { rows: open } = await db.query<{ kind: string; name: string; method: string; event: string; status: string }>(
      `SELECT kind, castaway_name AS name, method, event_type AS event, fact_status AS status FROM season_decisions
        WHERE season_id = $1 AND episode_number = $2 AND (fact_status = 'disputed' OR (fact_status = 'reported'))`,
      [s.seasonId, e.n]
    );
    for (const x of open) wrong.push(`Episode ${e.n}: ${x.name || "nobody went home"}, ${x.event || x.method || x.kind}: ${x.status === "disputed" ? "the readers split" : "one reader says so"}`);
    const { rows: n } = await db.query("SELECT count(*)::int AS n FROM season_decisions WHERE season_id = $1 AND episode_number = $2 AND status = 'accepted'", [s.seasonId, e.n]);
    results += n[0].n;
    put.push(e.n);
  }
  if (wrong.length) throw new Refused(wrong);
  if (put.length) {
    added.episodes = put;
    r.adds.push(`${plural(results, "result")} over ${plural(put.length, "episode")}`);
  }
  if (same.length) r.leaves.push(`Episode${same.length > 1 ? "s" : ""} ${runs(same)}: the same here`);
  if (played) return;
  const recaps = new Map(eps.filter((e) => e.recap).map((e) => [e.n, e.recap!]));
  const { rows: blank } = await db.query<{ number: number }>("SELECT number FROM season_episodes WHERE season_id = $1 AND summary IS NULL AND number = ANY($2::int[])", [s.seasonId, [...recaps.keys()]]);
  const want = blank.map((x) => x.number);
  if (!want.length) return;
  await saveRecaps(s.seasonId, new Map(want.map((n) => [n, recaps.get(n)!.summary])), new Map(want.filter((n) => recaps.get(n)!.headline).map((n) => [n, recaps.get(n)!.headline!])), pool);
  added.recaps = want;
  r.adds.push(plural(want.length, "write-up"));
}

const saidOf = (f: { kind: string; castawayName: string; method?: string | null; eventType?: string | null; units?: number | null }): Said => ({ kind: f.kind, name: f.castawayName, method: f.method ?? "", eventType: f.eventType ?? "", units: f.units ?? null });

// ---------- taking it back ----------

/** What says somebody has used a season: they follow or play it, watched it here, or said something about it. */
const USED: [string, string][] = [
  ["SELECT 1 FROM show_follows WHERE season_id = $1 AND following", "somebody follows it"],
  ["SELECT 1 FROM leagues l JOIN show_seasons ss ON ss.id = $1 JOIN shows s ON s.id = ss.show_id WHERE (l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text) OR l.solo_season_id = $1", "there's a game on it"],
  ["SELECT 1 FROM watch_sessions WHERE season_id = $1", "it's been watched here"],
  ["SELECT 1 FROM watch_plans WHERE season_id = $1", "a night's planned for it"],
  ["SELECT 1 FROM chat_messages WHERE season_id = $1", "a couch talks about it"],
  ["SELECT 1 FROM episode_ratings WHERE season_id = $1", "it's been rated"],
  ["SELECT 1 FROM saved_games WHERE season_id = $1", "a game's saved for it"],
];

/** Everything an import added, taken back in one step (its line in History): refused once anybody has used the season. */
export async function takeBack(id: string): Promise<{ text: string }> {
  return tx(async (db) => {
    const { rows } = await db.query("SELECT id, show_id, season_id, label, season_number, added, undone_at FROM library_imports WHERE id = $1 FOR UPDATE", [id]);
    const m = rows[0];
    if (!m) throw new HttpError(404, "That import isn't here");
    if (m.undone_at) throw new HttpError(409, "It's been taken back already");
    if (!m.season_id) throw new HttpError(409, `${m.label} was deleted since`);
    for (const [sql, why] of USED) if ((await db.query(`${sql} LIMIT 1`, [m.season_id])).rows.length) throw new HttpError(409, `${m.label} stays: ${why}`);
    const { rows: later } = await db.query("SELECT 1 FROM library_imports x WHERE x.season_id = $1 AND x.undone_at IS NULL AND x.id <> $2 AND x.added <> '{}'::jsonb AND x.created_at > (SELECT created_at FROM library_imports WHERE id = $2) LIMIT 1", [m.season_id, id]);
    if (later.length) throw new HttpError(409, "A later import added to it: take that one back first");
    const a = m.added as Added;
    const args = [m.show_id, m.season_number];
    if (a.season) {
      await db.query("DELETE FROM episode_research WHERE show_id = $1 AND season_number = $2", args);
      await db.query("DELETE FROM episode_text_chunks WHERE show_id = $1 AND season_number = $2", args);
      await db.query("DELETE FROM show_seasons WHERE id = $1", [m.season_id]);
      // Its show too, when the import made it and nothing else has come of it since.
      const { rows: left } = await db.query("SELECT format, NOT EXISTS (SELECT 1 FROM show_seasons ss WHERE ss.show_id = s.id) AS bare FROM shows s WHERE id = $1", [m.show_id]);
      if (a.show && left[0]?.bare) {
        await db.query("DELETE FROM shows WHERE id = $1", [m.show_id]);
        if (left[0].format?.startsWith("made-")) await db.query("DELETE FROM show_formats f WHERE f.id = $1 AND NOT EXISTS (SELECT 1 FROM shows x WHERE x.format = f.id)", [left[0].format]);
      }
    } else {
      const eps = a.episodes ?? [];
      if (a.called) await db.query("UPDATE show_seasons SET called = NULL, updated_at = now() WHERE id = $1 AND called = $2", [m.season_id, a.called]);
      await db.query("DELETE FROM episode_research WHERE show_id = $1 AND season_number = $2 AND episode_number = ANY($3::int[]) AND (source LIKE 'library-%' OR (source = 'combined' AND provenance->>'via' = 'library'))", [...args, eps]);
      await db.query("DELETE FROM season_decisions d WHERE d.season_id = $1 AND d.episode_number = ANY($2::int[]) AND d.locked_at IS NULL AND NOT EXISTS (SELECT 1 FROM fact_sources f WHERE f.decision_id = d.id)", [m.season_id, eps]);
      await db.query("UPDATE season_episodes SET summary = NULL, headline = NULL, summary_at = NULL WHERE season_id = $1 AND number = ANY($2::int[])", [m.season_id, a.recaps ?? []]);
      for (const f of a.filled ?? []) {
        if (f.field === "props") await db.query("UPDATE season_cast SET props = '{}'::jsonb WHERE id = $1 AND props = $2::jsonb", [f.id, JSON.stringify(f.to)]);
        else if (f.field === "bio.partner") await db.query("UPDATE season_cast SET bio = NULLIF(bio - 'partner', '{}'::jsonb) WHERE id = $1 AND bio->'partner' = $2::jsonb", [f.id, JSON.stringify(f.to)]);
        else if (f.field === "photo_url" || f.field === "goes_by") await db.query(`UPDATE season_cast SET ${f.field} = NULL WHERE id = $1 AND ${f.field} = $2`, [f.id, String(f.to)]);
      }
      if (a.cast?.length) await db.query("DELETE FROM season_cast WHERE id = ANY($1::uuid[])", [a.cast]);
      if (a.castWas?.length) {
        await db.query("INSERT INTO season_cast SELECT * FROM jsonb_populate_recordset(NULL::season_cast, $1::jsonb)", [JSON.stringify(a.castWas)]);
        await db.query("UPDATE show_seasons SET cast_size = $2, updated_at = now() WHERE id = $1", [m.season_id, a.castWas.length]);
      }
      if (a.setUp) {
        await db.query("UPDATE rulebooks SET status = 'archived', updated_at = now() WHERE owner_kind = 'season' AND season_id = $1 AND status <> 'archived'", [m.season_id]);
        await db.query("DELETE FROM show_setups WHERE season_id = $1 AND started_by IS NULL", [m.season_id]);
        const put = (table: string, keys: readonly string[], id_: string, was: Record<string, unknown>) =>
          db.query(`UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1`, [id_, ...keys.map((k) => was[k] ?? null)]);
        await put("show_seasons", SEASON_WAS, m.season_id, a.setUp.season);
        await put("shows", SHOW_WAS, m.show_id, a.setUp.show);
      } else if (a.cast?.length && !a.castWas?.length) await db.query("UPDATE show_seasons SET cast_approved_at = NULL, cast_approved_by = NULL, cast_size = NULL WHERE id = $1", [m.season_id]);
    }
    await db.query("UPDATE library_imports SET undone_at = now() WHERE id = $1", [id]);
    return { text: `${m.label}'s import is taken back` };
  });
}
