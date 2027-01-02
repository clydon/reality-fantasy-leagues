// Tonight A 2.0's words (docs/design-round/tonight-a2/: spec.md, first-view.md), pure so the unit cases read them without a screen
// (tests/tonight-a2-words.test.js): the answer at the top, what one of the season strip's boxes says, a standout's moment in short, and
// the couch in words under the strip. Each takes plain values; the header (header.tsx) and the strip (strip.tsx) draw them.
import { called as shownAs, plainName } from "@/lib/game/cast-name.js";
import { finishedAs, type Finish } from "@/lib/game/finished";
import { headlineAgrees, keepCounts, namesAnyone, onlyWhoLeft, sentenceCase } from "@/lib/game/recap-text";
import { didWin, partMark } from "@/lib/game/part-words";
import { someNamed } from "@/lib/game/people-named";
import { allOutWords, nightWords } from "@/lib/game/show-words";
import { dayOnly, dayPoint } from "@/lib/game/day-only";

/** "8 PM", "8:30 PM". */
export const clock = (at: number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "");

/** How long until, in words a glance reads ("in 3 hr 2 min", "in 6 days"), never a bare clock like "3:01:36" (PFD R4). */
export function until(at: number, now: number): string {
  const ms = Math.max(0, at - now);
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  // (Nobody has said its hour: only by the day, however near.)
  if (dayOnly(at) && new Date(dayPoint(at)).toDateString() === new Date(now).toDateString()) return "today";
  if (h >= 30 || dayOnly(at)) {
    // By the calendar, as every other countdown here says it (clock.ts): 34 hours off, two nights from now, is "in 2 days", never "1 days".
    const day = (t: number) => new Date(t).setHours(0, 0, 0, 0);
    const days = Math.round((day(dayPoint(at)) - day(now)) / 86_400_000);
    return days <= 1 ? "tomorrow" : `in ${days} days`;
  }
  if (h >= 1) return `in ${h} hr${m ? ` ${m} min` : ""}`;
  return `in ${Math.max(1, m)} min`;
}

/** How long ago it aired, beside the couch's talk about it: "Tonight", "Last night", "Yesterday" (a matinee), else its day ("Wed Nov 11"). */
export function agoWords(at: string | null | undefined, now: number): string | undefined {
  if (!at) return undefined;
  const d = new Date(dayPoint(Date.parse(at)));
  const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(d.getTime())) / 86_400_000);
  if (days === 0) return d.getHours() >= 17 ? "Tonight" : "Today";
  if (days === 1) return d.getHours() >= 17 ? "Last night" : "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }).replace(",", "");
}

/** "tonight 8 PM", "today 1 PM", "Wed 8 PM", "Wed Dec 23 8 PM" (more than a week off); the day alone where nobody has said the hour. */
export function when(at: number | null, now: number): string {
  if (at == null) return "date to come";
  const d = new Date(dayPoint(at));
  const time = dayOnly(at) ? "" : clock(at);
  if (d.toDateString() === new Date(now).toDateString()) return `${d.getHours() >= 17 ? "tonight" : "today"} ${time}`.trim();
  const days = (d.getTime() - now) / 86_400_000;
  const day = d.toLocaleDateString("en-US", days < 6.5 ? { weekday: "short" } : { weekday: "short", month: "short", day: "numeric" }).replace(",", "");
  return `${day} ${time}`.trim();
}

/** When an episode aired, calmly: "Aired tonight at 8 PM", "Aired last night", "Aired Mon", "Aired Nov 30". */
export function airedWords(at: number, now: number): string {
  const d = new Date(dayPoint(at));
  const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(d.getTime())) / 86_400_000);
  const evening = d.getHours() >= 17;
  if (days <= 0) return dayOnly(at) ? "Out today" : `Aired ${evening ? "tonight" : "today"} at ${clock(at)}`;
  if (days === 1) return `Aired ${evening ? "last night" : "yesterday"}`;
  if (days < 7) return `Aired ${d.toLocaleDateString("en-US", { weekday: "short" })}`;
  return `Aired ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== new Date(now).getFullYear() ? { year: "numeric" } : {}) })}`;
}

export interface AnswerIn {
  /** The episode you've seen through (0 before the premiere). */
  mark: number;
  /** The season's episodes (at least the next one, when its length isn't listed). */
  total: number;
  complete: boolean;
  /** The next episode to air, while there is one. */
  next: { n: number; at: number | null; live: boolean } | null;
  /** A season that drops at once, while its drop is still to come (ms). */
  dropAt?: number | null;
  /** The latest episode out: behind it with nothing left to air (the finale's been on), there are some to go, never "date to come". */
  aired?: number;
  /** Watched at your own pace with nothing left to air: every episode is out. */
  allOut?: boolean;
  /** When the first one you haven't seen aired (ms), said when it's the only one. */
  outAt?: number | null;
  /** What the show calls an episode ("Episode" unless it's told). */
  word?: string;
  /** An award show: one night, seen or not, with no season and no first episode to it. */
  night?: boolean;
}

/** The answer, in two lines: what's next and when (caps, the title's size), then where you are and how long until. `door` is your
 *  mark, the door to Where you are. With some out that you haven't seen it's about you, never the show's news ("Ep 8 is out": the user,
 *  2026-12-22, "I'm watching at my own pace. I know that episode 8 is out"): how many there are to watch;
 *  which one is next is on the button under it, once. */
export function answerOf(a: AnswerIn, now: number): { big: string; door: string; after: string | null } {
  const { total, mark } = a;
  if (a.complete) return a.night ? { big: "That was it", door: "You’ve seen it", after: null } : { big: "Season over", door: `Watched all ${total}`, after: null };
  const door = a.night ? (mark ? "You’ve seen it" : "You haven’t seen it") : mark ? `Watched Ep ${mark}` : "You haven’t started";
  // A week off or more its day has a date, which fills the title ("Ep 3 · Sun Jan 3 8" / "PM": the user's phone, 2026-12-26): the hour's on the line under it, as tonight's is.
  const at = (t: number): [day: string, then: string] => ((t - now) / 86_400_000 < 6.5 || dayOnly(t) ? [when(t, now), until(t, now)] : [when(t, now).slice(0, -clock(t).length).trim(), `${clock(t)} · ${until(t, now)}`]);
  // A streaming season before its drop: when it drops (the old DropPlate's line), every episode at once.
  if (a.dropAt != null && a.dropAt > now) return { big: `Drops ${at(a.dropAt)[0]}`, door, after: `${at(a.dropAt)[1]} · all ${total || "of it"} at once` };
  const n = a.next;
  // What's out before the next to air (one on now is the night's, never one of these).
  const out = n ? n.n - 1 : a.allOut ? total : (a.aired ?? 0);
  const left = out - mark;
  if (left > 0) {
    const big = `${left === 1 ? "One" : left} to watch`;
    if (left > 1) return { big, door, after: null };
    // One away, tonight's is news; else when this one aired.
    if (n?.live) return { big, door, after: `Ep ${n.n} is on now` };
    const tonight = n?.at != null && new Date(n.at).toDateString() === new Date(now).toDateString();
    return { big, door, after: a.outAt != null && !tonight ? airedWords(a.outAt, now) : n?.at != null ? `Ep ${n.n} airs ${when(n.at, now)}` : null };
  }
  if (!n && a.allOut) return { big: "All caught up", door, after: total ? allOutWords(a.word ?? "Episode", total) : null };
  if (!n) return { big: mark ? `Ep ${mark + 1} · date to come` : "Date to come", door, after: null };
  const name = a.night ? "On" : n.n === 1 ? "Premiere" : `Ep ${n.n}`;
  if (n.live) return { big: a.night ? "On now" : `${name} · on now`, door, after: null };
  if (n.at == null) return { big: a.night ? "Date to come" : `${name} · date to come`, door, after: null };
  // Tonight: the episode and "tonight" carry the title; the hour and how long until go on the line under it.
  if (dayOnly(n.at) && until(n.at, now) === "today") return { big: `${name} today`, door, after: null };
  if (new Date(n.at).toDateString() === new Date(now).toDateString()) return { big: `${name} tonight`, door, after: `${clock(n.at)} · ${until(n.at, now)}` };
  return { big: a.night ? at(n.at)[0] : `${name} · ${at(n.at)[0]}`, door, after: at(n.at)[1] };
}

/** Where you are, on a show's bar on every tab (PLAN-tonight-a2 part 4: one fact, one phrase), as the answer's door says it: "Watched Ep
 *  8", "Watched Ep 6 · 2 to watch" (never "2 behind": at your own pace nobody's late), "Watched all 13", "You haven’t started" (never "Not started": beside a time it read as the show). `total`: the season's episodes, 0 while nobody knows how many. */
export function markWords(mark: number, aired: number, total: number): string {
  if (mark <= 0) return "You haven’t started";
  if (total && mark >= total) return `Watched all ${total}`;
  return mark < aired ? `Watched Ep ${mark} · ${aired - mark} to watch` : `Watched Ep ${mark}`;
}

/**
 * One of your games in the finals line under the final order (parts.tsx FinalsLine), how you won it in the game's own words (modules.ts
 * endHowOf): "Won Couch Cup by 6 points", "Reached 50 first in Race to 50", "Won Guillotine, last one standing", "Won the final in
 * Rivals", "Tied 1st in Pool Party"; else your place, "3rd in Pool Party"; a game the couch lost together, "Together lost"; alone, its
 * name.
 */
export function finalWords(f: { name: string; won: boolean; tied?: boolean; /** Everybody against the show: nobody's win over the rest. */ together?: boolean; lost?: boolean; place: number | null; how?: string | null }): string {
  if (f.lost) return `${f.name} lost`;
  if (f.together && f.won) return `Won ${f.name} together`;
  if (!f.won) return f.place ? `${f.tied ? "Tied " : ""}${nth(f.place)} in ${f.name}` : f.name;
  if (f.tied) return `Tied 1st in ${f.name}`;
  const how = f.how ?? "won";
  if (how === "won · last one standing") return `Won ${f.name}, last one standing`;
  const by = /^won((?: by| with) .+)?$/.exec(how);
  return by ? `Won ${f.name}${by[1] ?? ""}` : `${how.replace(/^./, (c) => c.toUpperCase())} in ${f.name}`;
}

/**
 * Which marks the last episode's winners wear on the roster, and which are said in words beside the group's name instead: one most of a group
 * would wear ("Immune", 11 of 13) sorts nobody, and one too long for a face ("Block Buster") is never cut to fit ("Reward challenge" is "Reward" there,
 * and whole in a heading). Immunity leads for someone who won both (the box score has the other). `called` is the name the season uses for someone
 * ("Kilby").
 */
export function rosterMarks(won: { label: string; names: string[] }[], groups: { name: string; people: string[] }[], called: (name: string) => string = (n) => n): { marks: Map<string, { label: string; tone: "good" | "quiet" }>; said: Map<string, string> } {
  const immune = (l: string) => /immunity/i.test(l);
  const marks = new Map<string, { label: string; tone: "good" | "quiet" }>();
  const said = new Map<string, string>();
  const order = [...won].sort((a, b) => Number(immune(b.label)) - Number(immune(a.label)));
  for (const g of groups) {
    const lines: string[] = [];
    for (const w of order) {
      const mark = immune(w.label) ? "Immune" : partMark(w.label);
      const here = g.people.filter((n) => w.names.includes(n));
      if (here.length >= 4 && here.length * 2 > g.people.length) {
        lines.push(`${immune(w.label) ? "Immune" : w.label}, ${here.length === g.people.length ? "all of them" : `all but ${g.people.length - here.length}`}`);
      } else if (!mark) {
        if (here.length) lines.push(`${someNamed(here.map(called))} ${didWin(w.label)}`);
      } else {
        for (const n of here) if (!marks.has(n)) marks.set(n, { label: mark, tone: immune(w.label) ? "good" : "quiet" });
      }
    }
    if (lines.length) said.set(g.name, lines.join(" · "));
  }
  return { marks, said };
}

/** "14th". */
export function nth(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

/**
 * The game whose cast Tonight's roster is: the one furthest along, never an archived one while another's on (it stands still, so whoever's
 * left since is still in it), then the longest list (every game's is the season's whole; a game over a span's may not be).
 */
export function castGame<T extends { archived?: boolean; through?: number; cast?: unknown[] }>(play: T[] | null | undefined): T | undefined {
  const size = (g: T) => g.cast?.length ?? 0;
  return (play ?? []).filter(size).sort((a, b) => Number(!!a.archived) - Number(!!b.archived) || (b.through ?? 0) - (a.through ?? 0) || size(b) - size(a))[0];
}

// ---------- the season strip's boxes ----------

/** Several who left on one night, in the order the episode's own words name them ("Kristin and Kilby"), so every screen and every
 *  viewer says them the same way (a shared vote's places can differ between reads); anyone unnamed after, by place. */
export function mentionOrder<T extends { name: string; place?: number | null }>(outs: T[], words: string, called: (name: string) => string = shownAs): T[] {
  const at = (c: T) => {
    // By what the show calls them ("CT went home"), else by any word of their name.
    const own = words.indexOf(called(c.name));
    const hits = own >= 0 ? [own] : plainName(c.name).split(" ").map((w) => words.indexOf(w)).filter((i) => i >= 0);
    return hits.length ? Math.min(...hits) : Infinity;
  };
  return outs.slice().sort((a, b) => at(a) - at(b) || (b.place ?? 0) - (a.place ?? 0));
}

// Words a short form never ends on ("Was promoted or" → "Was promoted"; "Got into" what?).
const LOOSE = /^(or|and|a|an|the|to|of|was|is|be|on|in|at|with|for|by|from|into|onto|as|off|their|them|themself|themselves|involved)$/i;

/** A moment whose short name leans on its twist's ("Got one": moment-mark.ts leans) says nothing on a box: what was got, by its last word ("Got
 *  a Hidden Immunity Idol": "Got an Idol"). */
export function saysWhat(label: string): string {
  const m = /^(.+?) an? (?:.*\s)?(\S+)$/.exec(label.trim().split(/ or /)[0]);
  return m ? `${m[1]} ${/^[aeiou]/i.test(m[2]) ? "an" : "a"} ${m[2]}` : label;
}

/** A box's moment line (fix 3: the box is two lines at most, the name and this): the whole of it where its one line holds it (a box is 84 px of type,
 *  about 16 letters), else as much as reads whole, stopped where a new part of the sentence begins ("Received praise", before "from a charter
 *  guest"), never in the middle of one ("Received a guest", of "a guest complaint"), never an ellipsis, and nothing where only its first word would
 *  fit ("Accompanied" whom?). The box's label keeps the moment whole. */
export function boxMoment(said: string, fit = 16): string | null {
  const words = said.trim().split(/\s+/);
  for (let n = words.length; n > 0; n--) {
    const kept = words.slice(0, n).join(" ");
    if (n === words.length ? kept.length <= fit || n === 1 : n > 1 && kept.length <= fit && JOINS.test(words[n]) && !LOOSE.test(words[n - 1])) return kept;
  }
  return null;
}

/** The names on a box's plate, a line each entry: two share a line where they fit ("Kristin & Kilby"), else stand on two ("Alexis &" /
 *  "Linnea"), so neither is cut; two pairs, whose names have an "&" of their own, stand on two with nothing between them. A box is 84 px of type, and letters differ too much to count them (those two are 15 letters each):
 *  each letter's width at the plate's 13 px, near enough. */
export function plateLines(names: string[], fit = 90): string[] {
  const one = names.join(" & ");
  const wide = [...one].reduce((w, c) => w + (/[iljtfrI' ]/.test(c) ? 4 : /[mwMW@]/.test(c) ? 11 : /[A-Z&]/.test(c) ? 9 : 7), 0);
  if (names.length > 1 && names.some((n) => n.includes("&"))) return names;
  return names.length < 2 || wide <= fit ? [one] : [`${names[0]} &`, ...names.slice(1)];
}

/** Words that begin a new part of a sentence: a line can stop before one, and never on one. */
const JOINS = /^(and|or|but|while|as|when|who|that|which|where|because|then|so|on|from|to|at|in|with|for|by|of|during|after|before|into|onto|over|about|against|aboard|amid|among|around|between|through|under|until|without)$/i;
/** How many lines of `fit` letters these words take, whole words only. */
const linesOf = (words: string[], fit: number) => {
  let [n, on] = [1, 0];
  for (const w of words) {
    if (on && on + 1 + w.length > fit) [n, on] = [n + 1, 0];
    on += (on ? 1 : 0) + w.length;
  }
  return n;
};

/** A write-up's own words on a box, whoever it's about picked out of them. */
export type BoxWords = { before: string; said: string; after: string };
/**
 * What a box says of the person its episode's write-up is about (recap-text.ts writtenAbout), in the write-up's own words: the part of the
 * line that names them ("Matt got a pass", of "The yacht hit the dock, Matt got a pass"), as much of it as three short lines hold, stopped
 * where it reads whole ("Matt celebrated becoming bosun", before "by drinking heavily"), never an ellipsis. Null when what fits doesn't
 * name them: then the line isn't about them.
 */
export function boxWords(line: string, { at, said }: { at: number; said: string }, fit = 16, lines = 3): BoxWords | null {
  const opens = [...line.slice(0, at).matchAll(/[,;:.!?–—]["”’]?\s+(?:(?:and|but|so|then|while|as)\s+)?/gi)].at(-1);
  const start = opens ? opens.index + opens[0].length : 0;
  let end = line.length;
  for (const m of line.slice(at + said.length).matchAll(/[,;:.!?–—](?=\s|$)/g)) {
    const stop = at + said.length + m.index;
    // (A list of people runs on: "Kristin, Kilby and Jenna were voted out".)
    if (!/\s\p{Ll}/u.test(line.slice(at + said.length, stop)) && /^,\s+\p{Lu}/u.test(line.slice(stop))) continue;
    end = stop;
    break;
  }
  const words = line.slice(start, end).trim().split(/\s+/);
  let n = words.length;
  if (linesOf(words, fit) > lines) {
    const fits = words.map((_, i) => i + 1).filter((k) => linesOf(words.slice(0, k), fit) <= lines && !LOOSE.test(words[k - 1]) && !JOINS.test(words[k - 1]) && !/['’]s$/i.test(words[k - 1]));
    n = fits.filter((k) => k > 1 && JOINS.test(words[k])).at(-1) ?? fits.filter((k) => k > 2).at(-1) ?? 0;
  }
  const text = words.slice(0, n).join(" ");
  const from = at - start;
  if (n < 2 || text.slice(from, from + said.length) !== said) return null;
  return { before: text.slice(0, from).replace(/^./, (c) => c.toUpperCase()), said, after: text.slice(from + said.length) };
}

/** An episode's title as something to set on its box: null for none, or one that only says there isn't one yet. */
export const boxTitle = (title: string | null | undefined): string | null => (title?.trim() && !/^(tba|tbd|to be announced|(episode|ep\.?|part|week) ?#?\d+)$/i.test(title.trim()) ? title.trim() : null);

/** The size a title takes on a box (px, condensed caps): the largest whose longest word fits its width, and whose lines its height. */
export function titlePx(title: string, wide = 84, high = 78): number {
  const words = title.split(/\s+/);
  for (const px of [26, 23, 20, 18, 16, 14]) {
    const fit = Math.floor(wide / (px * 0.5));
    if (words.every((w) => w.length <= fit) && linesOf(words, fit) * px <= high) return px;
  }
  return 13;
}

export type BoxPerson = { id: string; name: string; place?: number | null; knocked?: boolean; method?: string | null; finish?: Finish | null };
/** `quiet`: nobody left, on a show where people do: said small on whatever the box shows. */
export type StripBox = { label: string; quiet?: boolean } & (
  | { kind: "winner"; winners: BoxPerson[] }
  | { kind: "out"; outs: BoxPerson[]; plate: string[] | null }
  | { kind: "standout"; name: string; moment: string | null }
  | { kind: "about"; name: string; words: BoxWords }
  | { kind: "title"; title: string }
);
/** What else a seen episode has for its box: who its write-up is about, its title, and whether people usually leave this show. */
export type BoxNight = { about?: { name: string; words: BoxWords } | null; title?: string | null; leaves?: boolean; /** A story: said by its name first. */ story?: boolean };

/**
 * What a seen episode's box says (spec.md, the season strip), the first of these there is, so it always has something of that night (the
 * user, 2026-12-22: "some weird timeline tiles", two grey ones): who won the finale, everybody who shares it; who left (one face, two side by side, three or more
 * as a count over their faces), in the episode's own order; a story's, its title; the episode's standout and their moment; who its write-up is about, in its
 * words; its title. `called` is the name the season uses for someone ("Kilby"). That nobody left is said with it, small, only where the
 * results say so and people usually do leave (`left` null: no results say who left).
 */
export function stripBox(n: number, left: BoxPerson[] | null, words: string, standout: { name: string; moment: string | null; momentLong?: string | null } | null, called: (name: string) => string, night: BoxNight = {}): StripBox {
  const out = left ?? [];
  const winners = out.filter((o) => finishedAs({ knocked: !!o.knocked, place: o.place ?? null, finish: o.finish }) === "won");
  if (winners.length) return { kind: "winner", winners, label: `Episode ${n}: the finale, ${someNamed(winners.map((o) => o.name))} won` };
  const outs = mentionOrder(out.filter((o) => o.knocked), words, called);
  if (outs.length) {
    const plate = outs.length <= 2 ? plateLines(outs.map((o) => called(o.name))) : null;
    return { kind: "out", outs, plate, label: `Episode ${n}: ${outs.map((o) => `${o.name}, ${!o.method || /^other$/i.test(o.method) ? "went home" : o.method}`).join("; ")}` };
  }
  // (Somebody there when a season nobody wins ended is in the results, and nobody left.)
  const quiet = !!left && !out.length && !!night.leaves;
  const said = `Episode ${n}: ${quiet ? "nobody left; " : ""}`;
  const title = boxTitle(night.title);
  const moment = standout?.moment ? boxMoment(standout.moment) : null;
  // A story's episode is its name, else what its write-up says happened; never whoever did most in it (the user, 2026-12-26, of Harry Potter's
  // first, "Harry, Met creature": "That def did not happen").
  if (night.story && title) return { kind: "title", title, quiet, label: `${said}“${title}”` };
  if (night.story && night.about) standout = null;
  // (A standout whose moment a box can't say is only a name: the write-up's own person, in its words, says more of the night.)
  if (standout && (moment || !night.about)) {
    const long = standout.momentLong ?? standout.moment;
    return { kind: "standout", name: called(standout.name), moment, quiet, label: `${said}${standout.name} stood out${long ? `, ${long}` : ""}` };
  }
  if (night.about) return { kind: "about", ...night.about, quiet, label: `${said}${night.about.words.before}${night.about.words.said}${night.about.words.after}` };
  return { kind: "title", title: title ?? `Episode ${n}`, quiet, label: title ? `${said}“${title}”` : `Episode ${n}${quiet ? ": nobody left" : ", watched"}` };
}

/** Whether people usually leave this show, by what you've seen of it: in at least half the episodes whose results say (one deckhand sent
 *  home in ten doesn't make "nobody left" news the other nine: Below Deck). */
export function usuallyLeave(seen: { out?: unknown[] | null }[]): boolean {
  const told = seen.filter((e) => e.out);
  return told.length > 0 && told.filter((e) => e.out!.length).length * 2 >= told.length;
}

// ---------- the couch in words ----------

/** `now`: the episode they're watching along this minute. */
export type CouchMark = { id: string; name: string; seen: number; now?: number | null };


/**
 * The couch under the strip (PFD R4: once as a picture, once in words): one sentence for those level with you ("Riley, Jordan and
 * Casey are with you on 8"), then a line for each episode someone else is on, furthest behind first ("Sam · Ep 6 · 2 behind"; four
 * ahead on 8 share one line, never four), whoever's watching one this minute before them all ("Riley · watching Ep 9 now"), then how
 * many play here without sharing their place ("2 not sharing"). `others` excludes you; `name` gives the name to show.
 */
export function couchWords(others: CouchMark[], mine: number, { complete = false, quiet = 0, night = false, aired = true, name = (n: string) => n.split(" ")[0] }: { complete?: boolean; quiet?: number; /** An award show: it's one night, seen or not. */ night?: boolean; /** Something has aired: before a season's first night, nobody could have started. */ aired?: boolean; name?: (n: string) => string } = {}): { together: string | null; elsewhere: { ids: string[]; name: string; line: string; live?: boolean }[]; quiet: string | null } {
  const watching = others.filter((p) => p.now != null);
  const still = others.filter((p) => p.now == null);
  const level = still.filter((p) => p.seen === mine);
  const many = level.length > 1;
  // Three are named, then two and how many more; all of a couch past three is everyone (people-named.ts).
  const all = level.length > 3 && level.length === others.length && !quiet;
  const names = someNamed(level.map((p) => name(p.name)));
  const together = !level.length
    ? null
    : !mine && !aired
      ? `Watching with ${all ? "everyone here" : names}`
      : night
      ? mine ? (all ? "Everyone has seen it" : `${names} ${many ? "have" : "has"} seen it too`) : all ? "Nobody has seen it yet" : `${names} ${many ? "haven’t" : "hasn’t"} seen it either`
      : !mine
      ? all ? "Nobody has started yet" : `${names} ${many ? "haven’t" : "hasn’t"} started either`
      : complete
        ? all ? "Everyone has seen the finale" : `${names} ${many ? "have" : "has"} seen the finale too`
        : all ? `Everyone is with you on ${mine}` : `${names} ${many ? "are" : "is"} with you on ${mine}`;
  const live = [...new Set(watching.map((p) => p.now!))].sort((a, b) => a - b).map((ep) => {
    const on = watching.filter((p) => p.now === ep);
    return { ids: on.map((p) => p.id), name: someNamed(on.map((p) => name(p.name))), line: night ? nightWords(ep, true) : `watching Ep ${ep} now`, live: true };
  });
  const eps = [...new Set(still.filter((p) => p.seen !== mine).map((p) => p.seen))].sort((a, b) => a - b);
  const elsewhere: { ids: string[]; name: string; line: string; live?: boolean }[] = eps.map((seen) => {
    const on = still.filter((p) => p.seen === seen);
    const gap = Math.abs(seen - mine);
    return { ids: on.map((p) => p.id), name: someNamed(on.map((p) => name(p.name))), line: night ? (!seen && on.length > 1 ? "Haven’t seen it" : nightWords(seen)) : `${seen ? `Ep ${seen}` : "Not started"} · ${gap} ${seen < mine ? "behind" : "ahead"}` };
  });
  // A line a place, three at most (l7-p18-twelve-shape.md T11): whoever's watching now, then the nearest to you; the rest are one line, so
  // the move that's due under them stays in the first view whatever the couch looks like.
  const LINES = 3;
  const kept = new Set(eps.slice().sort((a, b) => Math.abs(a - mine) - Math.abs(b - mine) || b - a).slice(0, Math.max(0, LINES - live.length)));
  const rest = live.length + eps.length > LINES ? eps.filter((e) => !kept.has(e)) : [];
  const far = still.filter((p) => rest.includes(p.seen)).length;
  const where = !far ? null : rest.every((e) => e < mine) ? "further back" : rest.every((e) => e > mine) ? "further along" : "elsewhere";
  return {
    together,
    elsewhere: [...live.slice(0, LINES), ...elsewhere.filter((_, i) => !rest.includes(eps[i]))],
    quiet: [far ? `${far} ${where === "elsewhere" ? "" : "more "}${where}` : null, quiet > 0 ? `${quiet} not sharing` : null].filter(Boolean).join(" · ") || null,
  };
}

/**
 * A recap card's write-up (body-shape.md, 3; today's WriteUp's rules, tonight.tsx): the episode's summary only where it names someone
 * who left (another episode's write-up never sits under them; nobody left: any), the episode's own sentence only where it agrees with
 * it (names someone who left, its vote count the summary's), in sentence case, and never the caps headline said twice (nor only who left
 * and how, which the caps and the row under it have: `short`, what they're called). Vote counts keep their dashes whole. Nothing to show: both null, and the card leaves nothing in their place (or the ask for one).
 */
export function writeUpOf(e: { summary?: string | null; headline?: string | null }, out: string[], caps: string, short: string[] = []): { sentence: string | null; summary: string | null } {
  const summary = e.summary && namesAnyone(e.summary, out) ? e.summary : null;
  const sentence = summary && e.headline && e.headline !== caps && headlineAgrees(e.headline, summary, out) && !onlyWhoLeft(e.headline, [...out, ...short]) ? keepCounts(sentenceCase(e.headline, summary, [...out, ...short])) : null;
  return { sentence, summary: summary ? keepCounts(summary) : null };
}

/** One answered trivia question as the plate reads it back: the right answer with its face, yours ("you said X"; null: skipped or
 *  right), and who on the couch got it (never anyone's wrong answer). */
export interface Answered {
  id: string;
  lead: string;
  what: string | null;
  answer: { label: string; photo: string | null };
  right: boolean;
  yours: string | null;
  skipped: boolean;
  got: string[];
}

type Option = { key: string; label: string; photo?: string | null };
type Round = {
  questions: { id: string; lead: string; what: string | null; answer: string; options: Option[] }[];
  played: { answers: Record<string, string> } | null;
  couch: { userId: string; right?: string[] }[];
  last: { questions: { id: string; lead: string; what: string | null; answer: { label: string; photo: string | null }; yours: string | null; right: boolean; couch: string[] }[] } | null;
};

/**
 * The trivia plate's answers (body-shape.md, 5; EpisodeExtras' trivia folded in): this week's, once you've played it, and the round
 * before, leaving out what this week asked again (a season airing can ask who left first each week: the same question twice reads as
 * one quiz shown twice).
 */
export function triviaAnswers(t: Round): { week: Answered[] | null; last: Answered[] } {
  const week = t.played
    ? t.questions.map((q) => {
        const yours = t.played!.answers[q.id];
        const right = yours === q.answer;
        const answer = q.options.find((o) => o.key === q.answer);
        return {
          id: q.id,
          lead: q.lead,
          what: q.what,
          answer: { label: answer?.label ?? q.answer, photo: answer?.photo ?? null },
          right,
          yours: right || yours == null ? null : (q.options.find((o) => o.key === yours)?.label ?? yours),
          skipped: yours == null,
          got: t.couch.filter((p) => p.right?.includes(q.id)).map((p) => p.userId),
        };
      })
    : null;
  const last = (t.last?.questions ?? [])
    .filter((q) => !(week && t.questions.some((x) => x.id === q.id)))
    .map((q) => ({ id: q.id, lead: q.lead, what: q.what, answer: q.answer, right: q.right, yours: q.right ? null : q.yours, skipped: !q.right && !q.yours, got: q.couch }));
  return { week, last };
}
