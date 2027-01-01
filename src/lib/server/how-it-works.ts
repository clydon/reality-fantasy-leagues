import { listed } from "@/lib/game/list-order";
import StateLogic from "@/lib/game/state-logic.js";
import { formatForRulebook } from "@/lib/game/formats/index.js";
import { rulebookFor } from "@/lib/game/formats/blocks/index.js";
import { howItWorks, type HowItWorks } from "@/lib/game/formats/rulebook-describe.js";
import type { RulebookUpdate } from "@/lib/game/formats/rulebook-describe";
import type { GameFormat } from "@/lib/game/formats/index";
import type { RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { publicMediaSrc } from "@/lib/game/selectors";
import { showWords } from "@/lib/game/show-words";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import { inForceEdits, knownPhaseStarts, lineage, rulebookForLeague, seasonRulebook, type Rulebook } from "@db/rulebooks.js";
import { resolveFormat } from "@db/show-formats.js";
import { toldAt } from "@/lib/game/formats/told.js";
import { meansFor } from "@/lib/game/told-means";
import type { SessionUser } from "./auth-helpers";
import { fillPeople, pool, HttpError } from "./db";
import { EVERYTHING, seenThrough } from "./guard";
import { readStates } from "./league-states";
import { checkState, type CheckState } from "./rulebook-checks";
import { seasonCastRows } from "./season-cast";
import { toCome } from "./came-in";
import { games, seasonHeaders } from "./show-space";
import { shared } from "./ask";
import { copyState } from "@/lib/game/copy-state.js";

// How it works for a season (docs/PLAN-new-design.md step 1; GET /api/seasons/[id]/how-it-works), for everyone,
// playing or not: R1's view model (formats/rulebook-describe.js) on the rulebook the couch's games here play by, else
// the season's own, else its show's format. Spoiler-safe through guard.ts: `seen` is the reader's mark, so a phase
// they haven't reached shows only its condition and a later update isn't there at all, nor counted (docs/SHOW-GAPS.md row 26); the format a game plays
// by is read from their own copy of the league (GhostLogic.viewFor), which leaves out a rule change from an episode
// they haven't seen. "Who's playing" is the season's faces, in the groups they started in. A rulebook the desk edited
// (step 6b part 2) reads as it stood at the reader's episode: a change from a later one, and
// what it added (a new twist), isn't on the page yet, and nothing says there's one to come.

export interface HowItWorksPage {
  how: HowItWorks;
  cast: { name: string; photo: string | null; colour: string | null }[];
  /** A rulebook someone made (step 10 part 3): whether your couch can say it looks right, or has. */
  check: CheckState;
}

export async function seasonHowItWorks(user: SessionUser, seasonId: string, couchId: string | null): Promise<HowItWorksPage> {
  const [headers, seen, [here, states]] = await Promise.all([
    seasonHeaders([seasonId]),
    seenThrough(user.id, seasonId),
    games(user.id, couchId ? { couchIds: [couchId], seasonId } : { mine: true, seasonId }).then(async (l) => [l, await readStates(l.map((g) => g.leagueId))] as const),
  ]);
  const header = headers.get(seasonId);
  if (!header) throw new HttpError(404, "Season not found");
  const mark = seen === EVERYTHING ? null : seen;

  // The game whose rules it tells: one you play before one you don't, a Weekly Lineup first (its points are the
  // ones What scores lists; the others don't score by moments).
  // Step R1: a game that scores by moments (its spec's score.by), never a type compared by name.
  const byMoments = new Set(here.filter((g) => { const s = states.get(g.leagueId); return !!s && StateLogic.piecesOf(s).scores === "moments"; }).map((g) => g.leagueId));
  const moments = (g: (typeof here)[number]) => byMoments.has(g.leagueId);
  const rank = (g: (typeof here)[number]) => (g.yourRole ? 0 : 2) + (moments(g) ? 0 : 1);
  const game = [...here].sort((a, b) => rank(a) - rank(b))[0] ?? null;
  const read = game ? states.get(game.leagueId) : undefined;
  const state = read && copyState(read);

  let format: GameFormat;
  let row: Rulebook | null;
  let cast: HowItWorksPage["cast"];
  let points: Record<string, number> | undefined;
  let ownership: "exclusive" | "shared" | undefined;
  const updates: RulebookUpdate[] = [];
  if (game && state) {
    // A game stored without its people (a Pick'em: db.ts fillPeople) is given its season's, for the cast below.
    const [{ rows }, book] = await Promise.all([
      pool.query("SELECT player_id FROM league_memberships WHERE league_id = $1 AND user_id = $2", [game.leagueId, user.id]),
      rulebookForLeague(shared, { leagueId: game.leagueId, settings: state.settings, season: seasonId }),
      fillPeople(pool, state),
    ]);
    const view = StateLogic.GhostLogic.viewFor(state, rows[0]?.player_id ?? null, mark);
    format = StateLogic.formatOf(view);
    row = book;
    const tribes = new Map((view.tribes || []).map((t) => [t.id, t.color]));
    cast = listed(view).map((c) => ({ name: c.name, photo: publicMediaSrc(c.photoUrl), colour: tribes.get(c.startTribeId || c.tribeId) ?? null }));
    if (moments(game)) points = state.settings.eventPoints;
    ownership = state.settings.ownershipMode;
    // A game that starts when a phase does (step A3 of docs/PLAN-start-a-game-gpt.md) says which; while it waits, the rules are
    // in force from the premiere and the game from that phase.
    const start = StateLogic.startEpisode(state);
    const phaseId = StateLogic.startPhase(state);
    const phase = phaseId ? (((row?.blocks as RulebookBlocks | undefined)?.season?.phases ?? []).find((p) => p.id === phaseId)?.name ?? phaseId) : null;
    const when = phase ? (start === null ? ` The game starts when ${phase} starts.` : ` The game starts with ${phase}.`) : "";
    updates.push({ episode: start ?? 1, kind: "start", detail: `Plays by the ${format.name.replace(/^The /, "")} rulebook.${when}` });
    // A game over a span (docs/PLAN-sports-data.md step 6) says where it ends too.
    const end = StateLogic.endEpisode(state);
    if (end !== null) updates.push({ episode: end, kind: "end", detail: "Nothing after it scores." });
    // Every change the game adopted, from the full state: one from an episode they haven't seen isn't told, nor counted.
    for (const c of state.settings.adoptedRuleChanges ?? []) updates.push({ episode: c.effectiveEpisode, kind: "showChanged", detail: c.summary ?? "" });
  } else {
    row = await seasonRulebook(shared, seasonId);
    const { rows } = await pool.query("SELECT s.format FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]);
    format = row?.compiled ? formatForRulebook(toldAt(row.compiled, seen), row.reader) : await resolveFormat(pool, rows[0]?.format ?? null);
    // The season's cast without groups: a season's tribes can be held back until an episode shows them.
    // (Nor anybody they haven't got to: came-in.ts.)
    const all = (await seasonCastRows(seasonId)).map((c) => ({ ...c, from: c.shownFrom }));
    const later = new Set(toCome(all, seen));
    cast = all.filter((c) => !later.has(c)).map((c) => ({ name: c.name, photo: publicMediaSrc(c.photoUrl), colour: null }));
    updates.push({ episode: 1, kind: "start", detail: `Plays by the ${format.name.replace(/^The /, "")} rulebook.` });
  }

  // A game still on its show's format (its season's leagues don't play by rulebooks yet) is told the format it plays.
  const plays = !(game && state) || !!state.settings.rulebook || row?.compiledSource === "legacy";
  // Side by side: the rulebook's changes in force, where it came from and who plays by it, and who made it.
  const [edits, line, by] = await Promise.all([
    row && plays ? inForceEdits(pool, row.id) : [],
    row ? lineage(shared, row.id) : null,
    row?.provenance?.from === "made" ? pool.query(`SELECT COALESCE(username, name) AS who FROM "user" WHERE id = $1`, [row.createdBy]).then((r) => r.rows) : [],
  ]);
  for (const e of edits)
    updates.push({
      episode: e.fromEpisode,
      kind: "showChanged",
      detail: e.summary ?? "",
      // What it means for the game this page is about, and that it's news to anybody further back.
      ...((note) => (note ? { note } : {}))(game && state && (seen === EVERYTHING || e.fromEpisode <= seen) ? meansFor(state, game.name, row!.compiled, e) : null),
    });
  const book = row?.blocks && plays ? { blocks: blocksAt(row.blocks, edits, mark ?? Infinity), aliases: row.aliases } : rulebookFor(format.id, format.data);
  const known = new Set((book.blocks.season?.phases ?? []).map((p) => p.id));
  const phaseStarts = row && Object.keys(row.phaseStarts || {}).length ? Object.fromEntries(Object.entries(row.phaseStarts).filter(([id]) => known.has(id))) : await knownPhaseStarts(pool, seasonId, book.blocks);
  // A rulebook someone made with Make it a game (step 10 part 2a) says so, and that it's new until another couch checks it
  // (step 10 part 3: Looks right to us), unless the desk made it or took it over.
  let made: string | null = null;
  // (An award show's rules are written here, asked of nobody: nothing to say about who made them.)
  const ours = !!row?.provenance?.awards;
  if (row?.provenance?.from === "made" && !ours) {
    const { rows: parent } = row.provenance.via === "template" && row.parentId ? await pool.query("SELECT name FROM rulebooks WHERE id::text = $1", [row.parentId]) : { rows: [] };
    const how = row.provenance.via === "template" ? `Made from the ${parent[0]?.name ?? "library"} rulebook` : "Made with ChatGPT";
    const state = row.reviewStatus === "unreviewed" ? " · new until another couch checks it" : row.reviewStatus === "checked" ? " · checked by another couch" : "";
    // The desk's own (made by a site admin, checked as it was made) names nobody.
    const desk = !!row.approvedBy && row.approvedBy === row.createdBy;
    made = `${how}${by[0]?.who && !desk ? ` by ${by[0].who}` : ""}${state}`;
  }
  const seasonBook = row?.ownerKind === "season" ? row : await seasonRulebook(shared, seasonId);
  // One word for an episode (docs/BACKLOG.md item 10): the show's (episode_term), as Start a game, the hub and Game settings say
  // it, wherever the rulebook would say its own ("Ends with Game 6", "Each game").
  const words = showWords(header.show.terms);
  const said = { ...book.blocks, parts: { ...book.blocks.parts, singular: words.episode.toLowerCase(), plural: words.episodes.toLowerCase() } };
  const how = howItWorks(said, {
    compiled: format.data,
    aliases: book.aliases,
    points,
    ownership,
    seen,
    episodeCount: header.episodeCount,
    phaseStarts,
    castCount: cast.length || undefined,
    updates,
    awards: header.show.kind === "awards",
    lineage: made ?? (row && !ours ? `${row.name}${line && line.following > 1 ? ` · ${line.following} games play by it` : ""}` : null),
  });
  return { how, cast, check: await checkState(user.id, seasonBook, couchId) };
}
