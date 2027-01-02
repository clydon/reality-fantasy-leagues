// Channels, the hub (docs/PLAN-hub.md; the rules: docs/design-round/hub-channels.md): what every show says, what it asks, who's where on it,
// and the row's order, from the home read alone; my place in a game and who's in something now join it when the couch's read lands, and
// nothing they bring moves what's there. Pure (tests/hub-channels.test.js): src/new/hub/channels/ draws it.
//
// Spoilers: a mark is someone's who shares it (the home read leaves out the rest), and an episode past mine is a number and who, never what.
// A sport's channels, and each league's line, are ./sports.ts's: hubOf puts them in the row beside the shows', by the same rules.
import { dayOnly, dayPoint } from "@/lib/game/day-only";
import { frameWindow, splitFrame } from "@/lib/art-frame";
import { SETTLED_MS } from "@/lib/game/chat-fold";
import { allOutWords, epCount, epName, epTitle, isOneNight, nightWords, showWords } from "@/lib/game/show-words";
import { nightDue, type Gif } from "@/lib/game/watch-along";
import { dayDiff, hourOf } from "@/new/clock";
import { plainName } from "@/new/couch/where";
import type { Couch, CouchHub, GameRef, Home, HomeShow, Move, PlayingGame, WatchPlan } from "@/new/data";
import { ordinal, ownName } from "@/new/games";
import { moveHref } from "@/new/hub/move-href";
import { movesByDue, showOfMove } from "@/new/hub/due";
import { paths } from "@/new/routes";
import { draftRoomPage } from "@/new/show/draft-words";
import { moveCard } from "@/new/show/moves";
import { gameDoor, toTheMove } from "@/new/sports/door";
import { wonWords } from "./ended";
import { missedHere } from "./missed";
import { readyQuestions } from "./questions";
import { aboutOf, leagueLines, rankOf, sportChannels, startsAt, theTeam, type LeagueLine, type SportChannel, type Sports } from "./sports";
import { agoOf, byWords, cap, DAY, finishedWords, HOUR, JUST, MIN, names, newOut, NOW_KINDS, shortDay, SOON, startsIn, when } from "./words";
import { seasonTail } from "@/lib/game/season-name.js";
import { oneNight } from "@/lib/game/listing";

/** A season this long over before you got to it has no dates on it. */
const OLD = 540 * DAY;
/** How long a season you played stays in the row once you've finished it. */
const JUST_OVER = 14 * DAY;
/** How long someone's having watched one stays the news. */
const WARM = 36 * HOUR;

export interface Person {
  id: string;
  name: string;
  you: boolean;
}

/** One of the things watched: a channel's show. */
export interface Watch {
  id: string;
  /** "Survivor", and with its season "Survivor 51". */
  name: string;
  full: string;
  /** Where it's from, where another edition of it is here too ("Australia"): its poster's own words don't say. */
  place: string | null;
  /** What the show calls an episode, and that short ("Ep"). */
  word: string;
  ep: string;
  /** Its wide picture (never a poster in its place), and where across it the middle of what matters is (0 to 1); its poster. */
  art: { src: string; x: number } | null;
  /** Who stands in that picture, cut out of it on our machine: how far down it their head is, how much of the name's letters they'd hide (0 to 1),
   *  and the two pictures it takes for them to stand in front of it; none of a crowd (`near` null), nor where there's no cut-out. */
  cut: { top: number; cover: number; near: string | null; far: string | null } | null;
  poster: string | null;
  yours: boolean;
  /** Your mark; null on what only the others watch. */
  mine: number | null;
  /** Who's on it and how far: you, then the furthest. */
  who: { p: Person; n: number; /** Behind, and not on the app since the last one came out: they may have seen it. */ away?: true }[];
  /** Watched at everyone's own pace, so its chat goes by how far each of us was (chat-fold.ts marksAuthor), not by what's out. */
  paced: boolean;
  /** The last one out (0: none yet), and how many there'll be. */
  out: number;
  total: number;
  /** Out, and not seen by you. */
  left: number;
  over: boolean;
  /** Its season was long over when you came to it: any night is its night. */
  old: boolean;
  year: number | null;
  /** The next one, or the one that's on. */
  next: { n: number; at: number | null; live: boolean } | null;
  /** When the last one came out; when you took it up, last moved on in it and finished it. */
  outAt: number | null;
  startedAt: number | null;
  movedAt: number | null;
  finishedAt: number | null;
  /** Your games on it, none archived. */
  games: GameRef[];
  home: HomeShow | null;
}

/** Someone moved on in a show. */
export interface News {
  key: string;
  p: Person;
  w: Watch;
  n: number;
  at: number;
  /** "just watched", or "watched last night". */
  verb: string;
  ago: string;
  /** You can ask about it (canAsk). */
  open: boolean;
}

/** The last thing someone said or sent about a show, up to where I am. `n`: its episode; null where they don't share where they are. */
export interface Said {
  key: string;
  p: Person;
  w: Watch;
  n: number | null;
  at: number;
  text: string | null;
  gif: Gif | null;
  /** Their GIF for the episode itself, not one sent in the chat. */
  react: boolean;
  /** The episode it's read on; null, the chat. */
  on: number | null;
}
/** Someone has something waiting further on than I am in a show of mine: who, and at which episode it opens; never what, nor how much. `note`:
 *  notes they left there for me, and how many. */
export interface Ahead {
  note?: true;
  key: string;
  p: Person;
  w: Watch;
  n: number;
  count?: number;
}

/** A note between me and someone, left at an episode: one I've reached (`mine` false), or one of mine. */
export interface Note {
  id: string;
  p: Person;
  w: Watch;
  n: number;
  text: string;
  at: number;
  mine: boolean;
  /** It's been read: by me, or (as far as they let me know) by them. When, for one of theirs. */
  opened: boolean;
  openedAt: number | null;
}

/** Someone's in something this minute: a show's episode, or a game (`w` null; `game`: which). */
export interface Now {
  p: Person;
  what: string;
  w: Watch | null;
  n: number | null;
  game: string | null;
}

/** The one thing to do on a channel. `due`: the screen's yellow. */
export type Act = { title: string; line: string; href: string; due: boolean } & (
  /** `at`: when it locks. */
  | { kind: "move"; soon: boolean; at: number | null }
  /** `end`: a season I played has just finished. */
  // `matchup`: a team's game to come, or a league's.
  | { kind: "reveal" | "final" | "draft" | "game" | "end" | "matchup" }
  /** Someone's into a season I've finished: a word left for them further on. */
  | { kind: "note"; to: Person }
  | { kind: "join" | "start"; faces: Person[] }
  /** `n`: the one to watch. `seen`: having seen it already. On a show I play, where that goes: its reveal, which asks first, and gets the
   *  results where there are none yet. On one I only watch it steps on the spot (null). `results`: they're in: never the loud thing, since
   *  someone who hasn't seen it would be spoiled by it. */
  | { kind: "watch"; faces: Person[]; n: number; seen: string | null; results: boolean }
);
export type WatchAct = Extract<Act, { kind: "watch" }>;

/** A show's channel. */
export interface Channel {
  kind: "show";
  id: string;
  w: Watch;
  /** What the show says, and under it how you're doing on it. */
  head: string;
  under: string | null;
  act: Act | null;
  /** The bar has something else first (a move, a reveal), and there's still one to watch: said under it, quieter. */
  also: WatchAct | null;
  /** How your game here stands, where nothing's asked of you. */
  standing: { name: string; fact: string; place: string | null; href: string } | null;
  /** Alone on it: the pace you're going at, or what's next. */
  pace: string | null;
  /** Its shortest word, under its poster. */
  tag: string;
  /** It has something for you: it throws its light; else it stands by. */
  lit: boolean;
  live: boolean;
  theirs: boolean;
  /** Someone who just did something on it; and, where they've just started what I finished, what it says already. */
  hot: News | null;
  told: Person | null;
  /** A game of yours here may still say how it stands, once the couch's read is in: its room is held till then. */
  waits: boolean;
  /** A season I've just finished, won. */
  won: boolean;
}

/** One of the row: a show's, a team's, or a league's. */
export type Chan = Channel | SportChannel;
export const isShow = (c: Chan): c is Channel => c.kind === "show";
/** Its whole name, and the short one: "Survivor 51", "Survivor"; "Jets at Patriots", "Patriots". */
export const fullOf = (c: Chan) => (isShow(c) ? c.w.full : c.full);
export const nameOf = (c: Chan) => (isShow(c) ? c.w.name : c.name);

export interface Hub {
  now: number;
  you: Person;
  friends: Person[];
  watches: Watch[];
  /** The channel it opens on, whatever the row's order became. */
  lead: string | null;
  row: Chan[];
  /** What the phone has of my sport; null with none, or while it's on its way. */
  sports: Sports | null;
  /** Each league of mine in one line, under the row. */
  leagues: LeagueLine[];
  /** Seasons everyone's done with: the shelf at the row's end. */
  finished: Watch[];
  /** How many moves are due, everywhere. */
  dueCount: number;
  /** The soonest on a show, and on a sport (`chan`: the channel it's on, or null while that isn't known). */
  due: { move: Move; w: Watch; title: string; by: string; at: number | null; href: string } | null;
  sportDue: { move: Move; title: string; by: string; at: number | null; href: string; chan: string | null } | null;
  news: News[];
  hot: News | null;
  here: Now[];
  plans: WatchPlan[];
  /** What the others said and sent, the newest first; my own GIFs, which stand beside theirs; and what waits, the soonest first. */
  said: Said[];
  sent: Said[];
  ahead: Ahead[];
  /** Notes I've reached, and mine, the newest first; and whether I may leave one (someone who keeps where they are to themselves can't: it says so). */
  notes: Note[];
  leaves: boolean;
  /** The couch's read is in: what it says is all there is. */
  read: boolean;
}

/** An edition's country in words, but for the one people here mean without saying. */
const placeName = (code: string | undefined) => {
  if (!code || code === "US") return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "region", style: "short" }).of(code) ?? null;
  } catch {
    return null;
  }
};

const time = (s: string | null | undefined) => (s ? Date.parse(s) : null);

/** Words of ours a fact can open on, small inside a sentence; anything else (somebody's name, "Ep 6") keeps its capital. */
const OURS = /^(?:with|tied|level|leading|ahead|behind|safe|at risk|out|still|starts|through|finale|bank|worth|beat|lost|playing|up|down|in|missed|nobody|you|your|the|one|no|last)\b/i;
const small = (s: string) => (OURS.test(s) ? `${s.charAt(0).toLowerCase()}${s.slice(1)}` : s);
/** What's coming, never how you stand ("Finale next", "Ep 6 counts double"): last, and only where it fits. */
const COMING = /^(?:Finale (?:next|counts\b.*)|\S+ \d+ counts\b.*)$/;
/** About what one line takes. */
const SENTENCE = 50;
const partsOf = (fact: string | null | undefined) => (fact ?? "").split(" · ").filter(Boolean);

/** Your place in a game as a sentence ("You're 2nd, 7 points behind Riley", "You and Jordan are 1st, 1.75 points ahead"), or how it stands where a
 *  place isn't the point ("2 lives, safe"). */
export function placeSentence(g: Pick<PlayingGame, "rank" | "chip" | "fact">): string | null {
  const all = partsOf(g.fact);
  if (!all.length) return null;
  const own = all.filter((x) => !COMING.test(x));
  const coming = all.filter((x) => COMING.test(x));
  let lead: string;
  let rest = own;
  if (g.rank && /^(?:tied )?\d+(?:st|nd|rd|th)$/i.test(g.chip ?? "")) {
    const place = `${g.rank.startsWith("T") && !/^tied/i.test(own[0] ?? "") ? "tied " : ""}${ordinal(Number(g.rank.replace(/^T/, "")))}`;
    const overall = /^overall$/i.test(own[0] ?? "") ? " overall" : "";
    if (overall) rest = own.slice(1);
    // Couch teams: yours by its people. A tie: with whom, before anything else.
    if (/^You(?:,| and) /.test(rest[0] ?? "")) lead = `${rest.shift()} are ${place}`;
    else if (/^with /i.test(rest[0] ?? "")) lead = `You’re ${place}${overall} ${small(rest.shift()!)}`;
    else lead = `You’re ${place}${overall}`;
  } else {
    if (g.chip && !all.join(", ").toLowerCase().includes(g.chip.toLowerCase())) lead = g.chip;
    else lead = rest.shift() ?? coming.shift()!;
  }
  let said = [lead, ...rest.slice(0, 1).map(small)].join(", ");
  for (const x of [...rest.slice(1), ...coming].map(small)) if (said.length + x.length + 2 <= SENTENCE) said += `, ${x}`;
  return said;
}

/** What's said of a game beside its place: its fact; with no place to say (playing alone, nobody to be ahead of: lane 7 part 19), its own number first
 *  ("24 points, through Ep 5"). */
export const factOf = (g: Pick<PlayingGame, "rank" | "chip" | "fact" | "line">): string => (g.rank ? null : placeSentence(g)) || partsOf(g.fact || g.line).map((x, i) => (i ? small(x) : x)).join(", ");

// ---------- the shows ----------

type Raw = Home["shows"][number] | Home["couchShows"][number];

function watchOf(raw: Raw, home: HomeShow | null, people: { p: Person; at: Record<string, number>; moved?: Record<string, string>; away?: string[] }[], now: number, played: boolean): Watch {
  const name = plainName(raw.show.name);
  const words = showWords(raw.show.terms);
  const out = raw.latestAired;
  // Everything as it comes (no spoiler protection): up to the last one out.
  const mine = home ? (home.seenThrough ?? out) : null;
  const who = people
    .flatMap(({ p, at, away, moved }): Watch["who"] => (p.you ? (mine == null ? [] : [{ p, n: mine }]) : at[raw.seasonId] != null ? [{ p, n: at[raw.seasonId], ...(away?.includes(raw.seasonId) && !((time(moved?.[raw.seasonId]) ?? 0) > (time(raw.latestAt) ?? 0)) ? { away: true as const } : {}) }] : []))
    .sort((a, b) => Number(b.p.you) - Number(a.p.you) || b.n - a.n);
  // Its last one's out and nothing's to come: over, however long its listing takes to say so (a finale's season stayed "airing" for days).
  const over = raw.status === "completed" || (!raw.upNext && !!raw.episodeCount && out >= raw.episodeCount);
  const at = time(raw.upNext?.airAt);
  const began = raw.premiereDate ? Date.parse(`${raw.premiereDate.slice(0, 10)}T12:00:00Z`) : null;
  const behind = mine == null ? 0 : Math.max(0, out - mine);
  const wide = splitFrame(raw.show.backdropUrl);
  // What the desk framed, in a crop as tall as the phone's.
  const seen = wide.frame && frameWindow(wide.frame, 16 / 9, 390 / 640);
  const cut = wide.src ? raw.show.cut : undefined;
  const cutSrc = (side: "near" | "far") => (cut?.v ? `/api/shows/${raw.show.id}/cut?side=${side}&v=${cut.v}` : null);
  return {
    id: raw.seasonId,
    name,
    full: `${name}${seasonTail(raw)}`,
    place: null,
    word: words.episode,
    ep: words.ep.length > 1 ? words.ep : words.episode,
    art: wide.src ? { src: wide.src, x: seen ? seen.left + seen.width / 2 : (cut?.x ?? 0.5) } : null,
    cut: cut ? { top: cut.top, cover: cut.cover, near: cutSrc("near"), far: cutSrc("far") } : null,
    poster: splitFrame(raw.show.artUrl).src,
    yours: !!home,
    mine,
    who,
    paced: raw.release === "binge" || (raw.status === "completed" && !played && raw.latestAt != null && now - Date.parse(raw.latestAt) >= SETTLED_MS),
    out,
    total: Math.max(raw.episodeCount ?? 0, out),
    // A talk show is tonight's: nobody catches up on forty of them.
    left: oneNight(raw.show.kind) ? Math.min(1, behind) : behind,
    over,
    old: over && began != null && now - began > OLD,
    year: began ? new Date(began).getUTCFullYear() : null,
    next: raw.upNext && !over ? { n: raw.upNext.number, at, live: raw.upNext.live || (at != null && at <= now && now < at + (raw.upNext.runtimeMin ?? 60) * MIN) } : null,
    outAt: time(raw.latestAt),
    startedAt: time(home?.startedAt),
    movedAt: time(home?.movedAt),
    finishedAt: time(home?.finishedAt),
    games: (home?.games ?? []).filter((g) => !!g.yourRole && !g.archived),
    home,
  };
}

/** A seat of mine in any game here, archived or not: where I am moves with its reveals (follows.ts setFollow refuses any other way). */
const seated = (w: Watch) => !!w.home?.games.some((g) => !!g.yourRole);
/** On this minute, and yours to be in: one you're up to (someone six behind has their own to watch first). */
const liveFor = (w: Watch) => !!w.next?.live && w.yours && w.left <= 1;
const startsSoon = (w: Watch, now: number) => w.next?.at != null && !dayOnly(w.next.at) && w.next.at > now && w.next.at - now < SOON && w.left === 0;
/** The first one you haven't seen. */
const firstOf = (w: Watch) => (oneNight(w.home?.show.kind) ? w.out : w.mine! + 1);
const plays = (w: Watch) => w.games.some((g) => g.plays !== false);
const fresh = (w: Watch, now: number) => w.outAt != null && now - w.outAt < 30 * HOUR;
/** A season I played and have just seen the end of: it stays up for a while, saying how it ended. */
const justOver = (w: Watch, now: number) => w.over && w.left === 0 && w.games.length > 0 && w.finishedAt != null && now - w.finishedAt < JUST_OVER;
/** Over for two months and nobody's moved in it this week: whoever stopped partway doesn't hold it in the row for good. */
const leftAlone = (w: Watch, news: News[], now: number) => (w.outAt == null || now - w.outAt > 60 * DAY) && !news.some((n) => n.w.id === w.id);

/** Who's ahead of you on it is the reason to watch it; else who's waiting with you, or where you left off. */
function seenBy(w: Watch, n: number, now: number): string {
  // (It shares its line with I've seen it: two long names are how many.)
  const said = (xs: Watch["who"]) => ((s) => (xs.length > 2 || s.length > 11 ? `${xs.length} of you` : s))(names(xs.map((x) => x.p)));
  const ahead = w.who.filter((x) => !x.p.you && x.n >= n);
  if (ahead.length) return `${said(ahead)} ${ahead.length > 1 ? "have" : "has"} seen it`;
  const level = w.who.filter((x) => !x.p.you && x.n === n - 1);
  if (level.length) return `${said(level)} ${level.length > 1 ? "haven’t" : "hasn’t"} either`;
  if (w.movedAt && w.mine) return `You left off ${agoOf(w.movedAt, now)}`;
  return !w.mine ? "From the start" : w.left > 1 ? `Then ${w.left - 1} more` : "The newest one";
}

// ---------- the hub ----------

/** `sports`: what the phone has of mine; null for someone with none, or while it's on its way. */
export function hubOf(home: Home, couch: Couch | null, hub: CouchHub | undefined, now: number, sports: Sports | null = null): Hub {
  const members = couch?.members ?? [];
  const you: Person = { id: home.user.id, name: members.find((m) => m.userId === home.user.id)?.name ?? home.user.name, you: true };
  const all: { p: Person; at: Record<string, number>; moved: Record<string, string>; away?: string[] }[] = [
    { p: you, at: {}, moved: {} },
    ...members.filter((m) => m.userId !== you.id).map((m) => ({ p: { id: m.userId, name: m.name, you: false }, at: m.at ?? {}, moved: m.moved ?? {}, away: m.away })),
  ];
  // (Whoever I play with and share no couch with too: they've picked in the week's picks, which is all that's said here of them.)
  const mates = new Map((home.mates ?? []).map((m) => [m.userId, { id: m.userId, name: m.name, you: false }]));
  const person = (id: string): Person | undefined => all.find((x) => x.p.id === id)?.p ?? mates.get(id);
  const own = home.shows.filter((s) => s.show.kind !== "sport");
  const played = new Set(couch?.games.map((g) => g.seasonId));
  const watches = [
    ...own.map((s) => watchOf(s, s, all, now, played.has(s.seasonId))),
    ...home.couchShows.filter((s) => s.show.kind !== "sport" && !own.some((m) => m.seasonId === s.seasonId)).map((s) => watchOf(s, null, all, now, played.has(s.seasonId))),
  ];
  // Two of one name here: an edition from somewhere else by where ("The Traitors Australia"), and two seasons of one show by their seasons too
  // ("The Traitors 5"), or nothing on the page says which is which.
  const twins = () => watches.filter((w) => watches.some((y) => y.id !== w.id && y.name === w.name));
  const from = new Map([...own, ...home.couchShows].map((s) => [s.seasonId, s.show.country]));
  for (const w of twins()) {
    const place = placeName(from.get(w.id));
    if (place) [w.name, w.full, w.place] = [`${w.name} ${place}`, w.full.replace(w.name, `${w.name} ${place}`), place];
  }
  for (const w of twins()) w.name = w.full;
  const of = (id: string | undefined) => watches.find((w) => w.id === id) ?? null;
  const yours = watches.filter((w) => w.yours);
  const moves = movesByDue(home.moves);
  const due = moves.flatMap((m) => {
    const w = of(showOfMove(home, m)?.seasonId);
    return w ? [{ m, w }] : [];
  });

  const here: Now[] = (hub?.watching ?? []).flatMap((x) => {
    const p = person(x.userId);
    if (!p || p.you) return [];
    const w = of(x.seasonId);
    const n = Number(/Ep (\d+)/.exec(x.what)?.[1]) || null;
    return [w ? { p, what: `${w.name}${n ? `, ${epIn(w, n)}` : ""}`, w, n, game: null } : { p, what: x.what, w: null, n: null, game: x.game ?? null }];
  });

  // ---- my sport's channels: a team's game, a league's, the move that's due on one, who's watching.
  const onSport = moves.filter((m) => showOfMove(home, m)?.show.kind === "sport");
  // (In its season's own words: "Fix your Week 12 lineup", never "Episode 12".)
  const saySport = (m: Move) => {
    const s = showOfMove(home, m)!;
    const words = showWords(s.show.terms, s.gameNames);
    return { title: moveCard(m, "", false, false, words.episode, words.names).title.replace(/ · \+\d+$/, ""), by: byWords(m, now), href: sportHref(m, s.seasonId) };
  };
  const sport: SportChannel[] = !sports ? [] : sportChannels(sports, {
    now, moves: onSport, say: saySport, here,
    on: (m, match) => !!match && match.moment === "pre" && sports.plays.get(m.leagueId)?.events[0] === match.id,
    hrefs: { matchup: paths.matchup, league: paths.league }, person,
    standing: (league) => {
      // (Only one with a place in it, or its number for somebody alone: before that it says when it starts, in a show's words.)
      const g = (hub?.games ?? []).find((y) => !y.archived && !y.ended && (y.rank || (y.of === 1 && y.chip)) && y.fact && sports.plays.get(y.leagueId)?.league === league);
      return g ? { name: aboutOf(g.name, true), fact: placeSentence(g) ?? "", href: paths.gamePage(g.seasonId, g.leagueId) } : null;
    },
  });

  // ---- which channel it opens on: what can't wait, each ranked in time. A show that's on, then the soonest of what's due, tonight's show
  // and one I haven't seen (the newest and the fewest behind first).
  const up: { id: string; rank: number }[] = [];
  for (const { m, w } of due) up.push({ id: w.id, rank: m.deadline && !m.late ? Math.max(now, Date.parse(m.deadline)) : NOW_KINDS.has(m.kind) ? now : now + DAY });
  for (const w of yours) {
    const add = (rank: number) => up.push({ id: w.id, rank });
    if (liveFor(w)) add(0);
    // Results that are in keep; a lock doesn't: they come after a move that locks by tonight, before any other.
    if (w.home?.results?.reveal) add(now + 12 * HOUR);
    if (w.home?.results?.final) add(now + 2 * DAY);
    if (w.next?.at != null && w.next.at > now && dayDiff(w.next.at, now) === 0 && w.left === 0) add(w.next.at);
    if (w.left > 0) add(now + 3 * DAY + w.left * HOUR - (fresh(w, now) ? DAY : 0));
    if (justOver(w, now)) add(now + 6 * DAY);
  }
  for (const c of sport) {
    const rank = rankOf(c, now);
    if (rank != null) up.push({ id: c.id, rank });
  }
  up.sort((a, b) => a.rank - b.rank);
  // Nothing up: what starts next, a show I play on before one I only follow, or a team.
  const next = [
    ...yours.flatMap((w) => (w.next?.at != null && w.next.at > now ? [{ id: w.id, at: w.next.at, plays: plays(w) }] : [])),
    ...sport.flatMap((c) => ((at) => (at != null ? [{ id: c.id, at, plays: false }] : []))(startsAt(c))),
  ].sort((a, b) => Number(b.plays) - Number(a.plays) || a.at - b.at)[0];
  const lead = up[0]?.id ?? next?.id ?? null;

  // ---- who moved, the newest first; the one the page says first is somewhere else than what it opens on, where it can be.
  const news: News[] = all
    .flatMap(({ p, at, moved }) =>
      Object.entries(p.you ? {} : moved).flatMap(([id, iso]) => {
        const w = of(id);
        const n = at[id];
        if (!w || !n) return [];
        const t = Date.parse(iso);
        return [{ key: `${p.id}|${id}|${n}`, p, w, n, at: t, verb: now - t < JUST ? "just watched" : `watched ${agoOf(t, now)}`, ago: agoOf(t, now), open: canAsk(p, w, n) }];
      })
    )
    .sort((a, b) => b.at - a.at);
  const warm = news.filter((n) => now - n.at < WARM);
  const hot = warm.find((n) => n.w.id !== lead && n.open) ?? warm.find((n) => n.w.id !== lead) ?? warm[0] ?? null;

  const bits: Said[] = (hub?.talk?.bits ?? []).flatMap((b) => {
    const [p, w] = [person(b.userId), of(b.seasonId)];
    // Never past my mark, whatever the couch's read said: one kept on the phone can be older than the home read beside it.
    if (!p || !w || (b.episode ?? 0) > (w.mine ?? 0)) return [];
    return [{ key: `${b.userId}|${b.seasonId}|${b.at}`, p, w, n: b.episode, at: Date.parse(b.at), text: b.gif ? null : (b.text ?? ""), gif: b.gif ?? null, react: !!b.react, on: b.on ?? (b.react ? b.episode : null) }];
  });
  const ahead: Ahead[] = (hub?.talk?.waiting ?? [])
    .flatMap((x): Ahead[] => {
      const [p, w] = [person(x.userId), of(x.seasonId)];
      return p && !p.you && w?.mine != null && x.episode > w.mine ? [{ key: `${x.userId}|${x.seasonId}|${x.episode}`, p, w, n: x.episode }] : [];
    })
    .concat(
      (hub?.notes?.waiting ?? []).flatMap((x) => {
        const [p, w] = [person(x.userId), of(x.seasonId)];
        return p && w && x.episode > (w.mine ?? 0) ? [{ note: true as const, key: `note|${x.userId}|${x.seasonId}|${x.episode}`, p, w, n: x.episode, count: x.n }] : [];
      })
    )
    .sort((a, b) => Number(!!b.note) - Number(!!a.note) || a.n - a.w.mine! - (b.n - b.w.mine!));
  // Never one past my mark, whatever the couch's read said: one kept on the phone can be older than the home read beside it.
  const notes: Note[] = [
    ...(hub?.notes?.found ?? []).map((x) => ({ ...x, mine: false, opened: !!x.opened, openedAt: time(x.opened) })),
    ...(hub?.notes?.left ?? []).map((x) => ({ ...x, mine: true, openedAt: null })),
  ].flatMap((x) => {
    const [p, w] = [person(x.userId), of(x.seasonId)];
    return p && w && (x.mine || w.mine == null || x.episode <= w.mine) ? [{ id: x.id, p, w, n: x.episode, text: x.text, at: Date.parse(x.at), mine: x.mine, opened: x.opened, openedAt: x.openedAt }] : [];
  });
  const leaves = !!couch && home.user.shareWhere !== false;

  // ---- the row: what it opens on; mine that have something for me; mine that don't; then what only the others watch. Inside each, the
  // order I took them up in, so a poster stays where I left it. By the home read alone: nothing the couch's brings moves one.
  const done = (w: Watch) => w.yours && w.over && w.left === 0 && w.id !== lead && w.id !== hot?.w.id && !justOver(w, now) && (w.who.every((x) => x.p.you || x.n >= w.out) || leftAlone(w, news, now));
  const lit = (w: Watch) => w.left > 0 || w.id === hot?.w.id || liveFor(w) || startsSoon(w, now) || due.some((x) => x.w.id === w.id) || !!w.home?.results?.reveal || !!w.home?.results?.final;
  const theirs = watches.filter((w) => !w.yours && w.who.length).sort((a, b) => b.who.length - a.who.length || (a.next?.at ?? 9e15) - (b.next?.at ?? 9e15) || a.name.localeCompare(b.name));
  const plans = (home.plans ?? []).filter((p) => p.couchId === couch?.id);
  const x: Ctx = { now, here, news, hot, due, games: (hub?.games ?? []).filter((g) => !g.archived), read: !!hub || !couch, plans, couch, you: you.id, leaves };
  const mine = [
    ...yours.filter((w) => !done(w)).map((w) => ({ c: channelOf(w, x, lit(w)) as Chan, calls: lit(w), since: w.startedAt, name: w.name })),
    ...sport.map((c) => ({ c: c as Chan, calls: c.calls, since: c.since, name: c.name })),
  ].sort((a, b) => Number(b.calls) - Number(a.calls) || (a.since ?? 9e15) - (b.since ?? 9e15) || a.name.localeCompare(b.name));
  const chans = [...mine.map((m) => m.c), ...theirs.map((w) => channelOf(w, x, lit(w)))];
  const row = [...chans.filter((c) => c.id === lead), ...chans.filter((c) => c.id !== lead)];
  const firstOn = onSport[0];
  return {
    now,
    you,
    friends: all.filter((y) => !y.p.you).map((y) => y.p),
    watches,
    lead: row[0]?.id ?? null,
    row,
    sports,
    leagues: sports ? leagueLines(sports, sport, now) : [],
    finished: yours.filter(done).sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0)),
    dueCount: moves.length,
    due: due[0] ? { move: due[0].m, w: due[0].w, title: cardOf(due[0].m, due[0].w).title, by: byWords(due[0].m, now), at: time(due[0].m.deadline), href: moveHref(due[0].m, due[0].w.id) } : null,
    sportDue: firstOn ? { move: firstOn, ...saySport(firstOn), at: time(firstOn.deadline), chan: sport.find((c) => c.moves.includes(firstOn))?.id ?? null } : null,
    news,
    hot,
    here,
    plans,
    said: bits.filter((b) => !b.p.you),
    sent: bits.filter((b) => b.p.you),
    ahead,
    notes,
    leaves,
    read: x.read,
  };
}

/** "5 episodes", in the show's own word. */
export const eps = (w: Watch, n: number) => epCount(w.word, n);
/** An award show: one night, so there's nothing of it to count. */
export const awardNight = (w: Pick<Watch, "word">) => isOneNight({ episode: w.word });
/** One of its episodes, by name: "Episode 4", "Ep 4"; an award show's one night, "the show". `EpIn` starts a line. */
export const epIn = (w: Pick<Watch, "word" | "ep">, n: number, form?: "short") => epName({ episode: w.word, ep: w.ep }, n, form);
export const EpIn = (w: Pick<Watch, "word" | "ep">, n: number, form?: "short") => epTitle({ episode: w.word, ep: w.ep }, n, form);
/** How much of it there is to watch: "8 of 13 episodes out", "all 13 episodes are out". Said of its episodes wherever it's said: "13 of 13 out" on
 *  Survivor is everybody gone home. */
export const outWords = (w: Watch) =>
  awardNight(w) ? (w.out ? "it’s been on" : "not on yet")
  : !w.out ? `no ${w.word.toLowerCase()}s out yet`
  : w.out < w.total ? `${w.out} of ${eps(w, w.total)} out`
  : w.over ? allOutWords(w.word, w.total)
  : `${eps(w, w.out)} out`;
/** A move on a sport opens its game's page, not the season it's filed under. */
const sportHref = (m: Move, seasonId: string) => toTheMove(gameDoor(moveHref(m, seasonId), seasonId, m.leagueId), m.kind);
const cardOf = (m: Move, w: Watch) => moveCard(m, w.id, false, false, w.word);

interface Ctx {
  now: number;
  here: Now[];
  news: News[];
  hot: News | null;
  due: { m: Move; w: Watch }[];
  games: PlayingGame[];
  /** The couch's read is in. */
  read: boolean;
  plans: WatchPlan[];
  couch: Couch | null;
  you: string;
  leaves: boolean;
}

/** Someone into a season I finished, a good while after its last one came out: it's back. (Whoever's one behind on last week's finale is only
 *  finishing it.) Whoever moved last. */
function starterOf(w: Watch, x: Ctx): Watch["who"][number] | undefined {
  if (!w.yours || !w.over || w.left > 0) return undefined;
  const newest = (p: Person) => x.news.find((n) => n.p.id === p.id && n.w.id === w.id)?.at ?? 0;
  return w.who.filter((y) => !y.p.you && y.n < w.out && newest(y.p) > (w.outAt ?? 0) + 7 * DAY).sort((a, b) => newest(b.p) - newest(a.p))[0];
}
/** A note can be left for someone on a show: they're behind me on it, and it's no secret that I watch it. */
export const canLeave = (leaves: boolean, w: Watch, p: Person, n: number) => leaves && !p.you && n < (w.mine ?? 0) && !w.home?.private;

/** The game of mine a season I've just finished is said by: one I won before any other. */
const endedOf = (w: Watch, x: Ctx) => ((over) => wonWords(over, x.you)?.game ?? over[0])(x.games.filter((g) => g.seasonId === w.id && g.ended));
/** My place in a game, where it says one: a game with no points yet, or asked once and still open, has everyone level (no `chip`). */
const placeOf = (g: Pick<PlayingGame, "rank" | "chip">) => (g.chip ? Number(g.rank?.replace(/^T/, "")) || null : null);
/** Under a poster there's room for a short name; a longer one is its face's to say. */
const tagOf = (name: string, does: string, alone: string) => ((s) => (s.length <= 13 ? s : alone))(`${name}${does}`);
/** Three games or more on one show, in a line: where I lead ("You're 1st in 3 of your 10 games"), else my best ("2nd in Confidence picks,
 *  your best of 10"). Null before any has a place. */
function tally(games: PlayingGame[]): string | null {
  const placed = games.filter((g) => !g.out && placeOf(g) && !g.coop);
  const first = placed.filter((g) => placeOf(g) === 1).length;
  if (first) return `You’re 1st in ${first} of your ${games.length} games`;
  const best = placed.sort((a, b) => placeOf(a)! - placeOf(b)!)[0];
  return best ? `${ordinal(placeOf(best)!)} in ${best.name}, your best of ${games.length}` : null;
}
/** How it ended, in a line: "You won by 20 points"; where I didn't, only where I came (who won is the page's own headline); alone in it, my number
 *  and what it's measured against. */
const endLine = (g: PlayingGame) => ((parts) => (g.won || g.of === 1 ? parts.join(", ") : cap(parts[parts.length - 1])))((g.line ?? "").split(" · "));

/** The one thing to do: a move that's due (after an episode I haven't seen whose results are in, unless it locks today: what the next one
 *  asks can wait till I've seen this one), else what's on, else the final scores, else the first one I haven't seen, else a draft to come or a game to join; on someone else's show, starting it. */
function actOf(w: Watch, x: Ctx): Act | null {
  const { now } = x;
  const ep = (n: number) => `${EpIn(w, n)}`;
  const moves = x.due.filter((y) => y.w.id === w.id).map((y) => y.m);
  const others = w.who.filter((y) => !y.p.you);
  if (!w.yours) return { kind: "start", due: false, title: "Start it", faces: others.map((y) => y.p), line: w.out ? cap(outWords(w)) : "Before it begins", href: paths.show(w.id) };
  const m = moves[0];
  const at = time(m?.deadline);
  const reveal = w.home?.results?.reveal;
  // One I've seen (its early results shown) is mine to reveal; one I haven't is mine to watch first (below).
  const today = at != null && !m.late && at - now < 12 * HOUR;
  const then = moves.length ? `, then ${moves.length} ${moves.length === 1 ? "move" : "moves"}` : "";
  if (reveal && reveal.episode <= w.mine! && !today)
    return { kind: "reveal", due: true, title: `Reveal ${epIn(w, reveal.episode)}`, line: `${reveal.stage === "early" ? "Early results are in" : "The results are in"}${then}`, href: paths.reveal(w.id, reveal.episode) };
  if (m && !(reveal && !liveFor(w) && !today)) {
    const by = byWords(m, now);
    return { kind: "move", due: true, at, soon: at != null && at > now && at - now < HOUR, title: cardOf(m, w).title, line: `${m.leagueName}, ${by}${moves.length > 1 && !/^locks/.test(by) ? `, then ${moves.length - 1} more` : ""}`, href: moveHref(m, w.id) };
  }
  const here = x.here.filter((y) => y.w?.id === w.id).map((y) => y.p);
  if (liveFor(w) || (startsSoon(w, now) && here.length)) {
    const plan = x.plans.find((p) => p.seasonId === w.id && p.episode === w.next!.n);
    return { kind: "join", due: liveFor(w), title: "Watch along", faces: here, line: here.length ? `${names(here)} ${here.length > 1 ? "are" : "is"} in` : "The chat, as it airs", href: paths.watch(w.id, w.next!.n, plan?.id) };
  }
  const final = w.home?.results?.final;
  if (final) return { kind: "final", due: false, title: "Final results", line: `${ep(final.episode)}, every point counted`, href: paths.show(w.id) };
  if (w.left > 0) return watchOne(w, now, then);
  const back = justOver(w, now) ? undefined : starterOf(w, x);
  if (back && canLeave(x.leaves, w, back.p, back.n)) return { kind: "note", due: false, title: `Leave ${back.p.name} a note`, line: awardNight(w) ? "It waits till they’ve seen the show" : `It waits at the ${w.word.toLowerCase()} you pick`, href: paths.show(w.id), to: back.p };
  if (justOver(w, now)) {
    const g = endedOf(w, x);
    return { kind: "end", due: false, title: "See how it ended", line: g?.line ? endLine(g) : ownName(w.games[0]), href: paths.gamePage(w.id, g?.leagueId ?? w.games[0].leagueId) };
  }
  const draft = w.games.find((g) => g.draftSoon && !g.draftSoon.waits);
  if (draft?.draftSoon) {
    // One that's mine to start is a move (above); this one waits for its time, for someone else, or for what it needs.
    const { at: starts, needs, runBy, kind } = draft.draftSoon;
    // Names out of a hat are drawn: nobody drafts (show/draft-words.ts says it so everywhere).
    const draw = kind === "draw";
    const wait = draft.yourRole === "commissioner" && needs ? (needs === "players" ? "It needs one more person" : "It needs the cast first") : `${runBy ?? "Whoever runs it"} ${draw ? "draws the teams" : "starts it"}`;
    return { kind: "draft", due: false, title: draw ? "The draw" : "The draft", line: starts ? `${draft.name}, ${when(Date.parse(starts), now)}` : wait, href: draft.yourRole === "commissioner" && needs ? paths.backstage(w.id) : `${paths.showPage(w.id, draftRoomPage(kind))}?game=${draft.leagueId}` };
  }
  const open = w.over || w.games.length ? undefined : x.couch?.games.find((g) => g.seasonId === w.id && !g.archived && !g.yourRole && !g.solo);
  if (open) return { kind: "game", due: false, title: `Join ${ownName(open)}`, line: "The couch is playing it", href: paths.gamePage(w.id, open.leagueId) };
  // Two of us watch it, it isn't over and nobody's made a game of it: with nothing else to do here, that's what there is.
  const could = !w.over && !w.games.length && others.length > 0 && w.home?.following && !w.home.nudgeOff && !!x.couch && !x.couch.games.some((g) => g.seasonId === w.id);
  return could ? { kind: "game", due: false, title: "Make it a game", line: others.length > 2 ? `${others.length + 1} of you watch it` : `${names([{ name: "You" }, ...others.map((y) => y.p)])} watch it`, href: `${paths.show(w.id, "games")}?page=make` } : null;
}

/** The one I'd be watching now: the first I haven't seen, else the next to come (it opens at its airtime). Null on a show that isn't mine. */
export const nowOf = (w: Watch): number | null => (!w.yours || w.mine == null ? null : w.left > 0 ? firstOf(w) : (w.next?.n ?? null));

/** The bar while that one's watch along is going (the user, 1147: what the show's own page says): back into it, whatever else the bar would have asked; a move or a reveal
 *  that's due is said on the line under it instead (`aside`). I've seen it stays beside it where it was the one to watch. */
export function rejoinAct(c: Channel, n: number, word: string): { act: Act; aside: Act | null } {
  const was = c.act?.kind === "watch" ? c.act : c.also?.n === n ? c.also : null;
  // (Who's in it, where the bar was saying so: nothing else here does.)
  const on = c.act?.kind === "join" && c.act.faces.length ? c.act : null;
  const back = { title: `Rejoin ${epIn(c.w, n)}`, line: on ? `${word}, ${on.line}` : word, due: true, href: paths.watch(c.w.id, n), faces: on?.faces ?? [] };
  return { act: was ? { ...was, ...back } : { kind: "join", ...back }, aside: c.act?.due && c.act.kind !== "join" ? c.act : null };
}

/** The first one I haven't seen: to watch, or to say I have. `then`: what's asked of me after its results. */
function watchOne(w: Watch, now: number, then = ""): WatchAct {
  const n = firstOf(w);
  const results = w.home?.results?.reveal?.episode === n;
  return { kind: "watch", due: false, seen: seated(w) ? paths.reveal(w.id, n) : null, results, title: n === w.total && w.out === w.total && !awardNight(w) ? "Watch the finale" : `Watch ${epIn(w, n)}`, line: results ? `${then ? "Results" : "Your results open"} after${then}` : seenBy(w, n, now), href: paths.watch(w.id, n), n, faces: w.who.filter((y) => !y.p.you && y.n >= n).map((y) => y.p) };
}

function channelOf(w: Watch, x: Ctx, lit: boolean): Channel {
  const { now } = x;
  const others = w.who.filter((y) => !y.p.you);
  const act = actOf(w, x);
  const live = liveFor(w);
  const ep = (n: number) => `${EpIn(w, n)}`;
  const starter = starterOf(w, x);
  const here = x.games.filter((g) => g.seasonId === w.id);
  const playing = here.filter((g) => !g.ended && g.fact);
  // The one the bar's move is for, else the first: with three or more on it, how they stand together (tally).
  const due = act?.kind === "move" ? x.due.find((y) => y.w.id === w.id)?.m.leagueId : undefined;
  const game = playing.find((g) => g.leagueId === due) ?? playing[0] ?? here.find((g) => g.fact || g.line) ?? null;
  const many = playing.length > 2 ? tally(playing) : null;
  const near = !w.over && w.next?.at != null && w.next.at > now ? w.next.at : null;
  const tonight = near != null && dayDiff(near, now) === 0;
  const said = near != null ? when(near, now) : "";
  const nextLine = near == null ? null : w.out === 0 ? startsIn(near, now)[1] : `${ep(w.next!.n)}${/^in /.test(said) ? " starts" : ","} ${said}`;
  const state =
    w.out === 0 ? (near != null ? startsIn(near, now)[0] : "Not out yet")
    : w.left > 0 ? (w.left === 1 && !w.old ? newOut(w.outAt, now) : null) ?? (awardNight(w) ? "It’s been on" : `${eps(w, w.left)} to watch`)
    : w.over ? "You finished it"
    : "You’re up to date";
  // How my game on it ended ("You won Lineup League"), once the couch's read has it. Nobody wins a game they're alone in, and nobody has yet
  // while someone in it still has episodes to watch.
  const last = justOver(w, now) ? endedOf(w, x) : undefined;
  // Mine first; one I'm alone in is nobody's to win, and one still waiting on somebody isn't won yet.
  const all = here.filter((g) => g.ended);
  const mine = last ? wonWords(all.filter((g) => g.of !== 1), x.you) : null;
  // Every one of them mine, that's the whole of it.
  const swept = all.length > 1 && all.every((g) => g.won && g.of !== 1 && !g.waiting && !g.together && (g.winners ?? []).length < 2) ? `You won ${all.length > 2 ? `all ${all.length}` : "both"} games` : null;
  const ended = !last ? null : swept ? swept : mine ? mine.text : !last.waiting && last.of !== 1 && last.winners?.length === 1 ? `${last.winners[0].name} won ${last.name}` : null;
  const head =
    starter ? `${starter.p.name} ${starter.n > 3 ? "is watching" : "just started"} it`
    : live ? ep(w.next!.n)
    : !w.yours ? `${others.length > 3 ? `${others.length} of you` : names(others.map((y) => y.p))} ${others.length > 1 ? "watch" : "watches"} this`
    : act?.kind === "reveal" ? state
    : (act?.kind === "move" || startsSoon(w, now) || (w.left === 0 && tonight)) && nextLine && w.out > 0 ? nextLine
    : (ended ?? state);
  const how = game && !game.ended ? placeSentence(game) : null;
  // Said of which game, where the bar doesn't name the one it's of.
  const place = many ?? (how && playing.length > 1 && game!.leagueId !== due ? `${game!.name}: ${how.replace(/^You’re/, "you’re")}` : how);
  // Mine's done and the next one's to come: who else is ready.
  const going = near != null && w.left === 0 ? w.home?.progress.find((p) => p.of > 1) : undefined;
  // On now, and one of mine closed with nothing in it: said once, quietly, till the next opens.
  const missed = live && w.home ? missedHere(w.home, x.due.map((y) => y.m), x.read ? x.games : undefined, x.you) : null;
  const set = going ? `${going.done} of ${going.of} ${going.label}` : null;
  const under =
    starter ? (w.finishedAt ? `You finished it ${finishedWords(w.finishedAt, now)}` : null)
    : live ? (missed ? [missed.title, missed.line].filter(Boolean).join(". ") : w.next!.at != null ? `Since ${hourOf(w.next!.at)}` : null)
    : w.old && w.left > 0 ? `From ${w.year}, any night is its night`
    : w.out === 0 ? nextLine
    : w.over && w.left === 0 ? (!w.finishedAt ? null : awardNight(w) ? `You saw it ${finishedWords(w.finishedAt, now)}` : `Finished ${finishedWords(w.finishedAt, now)}, all ${eps(w, w.total)}`)
    : act && act.kind !== "start" && act.kind !== "game" ? place
    : set;
  let pace: string | null = null;
  if (w.old && w.left > 0 && w.startedAt && w.mine! > 1) pace = `At your pace, done by ${new Date(now + ((now - w.startedAt) / w.mine!) * w.left).toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;
  else if (near != null && w.out > 0) pace = `Next: ${shortDay(near, now)}`;
  const tag =
    starter ? (starter.n > 3 ? tagOf(starter.p.name, "’s on it", "Watching it") : tagOf(starter.p.name, " started", "Started it"))
    : live ? "On now"
    // One word for each way a show of mine can stand, wherever it's said: so many to watch; up to date (with when the next one is, where that's
    // known: "Wed 8 PM"), while there's more to come; finished, once its last one's out and I've seen it (watchOf `over`).
    : w.left > 0 ? (awardNight(w) ? "To watch" : `${w.left} to watch`)
    : near != null ? (tonight ? (new Date(dayPoint(near)).getHours() >= 17 ? "Tonight" : "Today") : shortDay(near, now))
    : w.over ? (w.yours ? "Finished" : awardNight(w) ? "Been on" : eps(w, w.total))
    : w.out ? "Up to date"
    : "Soon";
  return {
    kind: "show",
    id: w.id,
    w,
    head,
    under,
    act,
    also: act && act.kind !== "watch" && !live && w.yours && w.left > 0 ? watchOne(w, now) : null,
    pace,
    tag,
    lit: lit || !!starter || x.here.some((y) => y.w?.id === w.id),
    live,
    theirs: !w.yours,
    hot: x.hot?.w.id === w.id ? x.hot : null,
    told: starter?.p ?? null,
    standing: !act && many ? { name: many, fact: "", place: null, href: paths.show(w.id, "games") } : !act && game && (game.fact || game.line) ? { name: game.name, fact: factOf(game).replace(/^(You|Your|The couch) /, (s) => s.toLowerCase()), place: game.rank && !game.ended ? ordinal(Number(game.rank.replace(/^T/, ""))) : null, href: paths.gamePage(w.id, game.leagueId) } : null,
    waits: !x.read && w.games.length > 0,
    won: !!mine,
  };
}

/** The row as it was, once someone has touched it: nothing changes place under a thumb. What's new joins the end of its part. */
export function steady<T extends { id: string; theirs: boolean }>(row: T[], was: string[] | null): T[] {
  if (!was) return row;
  const at = new Map(was.map((id, i) => [id, i]));
  const kept = row.filter((c) => at.has(c.id)).sort((a, b) => at.get(a.id)! - at.get(b.id)!);
  const added = row.filter((c) => !at.has(c.id));
  const cut = kept.findIndex((c) => c.theirs);
  const i = cut < 0 ? kept.length : cut;
  return [...kept.slice(0, i), ...added.filter((c) => !c.theirs), ...kept.slice(i), ...added.filter((c) => c.theirs)];
}

/** Somebody here for a game they were asked to and nothing else yet (docs/PLAN-ways-in.md): on no couch, every game of theirs somebody else's, no show of
 *  their own beside it, and (`row`) one thing on their page. It's about that: no Games, no pools of strangers, and nothing of all the rest till there's
 *  a rest. */
export const oneGame = (home: Pick<Home, "couches" | "shows">, row: { id: string }[] = []): boolean =>
  !home.couches.length &&
  row.length < 2 &&
  ((games) => games.length > 0 && games.every((g) => g.guest))(home.shows.flatMap((s) => s.games).filter((g) => !!g.yourRole && !g.archived)) &&
  home.shows.every((s) => s.show.kind === "sport" || s.games.some((g) => g.guest));

// ---------- where everyone is ----------

/** One stop on the line: people level with one another, or an episode nobody's at yet (`dot`: out, on now, or to come). */
export interface Stop {
  key: string;
  who: Person[];
  /** Their word ("All on", "Riley, Casey", "4 behind"), and the episode said after it. */
  label: string;
  ep: number | null;
  dot: { n: number; solid: boolean } | null;
}

/** Where somebody in the middle of it stands, on a show that's one night: between those who haven't seen it and those who have. */
const HALFWAY = 0.5;
/** How far some of us are in one: "Riley hasn’t seen it", "You’re watching now", "Seen it". `short`: there are three of these in the row, so nobody's named. */
const nightLabel = (p: Person, many: number, n: number, short: boolean): string => {
  const on = n === HALFWAY;
  if (many > 1 || short) return n ? nightWords(n, on) : many > 1 || p.you ? "Haven’t seen it" : "Hasn’t seen it";
  if (on) return p.you ? "You’re watching now" : `${p.name}’s watching now`;
  return p.you ? `${n ? "You’ve" : "You haven’t"} seen it` : `${p.name} ${n ? "has" : "hasn’t"} seen it`;
};
/** Up to five of us, each by name over the episode we're on, the next one waiting at the end of the line. Six or more: who's behind, me
 *  with whoever's level, who's ahead; one person alone in a group is their name. Alone on it: none (the season is the company). */
export function stopsOf(w: Watch, here: Now[], now: number): Stop[] {
  const night = awardNight(w), live = w.next?.live ? w.next.n : 0, on = night ? HALFWAY : live;
  const me = w.who.find((x) => x.p.you);
  if (!w.who.length || (w.who.length === 1 && me)) return [];
  const called = (p: Person) => (p.you ? "You" : p.name);
  const people = (key: string, who: Person[], label: string, ep: number | null): Stop => ({ key, who, label, ep, dot: null });
  if (w.who.length > 5 && me && !night) {
    const level = w.who.filter((x) => x.n === me.n && !x.p.you);
    const group = (key: string, xs: Watch["who"]) => (!xs.length ? [] : xs.length === 1 ? [people(key, [xs[0].p], xs[0].p.name, xs[0].n || null)] : [people(key, xs.map((x) => x.p), `${xs.length} are ${key}`, null)]);
    return [
      ...group("behind", w.who.filter((x) => x.n < me.n)),
      people("you", [me.p, ...level.map((x) => x.p)], level.length ? `You and ${level.length > 1 ? level.length : level[0].p.name}` : "You", me.n || null),
      ...group("ahead", w.who.filter((x) => x.n > me.n)),
    ];
  }
  // Whoever's in the one that's on stands on it.
  const by = new Map<number, Person[]>();
  for (const x of w.who.map((x) => (on && here.some((y) => y.w?.id === w.id && y.p.id === x.p.id) ? { ...x, n: on } : x)).sort((a, b) => a.n - b.n)) by.set(x.n, [...(by.get(x.n) ?? []), x.p]);
  const groups = [...by.entries()];
  const stops = groups.map(([n, ps]) => {
    const label =
      night && (w.out > 0 || live || n === on) ? nightLabel(ps[0], ps.length, n, groups.length > 2)
      : w.out === 0 ? `${ps.length > 2 ? "All of you" : ps.map(called).join(" and ")} ${ps.length > 1 || ps[0].you ? "are" : "is"} watching it`
      : n === 0 ? (ps.length > 1 ? "Not started" : `${called(ps[0])}, not started`)
      : groups.length === 1 && ps.length > 1 ? (ps.length === 2 ? "Both on" : "All on")
      : ps.length > 2 ? `${called(ps[0])} and ${ps.length - 1}`
      : ps.map(called).join(", ");
    return people(String(n), ps, label, night || w.out === 0 || n === 0 ? null : n);
  });
  // (One night is no line of numbers: who's seen it and who hasn't is all there is to say.)
  if (night) return stops;
  const top = groups[groups.length - 1][0];
  const dot = (key: string, n: number, label: string, solid: boolean): Stop => ({ key, who: [], label, ep: null, dot: { n, solid } });
  if (on > top) stops.push(dot("on", on, "On now", true));
  else if (w.out > top && stops.length < 4) stops.push(dot("out", w.out, "Out now", true));
  else if (w.next?.at != null && w.next.at > now && w.out > 0 && stops.length < 4) stops.push(dot("next", w.next.n, dayDiff(w.next.at, now) !== 0 ? shortDay(w.next.at, now) : dayOnly(w.next.at) ? "Today" : hourOf(w.next.at), false));
  return stops;
}

// ---------- the fifth line ----------

export type Line = { title: string; under: string } & (
  | { kind: "due"; w: Watch; href: string }
  // `chan`: the channel it's on, where that isn't this one.
  | { kind: "sport"; href: string; chan: SportChannel | null }
  // A game of mine in this league; and who else has picked in its week (`href`: theirs and mine), or follows it.
  | { kind: "game"; href: string }
  | { kind: "fans"; who: Person[]; href?: string }
  // `plan`: the planned night they're in, so joining them is joining that, on its one clock.
  | { kind: "now"; who: Person[]; w: Watch | null; n: number | null; plan: WatchPlan | null }
  | { kind: "plan"; plan: WatchPlan }
  | { kind: "news"; news: News; other: boolean }
  | { kind: "said"; said: Said }
  | { kind: "ahead"; ahead: Ahead }
  // `other`: left on another show than this channel's.
  | { kind: "note"; note: Note; other: boolean }
  // The next one of it to watch, where the bar has something else first.
  | { kind: "watch"; w: Watch; act: WatchAct }
);

/** "3 of the 6 of you on the couch": never "3 of you on the couch", which on a couch of six says it's three. */
const ofUs = (n: number, all: number) => `${n < all ? `${n} of the ${all}` : all === 2 ? "Both" : `All ${all}`} of you on the couch`;

/**
 * The newest thing, in this order: a move that's due when something live took the page (or a sport's whose channel isn't known yet); who's in it
 * now; a night planned on it; a note I've just reached; the one to watch, where the bar asks for something else first; who just finished one; a note that waits further on; the last word about it, else the last
 * GIF, with its episode; what else waits further on. On the channel it opens on, whatever happened anywhere; on any other, that show's. What the bar
 * has just said isn't said again: its line goes to the last word.
 */
export function lineOf(h: Hub, c: Chan): Line | null {
  const first = c.id === h.lead;
  const s = h.sportDue;
  // The page is on something that's on this minute: the soonest move, wherever it is, says so here.
  if (first && c.live && s && c.act?.kind !== "move" && (!h.due || (s.at ?? 0) < (h.due.at ?? 0))) return sportLine(h, c, s);
  if (first && c.live && h.due && h.due.w.id !== c.id) return { kind: "due", w: h.due.w, title: h.due.title, under: `${h.due.w.name}, ${h.due.by}`, href: h.due.href };
  if (first && s && !s.chan && (s.at == null || !h.due ? true : s.at - h.now < DAY)) return sportLine(h, c, s);
  const join = c.act?.kind === "join";
  // (On a team's, the bar has its own game's; on a league's, anyone in one of its games.)
  const inThis = (x: Now) => (isShow(c) ? x.w?.id === c.id : c.kind === "team" ? !!c.match && x.game === c.match.id : c.watchers.some((p) => p.id === x.p.id));
  const here = h.here.filter((x) => (join ? !inThis(x) && first : first || inThis(x)));
  if (here.length) {
    const x = here.find(inThis) ?? here[0];
    const who = here.filter((y) => y.what === x.what).map((y) => y.p);
    const plan = h.plans.find((p) => p.seasonId === x.w?.id && p.episode === x.n && nightDue(p, h.now) && p.people.some((y) => y.answer === "in" && who.some((z) => z.id === y.userId))) ?? null;
    return { kind: "now", who, w: x.w, n: x.n, plan, title: `${names(who)} ${who.length > 1 ? "are" : "is"} ${x.w ? "in" : "watching"}`, under: x.w ? x.what : cap(x.what) };
  }
  // One I've reached and not read yet wherever it is, on the first; a day and a half more on its own show's.
  const found = h.notes.find((x) => !x.mine && !x.opened && (x.w.id === c.id || (first && !c.live))) ?? h.notes.find((x) => !x.mine && x.w.id === c.id && x.openedAt != null && h.now - x.openedAt < WARM);
  if (!isShow(c)) {
    if (found) return noteLine(found, true);
    if (first && !c.live && h.hot) return newsLine(h.hot, c.id);
    if (c.owes && c.act?.kind !== "move") return { kind: "sport", chan: null, ...c.owes };
    if (c.standing) return { kind: "game", href: c.standing.href, title: c.standing.name, under: c.standing.fact };
    // (On a page that is a couch's picks, to a guest in them: who's in them.)
    if (c.kind === "league" && c.pickers?.all) return { kind: "fans", who: c.pickers.who, href: c.pickers.href, title: `${names(c.pickers.who)} ${c.pickers.who.length > 1 ? "are" : "is"} in it`, under: `${c.pickers.all} of you playing` };
    if (c.kind === "league" && c.pickers) return { kind: "fans", who: c.pickers.who, href: c.pickers.href, title: `${names(c.pickers.who)} ${c.pickers.who.length > 1 ? "have" : "has"} picked${c.pickers.mine ? " too" : ""}`, under: `See who they took in ${c.pickers.label}` };
    return c.fans.length ? { kind: "fans", who: c.fans, title: `${names(c.fans)} ${c.fans.length > 1 ? "follow" : "follows"} ${c.kind === "team" ? "them" : "it"} too`, under: c.kind === "team" ? `${cap(theTeam(c.league, c.name))}, same as you` : ofUs(c.fans.length + 1, Math.max(h.friends.length, c.fans.length) + 1) } : null;
  }
  // Never past your next one: a plan further on would say there is something to watch you haven't got to.
  const plan = join ? undefined : h.plans.filter((p) => p.seasonId === c.id && (c.w.mine == null || p.episode <= c.w.mine + 1)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];
  if (plan) {
    const going = plan.people.filter((p) => p.answer === "in").length;
    return { kind: "plan", plan, title: `Watch along, ${going} going`, under: `${EpIn(c.w, plan.episode)}, ${when(Date.parse(plan.startsAt), h.now)}` };
  }
  if (found) return noteLine(found, found.w.id !== c.id);
  if (c.also) return { kind: "watch", w: c.w, act: c.also, title: c.also.title, under: c.also.line };
  const told = (n: News) => n.w.id === c.id && ((c.act?.kind === "watch" && !c.act.results && n.n >= c.act.n) || (!!c.act && n.p.id === c.told?.id));
  const n = first ? (h.hot && !told(h.hot) && !(c.live && h.hot.w.id !== c.id) ? h.hot : null) : h.news.find((y) => y.w.id === c.id && !told(y) && h.now - y.at < WARM);
  if (n) return newsLine(n, c.id);
  const waits = h.ahead.find((x) => x.w.id === c.id);
  if (waits?.note) return { kind: "ahead", ahead: waits, title: `${waits.p.name} ${leftYou(waits.count ?? 1)}`, under: `It opens at ${epIn(c.w, waits.n)}` };
  const about = h.said.filter((x) => x.w.id === c.id);
  const last = about.find((x) => x.text) ?? about.find((x) => x.gif);
  if (last) {
    // Whose words they are comes first: read alone they'd be the page's own.
    return { kind: "said", said: last, title: last.text ? `${last.p.name}: ${last.text}` : `${last.p.name} sent a GIF`, under: last.n ? `${EpIn(c.w, last.n)}` : cap(agoOf(last.at, h.now)) };
  }
  return waits ? { kind: "ahead", ahead: waits, title: `${waits.p.name} ${SAID_SOMETHING}`, under: `Watch ${epIn(c.w, waits.n)} to see it` } : null;
}

/** On my own with a show, with nothing else to say of it: the night my last one aired still has its talk, up to where I am and no further. The
 *  episode, or null. (Whether there was any is asked of Reddit by the page.) */
export const nightOf = (h: Hub, c: Chan): number | null => (isShow(c) && !h.friends.length && c.w.yours && (c.w.mine ?? 0) > 0 && !c.live && !lineOf(h, c) ? c.w.mine : null);

const newsLine = (n: News, on: string): Line => ({ kind: "news", news: n, other: n.w.id !== on, title: `${n.p.name} ${n.verb.replace(/ minutes ago$/, "m ago")}`, under: n.w.id === on ? `${EpIn(n.w, n.n)}` : ((s) => (s.length <= 28 ? s : `${n.w.name}, ${epIn(n.w, n.n, "short")}`))(`${n.w.name}, ${epIn(n.w, n.n)}`) });
const sportLine = (h: Hub, c: Chan, s: NonNullable<Hub["sportDue"]>): Line => ({ kind: "sport", href: s.href, chan: s.chan && s.chan !== c.id ? (h.row.find((x): x is SportChannel => x.id === s.chan) ?? null) : null, title: s.title, under: `${aboutOf(s.move.leagueName, false)}, ${s.by}` });

const noteLine = (x: Note, other: boolean): Line => ({ kind: "note", note: x, other, title: `${x.p.name}: ${x.text}`, under: other ? `Left at ${x.w.name}, ${epIn(x.w, x.n, "short")}` : `Left at ${epIn(x.w, x.n)}` });
/** Said of a note that waits: that there's one. */
export const leftYou = (n: number) => (n > 1 ? `left you ${n} notes` : "left you a note");
/** Said of what waits, a word or a GIF or ten: that there's something, and nothing else of it. */
export const SAID_SOMETHING = "said something";

// ---------- on the couch ----------

/** The couch's life past the first thing: the GIFs two people sent for one episode, what was said, what waits for me. */
export interface Life {
  gifs: { w: Watch; n: number; who: Said[] } | null;
  said: Said[];
  ahead: Ahead[];
}

/** Each person once in each part, and nothing the page's first view has just said (the line on the channel it opens on). */
export function lifeOf(h: Hub): Life | null {
  const lead = h.row.find((c) => c.id === h.lead);
  const line = lead ? lineOf(h, lead) : null;
  const once = <T extends { p: Person }>(xs: T[], max: number) => xs.filter((x, i) => xs.findIndex((y) => y.p.id === x.p.id) === i).slice(0, max);
  const first = line?.kind === "said" ? line.said.key : null;
  // Two of us on one episode before one alone, the episode I'm on before an older one, then whatever was sent last.
  const gifs = h.said
    .filter((x) => x.gif && x.n && x.key !== first)
    .map((g) => ({ w: g.w, n: g.n!, who: once([...h.said, ...h.sent].filter((x) => x.gif && x.w.id === g.w.id && x.n === g.n), 2) }))
    .sort((a, b) => b.who.length - a.who.length || Number(b.n === b.w.mine) - Number(a.n === a.w.mine));
  const life: Life = {
    gifs: gifs[0] ?? null,
    said: once(h.said.filter((x) => x.text && x.key !== first), 2),
    ahead: once(h.ahead.filter((x) => !(line?.kind === "ahead" && line.ahead.p.id === x.p.id && line.ahead.w.id === x.w.id && !!line.ahead.note === !!x.note)), 2),
  };
  return life.gifs || life.said.length || life.ahead.length ? life : null;
}

// ---------- my games ----------

/** One show's games of mine, how each stands. `rest`: how many more there are. */
export interface GamesOn {
  w: Watch;
  /** They ended, with its season. */
  over: boolean;
  games: PlayingGame[];
  rest: number;
}
/** How many of a show's games are named. */
const NAMED = 3;

/** Each show I play on, in the row's order, and how I stand in each game there: the ones still going, my best first, whichever I'm out of
 *  last; on a season I've just finished, how they ended. Nothing for one game in all: the page has said it. */
export function gamesOf(h: Hub, games: PlayingGame[]): GamesOn[] {
  const rank = (g: PlayingGame) => (g.out ? 100 : 0) + (g.won ? 0 : (placeOf(g) ?? (Number.parseInt(g.chip ?? "", 10) || 90)));
  const on = h.row.flatMap((c): GamesOn[] => {
    if (!isShow(c) || !c.w.yours) return [];
    const here = games.filter((g) => g.seasonId === c.id && !g.archived && (g.fact || g.line));
    const going = here.filter((g) => !g.ended);
    const mine = going.length ? going : justOver(c.w, h.now) ? here : [];
    return mine.length ? [{ w: c.w, over: !going.length, games: [...mine].sort((a, b) => rank(a) - rank(b)).slice(0, NAMED), rest: Math.max(0, mine.length - NAMED) }] : [];
  });
  return on.reduce((n, x) => n + x.games.length, 0) > 1 ? on : [];
}

// ---------- asking someone ----------

/** Someone to ask, about the last one they've seen. */
export interface Asked {
  p: Person;
  w: Watch;
  n: number;
}
/**
 * One I've seen too, or a show that isn't mine. Someone past me isn't asked: their answer would be what I haven't watched. Nor is anyone
 * while a newer one of mine is out that I haven't seen: the chat keeps what's said since from me (chat-fold.ts, by airtime), their answer
 * with it. (A season at everyone's own pace goes by how far they are, so theirs comes through.)
 */
export const canAsk = (p: Person, w: Watch, n: number) => !p.you && n > 0 && (w.mine == null || (w.mine >= n && (w.paced || w.mine >= w.out)));

/** The questions ready to send, as a button says them and as they're posted. */
export const questionsFor = ({ p, w, n }: Asked) => readyQuestions(p.name, `${EpIn(w, n)}`, w.yours);
/** My own words, only where they can't be past whoever's asked: I've seen no more of it than they have. */
export const canWrite = ({ w, n }: Asked) => w.mine == null || w.mine <= n;
