import { secretOf, type CallBook } from "@/lib/game/calls";
import { calledOf } from "@/lib/game/cast-name.js";
import { doesWhat, isSmallPrint } from "@/lib/game/does-what";
import { goingHomeEachEpisode } from "@/lib/game/formats/rulebook-fits.js";
import { hasArrivals } from "@/lib/game/formats/rulebook-roster.js";
import { momentsFor, type Moment } from "@/lib/game/formats/rulebook-moments.js";
import { castProperties, withGender } from "@/lib/game/formats/rulebook-schema.js";
import { isStory } from "@/lib/game/formats/story-moments.js";
import { asShown, namesIn, plainRecap } from "@/lib/game/recap-text";
import { isReturn } from "@/lib/game/stints.js";
import type { Past, Target } from "@/lib/game/story-shapes";
import { everyNamed } from "@/lib/game/story-told";
import { seasonBook } from "./calls";
import { pool } from "./db";

// What an episode's questions go by (docs/PLAN-story-games.md, "On every show"; the user, 2026-12-26: "the decision has no influence on episodes later than 3"): our own record of the season as far as the
// episode before, and nothing else. This is the only way to it. It takes the episode it stops at, every read below stops there, and it hands back only that: a later episode, a later result, or somebody
// who only turns up later changes nothing in it (scripts/dev-test/check-story-past.js puts all three in and compares). What a question came out as is never read here either: the answers are another
// job's (story-record.ts, story.ts), and nothing it finds comes back.

/** What a moment's called in our results, by its rulebook's own id for it. */
export const eventOf = (book: CallBook, m: Pick<Moment, "id">): string => book.aliases?.events?.[m.id] ?? m.id;
const momentsOf = (book: CallBook): Moment[] => {
  try {
    return momentsFor(book.blocks);
  } catch {
    return [];
  }
};
/** What's always "the" one, however it's written: the Daily Challenge, the Veto Ceremony. (Tribal Council and Exile are nowhere but themselves.) */
const KIND = /\b(?:challenge|competition|contest|ceremony|race|round|trial|mission|task|duel|battle|game|table|vote|arena)$/i;
/** Whether a part of the show is said with "the" before it, as its own rules say it ("at the Round Table", "at Tribal Council"). */
const withThe = (book: CallBook, name: string) => (new RegExp(`\\bthe ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(JSON.stringify([book.blocks.premise, book.blocks.season, book.blocks.segments, book.blocks.waysOut])) || !/^(?:\p{Lu}\S*)(?: \p{Lu}\S*)*$/u.test(name) || KIND.test(name) ? `the ${name}` : name);
/**
 * Being in something only some people are in, which no rulebook has as a moment of its own: a duel's two, whoever got votes. Whoever came out of it, by its own moments, and whoever went home by it. It's
 * what's asked of a duel ("Who ends up in the Gulag?") beside who wins it, and it takes for granted nobody's in it.
 */
export function insOf(book: CallBook): { id: string; segment: string; does: string; events: Set<string>; exits: Set<string> }[] {
  const all = momentsOf(book);
  return (book.blocks.segments ?? []).flatMap((s) => {
    const vote = s.decidedBy === "vote" && s.voters !== "viewers";
    if (!(vote || (s.decidedBy === "headToHead" && s.takesPart !== "everyone"))) return [];
    const events = new Set(all.filter((m) => m.from.segment === s.id && !m.from.custom && (vote ? m.tags?.includes("danger") && m.tags?.includes("safety") : /^won\b/i.test(m.label))).map((m) => eventOf(book, m)));
    const exits = new Set((book.blocks.waysOut ?? []).filter((w) => w.means === "out" && !!w.cause && typeof w.cause === "object" && (w.cause as { segment?: string }).segment === s.id).map((w) => book.aliases?.exits?.[w.id] ?? w.name));
    if (!events.size || !exits.size) return [];
    // ("The Gulag", "the Lip Sync for Your Life"; and Exile and Purgatory, that are nowhere but themselves.)
    const name = s.name.replace(/^The /, "the ");
    return [{ id: `in:${s.id}`, segment: s.id, does: `${vote ? "get votes at" : "end up in"} ${/^the /.test(name) ? name : withThe(book, name)}`, events, exits }];
  });
}

/** What comes round on the show, by its rules and in their order: whatever anybody's asked about. */
function targetsOf(book: CallBook): Target[] {
  const { blocks } = book;
  const secret = secretOf(blocks);
  const all = momentsOf(book).filter((m) => !m.auto && !m.from.wayOut && !m.from.finale && m.answeredBy !== "league" && m.reliability !== "patchy" && m.ask && (m.ask.type === "answer" || m.ask.type === "integer") && !secret(m));
  const team = blocks.cast?.groups?.singular?.toLowerCase() ?? null;
  const out: Target[] = [];
  if ((blocks.waysOut ?? []).some((w) => w.means === "out")) out.push({ id: "out", does: "go home", kind: "out", every: goingHomeEachEpisode(blocks) });
  const used = new Set<string>();
  const size = (m: Moment) => Math.abs(Number(m.defaultPoints) || 0);
  const ins = insOf(book);
  for (const s of blocks.segments ?? []) {
    const every = s.often === "everyEpisode";
    const mine = all.filter((m) => m.from.segment === s.id && !m.from.custom);
    const won = mine.find((m) => /^(?:won|first)\b/i.test(m.label));
    const theirs = team ? mine.find((m) => m.label.toLowerCase().startsWith(`${team} won`)) : undefined;
    // ("Won the Exile" is Exile, to anybody.)
    const does = won && (doesWhat(won.label)?.replace(new RegExp(` (?:the )?${s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`), ` ${/^the /i.test(s.name) ? s.name.replace(/^The /, "the ") : withThe(book, s.name)}`) ?? null);
    if (won && does) {
      used.add(won.id);
      if (theirs) used.add(theirs.id);
      out.push({ id: eventOf(book, won), ...(theirs ? { teamId: eventOf(book, theirs) } : {}), does, kind: "contest", every, size: size(won) });
    }
    const being = ins.find((x) => x.segment === s.id);
    if (being) out.push({ id: being.id, does: being.does, kind: "in", every });
    // Somebody's put at risk in it: a choosing, or a vote for that alone.
    const risk = being ? undefined : mine.find((m) => m.tags?.includes("danger") && !m.tags.includes("safety") && !/ survived$/i.test(m.label));
    const ends = risk && doesWhat(risk.label);
    if (risk && ends) {
      used.add(risk.id);
      out.push({ id: eventOf(book, risk), does: ends, kind: "in", every, size: size(risk) });
    }
  }
  for (const m of all) {
    const does = doesWhat(m.label);
    // ("Vote against the majority" is whether they all vote the same way, which anybody'd wonder. The rest of the small print's no question.)
    if (does && !used.has(m.id) && !/^(?:win|come|end up)\b| and stay$/i.test(does) && (/^vote against the majority$/i.test(does) || !isSmallPrint(does)) && !(team && m.label.toLowerCase().startsWith(`${team} `))) out.push({ id: eventOf(book, m), does, kind: "event", every: false, size: size(m) });
  }
  return out;
}

/** A season as our record has it through an episode, the last anybody the questions are for has seen. */
export async function pastThrough(seasonId: string, through: number): Promise<Past> {
  const [book, { rows: cast }, { rows: written }, { rows: results }, { rows: whole }, { rows: toCome }] = await Promise.all([
    seasonBook(seasonId, through),
    pool.query<{ id: string; name: string; goesBy: string | null; tribe: string | null; props: Record<string, unknown> | null }>(
      `SELECT id, name, goes_by AS "goesBy", tribe_name AS tribe, props FROM season_cast WHERE season_id = $1 AND (shown_from IS NULL OR shown_from <= greatest($2, 1)) ORDER BY sort_order, lower(name)`,
      [seasonId, through]
    ),
    pool.query<{ n: number; summary: string | null }>("SELECT number AS n, summary FROM season_episodes WHERE season_id = $1 AND number <= $2 ORDER BY number", [seasonId, through]),
    pool.query<{ n: number; kind: string; name: string; method: string; event: string; units: string | null }>(
      `SELECT episode_number AS n, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method, '') AS method, COALESCE(applied->>'eventType', event_type, '') AS event, units
         FROM season_decisions WHERE season_id = $1 AND episode_number <= $2 AND status = 'accepted' AND kind IN ('elimination', 'event', 'group') ORDER BY episode_number, castaway_name, id`,
      [seasonId, through]
    ),
    // (An episode nothing happened in is one all the same: whoever answered for the whole of it, or said nobody went home.)
    pool.query<{ n: number }>(
      `SELECT DISTINCT r.episode_number AS n FROM episode_research r JOIN show_seasons ss ON ss.show_id = r.show_id AND ss.season_number = r.season_number
        WHERE ss.id = $1 AND r.episode_number <= $2 AND r.source <> 'combined' AND r.withdrawn_at IS NULL AND r.covers IS NOT NULL AND NOT (r.covers ? 'only') AND jsonb_typeof(r.covers->'kinds') = 'null'
       UNION SELECT DISTINCT episode_number FROM season_decisions WHERE season_id = $1 AND episode_number <= $2 AND status = 'accepted' AND kind = 'noexit'`,
      [seasonId, through]
    ),
    // THE ONE READ THAT LOOKS FURTHER, and only to leave somebody out: whoever our research says hadn't come in yet. A season's cast has them from the start, and a face on the wall nobody's met is a
    // spoiler. With them left out it's as it would be had nobody ever heard of them, which the check holds it to.
    pool.query<{ name: string }>(
      `SELECT DISTINCT lower(x->>'name') AS name FROM episode_research r JOIN show_seasons ss ON ss.show_id = r.show_id AND ss.season_number = r.season_number,
              jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'formatState'->'newcomers') = 'array' THEN r.payload->'formatState'->'newcomers' ELSE '[]' END) x
        WHERE ss.id = $1 AND r.episode_number > greatest($2, 1) AND r.withdrawn_at IS NULL`,
      [seasonId, through]
    ),
  ]);
  const story = isStory(book.blocks);
  const wins = new Set((book.blocks.waysOut ?? []).filter((w) => w.means === "winner").map((w) => book.aliases?.exits?.[w.id] ?? w.name));
  const targets = story ? [] : targetsOf(book);
  const asked = new Set(targets.flatMap((t) => [t.id, t.teamId ?? t.id]));
  const ins = story ? [] : insOf(book);
  const nights = new Map<number, Past["nights"][number]>();
  const night = (n: number) => nights.get(n) ?? nights.set(n, { n, words: null, whole: false, did: [] }).get(n)!;
  const did = (n: number, id: string, who: string) => {
    const at = night(n);
    const d = at.did.find((x) => x.id === id) ?? at.did[at.did.push({ id, who: [] }) - 1];
    if (!d.who.includes(who)) d.who.push(who);
  };
  for (const e of written) if (e.summary) night(e.n).words = asShown(plainRecap(e.summary), null);
  for (const e of whole) night(e.n).whole = true;
  const gone = new Set<string>();
  const returns = (r: (typeof results)[number]) => r.kind === "event" && isReturn(r.event);
  // (An episode's returns stand after its exits: somebody who comes back is in it.)
  for (const r of [...results].sort((a, b) => a.n - b.n || Number(returns(a)) - Number(returns(b)))) {
    if (returns(r)) gone.delete(r.name);
    else if (r.kind === "elimination") {
      if (wins.has(r.method)) continue;
      gone.add(r.name);
      if (!story) did(r.n, "out", r.name);
      for (const x of ins) if (x.exits.has(r.method)) did(r.n, x.id, r.name);
    } else if (r.kind === "event" && (r.units === null || Number(r.units) > 0)) {
      if (asked.has(r.event)) did(r.n, r.event, r.name);
      for (const x of ins) if (x.events.has(r.event)) did(r.n, x.id, r.name);
    }
  }
  // Everybody who's in it as of then. Where its rules have new people come in, or it's a story, only who's been met: anybody else is somebody who's still to come.
  const known = namesIn(written.flatMap((e) => (e.summary ? [e.summary] : [])));
  const later = new Set(toCome.map((r) => r.name));
  const met = new Set(!story && !hasArrivals(book.blocks) ? cast.map((c) => c.name).filter((n) => !later.has(n.toLowerCase())) : [...results.map((r) => r.name), ...[...nights.values()].flatMap((x) => (x.words ? everyNamed(x.words, cast, known).map((i) => cast[i].name) : []))]);
  // The team each is on by then: where they were last moved, else where they began.
  const moved = new Map(results.filter((r) => r.kind === "group" && r.method).map((r) => [r.name, r.method]));
  const sorts = withGender(castProperties(book.blocks)).flatMap((p) => {
    // (Two kinds of person, for good: a woman or a man, a rookie or a veteran. Never "a Deck".)
    const values = (p.changes ?? "never") === "never" && !p.of ? (p.values ?? []).filter((v) => v !== "Nonbinary") : [];
    return values.length === 2 && values.every((v) => p.plurals?.[v] || /(?:er|ran|ie|or|ist|ion|ant)$/i.test(v)) ? [{ key: p.key, values: [...values].sort().reverse().map((v) => ({ value: v, noun: v.toLowerCase() })) }] : [];
  });
  return {
    story, goes: goingHomeEachEpisode(book.blocks), sorts, targets, teamWord: book.blocks.cast?.groups?.singular?.toLowerCase() ?? null,
    people: cast
      .filter((c) => met.has(c.name))
      .map((c) => ({
        id: c.id, name: c.name, goesBy: c.goesBy, called: calledOf({ name: c.name, goesBy: c.goesBy }), gone: gone.has(c.name), team: moved.get(c.name) ?? c.tribe,
        props: Object.fromEntries(Object.entries(c.props ?? {}).filter((x): x is [string, string] => typeof x[1] === "string")),
      })),
    nights: [...nights.values()].sort((a, b) => a.n - b.n),
  };
}
