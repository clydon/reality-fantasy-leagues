// A league's standings (docs/PLAN-sports-couch.md B1, the Standings tab; the design: docs/design-round/league-standings-spec.md):
// the provider's table read into our own small shape (src/lib/server/sports/espn.ts readStandings), and the pure rules the tab
// draws it by: the order inside a group (the league's own seed, which carries its tiebreaks; soccer's rank), its two views (the
// divisions, or their conferences by seed), the couch's groups first, and the columns each sport reads its table by. The columns
// are the sport's vocabulary (which of ESPN's numbers a fan of it reads first); every number is the provider's.

/** One team's line in its group, as the provider says it. `stats` holds the display values the tab can draw, by our keys. */
export interface StandingEntry {
  team: string;
  short: string;
  abbreviation: string | null;
  color: string | null;
  alt?: string | null;
  /** Its wins and losses as numbers, when the provider says (games behind a conference's leader is counted from them). */
  wins: number | null;
  losses: number | null;
  /** Its seed in its top group (the league's order, tiebreaks applied), when the league has one. */
  seed: number | null;
  /** Its place as the provider ranks it (soccer's table), when it says. */
  rank: number | null;
  /** W-L, W-L-T, hockey's W-L-OTL: the provider's summary, else made from its wins and losses. */
  record: string | null;
  stats: Partial<Record<StatKey, string>>;
  /** Clinched a place in the playoffs, or out of them, where the provider marks it (a late season's clinch letters). */
  clinch: "in" | "out" | null;
  /** The provider's clinch letter itself ("x", "z", "*", "e"), for what was clinched (clinchWords); absent from older reads. */
  mark?: string | null;
  /** A soccer table's place note ("Champions League") and its colour (hex, with the #). */
  note: { text: string; color: string | null } | null;
}

export interface StandingGroup {
  id: string;
  name: string;
  short: string | null;
  /** The top group it's in (a division's conference), or null in a league of one level. */
  parent: string | null;
  entries: StandingEntry[];
}

export interface Standings {
  league: string;
  /** The provider's season ("2026", "2026-27"). */
  season: string | null;
  /** The top groups (conferences, MLB's leagues), only in a league of two levels. */
  parents: { id: string; name: string; short: string | null }[];
  /** The groups the provider lists teams in (divisions; a one-level league's conferences or its one table), in its order. */
  groups: StandingGroup[];
  /** When it was read from the provider (ISO). */
  asOf: string;
}

export type StatKey = "pct" | "gb" | "pts" | "gp" | "diff" | "streak" | "l10" | "home" | "road" | "div" | "conf" | "pf" | "pa";

export interface Column {
  key: "record" | StatKey;
  label: string;
  /** The number the sport ranks by (and the record beside it): drawn in ink, the others muted (the check: soccer's P was bold). */
  strong?: boolean;
}

const family = (league: string) => league.split("/")[0];

/** The columns a sport's table is read by, after the team (at most three numbers: the first-view rule R1). */
export function columnsFor(league: string): Column[] {
  switch (family(league)) {
    // (The record as a share of 1.000 says the record again: it's with the splits, on the team's page.)
    case "football":
      return [{ key: "record", label: "W-L", strong: true }, { key: "diff", label: "Diff" }, { key: "streak", label: "Streak" }];
    case "basketball":
    case "baseball":
      return [{ key: "record", label: "W-L", strong: true }, { key: "gb", label: "GB", strong: true }, { key: "streak", label: "Streak" }];
    case "hockey":
      return [{ key: "record", label: "W-L-OT" }, { key: "pts", label: "Pts", strong: true }, { key: "streak", label: "Streak" }];
    case "soccer":
      return [{ key: "gp", label: "P" }, { key: "diff", label: "GD" }, { key: "pts", label: "PTS", strong: true }];
    default:
      return [{ key: "record", label: "W-L", strong: true }, { key: "pts", label: "PTS", strong: true }, { key: "pct", label: "PCT" }];
  }
}

/** The columns a table draws: the sport's, less any the provider gave no team in it. */
export function columnsOf(s: Standings, over = false): Column[] {
  const all = s.groups.flatMap((g) => g.entries);
  const cols = columnsFor(s.league);
  // (Once it's over a streak is nobody's news: what they scored over what they gave up, where the table hasn't it already.)
  const last: Column[] = cols.some((c) => c.key === "diff") ? [] : [{ key: "diff", label: "Diff" }];
  return (over ? cols.flatMap((c) => (c.key === "streak" ? last : [c])) : cols).filter((c) => all.some((e) => (c.key === "record" ? e.record : e.stats[c.key]) != null));
}

const thousands = (v: string | undefined) => (v && /^\d{4,}$/.test(v) ? Number(v).toLocaleString("en-US") : v);

/** A team's splits, on its page: the sport's pairs the provider gave, in a fan's order. */
export function splitsOf(e: StandingEntry, league: string): { label: string; value: string }[] {
  const soccer = family(league) === "soccer";
  const unit = family(league) === "baseball" ? "Runs" : family(league) === "hockey" ? "Goals" : "Points";
  const pairs: [string, string | null | undefined][] = soccer
    ? [["W-D-L", e.record], ["Home", e.stats.home], ["Away", e.stats.road], ["GF", e.stats.pf], ["GA", e.stats.pa]]
    : [
        ["Home", e.stats.home],
        ["Away", e.stats.road],
        ["In its division", e.stats.div],
        ["In its conference", e.stats.conf],
        // (Hockey's with what it gave: "6-2-2, 0 PTS".)
        ["Last 10", e.stats.l10?.replace(/,.*/, "")],
        ["Win rate", e.stats.pct],
        [`${unit} for`, thousands(e.stats.pf)],
        [`${unit} against`, thousands(e.stats.pa)],
      ];
  // Home and away don't add up to the record where a game was at neither's (the NBA's cup): said, or the record reads as wrong.
  const [all, home, road] = [e.record, e.stats.home, e.stats.road].map((r) => /^(\d+)-(\d+)(?:-(\d+))?$/.exec(r ?? "")?.slice(1).map((x) => Number(x ?? 0)) ?? null);
  const neutral = !soccer && all && home && road ? all.map((n, i) => n - home[i] - road[i]) : null;
  if (neutral && neutral.every((n) => n >= 0) && neutral.some((n) => n > 0)) pairs.splice(2, 0, ["Neutral site", neutral.slice(0, neutral[2] ? 3 : 2).join("-")]);
  return pairs.filter((p): p is [string, string] => !!p[1] && p[1] !== "-").map(([label, value]) => ({ label, value }));
}

/** A group's teams in the league's own order: by seed when every team has one, else the provider's rank, else as it listed them. */
export function ordered(entries: StandingEntry[]): StandingEntry[] {
  if (entries.length && entries.every((e) => e.seed != null)) return [...entries].sort((a, b) => a.seed! - b.seed!);
  if (entries.length && entries.every((e) => e.rank != null)) return [...entries].sort((a, b) => a.rank! - b.rank!);
  return entries;
}

export type View = "group" | "parent";

/** A table's two views' words ("Division", "Conference"; MLB's "League"), or null for a league of one level. */
export function viewWords(s: Standings): { group: string; parent: string } | null {
  if (!s.parents.length) return null;
  return { group: "Division", parent: s.parents.some((p) => /\bLeague\b/.test(p.name)) ? "League" : "Conference" };
}

/** The view a league's fans read first: its divisions, but basketball's conferences (its divisions decide nothing about seeding). */
export function defaultView(s: Standings): View {
  return s.parents.length && family(s.league) === "basketball" ? "parent" : "group";
}

/** A group as a view draws it: its name, and its teams in order, each with its place there (and, by conference, a division leader). */
export interface ShownGroup {
  id: string;
  name: string;
  /** "Div" (a place in the group) or "Seed" (the conference's seed); "#" for a table. */
  placeWord: string;
  /** `division`: by conference, the division it leads, as its conference says it ("East" for the AFC East). */
  rows: { e: StandingEntry; place: number | null; leader: boolean; division: string | null; gb?: string }[];
}

/** The groups a view shows, in the league's order: the divisions as listed, or each conference's teams by seed. */
export function viewOf(s: Standings, view: View): ShownGroup[] {
  const groups = s.groups.map((g) => ({ ...g, entries: ordered(g.entries) }));
  const table = !s.parents.length;
  if (view === "parent" && s.parents.length) {
    const leads = new Map(groups.filter((g) => g.entries.length).map((g) => [g.entries[0].team, g]));
    return s.parents.map((p) => {
      const entries = ordered(groups.filter((g) => g.parent === p.id).flatMap((g) => g.entries));
      const division = (g: StandingGroup | undefined) => (g ? divisionWord(g.name, p) : null);
      // Games behind the conference's leader (the provider's is behind the division's), where the league counts them.
      const top = entries[0];
      const gb = (e: StandingEntry) => {
        if (e.stats.gb == null || top?.wins == null || top.losses == null || e.wins == null || e.losses == null) return undefined;
        const n = (top.wins - e.wins + (e.losses - top.losses)) / 2;
        return n <= 0 ? "-" : String(n);
      };
      return { id: p.id, name: p.short ?? p.name, placeWord: "Seed", rows: entries.map((e, i) => ({ e, place: e.seed ?? i + 1, leader: leads.has(e.team), division: division(leads.get(e.team)), gb: gb(e) })) };
    });
  }
  return groups.map((g) => ({
    id: g.id,
    name: groupName(s, g),
    placeWord: table ? "#" : "Div",
    rows: g.entries.map((e, i) => ({ e, place: e.rank ?? i + 1, leader: false, division: null })),
  }));
}

/** A division as its league's fans say it: "AL East", not "American League East". */
function groupName(s: Standings, g: StandingGroup): string {
  const p = s.parents.find((x) => x.id === g.parent);
  return p?.short && g.name.startsWith(`${p.name} `) ? `${p.short} ${g.name.slice(p.name.length + 1)}` : g.name;
}

/** A division's name inside its conference: "AFC East" in the AFC, "American League East" in the AL, "Atlantic Division": "East",
 *  "East", "Atlantic". */
export function divisionWord(name: string, parent: { name: string; short: string | null }): string {
  const bare = [parent.name, parent.short].filter((x): x is string => !!x).reduce((n, pre) => (n.startsWith(`${pre} `) ? n.slice(pre.length + 1) : n), name);
  return bare.replace(/\s+Division$/i, "").trim() || name;
}

/**
 * The couch's groups first: those holding your teams, then those holding the couch's (by how many fans), then the rest in the
 * league's order. Only whole groups move; the rows inside never do (the first-view rule R3).
 */
export function couchFirst(groups: ShownGroup[], fansOf: (team: string) => { fans: number; yours: boolean }): ShownGroup[] {
  const weight = (g: ShownGroup) => {
    const f = g.rows.map((r) => fansOf(r.e.team));
    return { yours: f.some((x) => x.yours), fans: f.reduce((n, x) => n + x.fans, 0) };
  };
  return groups
    .map((g, i) => ({ g, i, w: weight(g) }))
    .sort((a, b) => Number(b.w.yours) - Number(a.w.yours) || Number(b.w.fans > 0) - Number(a.w.fans > 0) || (a.w.fans > 0 ? b.w.fans - a.w.fans : 0) || a.i - b.i)
    .map((x) => x.g);
}

/** Every place note a table uses, once, in the table's order (soccer's key under it). */
export function notesOf(s: Standings): { text: string; color: string | null }[] {
  const seen = new Map<string, { text: string; color: string | null }>();
  for (const g of s.groups) for (const e of ordered(g.entries)) if (e.note && !seen.has(e.note.text)) seen.set(e.note.text, e.note);
  return [...seen.values()];
}

// ---- the playoff picture (docs/design-round/schedule-merge-shape.md; the user, 2026-12-06: "the standings should be a playoff
// picture tab too so we know whos in the wildcard, whos clinched what, whos in the hunt") ----

/** How a league's playoffs are filled, as its rules say (league facts, the sport's vocabulary): how many of each top group (a
 *  conference, MLB's league) get in, how many of those sit out the first round, a play-in's seeds, and whether division leaders take
 *  the first seeds. Null for a league the app doesn't know the format of: no picture is drawn rather than a guessed line. */
export interface PlayoffFormat {
  spots: number;
  byes: number;
  playIn: [number, number] | null;
  leaders: boolean;
  /** So many of each division get in by their place in it, the rest of the spots by record (the NHL's three a division and two wild cards). */
  perDivision?: number;
  /** How far back is counted in points, as the league's table is (hockey), not in games. */
  points?: boolean;
  /** The round after the first is seeded again (the NFL): no two pairings' winners are bound to meet. */
  reseeds?: boolean;
}

const FORMATS: Record<string, PlayoffFormat> = {
  "football/nfl": { spots: 7, byes: 1, playIn: null, leaders: true, reseeds: true },
  "basketball/nba": { spots: 6, byes: 0, playIn: [7, 10], leaders: false },
  "baseball/mlb": { spots: 6, byes: 2, playIn: null, leaders: true },
  "hockey/nhl": { spots: 8, byes: 0, playIn: null, leaders: false, perDivision: 3, points: true },
};

/** A league's format: its own, else (a stand-in or a renamed copy, "football/zt-...") its family's professional one when its table
 *  has conferences; null otherwise. */
export function playoffFormat(league: string, s: Standings | null): PlayoffFormat | null {
  if (FORMATS[league]) return FORMATS[league];
  if (!s?.parents.length) return null;
  const family = league.split("/")[0];
  const pro = Object.entries(FORMATS).find(([k]) => k.startsWith(`${family}/`));
  return pro && /^[a-z]+\/zt-/.test(league) ? pro[1] : null;
}

/** What a clinch letter means in a league's family, in words ("Clinched the division"); null for none or a letter it doesn't use.
 *  Baseball's as ESPN's recorded MLB table marks them (tests/fixtures/espn-standings/mlb.json: * its league's best record, x a division, y a
 *  wild card); the others as their leagues publish their keys. */
export function clinchWords(league: string, mark: string | null | undefined): string | null {
  if (!mark) return null;
  const m = mark.toLowerCase();
  if (m === "e" || m === "o") return "Eliminated";
  const family = league.split("/")[0];
  const by: Record<string, Record<string, string>> = {
    football: { x: "Clinched a playoff spot", y: "Clinched a wild card", z: "Clinched the division", "*": "Clinched the top seed" },
    basketball: { x: "Clinched a playoff spot", y: "Clinched the division", z: "Clinched the top seed", p: "Clinched the play-in", pi: "Clinched the play-in" },
    baseball: { "*": "Clinched the top seed", x: "Clinched the division", y: "Clinched a wild card", z: "Clinched a bye", w: "Clinched a wild card" },
    hockey: { x: "Clinched a playoff spot", y: "Clinched the division", z: "Clinched the conference", p: "Clinched the best record" },
  };
  return by[family]?.[m] ?? (m === "x" ? "Clinched a playoff spot" : null);
}

export interface PictureRow {
  e: StandingEntry;
  seed: number;
  /** Leads its division (a seed it takes as a leader). */
  leader: boolean;
  /** Its division's short name ("East"), for a leader. */
  division: string | null;
  /** What it has clinched, in words; "Eliminated" for one out. */
  clinched: string | null;
  /** Sits out the first round (the top seeds' bye). */
  bye: boolean;
  /** How far behind the last one in (a team in the hunt), else null: games, or points where the league counts them (`inPoints`). */
  back: number | null;
  inPoints?: true;
  /** Its place in its division, where that's what gets it in (hockey's 1, 2, 3). */
  spot?: number;
}

export interface PicturePart {
  id: string;
  name: string;
  leaders: PictureRow[];
  /** Each division's three (hockey), by division; none for a league that fills by conference. */
  divisions?: { name: string; rows: PictureRow[] }[];
  wild: PictureRow[];
  playIn: PictureRow[];
  hunt: PictureRow[];
  out: PictureRow[];
}

/** The playoff picture "if the season ended today", a top group at a time: its seeds in (division leaders, then wild cards), a
 *  play-in's, the teams still in the hunt (with games behind the last seed in), and those out. Null without a known format or seeds. */
export function playoffPicture(league: string, s: Standings | null): PicturePart[] | null {
  const f = playoffFormat(league, s);
  if (!s || !f) return null;
  const parts = viewOf(s, s.parents.length ? "parent" : "group");
  if (!parts.length || parts.some((p) => p.rows.some((r) => r.e.seed == null))) return null;
  return parts.map((p) => {
    const rows: PictureRow[] = p.rows.map((r, i) => ({
      e: r.e,
      seed: r.e.seed ?? r.place ?? i + 1,
      leader: f.leaders && r.leader,
      division: f.leaders && r.leader ? r.division : null,
      clinched: clinchWords(league, r.e.mark) ?? (r.e.clinch === "out" ? "Eliminated" : null),
      bye: (r.e.seed ?? r.place ?? i + 1) <= f.byes,
      back: null,
    }));
    const isOut = (r: PictureRow) => r.e.clinch === "out" || r.clinched === "Eliminated";
    // By division (hockey): each one's first three, then the best of the rest, in the conference's own order.
    const divisions = f.perDivision
      ? s.groups
          .filter((g) => g.parent === p.id)
          .map((g) => ({ name: divisionWord(g.name, s.parents.find((x) => x.id === p.id) ?? { name: "", short: null }), rows: ordered(g.entries).slice(0, f.perDivision).flatMap((e, i) => rows.filter((r) => r.e.team === e.team).map((r) => ({ ...r, spot: i + 1 }))) }))
      : undefined;
    const by = new Set((divisions ?? []).flatMap((d) => d.rows.map((r) => r.e.team)));
    const wilds = divisions ? rows.filter((r) => !by.has(r.e.team)).slice(0, f.spots - by.size) : [];
    const inn = divisions ? [...divisions.flatMap((d) => d.rows), ...wilds] : rows.filter((r) => r.seed <= f.spots);
    const last = inn[inn.length - 1];
    const pts = (r: PictureRow) => (r.e.stats.pts == null ? null : Number(r.e.stats.pts));
    const backOf = (r: PictureRow) =>
      f.points
        ? last && pts(last) != null && pts(r) != null ? Math.max(0, pts(last)! - pts(r)!) : null
        : last && last.e.wins != null && last.e.losses != null && r.e.wins != null && r.e.losses != null ? Math.max(0, (last.e.wins - r.e.wins + (r.e.losses - last.e.losses)) / 2) : null;
    const playIn = f.playIn ? rows.filter((r) => r.seed >= f.playIn![0] && r.seed <= f.playIn![1] && !isOut(r)) : [];
    const rest = rows.filter((r) => !inn.some((x) => x.e.team === r.e.team) && !playIn.includes(r));
    return {
      id: p.id,
      name: p.name,
      leaders: inn.filter((r) => r.leader),
      ...(divisions ? { divisions } : {}),
      wild: divisions ? wilds : inn.filter((r) => !r.leader),
      playIn,
      hunt: rest.filter((r) => !isOut(r)).map((r) => ({ ...r, back: backOf(r), ...(f.points ? { inPoints: true as const } : {}) })),
      out: rest.filter(isOut),
    };
  });
}

/** How many games or points somebody's short of the last one in: "2 games", "4 points", "half a game". */
const byWords = (r: PictureRow): string => (r.back === 0.5 ? "half a game" : `${r.back} ${r.inPoints ? "point" : "game"}${r.back === 1 ? "" : "s"}`);

/** "Out by 2 games", "Out by 4 points", "Out on a tiebreaker" (level with the last one in, who has it): how far a team in the hunt is from a place. Never
 *  "back", which a table's GB column already says of the leader. */
export function backWords(r: PictureRow): string | null {
  if (r.back == null) return null;
  return r.back === 0 ? "Out on a tiebreaker" : `Out by ${byWords(r)}`;
}

export type InOut = "in" | "playIn" | "out" | "gone";

/** What a team clinched, once its season's over ("Clinched the division" in December): "Won the division". */
const went = (won: string): string =>
  won
    .replace(/^Clinched the (division|conference)$/, "Won the $1")
    .replace(/^Clinched a playoff spot$/, "Made the playoffs")
    .replace(/^Clinched (?:a|the) (.)/, (_, c: string) => c.toUpperCase());

/** Whether each team would be in, as things stand, in a word or two under its name ("In · 7th seed", "In · wild card", "Out by 1 game", "Eliminated");
 *  what it has clinched first, once it has, with its seed. `over`: how it went ("Won the division · 2nd seed", "Missed the playoffs"). Empty for a league
 *  whose way in the app doesn't know. */
export function inOrOut(league: string, s: Standings | null, over = false): Map<string, { is: InOut; words: string; clinched: boolean }> {
  const out = new Map<string, { is: InOut; words: string; clinched: boolean }>();
  for (const p of playoffPicture(league, s) ?? []) {
    const put = (is: InOut, r: PictureRow, how: string | null) => {
      const won = r.clinched && r.clinched !== "Eliminated" ? r.clinched : null;
      const words = won
        ? [over ? went(won) : won, is === "in" && !/seed$/.test(won) ? how : null].filter(Boolean).join(" · ")
        : over && (is === "out" || is === "gone")
          ? "Missed the playoffs"
          : is === "out"
            ? (how ?? "Out")
            : is === "gone"
              ? "Eliminated"
              : [over ? null : is === "in" ? "In" : "Play-in", over && is === "playIn" ? `${how} in the play-in` : how].filter(Boolean).join(" · ");
      out.set(r.e.team, { is, words, clinched: !!won });
    };
    for (const r of [...p.leaders, ...(p.divisions ? [] : p.wild)]) put("in", r, `${nth(r.seed)} seed`);
    for (const d of p.divisions ?? []) for (const r of d.rows) put("in", r, `${nth(r.spot!)} in the ${d.name}`);
    if (p.divisions) for (const r of p.wild) put("in", r, "wild card");
    for (const r of p.playIn) put("playIn", r, nth(r.seed));
    for (const r of p.hunt) put("out", r, backWords(r));
    for (const r of p.out) put("gone", r, null);
  }
  return out;
}

/**
 * What somebody opens the standings to ask about their team, answered in a sentence with a quiet line under it ("The Patriots would make the playoffs", "If
 * it ended today · 7th seed"; "The Bruins would miss the playoffs by 4 points"). `over`: the season's done, so how it went. Null for a league whose way in
 * the app doesn't know.
 */
export function answerOf(league: string, s: Standings | null, team: string, over = false): { says: string; under: string } | null {
  for (const p of playoffPicture(league, s) ?? []) {
    const find = (rows: PictureRow[]) => rows.find((r) => r.e.team === team) ?? null;
    const spot = find((p.divisions ?? []).flatMap((d) => d.rows));
    const inn = spot ?? find([...p.leaders, ...p.wild]);
    const mid = find(p.playIn);
    const out = find(p.hunt);
    const r = inn ?? mid ?? out ?? find(p.out);
    if (!r) continue;
    const the = `The ${r.e.short}`;
    const group = viewOf(s!, "group").find((g) => g.rows.some((x) => x.e.team === team));
    const at = (group?.rows.findIndex((x) => x.e.team === team) ?? -1) + 1;
    const place = group && at ? `${nth(at)} in the ${group.name.replace(/ Division$/, "")}` : null;
    const line = (...xs: (string | null | undefined)[]) => xs.filter(Boolean).join(" · ");
    const won = r.clinched && r.clinched !== "Eliminated" ? r.clinched : null;
    if (over) {
      // (Which year's: out of season nothing else on the page says it. How they got in, where their place beside it doesn't.)
      const how = /^Clinched (?:a |the )?(wild card|best record|top seed|bye)$/.exec(won ?? "")?.[1];
      return { says: `${the} ${inn ? "made" : "missed"} the ${s!.season ? `${s!.season} ` : ""}playoffs`, under: line(how && how[0].toUpperCase() + how.slice(1), place) };
    }
    if (won) return { says: `${the} are in the playoffs`, under: line(won, place) };
    const today = "If it ended today";
    if (inn) return { says: `${the} would make the playoffs`, under: line(today, spot ? place : p.divisions ? "wild card" : `${nth(r.seed)} seed`) };
    // (The upper two of a play-in have two tries at one win; the lower two need both.)
    if (mid) return { says: `${the} would be ${p.playIn.indexOf(mid) < p.playIn.length / 2 ? "one win" : "two wins"} from the playoffs`, under: line(today, `play-in, ${nth(r.seed)} in the ${p.name}`) };
    if (out && r.back === 0) return { says: `${the} would just miss the playoffs`, under: line(today, "out on a tiebreaker") };
    if (out) return { says: `${the} would miss the playoffs${r.back ? ` by ${byWords(r)}` : ""}`, under: line(today, place) };
    return { says: `${the} are out of it`, under: line("Eliminated", place) };
  }
  return null;
}

/**
 * What the bracket's opened to ask, answered the same way: who your team would play ("The Patriots would play the Broncos", "If it ended today · 7th seed,
 * away"); who they'd have to beat to get in; that they'd rest; or, for one that isn't in it, how far off they are (answerOf). `over`: how it began. Null for
 * a league whose way in the app doesn't know.
 */
export function roundOf(league: string, s: Standings | null, team: string, over = false): { says: string; under: string } | null {
  for (const b of bracketOf(league, s) ?? []) {
    const first = over ? (s!.season ? `${s!.season} playoffs` : "How it began") : "If it ended today";
    const under = (...xs: (string | null | undefined)[]) => [first, ...xs].filter(Boolean).join(" · ");
    const seeded = (r: PictureRow) => (r.spot != null ? `${nth(r.spot)} in its division` : `${nth(r.seed)} seed`);
    const rests = b.byes.find((r) => r.e.team === team);
    if (rests) return { says: `The ${rests.e.short} ${over ? "had the first round off" : "would have the first round off"}`, under: under(seeded(rests)) };
    for (const p of b.playIn) {
      const [me, them] = p.a.e.team === team ? [p.a, p.b] : p.b.e.team === team ? [p.b, p.a] : [];
      if (me && them) return { says: `The ${me.e.short} ${over ? "had" : "would have"} to beat the ${them.e.short} to get in`, under: under(`${nth(me.seed)} in the ${b.name}`, me === p.b ? "at home" : "away") };
    }
    for (const p of b.pairs) {
      const home = p.home.row?.e.team === team;
      const me = home ? p.home.row : p.away.row?.e.team === team ? p.away.row : null;
      if (!me) continue;
      const them = (home ? p.away : p.home).row;
      const how = !home && p.away.seed == null ? "wild card" : seeded(me);
      return { says: `The ${me.e.short} ${over ? "played" : "would play"} ${them ? `the ${them.e.short}` : "a team from the play-in"}`, under: under(`${how}, ${home ? "at home" : "away"}`) };
    }
  }
  return answerOf(league, s, team, over);
}

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** One side of a pairing: a team, or a place still to be won ("Play-in winner"). */
export interface BracketSide {
  row: PictureRow | null;
  /** What's said before its name: its seed, or its place ("1", "W2" is never said: a wild card's is its seed in its conference). */
  seed: number | null;
  words: string | null;
}

/** A conference's first round as things stand: who rests, who'd play whom (the better side second, at home, as a game is listed), in the order the bracket
 *  is drawn, and which pairings' winners meet next. */
export interface Bracket {
  id: string;
  name: string;
  byes: PictureRow[];
  playIn: { a: PictureRow; b: PictureRow; prize: string }[];
  pairs: { away: BracketSide; home: BracketSide; /** Which bye its winner plays next (an index of `byes`), or null. */ bye: number | null }[];
  /** Its winners two by two; null where the league seeds again after this round. */
  meets: [number, number][] | null;
  /** What each of `meets` is called, where the league plays them by division (hockey's first two rounds). */
  names?: string[];
}

/** The first round "if it ended today", a conference at a time. Null for a league whose way in the app doesn't know, or one with a place not filled. */
export function bracketOf(league: string, s: Standings | null): Bracket[] | null {
  const f = playoffFormat(league, s);
  const parts = playoffPicture(league, s);
  if (!f || !parts) return null;
  const side = (row: PictureRow | null | undefined, words: string | null = null): BracketSide => ({ row: row ?? null, seed: row ? (row.spot ?? row.seed) : null, words });
  const out = parts.map((p): Bracket | null => {
    if (p.divisions) {
      // The division whose winner has the better record is drawn first, and meets the second wild card; the other's meets the first.
      const [a, b] = [...p.divisions].sort((x, y) => (x.rows[0]?.seed ?? 99) - (y.rows[0]?.seed ?? 99));
      const [w1, w2] = p.wild;
      if (!a || !b || a.rows.length < 3 || b.rows.length < 3 || !w1 || !w2) return null;
      const wild = (r: PictureRow): BracketSide => ({ row: r, seed: null, words: r === w1 ? "WC1" : "WC2" });
      const pairs = [
        { away: wild(w2), home: side(a.rows[0]), bye: null },
        { away: side(a.rows[2]), home: side(a.rows[1]), bye: null },
        { away: wild(w1), home: side(b.rows[0]), bye: null },
        { away: side(b.rows[2]), home: side(b.rows[1]), bye: null },
      ];
      return { id: p.id, name: p.name, byes: [], playIn: [], pairs, meets: [[0, 1], [2, 3]], names: [a, b].map((d) => d.name.replace(/ Division$/, "")) };
    }
    const at = new Map([...p.leaders, ...p.wild, ...p.playIn].map((r) => [r.seed, r]));
    const pair = (hi: number, lo: number, bye: number | null = null) => ({ away: side(at.get(lo)), home: side(at.get(hi)), bye });
    if (f.playIn) {
      const [x, y] = f.playIn;
      const seven = at.get(x);
      const eight = at.get(x + 1);
      const nine = at.get(y - 1);
      const ten = at.get(y);
      const first = at.get(1);
      const second = at.get(2);
      if (!seven || !eight || !nine || !ten || !first || !second) return null;
      return {
        id: p.id,
        name: p.name,
        byes: [],
        playIn: [
          { a: eight, b: seven, prize: `Winner plays the ${second.e.short}` },
          { a: ten, b: nine, prize: "Winner plays the loser above for the last place" },
        ],
        pairs: [
          { away: { row: null, seed: 8, words: "From the play-in" }, home: side(first), bye: null },
          pair(4, 5),
          pair(3, 6),
          { away: { row: null, seed: 7, words: "From the play-in" }, home: side(second), bye: null },
        ],
        meets: [[0, 1], [2, 3]],
      };
    }
    const byes = [...at.values()].filter((r) => r.bye).sort((a, b) => a.seed - b.seed);
    if (at.size < f.spots) return null;
    // Football's three, then seeded again; baseball's two, each on the way to one of the two that rest.
    const pairs = f.byes === 2 ? [pair(4, 5, 0), pair(3, 6, 1)] : Array.from({ length: (f.spots - f.byes) / 2 }, (_, i) => pair(f.byes + 1 + i, f.spots - i));
    return { id: p.id, name: p.name, byes, playIn: [], pairs, meets: null };
  });
  return out.every((x): x is Bracket => !!x) ? out : null;
}
