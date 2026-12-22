import { INJURY_CODES, ruledOut, type GameInjury } from "./live-status";
import { surname } from "./matchup-game";
import type { MatchupPlayer, MatchupRosterPlayer } from "./pick-matchup";
import type { Sport, TeamUnit } from "./sport";

// Who plays for a team in one game, as its Players sheet lists them (the user, 2026-12-21: "players out should go to the bottom. Not sure if
// we can determine the starters of the game but that would be the best order. Probably split out offense defense"): each of the sport's
// units (football's offense, defense and special teams; else the whole team as one), who starts first in the sport's own order, then the
// bench, then who's out. The sport says its units, their places and where who starts comes from (sport.ts SheetShape); nothing here is one's.
//
// Who starts: whoever the game's own list says did, once it's out ("Starters": the provider's, around kickoff, or the box score of a sport
// whose box says so). Before it, the first on the depth chart at each place who isn't ruled out, the next one up where he is ("Expected to
// start"). With neither, everyone by position, as the sheet always was, who's out last. Never someone ruled out among them.
//
// Who's out: live-status.ts ruledOut, of the game's own injury report where it has them (it lists a few a team), else of the newer of what
// their roster and the depth chart say. What counts is when it was said: ESPN's report on an old game is today's, and within two days of
// 2026's Week 15 ten who had started were ruled out of their next game, and some sixty who had sat were noted again. So someone ruled out
// going in is out, and someone ruled out since is out of this game only if its list hasn't got them or, once it's over, says they never
// got in (while it's on, they may yet: a back-up hurt in it is on the bench, his status its own news).
//
// A status said since the game began is marked (`since`: it's of the game, and whoever its score is held from isn't told); one from the
// next day on is about the next game, and isn't shown on this one. Pure; the server's read gives it the facts
// (src/lib/server/sports/pick-matchup.ts). Tests: tests/sports-players-sheet.test.js.

/** Someone on a game's own list: the provider's (types.ts gameList) or its box score's (TeamSport.listed). */
export interface ListedPlayer {
  id: string;
  name: string;
  /** Their last name as the list gives it, for their surname (matchup-game.ts surname); absent when it gives none. */
  last?: string;
  /** The sport's key for it ("OT"), when the list says. */
  position: string | null;
  jersey: string | null;
  photo: string | null;
  started: boolean;
  /** They never got in: not in uniform, or a back-up who wasn't needed. */
  sat: boolean;
  /** Baseball's: a starter's place in the batting order and where they started ("CF"); and the starting pitcher. */
  order?: number;
  at?: string;
  opens?: true;
}

type Person = MatchupRosterPlayer;
type Note = NonNullable<Person["injury"]>;

/** A place on a team's depth chart ("LT", "KR"), its people first to last, each with what it says of their health. */
export interface DepthSpot {
  at: string;
  people: { id: string; injury: Note | null }[];
}

export interface SheetFacts {
  /** The team's roster now, each with their injury as it says. */
  roster: Person[];
  /** Its depth chart now; null for none read. */
  depth: DepthSpot[] | null;
  /** The game's own list; null (or nobody started on it) before it's out. */
  list: ListedPlayer[] | null;
  /** The game's injury report (live-status.ts readInjuries). */
  report: GameInjury[];
  /** When the game starts (ms); null when nobody has said. */
  start: number | null;
  /** It's over: its list is the last word on who got in, and without one nobody can say who started, nor is anyone expected to. */
  over?: boolean;
}

/** Someone's line: who (one of the side's `roster`), and where they play in this game when their own position doesn't say it ("LT"). */
export interface SheetRow {
  id: string;
  as?: string;
}
export interface SheetGroup {
  key: string;
  label: string;
  rows: SheetRow[];
}
export interface SheetUnit {
  key: string;
  label: string;
  groups: SheetGroup[];
}
export interface PlayersSheet {
  /** The sport's units with anyone in them, in order: with more than one, a switch chooses between them. */
  units: SheetUnit[];
  /** How many started, by the game's own list; null before it's out, or where nobody says. */
  starters: number | null;
  /** How many are out of this game. */
  out: number;
}

/** What's said this long after a game began is about the next one: hurt in a game is said within about three hours of its start, the next
 *  one's report from about fifteen (every note of 2026's Week 15). */
const NEXT_GAME_MS = 12 * 60 * 60_000;
/** Below everyone a depth chart has at a place. */
const UNCHARTED = 99;

/** Where someone stands in a unit: the place, how far down its depth chart, and which of the places called that (three are "WR"). */
type Stand = [place: number, deep: number, spot: number];
const before = (a: Stand, b: Stand) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Places as a line says them ("LT"; "Kick returner, punt returner"). */
const saidOf = (u: TeamUnit, places: string[]) =>
  [...new Set(places)]
    .map((at) => u.says?.[at] ?? at)
    .map((x, i) => (i && /^[A-Z][a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x))
    .join(", ");

/** A sport of one unit's places: its positions in order, a chart's own (hockey's LD) after the one it charts before it. */
function placesOf(positions: string[], charts: string[]): string[] {
  const out = [...positions];
  charts.forEach((at, i) => !out.includes(at) && out.splice(i ? out.indexOf(charts[i - 1]) + 1 : 0, 0, at));
  return out;
}

/** What's last said of each person's health. */
function notesOf(f: SheetFacts): Map<string, Note> {
  const out = new Map<string, Note>();
  const newer = (id: string, n: Note | null) => {
    if (n && (n.date ?? "") >= (out.get(id)?.date ?? "")) out.set(id, n);
  };
  for (const p of f.roster) newer(p.id, p.injury);
  for (const s of f.depth ?? []) for (const p of s.people) newer(p.id, p.injury);
  for (const r of f.report) out.set(r.id, { code: INJURY_CODES[r.status.toLowerCase()] ?? r.status, status: r.status, date: r.date ?? null });
  // Hockey's lists say "Active" of everyone fit: nothing to say, and newer than an old Out it means they're back (lane 6 part 63).
  for (const [id, n] of out) if (/^active$/i.test(n.status)) out.delete(id);
  return out;
}

/**
 * Who of `can` is first at each of a unit's spots, by its depth chart: the first choices placed before anyone's second, nobody at two unless
 * the unit says they can be, and a spot with nobody of its own left taking the next one up at the others called the same. Each person's
 * spots, by their number.
 */
function holdersOf(spots: DepthSpot[], can: Set<string>, twice: boolean): Map<string, number[]> {
  const held = new Map<string, number[]>();
  const taken = new Set<number>();
  const deepest = Math.max(0, ...spots.map((s) => s.people.length));
  for (const own of [true, false])
    for (let deep = 0; deep < deepest; deep++)
      spots.forEach((s, i) => {
        const id = s.people[deep]?.id;
        const at = own ? i : spots.findIndex((x, j) => x.at === s.at && !taken.has(j));
        if (!id || !can.has(id) || at < 0 || taken.has(at) || (held.has(id) && !twice)) return;
        taken.add(at);
        held.set(id, [...(held.get(id) ?? []), at]);
      });
  return held;
}

/** One team's sheet for one game, and everyone on it with the status this game's page shows of them. */
export function playersSheet(sport: Pick<Sport, "positions" | "groups" | "sheet">, f: SheetFacts): { people: MatchupPlayer[]; sheet: PlayersSheet } {
  const { starts, charts, startWord = "Starters", apart = [] } = sport.sheet;
  const units: TeamUnit[] = sport.sheet.units ?? [{ key: "team", label: "", places: placesOf(sport.positions.map((p) => p.key), charts ?? []) }];
  const list = f.list?.some((x) => x.started) ? f.list : null;
  // Before the game and while nobody has said who started; of a sport of one unit, its own places alone.
  const depth = f.over && !list ? [] : (f.depth ?? []).filter((s) => !charts || charts.includes(s.at));
  const listed = new Map((list ?? []).map((x) => [x.id, x]));
  // The roster's, and whoever the game's list has besides: called up for it, or gone since.
  const onRoster = new Set(f.roster.map((p) => p.id));
  const everyone: Person[] = [...f.roster, ...(list ?? []).filter((x) => !onRoster.has(x.id)).map((x) => ({ id: x.id, name: x.name, ...(x.last ? { last: x.last } : {}), position: x.position, photo: x.photo, jersey: x.jersey, injury: null }))];

  const notes = notesOf(f);
  /** How long after the game began someone's status was said (0 or under: going in), or null when there's no telling. */
  const saidAfter = (p: Person): number | null => {
    const date = notes.get(p.id)?.date;
    return date && f.start !== null ? Date.parse(date) - f.start : null;
  };
  const out = (p: Person): boolean => {
    if (!ruledOut(notes.get(p.id)?.status)) return false;
    const after = saidAfter(p);
    if (after !== null && after <= 0) return true;
    if (!list) return after === null;
    const l = listed.get(p.id);
    return !l || (!!f.over && l.sat && !l.started);
  };
  // A practice squad's plays only once called up, and then the game's list has them.
  const spare = (p: Person) => !!p.practice && !listed.has(p.id);
  // A provider's list has everyone in uniform (whoever else is on the roster isn't in this game); a box score, perhaps only who got in.
  const plays = (p: Person) => !out(p) && !spare(p) && (!list || starts !== "list" || listed.has(p.id));

  const holds = (u: TeamUnit, position: string | null) => !!position && u.places.includes(position.toUpperCase());
  /** The unit someone belongs to: their position's, else the one that charts them. */
  const home = (p: Person) => units.find((u) => holds(u, p.position)) ?? units.find((u) => depth.some((s) => holds(u, s.at) && s.people.some((x) => x.id === p.id))) ?? units[0];
  const positionOf = (at: string | null) => sport.positions.find((x) => x.key === at?.toUpperCase()) ?? null;
  const groupOf = (p: Person) => positionOf(p.position)?.group ?? null;

  const unitOf = (u: TeamUnit): SheetUnit => {
    const place = (at: string | null) => (holds(u, at) ? u.places.indexOf(at!.toUpperCase()) : u.places.length);
    const spots = depth.filter((s) => holds(u, s.at)).sort((a, b) => place(a.at) - place(b.at));
    // Everyone in it by position, the depth chart's order within one: someone charted at two spots where they're higher, someone at none
    // after the rest, by the surname their line shows. Someone whose own position is another unit's stands where this one charts them (a
    // returner).
    const charted = new Map<string, Stand>();
    spots.forEach((s, i) => s.people.forEach((x, deep) => deep < (charted.get(x.id)?.[1] ?? UNCHARTED) && charted.set(x.id, [place(s.at), deep, i])));
    const stand = (p: Person): Stand => {
      const [at, deep, spot] = charted.get(p.id) ?? [place(p.position), UNCHARTED, 0];
      return [holds(u, p.position) ? place(p.position) : at, deep, spot];
    };
    const mine = everyone.filter((p) => charted.has(p.id) || home(p) === u).sort((a, b) => before(stand(a), stand(b)) || surname(a.name, a.last).localeCompare(surname(b.name, b.last)));

    // Who started, by the game's list (baseball's nine by their batting order), else who's expected to.
    const started = u.charted ? [] : mine.filter((p) => listed.get(p.id)?.started && !out(p));
    const batting = started.filter((p) => listed.get(p.id)!.order);
    const named = batting.length ? batting : started;
    const held = holdersOf(spots, new Set((named.length ? named : mine.filter(plays)).map((p) => p.id)), !!u.charted);
    const lines = (p: Person): Stand => {
      const order = listed.get(p.id)?.order;
      const i = held.get(p.id)?.[0];
      return order ? [order, 0, 0] : i === undefined ? stand(p) : [place(spots[i].at), 0, i];
    };
    const first = (named.length ? named : mine.filter((p) => held.has(p.id))).sort((a, b) => before(lines(a), lines(b)));
    const known = first.length > 0;

    /** Someone's line, `as` said only when it isn't their own position; in a unit that isn't their position's, where it charts them (a
     *  back-up returner). */
    const row = (p: Person, as = saidOf(u, holds(u, p.position) ? [p.position!.toUpperCase()] : spots.filter((s) => s.people.some((x) => x.id === p.id)).map((s) => s.at))): SheetRow => (as && as !== p.position ? { id: p.id, as } : { id: p.id });
    const rows = (people: Person[]) => people.map((p) => row(p));
    const own = known || !starts ? apart : [];
    const opener = own.some((g) => g.opener) ? mine.filter((p) => listed.get(p.id)?.opens && !out(p)) : [];
    const rest = mine.filter((p) => plays(p) && !first.includes(p) && !opener.includes(p));
    const left = rest.filter((p) => !own.some((g) => g.group === groupOf(p)));
    const groups: SheetGroup[] = [
      { key: "start", label: named.length || (list && u.charted) ? startWord : "Expected to start", rows: first.map((p) => row(p, listed.get(p.id)?.at ?? (held.has(p.id) ? saidOf(u, held.get(p.id)!.map((i) => spots[i].at)) : undefined))) },
      ...own.map((g) => ({
        key: g.group,
        label: sport.groups.find((x) => x.key === g.group)?.label ?? g.group,
        rows: [...(g.opener ? opener.map((p) => row(p, g.opener)) : []), ...rows(rest.filter((p) => groupOf(p) === g.group))],
      })),
      ...(known
        ? [{ key: "bench", label: "Bench", rows: rows(left) }]
        : // A position's name in words over its people ("Guard"), who say its letters.
          [...new Set(left.map((p) => p.position ?? ""))].map((at) => ({ key: `at-${at}`, label: u.says?.[at] ?? positionOf(at)?.label ?? (at || "Others"), rows: rows(left.filter((p) => (p.position ?? "") === at)) }))),
      { key: "practice", label: "Practice squad", rows: list ? [] : rows(mine.filter(spare)) },
      { key: "out", label: "Out", rows: rows(mine.filter((p) => out(p) && !spare(p))) },
    ];
    return { key: u.key, label: u.label, groups: groups.filter((g) => g.rows.length) };
  };

  const status = (p: Person): Pick<MatchupPlayer, "code" | "status" | "since"> => {
    const n = notes.get(p.id);
    const after = saidAfter(p);
    if (n && (out(p) || (after === null ? !list : after <= 0))) return { code: n.code, status: n.status };
    // In this game whatever's been said since: hurt in it, or (from the next day on, or undated) about another.
    return n && after !== null && after <= NEXT_GAME_MS ? { code: n.code, status: n.status, since: true } : { code: null, status: null };
  };
  const rank = (p: { position: string | null }) => {
    const i = sport.positions.findIndex((x) => x.key === p.position?.toUpperCase());
    return i < 0 ? sport.positions.length : i;
  };
  return {
    people: everyone.map((p) => ({ id: p.id, name: p.name, ...(p.last ? { last: p.last } : {}), position: p.position, photo: p.photo ?? null, jersey: p.jersey ?? null, ...status(p) })).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)),
    sheet: {
      units: units.map(unitOf).filter((u) => u.groups.length),
      starters: list ? everyone.filter((p) => listed.get(p.id)?.started && !out(p)).length : null,
      out: everyone.filter((p) => out(p) && !spare(p)).length,
    },
  };
}
