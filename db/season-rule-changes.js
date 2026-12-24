// Season rule changes (db/migrations/0053, docs/PLAN-season-rule-changes.md): the approved changes a
// season's research and leagues play by. They were recorded from an admin's pasted check until 2026-10-29;
// a season's rulebook and its timeline do that now, so nothing here writes one any more.
//
// Two levels, kept apart on purpose:
//   the SEASON    -- research and the wiki read use the show's format plus every approved change in
//                    effect by the episode (seasonFormat). That's what makes research ask a new
//                    question and stage a new event type as a season decision.
//   each LEAGUE   -- is offered every approved change (settings.seasonRuleChanges) and scores only what
//                    its commissioner adopted (settings.adoptedRuleChanges). syncLeagueChanges below is
//                    what fills those in; src/lib/server/season-rule-changes.ts writes it.
//
// Plain CommonJS (bare-node connectors and the Next routes both use it). `db` is a pool or a client.
const Formats = require("../src/lib/game/formats/index.js");
const ShowFormats = require("./show-formats.js");
const Rulebooks = require("./rulebooks.js");

const asChange = (r) => ({
  id: r.id,
  version: r.version,
  effectiveEpisode: r.effective_episode,
  ...(r.summary ? { summary: r.summary } : {}),
  delta: r.delta,
});

/**
 * The season's approved changes, as leagues cache them: [{ id, version, effectiveEpisode, summary?,
 * delta }] in effect order. `throughEpisode` keeps those in effect by then.
 */
async function approvedChanges(db, seasonId, { throughEpisode = null } = {}) {
  if (!seasonId) return [];
  const { rows } = await db.query(
    `SELECT id, version, effective_episode, summary, delta FROM season_rule_changes
      WHERE season_id=$1 AND status='approved'
        AND ($2::int IS NULL OR effective_episode <= $2)
      ORDER BY effective_episode, approved_at, id`,
    [seasonId, throughEpisode]
  );
  return rows.map(asChange);
}

/** show_seasons.id for (show slug, season number), or null -- how a league names its season. */
async function seasonIdFor(db, showSlug, seasonNumber) {
  if (!showSlug || seasonNumber == null || seasonNumber === "") return null;
  const { rows } = await db.query(
    "SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE s.slug=$1 AND ss.season_number::text=$2",
    [showSlug, String(seasonNumber)]
  );
  return rows.length ? rows[0].id : null;
}

/** The format a season's show is on (null: none, or no such season). */
async function showFormatOf(db, seasonId) {
  const { rows } = await db.query("SELECT s.format FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id=$1", [seasonId]);
  return rows.length ? rows[0].format : null;
}

/**
 * The rules the season plays by at `episode` (every approved change when none is given): the show's
 * format, or `formatId` when the caller knows which one the answers were asked under, plus its
 * approved changes. A change that no longer fits the format (the show was switched since) is left out
 * rather than breaking research.
 *
 * With the rulebooks flag on, the season's rulebook stands in for the show's format (db/rulebooks.js
 * seasonRulebookFormat: an unedited one only for the format it was frozen from, so it's the same rules).
 */
async function seasonFormat(db, seasonId, { formatId, episode = null } = {}) {
  const id = formatId === undefined ? await showFormatOf(db, seasonId) : formatId;
  const base = (await Rulebooks.seasonRulebookFormat(db, seasonId, { formatId: id })) || (await ShowFormats.resolveFormat(db, id));
  const changes = await approvedChanges(db, seasonId, { throughEpisode: episode });
  try {
    return Formats.withChanges(base, changes);
  } catch (e) {
    console.log(`[rule-changes] season ${seasonId}: changes not applied (${e.message})`);
    return base;
  }
}

// ---------- what a league caches ----------

/**
 * Brings a league's cached changes in step with its season (`settings` is mutated): it's offered every
 * approved change. `adoptAll` is for a league that has just picked this season -- it starts playing
 * the season as it now stands, so everything approved is adopted (decided 2026-10-06: a league that's
 * already running decides for itself; one that isn't yet gets the season's rules). Otherwise what it
 * adopted is never touched here.
 */
async function syncLeagueChanges(db, settings, { adoptAll = false } = {}) {
  const seasonId = await seasonIdFor(db, settings.showId, settings.wikiSeason);
  const changes = await approvedChanges(db, seasonId);
  if (changes.length) settings.seasonRuleChanges = changes;
  else delete settings.seasonRuleChanges;
  if (adoptAll) {
    if (changes.length) settings.adoptedRuleChanges = changes;
    else delete settings.adoptedRuleChanges;
  }
  return { seasonId, offered: changes.length };
}

module.exports = { approvedChanges, seasonIdFor, seasonFormat, syncLeagueChanges };
