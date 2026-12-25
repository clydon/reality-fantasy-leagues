import crypto from "crypto";
import { publicMediaSrc } from "@/lib/game/selectors";
import { heldBy, heldNames, nightOf, type SaidReader } from "@/lib/game/said";
import { boxFor, CHAT_MOST, CHAT_PAGE, newestOf, placedAt, placeFrom, standOpen, type Placed } from "@/lib/game/one-chat";
import { howMany, talkers, tell, twoOf } from "@/lib/game/told-night";
import { showWords, type ShowWords } from "@/lib/game/show-words";
import type { ChatReaction } from "@/lib/game/types";
import type { Gif } from "@/lib/game/watch-along";
import { artOf } from "@/lib/sports/league-art";
import { leagueName } from "@/lib/sports/matchup";
import { isSuperAdminUser, isUuid, type SessionUser } from "./auth-helpers";
import { authorName, editMessage, messageText, withReactions } from "./chat";
import { chatScope, editInChat } from "./couch-chat";
import { couchMembers, requireCouch, type CouchMember, type CouchRole } from "./couches";
import { HttpError, pool } from "./db";
import { gifFrom, type GifSource } from "./gifs";
import { sharesSql } from "./guard";
import { ghostOn } from "./late-join";
import { LEAGUE_SEASON_JOIN } from "./league-season";
import { markRoomRead, roomAs } from "./league-chat";
import { minutesScored } from "./live-results";
import { seasonMarks } from "./marks";
import { notifyCouchChat } from "./push-events";
import { couchRoom, couchState, couchUnread, lastOut, lastOutOf, leaguesTalked, linesIn, linesOn, lineToChange, nightsOf, onGame, onNight, readerAt, roomState, schedulesKept, unreadIn, type EpisodeLine, type NightAt, type Room, type SaidRow } from "./said";
import { openLine, writeLine } from "./said-write";
import { games, seasonHeaders, type SeasonHeader } from "./show-space";

// The one Chat (docs/PLAN-talk.md slice 4; GET/POST /api/couches/[id]/chat): everything the couch says to each other, every show in it, or one show's
// (`season`: its Chat tab). A night is a card that opens its episode; one that waits for you is a row that says whose, and at which episode;
// a sport's game talked about is a card too, for whoever follows its league; the rest are lines. The words come from said.ts alone, and the order is
// lib/game/one-chat.ts's.
//
// Its poll (every 5 s while it's open, docs/HOSTING.md) sends the version it has, worked out in the database over what they may read, so one
// more line that waits changes nothing.

/** Who's asking about a couch's Chat, and where they are on everything it's about. */
interface Asking {
  user: SessionUser;
  couchId: string;
  role: CouchRole | "viewer";
  /** The couch's people, in its own order. */
  people: CouchMember[];
  /** The shows they follow, or play on this couch, never a sport's; and with it the one they've opened, though they don't. */
  shows: Map<string, SaidReader>;
  /** Of those, the ones whose conversation is closed to them till they've caught up (a ghost). */
  out: string[];
  /** The shows somebody runs a game of theirs on here, whose lines they can remove. */
  runs: Set<string>;
  /** How far each of the others is on a show, of those who share it. */
  others: Map<string, { id: string; seen: number }[]>;
  outs: Map<string, { number: number; at: number }>;
  /** The shows they watch privately: never named to the couch as what a line waits for. */
  quiet: Set<string>;
  leagues: string[];
}

/** `readOnly`: an admin looking as them, whose marks aren't kept. */
async function askingOf(user: SessionUser, couchId: string, season: string | null, readOnly = false): Promise<Asking> {
  if (!isUuid(couchId)) throw new HttpError(404, "Couch not found");
  if (season && !isUuid(season)) throw new HttpError(404, "Season not found");
  const role = await requireCouch(user, couchId);
  const [members, here, { rows }, leagues] = await Promise.all([
    couchMembers([couchId]),
    games(user.id, { couchIds: [couchId] }),
    // What each of the couch follows, where they share it, and what I play here; never a sport's season, whose talk is its league's.
    pool.query(
      `SELECT f.user_id, f.season_id, f.seen_through AS seen, f.private FROM show_follows f JOIN couch_members cm ON cm.user_id = f.user_id AND cm.couch_id = $1
         JOIN show_seasons ss ON ss.id = f.season_id JOIN shows s ON s.id = ss.show_id
        WHERE f.following AND s.kind <> 'sport' AND (f.user_id = $2 OR ${sharesSql("where", "f.user_id", "f.season_id")})
       UNION ALL
       SELECT m.user_id, ss.id, NULL, false FROM league_memberships m JOIN leagues l ON l.id = m.league_id ${LEAGUE_SEASON_JOIN}
        WHERE m.user_id = $2 AND l.couch_id = $1 AND l.deleted_at IS NULL AND s.kind <> 'sport'
       UNION ALL
       SELECT NULL, ss.id, NULL, false FROM show_seasons ss WHERE ss.id = $3::uuid`,
      [couchId, user.id, season]
    ),
    leaguesTalked(user.id, couchId),
  ]);
  if (season && !rows.some((r) => r.user_id === null)) throw new HttpError(404, "Season not found");
  const mine = [...new Set(rows.filter((r) => r.user_id === user.id || r.user_id === null).map((r) => r.season_id as string))];
  const on = new Map(mine.map((id) => [id, here.filter((g) => g.seasonId === id)] as const));
  const schedules = await schedulesKept(mine);
  const [marks, ghost] = await Promise.all([seasonMarks(user.id, mine, schedules, { readOnly }), ghostOn(user.id, new Map([...on].map(([id, gs]) => [id, gs.map((g) => g.leagueId)])))]);
  const others = new Map<string, { id: string; seen: number }[]>();
  for (const r of rows) if (r.user_id && r.user_id !== user.id) others.set(r.season_id, [...(others.get(r.season_id) ?? []), { id: r.user_id, seen: r.seen ?? 0 }]);
  return {
    user,
    couchId,
    role,
    people: members.get(couchId) ?? [],
    shows: new Map(mine.filter((id) => !ghost.has(id)).map((id) => [id, readerAt(user.id, marks.get(id) ?? 0, schedules.get(id)?.episodes ?? [])])),
    out: [...ghost],
    runs: new Set([...on].filter(([, gs]) => gs.some((g) => g.yourRole === "commissioner" || g.yourRole === "admin")).map(([id]) => id)),
    others,
    outs: new Map(mine.flatMap((id) => ((last) => (last ? [[id, last] as const] : []))(lastOutOf(schedules.get(id)?.episodes ?? [])))),
    quiet: new Set(rows.filter((r) => r.user_id === user.id && r.private).map((r) => r.season_id as string)),
    leagues,
  };
}

const roomOf = (a: Asking, season: string | null = null): Room => couchRoom(a.user.id, { couchId: a.couchId, shows: a.shows, out: a.out, season });

/** Its lines on no night: what's drawn one by one, and answered to by an id. */
const looseOf = (room: Room, by: (t: string) => string): Room => ({ ...room, where: `${room.where} AND NOT ${by("chat_messages")}` });

const READ_LEAGUE = (n: number): [string, unknown[]] => [`(SELECT last_read_at FROM league_chat_reads WHERE couch_id = $1 AND league = $2 AND user_id = $${n - 1})`, []];

// ---------- what's sent ----------

/** A show on the row of posters, and as its lines and nights name it. */
export interface ChatShow {
  seasonId: string;
  /** "Survivor", and with its season where two of yours have the one name. */
  name: string;
  artUrl: string | null;
  backdropUrl: string | null;
  words: Pick<ShowWords, "episode" | "ep">;
  /** Somebody's said something there since you last looked. */
  unread: boolean;
}
/** A league you follow that the couch has talked about: its own Chat is another page. */
export interface ChatLeague {
  league: string;
  name: string;
  art: string;
  unread: boolean;
}

/** One of the lines that stand for a night. */
export interface CardLine {
  id: string;
  userId: string | null;
  name: string;
  /** Its minute; null once it was over, and on a sport's game, which has none of its own. */
  minute: number | null;
  sent: string;
  text: string;
  /** The last answer it got. */
  answer: { userId: string | null; name: string; text: string } | null;
  /** Whose moment it was said at, where somebody scored it as it happened and it's one person's. */
  moment: { name: string; photo: string | null } | null;
}

interface Card extends Placed {
  /** Whoever spoke, by id, in the order they first did. */
  who: string[];
  lines: CardLine[];
  /** How many more there are. */
  more: number;
}
/** An episode the couch talked about, that you've seen. */
export interface NightCard extends Card {
  kind: "night";
  seasonId: string;
  episode: number;
  airedAt: string | null;
}
/** A sport's game the couch talked about. */
export interface GameCard extends Card {
  kind: "game";
  league: string;
  event: string;
  name: string;
  beganAt: string | null;
}
/** One that waits for you: whose, and where it opens. It never moves, and never says more has come. */
export interface HeldRow extends Placed {
  kind: "held";
  held: string;
  seasonId: string | null;
  episode: number | null;
  league: string | null;
  event: string | null;
  name: string | null;
}
/** Anything else that was said. */
export interface LooseLine extends Placed {
  kind: "line";
  id: string;
  userId: string | null;
  /** What they go by now, as on the cards; what they went by then, once they've left the couch. */
  name: string;
  type: "message";
  text: string;
  gif?: Gif | null;
  sent: string;
  edited: boolean;
  reactions: Record<string, ChatReaction>;
  /** The show it was said on, or the league; neither for what was said to everybody. */
  seasonId: string | null;
  league: string | null;
  /** Yours, or on a show whose game you run: it can be edited or taken out. */
  can: boolean;
  /** One of yours to the couch that somebody can't read yet: who, by name, and what they've to see first. Only of those who share where they are. */
  waits?: { seasonId: string; episode: number; who: string[] };
}
export type ChatItem = NightCard | GameCard | HeldRow | LooseLine;

export interface OneChat {
  shows: ChatShow[];
  leagues: ChatLeague[];
  /** Something was said to the couch on no show since you last looked. */
  unread: boolean;
  items: ChatItem[];
  /** Where to read from for a page more; null when that's everything. */
  back: string | null;
  /** What the couch's box holds a line to, and who's still to see it, by name; null where nobody is, and on one show. */
  box: { seasonId: string; episode: number; behind: { id: string; name: string }[] } | null;
  you: { userId: string; canPost: boolean };
  gifs?: boolean;
  v: string;
}

// ---------- the read ----------

/** A night or a game with its place in the stream, before its words are read. */
type NightSpot = Placed & { kind: "night" | "game"; night: NightAt; league: string | null };
type Spot = NightSpot | HeldRow | (Placed & { kind: "line"; row: SaidRow; league: string | null });
const isNight = (x: Spot): x is NightSpot => x.kind === "night" || x.kind === "game";

/** The most of a night a card's lines are picked from: the whole of it where it stands open, its newest where it's a row. */
const NIGHT_MOST = 600;
const ROW_MOST = 40;

/** One league's talk here: its games, and what was said about none of them. */
async function leagueTalk(userId: string, couchId: string, league: string) {
  const room = await roomAs(userId, { couchId, league });
  const [state, nights] = await Promise.all([roomState(room), nightsOf(room, onGame)]);
  return { league, room, state, nights };
}

/** What a phone reading from `from` needs of the lines one by one: all from there on, and enough before it to say where one page more begins. */
async function looseFrom(room: Room, from: Placed | null): Promise<SaidRow[]> {
  if (!from) return (await linesIn(room, { need: 2 * CHAT_PAGE + 1 })).rows;
  const at = { at: from.at, id: "00000000-0000-0000-0000-000000000000" };
  const [on, before] = await Promise.all([linesIn(room, { need: CHAT_MOST, from: at }), linesIn(room, { need: CHAT_PAGE + 1, before: at })]);
  return [...before.rows, ...on.rows];
}

/**
 * The couch's Chat as this person may have it, or (`season`) a show's. With `v`, just { unchanged } when nothing they may read, nor who waits,
 * nor who the box would ask about, has changed. `from`: they've read back to there (`back` of an earlier answer).
 */
export async function readOneChat(
  user: SessionUser,
  couchId: string,
  o: { season?: string | null; v?: string | null; from?: string | null; readOnly?: boolean } = {}
): Promise<OneChat | { unchanged: true; v: string } | { out: true }> {
  const season = o.season ?? null;
  const a = await askingOf(user, couchId, season, o.readOnly);
  if (season && a.out.includes(season)) return { out: true };
  const room = roomOf(a, season);
  const all = season ? roomOf(a) : room;
  const [state, unread, leagues] = await Promise.all([
    couchState(room),
    a.role === "viewer" ? ([] as (string | null)[]) : couchUnread(all),
    Promise.all(a.leagues.map(async (l) => ({ ...(await leagueTalk(user.id, couchId, l)), unread: a.role !== "viewer" && (await leagueUnread(user.id, couchId, l)) }))),
  ]);
  const order = a.people.map((p) => p.userId);
  const nameOf = (id: string) => a.people.find((p) => p.userId === id)?.name ?? "";

  // Who waits, a night each.
  const waiting = new Map<string, { season: string; episode: number; who: Set<string> }>();
  for (const h of state.held) {
    const episode = a.shows.has(h.season) ? nightOf(h.episode, a.shows.get(h.season)!) : null;
    if (episode === null) continue;
    const key = `held:${h.season}:${episode}`;
    const w = waiting.get(key) ?? { season: h.season, episode, who: new Set<string>() };
    w.who.add(h.user);
    waiting.set(key, w);
  }
  const schedules = await schedulesKept([...a.shows.keys()]);
  const airs = (id: string, n: number) => schedules.get(id)?.episodes.find((e) => e.number === n)?.airAt ?? schedules.get(id)?.dropAt ?? null;
  const row = (key: string, at: string | null, held: string, of: Partial<HeldRow>): HeldRow[] =>
    held ? [{ kind: "held", key, at: placedAt(at ?? 0), held, seasonId: null, episode: null, league: null, event: null, name: null, ...of }] : [];
  const held: HeldRow[] = [
    ...[...waiting].flatMap(([key, w]) => row(key, airs(w.season, w.episode), heldNames(namedBy(heldBy(w.who, order), nameOf)), { seasonId: w.season, episode: w.episode })),
    ...(season ? [] : leagues.flatMap((l) => l.state.held.flatMap((h) => (h.event ? row(`held:${l.league}:${h.event}`, h.at, heldNames(h), { league: l.league, event: h.event, name: h.name }) : [])))),
  ];

  const boxed = season || a.role === "viewer" ? null : boxFor([...a.shows.keys()].filter((id) => !a.quiet.has(id)).map((id) => ({ seasonId: id, out: a.outs.get(id)?.number ?? 0, airedAt: a.outs.get(id)?.at ?? 0, others: a.others.get(id) ?? [] })));
  const box = boxed && { ...boxed, behind: a.people.filter((p) => boxed.behind.includes(p.userId)).map((p) => ({ id: p.userId, name: p.name })) };
  // On another show's tab, a dot that comes: not on this one's, which is being read.
  const dots = season ? unread.filter((s) => s !== season).map(String).sort() : [];
  const v = crypto
    .createHash("md5")
    .update(JSON.stringify([state.v, held.map((h) => [h.key, h.held]), leagues.map((l) => [l.league, season ? l.unread : l.state.v]), box, dots, [...a.shows.keys()].sort(), marksOf(a), a.role]))
    .digest("hex");
  if (o.v === v) return { unchanged: true, v };

  const from = placeFrom(o.from);
  const [headers, nights, loose, looseOn] = await Promise.all([
    seasonHeaders([...a.shows.keys()]),
    nightsOf(room, onNight),
    looseFrom(looseOf(room, onNight), from),
    season ? [] : Promise.all(leagues.map(async (l) => ({ league: l.league, rows: await looseFrom(looseOf(l.room, onGame), from) }))),
  ]);

  // Everything by its place, then the words of only what's on the page.
  const spots: Spot[] = [
    ...nights.map((n): Spot => ({ kind: "night", key: `night:${n.season}:${n.episode}`, at: n.at, night: n, league: null })),
    ...(season ? [] : leagues.flatMap((l) => l.nights.map((n): Spot => ({ kind: "game", key: `game:${l.league}:${n.event}`, at: n.at, night: n, league: l.league })))),
    ...held,
    ...[{ league: null as string | null, rows: loose }, ...looseOn].flatMap((x) => x.rows.map((r): Spot => ({ kind: "line", key: `l:${r.id}`, at: placedAt(r.created_at), row: r, league: x.league }))),
  ];
  const { items, back } = newestOf(spots, from);
  const open = standOpen(items);
  const [cards, lines] = await Promise.all([
    cardsOf(a, room, new Map(leagues.map((l) => [l.league, l.room])), items.filter(isNight), open),
    withReactions(items.flatMap((x) => (x.kind === "line" ? [x.row] : []))),
  ]);
  const said = new Map(lines.map((r) => [r.id, r]));

  const moderates = a.role === "owner" || isSuperAdminUser(user);
  return {
    shows: showsOf(headers, a, new Set(unread)),
    leagues: leagues.map((l) => ({ league: l.league, name: leagueName(l.league), art: artOf(l.league).src, unread: l.unread })),
    unread: unread.includes(null),
    items: items.flatMap((x): ChatItem[] => {
      if (x.kind === "held") return [x];
      if (x.kind === "line") {
        const m = said.get(x.row.id)!;
        const who = m.user_id === user.id && m.said_in === "couch" && m.season_id && m.episode ? behindOn(a, m.season_id, m.episode) : [];
        return [
          {
            kind: "line", key: x.key, at: x.at, id: m.id, userId: m.user_id, name: (m.user_id && nameOf(m.user_id)) || m.author_name, type: "message", text: m.text, ...(m.gif ? { gif: m.gif } : {}),
            sent: new Date(m.created_at).toISOString(), edited: !!m.edited_at, reactions: m.reactions, seasonId: x.league || m.said_in === "couch" ? null : m.season_id, league: x.league,
            can: a.role !== "viewer" && (m.user_id === user.id || moderates || (!!m.season_id && a.runs.has(m.season_id))),
            ...(who.length && m.season_id && m.episode ? { waits: { seasonId: m.season_id, episode: m.episode, who } } : {}),
          },
        ];
      }
      const card = cards.get(x.key);
      if (!card) return [];
      return x.kind === "night"
        ? [{ kind: "night", key: x.key, at: x.at, seasonId: x.night.season!, episode: x.night.episode!, airedAt: airs(x.night.season!, x.night.episode!), ...card }]
        : [{ kind: "game", key: x.key, at: x.at, league: x.league!, event: x.night.event!, name: x.night.name ?? "A game", beganAt: x.night.began, ...card }];
    }),
    back,
    box,
    you: { userId: user.id, canPost: a.role !== "viewer" },
    v,
  };
}

/** How far each of the others is, in an order that doesn't move: what a line of yours says it waits for goes by it. */
const marksOf = (a: Asking) => [...a.others].flatMap(([season, who]) => who.map((o) => `${season}:${o.id}:${o.seen}`)).sort();

/** Who hasn't seen an episode, by name, in the couch's order: of those who share how far they are. */
const behindOn = (a: Asking, season: string, episode: number): string[] => {
  const ids = new Set((a.others.get(season) ?? []).filter((o) => o.seen < episode).map((o) => o.id));
  return a.people.filter((p) => ids.has(p.userId)).map((p) => p.name);
};

/** heldBy's ids by name. */
const namedBy = (h: ReturnType<typeof heldBy>, nameOf: (id: string) => string) => ({ ...h, who: h.who.map(nameOf) });

/** The posters: the last to air first. */
function showsOf(headers: Map<string, SeasonHeader>, a: Asking, unread: Set<string | null>): ChatShow[] {
  const plain = (h: SeasonHeader) => h.show.name.replace(/\s*\([^)]*\)\s*$/, "");
  const list = [...headers.values()].filter((h) => a.shows.has(h.seasonId));
  const twice = (n: string) => list.filter((h) => plain(h) === n).length > 1;
  return list
    .sort((x, y) => (a.outs.get(y.seasonId)?.at ?? 0) - (a.outs.get(x.seasonId)?.at ?? 0) || plain(x).localeCompare(plain(y)))
    .map((h) => {
      const w = showWords(h.show.terms, h.gameNames);
      return { seasonId: h.seasonId, name: twice(plain(h)) && h.seasonNumber ? `${plain(h)} ${h.seasonNumber}` : plain(h), artUrl: h.show.artUrl, backdropUrl: h.show.backdropUrl, words: { episode: w.episode, ep: w.ep }, unread: unread.has(h.seasonId) };
    });
}

/** The nights on the page, as cards: the lines that stand for each, whose moments they were said at, who spoke, and how many more there are. */
async function cardsOf(a: Asking, room: Room, leagues: Map<string, Room>, spots: NightSpot[], open: Set<string>): Promise<Map<string, Omit<Card, keyof Placed>>> {
  const out = new Map<string, Omit<Card, keyof Placed>>();
  const ask = (list: NightSpot[]) => list.map((x) => ({ season: x.night.season, episode: x.night.episode, event: x.night.event, most: open.has(x.key) ? NIGHT_MOST : ROW_MOST }));
  const shows = spots.filter((x) => x.kind === "night");
  const lit = shows.filter((x) => open.has(x.key));
  const [told, minutes, { rows: cast }, ...games] = await Promise.all([
    linesOn(room, ask(shows)),
    Promise.all(lit.map((x) => minutesScored(a.user.id, x.night.season!, x.night.episode!, a.couchId))),
    lit.length ? pool.query("SELECT season_id, name, photo_url AS photo FROM season_cast WHERE season_id = ANY($1::uuid[])", [lit.map((x) => x.night.season)]) : { rows: [] },
    ...[...leagues].map(async ([league, r]) => ((list) => linesOn(r, ask(list)).then((lines) => list.map((x, i) => [x, lines[i]] as const)))(spots.filter((x) => x.league === league))),
  ]);
  const card = (x: NightSpot, { lines, n }: { lines: EpisodeLine[]; n: number }) => {
    if (!lines.length) return;
    const known = x.kind === "night" ? (minutes[lit.indexOf(x)] ?? []) : [];
    const night = tell(known.map((m, i) => ({ key: String(i), at: m.at })), lines.map((l) => ({ ...l, taps: Object.values(l.emoji).reduce((k, who) => k + who.length, 0) })));
    // Three on a big night; one where it's a row.
    const two = twoOf(night, a.user.id, open.has(x.key) ? (howMany(night) > 20 ? 3 : 2) : 1);
    const shown = two.length
      ? two.map(({ said: { line, answers }, moment }): CardLine => {
          const last = answers[answers.length - 1];
          const people = moment === null ? [] : known[Number(moment)].people;
          return {
            id: line.id, userId: line.userId, name: line.name, minute: line.at, sent: line.sent, text: line.text,
            answer: last ? { userId: last.userId, name: last.name, text: last.text || "GIF" } : null,
            moment: people.length === 1 ? { name: people[0], photo: publicMediaSrc(cast.find((c) => c.season_id === x.night.season && c.name === people[0])?.photo) } : null,
          };
        })
      : // Nothing but GIFs: who sent one.
        [((l): CardLine => ({ id: l.id, userId: l.userId, name: l.name, minute: l.at, sent: l.sent, text: "Sent a GIF", answer: null, moment: null }))(lines[lines.length - 1])];
    // (A game's lines have no minute to stand by: as they were said.)
    if (x.kind === "game") shown.sort((p, q) => (p.sent < q.sent ? -1 : 1));
    out.set(x.key, { who: talkers(lines), lines: shown, more: Math.max(0, n - shown.reduce((k, l) => k + 1 + Number(!!l.answer), 0)) });
  };
  shows.forEach((x, i) => card(x, told[i]));
  for (const [x, lines] of games.flat()) card(x, lines);
  return out;
}

const leagueUnread = async (userId: string, couchId: string, league: string): Promise<boolean> => (await unreadIn(await roomAs(userId, { couchId, league }), READ_LEAGUE)) > 0;

/** Whether anything's been said on the couch since they last looked, on any show or none, or in a league they follow (Home's way in: a dot). */
export async function anyUnread(user: SessionUser, couchId: string, readOnly = false): Promise<boolean> {
  const a = await askingOf(user, couchId, null, readOnly);
  if (a.role === "viewer") return false;
  const [shows, leagues] = await Promise.all([couchUnread(roomOf(a)), Promise.all(a.leagues.map((l) => leagueUnread(user.id, couchId, l)))]);
  return shows.length > 0 || leagues.includes(true);
}

// ---------- saying something ----------

/**
 * Says something to the couch, on no show in particular. `hold`: the show whose last episode out it waits for (the read's `box`); null, it waits for
 * nobody. Held to that episode and never to how far its writer says they've seen: people talk about one before they've marked it.
 */
export async function sayToCouch(user: SessionUser, couchId: string, body: { text?: unknown; gif?: unknown; hold?: unknown }, src?: GifSource | null): Promise<{ id: string }> {
  const a = await askingOf(user, couchId, null);
  if (a.role === "viewer") throw new HttpError(403, "Only people on the couch can post here");
  let gif: Gif | null = null;
  if (body.gif !== undefined && body.gif !== null) {
    if (!src) throw new HttpError(409, "GIFs aren't on here");
    gif = gifFrom(src, body.gif);
    if (!gif) throw new HttpError(400, "That GIF isn't one of KLIPY's");
  }
  const text = gif ? "GIF" : messageText(body.text);
  const hold = typeof body.hold === "string" && body.hold ? body.hold : null;
  // One they don't follow any more, or that isn't there: said to nobody rather than to everybody.
  if (hold && !a.shows.has(hold)) throw new HttpError(409, "That show isn't one of yours any more. Look again before you send it.");
  const episode = hold ? (a.outs.get(hold)?.number ?? 0) : 0;
  const seasonId = episode ? hold : null;
  const who = user as SessionUser & { name: string; username?: string | null };
  const m = await writeLine(pool, { user: who, couchId, seasonId, saidIn: "couch", episode, text, gif });
  notifyCouchChat({ messageId: m.id, authorId: user.id, authorName: authorName(who), text, couchId, seasonId, saidIn: "couch" });
  return { id: m.id };
}

/** One of its lines (never one on a night or a game, which is its own page's), for an emoji, an edit or a delete: 404 for one that isn't there, and
 *  for one they may not read. `moderator`: they own the couch, or run a game on its show. */
export async function lineOnChat(user: SessionUser, couchId: string, id: string, season: string | null): Promise<Awaited<ReturnType<typeof lineToChange>> & { moderator: boolean }> {
  const a = await askingOf(user, couchId, season);
  if (a.role === "viewer") throw new HttpError(403, "Only people on the couch can do that");
  const rooms = [async () => looseOf(roomOf(a, season), onNight), ...(season ? [] : a.leagues.map((league) => async () => looseOf(await roomAs(user.id, { couchId, league }), onGame)))];
  for (const room of rooms) {
    const line = await lineToChange(await room(), id).catch((e) => {
      if (e instanceof HttpError && e.status === 404) return null;
      throw e;
    });
    if (line) return { ...line, moderator: a.role === "owner" || isSuperAdminUser(user) || (!!line.season_id && a.runs.has(line.season_id)) };
  }
  throw new HttpError(404, "Message not found");
}

/** One of theirs that waits for somebody, said to the couch: it waits for nobody now, as if they'd said "Show it now". Its writer's alone to do. */
export async function openOnChat(user: SessionUser, line: Awaited<ReturnType<typeof lineOnChat>>, id: string): Promise<void> {
  if (line.user_id !== user.id || line.said_in !== "couch") throw new HttpError(403, "Only whoever said it can show it now");
  await openLine(id);
}

/** Its new words, by whoever may change it: held as one typed now would be, on its show, or for the show it waits for. */
export async function editOnChat(by: SessionUser, couchId: string, line: Awaited<ReturnType<typeof lineOnChat>>, id: string, text: unknown) {
  if (line.season_id && line.said_in !== "couch") return editInChat(by, await chatScope(by, line.season_id, couchId), line, id, text);
  return editMessage(id, text, line.season_id ? { episode: await lastOut(line.season_id), authorSeen: null } : undefined);
}

/** They've looked at the couch's Chat up to `at` (the newest thing on it): every show on it, its leagues and what was said on none. Forward
 *  only, and never past now. */
export async function markChatRead(user: SessionUser, couchId: string, at: unknown): Promise<void> {
  const a = await askingOf(user, couchId, null);
  if (a.role === "viewer") return;
  const parsed = typeof at === "string" ? new Date(at) : new Date();
  const when = (Number.isNaN(parsed.getTime()) ? new Date() : parsed).toISOString();
  await Promise.all([
    pool.query("UPDATE couch_members SET chat_read_at = GREATEST(chat_read_at, LEAST($3::timestamptz, now())) WHERE couch_id = $1 AND user_id = $2", [couchId, user.id, when]),
    pool.query(
      `INSERT INTO couch_chat_reads (couch_id, season_id, user_id, last_read_at) SELECT $1, s.id, $2, LEAST($4::timestamptz, now()) FROM unnest($3::uuid[]) AS s(id) ORDER BY s.id
       ON CONFLICT (couch_id, season_id, user_id) DO UPDATE SET last_read_at = GREATEST(couch_chat_reads.last_read_at, EXCLUDED.last_read_at)`,
      [couchId, user.id, [...a.shows.keys()], when]
    ),
    ...a.leagues.map((league) => markRoomRead(user.id, { couchId, league, role: a.role, moderator: false }, at)),
  ]);
}
