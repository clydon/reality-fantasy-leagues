// One card for a face (docs/design-round/one-face.md; the user, 2026-12-23: "Especially 4 for consistency and predictability"): what the card
// says about somebody on a show, worked out from the reads the app already has (their season, every stat, your games). Pure. An athlete's card
// is the same shape from other reads. The parts have one order, whatever was tapped; what was tapped only says which is open and marked.
//
// DRAWN, NOT WIRED (2026-12-23): only the lab (src/new/dev/face-lab) draws it until the user has seen it.
import type { SeasonStats } from "@/lib/server/season-stats";
import type { CastStat } from "@/lib/game/cast-stats";
import type { GameView } from "@/lib/game/game-view";
import { bandOf, type Band } from "@/lib/game/moment-bands";
import { voteWords } from "@/new/show/record/moments";
import { VOTES, allOf, bookOf, leads, nth, numberOf, placeWords, rankOf, valueOf, type Book, type EveryStat, type Stat } from "@/lib/stats/every";

/** What was tapped: an episode of theirs, a game they're in, one of their stats, or a vote. Nothing: only their face. */
export type From = { night?: number; game?: string; stat?: string; votes?: boolean };

export interface Moment {
  label: string;
  times: number;
  /** In the game the points are counted in; none for somebody who only watches. */
  points: number | null;
  band: Band;
}
export interface Night {
  n: number;
  /** "Episode 8", "Week 15 at Vikings". */
  title: string;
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
  holders: { name: string; you: boolean; line: string; points: number | null }[];
}
export interface VoteRow {
  n: number;
  /** They weren't at that night's vote. */
  away?: boolean;
  to: { name: string; photo: string | null; right: boolean } | null;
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
  bad: boolean;
}
export interface Count {
  id: string;
  name: string | null;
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
  photo: string | null;
  colour: string | null;
  /** Their group, their job on the boat, their position and team. */
  sub: string | null;
  standing: { word: string; tone: Tone };
  /** Two sentences at most: who they are, and the thing they've done most. */
  about: string[];
  /** Your games on it, in the order they always have; null for somebody in none. */
  games: GameRow[] | null;
  nightsTitle: string;
  /** Their nights, counted in each of your games that scores by what happens (the first is the one it opens on); once, by how much they did,
   *  for somebody who only watches (no name). */
  counts: Count[];
  /** The parts' names in the row that jumps to them. */
  jumps: { nights: string; stats: string; story: string };
  votes: { said: string; rows: VoteRow[] } | null;
  stats: { title: string; said: string; groups: { label: string; rows: StatRow[] }[] };
  story: { title: string; said: string; about: string[]; nights: { n: number; title: string; words: string }[] };
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const plain = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
/** "+4.5", "−2", "0". */
export const signed = (n: number) => (n > 0 ? `+${plain(n)}` : n < 0 ? `−${plain(-n)}` : "0");
const andList = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Who has them in a game, in words that can't be taken for whose points these are. */
function whoHas(names: string[], you: boolean, seats: number): string {
  const n = names.length + Number(you);
  if (!n) return "On nobody’s team";
  if (n > 2 && n === seats) return "On everybody’s team";
  if (!you) return n > 2 ? `On ${n} teams` : `On ${andList(names.map((x) => `${x}’s`))} ${n > 1 ? "teams" : "team"}`;
  return n > 2 ? `On your team and ${n - 1} more` : `On your team${names.length ? ` and ${names[0]}’s` : ""}`;
}
const pickedBy = (names: string[], you: boolean) => `Picked by ${names.length + Number(you) > 2 ? `${you ? "you and " : ""}${names.length} ${you ? "more" : "of you"}` : andList([...(you ? ["you"] : []), ...names])}`;

function gameRow(g: GameView, name: string, ep: (n: number) => string): GameRow {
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
    who: picking ? (last === null ? (c?.out ? "Nobody picked them" : "Not picked yet") : `${pickedBy(others, you)}, ${ep(last)}`) : `${whoHas(others, you, seats.length)}${mineOf !== null && mineOf !== (c?.points ?? 0) ? `, ${plain(mineOf)} for you` : ""}`,
    mine: you,
    points: picking || !c ? null : (c.points ?? 0),
    place: picking || !c || all.every((x) => x === all[0]) ? null : `${nth(all.filter((x) => x > (c.points ?? 0)).length + 1)} of ${all.length}`,
    holders: who
      .map((r) => {
        const starts = c ? r.weeks.filter((w) => w.started.some((x) => x.id === c.id)) : [];
        const at = picks.filter((p) => p.r === r).map((p) => p.ep);
        return {
          name: r.you ? "You" : r.name,
          you: r.you,
          line: at.length ? `Picked for ${andList(at.map(ep))}` : starts.length ? `Counted ${starts.length} ${starts.length === 1 ? "time" : "times"}` : "On the team",
          points: starts.length && c ? starts.reduce((t, w) => t + (w.started.find((x) => x.id === c.id)?.points ?? 0), 0) : null,
        };
      })
      .sort((a, b) => Number(b.you) - Number(a.you)),
  };
}

/** The games a night's points can be counted in: every one of yours that scores by what happens, the one you came from first. */
export const countingGames = (games: GameView[], from: From): GameView[] =>
  games.filter((g) => g.castWeeks?.moments && g.plays?.kind !== "pick").sort((a, b) => Number(b.leagueId === from.game) - Number(a.leagueId === from.game));

/** How that night counted for you there. */
function countedFor(g: GameView | null, id: string | undefined, n: number): string | null {
  const w = g?.you?.weeks.find((x) => x.episode === n);
  if (!w || !id) return null;
  if (w.started.some((x) => x.id === id)) return "Counted for you";
  return w.bench.some((x) => x.id === id) ? "On your bench, so it didn’t count" : null;
}

const HOW_SHORT = (how: string | null) => cap((how ?? "Out").toLowerCase());

export function castCard({ stats: d, every, games, name, from = {}, words = { episode: "Episode", ep: "Ep" }, noExits = false, back = null }: { stats: SeasonStats; every: EveryStat; games: GameView[]; name: string; from?: From; words?: { episode: string; ep: string }; /** A show nobody leaves: nobody is "still in" either. */ noExits?: boolean; /** Out, then back in. */ back?: { out: number; back: number } | null }): FaceCard | null {
  const c: CastStat | undefined = d.cast.find((x) => same(x.name, name));
  if (!c) return null;
  const finished = d.cast.some((x) => x.finish === "won");
  const book: Book = bookOf(every, finished);
  const over = allOf(d.through);
  const ep = (n: number) => `${words.ep} ${n}`;
  const rank = new Map(book.all.map((s) => [s.key, rankOf(s, book.people, over)]));
  const band = new Map(d.stats.map((s) => [s.key, bandOf(s.points ?? 0, d.typical)]));
  const label = (key: string) => book.by.get(key)?.label ?? d.stats.find((s) => s.key === key)?.name ?? key;
  const finals = d.cast.filter((x) => x.finish).length;

  const standing: FaceCard["standing"] =
    c.finish === "won"
      ? { word: "Won the season", tone: "won" }
      : c.finish === "final"
        ? { word: `Final ${finals}${c.place ? `, finished ${nth(c.place)}` : ""}`, tone: "final" }
        : c.out !== null
          ? { word: `${HOW_SHORT(c.how)}, ${words.episode} ${c.out}`, tone: "out" }
          : back
            ? { word: `Back in since ${words.episode} ${back.back}`, tone: "in" }
            : { word: noExits ? (c.position ?? "") : d.through ? "Still in" : `Starts ${words.episode} 1`, tone: "in" };

  // Who they are, then the thing they've done most of anyone (else the most of what they've done).
  const mine = (s: Stat) => rank.get(s.key)?.find((r) => r.name === c.name);
  const told = book.all.filter((s) => mine(s) && !s.secret && s.unit !== "faces" && !s.key.startsWith("points:") && !["waysOut", "finale"].includes(book.parts.find((p) => p.stats.includes(s))?.id ?? ""));
  const top = told.filter((s) => leads(s, rank.get(s.key)!, c.name) && !s.bad).sort((a, b) => rank.get(a.key)!.filter((r) => r.v === mine(a)!.v).length - rank.get(b.key)!.filter((r) => r.v === mine(b)!.v).length || mine(b)!.v - mine(a)!.v)[0];
  const most = top ?? told.filter((s) => !s.bad).sort((a, b) => mine(b)!.v - mine(a)!.v)[0];
  const home = c.bio?.hometown?.split(";")[0];
  const about = [
    [c.bio?.age, c.bio?.occupation, home].filter(Boolean).join(", "),
    c.holds?.length ? c.holds[0].split(" · ")[0] : most ? `${shortly(most.label)}: ${numberOf(most, mine(most)!)}${top ? (rank.get(most.key)!.filter((r) => r.v === mine(most)!.v).length > 1 ? ", tied for the most" : ", the most of anyone") : ""}` : "",
  ]
    .filter(Boolean)
    .map((x) => `${cap(x)}.`);

  // Each night: what happened, in the show's bands, with its points in one of your games.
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
  const away = (n: number) => !!back && n > back.out && n < back.back;
  const nights = over.map((n): Night => {
    const title = `${words.episode} ${n}`;
    if (c.out !== null && n > c.out) return { n, title, state: "gone", bars: {}, top: null, total: null, moments: [] };
    if (away(n)) return { n, title, state: "off", why: "Out that night", bars: {}, top: null, total: null, moments: [] };
    const did = c.events.filter(([e, k]) => e === n && band.has(k));
    const at = lens?.castWeeks?.episodes.indexOf(n) ?? -1;
    const total = lens && inLens && at >= 0 ? (lens.castWeeks!.points[inLens]?.[at] ?? 0) : null;
    const moments = did
      .map(([, k, p, u]): Moment => ({ label: shortly(d.stats.find((x) => x.key === k)?.name ?? label(k)), times: u || 1, points: lens ? there(n, k, p) : null, band: lens ? ofSign(there(n, k, p)) : band.get(k)! }))
      .sort((a, b) => ORDER[a.band] - ORDER[b.band] || (b.points ?? 0) - (a.points ?? 0));
    // What the moments don't come to is said too, so a night always adds up: leaving, the finish, else that game's own rules.
    const rest = total === null ? 0 : Math.round((total - moments.reduce((t, m) => t + (m.points ?? 0), 0)) * 100) / 100;
    if (n === c.out && (rest || !lens)) moments.push({ label: c.finish === "won" ? "Won the season" : c.finish === "final" ? `Made the final ${finals}` : HOW_SHORT(c.how), times: 1, points: lens ? rest : null, band: c.finish ? "good" : "setback" });
    else if (rest) moments.push({ label: `${lens!.name || lens!.gameName}’s own rules`, times: 1, points: rest, band: rest > 0 ? "good" : "setback" });
    moments.sort((a, b) => ORDER[a.band] - ORDER[b.band] || (b.points ?? 0) - (a.points ?? 0));
    const bars: Night["bars"] = {};
    for (const m of moments) bars[m.band] = (bars[m.band] ?? 0) + (lens ? Math.abs(m.points ?? 0) : m.times);
    const up = lens ? null : moments.filter((m) => m.band !== "setback").reduce((t, m) => t + m.times, 0);
    return { n, title, state: "in", bars, top: total !== null ? signed(total).replace("+", "") : up ? String(up) : null, total, counted: countedFor(lens, inLens, n), moments };
  });
  // What leaving costs there, the same for everybody: every card's bars are on one scale.
  const leaving = nights.find((n) => n.n === c.out)?.moments.filter((m) => m.band === "setback").reduce((t, m) => t + Math.abs(m.points ?? 0), 0) ?? 0;
  const each = d.cast.flatMap((x) =>
    over.map((n) => {
      let up = 0;
      let down = lens && n === x.out && !x.finish ? leaving : 0;
      for (const [e, k, p, u] of x.events) {
        if (e !== n || !band.has(k)) continue;
        const v = lens ? Math.abs(p) : u || 1;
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
  const nights = counts[0].nights;

  const chart = book.by.get(VOTES.chart);
  const right = book.by.get(VOTES.right);
  const person = (n: string) => ({ name: book.who.get(n)?.first ?? n, photo: book.who.get(n)?.photo ?? null });
  const voteRows = over
    .filter((n) => n <= (c.out ?? n))
    .map((n): VoteRow => {
      const wrote = book.wrote.get(n) ?? [];
      const to = wrote.find(([a]) => a === c.name)?.[1];
      const by = [...new Set(wrote.filter(([, b]) => b === c.name).map(([a]) => a))].map(person);
      const count = book.by.get(VOTES.against)?.cell(c.name, n);
      const away = !to && !by.length && !(count && valueOf(count)) && wrote.length > 0;
      return { n, away, to: to ? { ...person(to), right: !!book.votedOut.get(n)?.includes(to) } : null, by, against: count ? valueOf(count) : by.length };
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
        .map((s): StatRow => ({ key: s.key, label: s.label, place: s.secret ? (s.def ?? "") : of(placeWords(s, rank.get(s.key)!, c.name)), number: numberOf(s, mine(s)!), nights: over.map((n) => (n > (c.out ?? n) ? -1 : ["away", "unknown"].includes(s.cell(c.name, n).k) ? null : valueOf(s.cell(c.name, n)))), bad: !!s.bad })),
    }))
    .filter((g) => g.rows.length);
  const count = groups.reduce((t, g) => t + g.rows.length, 0);
  const been = nights.filter((n) => n.state === "in").length;

  return {
    id: c.name,
    called: c.first,
    name: c.name,
    photo: c.photo,
    colour: d.groups.find((g) => g.name === c.group)?.colour ?? null,
    sub: c.finish === "won" || c.finish === "final" || c.out === null ? (c.group ?? (noExits ? null : c.position) ?? null) : c.place ? `${nth(c.place)} of ${d.cast.length}` : (c.group ?? null),
    standing,
    about,
    games: games.length ? games.map((g) => gameRow(g, name, ep)).map((g) => (d.through ? g : { ...g, points: null, place: null })) : null,
    nightsTitle: `${words.episode} by ${words.episode.toLowerCase()}`,
    counts,
    jumps: { nights: `${words.episode}s`, stats: "Stats", story: "Story" },
    votes: chart && voteRows.length ? { said: ofRight ? `Voted right ${numberOf(right!, ofRight)}` : `${voteRows.length} ${voteRows.length === 1 ? "night" : "nights"}`, rows: voteRows } : null,
    stats: { title: "Every stat", said: count ? `${count} ${count === 1 ? "stat" : "stats"}` : "None yet", groups },
    story: {
      title: "Everything that happened",
      said: been ? `${been} ${(been === 1 ? words.episode : `${words.episode}s`).toLowerCase()}` : "Not started",
      about: [c.start && c.group && c.start !== c.group ? `Started on ${c.start}.` : "", c.role ? `${cap(c.role)}, told when they left.` : "", ...(c.holds ?? [])].filter(Boolean),
      nights: nights
        .filter((n) => n.state !== "gone")
        .map((n) => ({ n: n.n, title: n.title, words: n.state === "off" ? (n.why ?? "") : n.moments.map((m) => `${m.label}${m.times > 1 ? ` ×${m.times}` : ""}`).join(", ") || "Nothing recorded" }))
        .reverse(),
    },
  };
}
/** The rulebook's words without their alternatives, as the Episodes tab's cards say them (record/moments.ts chipOf). */
const shortly = (label: string) => voteWords({ label }).replace(/ or \w+(?=$| (?:that|to|used|from|in|on|privately)\b)/g, "").replace(/ privately$/, "");
/** For, nothing or against, by that game's own points. */
const ofSign = (p: number): Band => (p > 0 ? "good" : p < 0 ? "setback" : "neutral");
const ORDER: Record<Band, number> = { great: 0, good: 1, neutral: 2, setback: 3 };

/** The night a card opens on: the one tapped, else the last one they were in. */
export function openNight(card: FaceCard, from: From): number | null {
  const { nights } = card.counts[0];
  return from.night && nights.some((n) => n.n === from.night) ? from.night : (nights.filter((n) => n.state === "in" || n.state === "held").at(-1)?.n ?? null);
}
