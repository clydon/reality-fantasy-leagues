// How far people get (docs/PLAN-lobbies.md; the user, 2026-12-28: "we need to make sure we log people's progress so we have data on if they drop off during the setup"): every step there is, the paths they make,
// and what a count of them says. Pure: step.ts is what a page calls, server/steps.ts keeps the counts, new/desk/stops.tsx draws them, tests/steps.test.js checks.
//
// It's visits that are counted, by a number that's nobody's. Never a name, an account, an address, a page's query, or what anybody picked.

export const STEP_IDS = [
  // A public lobby, and a watch along by itself. Whoever only watches never picks: that isn't stopping.
  "lobby.front", "lobby.show", "lobby.open", "lobby.join", "lobby.pick", "lobby.start", "lobby.finish", "lobby.keep", "lobby.next", "lobby.more",
  // One of their own, on the phone of whoever made it and no other.
  "private.make", "private.send", "private.came", "private.start", "private.finish",
  // (Who came back another day is read from the accounts themselves: server/steps.ts.)
  "account.see", "account.password", "account.google",
  // Loading a show, or one episode of it, with their own ChatGPT: how it works, who's in it, the episode.
  "load.offer", "load.begin",
  "load.rules.open", "load.rules.back", "load.rules.good",
  "load.cast.open", "load.cast.back", "load.cast.good",
  "load.episode.open", "load.episode.back", "load.episode.good",
  "load.bad.unreadable", "load.bad.other", "load.bad.part", "load.bad.old",
  "load.done", "load.everybody",
] as const;
export type StepId = (typeof STEP_IDS)[number];
const KNOWN: ReadonlySet<string> = new Set(STEP_IDS);
export const isStep = (x: unknown): x is StepId => typeof x === "string" && KNOWN.has(x);

export const PATHS = ["lobby", "private", "account", "load"] as const;
export type PathId = (typeof PATHS)[number];
export const isPath = (x: unknown): x is PathId => (PATHS as readonly unknown[]).includes(x);
export const SPANS = [1, 7, 30] as const;
export type Span = (typeof SPANS)[number];

type Part = [said: string, of: StepId[]];
interface RowSpec {
  key: string;
  said: string;
  /** Any of these is getting there. */
  of: StepId[];
  /** "22 joined". */
  did: string;
  /** "Most people stop at the picks": where somebody is who got this far and no further. "" where that isn't stopping. */
  stop: string;
  /** Of those who got there, how: said under it. */
  parts?: Part[];
  /** What went wrong here, said under it. */
  wrong?: Part[];
  /** The end's behind them, or what's next is somebody else's to do: never where "most people stop". */
  extra?: boolean;
  /** Still choosing: whoever goes and makes a private one, an account or a show from here hasn't stopped. */
  choosing?: boolean;
  /** It's about no show, so it isn't in one show's path. */
  noShow?: boolean;
}

const loads = (what: string): StepId[] => ["rules", "cast", "episode"].map((k) => `load.${k}.${what}` as StepId);
const loadParts = (what: string): Part[] => loads(what).map((id, i) => [["how it works", "who’s in it", "the episode"][i], [id]]);

export const PATH: Record<PathId, { name: string; rows: RowSpec[] }> = {
  lobby: {
    name: "Public lobby",
    rows: [
      { key: "front", said: "Saw the front page", of: ["lobby.front"], did: "saw it", stop: "stop at the front page", choosing: true, noShow: true },
      { key: "show", said: "Opened a show or a game", of: ["lobby.show"], did: "opened one", stop: "stop at a show’s lobbies", choosing: true },
      { key: "open", said: "Opened a lobby", of: ["lobby.open"], did: "opened a lobby", stop: "stop at Join", choosing: true },
      { key: "join", said: "Joined", of: ["lobby.join"], did: "joined", stop: "stop at the picks" },
      { key: "pick", said: "Picked", of: ["lobby.pick"], did: "picked", stop: "stop before they start" },
      { key: "start", said: "Started", of: ["lobby.start"], did: "started", stop: "leave partway through" },
      { key: "finish", said: "Finished", of: ["lobby.finish"], did: "finished", stop: "", extra: true },
      {
        key: "after", said: "Wanted more", of: ["lobby.keep", "lobby.next", "lobby.more"], did: "wanted more", stop: "", extra: true,
        parts: [["kept their score", ["lobby.keep"]], ["went on to the next", ["lobby.next"]], ["asked for another game", ["lobby.more"]]],
      },
    ],
  },
  private: {
    name: "Private lobby",
    rows: [
      { key: "make", said: "Made one", of: ["private.make"], did: "made one", stop: "stop at sending the link" },
      { key: "send", said: "Sent the link", of: ["private.send"], did: "sent the link", stop: "stop waiting for a friend" },
      { key: "came", said: "A friend came in", of: ["private.came"], did: "had a friend come in", stop: "stop before they start" },
      { key: "start", said: "Started", of: ["private.start"], did: "started", stop: "leave partway through" },
      { key: "finish", said: "Finished", of: ["private.finish"], did: "finished", stop: "", extra: true },
    ],
  },
  account: {
    name: "New account",
    rows: [
      { key: "see", said: "Saw the page", of: ["account.see"], did: "saw the page", stop: "stop at making an account" },
      { key: "made", said: "Made an account", of: ["account.password", "account.google"], did: "made one", stop: "", extra: true, parts: [["with a password", ["account.password"]], ["with Google", ["account.google"]]] },
    ],
  },
  load: {
    name: "Loading a show",
    rows: [
      { key: "offer", said: "Offered it", of: ["load.offer"], did: "were offered it", stop: "stop at the offer" },
      { key: "begin", said: "Began", of: ["load.begin"], did: "began", stop: "stop before ChatGPT" },
      { key: "gpt", said: "Opened ChatGPT", of: loads("open"), did: "opened ChatGPT", stop: "stop in ChatGPT", parts: loadParts("open") },
      {
        key: "back", said: "Came back with a link", of: loads("back"), did: "came back with a link", stop: "stop at a link that wasn’t good", parts: loadParts("back"),
        wrong: [["couldn’t be read", ["load.bad.unreadable"]], ["for something else", ["load.bad.other"]], ["with only part of it", ["load.bad.part"]], ["too old", ["load.bad.old"]]],
      },
      { key: "good", said: "The link was good", of: loads("good"), did: "had a good link", stop: "stop between one link and the next", parts: loadParts("good") },
      { key: "done", said: "Loaded", of: ["load.done"], did: "loaded it", stop: "", extra: true },
      { key: "everybody", said: "Opened it for everybody", of: ["load.everybody"], did: "opened it for everybody", stop: "", extra: true },
    ],
  },
};

/** Visits alike in how far they got: which steps, on what, signed in or not. `steps`: about the show that's asked for, where one is; `all`: any at all. */
export interface Alike {
  steps: string[];
  all: string[];
  phone: boolean;
  member: boolean;
  n: number;
}
export interface Told {
  said: string;
  n: number;
}
export interface StopRow {
  key: string;
  said: string;
  n: number;
  /** The row before it: how many got there, and how many of those got here. Null for the first. */
  before: { n: number; on: number } | null;
  /** Not from the row before it: from one further back (a watch along's never picked), or straight in, by a link or on another day. */
  skipped: number;
  straight: number;
  /** Got here and no further, and didn't go another way. */
  stopped: number;
  /** Made a private lobby, an account or a show from here instead. */
  elsewhere: number;
  parts: Told[];
  wrong: Told[];
}
export interface Stops {
  /** Visits with any of this path in them. */
  people: number;
  phone: number;
  member: number;
  rows: StopRow[];
  /** The place most of them stop, as it's said; null where nobody does, or there are too few to say. */
  worst: { key: string; title: string; line: string } | null;
}
/** Fewer than this says nothing about anybody. */
export const FEWEST = 10;

const OTHER_WAYS: StepId[] = ["private.make", "load.begin", "account.password", "account.google"];

export function stopsOf(path: PathId, visits: Alike[], { show = false }: { /** One show's alone. */ show?: boolean } = {}): Stops {
  const rows = PATH[path].rows.filter((r) => !(show && r.noShow));
  const got = visits.map((v) => ({ ...v, at: rows.map((r) => r.of.some((id) => v.steps.includes(id))) })).filter((v) => v.at.some(Boolean));
  type Got = (typeof got)[number];
  const sum = (test: (v: Got) => boolean) => got.reduce((a, v) => a + (test(v) ? v.n : 0), 0);
  const tell = (parts: Part[] = []): Told[] => parts.map(([said, of]) => ({ said, n: sum((v) => of.some((id) => v.steps.includes(id))) })).filter((p) => p.n);
  const endsAt = (v: Got, i: number) => v.at.lastIndexOf(true) === i;
  const away = (v: Got, i: number) => !!rows[i].choosing && OTHER_WAYS.some((id) => v.all.includes(id));
  const out: StopRow[] = rows.map((r, i) => ({
    key: r.key,
    said: r.said,
    n: sum((v) => v.at[i]),
    before: i ? { n: sum((v) => v.at[i - 1]), on: sum((v) => v.at[i - 1] && v.at[i]) } : null,
    skipped: i ? sum((v) => v.at[i] && !v.at[i - 1] && v.at.indexOf(true) < i) : 0,
    straight: i ? sum((v) => v.at.indexOf(true) === i) : 0,
    stopped: r.stop ? sum((v) => endsAt(v, i) && !away(v, i)) : 0,
    elsewhere: r.choosing ? sum((v) => endsAt(v, i) && away(v, i)) : 0,
    parts: tell(r.parts),
    wrong: tell(r.wrong),
  }));
  const people = sum(() => true);
  let worst: Stops["worst"] = null;
  const i = out.reduce((a, r, k) => (r.stopped > out[a].stopped ? k : a), 0);
  if (people >= FEWEST && out[i].stopped) {
    const top = out[i];
    const most = top.stopped * 2 > out.reduce((a, r) => a + r.stopped, 0);
    // On is anywhere past here: somebody only watching along never picks, and hasn't stopped at the picks. Where everybody who went on took the very next step, it's said by its name.
    const on = top.n - top.stopped - top.elsewhere;
    const next = out[i + 1]?.before?.on === on ? rows[i + 1].did : "went on";
    worst = { key: top.key, title: most ? `Most people ${rows[i].stop}` : `More people ${rows[i].stop} than anywhere else`, line: `${top.n} ${rows[i].did}, ${on || "nobody"} ${next}` };
  }
  return { people, phone: sum((v) => v.phone), member: sum((v) => v.member), rows: out, worst };
}

/** What the desk's page asks for (GET /api/desk/people/stops). */
export interface DeskStops extends Stops {
  path: PathId;
  days: Span;
  show: string | null;
  shows: { id: string; name: string; n: number }[];
  /** Accounts made in those days and before today, and how many of them have been here on a later day. The new account path's alone. */
  back: { made: number; back: number } | null;
}
