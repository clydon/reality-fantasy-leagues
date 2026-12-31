// Rulebooks (db/migrations/0107, docs/PLAN-rulebooks-implementation.md 5.3-5.4, docs/PLAN-new-design.md step R3):
// the library's templates and researched rulebooks, each season's rulebook, and a league's own copy, with what
// they compile to. Nothing here changes how anything scores while the rulebooks flag is off (the default).
//
// THE FLAG (app_settings 'rulebooks', true or false; decision 9). On, the server writes each league's rules into
// its state as settings.rulebook = { id, version, data, reader } (syncLeagueRulebook), which StateLogic.formatOf
// reads ahead of everything else, and a season's research reads its rulebook (seasonRulebookFormat). Off, it
// takes settings.rulebook out again, and every league is back on showFormat / leagueRulesetData, which are
// never removed. scripts/rulebooks-flag.js flips it and walks every league.
//
// KEPT IN STEP WITH TODAY'S RULES. Until the editors (step 6b) make rulebooks the source, an unedited rulebook
// (compiled_source 'legacy') is a mirror of what it was made from: a template of a built-in's or a stored
// format's data, a season's of its show's format, a league's own of its league_rulesets copy. ensureTemplate,
// ensureSeasonRulebook and ensureLeagueRulebook make one if it's missing and bring a legacy one up to date when
// its source moved (a stored format re-approved, a show switched format, a commissioner's copy edited), with a
// version bump; one saved from blocks is never touched. Since docs/PLAN-start-a-game-gpt.md S2, a new season of a built-in
// whose blocks stand alone (Survivor's) isn't a mirror: it's those blocks compiled (ensureSeasonRulebook); a show switched
// to another format gets that format's rulebook anew rather than its old one rewritten. The backfill
// (db/backfill-rulebooks.js) is these, run over everything; with the flag on, every write path that changes a league's
// rules runs them again.
//
// AND CHECKED, NOT TRUSTED. syncLeagueRulebook writes a legacy rulebook into a league only when its data and
// reader are exactly what the league plays by today (legacyBase: the same choice formatOf makes without one),
// so with the flag on a league can't score differently until someone edits its rules; anything else is
// reported as a mismatch and the league stays on the old path. Season rule changes are untouched: formatOf
// still layers a league's adopted ones on top, and season_rule_changes stays what research applies until
// phase 5's rulebook-patch.js applies rulebook_edits.
//
// Plain CommonJS (bare-node scripts and the Next routes both use it). `db` is a pool or a client.
const Formats = require("../src/lib/game/formats/index.js");
const { BUILT_IN_BLOCKS, rulebookFor } = require("../src/lib/game/formats/blocks/index.js");
const { blocksFromFormat } = require("../src/lib/game/formats/rulebook-from-format.js");
const { compileRulebook } = require("../src/lib/game/formats/rulebook-compile.js");
const { applyOps, blocksAt, mergeAtEpisode } = require("../src/lib/game/formats/rulebook-patch.js");
const { comebackFromLeft } = require("../src/lib/game/formats/rulebook-roster.js");
const { blocksProblems, kindOf } = require("../src/lib/game/formats/rulebook-schema.js");
const { formatProblems } = require("../src/lib/game/formats/define.js");
const { goneIds, heldData } = require("../src/lib/game/formats/story-moments.js");
const { SCALE } = require("../src/lib/game/formats/scale.js");
const ShowFormats = require("./show-formats.js");

// ---------- the flag ----------

const FLAG = "rulebooks";

/** Whether the rulebooks flag is on. Read every time (one small row), so a flip is seen at once everywhere. */
async function rulebooksOn(db) {
  const { rows } = await db.query("SELECT value FROM app_settings WHERE key=$1", [FLAG]);
  return rows.length > 0 && rows[0].value === true;
}

/**
 * Whether a season's leagues play by its rulebook: the flag (every season), or the season's own switch (0113's
 * show_seasons.rulebook_live: a season can go first, step 6b part 2's desk).
 */
async function seasonLive(db, seasonId) {
  if (await rulebooksOn(db)) return true;
  if (!seasonId) return false;
  const { rows } = await db.query("SELECT rulebook_live FROM show_seasons WHERE id=$1", [seasonId]);
  return !!(rows[0] && rows[0].rulebook_live);
}

async function setRulebooksOn(db, on) {
  await db.query(
    `INSERT INTO app_settings (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=now()`,
    [FLAG, JSON.stringify(!!on)]
  );
}

// ---------- comparing format data ----------

// jsonb keeps an object's keys in its own order, so two copies of the same data compare by content.
function canonical(v) {
  if (Array.isArray(v)) return v.map(canonical);
  if (!v || typeof v !== "object") return v;
  const out = {};
  for (const k of Object.keys(v).sort()) if (v[k] !== undefined) out[k] = canonical(v[k]);
  return out;
}
/** Whether two FormatData (or any JSON) say the same thing, whatever their key order. */
function sameData(a, b) {
  return JSON.stringify(canonical(a ?? null)) === JSON.stringify(canonical(b ?? null));
}

const builtInIdOf = (format) => Object.keys(Formats.FORMATS).find((id) => Formats.FORMATS[id] === format) || null;
/** The reader a runtime format stands for: a built-in family's code half, or a data-only one. */
const readerOf = (format) => (Formats.BUILT_IN_READERS.includes(builtInIdOf(format)) ? builtInIdOf(format) : "research");

/**
 * What a league plays by with no rulebook, as { data, reader }: its own ruleset copy, else its show's format
 * (formatFor, Survivor when it has none) -- formatOf's own choice, without settings.rulebook or adopted changes.
 */
function legacyBase(settings) {
  const s = settings || {};
  if (s.leagueRulesetData) return { data: s.leagueRulesetData, reader: "league" };
  const format = Formats.formatFor(s.showFormat || null, s.showFormatData || null);
  return { data: format.data, reader: readerOf(format) };
}

// ---------- rows ----------

// (A story's rules compiled before it kept only what recaps can be trusted with are read without the rest: story-moments.js. What's stored stays as it was.)
const rowOut = (r) =>
  r && {
    id: r.id, name: r.name, kind: r.kind, ownerKind: r.owner_kind, seasonId: r.season_id, leagueId: r.league_id,
    isTemplate: r.is_template, status: r.status, parentKind: r.parent_kind, parentId: r.parent_id, parentVersion: r.parent_version,
    reader: r.reader, blocks: r.blocks, compiled: heldData(r.compiled, r.blocks, r.aliases), compiledSource: r.compiled_source, base: r.base,
    aliases: r.aliases, phaseStarts: r.phase_starts, provenance: r.provenance, version: r.version,
    visibility: r.visibility, reviewStatus: r.review_status, createdBy: r.created_by, approvedBy: r.approved_by,
    approvedAt: r.approved_at, createdAt: r.created_at, updatedAt: r.updated_at, pointsScale: r.points_scale,
  };

const one = async (db, sql, params) => (await db.query(sql, params)).rows[0] || null;
const json = (v) => (v == null ? null : JSON.stringify(v));

// Every column a caller may set, and how it's stored.
const COLUMNS = {
  name: "name", kind: "kind", ownerKind: "owner_kind", seasonId: "season_id", leagueId: "league_id", isTemplate: "is_template",
  status: "status", parentKind: "parent_kind", parentId: "parent_id", parentVersion: "parent_version", reader: "reader",
  blocks: "blocks", compiled: "compiled", compiledSource: "compiled_source", base: "base", aliases: "aliases",
  phaseStarts: "phase_starts", provenance: "provenance", visibility: "visibility", reviewStatus: "review_status",
  createdBy: "created_by", approvedBy: "approved_by", approvedAt: "approved_at",
  // How many points a step is where its numbers are written (formats/scale.js; migration 0559): a copy has its original's.
  pointsScale: "points_scale",
};
const JSON_COLUMNS = new Set(["blocks", "compiled", "base", "aliases", "phase_starts", "provenance"]);
const valueFor = (column, v) => (JSON_COLUMNS.has(column) ? json(v) : v ?? null);

function insertParts(fields) {
  const cols = Object.keys(fields).filter((k) => fields[k] !== undefined).map((k) => COLUMNS[k]);
  const values = Object.keys(fields).filter((k) => fields[k] !== undefined).map((k) => valueFor(COLUMNS[k], fields[k]));
  return { cols: cols.join(", "), marks: values.map((_, i) => `$${i + 1}`).join(", "), values };
}

/** Inserts a rulebook; with `onConflict` (an index's conflict target) a row that already exists is left alone and null comes back. */
async function insertRulebook(db, fields, { onConflict } = {}) {
  const { cols, marks, values } = insertParts(fields);
  const tail = onConflict ? `ON CONFLICT ${onConflict} DO NOTHING` : "";
  return rowOut(await one(db, `INSERT INTO rulebooks (${cols}) VALUES (${marks}) ${tail} RETURNING *`, values));
}

/** Updates the given fields; `bump` moves the version on (what leagues compare to know they're behind). */
async function updateRulebook(db, id, fields, { bump = false } = {}) {
  const keys = Object.keys(fields).filter((k) => fields[k] !== undefined);
  const sets = keys.map((k, i) => `${COLUMNS[k]}=$${i + 2}`);
  if (bump) sets.push("version=version+1");
  sets.push("updated_at=now()");
  const values = keys.map((k) => valueFor(COLUMNS[k], fields[k]));
  return rowOut(await one(db, `UPDATE rulebooks SET ${sets.join(", ")} WHERE id=$1 RETURNING *`, [id, ...values]));
}

async function getRulebook(db, id) {
  return rowOut(await one(db, "SELECT * FROM rulebooks WHERE id=$1", [id]));
}

/** The library: templates, research drafts and anything copied there, without their (large) blocks and data. */
async function listLibrary(db, { templatesOnly = false } = {}) {
  const { rows } = await db.query(
    `SELECT id, name, kind, is_template, status, parent_kind, parent_id, reader, version, review_status, compiled_source, updated_at
       FROM rulebooks WHERE owner_kind='library' AND status <> 'archived' AND ($1::boolean IS FALSE OR is_template)
      ORDER BY is_template DESC, name`,
    [templatesOnly]
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, kind: r.kind, isTemplate: r.is_template, status: r.status, parentKind: r.parent_kind, parentId: r.parent_id,
    reader: r.reader, version: r.version, reviewStatus: r.review_status, compiledSource: r.compiled_source, updatedAt: r.updated_at,
  }));
}

/** The season's live rulebook, or null. */
async function seasonRulebook(db, seasonId) {
  return rowOut(await one(db, "SELECT * FROM rulebooks WHERE owner_kind='season' AND season_id=$1 AND status <> 'archived'", [seasonId]));
}

/** show_seasons.id for a league's show and season (settings.showId, settings.wikiSeason), or null. */
async function seasonIdOf(db, settings) {
  const s = settings || {};
  if (!s.showId || s.wikiSeason == null || s.wikiSeason === "") return null;
  const r = await one(
    db,
    "SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug=$1 AND ss.season_number::text=$2",
    [s.showId, String(s.wikiSeason)]
  );
  return r ? r.id : null;
}

const OWN_RULEBOOK = "SELECT r.* FROM rulebooks r JOIN leagues l ON l.rulebook_id = r.id WHERE l.id=$1 AND r.status <> 'archived'";
/** The rulebook a league plays by, as stored: its own copy, else its season's, else null. Reads only. `season`: its season's id, from whoever
 *  knows it already, and both are asked for at once, not three trips in a row (a pool only, never a write's one connection). */
async function rulebookForLeague(db, { leagueId, settings, season = null }) {
  if (leagueId && season) {
    const [own, theirs] = await Promise.all([one(db, OWN_RULEBOOK, [leagueId]), seasonRulebook(db, season)]);
    return asPlayed(own ? rowOut(own) : theirs, settings);
  }
  if (leagueId) {
    const own = await one(db, OWN_RULEBOOK, [leagueId]);
    if (own) return asPlayed(rowOut(own), settings);
  }
  const seasonId = await seasonIdOf(db, settings);
  return seasonId ? asPlayed(await seasonRulebook(db, seasonId), settings) : null;
}

/** Whether a game on a story was made with a moment its show's rules don't keep any more (story-moments.js). */
const playsGone = (row, settings) => {
  const events = settings && settings.rulebook && settings.rulebook.data && settings.rulebook.data.events;
  if (!row || !Array.isArray(events)) return false;
  const gone = goneIds(row.blocks, row.aliases);
  return gone.size > 0 && events.some((e) => gone.has(e.id));
};
/** Its rulebook as such a game plays it, whole: it keeps the rules it was made with to its end. Any other game's, as it is. */
const asPlayed = (row, settings) => (playsGone(row, settings) ? { ...row, blocks: { ...row.blocks, everything: true }, compiled: settings.rulebook.data } : row);

// ---------- making and editing ----------

/** A new rulebook from `fields` (see COLUMNS); a draft from blocks unless it says otherwise. */
async function createRulebook(db, fields) {
  return insertRulebook(db, { status: "draft", compiledSource: "blocks", aliases: {}, phaseStarts: {}, provenance: {}, ...fields });
}

/** A copy of rulebook `fromId` for a season, a league or the library, its parent the original at its version now. */
async function copyRulebook(db, fromId, { ownerKind, seasonId = null, leagueId = null, userId = null, name, status } = {}) {
  const from = await getRulebook(db, fromId);
  if (!from) return null;
  const copy = await insertRulebook(db, {
    name: name || from.name, kind: from.kind, ownerKind, seasonId: ownerKind === "season" ? seasonId : null,
    leagueId: ownerKind === "league" ? leagueId : null, isTemplate: false, status: status || (ownerKind === "library" ? "draft" : "in_force"),
    parentKind: "rulebook", parentId: from.id, parentVersion: from.version, reader: from.reader, blocks: from.blocks,
    compiled: from.compiled, compiledSource: from.compiledSource, base: from.base, aliases: from.aliases, phaseStarts: from.phaseStarts,
    provenance: { from: "rulebook", id: from.id, version: from.version }, reviewStatus: from.reviewStatus, createdBy: userId, pointsScale: from.pointsScale,
  });
  if (ownerKind === "season") await db.query("UPDATE show_seasons SET rulebook_id=$1 WHERE id=$2", [copy.id, seasonId]);
  if (ownerKind === "league") await db.query("UPDATE leagues SET rulebook_id=$1 WHERE id=$2", [copy.id, leagueId]);
  return copy;
}

// What a rulebook compiles to from its blocks: on its base (the legacy freeze), with its own aliases, reader and phase starts.
function compileRow(row, blocks, phaseStarts) {
  return compileRulebook(blocks, {
    aliases: row.aliases || {}, reader: row.reader, base: row.base || null, phaseStarts: phaseStarts || {},
    ...(row.base ? {} : row.compiled && row.compiled.id ? { id: row.compiled.id } : {}),
  });
}

/**
 * Saves edited blocks: refused (with located problems) unless they're a usable rulebook that compiles clean.
 * Compiles on the rulebook's base, never on its previous compile, switches it to 'blocks' and moves the version
 * on. The caller pushes the new version to the leagues using it (phase 5's push; today nothing edits).
 */
async function saveBlocks(db, id, blocks, userId) {
  const row = await getRulebook(db, id);
  if (!row) return null;
  const problems = blocksProblems(blocks);
  if (problems.length) return { refused: problems };
  const { data, problems: compileProblems, warnings } = compileRow(row, blocks, row.phaseStarts);
  if (compileProblems.length) return { refused: compileProblems.map((message) => ({ at: "compiled", message })) };
  const rulebook = await updateRulebook(
    db,
    id,
    { blocks, compiled: data, compiledSource: "blocks", kind: kindOf(blocks), provenance: { ...row.provenance, editedAt: new Date().toISOString(), editedBy: userId || null } },
    { bump: true }
  );
  return { rulebook, warnings };
}

/**
 * Records when a phase began (decision 5: season data a person confirms), or clears it with `episode` null. A
 * rulebook compiled from blocks is recompiled, since its phase-limited segments start scoring from there; a
 * legacy one keeps its frozen data, and the start is kept for its first compile.
 */
async function setPhaseStart(db, id, phaseId, episode) {
  const row = await getRulebook(db, id);
  if (!row) return null;
  const phases = (row.blocks && row.blocks.season && row.blocks.season.phases) || [];
  if (!phases.some((p) => p.id === phaseId)) return { refused: [{ at: "season.phases", message: `There's no phase "${phaseId}"` }] };
  if (episode != null && !(Number.isInteger(episode) && episode >= 1)) return { refused: [{ at: `season.phases[${phaseId}]`, message: "The episode is a whole number from 1" }] };
  const phaseStarts = { ...row.phaseStarts };
  if (episode == null) delete phaseStarts[phaseId];
  else phaseStarts[phaseId] = episode;
  if (row.compiledSource !== "blocks") return { rulebook: await updateRulebook(db, id, { phaseStarts }) };
  const { data, problems } = compileRow(row, row.blocks, phaseStarts);
  if (problems.length) return { refused: problems.map((message) => ({ at: "compiled", message })) };
  return { rulebook: await updateRulebook(db, id, { phaseStarts, compiled: data }, { bump: true }) };
}

// ---------- edits (step 6b part 2: rulebook-patch.js) ----------

/** A rulebook's in-force "show changed" edits, in the order they start: [{ id, fromEpisode, ops, ... }]. Ones migrated
 *  from season_rule_changes aren't in it: leagues still layer those as adopted changes (formatOf). */
async function inForceEdits(db, id) {
  const { rows } = await db.query(
    `SELECT id, kind, from_episode, ops, summary, source, created_by, approved_at, created_at FROM rulebook_edits
      WHERE rulebook_id=$1 AND status='in_force' AND kind='show_changed' AND source <> 'migration'
      ORDER BY from_episode, approved_at NULLS LAST, created_at`,
    [id]
  );
  return rows.map((r) => ({ id: r.id, kind: r.kind, fromEpisode: r.from_episode, ops: r.ops || [], summary: r.summary, source: r.source, createdBy: r.created_by, at: r.approved_at || r.created_at }));
}

/**
 * From which episode a season's rules bring back people who've left: 1 where they always did, an edit's own where the show sprang it (season-file.ts
 * LaterRules), null where they never do. The base blocks alone don't say: asked by them, a season with a way back sprung on it lost whoever came back.
 */
async function comebackFrom(db, seasonId) {
  const { rows } = await db.query("SELECT r.id, r.blocks FROM show_seasons ss JOIN rulebooks r ON r.id = ss.rulebook_id WHERE ss.id = $1", [seasonId]);
  if (!rows.length) return null;
  if (comebackFromLeft(rows[0].blocks)) return 1;
  const edits = await inForceEdits(db, rows[0].id);
  const hit = edits.find((e) => comebackFromLeft(blocksAt(rows[0].blocks, edits, e.fromEpisode)));
  return hit ? hit.fromEpisode : null;
}

/**
 * What a rulebook compiles to with its edits: its base blocks on its base (the legacy freeze), then each edit's ops on
 * the blocks, compiled, and merged in from its episode (mergeAtEpisode), so episodes before it keep their rules.
 * -> { data, problems, warnings }; problems name the edit they came from.
 */
function compileChain(row, blocks, edits, phaseStarts) {
  const first = compileRow(row, blocks, phaseStarts);
  if (first.problems.length) return first;
  const warnings = [...first.warnings];
  let data = first.data;
  let b = blocks;
  // What they were before each change, for whoever hasn't got there (told.js toldAt).
  const told = [];
  for (const e of edits) {
    if (e.fromEpisode > 1 && (told.length ? told[told.length - 1].from : 1) < e.fromEpisode) told.push({ from: e.fromEpisode, data });
    b = applyOps(b, e.ops);
    const next = compileRow(row, b, phaseStarts);
    if (next.problems.length) return { data: null, problems: next.problems.map((p) => `From episode ${e.fromEpisode}: ${p}`), warnings };
    warnings.push(...next.warnings.map((w) => `From episode ${e.fromEpisode}: ${w}`));
    data = mergeAtEpisode(data, next.data, e.fromEpisode);
  }
  if (told.length) data = { ...data, told };
  const p = formatProblems(data);
  return p.length ? { data: null, problems: p, warnings } : { data, problems: [], warnings };
}

/**
 * Saves a rulebook's base blocks (a fix: it was always like this) and/or its edits, compiling the chain. Refused with
 * located problems unless the base is a usable rulebook and every version compiles clean. Switches it to 'blocks', moves
 * the version on. `phaseStarts` too when given. -> { rulebook, warnings } | { refused } | null.
 */
async function saveChain(db, id, { blocks, phaseStarts, userId } = {}) {
  const row = await getRulebook(db, id);
  if (!row) return null;
  const base = blocks || row.blocks;
  const problems = blocksProblems(base);
  if (problems.length) return { refused: problems };
  const edits = await inForceEdits(db, id);
  for (const e of edits) {
    const p = blocksProblems(applyOps(base, edits.filter((x) => x.fromEpisode <= e.fromEpisode).reduce((acc, x) => acc.concat(x.ops), [])));
    if (p.length) return { refused: p.map((x) => ({ ...x, message: `From episode ${e.fromEpisode}: ${x.message}` })) };
  }
  const starts = phaseStarts || row.phaseStarts || {};
  const { data, problems: compileProblems, warnings } = compileChain(row, base, edits, starts);
  if (compileProblems.length) return { refused: compileProblems.map((message) => ({ at: "compiled", message })) };
  const rulebook = await updateRulebook(
    db,
    id,
    {
      blocks: base, compiled: data, compiledSource: "blocks", kind: kindOf(base), phaseStarts: starts,
      provenance: { ...row.provenance, editedAt: new Date().toISOString(), editedBy: userId || null },
    },
    { bump: true }
  );
  return { rulebook, warnings };
}

// ---------- who uses it ----------

/**
 * The leagues playing by rulebook `id`: for a season's, the leagues on that season that follow it (no own copy)
 * and the own copies made from it; for a league's own, that league. [{ id, name, slug }] each.
 */
async function leaguesUsing(db, id) {
  const row = await one(db, "SELECT id, owner_kind, season_id, league_id FROM rulebooks WHERE id=$1", [id]);
  if (!row) return null;
  const pick = "SELECT l.id, l.name, l.slug FROM leagues l";
  if (row.owner_kind === "league") {
    // Its own league, and any other game of the couch that shares it (Make it ours).
    const { rows } = await db.query(`${pick} WHERE l.id=$1 OR l.rulebook_id=$2 ORDER BY l.name`, [row.league_id, id]);
    return { following: [], ownCopies: rows };
  }
  // (A write's one connection asks one thing at a time.)
  const reading = "release" in db ? null : ownCopiesOf(db, pick, id);
  if (reading) reading.catch(() => {}); // awaited below
  let following = [];
  if (row.owner_kind === "season") {
    ({ rows: following } = await db.query(
      `${pick} JOIN show_seasons ss ON ss.id=$1 JOIN shows s ON s.id = ss.show_id
        WHERE l.settings->>'showId' = s.slug AND l.settings->>'wikiSeason' = ss.season_number::text
          AND l.rulebook_id IS NULL ORDER BY l.name`,
      [row.season_id]
    ));
  }
  const { rows: ownCopies } = await (reading || ownCopiesOf(db, pick, id));
  return { following, ownCopies };
}
const ownCopiesOf = (db, pick, id) =>
  db.query(
    `${pick} JOIN rulebooks r ON r.id = l.rulebook_id
      WHERE r.owner_kind='league' AND r.parent_kind='rulebook' AND r.parent_id=$1 AND r.status <> 'archived' ORDER BY l.name`,
    [String(id)]
  );

/**
 * Where a rulebook comes from and what's made from it: `parents` from the nearest up (each { id, name, ownerKind,
 * version }), `origin` the first one's own source (a built-in, a stored format, a library entry), and counts of the
 * seasons and own copies made from it and the leagues following it.
 */
async function lineage(db, id) {
  const row = await getRulebook(db, id);
  if (!row) return null;
  const parents = [];
  let at = row;
  for (let i = 0; i < 10 && at.parentKind === "rulebook" && at.parentId; i++) {
    at = await getRulebook(db, at.parentId);
    if (!at) break;
    parents.push({ id: at.id, name: at.name, ownerKind: at.ownerKind, version: at.version });
  }
  const origin = at && at.parentKind !== "rulebook" && at.parentKind !== "none" ? { kind: at.parentKind, id: at.parentId } : null;
  const { rows } = await db.query(
    `SELECT owner_kind, count(*)::int AS n FROM rulebooks WHERE parent_kind='rulebook' AND parent_id=$1 AND status <> 'archived' GROUP BY owner_kind`,
    [String(id)]
  );
  const made = Object.fromEntries(rows.map((r) => [r.owner_kind, r.n]));
  const using = await leaguesUsing(db, id);
  return { parents, origin, seasons: made.season || 0, ownCopies: made.league || 0, following: using.following.length };
}

// ---------- what it compiles to ----------

// Compiled data by rulebook id and version: a version is never rewritten, so a hit is never stale.
const compiledCache = new Map();
const MAX_COMPILED = 50;

/**
 * Rulebook `id`'s compiled rules as { id, version, data, reader }, or null. Asks the database for the version
 * first and fetches the data only on a miss. The stored compile: phase 5 adds the plan's `throughEpisode`, when
 * a rulebook's in-force edits fold in (rulebook-patch.js).
 */
async function compiledFor(db, id) {
  const head = await one(db, "SELECT version, reader FROM rulebooks WHERE id=$1 AND compiled IS NOT NULL", [id]);
  if (!head) return null;
  const key = `${id}@${head.version}`;
  if (!compiledCache.has(key)) {
    const r = await one(db, "SELECT version, reader, compiled, blocks, aliases FROM rulebooks WHERE id=$1", [id]);
    compiledCache.set(key, { id, version: r.version, data: heldData(r.compiled, r.blocks, r.aliases), reader: r.reader });
    if (compiledCache.size > MAX_COMPILED) compiledCache.delete(compiledCache.keys().next().value);
  }
  return compiledCache.get(key);
}

/**
 * The runtime format a season's research reads from its rulebook, or null for today's path (db/season-rule-changes.js
 * seasonFormat): null with the flag off, with no season rulebook, and for an unedited one asked about a different
 * format than it was frozen from (answers asked under another format follow that one, as they always did). `on`
 * overrides the flag (a check).
 */
async function seasonRulebookFormat(db, seasonId, { formatId, on } = {}) {
  if (!seasonId || !(on === undefined ? await seasonLive(db, seasonId) : on)) return null;
  return (await seasonResearchRulebook(db, seasonId, { formatId, on: true })).format;
}

/**
 * What asks a season's research: { format, rulebook }. `format` is seasonRulebookFormat's (null for today's path, the
 * show's format); `rulebook` ({ id, version }) is the season's rulebook when research asks by it, or when research asks by
 * the format an unedited one mirrors (the same questions), else null. Research records it with what it stores, and stored
 * answers are matched by it (db/episode-research.js askedAlike), not by format id.
 */
async function seasonResearchRulebook(db, seasonId, { formatId, on } = {}) {
  const none = { format: null, rulebook: null };
  if (!seasonId) return none;
  const head = await one(
    db,
    `SELECT r.id, r.version, r.compiled_source, r.compiled->>'id' AS data_id FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id
      WHERE ss.id=$1 AND r.compiled IS NOT NULL AND r.status <> 'archived'`,
    [seasonId]
  );
  const mirror = !!head && head.compiled_source === "legacy";
  if (!head || (mirror && head.data_id !== (formatId || null))) return none;
  const live = on === undefined ? await seasonLive(db, seasonId) : on;
  const c = live ? await compiledFor(db, head.id) : null;
  if (c) return { format: Formats.formatForRulebook(c.data, c.reader), rulebook: { id: head.id, version: c.version } };
  return { format: null, rulebook: mirror ? { id: head.id, version: head.version } : null };
}

// ---------- kept in step with today's rules ----------

/**
 * The format show format id `formatId` plays by, as a legacy rulebook's source: { kind: 'builtin' | 'show_format',
 * id, data, version, fellBack }. Resolved exactly as leagues resolve it (a draft or missing stored format is
 * Survivor's, `fellBack` true).
 */
async function sourceFor(db, formatId) {
  const stored = await ShowFormats.formatDataFor(db, formatId);
  const format = Formats.formatFor(formatId, stored);
  const builtIn = builtInIdOf(format);
  if (builtIn) return { kind: "builtin", id: builtIn, data: format.data, version: null, fellBack: !!formatId && formatId !== builtIn };
  const r = await one(db, "SELECT version, points_scale FROM show_formats WHERE id=$1", [formatId]);
  return { kind: "show_format", id: formatId, data: stored, version: r ? r.version : null, pointsScale: r ? r.points_scale : SCALE, fellBack: false };
}

// A source's rulebook as columns: its blocks and aliases (a built-in's own, else read back from the data), its data
// as both compile and base.
function legacyFields(source) {
  const r = source.kind === "builtin" ? rulebookFor(source.id) : rulebookFor(source.id, source.data);
  return {
    name: source.data.name, kind: kindOf(r.blocks), reader: r.reader, blocks: r.blocks, aliases: r.aliases || {},
    compiled: source.data, base: source.data, compiledSource: "legacy", pointsScale: source.pointsScale ?? SCALE,
    provenance: { from: source.kind, id: source.id, ...(source.version != null ? { version: source.version } : {}) },
  };
}

// A legacy row whose source said something else, or whose reader moved: refreshed, its version on. Anything saved
// from blocks is never touched.
const behind = (row, want) =>
  row.compiledSource === "legacy" && (!sameData(row.compiled, want.compiled) || row.reader !== want.reader || !sameData(row.provenance, want.provenance));

const LIBRARY_CONFLICT = "(parent_kind, parent_id) WHERE owner_kind = 'library' AND parent_kind IN ('builtin', 'show_format', 'library')";

/** The library's template for a source (sourceFor), made if missing and refreshed if its data moved: { row, change }. */
async function ensureTemplate(db, source) {
  const want = legacyFields(source);
  const find = () => one(db, "SELECT * FROM rulebooks WHERE owner_kind='library' AND parent_kind=$1 AND parent_id=$2", [source.kind, source.id]);
  let found = rowOut(await find());
  if (!found) {
    const made = await insertRulebook(
      db,
      { ...want, ownerKind: "library", isTemplate: true, status: "in_force", parentKind: source.kind, parentId: source.id, reviewStatus: "approved" },
      { onConflict: LIBRARY_CONFLICT }
    );
    if (made) return { row: made, change: "created" };
    found = rowOut(await find());
  }
  if (behind(found, want)) return { row: await updateRulebook(db, found.id, want, { bump: true }), change: "updated" };
  return { row: found, change: "unchanged" };
}

/**
 * A researched rulebook from src/lib/game/formats/library/ as a library draft, made if missing and refreshed from the
 * file (save-rulebook-library.js --recompile) until someone saves it from the editor (provenance.editedAt).
 */
async function ensureLibraryEntry(db, entry) {
  const want = {
    name: entry.show, kind: kindOf(entry.blocks), reader: "research", blocks: entry.blocks, aliases: {}, compiled: entry.compiled,
    compiledSource: "blocks", base: null, pointsScale: SCALE, provenance: { from: "library", id: entry.id, researched: entry.researched, leftOut: entry.leftOut || [] },
  };
  const find = () => one(db, "SELECT * FROM rulebooks WHERE owner_kind='library' AND parent_kind='library' AND parent_id=$1", [entry.id]);
  let found = rowOut(await find());
  if (!found) {
    const made = await insertRulebook(
      db,
      { ...want, ownerKind: "library", isTemplate: false, status: "draft", parentKind: "library", parentId: entry.id, reviewStatus: "unreviewed" },
      { onConflict: LIBRARY_CONFLICT }
    );
    if (made) return { row: made, change: "created" };
    found = rowOut(await find());
  }
  const edited = found.provenance && found.provenance.editedAt;
  if (!edited && (!sameData(found.blocks, want.blocks) || !sameData(found.compiled, want.compiled) || !sameData(found.provenance, want.provenance))) {
    return { row: await updateRulebook(db, found.id, want, { bump: true }), change: "updated" };
  }
  return { row: found, change: "unchanged" };
}

/**
 * Phase starts the season's own data already confirms (decision 5): the phase the groups end in (Survivor's merge),
 * from its accepted results, but only on a clean switch -- every result from that episode on marked post-merge and
 * none before it. Real seasons mix the flag (a tribe immunity marked post-merge), and a wrong start would silently
 * rescore once the rulebook is compiled from blocks, so anything less stays unknown for a person to confirm. A
 * phase that starts at a set episode needs nothing.
 */
async function knownPhaseStarts(db, seasonId, blocks) {
  const phases = (blocks && blocks.season && blocks.season.phases) || [];
  const merge = phases.find((p) => !(p.starts && p.starts.type === "episode") && (p.changes || []).includes("groupsEnd"));
  if (!merge) return {};
  const { rows } = await db.query(
    `SELECT episode_number AS n, bool_and(post_merge) AS every, bool_or(post_merge) AS some FROM season_decisions
      WHERE season_id=$1 AND status='accepted' GROUP BY episode_number ORDER BY episode_number`,
    [seasonId]
  );
  const first = rows.findIndex((r) => r.some);
  if (first < 0 || !rows.slice(first).every((r) => r.every) || rows.slice(0, first).some((r) => r.some)) return {};
  return { [merge.id]: rows[first].n };
}

/**
 * Where each phase not set to an episode may have begun, by what the season says so far: { [phaseId]: { episode, by,
 * left? } }, the earliest episode anything points to. `by` is "research" (its `phaseStarted` answer, or `merged` for the
 * phase the groups end in), "results" (accepted results marked post-merge) or "left" (for "when N are left": an episode
 * with results went in with `left`, N or fewer, still in). A phase nothing points to yet is left out: asking a person
 * when it started before it can have is noise. Only ever a cue: the start itself stays a person's (decision 5).
 */
async function phaseCues(db, seasonId, blocks) {
  const phases = ((blocks && blocks.season && blocks.season.phases) || []).filter((p) => p && p.starts && p.starts.type !== "episode");
  if (!phases.length) return {};
  const ends = phases.find((p) => (p.changes || []).includes("groupsEnd"));
  const { rows: flagged } = await db.query(
    `SELECT er.episode_number AS n, er.payload->>'phaseStarted' AS phase, er.payload->>'merged' = 'yes' AS merged
       FROM episode_research er JOIN show_seasons ss ON ss.show_id = er.show_id AND ss.season_number = er.season_number
      WHERE ss.id=$1 AND er.withdrawn_at IS NULL AND (er.payload->>'phaseStarted' IS NOT NULL OR er.payload->>'merged' = 'yes')`,
    [seasonId]
  );
  const { rows: results } = await db.query(
    `SELECT episode_number AS n, bool_or(post_merge) AS merged, count(DISTINCT castaway_name) FILTER (WHERE kind = 'elimination')::int AS out,
            count(DISTINCT castaway_name) FILTER (WHERE kind = 'event' AND event_type LIKE '%CameBack')::int AS back
       FROM season_decisions WHERE season_id=$1 AND status='accepted' GROUP BY episode_number ORDER BY episode_number`,
    [seasonId]
  );
  const counted = phases.some((p) => p.starts.type === "remaining");
  const cast = counted ? (await one(db, "SELECT count(*)::int AS n FROM season_cast WHERE season_id=$1", [seasonId])).n : 0;
  const cues = {};
  const cue = (p, episode, by, left) => {
    if (!cues[p.id] || episode < cues[p.id].episode) cues[p.id] = { episode, by, ...(left != null ? { left } : {}) };
  };
  for (const f of flagged) for (const p of phases) if (f.phase === p.id || (f.merged && p === ends)) cue(p, f.n, "research");
  let left = cast;
  for (const r of results) {
    for (const p of phases) {
      if (r.merged && p === ends) cue(p, r.n, "results");
      if (p.starts.type === "remaining" && cast > 0 && left <= p.starts.n) cue(p, r.n, "left", left);
    }
    // Somebody who came back is in again (docs/PLAN-returns.md).
    left += (r.back || 0) - r.out;
  }
  return cues;
}

/**
 * The rulebook a stored format was made from (step 10 part 2a's Make it a game writes a made show's rules as its stored
 * format too, show_formats.proposal { madeFrom: 'rulebook', rulebookId }), or null for any other format. A made show's
 * rules live in its seasons' rulebooks: it never gets a library template of its own (the desk saves one on purpose).
 */
async function madeFormat(db, formatId) {
  if (!formatId) return null;
  const r = await one(db, "SELECT proposal->>'rulebookId' AS id FROM show_formats WHERE id=$1 AND proposal->>'madeFrom' = 'rulebook'", [formatId]);
  return r ? r.id || "" : null;
}

/**
 * A made show's season with no rulebook of its own (its next season, step 10 part 3): the newest other season's rulebook,
 * every change folded in (same as last season), compiled afresh for this season, which plays by it. Null when the show
 * has no season rulebook from blocks to start from.
 */
async function sameAsLastSeason(db, seasonId, name) {
  const last = rowOut(
    await one(
      db,
      `SELECT r.* FROM rulebooks r JOIN show_seasons ss ON ss.id = r.season_id
        WHERE ss.show_id = (SELECT show_id FROM show_seasons WHERE id=$1) AND ss.id <> $1 AND r.owner_kind='season' AND r.status <> 'archived' AND r.compiled_source='blocks'
        ORDER BY ss.season_number DESC LIMIT 1`,
      [seasonId]
    )
  );
  if (!last) return null;
  const blocks = blocksAt(last.blocks, await inForceEdits(db, last.id), Infinity);
  const made = await insertRulebook(
    db,
    {
      name, kind: kindOf(blocks), ownerKind: "season", seasonId, isTemplate: false, status: "in_force", parentKind: "rulebook", parentId: last.id,
      parentVersion: last.version, reader: last.reader, blocks, compiled: last.compiled, compiledSource: "blocks", base: last.base, aliases: last.aliases,
      phaseStarts: {}, provenance: { from: "rulebook", id: last.id, version: last.version, sameAsLastSeason: true }, reviewStatus: last.reviewStatus,
      createdBy: last.createdBy, pointsScale: last.pointsScale,
    },
    { onConflict: "(season_id) WHERE owner_kind = 'season' AND status <> 'archived'" }
  );
  if (!made) return null;
  const saved = await saveChain(db, made.id, { blocks });
  let row = saved && saved.rulebook ? saved.rulebook : made;
  // As it was made: until anything's changed on it, it follows the show's rules (freshRules).
  row = await updateRulebook(db, row.id, { provenance: { ...row.provenance, asMade: row.version } });
  await db.query("UPDATE show_seasons SET rulebook_id=$1, rulebook_live=true WHERE id=$2", [row.id, seasonId]);
  return row;
}

/**
 * Whether a season has started: something of it has aired, or it has an answer or a result. One that hasn't plays by the show's rules as they are
 * now (freshRules); one that has keeps what it was made with.
 */
async function seasonStarted(db, seasonId) {
  const r = await one(
    db,
    `SELECT ss.status = 'completed'
            OR CASE WHEN ss.premiere_date IS NULL THEN ss.status = 'airing'
                    ELSE (ss.premiere_date + COALESCE(ss.air_time, '00:00'::time)) AT TIME ZONE COALESCE(ss.air_tz, 'America/New_York') <= now() END
            OR EXISTS (SELECT 1 FROM season_episodes e WHERE e.season_id = ss.id AND e.air_at <= now() AND ss.premiere_date IS NULL)
            OR EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id)
            OR EXISTS (SELECT 1 FROM episode_research er WHERE er.show_id = ss.show_id AND er.season_number = ss.season_number AND er.withdrawn_at IS NULL) AS yes
       FROM show_seasons ss WHERE ss.id=$1`,
    [seasonId]
  );
  return !r || r.yes === true;
}

/**
 * A rulebook of a season that hasn't started, brought up to the show's rules as they are now without anybody saving it: compiled again, so what the
 * engine has learned since is in it, from its own blocks and changes, so what a person edited stays as they left it. One that's last season's and
 * nothing has been changed on starts from last season's as that stands now. What no longer compiles is left as it was. -> the row, or null for no change.
 */
async function freshRules(db, row, { base } = {}) {
  if (!row || row.compiledSource !== "blocks") return null;
  const from = row.provenance || {};
  const asMade = from.sameAsLastSeason === true && from.asMade === row.version;
  const last = asMade ? await getRulebook(db, row.parentId) : null;
  const taken = last && last.status !== "archived" && last.blocks ? blocksAt(last.blocks, await inForceEdits(db, last.id), Infinity) : null;
  const blocks = taken && !blocksProblems(taken).length ? taken : row.blocks;
  const on = row.base && base ? { ...row, base } : row;
  const { data } = compileChain(on, blocks, await inForceEdits(db, row.id), row.phaseStarts || {});
  if (!data || (sameData(data, row.compiled) && sameData(blocks, row.blocks))) return null;
  const now = await updateRulebook(
    db,
    row.id,
    { blocks, kind: kindOf(blocks), compiled: data, base: on.base, ...(blocks !== row.blocks ? { parentVersion: last.version, pointsScale: last.pointsScale } : {}) },
    { bump: true }
  );
  return asMade ? updateRulebook(db, row.id, { provenance: { ...now.provenance, asMade: now.version } }) : now;
}

/**
 * Every season that hasn't started, by the show's rules as they are now (the daily listings run, so a release's new rules are in before a premiere),
 * and the games already made on one with it, a couch's own copy of the rules too. -> { seasons, games } brought up to date.
 */
async function freshenUnstarted(pool) {
  const { rows } = await pool.query("SELECT id FROM show_seasons WHERE rulebook_id IS NOT NULL AND status <> 'completed' ORDER BY id");
  const done = { seasons: 0, games: 0 };
  for (const s of rows) {
    if (await seasonStarted(pool, s.id)) continue;
    const got = await ensureSeasonRulebook(pool, s.id);
    if (!got || !got.row) continue;
    if (got.change === "updated") done.seasons++;
    const { following, ownCopies } = await leaguesUsing(pool, got.row.id);
    for (const l of ownCopies) {
      const own = await one(pool, "SELECT rulebook_id AS id FROM leagues WHERE id=$1", [l.id]);
      if (own && own.id) await freshRules(pool, await getRulebook(pool, own.id));
    }
    for (const l of [...following, ...ownCopies]) if ((await syncLeagueRow(pool, l.id))?.saved) done.games++;
  }
  return done;
}

// A built-in whose blocks say everything its code does (`standsAlone`, which the golden tests prove: Survivor's), so its
// seasons' rulebooks are compiled from them. The Traitors' and The Challenge's don't yet, and stay frozen until they do.
const ownBlocks = (source) => {
  const own = source.kind === "builtin" && Object.prototype.hasOwnProperty.call(BUILT_IN_BLOCKS, source.id) ? BUILT_IN_BLOCKS[source.id] : null;
  return own && own.standsAlone === true ? own : null;
};

/**
 * A built-in's rules as a new season's rulebook (docs/PLAN-start-a-game-gpt.md S2): never frozen from its code again, but
 * its blocks compiled with the generic reader and no base, under their aliases, so recorded results and stored answers keep
 * their ids. The season's leagues play by it once they're on rulebooks (the flag, or the season's own switch); until then
 * they play the built-in, and research asks by it. Throws if the blocks don't compile (that's a bug).
 */
function fromBuiltInBlocks(source, phaseStarts) {
  const { blocks, aliases = {} } = ownBlocks(source);
  const { data, problems } = compileRulebook(blocks, { aliases, reader: "research", phaseStarts });
  if (problems.length) throw new Error(`${source.data.name}'s blocks don't compile: ${problems.join("; ")}`);
  return { kind: kindOf(blocks), reader: "research", blocks, aliases, compiled: data, base: null, compiledSource: "blocks", pointsScale: SCALE };
}

// Compiled from a built-in's blocks and never edited: what fromBuiltInBlocks made, which follows the blocks as they stand.
const fromBlocksUnedited = (row) =>
  !!row && row.compiledSource === "blocks" && !row.base && row.reader === "research" && !!row.provenance && row.provenance.from === "builtin" && !row.provenance.editedAt;

/**
 * Whether a season's rulebook is its format's rules as they stand (`today`: the runtime format research reads without
 * it): a frozen one equal to the format's data, read by its family's reader; or, for a built-in whose blocks stand alone, an
 * unedited one equal to those blocks compiled (which the golden tests prove score the same, in the blocks' own order and
 * words). The backfill and the flag's check (scripts/rulebooks-flag.js) hold every season to it.
 */
function isFormatsRules(row, today) {
  const own = fromBlocksUnedited(row) && row.provenance.id === today.id ? ownBlocks({ kind: "builtin", id: today.id }) : null;
  if (own) return sameData(row.compiled, fromBuiltInBlocks({ kind: "builtin", id: today.id, data: today.data }, row.phaseStarts || {}).compiled);
  return sameData(row.compiled, today.data) && row.reader === readerOf(today);
}

/** What a built-in's blocks compile to as a season's rulebook, at these phase starts; null for a format whose blocks don't stand alone. */
function builtInBlocksCompile(formatId, phaseStarts = {}) {
  return ownBlocks({ kind: "builtin", id: formatId })
    ? fromBuiltInBlocks({ kind: "builtin", id: formatId, data: Formats.FORMATS[formatId].data }, phaseStarts).compiled
    : null;
}

/**
 * The season's rulebook: made from its show's format if it has none, and kept to that format while unedited. A built-in
 * whose blocks stand alone is never frozen any more: a new season's is its blocks, compiled (fromBuiltInBlocks). One frozen
 * before (compiled_source 'legacy': Survivor 51's) stays as it is until the switch (docs/PLAN-start-a-game-gpt.md S3),
 * refreshed when its format's data moved (a stored format re-approved, a built-in's data changed). A show switched to
 * another format gets that format's as a new rulebook, the old one archived. Phase starts its results confirm are filled in
 * (without a version bump: a legacy compile doesn't read them). A made show's season is its own (never a template's):
 * one with none starts as the last season's (sameAsLastSeason). Until it starts, a season's rules follow what they're made
 * from, the engine's own rules included, and a person's edits stay (freshRules); once it has, it keeps what it was made
 * with. { row, change, source } or null for no such season.
 */
async function ensureSeasonRulebook(db, seasonId) {
  const info = await one(
    db,
    `SELECT ss.id, ss.season_number, ss.name, ss.rulebook_id, s.name AS show_name, s.format
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id=$1`,
    [seasonId]
  );
  if (!info) return null;
  const source = await sourceFor(db, info.format);
  if ((await madeFormat(db, info.format)) !== null) {
    let row = rowOut(await one(db, "SELECT * FROM rulebooks WHERE owner_kind='season' AND season_id=$1 AND status <> 'archived'", [seasonId]));
    let change = "unchanged";
    if (!row) {
      row = await sameAsLastSeason(db, seasonId, info.name || `${info.show_name} ${info.season_number}`);
      change = "created";
    }
    if (row) {
      const fresh = change === "unchanged" && !(await seasonStarted(db, seasonId)) ? await freshRules(db, row) : null;
      if (fresh) [row, change] = [fresh, "updated"];
      if (info.rulebook_id !== row.id) await db.query("UPDATE show_seasons SET rulebook_id=$1 WHERE id=$2", [row.id, seasonId]);
      return { row, change, source };
    }
  }
  const { row: template } = await ensureTemplate(db, source);
  const want = {
    ...legacyFields(source), name: info.name || `${info.show_name} ${info.season_number}`,
    parentKind: "rulebook", parentId: template.id, parentVersion: template.version,
  };
  const find = () => one(db, "SELECT * FROM rulebooks WHERE owner_kind='season' AND season_id=$1 AND status <> 'archived'", [seasonId]);
  let found = rowOut(await find());
  // Made from a format and never edited, but the show plays another format now: that format's rules are a rulebook of their
  // own, so answers the old one asked aren't read as its (db/episode-research.js askedAlike matches stored answers by it).
  const made = found && found.provenance && ["builtin", "show_format"].includes(found.provenance.from) && !found.provenance.editedAt;
  if (made && (found.provenance.from !== source.kind || found.provenance.id !== source.id)) {
    await updateRulebook(db, found.id, { status: "archived" });
    found = null;
  }
  let row;
  let change = "unchanged";
  if (!found) {
    const own = ownBlocks(source);
    const phaseStarts = await knownPhaseStarts(db, seasonId, own ? own.blocks : want.blocks);
    row = await insertRulebook(
      db,
      {
        ...want, ...(own ? fromBuiltInBlocks(source, phaseStarts) : {}),
        ownerKind: "season", seasonId, status: "in_force", reviewStatus: "approved", phaseStarts,
      },
      { onConflict: "(season_id) WHERE owner_kind = 'season' AND status <> 'archived'" }
    );
    if (row) change = "created";
    else found = rowOut(await find());
  }
  if (!row && behind(found, want)) {
    row = await updateRulebook(db, found.id, want, { bump: true });
    change = "updated";
  }
  // Compiled from the built-in's blocks and never edited: until its season starts it follows them, so when the blocks or the
  // compiler moved on it's compiled again, a version on; and one somebody edited keeps their edits and is compiled again (freshRules).
  const waiting = !row && !!found && found.compiledSource === "blocks" && !(await seasonStarted(db, seasonId));
  if (waiting && !fromBlocksUnedited(found)) {
    row = await freshRules(db, found, { base: found.provenance && found.provenance.from === "builtin" ? want.base : null });
    if (row) change = "updated";
  }
  if (waiting && fromBlocksUnedited(found) && ownBlocks(source)) {
    const now = fromBuiltInBlocks(source, found.phaseStarts || {});
    if (!sameData(found.compiled, now.compiled) || !sameData(found.blocks, now.blocks) || !sameData(found.aliases, now.aliases)) {
      row = await updateRulebook(db, found.id, now, { bump: true });
      change = "updated";
    }
  }
  row = row || found;
  const starts = await knownPhaseStarts(db, seasonId, row.blocks);
  const missing = Object.keys(starts).filter((k) => row.phaseStarts[k] == null);
  if (missing.length) {
    const phaseStarts = { ...row.phaseStarts, ...Object.fromEntries(missing.map((k) => [k, starts[k]])) };
    // A legacy compile doesn't read them; one from blocks scores its phase-limited segments from there, so it's compiled
    // again, a version on (as setPhaseStart does).
    const again = row.compiledSource === "blocks" ? compileChain(row, row.blocks, await inForceEdits(db, row.id), phaseStarts) : null;
    row = again && again.data && !sameData(again.data, row.compiled)
      ? await updateRulebook(db, row.id, { phaseStarts, compiled: again.data }, { bump: true })
      : await updateRulebook(db, row.id, { phaseStarts });
  }
  if (info.rulebook_id !== row.id) await db.query("UPDATE show_seasons SET rulebook_id=$1 WHERE id=$2", [row.id, seasonId]);
  return { row, change, source };
}

/**
 * A league's own rulebook, mirroring its league_rulesets copy (settings.leagueRulesetData) while unedited: made when it
 * has a copy, refreshed when the copy changed, archived when it went back to its show's rules. Its parent is its
 * season's rulebook (`parent`) when it has one, else the ruleset it came from. One made from blocks (step 6b's Make it
 * ours) is left alone. { row, change }; row null when the league follows its season.
 */
async function ensureLeagueRulebook(db, leagueId, settings, { parent = null } = {}) {
  const data = settings && settings.leagueRulesetData;
  const league = await one(db, "SELECT ruleset_id, rulebook_id FROM leagues WHERE id=$1", [leagueId]);
  if (!league) return { row: null, change: "unchanged" };
  // A couch's own copy (Make it ours, step 6b part 3) is shared by its games: whichever one owns the row.
  const ours = await oursOf(db, leagueId);
  if (ours) return { row: ours, change: "unchanged" };
  const found = rowOut(await one(db, "SELECT * FROM rulebooks WHERE owner_kind='league' AND league_id=$1 AND status <> 'archived'", [leagueId]));
  const mirrored = found && found.compiledSource === "legacy" && found.provenance && found.provenance.from === "league_rulesets";
  if (!data) {
    if (!mirrored) return { row: found, change: "unchanged" };
    await updateRulebook(db, found.id, { status: "archived" });
    await db.query("UPDATE leagues SET rulebook_id=NULL WHERE id=$1 AND rulebook_id=$2", [leagueId, found.id]);
    return { row: null, change: "archived" };
  }
  if (found && !mirrored) return { row: found, change: "unchanged" };
  const ruleset = league.ruleset_id ? await one(db, "SELECT id, name, version FROM league_rulesets WHERE id=$1", [league.ruleset_id]) : null;
  const { blocks, aliases } = blocksFromFormat(data);
  const want = {
    name: (ruleset && ruleset.name) || data.name || "Our rules", kind: kindOf(blocks), reader: "league", blocks, aliases,
    compiled: data, base: data, compiledSource: "legacy",
    provenance: { from: "league_rulesets", id: ruleset ? ruleset.id : null, ...(ruleset ? { version: ruleset.version } : {}) },
    ...(parent
      ? { parentKind: "rulebook", parentId: parent.id, parentVersion: parent.version }
      : ruleset
        ? { parentKind: "league_ruleset", parentId: ruleset.id, parentVersion: ruleset.version }
        : { parentKind: "none", parentId: null, parentVersion: null }),
  };
  let row = found;
  let change = "unchanged";
  if (!found) {
    row = await insertRulebook(db, { ...want, ownerKind: "league", leagueId, status: "in_force" }, { onConflict: "(league_id) WHERE owner_kind = 'league' AND status <> 'archived'" });
    if (row) change = "created";
    else row = rowOut(await one(db, "SELECT * FROM rulebooks WHERE owner_kind='league' AND league_id=$1 AND status <> 'archived'", [leagueId]));
  } else if (behind(found, want) || found.parentId !== want.parentId) {
    row = await updateRulebook(db, found.id, want, { bump: behind(found, want) });
    change = "updated";
  }
  if (league.rulebook_id !== row.id) await db.query("UPDATE leagues SET rulebook_id=$1 WHERE id=$2", [row.id, leagueId]);
  return { row, change };
}

/**
 * The couch's own copy this league plays by (Make it ours: provenance.ours, owned by one of the couch's games and
 * pointed at by each), or null.
 */
async function oursOf(db, leagueId) {
  return rowOut(
    await one(
      db,
      `SELECT r.* FROM rulebooks r JOIN leagues l ON l.rulebook_id = r.id
        WHERE l.id=$1 AND r.owner_kind='league' AND r.status <> 'archived' AND r.provenance->>'ours' = 'true'`,
      [leagueId]
    )
  );
}

/**
 * Brings a league's settings.rulebook in step (`settings` is mutated), under the caller's lock on the league:
 * with the flag off (and its season's own switch off, and no own copy made by its couch), takes it out; on, writes { id, version, data, reader } from the league's own rulebook or its
 * season's, making or refreshing those first. A legacy rulebook is written only when it's exactly what the league
 * plays by without it (legacyBase); otherwise the league stays on the old path and the result says why.
 *
 * -> { written, removed?, id?, version?, source?: 'own' | 'season', reason?, mismatch? }
 */
async function syncLeagueRulebook(db, leagueId, settings, { on } = {}) {
  const seasonId = await seasonIdOf(db, settings);
  // A couch that made the rulebook its own plays by its copy whether or not its season's leagues are on rulebooks.
  const enabled = on === undefined ? (await seasonLive(db, seasonId)) || !!(await oursOf(db, leagueId)) : on;
  const had = !!settings.rulebook;
  const off = (extra) => {
    delete settings.rulebook;
    return { written: false, removed: had, ...extra };
  };
  if (!enabled) return off({});
  const season = seasonId ? await ensureSeasonRulebook(db, seasonId) : null;
  const own = await ensureLeagueRulebook(db, leagueId, settings, { parent: season && season.row });
  const row = own.row || (season && season.row);
  if (!row) return off({ reason: settings.showId ? "its season isn't in the catalog" : "no show picked" });
  if (!row.compiled) return off({ reason: "its rulebook has no compiled rules" });
  if (row.compiledSource === "legacy") {
    const today = legacyBase(settings);
    if (row.reader !== today.reader || !sameData(row.compiled, today.data)) {
      return off({ mismatch: `${row.name} (${row.reader}, ${row.compiled.id}) isn't what the league plays by (${today.reader}, ${today.data.id})` });
    }
  }
  // A game on a story made with a moment the show's rules don't keep any more plays by it to its end: a newer version of them comes to it whole.
  if (playsGone(row, settings)) {
    if (settings.rulebook.id !== row.id || settings.rulebook.version !== row.version) {
      const { data } = compileChain(row, { ...row.blocks, everything: true }, await inForceEdits(db, row.id), row.phaseStarts || {});
      if (data) settings.rulebook = { id: row.id, version: row.version, data, reader: row.reader };
    }
    return { written: true, id: row.id, version: row.version, source: own.row ? "own" : "season" };
  }
  const before = had && settings.rulebook && settings.rulebook.data ? momentIdsOf(settings.rulebook) : null;
  settings.rulebook = { id: row.id, version: row.version, data: row.compiled, reader: row.reader };
  // Settings Round 3b (A17): moments the league's rules didn't have, from the episode its rule says.
  if (before) await recordAddedMoments(db, seasonId, settings, before);
  return { written: true, id: row.id, version: row.version, source: own.row ? "own" : "season" };
}

/** The moments a league's rulebook has (its compiled format's events), or null when it won't compile here. */
function momentIdsOf(rulebook) {
  try {
    return Formats.formatForRulebook(rulebook.data, rulebook.reader).events.map((e) => e.id);
  } catch {
    return null;
  }
}

/**
 * When a show's rules gain a moment mid-season, from the start or the next episode by default (Settings Round 3b, A17): a format the
 * app knows season to season (Survivor's, The Traitors') counts it from the next episode; one whose seasons differ (The Challenge)
 * or a show in its first season here, whose first rulebook is a guess, from the start.
 */
async function defaultNewMoments(db, seasonId) {
  if (!seasonId) return "next";
  const r = await one(
    db,
    `SELECT s.format, (SELECT count(*)::int FROM show_seasons x WHERE x.show_id = s.id) AS n
       FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1`,
    [seasonId]
  );
  if (!r) return "next";
  if (r.format === "survivor" || r.format === "traitors") return "next";
  if (r.format === "challenge") return "start";
  return r.n <= 1 ? "start" : "next";
}

/**
 * Settings Round 3b (A17, BACKLOG 230: "a new moment mid-season: count it from the start, from the next episode, or let the players
 * vote"): when a league's rulebook gains a moment it didn't have (`before`: the ids it had), the game's rule (settings.newMoments,
 * else defaultNewMoments) says from when it counts here. From the start: nothing to record (it counts wherever results have it).
 * From the next episode, or a vote (whose default is the next episode until the players say otherwise): settings.momentsFrom[id] =
 * { from, at, name, points, rule, closes } with `from` the next episode to air (StateLogic's momentFrom gates scoring by it). A
 * correction to a moment the rules had all along isn't a new id, so it always counts as the results say. Only moments added after
 * this shipped carry an entry: no league's existing totals move. -> the ids recorded.
 */
async function recordAddedMoments(db, seasonId, settings, before) {
  const now = momentIdsOf(settings.rulebook);
  if (!now || !Array.isArray(before)) return [];
  const had = new Set(before);
  const known = settings.momentsFrom || {};
  const added = now.filter((id) => !had.has(id) && !known[id]);
  if (!added.length) return [];
  const rule = ["start", "next", "vote"].includes(settings.newMoments) ? settings.newMoments : await defaultNewMoments(db, seasonId);
  if (rule === "start" || !seasonId) return [];
  const next = await one(db, "SELECT number, air_at + CASE WHEN no_hour THEN interval '1 millisecond' ELSE interval '0' END AS air_at FROM season_episodes WHERE season_id = $1 AND air_at > now() ORDER BY number LIMIT 1", [seasonId]);
  // The season's over (nothing left to air): there's nothing it could count from but the start.
  if (!next) return [];
  const events = Formats.formatForRulebook(settings.rulebook.data, settings.rulebook.reader).events;
  const at = new Date().toISOString();
  const out = { ...known };
  for (const id of added) {
    const def = events.find((e) => e.id === id);
    out[id] = {
      from: next.number,
      at,
      name: (def && def.label) || id,
      points: def && Number.isFinite(def.defaultPoints) ? def.defaultPoints : null,
      rule,
      closes: rule === "vote" && next.air_at ? new Date(next.air_at).toISOString() : null,
    };
  }
  settings.momentsFrom = out;
  return added;
}

/**
 * syncLeagueRulebook for one league in its own transaction, under its row lock, saving its state only when
 * settings.rulebook changed. For a walk over every league (scripts/rulebooks-flag.js), which shouldn't run a
 * league's waivers or bots the way the app's withLeagueLock does. -> syncLeagueRulebook's result, plus `saved`.
 */
async function syncLeagueRow(pool, leagueId, { on } = {}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const r = await one(client, "SELECT state FROM leagues WHERE id=$1 FOR UPDATE", [leagueId]);
    if (!r) {
      await client.query("ROLLBACK");
      return null;
    }
    const state = r.state;
    const before = JSON.stringify(state.settings.rulebook ?? null);
    const result = await syncLeagueRulebook(client, leagueId, state.settings, { on });
    const saved = JSON.stringify(state.settings.rulebook ?? null) !== before;
    if (saved) await client.query("UPDATE leagues SET state=$1, updated_at=now() WHERE id=$2", [JSON.stringify(state), leagueId]);
    await client.query("COMMIT");
    return { ...result, saved };
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/**
 * On a story, the results its people aren't counted by any more (story-moments.js), for a query of season_decisions to leave where they stand: "<season>|<moment>" each, of one season or of
 * every story. They're kept as they were: nobody's asked about one again, and none is settled, looked for or shown. `stillCounted(d, n)`: the condition, on alias `d`, with these as `$n`.
 */
async function goneResults(db, seasonId = null) {
  const { rows } = await db.query(
    `SELECT ss.id AS season, r.blocks, r.aliases FROM show_seasons ss JOIN rulebooks r ON r.id = ss.rulebook_id
      WHERE ($1::uuid IS NULL OR ss.id = $1) AND r.blocks->>'start' = 'scripted'`,
    [seasonId]
  );
  return rows.flatMap((r) => [...goneIds(r.blocks, r.aliases)].map((id) => `${r.season}|${id}`));
}
const stillCounted = (d, n) => `NOT (${d}.kind = 'event' AND (${d}.season_id::text || '|' || COALESCE(${d}.event_type, '')) = ANY($${n}::text[]))`;

/** Every season rulebook of show `slug` brought up to its format (after the show's format changed). */
async function refreshShowRulebooks(db, slug) {
  const { rows } = await db.query("SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug=$1", [slug]);
  for (const r of rows) await ensureSeasonRulebook(db, r.id);
  return rows.length;
}

module.exports = {
  rulebooksOn, seasonLive, setRulebooksOn, sameData, legacyBase, readerOf, inForceEdits, comebackFrom, compileChain, saveChain,
  getRulebook, listLibrary, seasonRulebook, seasonIdOf, rulebookForLeague, createRulebook, copyRulebook, saveBlocks, setPhaseStart,
  leaguesUsing, lineage, compiledFor, seasonRulebookFormat, seasonResearchRulebook,
  sourceFor, ensureTemplate, ensureLibraryEntry, knownPhaseStarts, phaseCues, ensureSeasonRulebook, ensureLeagueRulebook, madeFormat,
  syncLeagueRulebook, syncLeagueRow, refreshShowRulebooks, seasonStarted, freshRules, freshenUnstarted, oursOf, legacyFields, isFormatsRules, builtInBlocksCompile,
  recordAddedMoments, momentIdsOf, defaultNewMoments, goneResults, stillCounted,
};
