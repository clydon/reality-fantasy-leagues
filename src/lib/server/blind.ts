import { fairMoments } from "@/lib/game/calls";
import { blindOf, type Blind, type BlindPast } from "@/lib/game/blind";
import { momentsFor, type Moment } from "@/lib/game/formats/rulebook-moments.js";
import { randomFrom } from "@/lib/game/seeded";
import { seasonBook } from "./calls";
import { pool } from "./db";
import { eventOf, pastThrough } from "./story-past";

// What a writer that mustn't know how a season went is told of it (BACKLOG 1096): our own record as far as an episode, by the one way there is to that (story-past.ts pastThrough), with every name in it
// changed (game/blind.ts). It's for whatever an AI still writes about a season once it could have read the whole of it: a season's own bingo squares and its made-for games, as somebody who's seen none of it
// (`through` 0), and trivia on an episode with later ones out. No season's named to it, and it's asked not to search.

export interface BlindSeason extends Blind {
  /** The show's name, where that says nothing of which season it is; null where it's had only the one. */
  show: string | null;
  /** What it's about, in the names given. */
  premise: string | null;
  /** What our games score already, of what there's no harm in telling: what's in every episode by the rules, or has come up. */
  avoid: string[];
}

export async function blindThrough(seasonId: string, through: number): Promise<BlindSeason> {
  const [past, book, { rows: [s] }] = await Promise.all([
    pastThrough(seasonId, through),
    seasonBook(seasonId, through),
    pool.query<{ name: string; others: boolean }>("SELECT s.name, ss.season_number > 1 OR EXISTS (SELECT 1 FROM show_seasons o WHERE o.show_id = s.id AND o.id <> ss.id) AS others FROM show_seasons ss JOIN shows s ON s.id = ss.show_id WHERE ss.id = $1", [seasonId]),
  ]);
  let moments: Moment[] = [];
  try {
    moments = momentsFor(book.blocks);
  } catch {
    /* rules nothing can be read from */
  }
  const label = new Map(moments.map((m) => [eventOf(book, m), m.label.replace(/[.\s]+$/, "")]));
  const been = new Set(past.nights.flatMap((x) => x.did.map((d) => d.id)));
  const has = (segment: string) => moments.some((m) => m.from.segment === segment && been.has(eventOf(book, m)));
  const record: BlindPast = {
    story: past.story,
    people: past.people.map((c) => ({ name: c.name, goesBy: c.goesBy, called: c.called, gone: c.gone })),
    groups: [...new Set(past.people.map((c) => c.team).filter((t): t is string => !!t))].sort(),
    parts: past.story ? [] : (book.blocks.segments ?? []).map((x) => ({ name: x.name, by: x.decidedBy ?? null, every: x.often === "everyEpisode", seen: x.often === "everyEpisode" || has(x.id) })),
    nights: past.nights.map((x) => ({ n: x.n, words: x.words, did: x.did.flatMap((d) => ((l) => (l ? [{ label: l, who: d.who }] : []))(d.id === "out" ? "Went home" : label.get(d.id))) })),
  };
  const b = blindOf(record, through, randomFrom(`blind|${seasonId}|${through}`));
  const premise = typeof book.blocks.premise === "string" ? b.change(book.blocks.premise) : null;
  const avoid = fairMoments(book, 40, { been, asked: [] }).map((m) => b.label(m.label.replace(/[.\s]+$/, ""))).filter((x): x is string => !!x);
  return { ...b, show: s?.others ? s.name.replace(/\s*\([^)]*\)\s*$/, "") : null, premise, avoid: [...new Set(avoid)] };
}
