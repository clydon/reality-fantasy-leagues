// One card for a face (docs/design-round/one-face.md; the user, 2026-12-23: "Especially 4 for consistency and predictability"): what the card
// says about somebody on a show, worked out from the reads the app already has (their season, every stat, your games). Pure. An athlete's card
// is the same shape from other reads. The parts have one order, whatever was tapped; what was tapped only says which is open and marked.
import type { SeasonStats } from "@/lib/server/season-stats";
import { goneFor, lastAway } from "@/lib/game/away";
import type { CastStat } from "@/lib/game/cast-stats";
import type { GameView } from "@/lib/game/game-view";
import { bandOf, type Band } from "@/lib/game/moment-bands";
import { scoredAt } from "@/lib/game/part-words";
import { finishWord } from "@/new/show/finish";
import { plainly } from "@/new/show/record/moments";
import { VOTES, allOf, type Holds, bookOf, leads, nth, numberOf, placeWords, rankOf, topOf, valueOf, type Book, type EveryStat, type Stat } from "@/lib/stats/every";

/** What was tapped: an episode of theirs, a game they're in, one of their stats, or a vote. Nothing: only their face. */
export type From = { night?: number; game?: string; stat?: string; votes?: boolean };

export interface Moment {
  label: string;
  /** The result behind it, by its type in the season's results ("idolPlayed"; LEFT, how they left): what a fix opens on. */
  type?: string;
  times: number;
  /** Its label says how many already ("9 jury votes"). */
  counted?: true;
  /** In the game the points are counted in; none for somebody who only watches. */
  points: number | null;
  band: Band;
}
export interface Night {
  n: number;
  /** "Episode 8", "Week 15 at Vikings". */
  title: string;
  /** Under its bar, where its number says little (a day's game: the day of the month). */
  tick?: string;
  /** in: they were there; gone: after they left; off: there was one without them (a bye, sent away); held: a score you haven't asked for. */
  state: "in" | "gone" | "off" | "held";
  /** Why it's off, or what it says beside an empty night: "Bye week". */
  why?: string;
  /** The night's points by band, from the line up, and under it; how many of each for somebody who only watches. */
  bars: Partial<Record<Band, number>>;
  /** Over the bar: what it came to. */
  top: string | null;
  total: number | null;
  /** How it counted for you there: "On your bench, so it didn't count". */
  counted?: string | null;
  /** The game it's counted in hadn't started: what they did then is none of its total. */
  before?: true;
  moments: Moment[];
}
export interface GameRow {
  id: string;
  name: string;
  /** Who has them: "On your team and Sam's", "On nobody's team", "Picked by you, Ep 8". */
  who: string;
  mine: boolean;
  /** What they've scored there; none in a game that isn't counted in points. */
  points: number | null;
  /** Where that puts them among everybody: "2nd of 21". */
  place: string | null;
  holders: { id: string; name: string; you: boolean; line: string; points: number | null }[];
  /** Where they're bought (GameView.cap): what they've cost going into each episode, and the ones they were yours. Absent in any other game. */
  costs?: { name: string; cost: number | null; mine: boolean }[];
}
export interface VoteRow {
  n: number;
  /** They weren't at that night's vote. */
  away?: boolean;
  /** `went`: they were who left, and how the show says it ("Voted out", "Evicted", "Banished"). */
  to: { name: string; photo: string | null; went: string | null } | null;
  by: { name: string; photo: string | null }[];
  against: number;
}
export interface StatRow {
  key: string;
  label: string;
  place: string;
  number: string;
  /** Each night's count; 0: none that night, null: they weren't there for it, −1: they'd left. */
  nights: (number | null)[];
  /** Under each, where its number says little (a day's game). */
  ticks?: string[];
  bad: boolean;
}
export interface Count {
  id: string;
  name: string | null;
  /** What it counts where that isn't a game's points: "Place each leg". */
  say?: string;
  nights: Night[];
  /** The busiest night anyone had, so a quiet season looks quiet. */
  scale: { up: number; down: number };
}
export type Tone = "in" | "out" | "won" | "final";
export interface FaceCard {
  id: string;
  /** What they go by, in the head; and the whole of it, when that's more. */
  called: string;
  name: string;
  /** One; two for a team of two, who are one card. */
  photos: (string | null)[];
  colour: string | null;
  /** Their group, their job on the boat, their position and team. */
  sub: string | null;
  standing: { word: string; tone: Tone };
  /** The best fact about them, where there is one: what they've done most of anyone. */
  best: { label: string; number: string; say: string } | null;
  /** What else is said before the parts: something they're holding, or what this list knows of them that matters here. */
  about: string[];
  /** Your games on it, in the order they always have; null for somebody in none. */
  games: GameRow[] | null;
  nightsTitle: string;
  /** Said where there's nothing of theirs yet and it isn't waiting on you to watch (a lineman, whom no box score lists). */
  none?: string;
  /** Their nights, counted in each of your games that scores by what happens (the first is the one it opens on); once, by how much they did,
   *  for somebody who only watches (no name). */
  counts: Count[];
  /** The parts' names in the row that jumps to them. */
  jumps: { nights: string; stats: string; story: string };
  /** Somebody in a story: what's known of them in words, the newest episode first (`big`: killed off, got together), in place of nights, stats and a list of moments: nothing's counted there. */
  told?: { n: number; title: string; /** The episode's own name, and a picture from it. */ name?: string | null; still?: string | null; big: string[]; words: string[] }[];
  votes: { said: string; rows: VoteRow[] } | null;
  stats: { title: string; said: string; groups: { label: string; rows: StatRow[] }[] };
  story: { title: string; said: string; about: string[]; nights: { n: number; title: string; words: string }[] };
}

/** A moment that's how they left. */
export const LEFT = "left";
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const plain = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
/** "+4.5", "−2", "0". */
export const signed = (n: number) => (n > 0 ? `+${plain(n)}` : n < 0 ? `−${plain(-n)}` : "0");
const andList = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Who has them in a game, in words that can't be taken for whose points these are. */
export function whoHas(names: string[], you: boolean, seats: number): string {
  const n = names.length + Number(you);
  if (!n) return "On nobody’s team";
  if (n > 2 && n === seats) return "On everybody’s team";
  if (!you) return n > 2 ? `On ${n} teams` : `On ${andList(names.map((x) => `${x}’s`))} ${n > 1 ? "teams" : "team"}`;
  return n > 2 ? `On your team and ${n - 1} more` : `On your team${names.length ? ` and ${names[0]}’s` : ""}`;
}
const pickedBy = (names: string[], you: boolean) => `Picked by ${names.length + Number(you) > 2 ? `${you ? "you and " : ""}${names.length} ${you ? "more" : "of you"}` : andList([...(you ? ["you"] : []), ...names])}`;

/** Where that puts them: said as a tie where it is one, and not at all when half of them are on the same. */
function among(points: number, all: number[]): string | null {
  const level = all.filter((x) => x === points).length;
  if (level > all.length / 2) return null;
  return `${level > 1 ? "Tied " : ""}${nth(all.filter((x) => x > points).length + 1)} of ${all.length}`;
}

/** A game somebody can be in: on a team, or picked. A sheet of questions has nobody on it, and a team game nobody till it's drafted ("On nobody's team" of
 *  either was no news). */
export const hasPeople = (g: GameView) => g.plays?.kind === "pick" || g.table.some((r) => r.team.length > 0);

export function gameRow(g: GameView, name: string, ep: (n: number) => string): GameRow {
  const c = g.cast.find((x) => same(x.name, name));
  const seats = g.table.filter((r) => !(g.solo === "public" && !r.you));
  const holds = c ? seats.filter((r) => r.team.includes(c.id)) : [];
  const picks = c && g.plays?.kind === "pick" ? seats.flatMap((r) => (g.plays.rows[r.playerId] ?? []).filter((s) => s.pick?.id === c.id).map((s) => ({ r, ep: s.episode }))) : [];
  const last = picks.length ? Math.max(...picks.map((p) => p.ep)) : null;
  const who = holds.length ? holds : [...new Set(picks.map((p) => p.r))];
  const you = who.some((r) => r.you);
  const others = who.filter((r) => !r.you).map((r) => r.name.split(" ")[0]);
  const picking = g.plays?.kind === "pick";
  const all = g.cast.map((x) => x.points ?? 0);
  // What they've brought you, where that isn't all they've scored (nights on your bench).
  const me = who.find((r) => r.you);
  const mineOf = me && c && me.weeks.length ? Math.round(me.weeks.reduce((t, w) => t + (w.started.find((x) => x.id === c.id)?.points ?? 0), 0) * 10) / 10 : null;
  return {
    id: g.leagueId,
    name: g.name || g.gameName,
    who: picking ? (last === null ? (c?.out ? "Nobody picked them" : "Not picked yet") : `${pickedBy(others, you)}, ${ep(last)}`) : `${whoHas(others, you, seats.length)}${mineOf !== null && mineOf !== (c?.points ?? 0) ? `, ${signed(mineOf).replace("+", "")} for you` : ""}`,
    mine: you,
    points: picking || !c ? null : (c.points ?? 0),
    place: picking || !c ? null : among(c.points ?? 0, all),
    holders: who
      .map((r) => {
        const starts = c ? r.weeks.filter((w) => w.started.some((x) => x.id === c.id)) : [];
        const at = picks.filter((p) => p.r === r).map((p) => p.ep);
        return {
          id: r.playerId,
          name: r.you ? "You" : r.name,
          you: r.you,
          line: at.length ? `Picked for ${andList(at.map(ep))}` : starts.length ? `Counted ${starts.length} ${starts.length === 1 ? "time" : "times"}` : "On the team",
          points: starts.length && c ? starts.reduce((t, w) => t + (w.started.find((x) => x.id === c.id)?.points ?? 0), 0) : null,
        };
      })
      .sort((a, b) => Number(b.you) - Number(a.you)),
    ...(c && g.cap?.prices.of[c.id] ? { costs: g.cap.prices.eps.map((n, i) => ({ name: ep(n), cost: g.cap!.prices.of[c.id][i], mine: !!seats.find((r) => r.you)?.weeks.some((w) => w.episode === n && w.started.some((x) => x.id === c.id)) || (g.cap!.next?.n === n && g.cap!.next.team.some((h) => h.id === c.id)) })) } : {}),
  };
}

/** The games a night's points can be counted in: every one of yours that scores by what happens, the one you came from first. */
export const countingGames = (games: GameView[], from: From): GameView[] =>
  games.filter((g) => g.castWeeks?.moments && g.plays?.kind !== "pick").sort((a, b) => Number(b.leagueId === from.game) - Number(a.leagueId === from.game));

/** What somebody of yours did for you: it counted, or it counted double with them your captain (BACKLOG 1186). */
export const countedSay = (captain: { id: string; times: number } | null | undefined, id: string) => (captain?.id === id ? `Your captain, so it counted ${captain.times === 2 ? "double" : `×${captain.times}`}` : "Counted for you");
/** How that night counted for you there. */
function countedFor(g: GameView | null, id: string | undefined, n: number): string | null {
  const w = g?.you?.weeks.find((x) => x.episode === n);
  if (!w || !id) return null;
  if (w.started.some((x) => x.id === id)) return countedSay(w.captain, id);
  return w.bench.some((x) => x.id === id) ? "On your bench, so it didn’t count" : null;
}

/** The rulebook's way out as a person says it: "Banished at the Round Table" is "Banished", "Lost The Gulag" is "Lost the Gulag". */
const HOW_SHORT = (how: string | null) => cap((how ?? "Out").replace(/ (?:at|by) the .*$/i, "").replace(/ (Out|The|Of|In)\b/g, (w) => w.toLowerCase()));

/** The big things that have happened to somebody in a story, as far as you've seen, in order: got together, broke up, written out, killed off. */
export function bigOf(c: CastStat, d: SeasonStats): { ep: number; words: string }[] {
  const name = new Map(d.stats.filter((s) => s.key !== "points" && !s.amount).map((s) => [s.key, s.name]));
  const many = new Map<string, number>();
  for (const [ep, key, , n] of c.events) if (name.has(key)) many.set(`${ep} ${key}`, (many.get(`${ep} ${key}`) ?? 0) + (n || 1));
  const did = [...many].map(([at, n]) => ((i) => ({ ep: Number(at.slice(0, i)), key: at.slice(i + 1), n }))(at.indexOf(" "))).map(({ ep, key, n }) => ({ ep, words: howMany(name.get(key)!, n) ?? `${shortly(name.get(key)!)}${n > 1 ? ` ×${n}` : ""}` }));
  return [...did, ...(c.out !== null && !c.finish ? [{ ep: c.out, words: HOW_SHORT(c.how) }] : [])].sort((a, b) => a.ep - b.ep);
}

/** Where they came each episode, on a show that puts everybody in order (a race), and how many there were; or what they were scored (`score`: the best
 *  anybody's had, what the bars are drawn against). */
export type Places = { say: string; of: (number | null)[]; field: number[]; score?: number };
export interface About {
  stats: SeasonStats;
  every: EveryStat;
  games: GameView[];
  name: string;
  from?: From;
  words?: { episode: string; ep: string };
  /** A show nobody's voted off (a boat): what they do says more than "still in". */
  noExits?: boolean;
  places?: Places | null;
  /** Each seen episode's name, and a picture from it, for a story's. */
  nights?: Map<number, { name: string | null; still: string | null }>;
}

export function castCard({ stats: d, every, games, name, from = {}, words = { episode: "Episode", ep: "Ep" }, noExits = false, places = null, nights: seen }: About): FaceCard | null {
  const c: CastStat | undefined = d.cast.find((x) => same(x.name, name));
  if (!c) return null;
  // A team of two race (or dance) as one: both of them, by their whole names.
  const two = c.bio?.two?.length ? c.bio.two : null;
  const holds = every.holds ?? null;
  // (Over: somebody's won it, or, on a show nobody wins, its people were there when it ended.)
  const finished = d.cast.some((x) => x.finish === "won" || x.finish === "end");
  const book: Book = bookOf(every, finished);
  const over = allOf(d.through);
  const ep = (n: number) => `${words.ep} ${n}`;
  const rank = new Map(book.all.map((s) => [s.key, rankOf(s, book.people, over)]));
  const band = new Map(d.stats.map((s) => [s.key, bandOf(s.points ?? 0, d.typical)]));
  const amount = new Set(d.stats.filter((s) => s.amount).map((s) => s.key));
  const label = (key: string) => book.by.get(key)?.label ?? d.stats.find((s) => s.key === key)?.name ?? key;
  const finals = d.cast.filter((x) => x.finish).length;
  const ended = finishWord(c) ?? "";
  // What the show sorts its people by: a job on the boat, a veteran or a rookie.
  const traits = d.properties.filter((p) => p.main).map((p) => c.props?.[p.key]).filter((x): x is string => !!x);
  const job = c.position ?? (noExits ? (traits[0] ?? null) : null);
  // A secret role is told with how they left, never before.
  const a = c.role && /^[aeiou]/i.test(c.role) ? "An" : "A";
  // (A way out can say the role itself: "Banished as a Faithful". Said once.)
  const how = HOW_SHORT(c.role ? (c.how ?? "Out").replace(new RegExp(`\\s+as an? ${c.role.replace(/[^\w ]/g, "")}$`, "i"), "") : c.how);
  const told = (word: string) => (c.role ? `${a} ${c.role}, ${word.charAt(0).toLowerCase()}${word.slice(1).replace(",", "")}` : word);
  // What they are tonight: who's won or been named since anybody last left.
  const now = holds && c.out === null ? holding(holds, c, Math.max(0, ...d.cast.map((x) => x.out ?? 0))) : null;
  const back = lastAway(c);

  const inStory = !!every.story && !countingGames(games, from).length;
  const standing: FaceCard["standing"] =
    inStory && c.out !== null && !c.finish
      ? { word: `${bigOf(c, d).at(-1)!.words}, ${words.episode} ${c.out}`, tone: "out" }
    : c.finish === "won"
      ? { word: told("Won the season"), tone: "won" }
      : c.finish === "final"
        ? { word: c.role ? `${a} ${c.role}, final ${finals}` : `Final ${finals}`, tone: "final" }
        : c.finish === "end"
          ? { word: told(ended), tone: "final" }
          : c.out !== null
            ? { word: `${told(`${how}, ${words.episode} ${c.out}`)}${c.waits ? `. On ${c.waits}` : ""}`, tone: "out" }
            : back
              ? { word: `Out in ${words.episode} ${back.out}, back since ${words.episode} ${back.back}`, tone: "in" }
              : { word: noExits ? (job ?? "") : d.through ? `Still in${now ? `, ${now}` : ""}` : `Starts ${words.episode} 1`, tone: "in" };

  // The thing they've done most of anyone, where there is one.
  const mine = (s: Stat) => rank.get(s.key)?.find((r) => r.name === c.name);
  const known = book.all.filter((s) => mine(s) && !s.secret && s.unit !== "faces" && !s.key.startsWith("points:") && !["waysOut", "finale"].includes(book.parts.find((p) => p.stats.includes(s))?.id ?? ""));
  const top = known.filter((s) => leads(s, rank.get(s.key)!, c.name) && !s.bad).sort((a, b) => rank.get(a.key)!.filter((r) => r.v === mine(a)!.v).length - rank.get(b.key)!.filter((r) => r.v === mine(b)!.v).length || mine(b)!.v - mine(a)!.v)[0];
  const level = top ? topOf(top, rank.get(top.key)!).length : 0;
  const times = top ? numberOf(top, mine(top)!) : "";
  // Three on the same or fewer, and more than once.
  const best = top && level <= 3 && times !== "1" ? { label: cap(shortly(top.label)), number: times, say: level > 1 ? "Tied for the most" : "Most of anyone" } : null;
  // What they've got on them (an idol) is said once, as it stands.
  // (Not once it's over: nobody has an idol after the last night.)
  const has = finished ? [] : (c.holds ?? []);
  const about = has.length ? [`${cap(has[0].split(" · ")[0])}.`] : [];
  const home = c.bio?.hometown?.split(";")[0];
  const whoTheyAre = [c.bio?.age, c.bio?.occupation, home].filter(Boolean).join(", ") || (c.bio?.line ?? "").replace(/\.$/, "");

  // Each night: what happened, in the show's bands, with its points in one of your games.
  const came = (n: number) => (!places?.of[n - 1] ? null : places.score ? `Scored ${places.of[n - 1]}` : `${nth(places.of[n - 1]!)} of ${places.field[n - 1]}`);
  const countIn = (lens: GameView | null): Count => {
  const inLens = lens?.cast.find((x) => same(x.name, name))?.id;
  // A moment's points there: that game's own, which can differ from another's (a maker's changed points).
  const there = (n: number, key: string, own: number) => {
    const m = lens?.castWeeks?.moments;
    const at = lens?.castWeeks?.episodes.indexOf(n) ?? -1;
    const raw = d.stats.find((x) => x.key === key)?.name;
    const hit = m && inLens && at >= 0 ? (m.of[inLens]?.[at] ?? []).find(([l]) => (m.keys?.[l] ?? "") === key || m.labels[l] === raw) : null;
    return hit ? hit[1] : own;
  };
  // The nights between leaving and coming back, and what the night itself says of it (docs/PLAN-returns.md).
  const away = (n: number) => (c.away ?? []).some((a) => n > a.out && n < a.back);
  const wentIn = (n: number) => (c.away ?? []).find((a) => a.out === n) ?? null;
  const nights = over.map((n): Night => {
    const title = `${words.episode} ${n}`;
    if (c.out !== null && n > c.out) return { n, title, state: "gone", bars: {}, top: null, total: null, moments: [] };
    if (away(n)) return { n, title, state: "off", why: "Out that night", bars: {}, top: null, total: null, moments: [] };
    // One line a moment, however many times it's written down for one night (nine jury votes are nine results): each line has that moment's whole night, so nine of them came to nine times it.
    const did = new Map<string, [points: number, units: number]>();
    for (const [e, k, p, u] of c.events) if (e === n && band.has(k)) did.set(k, [(did.get(k)?.[0] ?? 0) + p, (did.get(k)?.[1] ?? 0) + (u || 1)]);
    const at = lens?.castWeeks?.episodes.indexOf(n) ?? -1;
    const before = !!lens?.castWeeks && n < lens.castWeeks.episodes[0];
    const total = lens && inLens && at >= 0 ? (lens.castWeeks!.points[inLens]?.[at] ?? 0) : null;
    const moments = [...did]
      // (An amount, a share of the tip, is said and not counted: it's one thing that happened, not twelve hundred.)
      .map(([k, [p, u]]): Moment => {
        const name = d.stats.find((x) => x.key === k)?.name ?? label(k);
        const many = amount.has(k) ? null : howMany(name, u);
        const points = lens ? there(n, k, p) : null;
        return { type: k, label: many ?? (amount.has(k) && scoredAt(name) ? `Scored ${plain(u)}` : `${shortly(name)}${amount.has(k) ? `: ${plain(u)}` : ""}`), times: amount.has(k) ? 1 : u, ...(many ? { counted: true as const } : {}), points, band: points !== null ? ofSign(points) : band.get(k)! };
      })
      .sort((a, b) => ORDER[a.band] - ORDER[b.band] || (b.points ?? 0) - (a.points ?? 0));
    // What the moments don't come to is said too, so a night always adds up: leaving, the finish, else that game's own rules.
    const went = wentIn(n);
    const rest = total === null ? 0 : Math.round((total - moments.reduce((t, m) => t + (m.points ?? 0), 0)) * 100) / 100;
    if (n === c.out) moments.push({ type: LEFT, label: c.finish === "won" ? "Won the season" : c.finish === "final" ? `Made the final ${finals}` : c.finish === "end" ? ended : HOW_SHORT(c.how), times: 1, points: lens ? rest : null, band: c.finish ? "good" : lens && !rest ? "neutral" : "setback" });
    else if (went) moments.push({ type: LEFT, label: HOW_SHORT(went.how), times: 1, points: lens ? rest : null, band: lens && !rest ? "neutral" : "setback" });
    else if (rest) moments.push({ label: d.roles && c.out === null ? "Told once they’ve left" : `${lens!.name || lens!.gameName}’s own rules`, times: 1, points: rest, band: rest > 0 ? "good" : "setback" });
    moments.sort((a, b) => ORDER[a.band] - ORDER[b.band] || (b.points ?? 0) - (a.points ?? 0));
    const bars: Night["bars"] = {};
    for (const m of moments) bars[m.band] = (bars[m.band] ?? 0) + (lens ? Math.abs(m.points ?? 0) : m.times);
    const up = lens ? null : moments.filter((m) => m.band !== "setback").reduce((t, m) => t + m.times, 0);
    return { n, title, state: "in", bars, top: total !== null ? (total || moments.some((m) => m.points) ? signed(total).replace("+", "") : null) : up ? String(up) : null, total, counted: [came(n), before ? "Before this game started, so it isn’t in the total" : countedFor(lens, inLens, n)].filter(Boolean).join(". ") || null, moments, ...(before ? { before } : {}) };
  });
  // What leaving costs there, the same for everybody: every card's bars are on one scale.
  const leaving = nights.find((n) => n.n === c.out)?.moments.filter((m) => m.band === "setback").reduce((t, m) => t + Math.abs(m.points ?? 0), 0) ?? 0;
  const each = d.cast.flatMap((x) =>
    over.map((n) => {
      let up = 0;
      let down = lens && n === x.out && !x.finish ? leaving : 0;
      for (const [e, k, p, u] of x.events) {
        if (e !== n || !band.has(k)) continue;
        const v = lens ? Math.abs(p) : amount.has(k) ? 1 : u || 1;
        if (lens ? p < 0 : band.get(k) === "setback") down += v;
        else up += v;
      }
      return { up, down };
    }),
  );

  // Their own nights count too: a finish isn't one of the season's moments.
  for (const n of nights) each.push({ up: (n.bars.great ?? 0) + (n.bars.good ?? 0) + (n.bars.neutral ?? 0), down: n.bars.setback ?? 0 });

  return { id: lens?.leagueId ?? "watch", name: lens ? lens.name || lens.gameName : null, nights, scale: { up: Math.max(1, ...each.map((x) => x.up)), down: Math.max(0, ...each.map((x) => x.down)) } };
  };
  const scoring = countingGames(games, from);
  const counts = scoring.length ? scoring.map(countIn) : [countIn(null)];
  // On a race, where they came is a count of its own, beside the games'; and the first one for somebody who only watches.
  if (places) {
    const most = places.score ?? Math.max(...places.field);
    const raced: Count = { id: "place", name: null, say: places.say, scale: { up: most, down: 0 }, nights: counts[0].nights.map((x) => {
      const p = places.of[x.n - 1] ?? null;
      return x.state !== "in" || !p ? x : { ...x, ...(x.before ? { before: undefined, counted: came(x.n) } : {}), bars: places.score ? { [p === most ? "great" : "neutral"]: p } : { [p === 1 ? "great" : "neutral"]: most + 1 - p }, top: places.score ? String(p) : nth(p), total: null, moments: x.moments.map((m) => ({ ...m, points: null })) };
    }) };
    if (scoring.length) counts.push(raced);
    else counts.unshift(raced);
  }
  const nights = counts[0].nights;
  // (A game made while a story was still counted has its nights and its points to its end.)
  const inWords = every.story && !scoring.length ? storyOf(c, d, every, words).map((x) => ({ ...x, ...seen?.get(x.n) })) : undefined;

  const chart = book.by.get(VOTES.chart);
  const right = book.by.get(VOTES.right);
  const person = (n: string) => ({ name: book.who.get(n)?.first ?? n, photo: book.who.get(n)?.photo ?? null });
  const voteRows = over
    .filter((n) => !goneFor(c, n))
    .map((n): VoteRow => {
      const wrote = book.wrote.get(n) ?? [];
      const to = wrote.find(([a]) => a === c.name)?.[1];
      const by = [...new Set(wrote.filter(([, b]) => b === c.name).map(([a]) => a))].map(person);
      const count = book.by.get(VOTES.against)?.cell(c.name, n);
      const away = !to && !by.length && !(count && valueOf(count)) && wrote.length > 0;
      return { n, away, to: to ? { ...person(to), went: book.votedOut.get(n)?.includes(to) ? HOW_SHORT(d.cast.find((x) => x.name === to)?.how ?? null) : null } : null, by, against: count ? valueOf(count) : by.length };
    })
    .filter((r) => r.to || r.against || r.away);
  const ofRight = right && mine(right);

  const of = (place: string) => (/\d(st|nd|rd|th)$/.test(place) ? `${place} of ${d.cast.length}` : place);
  const groups = book.parts
    .filter((p) => !["waysOut", "games"].includes(p.id))
    .map((p) => ({
      label: p.label,
      rows: p.stats
        .filter((s) => mine(s) && s.unit !== "faces")
        .map((s): StatRow => ({ key: s.key, label: s.label, place: s.secret ? (s.def ?? "") : of(placeWords(s, rank.get(s.key)!, c.name)), number: numberOf(s, mine(s)!), nights: over.map((n) => (goneFor(c, n) ? -1 : ["away", "unknown"].includes(s.cell(c.name, n).k) ? null : valueOf(s.cell(c.name, n)))), bad: !!s.bad })),
    }))
    .filter((g) => g.rows.length);
  const count = groups.reduce((t, g) => t + g.rows.length, 0);
  const been = nights.filter((n) => n.state === "in").length;
  // What the show sorts them by changing that night: a promotion ("Lead deckhand from here, was Deckhand").
  const turned = (n: number) => (c.changes ?? []).filter(([at]) => at === n).map(([, , to, was]) => `${to} from here${was ? `, was ${was}` : ""}`);

  return {
    id: c.name,
    called: c.first,
    name: two ? two.map((x) => x.name).join(" and ") : c.name,
    // (A picture each only where both of them have one: most teams of two come with the one of them together.)
    photos: two?.every((x) => x.photo) ? [...new Set(two.map((x) => x.photo))] : [c.photo],
    colour: d.groups.find((g) => g.name === c.group)?.colour ?? null,
    sub: [c.bio?.playedBy ? `Played by ${c.bio.playedBy}` : null, c.group, c.bio?.partner ? `With ${c.bio.partner.name}` : null, ...(noExits ? traits.slice(1) : [c.position, ...traits]), c.finish || c.out === null ? null : c.place ? `${nth(c.place)} of ${d.cast.length}`.replace(/ /g, "\u00a0") : null].filter(Boolean).join(" · ") || null,
    standing,
    best,
    about,
    games: games.length ? games.filter((g) => g.cast.some((x) => same(x.name, name))).map((g) => gameRow(g, name, ep)).map((g) => (d.through ? g : { ...g, points: null, place: null })) : null,
    nightsTitle: `${words.episode} by ${words.episode.toLowerCase()}`,
    counts,
    jumps: { nights: `${words.episode}s`, stats: "Stats", story: "Story" },
    ...(inWords ? { told: inWords, best: null } : {}),
    votes: chart && voteRows.length ? { said: ofRight ? `${right!.label} ${numberOf(right!, ofRight)}` : `${voteRows.length} ${voteRows.length === 1 ? "night" : "nights"}`, rows: voteRows } : null,
    stats: { title: "Every stat", said: count ? `${count} ${count === 1 ? "stat" : "stats"}` : "None yet", groups },
    story: {
      title: "Everything that happened",
      said: been ? `${been} ${(been === 1 ? words.episode : `${words.episode}s`).toLowerCase()}` : "Not started",
      about: [whoTheyAre ? `${cap(whoTheyAre)}.` : "", c.start && c.group && c.start !== c.group ? `Started on ${c.start}.` : "", ...has].filter(Boolean),
      nights: nights
        .filter((n) => n.state !== "gone")
        .map((n) => ({ n: n.n, title: n.title, words: n.state === "off" ? (n.why ?? "") : [...turned(n.n), ...n.moments.map(momentSaid)].join(", ") || "Nothing recorded" }))
        .reverse(),
    },
  };
}
/** What a story has told of somebody, an episode at a time, the newest first: what happened to them, and the write-up's own sentences that name them. */
function storyOf(c: CastStat, d: SeasonStats, every: EveryStat, words: { episode: string }): NonNullable<FaceCard["told"]> {
  const i = every.people.findIndex((p) => p.name === c.name);
  const said = every.story!.told.filter((t) => t.who.includes(i));
  const big = bigOf(c, d);
  return [...new Set([...said.map((t) => t.ep), ...big.map((b) => b.ep)])]
    .sort((a, b) => b - a)
    .map((n) => ({ n, title: `${words.episode} ${n}`, big: [...new Set(big.filter((b) => b.ep === n).map((b) => b.words))], words: said.filter((t) => t.ep === n).map((t) => t.words) }));
}
/** The last thing that's true of them since somebody left: a title won, or being up to go, until something takes it off them. */
function holding(h: Holds, c: CastStat, since: number): string | null {
  let title: string | null = null;
  let risk: string | null = null;
  for (const [e, k] of [...c.events].sort((a, b) => a[0] - b[0] || Number(h.clear.includes(a[1])) - Number(h.clear.includes(b[1])))) {
    if (e <= since) continue;
    if (h.title[k]) title = h.title[k];
    if (h.risk[k]) risk = h.risk[k];
    if (h.clear.includes(k)) risk = null;
  }
  return title ?? risk;
}
/** The rulebook's words without their alternatives, as the Episodes tab's cards say them (record/moments.ts chipOf). */
const shortly = plainly;
/** What's paid for each one there is ("Each jury vote received"), said as how many there were: "9 jury votes". Null for any other moment. */
const howMany = (name: string, n: number) => ((one) => (one ? `${n} ${one}${n === 1 ? "" : "s"}` : null))(/^each (?!on\b|of\b)([\w’' -]+?)(?: received)?$/i.exec(name)?.[1]);
/** A moment in one line, with how many times it happened. */
export const momentSaid = (m: Pick<Moment, "label" | "times" | "counted">) => `${m.label}${m.times > 1 && !m.counted ? ` ×${m.times}` : ""}`;
/** For, nothing or against, by that game's own points. */
const ofSign = (p: number): Band => (p > 0 ? "good" : p < 0 ? "setback" : "neutral");
const ORDER: Record<Band, number> = { great: 0, good: 1, neutral: 2, setback: 3 };

/** The night a card opens on: the one tapped, else the last one they were in that has something to say (three episodes a week, most of them
 *  have nothing about most people). */
export function openNight(card: FaceCard, from: From): number | null {
  const { nights } = card.counts[0];
  return from.night && nights.some((n) => n.n === from.night) ? from.night : ((nights.filter((n) => n.state === "held" || (n.state === "in" && (n.moments.length || card.counts.some((c) => c.id === "place")))).at(-1) ?? nights.filter((n) => n.state === "in").at(-1))?.n ?? null);
}
