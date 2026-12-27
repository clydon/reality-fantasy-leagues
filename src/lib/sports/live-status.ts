// Who's hurt in a game, as far as you've watched it (docs/PLAN-watch-along-split.md W3, sports' Players card): ESPN's injury report
// on the game's summary (`injuries`: each team's questionable, doubtful and out before it starts), then the plays' own notes as they
// reach you ("SF-M.Evans was injured during the play.", "** Injury Update: SF-D.Lenoir has returned to the game.", "is questionable
// to return", "has been ruled out"). A note in a play past your moment isn't read (it would give the play away); someone on the
// report who has played by your moment is playing, whatever it said. Pure and browser-safe: the live view reads it on your clock.
import type { Play, Stats } from "./sport";

/** ESPN's injury statuses as the short codes a roster shows ("Q", "IR"); a status not here is shown as ESPN says it. */
export const INJURY_CODES: Record<string, string> = {
  questionable: "Q",
  doubtful: "D",
  out: "O",
  "injured reserve": "IR",
  "day-to-day": "DTD",
  suspension: "SUSP",
  "physically unable to perform": "PUP",
  "7-day il": "IL7",
  "10-day il": "IL10",
  "15-day il": "IL15",
  "60-day il": "IL60",
};

/** One line of the game's injury report: who, their team (ESPN's id), and the status and the injury as ESPN says them. */
export interface GameInjury {
  id: string;
  name: string;
  team: string | null;
  position: string | null;
  status: string;
  /** The injury ("Knee", "Ankle"), when the report says. */
  why: string | null;
  /** When it was said (ISO), when the report says: ESPN's on a game is always today's, however old the game. */
  date?: string;
}

/** What someone's status is: out of the game (the report's Out, or ruled out in it), doubtful, questionable (or questionable to
 *  return), hurt on a play and not yet said more of, on a list for the season (IR, PUP), or another of the report's (day-to-day). */
export type StatusKind = "out" | "doubtful" | "questionable" | "hurt" | "list" | "other";

export interface PlayerStatus {
  id: string;
  name: string;
  team: string | null;
  position: string | null;
  kind: StatusKind;
  /** Its chip: "OUT", "Q", "D", "Q · to return", "Hurt", "IR". */
  chip: string;
  /** The report's injury ("Knee"); null for one from the game (its play says when). */
  why: string | null;
  /** The play it came from, for one said in the game; null for the report's. */
  play: Play | null;
}

const s = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x.trim() : typeof x === "number" ? String(x) : null);

/** The game's injury report from ESPN's summary (`injuries`: a list per team), or none. "Active" isn't a status worth a line. */
export function readInjuries(summary: unknown): GameInjury[] {
  const teams = (summary as { injuries?: unknown })?.injuries;
  if (!Array.isArray(teams)) return [];
  const out: GameInjury[] = [];
  for (const t of teams as { team?: { id?: unknown }; injuries?: unknown }[]) {
    const team = s(t?.team?.id);
    for (const i of Array.isArray(t?.injuries) ? (t.injuries as Record<string, unknown>[]) : []) {
      const a = (i.athlete ?? {}) as { id?: unknown; displayName?: unknown; fullName?: unknown; position?: { abbreviation?: unknown } };
      const id = s(a.id);
      const name = s(a.displayName) ?? s(a.fullName);
      const status = s(i.status) ?? s((i.type as { description?: unknown } | undefined)?.description);
      if (!id || !name || !status || /^active$/i.test(status)) continue;
      const d = (i.details ?? {}) as { type?: unknown; detail?: unknown };
      const date = s(i.date);
      out.push({ id, name, team, position: s(a.position?.abbreviation), status, why: s(d.type) ?? s(d.detail), ...(date ? { date } : {}) });
    }
  }
  return out;
}

/** Whether a status keeps someone out of the game: Out, Doubtful, suspended, or on a list that rules them out of it (IR, PUP, an injured
 *  list). Questionable and day-to-day still play. A report's words or a roster's, whichever has them. */
export function ruledOut(status: string | null | undefined): boolean {
  const said = (status ?? "").trim().toLowerCase();
  const code = INJURY_CODES[said] ?? said.toUpperCase();
  return /^(O|D|IR|PUP|SUSP|IL\d+)$/.test(code) || /^(injured reserve|physically unable|suspen)/.test(said);
}

/** The report's status as a kind and its chip. */
function reported(status: string): { kind: StatusKind; chip: string } {
  const code = INJURY_CODES[status.toLowerCase()] ?? status;
  if (code === "O") return { kind: "out", chip: "OUT" };
  if (code === "D") return { kind: "doubtful", chip: "D" };
  if (code === "Q") return { kind: "questionable", chip: "Q" };
  if (code === "IR" || code === "PUP" || /^IL\d+$/.test(code)) return { kind: "list", chip: code };
  return { kind: "other", chip: code };
}

/** What a play's note says of someone, the strongest word first ("returned" ends what "injured" began). */
function noted(words: string): { kind: StatusKind | "back"; chip: string } | null {
  if (/returned to the game|has returned|is back in/i.test(words)) return { kind: "back", chip: "" };
  if (/ruled out|will not return|won'?t return|\bis out\b|out for the (game|rest)|return is out/i.test(words)) return { kind: "out", chip: "OUT" };
  if (/doubtful/i.test(words)) return { kind: "doubtful", chip: "D · to return" };
  if (/questionable/i.test(words)) return { kind: "questionable", chip: "Q · to return" };
  if (/was injured|injured on the play|injured during|being evaluated|being looked at/i.test(words)) return { kind: "hurt", chip: "Hurt" };
  return null;
}

/** Whoever a play's own words have hurt, or ruled out, by their ids. */
export function hurtIn(p: Pick<Play, "text">, people: { id: string; name: string; team: string | null }[], teams: { id: string; abbreviation: string | null }[]): string[] {
  if (!p.text || !/injur|questionable|doubtful|ruled out|return/i.test(p.text)) return [];
  return notesOf(p.text).flatMap((n) => ((said) => (said && said.kind !== "back" ? (whoIs(n.tag, n.team, people, teams) ?? []) : []))(noted(n.words)));
}

const plain = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Who a play's "SF-M.Evans" is: someone on that team (its abbreviation; ESPN's plays sometimes say a team its own way, ARZ for ARI,
 * so the first two letters do) whose first name starts with the initials and whose name has the surname. Null when nobody, or two.
 */
export function whoIs(tag: string, team: string, people: { id: string; name: string; team: string | null }[], teams: { id: string; abbreviation: string | null }[]): string | null {
  const m = /^([A-Za-z]{1,3})\.\s?(.+)$/.exec(tag.trim());
  if (!m) return null;
  const [init, last] = [plain(m[1]), plain(m[2]).replace(/[.,]$/, "")];
  const abbr = team.toUpperCase();
  const side = teams.find((t) => t.abbreviation?.toUpperCase() === abbr) ?? teams.find((t) => t.abbreviation?.toUpperCase().slice(0, 2) === abbr.slice(0, 2)) ?? null;
  const hits = people.filter((p) => {
    if (side && p.team && p.team !== side.id) return false;
    const words = plain(p.name).split(/\s+/);
    return words[0]?.startsWith(init) && (words.slice(1).join(" ") === last || words.slice(1).includes(last) || words.slice(1).join(" ").startsWith(`${last} `));
  });
  return hits.length === 1 ? hits[0].id : null;
}

/** "SF-M.Evans was injured during the play." and the like in a play's words: each person named with their team, and what's said of
 *  them up to the next person named. */
function notesOf(text: string): { team: string; tag: string; words: string }[] {
  const re = /\b([A-Z]{2,3})-((?:[A-Z][a-z]?|[A-Z]{2})\.\s?[A-Z][A-Za-z'’-]+(?:\s(?:Jr|Sr|II|III|IV)\.?)?)/g;
  const found: { team: string; tag: string; at: number; end: number }[] = [];
  for (let m = re.exec(text); m; m = re.exec(text)) found.push({ team: m[1], tag: m[2], at: m.index, end: m.index + m[0].length });
  return found.map((f, i) => ({ team: f.team, tag: f.tag, words: text.slice(f.end, found[i + 1]?.at ?? text.length) }));
}

/**
 * Everyone with a status as of the plays you've seen (`plays`, in order, up to your moment): the report's, unless they've played by
 * then (a line in `lines`) or the game has said otherwise since; then each play's notes, the latest standing ("returned to the game"
 * clears it). Most pressing first: hurt in the game (newest first), out, doubtful, questionable, then the season's lists and the rest.
 * `latest`: the last note that changed someone, for the card's line ("Purdy questionable to return").
 */
export function statusesAt(o: {
  injuries: GameInjury[];
  plays: Play[];
  people: { id: string; name: string; team: string | null; position: string | null }[];
  teams: { id: string; abbreviation: string | null }[];
  lines: Record<string, Stats>;
}): { list: PlayerStatus[]; latest: { key: string; id: string; name: string; kind: StatusKind | "back" } | null } {
  const byId = new Map<string, PlayerStatus>();
  const who = new Map(o.people.map((p) => [p.id, p]));
  for (const i of o.injuries) {
    if (o.lines[i.id] && Object.keys(o.lines[i.id]).length) continue;
    const r = reported(i.status);
    byId.set(i.id, { id: i.id, name: i.name, team: i.team, position: i.position, kind: r.kind, chip: r.chip, why: i.why, play: null });
    if (!who.has(i.id)) who.set(i.id, { id: i.id, name: i.name, team: i.team, position: i.position });
  }
  const everyone = [...who.values()];
  let latest: { key: string; id: string; name: string; kind: StatusKind | "back" } | null = null;
  for (const p of o.plays) {
    if (p.final || !p.text || !/injur|questionable|doubtful|ruled out|return/i.test(p.text)) continue;
    for (const n of notesOf(p.text)) {
      const said = noted(n.words);
      if (!said) continue;
      const id = whoIs(n.tag, n.team, everyone, o.teams);
      if (!id) continue;
      const person = who.get(id)!;
      if (said.kind === "back") {
        if (!byId.has(id)) continue;
        byId.delete(id);
      } else byId.set(id, { id, name: person.name, team: person.team, position: person.position, kind: said.kind, chip: said.chip, why: null, play: p });
      latest = { key: `${p.id}:${id}:${said.kind}`, id, name: person.name, kind: said.kind };
    }
  }
  const rank: Record<StatusKind, number> = { hurt: 0, out: 1, doubtful: 2, questionable: 3, list: 4, other: 5 };
  const order = new Map(o.plays.map((p, i) => [p.id, i]));
  const list = [...byId.values()].sort((a, b) => {
    // Said in the game first, newest first; then the report's, most pressing first, by name.
    if (!!a.play !== !!b.play) return a.play ? -1 : 1;
    if (a.play && b.play) return (order.get(b.play.id) ?? 0) - (order.get(a.play.id) ?? 0);
    return rank[a.kind] - rank[b.kind] || a.name.localeCompare(b.name);
  });
  return { list, latest };
}

/** The folded line's two counts: questionable (questionable, doubtful, hurt on a play) and out of the game (the season's lists aren't
 *  news, so they're on the card, not counted). */
export function countsOf(list: PlayerStatus[]): { q: number; out: number } {
  return { q: list.filter((x) => x.kind === "questionable" || x.kind === "doubtful" || x.kind === "hurt").length, out: list.filter((x) => x.kind === "out").length };
}

/** A note in words, for the card's line: "Purdy questionable to return", "Evans hurt", "Lenoir back in". */
export function noteWords(name: string, kind: StatusKind | "back"): string {
  const last = name.replace(/\s+(Jr|Sr|II|III|IV)\.?$/, "").split(/\s+/).pop() ?? name;
  return `${last} ${{ back: "back in", out: "ruled out", doubtful: "doubtful to return", questionable: "questionable to return", hurt: "hurt on the play", list: "on a list", other: "on the report" }[kind]}`;
}
