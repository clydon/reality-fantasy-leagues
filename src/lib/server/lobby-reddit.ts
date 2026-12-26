import { textOf } from "../../../rooms/src/filter";
import { TEXT_MAX, type Reddit } from "../../../rooms/src/protocol";
import { sportOf } from "@/lib/sports";
import { bigPlay, footballLog, type LogSide } from "@/lib/sports/football-log";
import { surname } from "@/lib/sports/matchup-game";
import { TeamSport, type EspnSummary, type Play } from "@/lib/sports/sport";
import { openNow, roomsAddress } from "./lobbies";
import type { RedditComment } from "./reddit";

// What Reddit made of a play, in a public lobby with few in it (the user, 2026-12-25: one comment a play at the most, hung under the play it's about, from
// either team's subreddit; on a score one from each side, and since 2026-12-26 on a turnover or a missed kick too). **What's been upvoted comes first** (the
// user, 2026-12-26: "Definitely prioritize upvoted comments (I know when live it might be comments with 2+)"), and each phone keeps to as much of it as it
// was asked to (src/play/room/fans.ts): so what nobody's upvoted is said to be that. A phone can't read Reddit, so this machine does, once a game whoever's in its lobby: the two
// teams' game threads, by the couches' own reader (reddit.ts, which keeps one read a thread for everybody), and the plays by the live route's own poller.
// It picks, and the rooms pass on what it picked (rooms/src/room.ts `said`), so every phone has the same one, each at its own television's time.
//
// Only for a game whose lobby has somebody in it, GAMES_MOST at most, every EVERY_MS: two asks of Reddit and one of ESPN a game each time, none of them
// more than a couch watching it already costs. With Reddit away there are just none, and nothing says so.

const EVERY_MS = 30_000;
/** With no lobby open there's nothing to look for: whether there is one is asked this often while there's football on, so somebody who's walked into the first of
 *  them has Reddit's word on the last few plays within half a minute (they had none in three: the user, 2026-12-26). About 1,900 asks on a full Sunday. */
const WALK_IN_MS = 20_000;
/** And this often while there isn't. */
const IDLE_MS = 120_000;
/** Whether there's football on is asked this often: one ask of ESPN. */
const ON_MS = 10 * 60_000;
/** Reddit allows this site 1,000 asks in ten minutes, and the couches come first: these are at most 320 of them. */
export const GAMES_MOST = 8;
/** What's said about a play is said from here after it (sooner where it names somebody in it: before that it's about the one before) till here. One that's
 *  liked is picked as soon as it's there, and the best of what there is once that's gone by: votes take a minute to come. */
const SAID = { named: 5_000, from: 12_000, soon: 35_000, to: 75_000 };
/** Liked is upvoted by somebody else, and in a thread that's busy one of the few most upvoted of what was said there around that play: 2 is nothing in one of those. */
const LIKED = { least: 2, few: 3 };
/** A play older than this as it's looked at has gone by: nobody's told about the first quarter in the third. */
const LATE_MS = 4 * 60_000;
/** But for the first look at a game, whose room's just opened: this many plays back, and as old as a break makes them. */
const FIRST = { plays: 8, late: 12 * 60_000 };

/** The two teams of a game as this reads them. */
export interface GameSide {
  id: string;
  abbr: string;
  home: boolean;
  /** "Lions". */
  name: string;
  sub: string;
}
const NOISE = /https?:|www\.|\]\(|\bu\/|\br\/|>!|!<|\[(removed|deleted)\]|!\[|giphy|imgur|\bmods?\b|\bupvote|\bdownvote|\bbot\b|this (thread|sub)|edit:/i;
/** This picks what a stranger's told, so it's choosier than what a person may type: nobody's body, nobody hurt, and nothing about the thread or the telly. */
const NOT_THIS = /\b(goon\w*|feet|horny|sexy|tits?|boobs?|cocks?|dicks?|puss(y|ies)|cum\w*|jerk\w*|suck(s|ing)? my|anyone else|commercials?|ads?|amber alert|split ?screen|stream|my (wife|husband|gf|bf|kid|mom|dad))\b|\b(hope|hopefully|wish)\b.*\b(hurt|injur\w*|hammy|hamstring|acl|concuss\w*|break|broken|leg|knee|out for)\b/i;
/** What anybody'd say of a play. Without somebody's name in it, a comment has to have one, or it could be about anything. */
const ABOUT = /\b(catch|caught|throw\w*|threw|run(s|ning)?|ran|sack\w*|block\w*|coverage|call(s|ed|ing)?|play(s|ed|call\w*)?|flag\w*|refs?|hold\w*|held|touchdown|td|kick\w*|punt\w*|defen[sc]e|offen[sc]e|o-?line|ball|drop\w*|tackl\w*|yards?|1st|2nd|3rd|4th|first down|third|fourth|intercept\w*|pick(ed)?|fumbl\w*|open|wide open|screen|blitz\w*|pocket|drive|score[ds]?|fg|field goal|red ?zone|qb|wr|rb|te|cb|zone|route)\b/i;
/** Another game's news, or a team that isn't in this one: a lobby's about its own. */
const TEAMS = "Cardinals Falcons Ravens Bills Panthers Bears Bengals Browns Cowboys Broncos Lions Packers Texans Colts Jaguars Jags Chiefs Raiders Chargers Rams Dolphins Vikings Patriots Pats Saints Giants Jets Eagles Steelers 49ers Niners Seahawks Buccaneers Bucs Titans Commanders".split(" ");
/** A comment as a lobby has it, or null for one it won't: a line of somebody's own words, with nothing in it but them. */
export function wordsOf(body: string, sides: Pick<GameSide, "name">[]): string | null {
  const x = body.replace(/[*_~`#^\\]+/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  if (x.length < 8 || x.length > TEXT_MAX || x.split(" ").length < 2 || NOISE.test(body) || NOT_THIS.test(x) || /^>/.test(body.trim()) || !/[a-z]/i.test(x)) return null;
  const ours = sides.map((s) => s.name.toLowerCase());
  if (TEAMS.some((t) => !ours.some((o) => o === t.toLowerCase() || (o === "49ers" && t === "Niners") || (o === "patriots" && t === "Pats") || (o === "jaguars" && t === "Jags") || (o === "buccaneers" && t === "Bucs")) && new RegExp(`\\b${t}\\b`, "i").test(x))) return null;
  // The same check as what a person types; and as it comes out of that, or the room would refuse it.
  const t = textOf(x);
  return "text" in t ? t.text : null;
}
/** "Gibbs", "St. Brown": what somebody's called in a comment. */
const surnamesOf = (names: string[]) => names.map((n) => surname(n.replace(/\s+(jr\.?|sr\.?|ii|iii|iv|v)$/i, ""))).filter((n) => n.length > 2).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
/** The plays that count as big, by the same rule each phone has (football-log.ts bigPlay). Of a whole game's: a score is one by what it was before. */
export const bigOf = (plays: Play[], sides: LogSide[]): Set<string> => new Set(footballLog(plays, sides).flatMap((d) => d.rows).flatMap((r) => (r.kind === "play" && bigPlay(r) ? [r.play.id] : [])));
const SNAP = /timeout|warning|^end|kickoff|penalty|no-play/;

export interface Item {
  p: string;
  big?: true;
  all: Reddit[];
}
/** The one comment about each play whose moment's just gone by, or none: said while it was the last thing that happened, about somebody in it or liked by
 *  a few; on a big one, one from each side. The most upvoted of those that are about it, whoever they name. `done`: plays looked at already, which this adds to. */
export function pickFor(o: { plays: Play[]; big: ReadonlySet<string>; people: Record<string, { name: string }>; said: (RedditComment & { side: GameSide })[]; sides: GameSide[]; done: Set<string>; now: number; /** How old a play can be. */ late?: number }): Item[] {
  const out: Item[] = [];
  const used = new Set<string>();
  o.plays.forEach((p, i) => {
    const at = Date.parse(p.at ?? "");
    if (!Number.isFinite(at) || o.done.has(p.id) || o.now < at + SAID.soon) return;
    const big = o.big.has(p.id);
    const last = o.now >= at + SAID.to;
    if (o.now > at + (o.late ?? LATE_MS) || (SNAP.test(p.kind) && !big)) return void o.done.add(p.id);
    // Till the next thing happens: past that it's as likely about that one. A big one's talked about over whatever comes after it.
    const next = Date.parse(o.plays.slice(i + 1).find((x) => !SNAP.test(x.kind))?.at ?? "");
    const to = at + (big || !Number.isFinite(next) ? SAID.to : Math.min(SAID.to, Math.max(20_000, next - at + 8_000)));
    const names = surnamesOf(p.people.map((id) => o.people[id]?.name ?? ""));
    const then = o.said.filter((c) => c.at >= at + SAID.named && c.at <= to);
    // Each thread by its own: one's ten times the size of the other.
    const bar = new Map(o.sides.map((s) => [s.id, Math.max(LIKED.least, then.filter((c) => c.side.id === s.id).map((c) => c.score).sort((a, b) => b - a)[LIKED.few - 1] ?? 0)]));
    const about = then.flatMap((c) => {
      if (used.has(c.id) || c.score < 1) return [];
      const text = wordsOf(c.body, o.sides);
      if (!text) return [];
      const named = names.some((n) => new RegExp(`\\b${n}\\b`, "i").test(text));
      if (!named && !(c.at >= at + SAID.from && (c.score >= 2 || big) && ABOUT.test(text))) return [];
      // Between two as liked as each other: somebody in it named, then something short and said straight off, which reads as somebody in the room.
      return [{ c, text, liked: c.score >= bar.get(c.side.id)!, tie: (named ? 4 : 0) + (text.length < 70 ? 1.5 : 0) - (c.at - at) / 60_000 }];
    }).sort((a, b) => Number(b.liked) - Number(a.liked) || b.c.score - a.c.score || b.tie - a.tie || a.c.at - b.c.at);
    const picked = big ? o.sides.flatMap((s) => about.find((x) => x.c.side.id === s.id) ?? []).sort((a, b) => about.indexOf(a) - about.indexOf(b)) : about.slice(0, 1);
    // A big one waits for both sides; anything else for one that's liked, or for its time to go by.
    if (!last && (big || !picked[0]?.liked)) return;
    o.done.add(p.id);
    if (!picked.length) return;
    for (const x of picked) used.add(x.c.id);
    out.push({ p: p.id, ...(big && { big: true as const }), all: picked.map((x) => ({ team: x.c.side.id, sub: x.c.side.sub, text: x.text, at: x.c.at, ...(!x.liked && { unliked: true as const }) })) });
  });
  return out;
}

/** A game that's being looked at. */
interface Looked {
  done: Set<string>;
  first: boolean;
  /** What the first look found, told once more with the next: a room only takes it once its game's begun, which is a few seconds after somebody walks in. */
  again: Item[];
}
/** One game: its plays, its two threads, what's picked, and the rooms told. */
async function look(event: string, x: Looked, base: string, key: string): Promise<void> {
  const { done } = x;
  const [{ liveAnswer }, { readPlace, threadsOf }, { newestComments, redditOn }, { subredditOf }] = await Promise.all([import("./sports/live-proxy"), import("./reddit-place"), import("./reddit"), import("@/lib/sports/subreddits")]);
  if (!redditOn()) return;
  const league = "football/nfl";
  const summary = JSON.parse((await liveAnswer("site", `/apis/site/v2/sports/${league}/summary?event=${event}`, true)).body) as EspnSummary;
  const comp = summary.header?.competitions?.[0];
  if (comp?.status?.type?.state !== "in") return;
  const sides = (comp.competitors ?? []).flatMap((c): GameSide[] => {
    const t = c.team as { id?: string | number; abbreviation?: string; name?: string; displayName?: string } | undefined;
    const sub = subredditOf(league, t?.abbreviation);
    return t?.id && t.abbreviation && sub ? [{ id: String(t.id), abbr: t.abbreviation, home: c.homeAway === "home", name: t.name ?? t.displayName?.split(" ").at(-1) ?? "", sub }] : [];
  });
  if (sides.length !== 2 || !comp.date) return;
  const sport = sportOf(league);
  if (!(sport instanceof TeamSport)) return;
  const plays = sport.timeline(summary).filter((p) => !p.final);
  const box = sport.readBox(summary);
  // The first look at a game: the last few plays, since somebody's just walked in, and what went by before them has gone by.
  if (x.first) for (const p of plays.slice(0, -FIRST.plays)) done.add(p.id);
  const place = await readPlace({ league, teams: sides.map((s) => s.abbr), names: sides.map((s) => s.name), at: Date.parse(comp.date) });
  const said = (
    await Promise.all(
      (await threadsOf(place, null)).map(async (t) => {
        const side = sides.find((s) => s.sub.toLowerCase() === t.sub.toLowerCase());
        return side ? (await newestComments(t)).map((c) => ({ ...c, side })) : [];
      })
    )
  ).flat();
  const items = pickFor({ plays: plays.slice(-12), big: bigOf(plays, sides), people: box?.people ?? {}, said, sides, done, now: Date.now(), ...(x.first && { late: FIRST.late }) });
  const all = [...x.again, ...items];
  x.again = x.first ? items : [];
  x.first = false;
  if (all.length) await fetch(`${base}/said`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ event, items: all }), signal: AbortSignal.timeout(8_000) });
}

/** Whether there's an NFL game on, or one within a few minutes of it; and yes where nobody can say. */
let on: { is: boolean; at: number } | null = null;
async function footballOn(now = Date.now()): Promise<boolean> {
  if (on && now - on.at < ON_MS) return on.is;
  try {
    const { liveAnswer } = await import("./sports/live-proxy");
    const x = JSON.parse((await liveAnswer("site", "/apis/site/v2/sports/football/nfl/scoreboard", false)).body) as { events?: { date?: string; status?: { type?: { state?: string } } }[] };
    if (!x.events) throw new Error("no games in it");
    const is = x.events.some((e) => e.status?.type?.state === "in" || (e.status?.type?.state === "pre" && Date.parse(e.date ?? "") < now + ON_MS));
    on = { is, at: now };
  } catch {
    on = { is: true, at: now };
  }
  return on.is;
}

let running = false;
/** For as long as the server's up. Nothing without the rooms' key, or with LOBBY_REDDIT "off". */
export function lobbyReddit() {
  const [base, key] = [roomsAddress(), process.env.LOBBIES_KEY];
  if (running || !base || !key || process.env.LOBBY_REDDIT === "off") return;
  running = true;
  const seen = new Map<string, Looked>();
  const turn = async () => {
    let wait = IDLE_MS;
    try {
      const games = await openNow(base, key);
      // The fullest first (lobbies.ts): more than there's room for, and the rest go without.
      for (const g of games.slice(0, GAMES_MOST)) {
        wait = EVERY_MS;
        if (!seen.has(g.event)) seen.set(g.event, { done: new Set(), first: true, again: [] });
        await look(g.event, seen.get(g.event)!, base, key).catch((e) => console.error("[lobbies] Reddit:", (e as Error).message));
      }
      for (const k of seen.keys()) if (!games.some((g) => g.event === k)) seen.delete(k);
      if (wait === IDLE_MS && (await footballOn())) wait = WALK_IN_MS;
    } catch (e) {
      console.error("[lobbies] Reddit:", e);
    }
    setTimeout(turn, wait).unref();
  };
  setTimeout(turn, 20_000).unref();
}
