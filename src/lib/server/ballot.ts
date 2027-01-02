import { saysNothing } from "@/lib/game/awards/ask.js";
import { ballotOf, expectedOf, favoritesOf, FIRST, giveUp, levelBy, sheetOrder, waitsOn, wayOf, withLeft } from "@/lib/game/awards/ballot.js";
import { handOf } from "@/lib/game/awards/hat.js";
import { sheetOf, worksOf } from "@/lib/game/awards/works.js";
import { beside, couchAwards, deservedOf } from "@/lib/game/awards/deserved.js";
import { knownTonight } from "@/lib/game/awards/facts.js";
import { plain, shortNames } from "@/lib/game/awards/names.js";
import type { SeeKeyItem } from "@/lib/game/game-spec/index.js";
import StateLogic from "@/lib/game/state-logic.js";
import type { Player } from "@/lib/game/types";
import { storedAnswers, type AnswerRow } from "./answer-points";
import { gameHere } from "./answers";
import type { SessionUser } from "./auth-helpers";
import { awardWords } from "./award-asks";
import { filmsHeld, keepHands } from "./award-hands";
import { ballotAsk, openAwards, ready, sayWon, toldTo, wonOf, type Won } from "./award-night";
import { askableAwards, seasonOf, type Award } from "./awards";
import { HttpError, pool, withLeagueLock } from "./db";
import { lateMoment, tooLate, type Tap } from "./late-pick";
import { worksIn } from "./outside-numbers";
import { MAX_NAME } from "./person-name";
import type { GameHere } from "./season-games";
import { nameWontDo } from "./typed";

// A ballot, "Pick the winners", for its own page (docs/PLAN-award-shows.md, sections 5, 6 and 6b; the page: docs/design-round/award-shows-spec.md). The game itself is "What happens next?"'s, one answer
// holding every award's pick (answers.ts), and its points are that game's. This is what its page needs of it, and the six things somebody does on it:
//
//   ballotPage    every award with its nominees, your pick, who's with you, what's in and still covered, and everybody's points
//   nomineeMore   everything about one of them, for whoever wants it
//   pickAward     one pick, yours or somebody's you've typed in
//   addHere       somebody in the room with no phone: a seat with no account, on yours
//   sayAward      who won, said or taken back; openAward: one uncovered, or all of them
//   sayDeserved   who should have, once you know who did: no guess, and no points
//   ballotBeside  you and a friend: the same, and where you split
//
// Played with films and not with picks (awards/works.js): the same page, where what somebody "picked" is whichever of an award's nominees theirs are up for it with, and
//   dealHands     they're dealt, once, by whoever's in it that presses it
//
//   What                       Who sees it
//   a friend's pick            once you've picked that award yourself, or picks have closed. How many have picked is always there
//   who won                    whoever's tapped it open or said so, and nobody by any other way. "There's a winner in" before that
//   who somebody said deserved it   whoever's been told who won it and has said so themselves. Nobody with no account says
//   what somebody left         who it was filled in with, once picks have closed on it: their own guess, or its favorite. Before that only they see it. It's worked out as it's read, and never written down
//   who's likely               in what a pick is worth and who's the favorite, where the game has long shots pay more. In a plain count nothing says, till that award's uncovered: then, who most critics
//                              expected (`won.favorite`), and how the favorites did once they all are (`favorites`). Played with films it's said from the start: it's what somebody has
//   who has which films        everybody in it, from when they're dealt
//   everybody's points         over the awards you've been told, and no more
//   a guest's "who won"        their own screen (somebody in the game and not on its couch)

/** Nobody may have more than this many typed in on their phone: each is another chance at first place. */
const MOST_HERE = 5;
const QUESTION = "see";

export interface BallotNominee {
  key: string;
  name: string;
  /** What a person's up for it for, or a song's film; who made it. */
  for: string;
  who: string;
  /** Who sings it, a song from a film; null where nobody's said. */
  sings: string | null;
  worth: number;
  favorite: boolean;
  /** What most people would know them from (a person), or one plain line (a film). */
  line: string | null;
  picture: string | null;
  /** The film's own, behind a face that's small or isn't there; `stills`, more of the same, for a film that's on a ballot more than once. */
  poster: string | null;
  still: string | null;
  stills: string[];
  lettering: string | null;
  /** Who a person plays in it. What to know them from, up to three, never what they're up for tonight. Who's in a film, four faces. */
  as: string | null;
  known: { name: string; picture: string | null }[];
  cast: { name: string; picture: string | null }[];
  play: { is: "scene" | "trailer" | "listen"; youtube?: string; url?: string; title?: string; by?: string; courtesy?: string; link?: string } | null;
  /** The same for every award they're up for, so "also up for" is one look: a person's, and their film's. */
  self: string;
  work: string | null;
  /** Played with films: which this is (BallotFilm.key). Two, where a song is two artists'. */
  films?: string[];
}
/** One of them, in a game played with films: a film, or a show. */
export interface BallotFilm {
  key: string;
  /** Itself, as a card: its poster, its still, its lettering, who's in it, its trailer. */
  look: BallotNominee;
  /** One award it's up for and as whom, to ask everything about it by (nomineeMore). */
  at: { award: string; nominee: string };
  /** Every award it's up for, in the ballot's order, and those it's the favorite in. */
  up: string[];
  favorite: string[];
}
export interface BallotFilms {
  how: "hat";
  /** What they are, for what they're called. */
  are: "films" | "shows" | "both";
  /** How many each of you has, or will. */
  each: number;
  dealt: boolean;
  /** All of them, the ones up for the most first. */
  list: BallotFilm[];
  /** Whose each is, by seat, in that order. */
  hands: Record<string, string[]>;
  /** Somebody who came once it had started: what was given out before this isn't theirs. */
  from: Record<string, number>;
}
export interface BallotWon {
  winners: string[];
  /** Two agree, or it's one source so far. */
  final: boolean;
  /** Said by this couch, so anybody on it can take it back; by you alone, on your own screen. */
  ours: boolean;
  mine: boolean;
  /** Somebody else says otherwise. */
  disputed: boolean;
  /** Who most critics expected, where anybody was (40 in 100 or more). Here and nowhere else: nobody hears of it before it's uncovered. */
  favorite: string | null;
  given: number;
  right: boolean | null;
  paid: number;
}
/** Who each of you said deserved it, once you've been told who won. */
export interface BallotDeserved {
  mine: string | null;
  said: number;
  /** Who said whom, by nominee; null till you've said. */
  on: Record<string, string[]> | null;
  /** Whoever the most of you said (two where it's level), and whether that's who won. */
  gave: string[];
  same: boolean | null;
}
export interface BallotAward {
  key: string;
  name: string;
  /** As somebody would say it, and in two or three words: its own name where nobody's said. */
  called: string;
  short: string;
  about: string;
  kind: string | null;
  onTv: boolean | null;
  first: boolean;
  /** A point each, whoever it is: a plain count, or nobody said how likely any of them is. */
  flat: boolean;
  nominees: BallotNominee[];
  pick: string | null;
  /** Who it's filled in with for you, while you've picked another and not this one: a guess of your own, always the same one, or its favorite. Yours to change till picks close. */
  guess: string | null;
  /** That's what you have: you'd left it when picks closed. */
  left: boolean;
  picked: number;
  /** Who's on whom, by nominee; null while you haven't picked. Only what each of you picked. */
  on: Record<string, string[]> | null;
  /** Who left it and who each was filled in with, by nominee, once picks have closed: never among those who picked. */
  leftOn: Record<string, string[]>;
  /** There's a winner to open. */
  covered: boolean;
  won: BallotWon | null;
  /** Null till you've been told who won it. */
  deserved: BallotDeserved | null;
}
export interface BallotPerson {
  id: string;
  userId: string | null;
  name: string;
  color: string;
  you: boolean;
  bot: boolean;
  /** Whose phone they're on ("Riley"), and whether it's yours, so they're yours to pick for till it starts. */
  phone: string | null;
  yours: boolean;
  /** How many they've picked, and how many they left that were filled in for them, once picks have closed on those. */
  picked: number;
  left: number;
  /** They've picked at least one. Nobody else is on the table: no points and no place. */
  playing: boolean;
  /** Of the awards you've both picked, how many the same. */
  same: number;
  both: number;
  points: number;
  right: number;
  place: number | null;
}
export interface Favorites {
  right: number;
  /** Of the awards that had one. */
  of: number;
  beat: { id: string; right: number }[];
}
export interface BallotPage {
  leagueId: string;
  night: { name: string; startsAt: string | null; begun: boolean };
  /** Picks can still be made and changed: live, till it starts; at your own pace, each till it's been opened. */
  open: boolean;
  ownPace: boolean;
  you: string | null;
  /** Read as somebody typed in on this phone has it: the seat of whoever's phone it is. */
  holder?: string;
  /** In the game and not on its couch: who won is for their own screen. */
  guest: boolean;
  /** A pick's worth 1 to 10 by how likely it is, and the favorite's marked; otherwise a point each, and the most right wins. */
  longShots: boolean;
  /** What an award you leave goes to: a guess of your own by how likely each is, or its favorite. */
  leaves: "guess" | "favorite";
  /** Played with films and not with picks: what there is, and who has which. */
  films: BallotFilms | null;
  awards: BallotAward[];
  people: BallotPerson[];
  /** The award that put one of two level people ahead, by its key, once it's all in. */
  settledBy: string | null;
  /** How many awards aren't in for you yet and could still put one of two level people ahead: none once they're given up on. */
  waits: number;
  /** They're all in and you've uncovered them; or the night's gone by, and nothing that's in is covered. */
  ended: boolean;
  /** How the favorites did, and whoever had more of the same ones right: once it's ended for you, where any award had one. */
  favorites: Favorites | null;
  /** The awards as your couch would have given them, in the order to show them: the first award, those that went to somebody else, those they got right. */
  couchAwards: { award: string; gave: string[]; got: string[]; said: number; same: boolean }[];
}

interface Read {
  h: GameHere;
  user: SessionUser;
  seasonId: string;
  leagueId: string;
  couchId: string | null;
  guest: boolean;
  solo: string | null;
  ownPace: boolean;
  startsAt: Date | null;
  begun: boolean;
  me: string | null;
  way: ReturnType<typeof wayOf>;
}
/** The ballot somebody's asking about, and who they are to it: theirs, or their couch's to look at. */
async function readBallot(user: SessionUser, seasonId: string, league: unknown, o: { watching?: boolean } = {}): Promise<Read> {
  const h = await gameHere(user, seasonId, league, o);
  const asked = ballotAsk(h.state);
  if (!asked) throw new HttpError(404, "That game isn't a ballot");
  const leagueId = h.game.leagueId;
  const { rows } = await pool.query<{ couch_id: string | null; solo: string | null; on_couch: boolean; starts: Date | null }>(
    `SELECT l.couch_id, l.solo, EXISTS (SELECT 1 FROM couch_members m WHERE m.couch_id = l.couch_id AND m.user_id = $2) AS on_couch, (SELECT min(e.air_at) FROM season_episodes e WHERE e.season_id = $3) AS starts
       FROM leagues l WHERE l.id = $1`,
    [leagueId, user.id, seasonId]
  );
  const r = rows[0];
  return {
    h, user, seasonId, leagueId, couchId: r.couch_id, solo: r.solo, guest: !r.on_couch, ownPace: StateLogic.GhostLogic.ownPace(h.state), startsAt: r.starts, begun: !!r.starts && r.starts.getTime() <= Date.now(), me: h.playerId || null, way: wayOf(asked),
  };
}
const picksOf = (rows: AnswerRow[]): Map<string, Record<string, string>> => new Map(rows.filter((r) => r.question === QUESTION && r.answer && typeof r.answer === "object").map((r) => [r.playerId, r.answer as Record<string, string>]));
/** Everybody in it. Somebody whose account's gone keeps their place, by the name they played under, as on the show's own table (game-view.ts `left`): what they had goes on counting. */
const seats = (r: Read): Player[] => r.h.state.players.filter((p) => p.disabled || (p.active !== false && (!p.ghost || p.id === r.me))).map((p) => (p.disabled ? { ...p, name: p.formerName ?? p.name } : p));
/** Whether an award's picks are shut for whoever's asking: by the show's start, or where they're at their own pace by having been told who won it. */
const shut = (r: Read, told: "all" | Set<string>, award: string): boolean => (r.ownPace ? told === "all" || told.has(award) : r.begun);

// ---------- the page ----------

interface Fact {
  is?: string;
  picture?: string | null;
  still?: string | null;
  lettering?: string | null;
  trailer?: { youtube: string; title?: string } | null;
  line?: string | null;
  about?: string | null;
  known?: { id: string; name: string; picture?: string | null }[];
  cast?: { id: number; name: string; part?: string | null; picture?: string | null }[];
  tmdb?: number;
  play?: string | null;
  link?: string | null;
  courtesy?: string;
  more?: { still?: string[] };
}
/** On a card: who's in it, and how many more of its pictures go along. */
const CAST = 4;
const MORE_STILLS = 3;
type Scene = { youtube: string; title: string; by: string };
/** Each nominee's own card and their film's, without what only "More" shows. */
async function factsIn(seasonId: string): Promise<Map<string, { scene: Scene | null; fact: string | null; work: string | null; data: Fact | null; film: Fact | null }>> {
  const LESS = "- 'watch' - 'scenes' - 'imdb'";
  const { rows } = await pool.query<{ award_key: string; key: string; scene: Scene | null; fact: string | null; work_fact: string | null; data: Fact | null; film: Fact | null }>(
    `SELECT n.award_key, n.key, n.scene, n.fact, n.work_fact, f.data ${LESS} AS data, CASE WHEN n.work_fact IS DISTINCT FROM n.fact THEN w.data ${LESS} END AS film
       FROM award_nominees n LEFT JOIN award_facts f ON f.key = n.fact LEFT JOIN award_facts w ON w.key = n.work_fact WHERE n.season_id = $1 AND n.state = 'in'`,
    [seasonId]
  );
  return new Map(rows.map((r) => [`${r.award_key}/${r.key}`, { scene: r.scene, fact: r.fact, work: r.work_fact, data: r.data, film: r.film }]));
}
/** The first sentence, where it's short enough to sit on a card and says something. */
const oneLine = (about: string | null | undefined, name = ""): string | null => ((s) => (s && s.length <= 140 && !saysNothing(s, name) ? s : null))(/^.*?[.!?](?=\s|$)/.exec(about ?? "")?.[0]);

function nomineesOf(facts: Awaited<ReturnType<typeof factsIn>>, awards: Award[], ballot: Map<string, SeeKeyItem>, words: Awaited<ReturnType<typeof awardWords>>): Map<string, BallotNominee[]> {
  // What a person's up for tonight isn't what you'd know them from.
  const upFor = new Map<string, string[]>();
  for (const f of facts.values()) if (f.fact && f.work && f.fact !== f.work) upFor.set(f.fact, [...(upFor.get(f.fact) ?? []), f.work.replace(/^tmdb:/, "")]);
  return new Map(
    awards.map((a) => {
      const q = ballot.get(a.key)!, films = q.films ? new Map(q.films) : null;
      return [
        a.key,
        a.nominees.filter((n) => n.state === "in").map((n): BallotNominee => {
          const f = facts.get(`${a.key}/${n.key}`);
          const person = a.kind === "person";
          const own = f?.data ?? null;
          const film = person || a.kind === "song" ? (f?.film ?? null) : own;
          const known = person && own ? knownTonight(own, f?.fact ? (upFor.get(f.fact) ?? []) : []) : [];
          const line = person ? (words.people.get(plain(n.name)) ?? known[0]?.name ?? null) : (words.works.get(plain(n.name)) || oneLine(own?.about, n.name));
          const play: BallotNominee["play"] = f?.scene
            ? { is: "scene", ...f.scene }
            : own?.play
              ? { is: "listen", url: own.play, courtesy: own.courtesy, link: own.link ?? undefined }
              : film?.trailer
                ? { is: "trailer", youtube: film.trailer.youtube, title: film.trailer.title }
                : null;
          const cast = person ? [] : (film?.cast ?? []);
          return {
            stills: (film?.more?.still ?? []).slice(0, MORE_STILLS), as: (person && own?.tmdb && film?.cast?.find((c) => c.id === own.tmdb)?.part) || null,
            known: known.map((k) => ({ name: k.name, picture: k.picture ?? null })), cast: [...cast.filter((c) => c.picture), ...cast.filter((c) => !c.picture)].slice(0, CAST).map((c) => ({ name: c.name, picture: c.picture ?? null })),
            key: n.key, name: n.name, for: n.for ?? "", who: n.who ?? "", sings: (a.kind === "song" && words.songs.get(plain(n.name))) || null, worth: q.worth?.[n.key] ?? 1, favorite: q.favorite === n.key, line, picture: own?.picture ?? null, poster: film?.picture ?? null, still: film?.still ?? null,
            lettering: film?.lettering ?? null, play, self: f?.fact ?? plain(n.name), work: f?.work ?? (person && n.for ? plain(n.for) : null), ...(films && { films: films.get(n.key) ?? [] }),
          };
        }),
      ];
    })
  );
}

/** What there is to be dealt, and who has which. `order`: the awards as the page has them. */
async function filmsOf(r: Read, list: Award[], order: string[], rows: AnswerRow[], t: Told, facts: Awaited<ReturnType<typeof factsIn>>, nominees: Map<string, BallotNominee[]>, words: Awaited<ReturnType<typeof awardWords>>): Promise<BallotFilms> {
  const works = worksOf(list, new Map([...words.awards].map(([k, w]) => [k, w.known]))), kind = new Map(list.map((a) => [a.key, a.kind])), at = new Map(order.map((k, i) => [k, i]));
  const favorite = new Map(t.ballot.map((q) => [q.id, q.favorite]));
  const films = works.map((w) => {
    const ins = w.in as { award: string; nominee: string }[], itself = ins.find((x) => !["person", "song"].includes(kind.get(x.award) ?? "")) ?? ins[0];
    const n = nominees.get(itself.award)!.find((x) => x.key === itself.nominee)!, f = facts.get(`${itself.award}/${itself.nominee}`);
    const film = kind.get(itself.award) === "person" ? f?.film : null;
    const look: BallotNominee = {
      ...n, key: w.key, name: w.name, for: "", sings: null, favorite: false, as: null, known: [],
      ...(kind.get(itself.award) === "person" && { who: "", line: words.works.get(plain(w.name)) || oneLine(film?.about, w.name), picture: film?.picture ?? null, cast: (film?.cast ?? []).filter((c) => c.picture).slice(0, CAST).map((c) => ({ name: c.name, picture: c.picture ?? null })), play: film?.trailer ? { is: "trailer" as const, youtube: film.trailer.youtube, title: film.trailer.title } : null, self: f?.work ?? plain(w.name) }),
    };
    const up = [...new Set(ins.map((x) => x.award))].sort((x, y) => at.get(x)! - at.get(y)!);
    return { key: w.key as string, look, at: { award: itself.award, nominee: itself.nominee }, up, favorite: up.filter((k) => ins.some((x) => x.award === k && x.nominee === favorite.get(k))), likely: w.likely as number };
  });
  films.sort((x, y) => y.up.length - x.up.length || y.likely - x.likely || x.key.localeCompare(y.key));
  const place = new Map(films.map((f, i) => [f.key, i])), held = filmsHeld(rows), inIt = seats(r).map((p) => p.id);
  const hands = Object.fromEntries(inIt.flatMap((p) => (held[p] ? [[p, held[p].filter((k) => place.has(k)).sort((x, y) => place.get(x)! - place.get(y)!)]] : [])));
  const dealt = Object.keys(held).length > 0;
  return {
    how: "hat", are: (await worksIn(r.seasonId)) || "films", dealt, each: dealt ? Math.max(0, ...Object.values(hands).map((h) => h.length)) : handOf(works, Math.max(2, inIt.length)),
    list: films.map(({ key, look, at: as, up, favorite: fav }) => ({ key, look, at: as, up, favorite: fav })), hands,
    from: Object.fromEntries(rows.flatMap((x) => ((f) => (typeof f === "number" && hands[x.playerId] ? [[x.playerId, f]] : []))((x.answer as { from?: unknown } | null)?.from))),
  };
}

/** What of each award's winner somebody may have, and the ballot as they've been told it. */
async function asTold(r: Read, awards: Award[], at: number | null) {
  const [won, told] = await Promise.all([wonOf(r.seasonId, r.couchId, r.user.id), toldTo(r.user.id, r.seasonId, r.h.mark)]);
  const known = new Map([...won].filter(([k]) => told === "all" || told.has(k)));
  const ballot = giveUp(sheetOf(awards, Object.fromEntries([...known].map(([k, w]) => [k, w.winners])), Object.fromEntries([...known].map(([k, w]) => [k, w.given])), r.way) as SeeKeyItem[], (k) => won.has(k), r.startsAt?.getTime());
  return { won: known, told, covered: new Set(ready(won, at).filter((k) => !known.has(k))), ballot };
}
type Told = Awaited<ReturnType<typeof asTold>>;
/** How long after it starts a night's surely over: an award nobody's said by then isn't waited for. */
const NIGHT_OVER_MS = 6 * 3_600_000;
const endedFor = (r: Read, t: Told, awards: Award[]): boolean => t.won.size > 0 && !t.covered.size && (awards.every((a) => t.won.has(a.key)) || (!!r.startsAt && r.startsAt.getTime() + NIGHT_OVER_MS <= Date.now()));
const paidBy = (q: SeeKeyItem, pick: string | undefined): number => (pick && q.right?.includes(pick) ? (q.worth?.[pick] ?? 1) : 0);
/** Everything of somebody's, by their seat: what they picked, and what was filled in where it's closed (withLeft). */
const ballotIn = (r: Read, t: Told, picks: Map<string, Record<string, string>>, who: string) => withLeft(t.ballot, picks.get(who), who, (k) => shut(r, t.told, k));
function wonBy(w: Won | undefined, q: SeeKeyItem, pick: string | undefined, a: Award): BallotWon | null {
  return w ? { winners: w.winners, final: w.final, ours: w.by.includes("couch"), mine: w.by.includes("self"), disputed: w.against.length > 0, favorite: expectedOf(a.nominees), given: w.given, right: pick ? w.winners.includes(pick) : null, paid: paidBy(q, pick) } : null;
}
/** Everybody in it, the one ahead first and whoever's picked nothing last, over the awards whoever's asking has been told. Level at the end, the last award that told two apart puts one ahead (levelBy); level before, they share the place. */
function peopleOf(r: Read, picks: Map<string, Record<string, string>>, t: Told, awards: Award[]): { people: BallotPerson[]; settledBy: string | null; waits: number; ended: boolean; favorites: Favorites | null } {
  const all = seats(r);
  const names = new Map<string, string>(all.flatMap((p) => ((u) => (u ? [[u, p.name] as [string, string]] : []))(r.h.userOf(p.id))));
  const mine = r.me ? ballotIn(r, t, picks, r.me).picked : undefined;
  const ended = endedFor(r, t, awards);
  const level = levelBy(t.ballot as Parameters<typeof levelBy>[0]);
  const rows = all.map((p) => {
    const b = ballotIn(r, t, picks, p.id);
    // (How alike you are is by what each of you picked: two who left the same award agreed on nothing.)
    const both = mine && p.id !== r.me ? Object.keys(b.picked).filter((a) => mine[a]) : [];
    const hit = t.ballot.filter((q) => paidBy(q, b.had[q.id]) > 0);
    return {
      key: level?.key(b.had) ?? [],
      had: b.had,
      row: {
        id: p.id, userId: r.h.userOf(p.id), name: p.name, color: p.color, you: p.id === r.me, bot: !!p.automated, phone: p.phone ? (names.get(p.phone) ?? "somebody else") : null, yours: !!p.phone && p.phone === r.user.id,
        picked: Object.keys(b.picked).length, left: Object.keys(b.left).length, playing: b.playing, same: both.filter((a) => b.picked[a] === mine![a]).length, both: both.length,
        points: hit.reduce((n, q) => n + paidBy(q, b.had[q.id]), 0), right: hit.length, place: null as number | null,
      } satisfies BallotPerson,
    };
  });
  const apart = (x: (typeof rows)[number], y: (typeof rows)[number]) => x.key.findIndex((v, i) => v !== y.key[i]);
  const sort = (x: (typeof rows)[number], y: (typeof rows)[number]) => Number(y.row.playing) - Number(x.row.playing) || y.row.points - x.row.points || ((i) => (i < 0 ? 0 : y.key[i] - x.key[i]))(apart(x, y));
  rows.sort((x, y) => sort(x, y) || x.row.name.localeCompare(y.row.name));
  rows.forEach((x, i) => (x.row.place = !x.row.playing ? null : i && !sort(rows[i - 1], x) ? rows[i - 1].row.place : i + 1));
  const at = rows[1] && rows[0].row.points > 0 && rows[0].row.points === rows[1].row.points ? apart(rows[0], rows[1]) : -1;
  const favorites = ended && !r.way.films ? favoritesOf(awards.filter((a) => t.won.has(a.key)).map((a) => ({ key: a.key, winners: t.won.get(a.key)!.winners, favorite: expectedOf(a.nominees) })), rows.filter((x) => x.row.playing).map((x) => ({ id: x.row.id, had: x.had }))) : null;
  return { people: rows.map((x) => x.row), settledBy: at >= 0 ? (level!.awards[at] ?? null) : null, waits: waitsOn(t.ballot), ended, favorites };
}
const sharesOf = (r: Read, picks: Map<string, Record<string, string>>, award: string, up: string[], mine: string | null, closed: boolean) => {
  const had = seats(r).flatMap((p) => ((n) => (n && up.includes(n) ? [[p.id, n] as const] : []))(picks.get(p.id)?.[award]));
  // (A friend's pick is theirs till you've made your own; whoever's only looking on waits for the start.)
  const on = mine || closed ? had.reduce<Record<string, string[]>>((o, [p, n]) => ((o[n] = [...(o[n] ?? []), p]), o), {}) : null;
  return { picked: had.length, on };
};

/** Played with films: whoever has one up for it, by which of its nominees that is. Nobody's is covered from anybody. */
const filmShares = (r: Read, t: Told, picks: Map<string, Record<string, string>>, award: string): { picked: number; on: Record<string, string[]>; pick: string | null } => {
  const on: Record<string, string[]> = {};
  let pick: string | null = null;
  for (const p of seats(r)) {
    const n = ballotIn(r, t, picks, p.id).picked[award];
    if (!n) continue;
    (on[n] ??= []).push(p.id);
    if (p.id === r.me) pick = n;
  }
  return { picked: Object.values(on).flat().length, on, pick };
};

/** An award whose winner whoever's asking has been told of, while or after it's on: who deserved it can be said, and what friends said can be shown. */
const knows = (r: Read, told: Told["told"], award: string): boolean => r.begun && (told === "all" || told.has(award));
/** What everybody in the game said of each award, by their seat. NOT for anybody's eyes as it is: cut it by deservedOf. One whose nominee's since been withdrawn says nothing. */
async function saidOf(r: Read): Promise<Map<string, { id: string; key: string }[]>> {
  const seat = new Map(seats(r).flatMap((p) => ((u) => (u ? [[u, p.id] as const] : []))(r.h.userOf(p.id))));
  const { rows } = await pool.query<{ user_id: string; award_key: string; key: string }>(
    "SELECT d.user_id, d.award_key, d.key FROM award_deserved d JOIN award_nominees n USING (season_id, award_key, key) WHERE d.season_id = $1 AND d.user_id = ANY($2::text[]) AND n.state = 'in' ORDER BY d.said_at, d.user_id",
    [r.seasonId, [...seat.keys()]]
  );
  const out = new Map<string, { id: string; key: string }[]>();
  for (const x of rows) out.set(x.award_key, [...(out.get(x.award_key) ?? []), { id: seat.get(x.user_id)!, key: x.key }]);
  return out;
}
const deservedFor = (r: Read, t: Told, said: Awaited<ReturnType<typeof saidOf>>, award: string): BallotDeserved | null => deservedOf(said.get(award) ?? [], r.me, knows(r, t.told, award), t.won.get(award)?.winners ?? []);

/** The whole page. `at`: the moment of the broadcast somebody's watching (ms), for what's in by then; none is now. */
export async function ballotPage(user: SessionUser, seasonId: string, league: unknown, at: number | null = null, seat: unknown = null): Promise<BallotPage> {
  const own = await readBallot(user, seasonId, league, { watching: true });
  // Somebody typed in on this phone, while it's in their hands: the page is theirs, as if they had one of their own.
  const here = seat === null ? null : own.h.state.players.find((p) => p.id === seat && p.phone === user.id && !p.disabled);
  if (seat !== null && !here) throw new HttpError(404, "They aren’t on your phone");
  if (here && own.begun && !own.ownPace) throw new HttpError(409, "Picks closed when the show started");
  const r: Read = here ? { ...own, me: here.id } : own;
  const [list, words, s, rows] = await Promise.all([askableAwards(seasonId), awardWords(seasonId), seasonOf(seasonId), storedAnswers(r.leagueId)]);
  const picks = picksOf(rows);
  const [t, said] = await Promise.all([asTold(r, list, at), saidOf(r)]);
  const q = new Map(t.ballot.map((x) => [x.id, x]));
  const facts = await factsIn(seasonId);
  const nominees = nomineesOf(facts, list, q, words);
  const filled = seats(r).map((p) => [p.id, ballotIn(r, t, picks, p.id)] as const);
  // (Until our bot has said how people call them, or where it left one out.)
  const made = shortNames(list.map((a) => a.name)), brief = new Map(list.map((a, i) => [a.key, made[i]]));
  const awards = (sheetOrder(list, new Map([...words.awards].map(([k, w]) => [k, w.known]))) as Award[]).map((a, i): BallotAward => {
    const w = words.awards.get(a.key);
    const up = nominees.get(a.key)!;
    const keys = up.map((n) => n.key);
    const dealt = r.way.films ? filmShares(r, t, picks, a.key) : null;
    const had = r.me ? picks.get(r.me)?.[a.key] : undefined;
    const pick = dealt ? dealt.pick : had && keys.includes(had) ? had : null;
    const shares = dealt ? { picked: dealt.picked, on: dealt.on } : sharesOf(r, picks, a.key, keys, pick, shut(r, t.told, a.key));
    const guess = (r.me && withLeft([q.get(a.key)!], picks.get(r.me), r.me).left[a.key]) || null;
    const leftOn: Record<string, string[]> = {};
    for (const [p, b] of filled) if (b.left[a.key]) (leftOn[b.left[a.key]] ??= []).push(p);
    const left = !!r.me && !!guess && !!leftOn[guess]?.includes(r.me);
    return {
      key: a.key, name: a.name, called: w?.called || a.name, short: w?.short || w?.called || brief.get(a.key) || a.name, about: w?.about ?? "", kind: a.kind, onTv: a.onTv, first: i < FIRST, flat: !r.way.longShots || a.nominees.every((n) => n.likely === null), nominees: up, pick, guess, left, leftOn,
      ...shares, covered: t.covered.has(a.key), won: wonBy(t.won.get(a.key), q.get(a.key)!, pick ?? (left ? guess! : undefined), a),
      deserved: deservedFor(r, t, said, a.key),
    };
  });
  const byWeight = list.map((a) => ({ key: a.key, won: t.won.get(a.key)?.winners ?? null, deserved: awards.find((x) => x.key === a.key)!.deserved }));
  return {
    leagueId: r.leagueId, night: { name: s.show_name, startsAt: r.startsAt?.toISOString() ?? null, begun: r.begun }, open: r.way.films ? false : r.ownPace ? awards.some((a) => !shut(r, t.told, a.key)) : !r.begun, ownPace: r.ownPace, you: r.me, ...(here && own.me && { holder: own.me }), guest: r.guest, longShots: r.way.longShots, leaves: r.way.left, films: r.way.films ? await filmsOf(r, list, awards.map((a) => a.key), rows, t, facts, nominees, words) : null, awards,
    ...peopleOf(r, picks, t, list), couchAwards: couchAwards(byWeight, seats(r).filter((p) => r.h.userOf(p.id)).length === 1),
  };
}

export interface BallotBeside {
  you: BallotPerson;
  them: BallotPerson;
  /** Every award, in the ballot's order. is: "same", "split", "you" or "them" (one of you picked), "hidden" (they've picked and you haven't, so which isn't said), "none". */
  awards: {
    award: string;
    is: string;
    yours: string | null;
    theirs: string | null;
    /** Who it was filled in with for whichever of you left it, once picks have closed on it. Never counted as the same, or as a split. */
    left: { yours: string | null; theirs: string | null };
    /** Who won it and what it paid each of you, once you've been told. */
    won: { winners: string[]; yours: number; theirs: number } | null;
    /** Who each of you said deserved it, once you've been told who won; theirs once you've said. */
    deserved: { yours: string | null; theirs: string | null } | null;
  }[];
  /** What the awards you split on have paid each of you, of those you've been told. */
  splits: { yours: number; theirs: number };
}
/** You and one friend, side by side. `seat`: theirs in the game, a typed-in name's as well. */
export async function ballotBeside(user: SessionUser, seasonId: string, league: unknown, seat: unknown, at: number | null = null): Promise<BallotBeside> {
  const r = await readBallot(user, seasonId, league, { watching: true });
  if (!r.me) throw new HttpError(403, "You’re not in this one");
  const [list, words, rows, said] = await Promise.all([askableAwards(seasonId), awardWords(seasonId), storedAnswers(r.leagueId), saidOf(r)]);
  const t = await asTold(r, list, at);
  const picks = picksOf(rows);
  const { people } = peopleOf(r, picks, t, list);
  const [you, them] = [people.find((p) => p.you), people.find((p) => p.id === seat && !p.you)];
  if (!you || !them) throw new HttpError(404, "They aren’t in this one");
  const q = new Map(t.ballot.map((x) => [x.id, x]));
  const order = (sheetOrder(list, new Map([...words.awards].map(([k, w]) => [k, w.known]))) as Award[]).map((a) => a.key);
  const [mine, his] = [you, them].map((p) => ballotIn(r, t, picks, p.id));
  const awards = beside(order, mine.picked, his.picked, (k) => shut(r, t.told, k)).map((x) => {
    const [item, w, d] = [q.get(x.award)!, t.won.get(x.award), deservedFor(r, t, said, x.award)];
    return {
      ...x, left: { yours: mine.left[x.award] ?? null, theirs: his.left[x.award] ?? null },
      won: w ? { winners: w.winners, yours: paidBy(item, mine.had[x.award]), theirs: paidBy(item, his.had[x.award]) } : null,
      deserved: d && { yours: d.mine, theirs: Object.entries(d.on ?? {}).find(([, ids]) => ids.includes(them.id))?.[0] ?? null },
    };
  });
  const split = awards.filter((x) => x.is === "split" && x.won);
  return { you, them, awards, splits: { yours: split.reduce((n, x) => n + x.won!.yours, 0), theirs: split.reduce((n, x) => n + x.won!.theirs, 0) } };
}

/** Everything about one nominee: their card and their film's, whole (who's in it, where to watch with whose word that is, IMDb). Nothing about who won is in either. */
export async function nomineeMore(user: SessionUser, seasonId: string, league: unknown, award: unknown, nominee: unknown): Promise<{ person: unknown; work: unknown }> {
  await readBallot(user, seasonId, league, { watching: true });
  if (typeof award !== "string" || typeof nominee !== "string") throw new HttpError(400, "Which one?");
  const { rows } = await pool.query<{ fact: string | null; work_fact: string | null; data: unknown; film: unknown; night: string[] }>(
    `SELECT n.fact, n.work_fact, f.data - 'more' AS data, w.data - 'more' AS film, ARRAY(SELECT DISTINCT substr(x.work_fact, 6) FROM award_nominees x WHERE x.season_id = n.season_id AND x.fact = n.fact AND x.work_fact LIKE 'tmdb:%') AS night
       FROM award_nominees n LEFT JOIN award_facts f ON f.key = n.fact LEFT JOIN award_facts w ON w.key = n.work_fact WHERE n.season_id = $1 AND n.award_key = $2 AND n.key = $3 AND n.state = 'in'`,
    [seasonId, award, nominee]
  );
  const x = rows[0];
  if (!x) throw new HttpError(404, "No such nominee");
  const person = x.data && (x.data as Fact).is === "person" ? { ...(x.data as object), known: knownTonight(x.data as Fact, x.night) } : null;
  return { person, work: x.film ?? (person ? null : x.data) };
}

// ---------- picking ----------

/**
 * One award's pick, made, changed or (null) taken back, by itself: two taps one after the other never lose each other's. `seat`: somebody typed in on this phone, whose picks are only its holder's.
 * guesses: what every award they've left would be filled in with, as it stands.
 * `tapped`: when it was, for one that had no signal and arrives after the start (answers.ts judges it, as any late pick).
 */
export async function pickAward(user: SessionUser, seasonId: string, body: { league?: unknown; award?: unknown; pick?: unknown; seat?: unknown } & Tap): Promise<Pick<BallotAward, "key" | "pick" | "picked" | "on"> & { guesses: Record<string, string> }> {
  const r = await readBallot(user, seasonId, body.league);
  if (r.way.films) throw new HttpError(409, "Nobody picks in this one: they’re dealt");
  const list = await askableAwards(seasonId);
  const a = list.find((x) => x.key === body.award);
  if (!a) throw new HttpError(404, "No such award");
  const up = a.nominees.filter((n) => n.state === "in").map((n) => n.key);
  if (body.pick !== null && (typeof body.pick !== "string" || !up.includes(body.pick))) throw new HttpError(400, "Pick one of them");
  const pick = body.pick as string | null;
  const seat = body.seat === undefined || body.seat === null || body.seat === r.me ? r.h.state.players.find((p) => p.id === r.me) : r.h.state.players.find((p) => p.id === body.seat && p.phone === user.id);
  if (!seat) throw new HttpError(403, "Only whoever's phone they're on picks for them");
  const told = r.ownPace ? await toldTo(user.id, seasonId, r.h.mark) : new Set<string>();
  let late = false;
  if (shut(r, told, a.key)) {
    if (r.ownPace) throw new HttpError(409, "You’ve seen who won that one");
    // Tapped before it started, on a phone with no signal: it counts, by when it was tapped (late-pick.ts). Each award by itself, so one that's come since about another doesn't lose it.
    const when = body.tapped === undefined ? null : await lateMoment(user.id, body);
    if (when === null || when >= r.startsAt!.getTime()) throw new HttpError(409, tooLate(body.tapped) ?? "Picks closed when the show started");
    late = true;
  }
  // (The start again, in the same breath as it's written.)
  const inTime = "($1::boolean OR NOT EXISTS (SELECT 1 FROM season_episodes e WHERE e.season_id = $2 AND e.air_at <= now()))", whenever = r.ownPace || late;
  const { rowCount } =
    pick === null
      ? await pool.query(`UPDATE game_answers SET answer = answer - $3::text, updated_at = now(), late_at = CASE WHEN $7 THEN now() ELSE late_at END WHERE ${inTime} AND league_id = $4 AND player_id = $5 AND question = $6 AND episode = 1`, [whenever, seasonId, a.key, r.leagueId, seat.id, QUESTION, late])
      : await pool.query(
          `INSERT INTO game_answers (league_id, player_id, question, episode, answer, answered_by, updated_at, late_at) SELECT $4, $5, $6, 1, $3::jsonb, $7, now(), CASE WHEN $8 THEN now() END WHERE ${inTime}
           ON CONFLICT (league_id, player_id, question, episode) DO UPDATE SET answer = game_answers.answer || EXCLUDED.answer, answered_by = EXCLUDED.answered_by, updated_at = now(), late_at = COALESCE(EXCLUDED.late_at, game_answers.late_at)`,
          [whenever, seasonId, JSON.stringify({ [a.key]: pick }), r.leagueId, seat.id, QUESTION, user.id, late]
        );
  if (!rowCount && pick !== null) throw new HttpError(409, "Picks closed when the show started");
  const picks = picksOf(await storedAnswers(r.leagueId));
  const mine = picks.get(seat.id)?.[a.key] ?? null;
  return { key: a.key, pick: picks.get(seat.id)?.[a.key] ?? null, ...sharesOf(r, picks, a.key, up, mine, false), guesses: withLeft(ballotOf(list, {}, {}, r.way), picks.get(seat.id), seat.id).left };
}

/** Out of a hat: everybody's films, dealt now. Once: whoever presses it second finds it done, and whoever comes in after is dealt theirs as they do. */
export async function dealHands(user: SessionUser, seasonId: string, league: unknown): Promise<{ dealt: number }> {
  const r = await readBallot(user, seasonId, league);
  if (r.way.films !== "hat") throw new HttpError(409, "Nothing’s dealt in this one");
  if (!r.me) throw new HttpError(403, "You’re not in this one");
  let dealt = 0;
  await withLeagueLock(r.leagueId, async (s, db) => {
    dealt = await keepHands(db, r.leagueId, s, { by: user.id });
  });
  if (!dealt && !Object.keys(filmsHeld(await storedAnswers(r.leagueId))).length) throw new HttpError(409, seats(r).filter((p) => !p.disabled).length < 2 ? "It takes two of you" : "There’s nothing to deal yet");
  return { dealt };
}

// ---------- somebody in the room with no phone ----------

/** A name typed in on your phone: a seat of their own in the game with no account, whose picks you make till the show starts. */
export async function addHere(user: SessionUser, seasonId: string, league: unknown, raw: unknown): Promise<{ id: string; name: string }> {
  const r = await readBallot(user, seasonId, league);
  if (r.solo) throw new HttpError(403, "Only in a game with friends");
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > MAX_NAME) throw new HttpError(400, name ? `Keep it under ${MAX_NAME + 1} letters` : "What’s their name?", { field: "name" });
  if (await nameWontDo(name)) throw new HttpError(400, "Not that one. Try another.", { field: "name" });
  let id = "";
  await withLeagueLock(r.leagueId, (s) => {
    if (!r.ownPace && r.startsAt && r.startsAt.getTime() <= Date.now()) throw new HttpError(409, "Picks closed when the show started");
    if (s.players.filter((p) => p.phone === user.id && !p.disabled).length >= MOST_HERE) throw new HttpError(409, `${MOST_HERE} on one phone is the most`);
    if (s.players.some((p) => !p.disabled && plain(p.name) === plain(name))) throw new HttpError(409, "Somebody’s called that already", { field: "name" });
    const p = StateLogic.addPlayer(s, name) as Player;
    p.phone = user.id;
    // (Nobody's late to a ballot that hasn't started, whatever an own-pace game makes of somebody new.)
    delete p.ghost;
    id = p.id;
  });
  return { id, name };
}
/** Taken off again, picks and all, by whoever's phone they're on, till the show starts. After that it's whoever runs the game's to do, as with anybody. */
export async function dropHere(user: SessionUser, seasonId: string, league: unknown, seat: unknown): Promise<{ ok: true }> {
  const r = await readBallot(user, seasonId, league);
  await withLeagueLock(r.leagueId, async (s, db) => {
    const p = s.players.find((x) => x.id === seat && x.phone === user.id);
    if (!p) throw new HttpError(404, "They aren’t on your phone");
    if (!r.ownPace && r.startsAt && r.startsAt.getTime() <= Date.now()) throw new HttpError(409, "The show’s started: they’re in it now");
    StateLogic.removePlayer(s, p.id);
    await db.query("DELETE FROM game_answers WHERE league_id = $1 AND player_id = $2", [r.leagueId, p.id]);
  });
  return { ok: true };
}

// ---------- the night ----------

export interface Night {
  /** The awards this was about, as they stand for you now. */
  awards: (Pick<BallotAward, "key" | "covered" | "won" | "left" | "deserved"> & Partial<Pick<BallotAward, "pick" | "picked" | "on">>)[];
  people: BallotPerson[];
  settledBy: string | null;
  waits: number;
  ended: boolean;
  favorites: Favorites | null;
}
async function nightFor(r: Read, keys: string[], at: number | null): Promise<Night> {
  const [list, rows] = await Promise.all([askableAwards(r.seasonId), storedAnswers(r.leagueId)]);
  const picks = picksOf(rows);
  const [t, said] = await Promise.all([asTold(r, list, at), saidOf(r)]);
  const mine = ballotIn(r, t, picks, r.me ?? "");
  const awards = t.ballot.filter((q) => keys.includes(q.id)).map((q) => ({ key: q.id, covered: t.covered.has(q.id), left: q.id in mine.left, ...(r.way.films && filmShares(r, t, picks, q.id)), won: wonBy(t.won.get(q.id), q, mine.had[q.id], list.find((a) => a.key === q.id)!), deserved: deservedFor(r, t, said, q.id) }));
  return { awards, ...peopleOf(r, picks, t, list) };
}
/** Who won one, as somebody in the room has just seen it, or taken back (none): for their couch, or for a guest's own screen. */
export async function sayAward(user: SessionUser, seasonId: string, body: { league?: unknown; award?: unknown; winners?: unknown; at?: unknown }): Promise<Night> {
  const r = await readBallot(user, seasonId, body.league, { watching: true });
  if (!r.couchId) throw new HttpError(409, "That game isn’t on a couch");
  await sayWon(user, seasonId, r.couchId, body.award, body.winners, { guest: r.guest });
  return nightFor(r, [String(body.award)], clock(body.at));
}
/** One uncovered, or (`"all"`) everything that's in. */
export async function openAward(user: SessionUser, seasonId: string, body: { league?: unknown; award?: unknown; at?: unknown }): Promise<Night> {
  const r = await readBallot(user, seasonId, body.league, { watching: true });
  const keys = await openAwards(user, seasonId, r.couchId, body.award, clock(body.at));
  return nightFor(r, body.award === "all" ? keys : [String(body.award)], clock(body.at));
}
/**
 * Who should have won one, said, changed or (null) taken back: yours, whatever game you said it in, and only once you've been told who did. It's nobody's pick and pays nobody. Should the winner be taken
 * back, it's kept, and covered with the winner till that's told again.
 */
export async function sayDeserved(user: SessionUser, seasonId: string, body: { league?: unknown; award?: unknown; pick?: unknown }): Promise<Pick<BallotAward, "key" | "deserved">> {
  const r = await readBallot(user, seasonId, body.league, { watching: true });
  if (!r.me) throw new HttpError(403, "You’re not in this one");
  const list = await askableAwards(seasonId);
  const a = list.find((x) => x.key === body.award);
  if (!a) throw new HttpError(404, "No such award");
  if (body.pick !== null && !a.nominees.some((n) => n.state === "in" && n.key === body.pick)) throw new HttpError(400, "Pick one of them");
  const t = await asTold(r, list, null);
  if (!knows(r, t.told, a.key)) throw new HttpError(409, "See who won it first");
  if (body.pick === null) await pool.query("DELETE FROM award_deserved WHERE user_id = $1 AND season_id = $2 AND award_key = $3", [user.id, seasonId, a.key]);
  else
    await pool.query(
      "INSERT INTO award_deserved (user_id, season_id, award_key, key) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, season_id, award_key) DO UPDATE SET said_at = CASE WHEN award_deserved.key = EXCLUDED.key THEN award_deserved.said_at ELSE now() END, key = EXCLUDED.key",
      [user.id, seasonId, a.key, body.pick]
    );
  return { key: a.key, deserved: deservedFor(r, t, await saidOf(r), a.key) };
}
/** The broadcast's clock as a page sends it: a number, or now. */
export const clock = (at: unknown): number | null => (typeof at === "number" && Number.isFinite(at) ? at : null);
