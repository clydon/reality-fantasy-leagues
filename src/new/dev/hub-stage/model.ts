// The hub stage's model (local development only: docs/design-round/hub-j-shape.md, round 3): what the three directions stage, in the
// user's order. What's up for me (one thing first, the rest plainly there), the shows (mine, then what the others watch), and the page's
// life (who just moved, who's watching now). Pure; the spoiler rules are the hub lab's (../hub-lab/model.ts), which it stands on.
import { airTime, dayDiff, hourOf } from "../../clock";
import type { Couch, CouchHub, Home, HomeShow, Move } from "../../data";
import { moveHref } from "../../hub/sections";
import { ordinal } from "../../games";
import { showOfMove } from "../../hub/next-show";
import { moveCard } from "../../show/moves";
import { paths } from "../../routes";
import { modelOf, startsIn, when, type LabModel, type Person, type ShowRef } from "../hub-lab/model";
import type { Cut, Side, Sport, StageExtra, TeamGame } from "./read";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** One of the things you watch. */
export interface Watch {
  id: string;
  s: ShowRef;
  poster: string | null;
  cut: Cut | null;
  /** Who's on it and how far, you first, then the furthest. */
  who: { p: Person; n: number }[];
  /** The last episode out (0: none), how many there'll be, and the next one. */
  out: number;
  total: number;
  /** What you have to watch: 0 when you're up to date or don't follow it. */
  left: number;
  /** Your state in a few words, and what's next. */
  state: string;
  next: string | null;
  /** The shortest word for it: a tile's, a tag's. */
  tag: string;
  yours: boolean;
  /** One of yours due on it. */
  due: Move | null;
  /** An episode that came out in the last day or so. */
  fresh: boolean;
  /** Its season ended long before you got to it: no dates on it, any night is its night. */
  old: boolean;
  /** "Wed 8 PM", for the next one at the end of the line. */
  nextDay: string | null;
  /** When you finished it: "In September". */
  when: string | null;
  /** "You left off Sunday". */
  leftOff: string | null;
  year: number | null;
}

export type Todo =
  | { kind: "move"; key: string; w: Watch; title: string; game: string; by: string; at: number | null; href: string; n: number | null }
  | { kind: "live"; key: string; w: Watch; title: string; by: string; at: null; href: string; n: number }
  | { kind: "tonight"; key: string; w: Watch; title: string; by: string; at: number; href: string; n: number }
  | { kind: "watch"; key: string; w: Watch; title: string; by: string; at: null; href: string; n: number }
  | { kind: "soon"; key: string; w: Watch; title: string; by: string; at: number; href: string; n: number }
  | { kind: "game"; key: string; g: TeamGame; title: string; by: string; at: number };

/** Someone moved along a show. */
export interface News {
  key: string;
  p: Person;
  w: Watch;
  n: number;
  at: number;
  /** "just watched", "watched". */
  verb: string;
  ago: string;
  /** You can talk about it: you've seen it, or it isn't one of yours. */
  open: boolean;
}

export interface Now {
  p: Person;
  /** What they're watching: a show's episode, or a team's game. */
  what: string;
  w: Watch | null;
  n: number | null;
}

export interface Stage {
  m: LabModel;
  you: Person;
  todo: Todo[];
  mine: Watch[];
  finished: Watch[];
  /** The one thing someone did that the page says first. */
  hot: News | null;
  theirs: Watch[];
  news: News[];
  now: Now[];
  team: (Sport & { own: Side; other: Side; fansOf: Person[]; watchers: Person[]; mineIsHome: boolean }) | null;
  at: number;
  /** A note a friend left at the episode you've just finished. */
  found: { userId: string; seasonId: string; episode: number; /** Null while it's on its way: the envelope's there, shut. */ text: string | null } | null;
  /** "Tonight, on Prime Video": its hour is the number over it. */
  teamDay: string;
  extra: StageExtra;
}

/** "Tomorrow at 8 PM" near, "Wed 8 PM" further on. */
const nearWords = (t: number, now: number) => (dayDiff(t, now) === 1 ? `tomorrow at ${hourOf(t)}` : airTime(t));
const byWords = (t: number, now: number) => {
  const min = Math.round((t - now) / 60_000);
  if (min <= 90) return `locks ${when(t, now)}`;
  const d = dayDiff(t, now);
  const h = hourOf(t);
  return d === 0 ? `by ${h} tonight` : d === 1 ? `by ${h} tomorrow` : `by ${new Date(t).toLocaleDateString("en-US", { weekday: "long" })}, ${h}`;
};
const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** When the one you haven't seen came out: the button under it already says which. */
function outSince(extra: StageExtra, id: string, n: number, now: number): string {
  const air = extra.airs.find((a) => a.seasonId === id && a.episode === n);
  if (!air) return "A new one's out";
  const t = Date.parse(air.at);
  const d = dayDiff(t, now);
  return `Out since ${d === 0 ? "tonight" : d === -1 ? "last night" : d > -7 ? new Date(t).toLocaleDateString("en-US", { weekday: "long" }) : new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;
}

/** Who's ahead of you on it: the reason to watch it. Nobody: who's waiting with you, or where you left off. */
function seenBy(w: Watch, n: number): string {
  const who = w.who.filter((x) => !x.p.you && x.n >= n).map((x) => x.p);
  if (who.length) return `${who.length > 2 ? `${who.length} of you` : names(who)} ${who.length > 1 ? "have" : "has"} seen it`;
  const level = w.who.filter((x) => !x.p.you && x.n === n - 1).map((x) => x.p);
  return level.length ? `${names(level)} ${level.length > 1 ? "haven't" : "hasn't"} either` : (w.leftOff ?? "From the start");
}

function watchOf(m: LabModel, home: Home, extra: StageExtra, s: ShowRef): Watch {
  const raw = home.shows.find((x) => x.seasonId === s.seasonId) ?? home.couchShows.find((x) => x.seasonId === s.seasonId);
  const who = m.people
    .filter((p) => p.marks.has(s.seasonId))
    .map((p) => ({ p, n: p.marks.get(s.seasonId)! }))
    .sort((a, b) => Number(b.p.you) - Number(a.p.you) || b.n - a.n);
  const mine = s.mine;
  const left = mine == null ? 0 : Math.max(0, s.aired - mine);
  const at = s.next?.at ?? null;
  const live = !!s.next?.live;
  const dueMove = m.moves.find((x) => showOfMove(home, x)?.seasonId === s.seasonId) ?? null;
  const began = raw && "premiereDate" in raw && raw.premiereDate ? Date.parse(`${raw.premiereDate}T12:00:00Z`) : null;
  const old = s.over && began != null && m.now - began > 540 * DAY;
  const fin = extra.mine[s.seasonId]?.finished ? Date.parse(extra.mine[s.seasonId].finished!) : null;
  const state =
    s.aired === 0 ? (at ? startsIn(at, m.now)[0] : "Not out yet")
    : mine == null ? `${s.aired === s.total ? `All ${s.aired}` : s.aired} episodes out`
    : old && left > 0 ? `${mine} down, ${left} to go`
    : left === 1 ? outSince(extra, s.seasonId, s.aired, m.now)
    : left > 1 ? (mine === 0 ? `${left} episodes out` : `${left} episodes to catch up on`)
    : s.over ? "You finished it"
    : "You're up to date";
  const near = at != null && at - m.now < 7 * DAY;
  const next = live ? `Episode ${s.next!.n} is on now` : at == null || s.over ? null : s.aired === 0 ? startsIn(at, m.now)[1] : dayDiff(at, m.now) === 0 ? `Episode ${s.next!.n} ${/^in/.test(when(at, m.now)) ? "starts " : ""}${when(at, m.now)}` : `Episode ${s.next!.n}, ${near ? nearWords(at, m.now) : when(at, m.now)}`;
  const air = extra.airs.find((a) => a.seasonId === s.seasonId && a.episode === s.aired);
  return {
    id: s.seasonId,
    s,
    poster: raw?.show.artUrl ?? s.art,
    cut: extra.cuts[s.seasonId] ?? null,
    who,
    out: s.aired,
    total: s.total,
    left,
    state,
    next,
    tag: live ? "On now" : left > 0 ? (old ? `Ep ${mine! + 1} next` : left === 1 ? `Ep ${s.aired} out` : `${left} to watch`) : at != null && !s.over ? (dayDiff(at, m.now) === 0 ? "Tonight" : near ? airTime(at) : new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" })) : "Finished",
    yours: mine != null,
    due: dueMove,
    fresh: !!air && m.now - Date.parse(air.at) < 30 * HOUR,
    old,
    nextDay: at != null && !s.over ? (live ? "On now" : dayDiff(at, m.now) === 0 ? hourOf(at) : near ? airTime(at) : new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" })) : null,
    when: fin ? (m.now - fin < 6 * DAY ? "This week" : `In ${new Date(fin).toLocaleDateString("en-US", { month: "long" })}`) : null,
    leftOff: extra.mine[s.seasonId] && (mine ?? 0) > 0 ? `You left off ${agoOf(Date.parse(extra.mine[s.seasonId].moved), m.now)}` : null,
    year: began ? new Date(began).getFullYear() : null,
  };
}

/** "Just watched" while it's still warm; the day after that. */
function agoOf(t: number, now: number): string {
  const min = Math.round((now - t) / 60_000);
  if (min < 60) return min < 5 ? "just now" : `${Math.round(min / 5) * 5} minutes ago`;
  const d = dayDiff(t, now);
  if (d === 0) return min < 100 ? "an hour ago" : `${Math.round(min / 60)} hours ago`;
  if (d === -1) return new Date(t).getHours() >= 17 ? "last night" : "yesterday";
  return new Date(t).toLocaleDateString("en-US", { weekday: "long" });
}

export function stageOf(home: Home, couch: Couch, hub: CouchHub | undefined, extra: StageExtra): Stage {
  const m = modelOf(home, couch, hub, extra);
  const all = m.shows.map((s) => watchOf(m, home, extra, s));
  const of = (id: string) => all.find((w) => w.id === id);
  const person = (id: string) => m.people.find((p) => p.id === id);

  // ---- what's up for me: what can't wait first (a game that's on, a move by its lock, tonight's show), then what will.
  const todo: (Todo & { rank: number })[] = [];
  const t = extra.team?.you ? extra.team : null;
  if (t && t.mine.state === "in") todo.push({ kind: "game", key: `game-${t.mine.id}`, g: t.mine, title: "", by: "On now", at: 0, rank: 0 });
  for (const x of m.moves) {
    const raw = showOfMove(home, x) as HomeShow | undefined;
    const w = raw && of(raw.seasonId);
    if (!raw || !w) continue;
    const at = x.deadline ? Date.parse(x.deadline) : null;
    const card = moveCard(x, raw.seasonId, false);
    todo.push({ kind: "move", key: `${x.kind}-${x.leagueId}`, w, title: card.title, game: x.leagueName, by: at ? byWords(at, m.now) : "Now", at, href: moveHref(x, raw.seasonId), n: x.episode ?? null, rank: at ?? m.now });
  }
  if (t && t.mine.state === "pre" && dayDiff(Date.parse(t.mine.at), m.now) === 0) {
    const at = Date.parse(t.mine.at);
    // Ahead of a show the same evening: a show keeps till you're ready, a game doesn't.
    todo.push({ kind: "game", key: `game-${t.mine.id}`, g: t.mine, title: "", by: capital(when(at, m.now)), at, rank: at - 4 * HOUR });
  }
  for (const w of all.filter((x) => x.yours)) {
    const at = w.s.next?.at ?? null;
    const n = w.s.next?.n ?? 0;
    if (w.s.next?.live) todo.push({ kind: "live", key: `live-${w.id}`, w, title: `Episode ${n}`, by: "On now", at: null, href: paths.watch(w.id, n), n, rank: m.now });
    else if (at != null && dayDiff(at, m.now) === 0 && w.left === 0) todo.push({ kind: "tonight", key: `tonight-${w.id}`, w, title: `Episode ${n}`, by: capital(when(at, m.now)), at, href: paths.show(w.id), n, rank: at });
    if (w.left > 0) {
      const first = w.s.mine! + 1;
      todo.push({ kind: "watch", key: `watch-${w.id}`, w, title: `Watch Episode ${first}`, by: seenBy(w, first), at: null, href: paths.watch(w.id, first), n: first, rank: m.now + 3 * DAY + w.left * HOUR - (w.fresh ? DAY : 0) });
    }
  }
  if (!todo.length) {
    const soon = all.filter((w) => w.yours && w.s.next?.at).sort((a, b) => a.s.next!.at! - b.s.next!.at!)[0];
    if (soon) {
      const at = soon.s.next!.at!;
      todo.push({ kind: "soon", key: `soon-${soon.id}`, w: soon, title: soon.s.aired === 0 ? startsIn(at, m.now)[0] : `Episode ${soon.s.next!.n}`, by: soon.s.aired === 0 ? (startsIn(at, m.now)[1] ?? "") : capital(when(at, m.now)), at, href: paths.show(soon.id), n: soon.s.next!.n, rank: at });
    }
  }
  todo.sort((a, b) => a.rank - b.rank);
  // A show already asking for a move says it's on tonight itself.
  const asked = new Set(todo.filter((x) => x.kind === "move").map((x) => (x as { w: Watch }).w.id));
  for (let i = todo.length - 1; i >= 0; i--) if (todo[i].kind === "tonight" && asked.has((todo[i] as { w: Watch }).w.id)) todo.splice(i, 1);

  // ---- who moved, the newest first; never someone who hides where they are, never past what the read shares.
  const news: News[] = extra.recent.flatMap((r) => {
    const p = person(r.userId);
    const w = of(r.seasonId);
    if (!p || p.hidden || !w || p.marks.get(w.id) !== r.seen) return [];
    const at = Date.parse(r.at);
    return [{ key: `${p.id}|${w.id}|${r.seen}`, p, w, n: r.seen, at, verb: m.now - at < 100 * 60_000 ? "just watched" : "watched", ago: agoOf(at, m.now), open: w.s.mine == null || w.s.mine >= r.seen }];
  });

  const now: Now[] = m.friends
    .filter((p) => p.here)
    .flatMap((p) => {
      const w = p.here!.seasonId ? of(p.here!.seasonId) : undefined;
      const n = Number(/Ep (\d+)/.exec(p.here!.what)?.[1]) || null;
      return w ? [{ p, what: `${w.s.name}${n ? `, Episode ${n}` : ""}`, w, n }] : [];
    });
  const team = extra.team;
  const ours = team ? (team.mine.home.id === team.team ? team.mine.home : team.mine.away) : null;
  for (const id of team && team.mine.state === "in" ? team.watching : []) {
    const p = person(id);
    if (p && !p.you) now.push({ p, what: `the ${ours!.name}`, w: null, n: null });
  }

  // ---- the shows: what someone just did first, then an episode out, then by when they're next on.
  const lead = todo[0] && "w" in todo[0] ? todo[0].w.id : null;
  // Somewhere other than the first show, where it can be: that one is on screen already.
  const warm = news.filter((n) => m.now - n.at < 36 * HOUR);
  const hotNews = warm.find((n) => n.w.id !== lead && n.open) ?? warm.find((n) => n.w.id !== lead) ?? warm[0] ?? null;
  const hot = hotNews?.w.id ?? null;
  const at = (w: Watch) => w.s.next?.at ?? 9e15;
  // What has something for me first; inside that, always in the order I took them up, so a poster stays where I left it.
  const took = (w: Watch) => (extra.mine[w.id] ? Date.parse(extra.mine[w.id].started) : 9e15);
  const lit = (w: Watch) => w.left > 0 || w.id === hot || m.moves.some((x) => showOfMove(home, x)?.seasonId === w.id) || at(w) - m.now < 90 * 60_000;
  const order = (a: Watch, b: Watch) => Number(lit(b)) - Number(lit(a)) || took(a) - took(b) || a.s.name.localeCompare(b.s.name);
  // A season you've all finished, once it's been let go: a poster on the shelf, not a picture on the page.
  const done = (w: Watch) => w.s.over && w.left === 0 && w.id !== hot && w.id !== lead && w.who.every((x) => x.p.you || x.n >= w.out);
  // Just past an episode with a friend's words on it: they were waiting there.
  const own = Object.entries(extra.mine).filter(([id, x]) => of(id) && m.now - Date.parse(x.moved) < HOUR);
  const found = own.flatMap(([id, x]) => m.extra.bits.filter((b) => b.seasonId === id && b.text && b.userId !== m.you.id && b.episode === of(id)!.s.mine && Date.parse(b.at) < Date.parse(x.moved)))[0];
  // Said a moment ago, the server's answer still coming: the note that was sealed there is mine now.
  const just = extra.sealed.find((x) => (of(x.seasonId)?.s.mine ?? -1) >= x.episode);
  return {
    found: found ? { userId: found.userId, seasonId: found.seasonId, episode: found.episode, text: found.text! } : just ? { userId: just.userId, seasonId: just.seasonId, episode: just.episode, text: null } : null,
    teamDay: t ? `${[gameTime(t.mine, m.now).split(",")[0], t.mine.place ? `in ${t.mine.place}` : null].filter(Boolean).join(", ")}${t.mine.network ? `, on ${t.mine.network}` : ""}` : "",
    extra,
    m,
    you: m.you,
    todo,
    hot: hotNews,
    mine: all.filter((w) => w.yours && !done(w)).sort(order),
    finished: all.filter((w) => w.yours && done(w)),
    theirs: all.filter((w) => !w.yours && w.who.length).sort((a, b) => b.who.length - a.who.length || at(a) - at(b)),
    news,
    now,
    team: t && ours ? { ...t, own: ours, other: ours === t.mine.home ? t.mine.away : t.mine.home, mineIsHome: ours === t.mine.home, fansOf: t.fans.map(person).filter((p): p is Person => !!p), watchers: t.watching.map(person).filter((p): p is Person => !!p && !p.you) } : null,
    at: m.now,
  };
}

export const names = (ps: { name: string }[]) => (ps.length <= 2 ? ps.map((p) => p.name).join(" and ") : ps.length === 3 ? `${ps[0].name}, ${ps[1].name} and ${ps[2].name}` : `${ps[0].name}, ${ps[1].name} and ${ps.length - 2} more`);

/** When a game is, said short: "Sunday, 9:30 AM", "Tonight, 8:15 PM". */
export function gameTime(g: TeamGame, now: number): string {
  const t = Date.parse(g.at);
  const d = dayDiff(t, now);
  const h = new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");
  return `${d === 0 ? (new Date(t).getHours() >= 17 ? "Tonight" : "Today") : d === 1 ? "Tomorrow" : new Date(t).toLocaleDateString("en-US", { weekday: "long" })}, ${h}`;
}

// ---------- the channels ----------

export type Act =
  | { kind: "move"; title: string; line: string; href: string; soon: boolean }
  | { kind: "join" | "start"; title: string; line: string; href: string; faces: Person[] }
  /** `n`: the episode, which I can also say I've seen from here. */
  | { kind: "watch"; title: string; line: string; href: string; faces: Person[]; n: number }
  | { kind: "note"; title: string; line: string; p: Person };

interface Base {
  id: string;
  name: string;
  tag: string;
  /** It has something for me now: it throws its light. Else it stands by, dim. */
  lit: boolean;
  due: boolean;
  live: boolean;
  theirs: boolean;
  first: boolean;
}
export type Chan =
  | (Base & { kind: "team"; game: string; away: string; home: string })
  | (Base & {
      kind: "show";
      w: Watch;
      head: string;
      under: string | null;
      act: Act | null;
      /** How my game here stands, where nothing's asked of me. */
      standing: { name: string; fact: string; rank: number | null; href: string } | null;
      pace: string | null;
    });

/** The row, first to last: what it opens on, then mine by what they need, then what only the others watch. It opens on what can't wait: a
 *  game that's on, the soonest thing due, tonight's show, an episode I haven't seen; with none of those, what starts next. */
export function channelsOf(st: Stage): Chan[] {
  const m = st.m;
  const lead = st.todo[0];
  const leadId = !lead ? null : lead.kind === "game" ? "team" : lead.w.id;
  const shows = [...st.mine, ...st.theirs].map((w): Chan => {
    const mine = st.todo.filter((t): t is Extract<Todo, { kind: "move" }> => t.kind === "move" && t.w.id === w.id);
    const others = w.who.filter((x) => !x.p.you);
    const here = st.now.filter((x) => x.w?.id === w.id).map((x) => x.p);
    const next = w.s.next;
    const soon = next?.at != null && next.at > m.now && next.at - m.now < 90 * 60_000;
    const watch = st.todo.find((t) => t.kind === "watch" && t.w.id === w.id) as Extract<Todo, { kind: "watch" }> | undefined;
    // Someone's into a season I finished: it's back, and what I have for them is a note.
    const starter = w.yours && w.s.over && w.left === 0 ? others.filter((x) => x.n < w.out && x.n > 0).sort((a, b) => (newsAt(st, b.p, w) ?? 0) - (newsAt(st, a.p, w) ?? 0))[0] : undefined;
    const game = m.games.find((g) => g.seasonId === w.id);
    let act: Act | null = null;
    if (mine[0]) act = { kind: "move", title: mine[0].title, line: /^locks/.test(mine[0].by) ? `${mine[0].by.charAt(0).toUpperCase()}${mine[0].by.slice(1)}` : `${mine[0].game}, ${mine.length > 1 ? `then ${mine.length - 1} more` : mine[0].at === next?.at ? "before it airs" : mine[0].by}`, href: mine[0].href, soon: mine[0].at != null && mine[0].at - m.now < HOUR };
    else if (next?.live || (soon && here.length)) act = { kind: "join", title: "Watch along", faces: here, line: here.length ? `${names(here)} ${here.length > 1 ? "are" : "is"} in` : "Tonight's chat, as it airs", href: paths.watch(w.id, next!.n) };
    else if (watch) act = { kind: "watch", title: watch.title, line: watch.by, href: watch.href, n: watch.n, faces: others.filter((x) => x.n >= watch.n).map((x) => x.p) };
    else if (starter) act = { kind: "note", title: `Leave ${starter.p.name} a note`, line: "It waits at the episode you pick", p: starter.p };
    else if (!w.yours) act = { kind: "start", title: "Start it", faces: others.map((x) => x.p), line: w.out === w.total ? `All ${w.total} episodes are out` : `${w.out} episodes out`, href: paths.show(w.id) };
    const started = st.extra.mine[w.id] ? Date.parse(st.extra.mine[w.id].started) : null;
    const seen = w.s.mine ?? 0;
    let pace: string | null = null;
    if (started && seen > 1 && w.old && w.left > 0) {
      const done = m.now + ((m.now - started) / seen) * w.left;
      pace = `At your pace, done by ${new Date(done).toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;
    } else if (next?.at && !w.s.over && w.out > 0) pace = `Next: ${w.nextDay}`;
    const head = starter
      ? `${starter.p.name} ${starter.n > 3 ? "is watching" : "just started"} it`
      : next?.live ? `Episode ${next.n}`
      : !w.yours ? `${names(others.map((x) => x.p))} ${others.length > 1 ? "watch" : "watches"} this`
      : (mine[0] || soon || (w.left === 0 && next?.at != null && dayDiff(next.at, m.now) === 0)) && w.next ? w.next
      : w.state;
    const under = starter ? `You finished it ${w.when ? w.when.charAt(0).toLowerCase() + w.when.slice(1) : ""}`.trim()
      : next?.live ? `Since ${hourOf(next.at!)}`
      : w.old && w.left > 0 ? `From ${w.year}, any night is its night`
      : w.out === 0 ? w.next
      : w.s.over && w.left === 0 && w.when ? `${w.when}, all ${w.total} episodes`
      : null;
    const hot = st.hot?.w.id === w.id;
    // How I'm doing, on the line under what the show says, while something's asked of me; with nothing asked, it has a line of its own.
    const place = game?.rank && game.fact ? `You\u2019re ${ordinal(Number(game.rank.replace(/^T/, "")))}, ${game.fact}` : null;
    return {
      kind: "show", id: w.id, w, name: w.s.full, head, under: under ?? (act && act.kind !== "start" ? place : null), act, pace,
      tag: starter ? `${starter.p.name} started` : w.tag,
      due: mine.length > 0, live: !!next?.live, theirs: !w.yours, first: w.id === leadId,
      lit: mine.length > 0 || !!next?.live || w.left > 0 || hot || here.length > 0 || soon || !!starter,
      standing: !act && game && (game.fact || game.line) ? { name: game.name, fact: game.fact || game.line || "", rank: game.rank ? Number(game.rank.replace(/^T/, "")) : null, href: paths.gamePage(game.seasonId, game.leagueId) } : null,
    };
  });
  const t = st.team;
  if (t) {
    const at = Date.parse(t.mine.at);
    const on = t.mine.state === "in";
    const today = dayDiff(at, m.now) === 0;
    const w = new Date(at).toLocaleDateString("en-US", { weekday: "short" });
    const h = new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");
    const team: Chan = { kind: "team", id: "team", name: t.own.name, game: t.mine.id, away: t.mine.away.color, home: t.mine.home.color, live: on, due: false, theirs: false, first: leadId === "team", lit: on || today || dayDiff(at, m.now) === 1, tag: on ? "On now" : t.mine.state === "post" ? "Final" : today ? `Tonight ${h.replace(" PM", "")}` : dayDiff(at, m.now) === 1 ? "Tomorrow" : `${w} ${h}` };
    const i = shows.findIndex((c) => c.kind === "show" && (c.theirs || (!c.lit && (c.w.s.next?.at ?? 9e15) > at)));
    shows.splice(i < 0 ? shows.length : i, 0, team);
  }
  return [...shows.filter((c) => c.first), ...shows.filter((c) => !c.first)];
}

const newsAt = (st: Stage, p: Person, w: Watch) => st.news.find((n) => n.p.id === p.id && n.w.id === w.id)?.at;
