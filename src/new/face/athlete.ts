// The same card for a sport's player (docs/design-round/one-face.md): weeks or games for episodes, the sport's own numbers for stats, from the
// league's reads (every player's season, one player's games) and your games on it. Pure. model.ts has the card, and a show's.
import type { GameView } from "@/lib/game/game-view";
import type { Band } from "@/lib/game/moment-bands";
import type { StatItem } from "@/lib/game/sports-stats";
import { nth } from "@/lib/stats/every";
import { shown, sortRows, valueOf, type StatsTable, type TableChip, type TableCol, type TableRow } from "@/lib/stats/table";
import { countedSay, gameRow, plain, signed, whoHas, type Count, type FaceCard, type From, type Moment, type Night, type StatRow } from "./model";

/** One game of theirs, oldest first: its numbers by the sport's keys, or (a sport nobody ranks) as its box score says them. */
export interface Played {
  week: number | null;
  at: string | null;
  opponent: string | null;
  home: boolean | null;
  stats: Record<string, number>;
  items?: StatItem[];
  /** Its episode in the season a game of yours is on, where that's known: that game's own points for it. */
  episode?: number | null;
}
export interface AthleteIn {
  name: string;
  called: string;
  photo: string | null;
  colour: string | null;
  /** "Running back, Detroit". */
  sub: string | null;
  standing: FaceCard["standing"];
  table: Pick<StatsTable, "chips" | "rows" | "names"> | null;
  /** Theirs in it. */
  row: TableRow | null;
  played: Played[];
  /** A game of theirs is under way or over, and its score is one you're not being told. */
  held: boolean;
  games: GameView[];
  /** Who on the couch has him, first names, where none of your games is here to say it (a league's own pages: its players, a team's best). */
  holders?: { name: string; you: boolean }[];
  from?: From;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Longer than this and a phone can't tell its bars apart, or tap one: the last of them, and every game in the list. */
const BARS = 15;
/** "1 receiving touchdown", never "1 receiving touchdowns". */
const oneOf = (words: string, n: number) => (n === 1 ? words.replace(/(ch|sh|ss|x)es$/, "$1").replace(/([^s])s$/, "$1") : words);
const sum = (of: Record<string, number>, stats: Record<string, number>) => Object.keys(of).reduce((t, k) => t + (stats[k] ?? 0) * of[k], 0);
const r1 = (n: number) => Math.round(n * 10) / 10;

export function athleteCard({ name, called, photo, colour, sub, standing, table, row, played, held, games, holders = [], from = {} }: AthleteIn): FaceCard {
  const weekly = played.length > 0 && played.every((g) => g.week !== null);
  const word = weekly ? "Week" : "Game";
  const names = table?.names ?? {};
  const chips = totals(table?.chips ?? [], names);
  const keys = [...new Set(chips.flatMap((c) => c.cols.filter((x) => !x.per).flatMap((x) => Object.keys(x.of))))].filter((k) => k !== "GP");
  // A log says who they played by its letters ("MIN"); the league's own rows say its name.
  const teams = new Map((table?.rows ?? []).flatMap((r) => (r.tag?.name ? [[r.tag.label, r.tag.name] as const] : [])));
  const title = (g: Played) => titleOf(g.opponent ? { ...g, opponent: teams.get(g.opponent) ?? g.opponent } : g, weekly);
  const says = (k: string, v: number) => `${plain(v)} ${oneOf((names[k]?.label ?? k).toLowerCase(), v)}`;
  const worse = new Set(chips.flatMap((c) => c.cols.filter((x) => x.better === "lower" && !x.per).flatMap((x) => Object.keys(x.of))));

  // Each of their games counted in one of yours, or by the number the sport ranks them highest on.
  const mine = games.filter((g) => g.cast.some((c) => same(c.name, name)));
  const chip = bestChip(chips, table?.rows ?? [], row);
  const lead = chip?.cols.find((c) => !c.per && c.id !== "GP") ?? null;
  const momentsIn = (g: Played, lens: GameView | null): Moment[] => {
    if (g.items) return g.items.map((i) => ({ label: `${i.value} ${i.label}`, times: 1, points: null, band: "neutral" as Band }));
    if (!lens) return keys.filter((k) => g.stats[k]).map((k) => ({ label: says(k, g.stats[k]), times: 1, points: null, band: (worse.has(k) ? "setback" : "good") as Band }));
    const worth = lens.scoring!;
    const counted = Object.keys(worth)
      .filter((k) => g.stats[k] && worth[k])
      .map((k): Moment => {
        const points = Math.round(g.stats[k] * worth[k] * 100) / 100;
        return { label: says(k, g.stats[k]), times: 1, points, band: points < 0 ? "setback" : "good" };
      });
    // What the game gives nothing for is still what they did: a few of them.
    const rest = keys
      .filter((k) => g.stats[k] && !worth[k])
      .slice(0, 3)
      .map((k): Moment => ({ label: says(k, g.stats[k]), times: 1, points: 0, band: "neutral" }));
    return [...counted.sort((a, b) => b.points! - a.points!), ...rest];
  };
  const last = weekly ? Math.max(...played.map((g) => g.week!)) : 0;
  const drawn = weekly ? Array.from({ length: last }, (_, i) => played.find((g) => g.week === i + 1) ?? null) : played.slice(-BARS);
  const countIn = (lens: GameView | null): Count => {
    const id = lens?.cast.find((c) => same(c.name, name))?.id;
    const nights = drawn.map((g, i): Night => {
      const n = i + 1;
      if (!g) return { n, title: `${word} ${n}`, state: "off", why: "No game of theirs", bars: {}, top: null, total: null, moments: [] };
      const moments = momentsIn(g, lens);
      const at = lens && g.episode != null ? (lens.castWeeks?.episodes.indexOf(g.episode) ?? -1) : -1;
      const own = at >= 0 && id ? (lens!.castWeeks!.points[id]?.[at] ?? null) : null;
      const made = r1(moments.reduce((t, m) => t + (m.points ?? 0), 0));
      const total = lens ? r1(own ?? made) : null;
      // A bonus, or anything else that game counts its own way: a week always adds up.
      if (total !== null && Math.abs(total - made) >= 0.1) moments.push({ label: `${lens!.name || lens!.gameName}’s own rules`, times: 1, points: r1(total - made), band: total > made ? "good" : "setback" });
      const bars: Night["bars"] = {};
      if (lens) for (const m of moments) bars[m.band] = (bars[m.band] ?? 0) + Math.abs(m.points ?? 0);
      else if (lead) bars.good = Math.max(0, sum(lead.of, g.stats));
      const top = total !== null ? signed(Math.round(total)).replace("+", "") : lead ? shown(lead, sum(lead.of, g.stats)) : null;
      const week = lens && g.episode != null ? lens.you?.weeks.find((w) => w.episode === g.episode) : undefined;
      const counted = !week || !id ? null : week.started.some((x) => x.id === id) ? countedSay(week.captain, id) : week.bench.some((x) => x.id === id) ? "On your bench, so it didn’t count" : null;
      return { n, title: title(g), ...(weekly ? {} : { tick: tickOf(g) }), state: "in", bars, top, total, counted, moments };
    });
    if (held) nights.push({ n: nights.length + 1, title: weekly ? `${word} ${nights.length + 1}` : "Their latest game", ...(weekly ? {} : { tick: "" }), state: "held", bars: {}, top: null, total: null, moments: [] });
    const up = Math.max(1, ...nights.map((x) => (x.bars.good ?? 0) + (x.bars.great ?? 0)));
    return { id: lens?.leagueId ?? "sport", name: lens ? lens.name || lens.gameName : null, ...(lens ? {} : { say: lead ? `${lead.label} each ${word.toLowerCase()}` : `Each ${word.toLowerCase()}` }), nights, scale: { up, down: Math.max(0, ...nights.map((x) => x.bars.setback ?? 0)) } };
  };
  const scoring = mine.filter((g) => g.scoring).sort((a, b) => Number(b.leagueId === from.game) - Number(a.leagueId === from.game));
  const counts = scoring.length && !played.some((g) => g.items) ? scoring.map(countIn) : [countIn(null)];

  const ranks = new Map<string, number | null>();
  const rankIn = (c: TableChip, col: TableCol): number | null => {
    const k = `${c.key}:${col.id}`;
    if (!ranks.has(k)) ranks.set(k, row ? (sortRows(table!.rows, c, col).find((x) => x.row.id === row.id)?.rank ?? null) : null);
    return ranks.get(k) ?? null;
  };
  const statRow = (c: TableChip, col: TableCol): StatRow => {
    const place = rankIn(c, col);
    const v = valueOf(col, row!);
    const each = !col.per && row!.games ? `${plain((v ?? 0) / row!.games)} a game` : null;
    const label = cap(col.label.replace(new RegExp(`^${c.label}\\s+`, "i"), ""));
    return {
      key: `${c.key}:${col.id}`,
      label,
      place: [place ? nth(place) : null, each].filter(Boolean).join(" · "),
      number: shown(col, v),
      nights: col.per ? [] : drawn.map((g) => (g ? sum(col.of, g.stats) : null)),
      ...(weekly ? {} : { ticks: drawn.map((g) => tickOf(g!)) }),
      bad: col.better === "lower",
    };
  };
  const groups = row
    ? chips
        .map((c) => ({ label: c.label, rows: c.cols.filter((x) => x.id !== "GP" && x.per !== "game" && Object.keys(x.of).some((k) => row.stats[k])).map((x) => statRow(c, x)) }))
        .filter((g) => g.rows.length)
    : [];
  const many = groups.reduce((t, g) => t + g.rows.length, 0);
  const place = chip && lead ? rankIn(chip, lead) : null;
  const all = row?.games || played.length;
  return {
    id: name,
    called,
    name,
    photos: [photo],
    colour,
    sub,
    standing,
    best: place && place <= 10 ? { label: lead!.label, number: shown(lead!, valueOf(lead!, row!)), say: `${nth(place)} in the league` } : null,
    about: holders.length ? [`${whoHas(holders.filter((h) => !h.you).map((h) => h.name), holders.some((h) => h.you), 0)}.`] : [],
    games: mine.length ? mine.map((g) => gameRow(g, name, (n) => `Wk ${n}`)) : null,
    ...(all ? {} : { none: "Nothing of theirs in a box score this season." }),
    nightsTitle: weekly ? "Week by week" : "Game by game",
    counts,
    jumps: { nights: weekly ? "Weeks" : "Recent", stats: "Numbers", story: "Log" },
    votes: null,
    stats: { title: "Every number", said: many ? `${many} ${many === 1 ? "number" : "numbers"}` : "None yet", groups },
    story: {
      title: "Every game",
      said: all ? `${all} ${all === 1 ? "game" : "games"}` : "None yet",
      about: [],
      nights: played.map((g, i) => ({ n: i + 1, title: title(g), words: momentsIn(g, null).map((m) => m.label).join(", ") || "Played, nothing in the box score" })).reverse(),
    },
  };
}

/** A list ranks some things by the game alone ("Rushing yards a game"). Here they're counted, a week at a time and all season, and the average is said
 *  beside the total: a back's yards were nowhere on his card. */
function totals(chips: TableChip[], names: StatsTable["names"]): TableChip[] {
  const what = (c: TableCol) => Object.keys(c.of).sort().join("+");
  return chips.map((chip) => ({
    ...chip,
    cols: chip.cols.flatMap((c) => {
      if (c.per !== "game") return [c];
      if (chip.cols.some((x) => !x.per && what(x) === what(c))) return [];
      const keys = Object.keys(c.of);
      return [{ id: keys.join("+"), short: c.short, label: (keys.length === 1 && names?.[keys[0]]?.label) || c.label.replace(/ (?:a|per) game$/i, ""), of: c.of, better: c.better, digits: 0 }];
    }),
  }));
}
/** What the sport's own tables rank them highest in: a back's rushing, a quarterback's passing. */
function bestChip(chips: TableChip[], rows: TableRow[], row: TableRow | null): TableChip | null {
  if (!row) return null;
  const placed = chips.flatMap((c) => {
    const col = c.cols.find((x) => !x.per && x.id !== "GP");
    const rank = col && Object.keys(col.of).some((k) => row.stats[k]) ? sortRows(rows, c, col).find((x) => x.row.id === row.id)?.rank : null;
    return rank ? [{ c, rank }] : [];
  });
  return placed.sort((a, b) => a.rank - b.rank)[0]?.c ?? null;
}
const dayOf = (at: string | null) => (at ? new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
const tickOf = (g: Played) => (g.at ? String(new Date(g.at).getDate()) : "");
const titleOf = (g: Played, weekly: boolean) => [weekly ? `Week ${g.week}` : dayOf(g.at) || "A game", g.opponent ? `${g.home === false ? "at" : "v"} ${g.opponent}` : ""].filter(Boolean).join(" ");
