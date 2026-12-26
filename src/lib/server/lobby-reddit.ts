import { textOf } from "../../../rooms/src/filter";
import { TEXT_MAX, type Reddit } from "../../../rooms/src/protocol";
import { sportOf } from "@/lib/sports";
import { surname } from "@/lib/sports/matchup-game";
import { TeamSport, type EspnSummary, type Play } from "@/lib/sports/sport";
import { lobbiesNow, roomsAddress } from "./lobbies";
import type { RedditComment } from "./reddit";

// What Reddit made of a play, in a public lobby with few in it (the user, 2026-12-25: one comment a play at the most, hung under the play it's about, from
// either team's subreddit; on a score one from each side). A phone can't read Reddit, so this machine does, once a game whoever's in its lobby: the two
// teams' game threads, by the couches' own reader (reddit.ts, which keeps one read a thread for everybody), and the plays by the live route's own poller.
// It picks, and the rooms pass on what it picked (rooms/src/room.ts `said`), so every phone has the same one, each at its own television's time.
//
// Only for a game whose lobby has somebody in it, GAMES_MOST at most, every EVERY_MS: two asks of Reddit and one of ESPN a game each time, none of them
// more than a couch watching it already costs. With Reddit away there are just none, and nothing says so.

const EVERY_MS = 30_000;
/** With no lobby open there's nothing to look for: whether there is one is asked this often. */
const IDLE_MS = 120_000;
/** Reddit allows this site 1,000 asks in ten minutes, and the couches come first: these are at most 320 of them. */
export const GAMES_MOST = 8;
/** What's said about a play is said from here after it (sooner where it names somebody in it: before that it's about the one before) till here. A good one's
 *  picked as soon as it's there, and the best of what there is once that's gone by. */
const SAID = { named: 5_000, from: 12_000, soon: 35_000, to: 75_000 };
const GOOD = 4.5;
/** A play older than this as it's looked at has gone by: nobody's told about the first quarter in the third. */
const LATE_MS = 4 * 60_000;

/** The two teams of a game as this reads them. */
export interface GameSide {
  id: string;
  abbr: string;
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
const scoredOn = (p: Play, before: Play | undefined) => Object.values(p.score).reduce((n, v) => n + v, 0) > Object.values(before?.score ?? {}).reduce((n, v) => n + v, 0);
const SNAP = /timeout|warning|^end|kickoff|penalty|no-play/;

export interface Item {
  p: string;
  big?: true;
  all: Reddit[];
}
/** The one comment about each play whose moment's just gone by, or none: said while it was the last thing that happened, about somebody in it or liked by
 *  a few; on a score one from each side. `done`: plays looked at already, which this adds to. */
export function pickFor(o: { plays: Play[]; people: Record<string, { name: string }>; said: (RedditComment & { side: GameSide })[]; sides: GameSide[]; done: Set<string>; now: number }): Item[] {
  const out: Item[] = [];
  const used = new Set<string>();
  o.plays.forEach((p, i) => {
    const at = Date.parse(p.at ?? "");
    if (!Number.isFinite(at) || o.done.has(p.id) || o.now < at + SAID.soon) return;
    const big = scoredOn(p, o.plays[i - 1]);
    const last = o.now >= at + SAID.to;
    if (o.now > at + LATE_MS || (SNAP.test(p.kind) && !big)) return void o.done.add(p.id);
    // Till the next thing happens: past that it's as likely about that one. A score's talked about over whatever comes after it.
    const next = Date.parse(o.plays.slice(i + 1).find((x) => !SNAP.test(x.kind))?.at ?? "");
    const to = at + (big || !Number.isFinite(next) ? SAID.to : Math.min(SAID.to, Math.max(20_000, next - at + 8_000)));
    const names = surnamesOf(p.people.map((id) => o.people[id]?.name ?? ""));
    const about = o.said.flatMap((c) => {
      if (used.has(c.id) || c.at < at + SAID.named || c.at > to || c.score < 1) return [];
      const text = wordsOf(c.body, o.sides);
      if (!text) return [];
      const named = names.some((n) => new RegExp(`\\b${n}\\b`, "i").test(text));
      // Something short and said straight off reads as somebody in the room; a paragraph reads as Reddit.
      const worth = (named ? 4 : 0) + Math.min(4, c.score - 1) + (text.length < 70 ? 1.5 : 0) - (c.at - at) / 60_000;
      return named || (c.at >= at + SAID.from && (c.score >= 2 || big) && ABOUT.test(text)) ? [{ c, text, worth }] : [];
    }).sort((a, b) => b.worth - a.worth || a.c.at - b.c.at);
    const picked = big ? o.sides.flatMap((s) => about.find((x) => x.c.side.id === s.id) ?? []).sort((a, b) => b.worth - a.worth) : about.slice(0, 1);
    // A score waits for both sides; anything else for a good one, or for its time to go by.
    if (!last && (big || !picked.length || picked[0].worth < GOOD)) return;
    o.done.add(p.id);
    if (!picked.length) return;
    for (const x of picked) used.add(x.c.id);
    out.push({ p: p.id, ...(big && { big: true as const }), all: picked.map((x) => ({ team: x.c.side.id, sub: x.c.side.sub, text: x.text, at: x.c.at })) });
  });
  return out;
}

/** One game: its plays, its two threads, what's picked, and the rooms told. */
async function look(event: string, done: Set<string>, base: string, key: string): Promise<void> {
  const [{ liveAnswer }, { readPlace, threadsOf }, { newestComments, redditOn }, { subredditOf }] = await Promise.all([import("./sports/live-proxy"), import("./reddit-place"), import("./reddit"), import("@/lib/sports/subreddits")]);
  if (!redditOn()) return;
  const league = "football/nfl";
  const summary = JSON.parse((await liveAnswer("site", `/apis/site/v2/sports/${league}/summary?event=${event}`, true)).body) as EspnSummary;
  const comp = summary.header?.competitions?.[0];
  if (comp?.status?.type?.state !== "in") return;
  const sides = (comp.competitors ?? []).flatMap((c): GameSide[] => {
    const t = c.team as { id?: string | number; abbreviation?: string; name?: string; displayName?: string } | undefined;
    const sub = subredditOf(league, t?.abbreviation);
    return t?.id && t.abbreviation && sub ? [{ id: String(t.id), abbr: t.abbreviation, name: t.name ?? t.displayName?.split(" ").at(-1) ?? "", sub }] : [];
  });
  if (sides.length !== 2 || !comp.date) return;
  const sport = sportOf(league);
  if (!(sport instanceof TeamSport)) return;
  const plays = sport.timeline(summary).filter((p) => !p.final);
  const box = sport.readBox(summary);
  // The first look at a game: what's gone by has gone by.
  if (!done.size) for (const p of plays.slice(0, -3)) done.add(p.id);
  const place = await readPlace({ league, teams: sides.map((s) => s.abbr), names: sides.map((s) => s.name), at: Date.parse(comp.date) });
  const said = (
    await Promise.all(
      (await threadsOf(place, null)).map(async (t) => {
        const side = sides.find((s) => s.sub.toLowerCase() === t.sub.toLowerCase());
        return side ? (await newestComments(t)).map((c) => ({ ...c, side })) : [];
      })
    )
  ).flat();
  const items = pickFor({ plays: plays.slice(-12), people: box?.people ?? {}, said, sides, done, now: Date.now() });
  if (items.length) await fetch(`${base}/said`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ event, items }), signal: AbortSignal.timeout(8_000) });
}

let running = false;
/** For as long as the server's up. Nothing without the rooms' key, or with LOBBY_REDDIT "off". */
export function lobbyReddit() {
  const [base, key] = [roomsAddress(), process.env.LOBBIES_KEY];
  if (running || !base || !key || process.env.LOBBY_REDDIT === "off") return;
  running = true;
  const seen = new Map<string, Set<string>>();
  const turn = async () => {
    let wait = IDLE_MS;
    try {
      const { games } = await lobbiesNow();
      // The fullest first (lobbies.ts): more than there's room for, and the rest go without.
      for (const g of games.slice(0, GAMES_MOST)) {
        wait = EVERY_MS;
        if (!seen.has(g.event)) seen.set(g.event, new Set());
        await look(g.event, seen.get(g.event)!, base, key).catch((e) => console.error("[lobbies] Reddit:", (e as Error).message));
      }
      for (const k of seen.keys()) if (!games.some((g) => g.event === k)) seen.delete(k);
    } catch (e) {
      console.error("[lobbies] Reddit:", e);
    }
    setTimeout(turn, wait).unref();
  };
  setTimeout(turn, 20_000).unref();
}
