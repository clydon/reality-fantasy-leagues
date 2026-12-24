// What's left of the wiki connector (docs/PLAN-desk-parity.md, decision 9 and step 8, part 8b): the app no longer reads a wiki.
// Its nightly read (`all`, runForSeason, runForLeague, the MediaWiki fetches, the section parsing and the Claude extraction) and its
// .github/workflows/wiki-sync.yml are gone; casts come from our bot or a paste (the desk's Cast) and photos from TMDB and TVmaze.
//
// What stays is what the rest of the app, the tests and the tapes recorder call (scripts/dev-test/tapes.js), with the same names
// and shapes:
//   termsFor          the show's own words for its people and groups, in every form a prompt or a message needs (episode
//                     research, the checklist, the tests)
//   stageSeasonCast   stages a cast into season_cast for review (the tapes recorder stages a pasted cast with it)
//   validateCast      what stageSeasonCast checks a cast with
//   normalizePhotoUrl, plural, singular
//
// Plain CommonJS under bare `node`, like the rest of db/: nothing here may import anything Next-specific.

// Fandom's imageinfo hands back the REVISION form of a file URL:
//
//   https://static.wikia.nocookie.net/survivor/images/5/57/S51_aaliyah_t.png/revision/latest?cb=20260904163427
//
// which doesn't load from another site -- an <img> pointing at it fails, and every imported castaway
// shows initials instead of a photo. The canonical path above it, the same URL up to the extension,
// always loads. So the suffix is cut here, at the one place wiki file URLs enter this app, rather
// than left for each consumer to deal with.
//
// The same rule is applied again in src/lib/game/selectors.ts's castawayPhotoSrc, for a URL somebody
// pastes into League Settings' Photo URL field by hand -- copying an image address off a Fandom page
// gives you exactly this form. Two small copies rather than a shared module, because state-logic and
// its selectors deliberately have no dependency on anything under db/.
function normalizePhotoUrl(url) {
  const raw = String(url == null ? "" : url).trim();
  if (!raw) return null;
  const cut = raw.indexOf("/revision/");
  return cut === -1 ? raw : raw.slice(0, cut);
}

// Just enough English to get a singular and a plural out of whatever term an admin typed --
// including a term typed already-plural ("Contestants"), which a naive pluralizer turns into
// "Contestantses". Mirrors plural()/singular() in src/lib/use-show-terms.ts; duplicated rather than
// shared because this is a standalone CommonJS CLI with no access to the Next/TS build.
const LOOKS_PLURAL = /[^sciux]s$/i;

function plural(word) {
  if (!word) return word;
  if (LOOKS_PLURAL.test(word)) return word;
  if (/(s|x|z|ch|sh)$/i.test(word)) return word + 'es';
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + 'ies';
  return word + 's';
}

function singular(word) {
  if (!word) return word;
  if (/ies$/i.test(word)) return word.slice(0, -3) + 'y';
  if (LOOKS_PLURAL.test(word)) return word.slice(0, -1);
  return word;
}

// The show's own vocabulary, in every form the prompts and messages need. Normalized to singular
// first so a term entered either way ("Castaway" or "Castaways") yields the same set. Its own
// function so callers holding only a catalog row can get the terms WITHOUT resolving a season
// context, which would fetch the wiki.
function termsFor(entry) {
  const castawayTerm = singular(((entry && entry.castaway_term) || "Castaway").trim());
  const tribeTerm = singular(((entry && entry.tribe_term) || "Tribe").trim());
  return {
    castawayTerm,
    tribeTerm,
    terms: {
      Castaway: castawayTerm,
      Castaways: plural(castawayTerm),
      castaway: castawayTerm.toLowerCase(),
      castaways: plural(castawayTerm).toLowerCase(),
      Tribe: tribeTerm,
      Tribes: plural(tribeTerm),
      tribe: tribeTerm.toLowerCase(),
      tribes: plural(tribeTerm).toLowerCase(),
    },
  };
}

// ---------- validation ----------
// The schema guarantees SHAPE; this guards CONTENT. An LLM extraction is the one input to this app
// that can be confidently wrong, so a proposal only gets filed if it survives all of this -- and a
// failure rejects the whole run rather than filing a partially-trusted proposal for someone to
// rubber-stamp.
function validateCast(cast, state, terms) {
  const problems = [];
  const tribeNames = (cast.tribes || []).map((t) => (t.name || "").trim()).filter(Boolean);
  // A note, not a refusal. This used to be fatal, on the assumption that every show divides its cast
  // into groups -- true of Survivor, not true in general, and refusing the whole run leaves the
  // commissioner with nothing to look at instead of a cast list with no groupings. Nothing is applied
  // without their confirmation anyway, which is where a genuinely wrong extraction gets caught.
  if (!tribeNames.length) problems.push(`no ${terms.tribes} extracted`);
  if (new Set(tribeNames.map((n) => n.toLowerCase())).size !== tribeNames.length) {
    problems.push(`duplicate ${terms.tribe} names`);
  }

  const seen = new Set();
  const castaways = [];
  for (const c of cast.castaways || []) {
    const name = (c.name || "").trim();
    if (!name) { problems.push(`a ${terms.castaway} row had no name`); continue; }
    // Wiki names are people's names -- anything wild here means the extraction went off the rails.
    if (name.length > 60) { problems.push(`implausible ${terms.castaway} name: "${name.slice(0, 40)}..."`); continue; }
    const key = name.toLowerCase();
    if (seen.has(key)) { problems.push(`duplicate ${terms.castaway}: ${name}`); continue; }
    seen.add(key);

    let tribeName = c.tribeName ? String(c.tribeName).trim() : null;
    // A tribe the model named but the tribe list doesn't contain is exactly the kind of quiet
    // invention worth dropping: keep the castaway, drop the unbacked tribe link.
    if (tribeName && !tribeNames.some((t) => t.toLowerCase() === tribeName.toLowerCase())) {
      problems.push(`${terms.castaway} "${name}" referenced unknown ${terms.tribe} "${tribeName}" (link dropped)`);
      tribeName = null;
    }
    castaways.push({ name, tribeName, photoFile: c.photoFile ? String(c.photoFile).trim() : null });
  }

  if (castaways.length < 4) problems.push(`only ${castaways.length} ${terms.castaways} extracted -- too few to be a real season`);
  if (castaways.length > 40) problems.push(`${castaways.length} ${terms.castaways} extracted -- more than any real season`);

  // How much of this is actually new is the commissioner's main question, so compute it here rather
  // than making them diff two lists by eye.
  const existing = new Set(state.castaways.map((c) => c.name.trim().toLowerCase()));
  const newCastaways = castaways.filter((c) => !existing.has(c.name.toLowerCase()));

  // Notes vs. refusals: an unbacked grouping that got dropped, and a show with no groupings at all,
  // are both things a commissioner can see and judge for themselves in the review UI. Anything
  // structural -- a missing name, a duplicate, an implausible count -- refuses the run.
  const fatal = problems.filter((p) => !p.includes("(link dropped)") && !p.startsWith("no "));
  return { tribes: tribeNames.map((name) => ({ name })), castaways, newCount: newCastaways.length, problems, fatal };
}

// SEASON-scoped half for the cast: stage what the model extracted into `season_cast` for an admin
// to review and approve (db/migrations/0011). Unlike episodes, this fans out to NOBODY -- a cast is
// a fact about the show, identical for every league playing the season, so it's reviewed once by
// the person who catalogued the season rather than once per commissioner. Sending it to its games (the
// desk's Cast) is what puts castaways into leagues.
//
// Staging is ADDITIVE and never overwrites a row that's already there. That's what makes a re-pull
// safe: an admin who cleared the tribes (so a catching-up league can't see the starting division)
// or corrected a name doesn't lose that work when the connector reads the page again. New people --
// a late replacement, a row the first extraction missed -- are inserted, and their arrival un-
// approves the season, because a cast that changed since it was last looked at needs looking at.
async function stageSeasonCast(pool, ctx, extraction, opts = {}) {
  const { photos = {}, ...cast } = extraction.payload;
  const { terms, season, showSlug } = ctx;
  // Validated against an EMPTY league state: this is the season's cast, not any league's, so the
  // "how many of these are new to you" half of validateCast has nothing to compare against here.
  const checked = validateCast(cast, { castaways: [] }, terms);
  checked.problems.forEach((p) => console.log(`[wiki-sync]   note: ${p}`));
  if (checked.fatal.length) {
    throw new Error(`failed validation, nothing staged:\n    - ${checked.fatal.join("\n    - ")}`);
  }

  // The order an admin reviews in, and the order leagues receive: grouped by starting tribe in the
  // order the wiki's table introduced them, then alphabetically. NOT the table's own row order,
  // which on most season pages is FINISH order -- first boot at the top, winner at the bottom -- and
  // would hand every league the season's placement order in the cast list itself.
  const tribeRank = new Map(checked.tribes.map((t, i) => [t.name.toLowerCase(), i]));
  const ordered = [...checked.castaways].sort((a, b) => {
    const ra = a.tribeName ? tribeRank.get(a.tribeName.toLowerCase()) ?? checked.tribes.length : checked.tribes.length;
    const rb = b.tribeName ? tribeRank.get(b.tribeName.toLowerCase()) ?? checked.tribes.length : checked.tribes.length;
    return ra - rb || a.name.localeCompare(b.name);
  });

  const { rows: seasonRows } = await pool.query(
    `SELECT ss.id FROM show_seasons ss JOIN shows s ON s.id = ss.show_id
      WHERE s.slug = $1 AND ss.season_number = $2`,
    [showSlug, season]
  );
  if (!seasonRows.length) {
    // A league can track a season nobody catalogued (the free-text season field), and the connector
    // will happily read it -- but there's no row to hang a reviewable cast off, so say which one to
    // add rather than failing obscurely.
    throw new Error(
      `${showSlug} season ${season} isn't in the catalog, so there's nowhere to stage its cast. ` +
        `Add the season on the desk first.`
    );
  }
  const seasonId = seasonRows[0].id;

  if (opts.dry) {
    console.log(`[wiki-sync]   --dry: would stage ${ordered.length} ${terms.castaways} for review`);
    return { filed: false, staged: 0, total: ordered.length, summary: `${ordered.length} ${terms.castaways} — dry run, nothing staged` };
  }

  let added = 0;
  for (let i = 0; i < ordered.length; i++) {
    const c = ordered[i];
    // COALESCE, not EXCLUDED: a value already on the row wins, so an admin's correction survives a
    // re-pull -- but a BLANK one gets filled in. That second half is the recovery path for a season
    // whose tribes were wiped by 0011's old "clear all tribes" button, and for a first pull that ran
    // before the wiki listed tribes at all.
    const { rows: upserted } = await pool.query(
      `INSERT INTO season_cast (season_id, name, tribe_name, photo_url, sort_order)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (season_id, lower(name)) WHERE provider_ids IS NULL DO UPDATE
          SET tribe_name = COALESCE(season_cast.tribe_name, EXCLUDED.tribe_name),
              photo_url  = COALESCE(season_cast.photo_url,  EXCLUDED.photo_url)
       RETURNING (xmax = 0) AS inserted`,
      [seasonId, c.name, c.tribeName, normalizePhotoUrl(c.photoFile && photos[c.photoFile]), i]
    );
    if (upserted[0] && upserted[0].inserted) added += 1;
  }
  // Only a change re-opens the review. An unchanged re-pull of an already-approved season leaves it
  // approved, so the nightly job can't quietly withdraw a cast leagues are already playing with.
  if (added) {
    await pool.query("UPDATE show_seasons SET cast_approved_at=NULL, cast_approved_by=NULL, updated_at=now() WHERE id=$1", [seasonId]);
  }
  const { rows: totalRows } = await pool.query("SELECT count(*)::int AS n FROM season_cast WHERE season_id=$1", [seasonId]);
  const total = totalRows[0].n;
  const summary =
    `${total} ${terms.castaways} staged for review` +
    (added ? ` (${added} new — needs sending to its games from the desk's Cast)` : " (nothing new; approval unchanged)");
  console.log(`[wiki-sync]   ${summary}`);
  return { filed: added > 0, staged: added, total, seasonId, summary };
}

module.exports = {
  stageSeasonCast,
  plural,
  singular,
  termsFor,
  validateCast,
  normalizePhotoUrl,
};
