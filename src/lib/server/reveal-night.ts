import StateLogic from "@/lib/game/state-logic.js";
import { faceIn, type RevealFace } from "@/lib/game/episode-view";
import { rankedBy } from "@/lib/game/night-board";
import { goingHomeEachEpisode } from "@/lib/game/formats/rulebook-fits.js";
import { partRules } from "@/lib/game/part-rules";
import { partName } from "@/lib/game/part-words";
import { meansFor } from "@/lib/game/told-means";
import { inForceEdits, seasonRulebook } from "@db/rulebooks.js";
import { shared } from "./ask";
import { readStates } from "./league-states";
import { games } from "./show-space";
import type { SessionUser } from "./auth-helpers";
import { seasonFactsFor, seasonTurns, type SeasonFactsFor } from "./season-stats";

// What an episode's reveal tells of the show itself, the same for whoever plays and whoever only watches, on any kind of show (docs/design-round/
// every-show.md, 5 and 9): who led whatever puts everybody in order that night (the judges' scores, the order in at a Pit Stop), a stage of the season
// that begins with it, and whether nobody leaving is news here. Read at your own mark, as every other fact of the season is (season-stats.ts).

/** Whoever led a part that puts everybody in order: third or better, the best first. Never the rest of it, since who's last is who's going home. */
export interface RevealBoard {
  label: string;
  kind: "score" | "order";
  top: { face: RevealFace; n: number; place: number }[];
}
export interface RevealNight {
  boards?: RevealBoard[];
  /** A stage of the season that begins with this episode: its name, the rulebook's sentence, and who's with whom from it on. */
  began?: { name: string; about: string | null; groups: { name: string; colour: string | null; people: RevealFace[] }[] };
  /** What the show sprang on everybody in this episode (docs/SHOW-GAPS.md row 26): what changed, and what it means for each game of yours it touches. */
  sprung?: { says: string; means: { game: string; line: string }[] };
  /** Somebody goes home most weeks, so a night nobody did is news. */
  leaves: boolean;
}

/** As many as share a slide: three, and whoever's level with them. */
const TOP = 4;

export async function revealNight(user: SessionUser, seasonId: string, couchId: string | null, n: number, at?: SeasonFactsFor): Promise<RevealNight> {
  const f = at ?? (await seasonFactsFor(user, seasonId, couchId));
  const turn = (await seasonTurns(seasonId, f)).find((t) => t.stage && t.from === n);
  const faceOf = (name: string) => ((c) => (c ? [faceIn(f.facts, c, n)] : []))(StateLogic.Core.findCastawayByName(f.facts, name).castaway);
  const here = f.decided.filter((d) => d.episode_number === n);
  const did = here.filter((d) => d.kind === "event").map((d) => ({ name: d.applied?.castawayName || d.castaway_name, type: d.applied?.eventType || d.event_type || "", n: d.units == null ? null : Number(d.units) }));
  const rules = partRules(f.book.blocks, f.book.aliases);
  // (Their group beside them only while there are several: "The Final · 1st" of a day of it reads as having won it.)
  const groupsNow = new Set(f.facts.castaways.filter((c) => c.status !== "eliminated").map((c) => faceIn(f.facts, c, n).tribe?.name ?? null));
  const ledBy = (name: string) => faceOf(name).map((face) => (groupsNow.size > 1 ? face : { ...face, tribe: null }));
  const boards = (f.book.blocks.segments ?? []).flatMap((s): RevealBoard[] => {
    const rows = rules[s.id]?.board && rankedBy(rules[s.id].board!, did);
    const top = (rows || []).filter((r) => r.place <= 3).slice(0, TOP).flatMap((r) => ledBy(r.name).map((face) => ({ face, n: r.n, place: r.place })));
    return top.length ? [{ label: partName(s.name), kind: rules[s.id].board!.kind, top }] : [];
  });
  const groups = new Map<string, RevealFace[]>();
  if (turn) for (const d of here) if (d.kind === "group" && d.method) groups.set(d.method, [...(groups.get(d.method) ?? []), ...faceOf(d.castaway_name)]);
  const told = f.facts.episodes.filter((e) => e.number <= n && StateLogic.episodeHasResults(e));
  const sprung = await sprungIn(user, seasonId, couchId, n);
  return {
    ...(sprung ? { sprung } : {}),
    ...(boards.length ? { boards } : {}),
    ...(turn ? { began: { name: turn.label, about: turn.about ?? null, groups: [...groups].map(([name, people]) => ({ name, colour: f.colours[name.toLowerCase()] ?? null, people })) } } : {}),
    // (Nobody's sent home from a story, and with nothing told yet there's nothing to go by.)
    leaves: !(f.book.blocks.kind === "series" && f.book.blocks.start === "scripted") && (goingHomeEachEpisode(f.book.blocks) || (told.length > 0 && told.filter((e) => (e.events ?? []).length).length * 2 >= told.length)),
  };
}

/** What the show sprang in episode n, told with it, and what it means for each game this person plays there; null on nearly every night. */
async function sprungIn(user: SessionUser, seasonId: string, couchId: string | null, n: number): Promise<RevealNight["sprung"] | null> {
  const row = await seasonRulebook(shared, seasonId);
  if (!(row?.compiled as { told?: { from: number }[] } | null | undefined)?.told?.some((t) => t.from === n)) return null;
  const edits = (await inForceEdits(shared as never, row!.id)).filter((e) => e.fromEpisode === n && e.summary);
  if (!edits.length) return null;
  const here = (await games(user.id, couchId ? { couchIds: [couchId], seasonId } : { mine: true, seasonId })).filter((g) => g.yourRole);
  const states = await readStates(here.map((g) => g.leagueId));
  const means = here.flatMap((g) => {
    const s = states.get(g.leagueId);
    const lines = s ? edits.flatMap((e) => meansFor(s, null, s.settings.rulebook?.data ?? row!.compiled, e) ?? []) : [];
    return lines.length ? [{ game: g.name, line: lines.join(" ") }] : [];
  });
  return { says: edits.map((e) => e.summary).join(". "), means };
}
