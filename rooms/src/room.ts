// One room: who's in it, when each answer arrived, and what the host has set (docs/PLAN-guests.md, "How it runs", "Who's here", "Taking someone
// out"). A clock and a notebook. It never reads a play, never says who had a question right, and never keeps a score: every phone works those out
// from the same list. Pure but for what it's handed: the time, whoever's connected, somewhere to send. worker.ts gives it Cloudflare's; the
// tests and the pretend phones (scripts/dev-test/check-rooms.js) give it theirs.
//
// Whatever it's told changes `s`, notes what changed, and `flush` hands that round in one go. Nothing here waits: what's due later is `nextAt`,
// and whoever runs it calls `tick` then.
import { alike, nameOf, pieced, textOf, works } from "./filter";
import type { Meant } from "./meaning";
import { QUICK, tappedOf } from "./night";
import { climb, off, topOf } from "./piles";
import { dealtBeside, dealtFace, partsOf, shape } from "../../src/lib/faces";
import { colourName, colourOf, isPaletteColour, SPREAD } from "../../src/lib/people";
import { IN_TIME_MS, inOrder, movedUp } from "../../src/lib/sports/ask-line";
import {
  ASK_MS, ASKS, BEHIND_MAX, BET, changed, CLOSED, COUNT_MS, CROWD, enoughOf, FULL, HALF, JUST_MS, LATE_MS, LOBBY, needsOf, OFF_WHY, QUIZ, reportsOf, RUN, SEATS, STREAM, TALKING, TROUBLE, SAME_BREAK_MS, SAY_EVERY_MS, SETTLED_MS, UNDO_MS, runOf,
  ALONG, FANS, type Along, type Area, type Asker, type Askers, type Body, type Call, type Door, type Fan, type Found, type GameOn, type In, type Line, type Meta, type No, type Note, type Out, type Picked, type Picks, type Quiz, type Reddit, type Round, type Vote, type Want, type Wanted, type Who, type FoundOpen, type Yours,
} from "./protocol";

/** An answer on its way as a question shuts still counts; phones stop asking for one at `closes` itself. */
const GRACE_MS = 500;
/** The answers are read before the plays go on (played back). */
const READ_MS = 3_400;
/** A question only one phone has named opens by itself after this. */
const LONE_MS = 6_000;
/** And in a public lobby, where it takes a second one, it's forgotten after this. */
const NAMED_MS = 20_000;
const STAND_IN_MS = 3 * 60_000;
const VOTE_MS = 60_000;
const VOTE_EVERY_MS = 10 * 60_000;
const BEEN_IN_MS = 5 * 60_000;
const CLIMB_EVERY_MS = 2_000;
const REST_MS = 30_000;
/** How long whose a place was is known after it's run out. */
const PLACE_MS = 15 * 60_000;
/** What one person can send in a night, of all of it and of typing. `asks`: how many questions they can ask for, the ones they changed their mind about among them (there are eleven turns or so in a game);
 *  and in a public room, how many their connection can. */
export const MOST = { all: 400, typed: 120, named: 40, late: 8, halves: 6, worn: 40, renamed: 8, asks: 10, askLine: 40 };
/** Somebody who's gone keeps their place in the line this long: a phone that lost its signal isn't somebody leaving. */
const WANT_MS = 2 * 60_000;
/** Fewer faces than this beside a number would be a name, among strangers. */
const A_FEW = 3;
/** Another round's the same half-time's, this long after the last was called: nobody's television has to get there first. */
const SAME_HALF_MS = 20 * 60_000;
/** From one connection, before the host's asked about the rest. */
const TOGETHER = 4;
const LINES_KEPT = 120;
/** Plays whose reactions are kept: as far back as the talk goes. */
const CHEERED = 40;
/** Emoji remembered for the night's record (night.ts), the newest of them: a hundred people's night has a few hundred. */
const TAPS = 1_500;
const LIVES_MS = { live: 7 * 3_600_000, back: 2.5 * 3_600_000 };
/** Before December 2026 everybody was an animal, and a page from then may still be open on somebody's phone: it sends one, and draws these. */
const ANIMAL = /^[a-z][a-z-]{1,24}$/;
const ANIMALS = ["owl", "fox", "bear", "penguin", "tiger", "panda", "koala", "otter"];

/** Theirs, or the one dealt to somebody a room's had since before there were any. */
const faceOf = (p: { id: string; face?: string }) => p.face ?? dealtFace(p.id);

interface Person extends Who {
  key: string;
  ip: string;
  net?: string;
  behindWas?: number;
  behindAt?: number;
  outBy?: "host" | "vote";
  /** Asked to come back, and what the host said. */
  asked?: boolean;
  no?: boolean;
  /** Came while new people couldn't type. */
  mute?: boolean;
  sent: number;
  typed: number;
  named: number;
  /** Whoever runs the site: their own phone (In.own). Nobody's told. */
  own?: true;
  /** What they're asking for of Reddit, in a private room; absent, none. Nobody else is told. */
  fans?: Want["level"];
  /** Their phone's said to leave them out of what's kept of the night (In.apart), and that's for all of it. Nobody else is told. */
  apart?: true;
  /** How often they've said it's half-time, or asked for another round. */
  halves?: number;
  /** How often they've changed their face in the lobby, and their name. */
  worn?: number;
  renamed?: number;
  saidAt?: number;
  climbedAt?: number;
  gotDownAt?: number;
  /** The last of them anybody heard, and the stretches their connection was down: from then till they were back. */
  heard?: number;
  downs?: [from: number, to: number][];
  lates?: number;
  /** A public lobby's: who the front desk has them as (lobbies.ts), and the talk's own trouble. Nobody's told, themselves least of all. */
  mark?: string;
  strikes?: number;
  quiet?: { t: number; why: "words" | "reports" | "before" | "desk" };
  cheers?: number;
  cheeredAt?: number;
  /** When a question of theirs last came up, and how many they've asked for. */
  turn?: number;
  asks?: number;
}
interface Asking extends Asker {
  key: string;
  ip: string;
  auto?: boolean;
  own?: true;
  fans?: Want["level"];
  v?: number;
}
interface Kept extends Call {
  /** Everyone's answer: told as each comes (Call.yet), and all together as it shuts. */
  ans: Record<string, { a: string; b: number; t: number; late?: number; behind?: number; was?: [a: string, b: number, t: number][] }>;
  /** When it shuts whoever's in. */
  latest: number;
  /** Shut early: everyone was in, so nobody's owed any more time. */
  early?: boolean;
  /** Whose phones say it makes no sense any more. */
  offs?: string[];
  /** Whose question it is, whoever's turn it was first; when each of them last had one before it, in case this is called off; and it isn't the one they picked. */
  asked?: { who: string[]; was: Record<string, number>; swapped?: true };
}
/** One that's waited on: who by, and when each of them asked. */
interface Kind {
  id: string;
  kind: string;
  man?: string;
  by: [who: string, asked: number][];
}
type Run = NonNullable<Meta["run"]> & { tail: number };
export interface RoomState {
  v: 1;
  meta: Omit<Meta, "run" | "mute"> & { opened: number; hostKey: string; run?: Run };
  people: Person[];
  calls: Kept[];
  lines: Line[];
  on: Record<string, string>;
  asks: Asking[];
  /** Taken out: a phone, a name or a connection that needs the host's yes. */
  barred: { key: string; name: string; ip: string | null; who: string }[];
  refused: string[];
  named: { id: string; t: number; first?: boolean; bodies: { h: string; body: Body; by: string[]; /** Which of `wants` it's from. */ want?: string }[] }[];
  /** What people are waiting to ask. */
  wants?: Kind[];
  vote: (Omit<Vote, "you"> & { electors: string[]; ballots: Record<string, boolean> }) | null;
  /** Nobody asked about twice. */
  voted: string[];
  votedAt: number;
  undo: { who: string[]; until: number } | null;
  quiz: (Quiz & { ans: Record<string, [a: 0 | 1, ms: number]>; next: number | null; idle: number }) | null;
  /** Whose phones say it's half-time, and what each would ask (undefined in a room from before there was any). */
  half?: { who: string; ids: string[]; t: number }[] | null;
  n: number;
  /** A public lobby's: seats kept for phones on their way in, and for a while after, whose they were; whose plays say the game's begun; and what each phone would ask, where that isn't what's
   *  being asked. */
  places?: Place[];
  begun?: { who: string; t: number }[];
  finals?: string[];
  deals?: { who: string; ids: string[] }[];
  /** Said, and heard by nobody but whoever said it. */
  unheard?: Line[];
  /** Those of them that are only waiting for somebody to say what they mean (worker.ts `read`). */
  held?: number[];
  reports?: { who: string; by: string; line?: number }[];
  /** Connections that whoever comes on isn't heard from. */
  hushed?: string[];
  /** What everybody's in on, and what the squares' numbers come from, drawn as it begins. */
  picks?: Partial<Record<Along, Record<string, Picked>>>;
  seed?: string;
  /** What Reddit made of the newest plays. */
  reddit?: Record<string, Reddit[]>;
  /** And the fans' own stream. */
  fans?: Reddit[];
  /** A private room's: what the front desk was last told it wants of that. Kept, or a room that's slept would say it again with everything it's sent. */
  hall?: Want;
  /** Reactions, a play each, the newest plays'. */
  cheers?: Record<string, [string, 0 | 1 | 2][]>;
  /** The emoji people have tapped with the game on, for the night's record: the talk only goes so far back. None where nothing's kept (`keeps`). */
  emoji?: { id: number; who: string; x: string; t: number }[];
}
interface Place {
  /** When it was given. */
  t: number;
  mark?: string;
  quiet?: boolean;
  key: string;
  ip: string;
  net?: string;
  /** Came by its letters: it holds more of them. */
  by?: true;
  until: number;
}
export interface Conn {
  id: string;
  /** Which connection it came by, as a number nobody can read back (worker.ts); and the wider part of the net that's in. */
  ip: string;
  net?: string;
  /** A public lobby's: the region and country it came from, for as long as it's open. Told to our own server as they come in, and never to a phone, nor written with the room. */
  area?: Area;
  who: string | null;
  ask?: string;
}
export interface Ports {
  send: (conn: string, text: string) => void;
  close: (conn: string, code: number) => void;
  random: () => number;
}

const whole = (x: unknown, min: number, max: number) => typeof x === "number" && Number.isInteger(x) && x >= min && x <= max;
const said = (x: unknown, max: number): x is string => typeof x === "string" && x.length > 0 && x.length <= max;

export class Room {
  s!: RoomState;
  readonly conns = new Map<string, Conn>();
  /** What's changed since it was last kept, and since it was last handed round. */
  dirty = new Set<keyof RoomState>();
  /** Trouble the front desk hasn't been told of yet. */
  notes: Note[] = [];
  /** People who've just come in, for the first time, that it hasn't been told of either: a phone that's back is who it was, and isn't one. */
  came: { key: string; name: string | null; area?: Area }[] = [];
  /** There's somebody to ask what a line means (meaning.ts), and the lines it hasn't been asked about yet. */
  reads = false;
  toRead: { id: number; text: string }[] = [];
  /** There's a server of ours that reads Reddit (worker.ts: it has the key). */
  fans = false;
  /** How the night was played is kept as it closes (worker.ts KEEP_NIGHTS). */
  keeps = false;
  private nothing = () => ({ who: new Set<string>(), calls: new Set<string>(), yet: new Map<string, Set<string>>(), lines: [] as Line[], unheard: [] as Line[], late: new Set<number>(), gone: [] as Line[], cheers: new Set<string>(), reddit: new Set<string>(), fans: [] as Reddit[], picks: null as Set<string> | null, wants: false, yours: new Set<string>(), meta: false, on: false, vote: false, asks: false, undo: false, quiz: false, ids: false, any: false, now: false });
  private news = this.nothing();
  /** Changed, and not worth writing down by itself: a public lobby's counts, and who's put their phone away. It's kept with whatever's next, and one that's
   *  lost with a sleep costs nobody anything (worker.ts says what a write costs). */
  readonly loose = new Set<keyof RoomState>();
  /** The questions everybody's been given whole. */
  private given = new Set<string>();
  private readonly filter = works();
  private bucket = new Map<string, number[]>();

  constructor(private readonly port: Ports) {}

  /** A public lobby: nobody's room. Whatever a host decides in a friends' one is settled here. */
  static lobby(o: { id: string; game: GameOn; now: number; holds?: number; letters?: string | null }): RoomState {
    const s = Room.fresh({ code: o.id, game: o.game, key: "", now: o.now, holds: o.holds ?? LOBBY.holds });
    return { ...s, meta: { ...s.meta, climb: false, public: true, ...(o.letters && { letters: o.letters }) }, places: [], begun: [], deals: [] };
  }
  static fresh(o: { code: string; game: GameOn; key: string; now: number; holds?: number }): RoomState {
    return {
      v: 1,
      meta: { code: o.code, host: "", keys: null, game: o.game, door: "yes", type: true, climb: true, quiz: true, started: null, ended: null, opened: o.now, hostKey: o.key, ...(o.holds && o.holds !== FULL && { holds: o.holds }) },
      people: [], calls: [], lines: [], on: {}, asks: [], barred: [], refused: [], named: [], vote: null, voted: [], votedAt: 0, undo: null, quiz: null, half: null, n: 0,
    };
  }

  // ---- who's who ----

  private person = (id: string | null | undefined) => this.s.people.find((p) => p.id === id) ?? null;
  private get host() {
    return this.person(this.s.meta.host);
  }
  /** Whoever could answer something now: connected, looking at it, not taken out. */
  private present = () => this.s.people.filter((p) => p.line === "here" && !p.out);
  /** Let the last two go by: only watching, and not waited for again till they've tapped something. */
  private watching(p: Person): boolean {
    return this.missed(p, 2);
  }
  /** The last so many of the questions they were here for, all gone by without them. In a public lobby one that only its maker answered isn't one. */
  private missed(p: Person, n: number): boolean {
    const had = this.s.calls.filter((c) => c.shut && !c.off && c.t >= p.came && (!this.public || this.lines(c.in) > 1)).slice(-n);
    return had.length === n && !this.s.calls.some((c) => c.t >= had[0].t && c.ans[p.id]);
  }
  private inIt = () => this.s.people.filter((p) => (p.line === "here" || p.line === "away" || p.line === "lost") && !p.out);
  /** Two people ever came: the letters aren't used again for a good while. */
  get used() {
    return this.s.people.length > 1;
  }
  get full() {
    return this.inIt().length >= (this.s.meta.holds ?? FULL);
  }

  // ---- Reddit, in a private room ----

  /** What Reddit makes of a play is for a game that's on: everybody's in a public lobby, and in a private room whoever asks. */
  private get hears() {
    return this.public || this.s.meta.game.mode === "live";
  }
  private asking(p: Person, x: unknown) {
    if (x === 1 || x === 2 || x === 3) p.fans = x;
    else delete p.fans;
  }
  /** What this room wants of Reddit, by whoever in it wants the most, and how long that's good for; null with nobody in it who does, or no game going. */
  wants(now: number): Want | null {
    const { meta, people } = this.s;
    if (this.public || !this.hears || meta.started == null || meta.ended) return null;
    let [level, until]: [Fan, number] = [0, 0];
    for (const p of people) {
      if (!p.fans || p.out || p.line === "left") continue;
      const till = p.line === "here" ? now + FANS.stays : p.since + FANS.away;
      if (till > now) [level, until] = [Math.max(level, p.fans) as Fan, Math.max(until, till)];
    }
    return level ? { level, till: until } : null;
  }

  // ---- a public lobby ----

  /** Open to anybody, with no host. */
  get public() {
    return !!this.s.meta.public;
  }
  /** How many connections some people came by. */
  private lines = (who: string[]) => new Set(who.map((id) => this.person(id)?.ip)).size;
  /** Enough of whoever's looking say so, and not from one connection: nobody here knows anybody. Somebody alone in it has only their own word. */
  private agreed(who: string[]): boolean {
    const here = this.present();
    const said = who.filter((id) => ((p) => !!p && !p.out && p.line !== "left")(this.person(id)));
    return said.length >= enoughOf(here.length) && (here.length < 2 || this.lines(said) > 1);
  }
  /** Whoever counts towards a full one: here, or gone so short a while they're likely back, and still playing. */
  private counts = (now: number) => this.near(now).filter((p) => !this.missed(p, LOBBY.idle));
  private near = (now: number) => this.inIt().filter((p) => p.line !== "lost" || now - p.since < LOBBY.gone);
  private kept = (now: number) => (this.s.places ?? []).filter((x) => x.until > now);
  /** Whether there's no place for another: from the page, or by its letters, which it holds twice as many of. */
  private noRoom(now: number, by = false): boolean {
    const kept = this.kept(now).length;
    const times = by ? LOBBY.letters : 1;
    return this.counts(now).length + kept >= (this.s.meta.holds ?? LOBBY.holds) * times || this.near(now).length + kept >= Math.max(LOBBY.most, this.s.meta.holds ?? 0) * times || this.s.people.length >= LOBBY.ever * times;
  }
  /** A seat for a phone that's asked for one, kept while it's on its way: two people at the same second can't both have the last. */
  hold(key: string, from: { ip: string; net?: string; mark?: string; quiet?: boolean }, now: number, letters = false): "yours" | "yes" | "full" | "house" | "wait" {
    if (this.s.people.some((p) => p.key === key)) return "yours";
    const kept = this.kept(now);
    const had = kept.find((x) => x.key === key);
    if (!had) {
      const all = [...this.near(now), ...kept];
      const by = (k: "ip" | "net") => (from[k] ? all.filter((x) => x[k] === from[k]).length : 0);
      // One connection's three, and not three and three again as they leave.
      if (by("ip") >= LOBBY.house || by("net") >= LOBBY.net || this.s.people.filter((p) => p.ip === from.ip).length >= LOBBY.house * 3) return "house";
      if (this.noRoom(now, letters)) return "full";
      // A couch of six are all in within the time it takes to sit down; a script with a hundred names is at it for a while.
      if (by("ip") >= LOBBY.quick && [...kept, ...this.s.people.map((p) => ({ ip: p.ip, t: p.came }))].some((x) => x.ip === from.ip && now - x.t < LOBBY.pace)) return "wait";
    }
    this.s.places = [...(this.s.places ?? []).filter((x) => x.key !== key && now - x.until < PLACE_MS).slice(-LOBBY.ever), { t: now, ...had, key, ip: from.ip, ...(from.net && { net: from.net }), ...(from.mark && { mark: from.mark }), ...(from.quiet && { quiet: true }), ...(letters && { by: true as const }), until: now + LOBBY.hold }];
    // Written down (worker.ts `hold`): one that's lost with a sleep is somebody sent back to ask again, and whether they're silenced is on it.
    this.dirty.add("places");
    return "yes";
  }
  /** Whoever runs the site is in it, so needn't be told who else is; and how many are. */
  get ours(): boolean {
    return this.inIt().some((p) => p.own && p.line !== "lost");
  }
  get inHere(): number {
    return this.inIt().length;
  }
  /** What its letters find; and what the door says of it: how many, a few of their faces, and nobody's name. `near`: with whoever's only watching, who's still there to be told what Reddit makes of a play. */
  look(now: number): Omit<FoundOpen, "code" | "public"> {
    const { game, started, closes, ended } = this.s.meta;
    const { n, faces } = this.shown(now);
    return { game, here: n, faces, full: this.noRoom(now, true), started: started != null, ...((closes || ended) && { over: true as const }) };
  }
  shown(now: number): { n: number; near: number; faces: [string, string][]; full: boolean } {
    const here = this.counts(now);
    return { n: here.length, near: this.near(now).length, faces: here.slice(-6).map((p) => [faceOf(p), p.colour]), full: this.noRoom(now) };
  }
  private enter(c: Conn, m: Extract<In, { k: "join" }>, now: number, look: { name: string; face: string; animal: string; colour: string }, same: (x: string) => boolean) {
    // Only whoever the front desk's given a seat: it knows who's silenced tonight, and how much of the day there is. (Said as full, which any page takes as being to ask for another.) A place
    // that ran out while they thought of a name is still theirs, if there's room.
    const was = this.s.places?.find((x) => x.key === m.key);
    if (!was) return this.no(c, "join", "full", now);
    const may = this.hold(m.key, { ...c, mark: was.mark, quiet: was.quiet }, now, was.by);
    if (may !== "yes") return this.no(c, "join", may === "house" || may === "wait" ? may : "full", now, may === "wait" ? LOBBY.pace : undefined);
    const place = this.s.places!.find((x) => x.key === m.key)!;
    this.s.places = this.s.places!.filter((x) => x !== place);
    // Strangers with one name are two of them: nobody's sent back to think of another.
    let name = look.name;
    for (let i = 2; same(name) && i < 200; i++) name = `${look.name} ${i}`;
    this.touch("places");
    // Silenced tonight, here or in another one: a new name on the same connection is the same person.
    const quiet = place.quiet || this.s.hushed?.includes(c.ip);
    this.admit(c, { ...look, name, key: m.key, ip: c.ip, ...(c.net && { net: c.net }), ...(m.own === true && { own: true as const }), ...pageOf(m), ...(place.mark && { mark: place.mark }), ...(quiet && { quiet: { t: now, why: "before" as const } }) }, now);
  }
  /** This phone's plays say it's begun. */
  private begun(p: Person, now: number) {
    const { meta } = this.s;
    const had = this.s.begun ?? [];
    if (meta.started != null || meta.ended || had.some((x) => x.who === p.id)) return;
    this.s.begun = [...had, { who: p.id, t: now }];
    this.touch("begun");
    this.tick(now);
  }
  /** When it starts, by who's said so: as enough of them have. One person's word is good on its own a while after it was to begin, or one phone that's
   *  asleep would hold up the other's night. */
  private beginsAt(): number | null {
    const { meta, begun } = this.s;
    const said = (begun ?? []).filter((x) => ((p) => !!p && p.line !== "left")(this.person(x.who)));
    if (!said.length || meta.started != null || meta.ended) return null;
    return this.agreed(said.map((x) => x.who)) ? said.at(-1)!.t : Math.max(said[0].t + LOBBY.lone, meta.game.starts + LOBBY.lone);
  }
  /** This phone's plays say it's over: as enough of them do, there's an hour more of the talk. */
  private final(p: Person, now: number) {
    const { meta } = this.s;
    const had = this.s.finals ?? [];
    if (!this.public || meta.started == null || meta.closes || now < meta.game.starts + LOBBY.whole) return;
    this.s.finals = [...had.filter((x) => x !== p.id), p.id];
    this.touch("finals");
    // It shuts it for everybody, so it takes more of them than starting it does.
    if (!this.agreed(this.s.finals) || this.s.finals.filter((id) => this.person(id)?.line === "here").length * 3 < this.present().length) return;
    meta.closes = now + LOBBY.after;
    this.tellMeta();
  }
  /** What a phone would ask before the game. The first there deals it; it's dealt again only where enough of them can't make sense of that. */
  private deal(p: Person, raw: unknown, now: number) {
    const ids = idsOf(raw).slice(0, QUIZ.most);
    const had = this.s.deals ?? [];
    if (this.s.meta.started != null || ids.length < 3 || had.filter((x) => x.who === p.id).length >= 2) return;
    const q = this.s.quiz;
    if (q?.ids.join() === ids.join()) return;
    this.s.deals = [...had, { who: p.id, ids }];
    this.touch("deals");
    if (q && !this.agreed(this.s.deals.filter((x) => x.ids.join() === ids.join()).map((x) => x.who))) return;
    this.quizzed(ids, now);
  }
  found(): Found {
    const h = this.host;
    const { code, game, door, started } = this.s.meta;
    return { code, host: { name: h?.name ?? "", face: h ? faceOf(h) : dealtFace(code), animal: h?.animal ?? "owl", colour: h?.colour ?? SPREAD[0] }, game, here: this.inIt().length, door, full: this.full, started: started != null };
  }

  // ---- what's told ----

  private touch(...parts: (keyof RoomState)[]) {
    for (const p of parts) this.dirty.add(p);
    this.news.any = true;
  }
  /** A number nobody and nothing here has had: kept, or a room that's slept hands out the host's again. */
  private next() {
    this.touch("n");
    return ++this.s.n;
  }
  private tell(p: Person) {
    this.news.who.add(p.id);
    this.touch("people");
  }
  /** Whether they're looking: said to everybody, and in a public lobby not written down for its own sake. */
  private tellLine(p: Person) {
    if (!this.public) return this.tell(p);
    this.news.who.add(p.id);
    this.news.any = true;
    this.loose.add("people");
  }
  /** `by`: whose answer it's about. */
  private tellCall(c: Kept, by?: string) {
    if (by) this.news.yet.set(c.id, (this.news.yet.get(c.id) ?? new Set()).add(by));
    this.news.calls.add(c.id);
    this.touch("calls");
  }
  private tellMeta() {
    this.news.meta = true;
    this.touch("meta");
  }
  private pub = ({ id, name, face, animal, colour, came, late, line, since, behind, out, hush, v }: Person): Who => ({ id, name, face: faceOf({ id, face }), animal, colour, came, ...(late && { late }), line, since, ...(behind && { behind }), ...(out && { out }), ...(hush && { hush }), ...(v && { v }) });
  /** As everybody else has them: whoever isn't heard isn't said to have come, either. */
  private pubTo = (p: Person, to: string | null): Who => ({ ...this.pub(p), ...(p.quiet && p.id !== to && { still: true as const }) });
  /** `only`: whose answers are news, of one that's still open. A hundred in, all of them each time one came would be half a megabyte a question on every phone. */
  private pubCall = ({ id, body, t, closes, latest, shut, off, first, asked, in: who, ans }: Kept, only?: Set<string>): Call => {
    const said = Object.entries(ans).filter(([w]) => shut || !only || only.has(w)).map(([w, x]) => ({ who: w, answer: x.a, bet: x.b, t: x.t, ...(x.late && { late: x.late }), ...(x.behind && { b: x.behind }), ...(x.was && { was: x.was }) }));
    return { id, body, t, closes, whole: latest, ...(shut && { shut }), ...(off && { off }), ...(first && { first }), ...(asked && { by: this.askers(asked.who) }), in: who, ...(shut ? { said } : said.length > 0 && { yet: said }) };
  };
  /** The one that's up, and what everyone said to the last; all of it for somebody who's just come in. `ids`: which they are, too. */
  private pubQuiz(all: boolean, ids = all): Partial<Quiz> | undefined {
    const q = this.s.quiz;
    if (!q) return undefined;
    const { k, t, closes, shut, rest, rounds, at } = q;
    return {
      ...(ids && { ids: q.ids }), k, t, closes, shut, rest: !!rest, in: q.in, said: all ? q.said : shut ? { [k]: q.said[k] } : {},
      ...(this.s.meta.started == null && { until: shut ? q.next : null, go: q.go ?? [] }),
      ...(rounds && { rounds, at: all ? at : at?.[k] ? { [k]: at[k] } : {}, want: !this.round && this.s.half?.length ? { who: this.halves().map((x) => x.who), needs: this.halfNeeds() } : null }),
    };
  }
  private pubMeta(list: boolean): Partial<Meta> {
    const { opened, hostKey, run, ...m } = this.s.meta;
    void opened, void hostKey;
    const { tail, list: all, ...at } = run ?? ({} as Run);
    void tail;
    return { ...m, ...(this.filter ? {} : { mute: true }), ...(this.fans && !this.public && this.hears && { fans: true as const }), ...(m.game.mode === "live" && { asks: true as const }), ...(run && { run: (list ? { ...at, list: all } : at) as Meta["run"] }) };
  }
  /** What a vote looks like to one person: nothing at all to the one it's about, till it's them that's out. */
  private pubVote(to: string): Vote | null {
    const v = this.s.vote;
    if (!v || v.who === to) return null;
    const { electors, ballots, ...rest } = v;
    void ballots;
    return { ...rest, you: electors.includes(to) };
  }
  private say(conn: string, o: Omit<Out, "now">, now: number) {
    this.port.send(conn, JSON.stringify({ now, ...o }));
  }
  private no(conn: Conn, k: In["k"], why: No, now: number, wait?: number) {
    this.say(conn.id, { no: { k, why, ...(wait && { wait }) } }, now);
  }
  /** Everything, for somebody who's just come in or come back. */
  private whole(conn: Conn, now: number) {
    const p = this.person(conn.who)!;
    const isHost = p.id === this.s.meta.host;
    this.say(
      conn.id,
      {
        all: true,
        me: p.id,
        you: { at: "in" },
        who: this.s.people.map((x) => this.pubTo(x, p.id)),
        calls: this.s.calls.map((c) => this.pubCall(c)),
        lines: [...this.s.lines.filter((l) => !this.person(l.who)?.out), ...(this.s.unheard ?? []).filter((l) => l.who === p.id)].sort((a, b) => a.id - b.id),
        ...(this.s.picks && { picks: this.pubPicks(p.id, true) }),
        ...(this.s.wants && { wants: this.pubWants(), yours: this.pubYours(p.id) }),
        ...(this.s.reddit && { reddit: this.s.reddit }),
        ...(this.s.fans && { fans: this.s.fans }),
        ...(this.s.cheers && { cheers: this.pubCheers(Object.keys(this.s.cheers), p.id) }),
        meta: this.pubMeta(true),
        on: this.s.on,
        vote: this.pubVote(p.id),
        ...(this.s.quiz && { quiz: this.pubQuiz(true) }),
        ...(isHost && { asks: this.asksFor(), undo: this.s.undo }),
      },
      now
    );
  }
  private asksFor = (): Asker[] => this.s.asks.map(({ id, name, face, animal, colour, why }) => ({ id, name, face: faceOf({ id, face }), animal, colour, why }));

  /** Hand round what's changed, once, to everybody in it. */
  flush(now: number) {
    const n = this.news;
    if (!n.any) return;
    const o: Out = { now };
    if (n.who.size) o.who = this.s.people.filter((p) => n.who.has(p.id)).map((p) => this.pubTo(p, null));
    if (n.calls.size) {
      // Whole the first time, then only what's changed about it.
      o.calls = this.s.calls.filter((c) => n.calls.has(c.id)).map((c) => ((x) => (this.given.has(c.id) ? ({ ...x, body: undefined } as unknown as Call) : x))(this.pubCall(c, n.yet.get(c.id) ?? new Set())));
      for (const id of n.calls) this.given.add(id);
    }
    if (n.lines.length) o.lines = n.lines;
    if (n.gone.length) o.gone = n.gone.map((l) => l.id);
    if (n.cheers.size) o.cheers = this.pubCheers([...n.cheers], null);
    if (n.reddit.size) o.reddit = Object.fromEntries([...n.reddit].map((k) => [k, this.s.reddit![k]]));
    if (n.fans.length) o.fans = n.fans;
    if (n.picks) o.picks = this.pubPicks(null, this.news.now);
    if (n.wants) o.wants = this.pubWants();
    if (n.meta) o.meta = this.pubMeta(false);
    if (n.on) o.on = this.s.on;
    if (n.quiz) o.quiz = this.pubQuiz(false, n.ids);
    const text = Object.keys(o).length > 1 ? JSON.stringify(o) : null;
    for (const c of this.conns.values()) {
      const p = this.person(c.who);
      if (!p || p.out) continue;
      const own = this.ownNews(p, o);
      if (own ?? text) this.port.send(c.id, (own ?? text)!);
      if (n.yours.has(p.id)) this.say(c.id, { yours: this.pubYours(p.id) }, now);
      if (n.vote && p.id !== this.s.vote?.who) this.say(c.id, { vote: this.pubVote(p.id) }, now);
      if ((n.asks || n.undo) && p.id === this.s.meta.host) this.say(c.id, { asks: this.asksFor(), undo: this.s.undo }, now);
    }
    this.news = this.nothing();
  }
  /** The same news as one person has it, where that isn't what everybody has: what only they can hear of their own, and never a word of why. Null
   *  where it is, and nothing where there's none of it for them. */
  private ownNews(p: Person, o: Out): string | null {
    const n = this.news;
    const own = n.unheard.filter((l) => l.who === p.id);
    const gone = n.gone.some((l) => l.who === p.id);
    const cheers = p.quiet && [...n.cheers].some((k) => this.s.cheers?.[k]?.some((x) => x[0] === p.id));
    const picked = !!n.picks?.has(p.id);
    // A line of theirs that's been read is on their phone already, and they're not sent it again: somebody nobody hears never would be.
    const had = n.lines.some((l) => l.who === p.id && n.late.has(l.id));
    const self = p.quiet && n.who.has(p.id);
    if (!own.length && !gone && !cheers && !picked && !had && !self) return null;
    const mine: Out = { ...o };
    if (self) mine.who = this.s.people.filter((x) => n.who.has(x.id)).map((x) => this.pubTo(x, p.id));
    if (own.length || had) ((ls) => (ls.length ? (mine.lines = ls) : delete mine.lines))([...n.lines.filter((l) => l.who !== p.id || !n.late.has(l.id)), ...own].sort((a, b) => a.id - b.id));
    if (gone) ((ids) => (ids.length ? (mine.gone = ids) : delete mine.gone))(n.gone.filter((l) => l.who !== p.id).map((l) => l.id));
    if (cheers) mine.cheers = this.pubCheers([...n.cheers], p.id);
    if (picked) mine.picks = this.pubPicks(p.id, n.now);
    return Object.keys(mine).length > 1 ? JSON.stringify(mine) : "";
  }
  private pubCheers = (plays: string[], id: string | null) => Object.fromEntries(plays.map((k) => [k, (this.s.cheers?.[k] ?? []).filter(([who]) => who === id || !this.person(who)?.quiet)]));
  /** Nobody else's till it's begun, but how many are in and which squares are gone. `all`: everybody's, which goes round once as it begins. */
  private pubPicks(id: string | null, all: boolean): Picks {
    const picks = this.s.picks ?? {};
    const begun = this.s.meta.started != null;
    return {
      in: Object.fromEntries(Object.entries(picks).map(([g, by]) => [g, Object.keys(by).length])),
      ...(id && { mine: Object.fromEntries(Object.entries(picks).flatMap(([g, by]) => (by[id] ? [[g, by[id].x]] : []))) }),
      squares: Object.fromEntries(Object.entries(picks.squares ?? {}).map(([who, p]) => [p.x[0], who])),
      ...(begun && all && { all: picks, seed: this.s.seed }),
    };
  }
  /** Something nobody should be kept waiting for. */
  get urgent() {
    return this.news.now;
  }
  get waiting() {
    return this.news.any;
  }

  // ---- coming and going ----

  connect(c: Conn) {
    this.conns.set(c.id, c);
  }
  /** A connection's gone. Whoever said they were putting their phone away has; the rest have lost theirs. */
  gone(id: string, now: number) {
    const c = this.conns.get(id);
    this.conns.delete(id);
    this.bucket.delete(id);
    if (!c?.who || [...this.conns.values()].some((x) => x.who === c.who)) return;
    const p = this.person(c.who);
    if (!p || p.line === "left" || p.line === "away") return;
    p.line = "lost";
    p.since = now;
    this.tell(p);
    this.tellWant(p);
    this.settleEarly(now);
  }

  woken(now: number) {
    const on = new Set([...this.conns.values()].map((c) => c.who));
    for (const p of this.s.people) if (p.line === "here" && !on.has(p.id)) (p.line = "lost"), (p.since = now), this.tell(p), this.tellWant(p);
    // Whoever was asked what these mean fell with it.
    if (this.s.held?.length) this.read(this.s.held.map((id) => [id, null]), now);
  }

  private join(c: Conn, m: Extract<In, { k: "join" }>, now: number, badName: boolean) {
    const { meta } = this.s;
    if (!said(m.key, 64) || m.key.length < 16) return this.port.close(c.id, CLOSED.none);
    if (c.who) return;
    const had = this.s.people.find((p) => p.key === m.key);
    if (had) {
      for (const x of [...this.conns.values()]) if (x.who === had.id && x.id !== c.id) (this.conns.delete(x.id), this.port.close(x.id, CLOSED.elsewhere));
      c.who = had.id;
      if (had.out) return this.outPage(c, had, now);
      if (had.sent >= MOST.all) return this.port.close(c.id, CLOSED.lots);
      // A dead phone's connection can look open here for a good while: it's been down since it was last heard, or since it was seen to go.
      had.downs = [...(had.downs ?? []), [Math.min(had.heard ?? had.came, had.line === "lost" ? had.since : now), now] as [number, number]].slice(-12);
      had.line = "here";
      had.since = now;
      // The host's own connection is wherever the host is.
      had.ip = c.ip;
      if (!this.public) this.asking(had, m.fans);
      if (pageOf(m).v) had.v = m.v;
      else delete had.v;
      this.tell(had);
      this.tellWant(had);
      if (had.id === meta.host && meta.keys) (meta.keys = null), this.tellMeta();
      return this.whole(c, now);
    }
    if (meta.ended) return this.no(c, "join", "over", now);
    const isHost = m.key === meta.hostKey;
    const again = this.s.asks.find((a) => a.key === m.key);
    if (again) {
      c.ask = again.id;
      return this.say(c.id, { you: { at: "asking", host: this.host?.name } }, now);
    }
    if (this.s.refused.includes(m.key)) return this.say(c.id, { you: { at: "refused", host: this.host?.name } }, now);
    // Only ever parts from the lists, and one of the colors there are: anything else is dealt.
    const colour = isPaletteColour(m.colour) ? m.colour : colourOf(m.key);
    const face = partsOf(m.face) ? m.face! : dealtBeside(m.key, new Set(this.s.people.map((p) => shape(faceOf(p)))));
    const was = !m.face && typeof m.animal === "string" && ANIMAL.test(m.animal) ? m.animal : null;
    const animal = was ?? ANIMALS[m.key.charCodeAt(0) % ANIMALS.length];
    // (The name that page has already told them.)
    const own = `Quick ${was ? was.replace("-", " ").replace(/(^| )./g, (x) => x.toUpperCase()) : colourName(colour)}`;
    const auto = m.auto === true || !this.filter;
    let name = auto ? own : badName ? null : nameOf(m.name);
    if (!name) return this.no(c, "join", "name-word", now);
    // "Mo" and "M o" are one name; "Mo 2" is how the second of them gets in.
    const read = (x: string) => alike(x) + x.replace(/\D/g, "");
    const same = (x: string) => [...this.s.people, ...this.s.asks].some((p) => read(p.name) === read(x));
    if (this.public) return this.enter(c, m, now, { name, face, animal, colour }, same);
    const fans = { ...(m.fans === 1 || m.fans === 2 || m.fans === 3 ? { fans: m.fans } : {}), ...(m.own === true && { own: true as const }), ...pageOf(m) };
    if (!isHost && !auto && this.host && alike(name) === alike(this.host.name)) return this.no(c, "join", "name-host", now);
    if (auto) for (let i = 2; same(name) && i < 99; i++) name = `${own} ${i}`;
    else if (same(name)) return this.no(c, "join", "name-taken", now);
    if (!isHost) {
      if (!this.host) return this.no(c, "join", "wait", now);
      if (this.full) return this.no(c, "join", "full", now);
      const theirs = c.ip === this.host.ip;
      const barred = this.s.barred.some((b) => (b.ip && b.ip === c.ip && !theirs) || b.name === alike(name));
      const many = !theirs && this.inIt().filter((p) => p.ip === c.ip).length >= TOGETHER;
      if (meta.door === "no" && !barred) return this.no(c, "join", "shut", now);
      if (meta.door === "ask" || barred || many) {
        if (this.s.asks.length >= 40) return this.no(c, "join", "shut", now);
        const a: Asking = { id: `a${this.next()}`, key: m.key, ip: c.ip, name, face, animal, colour, why: barred ? "back" : many ? "many" : "new", ...fans };
        this.s.asks.push(a);
        this.news.asks = true;
        this.touch("asks");
        c.ask = a.id;
        return this.say(c.id, { you: { at: "asking", host: this.host.name } }, now);
      }
    }
    this.admit(c, { key: m.key, ip: c.ip, name, face, animal, colour, ...fans }, now, isHost);
  }

  private admit(c: Conn | null, m: Pick<Person, "key" | "ip" | "net" | "mark" | "quiet" | "fans" | "own" | "name" | "face" | "colour" | "v"> & { animal?: string }, now: number, isHost = false) {
    const { meta } = this.s;
    // No two alike: the same face is in the next color nobody with it has.
    const taken = (x: string) => this.s.people.some((p) => faceOf(p) === m.face && p.colour === x);
    const colour = taken(m.colour) ? (SPREAD.find((x) => !taken(x)) ?? m.colour) : m.colour;
    const p: Person = { id: `p${this.next()}`, ...m, colour, came: now, line: c ? "here" : "lost", since: now, sent: 0, typed: 0, named: 0 };
    if (meta.started != null && now > meta.started) p.late = true;
    if (!meta.type) p.mute = true;
    this.s.people.push(p);
    // (Whoever's silenced has a name nobody else should be read out.)
    if (!p.own) this.came.push({ key: p.key, name: p.quiet ? null : p.name, ...(c?.area && { area: c.area }) });
    if (isHost) {
      meta.host = p.id;
      this.tellMeta();
    }
    this.tell(p);
    if (c) {
      c.who = p.id;
      delete c.ask;
      this.whole(c, now);
    }
  }

  /** Another face in the lobby, and another name if they've typed one: looked at as it was on the way in. */
  private wear(c: Conn, p: Person, m: Extract<In, { k: "me" }>, now: number, badName: boolean) {
    if (this.s.meta.started != null || this.s.meta.ended) return this.no(c, "me", "not-now", now);
    if ((p.worn ?? 0) >= MOST.worn) return this.no(c, "me", "lots", now);
    const others = this.s.people.filter((x) => x !== p);
    const read = (x: string) => alike(x) + x.replace(/\D/g, "");
    const same = (x: string) => [...others, ...this.s.asks].some((y) => read(y.name) === read(x));
    const face = partsOf(m.face) ? m.face : faceOf(p);
    const asked = isPaletteColour(m.colour) ? m.colour : p.colour;
    let name = p.name;
    if (m.auto === true) {
      const own = `Quick ${colourName(asked)}`;
      name = own;
      for (let i = 2; same(name) && i < 200; i++) name = `${own} ${i}`;
    } else if (m.name !== p.name && this.filter) {
      // Whoever isn't heard doesn't get to say it as a name instead, and isn't told why.
      const typed = badName || p.quiet || p.hush ? null : nameOf(m.name);
      if (!typed) return this.no(c, "me", "name-word", now);
      if ((p.renamed ?? 0) >= MOST.renamed) return this.no(c, "me", "lots", now);
      if (!this.public && p.id !== this.s.meta.host && this.host && alike(typed) === alike(this.host.name)) return this.no(c, "me", "name-host", now);
      if (!this.public && same(typed)) return this.no(c, "me", "name-taken", now);
      name = typed;
      for (let i = 2; same(name) && i < 200; i++) name = `${typed} ${i}`;
      if (name !== p.name) p.renamed = (p.renamed ?? 0) + 1;
    }
    // No two alike, as they come in.
    const taken = (x: string) => others.some((y) => faceOf(y) === face && y.colour === x);
    Object.assign(p, { name, face, colour: taken(asked) ? (SPREAD.find((x) => !taken(x)) ?? asked) : asked, worn: (p.worn ?? 0) + 1 });
    this.news.now = true;
    this.tell(p);
  }

  private outPage(c: Conn, p: Person, now: number) {
    this.say(c.id, { you: { at: "out", by: p.outBy, asked: !!p.asked, no: !!p.no, host: this.host?.name } }, now);
  }

  // ---- what they send ----

  /** What somebody new here says they're called, or somebody in it wants to be called instead, if that's what this is: it's looked at before anybody sees it (worker.ts). */
  newName(raw: string): string | null {
    if (raw.length > 4_000 || !/^\{"k":"(join|me)"/.test(raw)) return null;
    try {
      const m = JSON.parse(raw) as Extract<In, { k: "join" | "me" }>;
      if (m.k === "me") return typeof m.name === "string" && m.auto !== true && this.s.meta.started == null && !this.s.people.some((p) => p.name === m.name) ? m.name.slice(0, 200) : null;
      return typeof m.name === "string" && m.auto !== true && !this.s.people.some((p) => p.key === m.key) ? m.name.slice(0, 200) : null;
    } catch {
      return null;
    }
  }
  /** `badName`: it's a name that won't do, by what it means. */
  message(id: string, raw: string, now: number, badName = false) {
    const c = this.conns.get(id);
    if (!c) return;
    const p = this.person(c.who);
    // A phone sends a few a minute. One that floods is a script, and every message costs the day.
    const times = (this.bucket.get(id) ?? []).filter((t) => now - t < 5_000);
    this.bucket.set(id, [...times, now]);
    if (times.length >= 25 || raw.length > 24_000 || (p && ++p.sent > MOST.all)) return (this.dirty.add("people"), this.port.close(id, CLOSED.lots));
    if (p) (this.public ? this.loose : this.dirty).add("people");
    let m: In;
    try {
      m = JSON.parse(raw) as In;
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    this.tick(now);
    if (m.k === "join") return this.join(c, m, now, badName);
    if (!p) return;
    const was = p.heard;
    p.heard = now;
    // (Before anything's made of it: somebody who's been taken out is left out like anybody. It's remembered with nothing being kept as well, for a night that's on as that's turned on.)
    if (m.k === "apart") return p.apart ? undefined : ((p.apart = true), void this.dirty.add("people"));
    if (p.out) return m.k === "ask" ? this.askBack(c, p, now) : undefined;
    const isHost = p.id === this.s.meta.host;
    if (p.line !== "here" && m.k !== "away" && m.k !== "leave") (p.line = "here"), (p.since = now), this.tellLine(p), this.tellWant(p);
    switch (m.k) {
      case "start": return this.public ? this.begun(p, now) : this.start(p, m, now);
      case "q": return this.name(p, m, now);
      case "want": return this.want(c, p, m, now);
      case "unwant": return this.unwant(p);
      case "a": return this.answer(p, m, now, was);
      case "off": return this.offed(p, m, now);
      case "say": return this.type(c, p, m.x, now, m.tap === true);
      case "up": return this.climb(p, m.who, now);
      case "down": return this.getOff(p, now);
      case "away": {
        p.line = m.on ? "away" : "here";
        p.since = now;
        this.tellLine(p);
        return this.settleEarly(now);
      }
      case "behind": {
        if (!whole(m.s, 0, 600)) return;
        // What it was, for a question already asked: nobody makes themselves more time once they've seen it, nor by saying it twice.
        if (!this.s.calls.some((x) => !x.shut && (p.behindAt ?? 0) >= x.t)) p.behindWas = p.behind ?? 0;
        p.behindAt = now;
        p.behind = m.s;
        return this.tell(p);
      }
      case "fans": return this.public ? undefined : this.asking(p, m.on);
      case "t": return this.tapped(p, m, now);
      case "next": {
        const q = this.s.quiz;
        if (!q?.shut || q.k < 0 || m.n !== q.k || this.s.meta.started != null || q.go?.includes(p.id)) return;
        q.go = [...(q.go ?? []), p.id];
        this.quizOn(now);
        return this.tellQuiz();
      }
      case "me": return this.wear(c, p, m, now, badName);
      case "final": return this.final(p, now);
      case "pick": return this.pick(p, m, now);
      case "cheer": return this.cheer(p, m, now);
      case "report": return this.report(p, m, now);
      case "half": return this.halfTime(p, m, now);
      case "more": {
        if (!this.s.quiz?.rest || this.s.meta.started != null) return;
        if (this.s.quiz.k + 1 >= this.s.quiz.ids.length) {
          // As the phone that asked has them; from one that doesn't say, the first ones again.
          if (this.s.quiz.ids.length >= QUIZ.ever) return;
          const more = idsOf(m.ids).slice(0, QUIZ.most);
          this.s.quiz.ids = [...this.s.quiz.ids, ...(more.length >= 3 ? more : this.s.quiz.ids.slice(0, QUIZ.most))];
          this.news.ids = true;
        }
        this.s.quiz.rest = false;
        this.s.quiz.idle = 0;
        this.s.quiz.next = now + QUIZ.fold;
        return this.tellQuiz();
      }
      // Strangers don't vote on each other.
      case "vote": return this.public ? undefined : this.askRoom(c, p, m, now);
      case "quiz": {
        if (this.public) return this.deal(p, m.ids, now);
        break;
      }
      case "ballot": return this.ballot(p, m.out === true, now);
      case "leave": {
        p.line = "left";
        p.since = now;
        this.s.on = off(this.s.on, p.id);
        this.news.on = true;
        this.touch("on");
        this.tell(p);
        this.tellWant(p);
        c.who = null;
        this.settleEarly(now);
        return this.port.close(c.id, 1000);
      }
    }
    if (!isHost) return;
    const { meta } = this.s;
    switch (m.k) {
      case "set": {
        if (m.door === "yes" || m.door === "ask" || m.door === "no") meta.door = m.door satisfies Door;
        if (typeof m.climb === "boolean") {
          meta.climb = m.climb;
          if (!m.climb) (this.s.on = {}), (this.news.on = true), this.touch("on");
        }
        if (typeof m.quiz === "boolean") meta.quiz = m.quiz;
        if (typeof m.type === "boolean") {
          meta.type = m.type;
          if (m.type) for (const x of this.s.people) delete x.mute;
        }
        return this.tellMeta();
      }
      case "out": {
        const who = (Array.isArray(m.who) ? m.who : []).slice(0, 40).map((x) => this.person(x)).filter((x): x is Person => !!x && !x.out && x.id !== p.id);
        if (!who.length) return;
        for (const x of who) this.takeOut(x, "host", now);
        this.s.undo = { who: who.map((x) => x.id), until: now + UNDO_MS };
        this.news.undo = true;
        return this.touch("undo");
      }
      case "undo": {
        const u = this.s.undo;
        if (!u || now > u.until) return;
        for (const id of u.who) this.putBack(this.person(id), now);
        this.s.undo = null;
        this.news.undo = true;
        return this.touch("undo");
      }
      case "hush": {
        const x = this.person(m.who);
        if (!x || x.id === p.id) return;
        if (m.on) (x.hush = true), this.unwant(x);
        else (delete x.hush, delete x.mute);
        return this.tell(x);
      }
      case "quiz": {
        const ids = idsOf(m.ids).slice(0, QUIZ.most);
        if (this.s.quiz || meta.started != null || ids.length < 3) return;
        return this.quizzed(ids, now);
      }
      case "let": return this.let(m.who, m.yes === true, now);
      case "skip": return this.skip(now);
      case "end": {
        meta.ended ??= now;
        // Whoever's outside it, asking to come in or back, has nobody to ask now.
        for (const x of [...this.conns.values()]) if (x.ask || this.person(x.who)?.out) (this.conns.delete(x.id), this.port.close(x.id, CLOSED.over));
        return this.tellMeta();
      }
    }
  }

  // ---- taking somebody out, and back ----

  private takeOut(p: Person, by: "host" | "vote", now: number) {
    p.out = now;
    p.outBy = by;
    p.asked = p.no = false;
    this.s.on = off(this.s.on, p.id);
    this.news.on = true;
    this.s.barred.push({ key: p.key, name: alike(p.name), ip: p.ip === this.host?.ip ? null : p.ip, who: p.id });
    this.touch("on", "barred");
    this.unwant(p);
    this.tell(p);
    for (const c of this.conns.values()) if (c.who === p.id) this.outPage(c, p, now);
    this.settleEarly(now);
  }
  private putBack(p: Person | null, now: number) {
    if (!p?.out) return;
    delete p.out;
    this.s.barred = this.s.barred.filter((b) => b.who !== p.id);
    this.s.asks = this.s.asks.filter((a) => a.id !== p.id);
    this.news.asks = true;
    this.touch("barred", "asks");
    const c = [...this.conns.values()].find((x) => x.who === p.id);
    p.line = c ? "here" : "lost";
    p.since = now;
    this.tell(p);
    if (c) this.whole(c, now);
  }
  /** Once, from the page they get. */
  private askBack(c: Conn, p: Person, now: number) {
    if (p.asked) return;
    p.asked = true;
    this.s.asks.push({ id: p.id, key: p.key, ip: p.ip, name: p.name, face: faceOf(p), animal: p.animal, colour: p.colour, why: "back" });
    this.news.asks = true;
    this.touch("asks", "people");
    this.outPage(c, p, now);
  }
  private let(id: string, yes: boolean, now: number) {
    const a = this.s.asks.find((x) => x.id === id);
    if (!a) return;
    this.s.asks = this.s.asks.filter((x) => x !== a);
    this.news.asks = true;
    this.touch("asks");
    const p = this.person(a.id);
    if (p) {
      if (yes) return this.putBack(p, now);
      p.no = true;
      for (const c of this.conns.values()) if (c.who === p.id) this.outPage(c, p, now);
      return;
    }
    const c = [...this.conns.values()].find((x) => x.ask === a.id) ?? null;
    if (yes) return this.admit(c, a, now);
    this.s.refused.push(a.key);
    this.touch("refused");
    if (c) this.say(c.id, { you: { at: "refused", host: this.host?.name } }, now);
  }

  // ---- the room's own say ----

  private askRoom(c: Conn, p: Person, m: Extract<In, { k: "vote" }>, now: number) {
    const x = this.person(m.who);
    const v = this.s.vote;
    // Somebody asking while there's one on them hears what anyone would.
    if ((v && !v.came) || now - this.s.votedAt < (this.inIt().length < CROWD.from ? VOTE_EVERY_MS : CROWD.votes)) return this.no(c, "vote", "vote-soon", now);
    if (!x || x.out || x.id === p.id || x.id === this.s.meta.host) return;
    if (this.s.voted.includes(x.id)) return this.no(c, "vote", "vote-kept", now);
    const lobby = this.s.meta.started == null;
    const by: Record<string, number> = {};
    // Whoever's been here five minutes; before it starts, whoever was here before them. Three at most from one connection that isn't the host's.
    const electors = this.present()
      .filter((e) => e.id !== x.id && (lobby ? e.came < x.came : now - e.came >= BEEN_IN_MS))
      .filter((e) => e.ip === this.host?.ip || (by[e.ip] = (by[e.ip] ?? 0) + 1) <= 3);
    if (electors.length < 3 || !electors.some((e) => e.id === p.id)) return this.no(c, "vote", "vote-few", now);
    // Never over an open question: it comes up as that one shuts.
    const open = this.s.calls.filter((k) => !k.shut).map((k) => k.closes + READ_MS);
    const t = Math.max(now, ...open);
    this.s.vote = { who: x.id, by: p.id, ...(m.line != null && { about: this.s.lines.find((l) => l.id === m.line && l.who === x.id)?.text }), t, ends: t + VOTE_MS, needs: needsOf(electors.length), of: electors.length, electors: electors.map((e) => e.id), ballots: {} };
    this.s.votedAt = now;
    this.news.vote = true;
    this.touch("vote", "votedAt");
    this.ballot(p, true, now);
  }
  private ballot(p: Person, out: boolean, now: number) {
    const v = this.s.vote;
    if (!v || v.came || p.id === v.who) return;
    if (p.id === this.s.meta.host) return this.voted(out, now);
    if (!v.electors.includes(p.id)) return;
    v.ballots[p.id] = out;
    this.touch("vote");
    const left = v.electors.length - Object.keys(v.ballots).length;
    const yes = this.yeses();
    if (this.enough()) this.voted(true, now);
    else if (yes + left < v.needs) this.voted(false, now);
  }
  /** Enough to take them out: what it needs, from more than one connection, and in a crowd more than said keep. */
  private enough(): boolean {
    const v = this.s.vote!;
    const yes = this.yeses();
    return yes >= v.needs && (v.electors.length < CROWD.from || yes > Object.keys(v.ballots).length - yes) && this.apart();
  }
  private yeses = () => Object.values(this.s.vote?.ballots ?? {}).filter(Boolean).length;
  /** One connection never does it alone, unless it's the host's own: that's a party at a house. */
  private apart = () => this.manyLines(Object.entries(this.s.vote!.ballots).filter(([, x]) => x).map(([id]) => id));
  private manyLines(who: string[]): boolean {
    const ips = who.map((id) => this.person(id)?.ip);
    return new Set(ips).size > 1 || ips[0] === this.host?.ip;
  }
  private voted(out: boolean, now: number) {
    const v = this.s.vote!;
    v.came = out ? "out" : "kept";
    v.yes = this.yeses();
    v.done = now;
    this.s.voted.push(v.who);
    this.news.vote = true;
    this.touch("vote", "voted");
    const p = this.person(v.who);
    if (out && p && !p.out) this.takeOut(p, "vote", now);
  }

  // ---- the questions ----

  private start(p: Person, m: Extract<In, { k: "start" }>, now: number) {
    const { meta } = this.s;
    if (meta.started != null || meta.ended || (p.id !== meta.host && p.id !== meta.keys)) return;
    if (meta.game.mode === "back") {
      const list = Array.isArray(m.list) ? m.list : [];
      const fine = (x: unknown) => whole(x, 0, 45 * 60_000);
      if (list.length > 30 || !fine(m.tail) || !list.every((x) => sane(x?.body) && fine(x.after) && fine(x.quick)) || new Set(list.map((x) => x.body.id)).size !== list.length) return;
      const from = now + COUNT_MS;
      meta.run = { from, k: 0, of: list.length, next: from + (list[0]?.after ?? m.tail!), list, tail: m.tail! };
    }
    this.begin(now);
    // The list goes round once, now, and to whoever comes in later.
    if (meta.run) for (const c of this.conns.values()) if (this.person(c.who) && !this.person(c.who)!.out) this.say(c.id, { meta: this.pubMeta(true) }, now);
  }

  private begin(now: number) {
    this.s.meta.started = now + COUNT_MS;
    if (this.s.picks) {
      this.s.seed = Array.from({ length: 4 }, () => Math.floor(this.port.random() * 2 ** 32).toString(16).padStart(8, "0")).join("");
      this.news.picks ??= new Set();
      this.touch("seed");
    }
    this.news.now = true;
    this.s.on = {};
    this.news.on = true;
    this.touch("on");
    this.tellMeta();
  }

  /** A break's question, as a phone has it: it opens when a second person's phone names the same break, so nobody opens one early by themselves. */
  private name(p: Person, m: Extract<In, { k: "q" }>, now: number) {
    const { meta } = this.s;
    if (meta.game.mode !== "live" || meta.started == null || now < meta.started || meta.ended || !sane(m.body) || p.named >= MOST.named) return;
    // One a break: the host's own first one and the break's were both opened, four seconds apart, by phones that hadn't heard of each other's yet
    // (2026-12-24, a hundred in). Every phone shows one of them, and the other was one that everybody had missed.
    const want = typeof m.want === "string" ? this.headed(m.want, m.body.at, now) : undefined;
    const h = `${want?.id ?? ""}${JSON.stringify(m.body)}`;
    // In a public lobby one that's made up can't stand in a real one's way: only one that enough of them are answering is the break's own.
    // (One that's been called off is out of the way: the next break's has its place.)
    if (this.s.calls.some((c) => c.id === m.body.id || (!c.off && Math.abs(c.body.at - m.body.at) < SAME_BREAK_MS && (!this.public || this.agreed(c.in))))) return;
    p.named++;
    let n = this.s.named.find((x) => x.id === m.body.id);
    if (!n) this.s.named.push((n = { id: m.body.id, t: now, ...(m.first === true && { first: true }), bodies: [] }));
    if (n.bodies.some((b) => b.by.includes(p.id))) return;
    const b = n.bodies.find((x) => x.h === h);
    if (b) b.by.push(p.id);
    else n.bodies.push({ h, body: m.body, by: [p.id], ...(want && { want: want.id }) });
    this.touch("named");
    if (this.waitsFor(n, now)) return;
    if (this.public ? this.agreed(n.bodies.flatMap((x) => x.by)) : n.bodies.reduce((k, x) => k + x.by.length, 0) >= 2 || this.present().length < 2) this.openNamed(n, now);
  }
  /** Somebody's is next, and nobody who's named this break knows of the line: among friends with a page from before it, one who does has a moment to say so (LONE_MS), or whoever's waiting would wait all
   *  night behind them. In a public room it's as most of them have it. */
  private waitsFor(n: RoomState["named"][number], now: number): boolean {
    const knows = (p: Person | null) => (p?.v ?? 1) >= ASKS;
    return !this.public && !n.bodies.some((b) => b.by.some((id) => knows(this.person(id)))) && this.present().some(knows) && this.inLine(Math.min(now, n.bodies[0].body.at + IN_TIME_MS)).length > 0;
  }
  /** Named by too few, it opens by itself in a moment: by one, where there's only one other to say so. */
  private lone = (n: RoomState["named"][number]) => !this.public || this.present().length <= 2 || this.lines(n.bodies.flatMap((x) => x.by)) > 1;
  private openNamed(n: RoomState["named"][number], now: number) {
    const at = n.bodies[0].body.at;
    this.s.named = this.s.named.filter((x) => x !== n && (this.public || Math.abs(x.bodies[0].body.at - at) >= SAME_BREAK_MS));
    this.touch("named");
    // What most of them have; level, whoever said it first (in a public lobby, whoever's been there longest). Every phone checks it against its own plays
    // before showing it. One that's somebody's goes before one of ours that as many have; among friends, before any.
    const came = (x: (typeof n.bodies)[number]) => (this.public ? Math.min(...x.by.map((id) => this.person(id)?.came ?? Infinity)) : 0);
    const than = (x: (typeof n.bodies)[number], a: (typeof n.bodies)[number]) => ((own, more) => (this.public ? more || own : own || more) || came(a) - came(x))(Number(!!x.want) - Number(!!a.want), x.by.length - a.by.length);
    const b = n.bodies.reduce((a, x) => (than(x, a) > 0 ? x : a));
    this.open(b.body, now, n.first, b.want ? this.headed(b.want, at, now) : undefined);
  }
  private open(body: Body, now: number, first = false, want?: Kind) {
    const closes = now + ASK_MS[this.s.meta.game.mode];
    const c: Kept = { id: body.id, body, t: now, closes, latest: closes, in: [], ans: {}, ...(first && { first }) };
    this.s.calls.push(c);
    if (want) this.turned(c, want, now);
    this.news.now = true;
    this.tellCall(c);
  }

  // ---- what people ask for ----

  private inWants = (p: Person) => !!this.s.wants?.some((w) => w.by.some(([id]) => id === p.id));
  /** The line, first first, as it was at `cut`: everybody in it who's here, or has only put their phone away. Among strangers a connection's last turn is everybody's on it, so that a script with eight
   *  names has one between them. */
  private inLine(cut = Infinity) {
    const line = new Map<string, number>();
    if (this.public) for (const p of this.s.people) if (p.turn) line.set(p.ip, Math.max(line.get(p.ip) ?? 0, p.turn));
    const since = (p: Person) => Math.max(p.came, (this.public ? line.get(p.ip) : p.turn) ?? 0);
    const all = (this.s.wants ?? []).flatMap((w) => {
      const by = w.by.flatMap(([id, t]) => ((p) => (p && !p.out && (p.line === "here" || p.line === "away") ? [{ id, t, since: since(p) }] : []))(this.person(id)));
      return by.length ? [{ w, id: w.id, by, turns: by.map((x): [number, number] => [x.t, x.since]) }] : [];
    });
    return inOrder(all, cut);
  }
  /** Whether that's the one whose turn it is, at a break that came at `at`. One about somebody can be gone past: his side mightn't have the ball. No other can. */
  private headed(id: string, at: number, now: number): Kind | undefined {
    const line = this.inLine(Math.min(now, at + IN_TIME_MS));
    const i = line.findIndex((x) => x.id === id);
    return i >= 0 && line.slice(0, i).every((x) => x.w.man) ? line[i].w : undefined;
  }
  /** As everybody's told them: friends by who they are. */
  private askers(who: string[]): Askers {
    if (!this.public) return { n: who.length, who };
    const some = who.filter((id) => !this.person(id)?.quiet).slice(0, A_FEW);
    return { n: who.length, ...(some.length === A_FEW && { some }) };
  }
  private pubWants(): Wanted[] {
    const line = this.inLine();
    const since = [...new Set(line.flatMap((x) => x.turns.map((t) => t[1])))].sort((a, b) => a - b);
    return line.map(({ w, by, turns }) => ({ id: w.id, kind: w.kind, ...(w.man && { man: w.man }), turns: movedUp(turns).map(([t, s]): [number, number] => [t, since.indexOf(s)]), ...this.askers([...by].sort((a, b) => a.since - b.since || a.t - b.t).map((x) => x.id)) }));
  }
  private pubYours(id: string): Yours {
    const calls = this.s.calls.filter((c) => c.asked?.who.includes(id));
    const own = this.s.wants?.find((w) => w.by.some(([who]) => who === id))?.id;
    return { ...(own && { id: own }), calls: calls.map((c) => c.id), swapped: calls.filter((c) => c.asked!.swapped).map((c) => c.id) };
  }
  private tellWants(...who: string[]) {
    this.news.wants = true;
    for (const id of who) this.news.yours.add(id);
    this.touch("wants");
  }
  /** Somebody who's in it has gone, or is back: their place is kept a while, and it's nobody else's business which of the two it was. */
  private tellWant(p: Person) {
    if (this.inWants(p)) this.tellWants(p.id);
  }
  /** One each: another's in place of the one they had. It's a kind there is and a number, and whatever else came with it stays where it is. */
  private want(c: Conn, p: Person, m: Extract<In, { k: "want" }>, now: number) {
    const { game, started, ended } = this.s.meta;
    if (game.mode !== "live" || started == null || now < started || ended || !canAsk(m.kind, game.league) || (m.man !== undefined && !(typeof m.man === "string" && /^\d{1,12}$/.test(m.man)))) return;
    if (p.hush || p.mute) return this.no(c, "want", "shut", now);
    const same = (w: Kind) => w.kind === m.kind && w.man === m.man;
    if (this.s.wants?.some((w) => same(w) && w.by.some(([id]) => id === p.id))) return;
    if ((p.asks ?? 0) >= MOST.asks || (this.public && this.s.people.reduce((n, x) => n + (x.ip === p.ip ? (x.asks ?? 0) : 0), 0) >= MOST.askLine)) return this.no(c, "want", "lots", now);
    p.asks = (p.asks ?? 0) + 1;
    this.touch("people");
    this.unwant(p);
    const all = (this.s.wants ??= []);
    const w = all.find(same) ?? all[all.push({ id: `w${this.next()}`, kind: m.kind, ...(m.man && { man: m.man }), by: [] }) - 1];
    w.by.push([p.id, now]);
    this.tellWants(p.id);
  }
  private unwant(p: Person) {
    if (!this.inWants(p)) return;
    this.s.wants = this.s.wants!.map((w) => ({ ...w, by: w.by.filter(([id]) => id !== p.id) })).filter((w) => w.by.length);
    this.tellWants(p.id);
  }
  /** It's come up: it's theirs, whatever it came to once it had to fit, and for each of them it was their turn. */
  private turned(c: Kept, want: Kind, now: number) {
    const all = want.by.flatMap(([id, t]) => ((p) => (p && !p.out ? [{ p, t }] : []))(this.person(id)));
    const since = new Map(this.inLine().flatMap((x) => x.by.map((b) => [b.id, b.since] as const)));
    const who = all.sort((a, b) => (since.get(a.p.id) ?? Infinity) - (since.get(b.p.id) ?? Infinity) || a.t - b.t).map((x) => x.p);
    const people = Array.isArray(c.body.people) ? c.body.people : [];
    c.asked = { who: who.map((p) => p.id), was: Object.fromEntries(who.map((p) => [p.id, p.turn ?? 0])), ...((c.body.kind !== want.kind || (want.man && !people.includes(want.man))) && { swapped: true as const }) };
    for (const p of who) p.turn = now;
    this.s.wants = this.s.wants!.filter((w) => w.id !== want.id);
    this.touch("people");
    this.tellWants(...c.asked.who);
  }
  /** Called off: it's as if they'd never had it. */
  private unturned(c: Kept) {
    for (const id of c.asked?.who ?? []) ((p) => p?.turn === c.t && ((p.turn = c.asked!.was[id]), this.touch("people")))(this.person(id));
    if (c.asked && this.s.wants?.length) this.tellWants();
  }

  /** How long somebody has: a television that's behind has its own few seconds more, as far behind as they'd said before it was asked. Shut early, by
   *  the rest being in, it's the whole of it still for whoever hasn't answered: their break hadn't come yet, and somebody who'd let two go by was
   *  never asked again (2026-12-24, Texans at Eagles, fifty seconds behind). */
  private until = (c: Kept, p: Person) => ((more) => (more && !(c.early && c.ans[p.id]) ? c.latest + more : c.closes))(this.more(c, p));
  private more(c: Kept, p: Person): number {
    if (this.s.meta.game.mode === "back") return 0;
    const b = (p.behindAt ?? 0) >= c.t ? (p.behindWas ?? 0) : (p.behind ?? 0);
    return Math.min(BEHIND_MAX, b) * 1_000;
  }
  private answer(p: Person, m: Extract<In, { k: "a" }>, now: number, was?: number) {
    const c = this.s.calls.find((x) => x.id === m.q);
    if (!c || !said(m.a, 60) || !whole(m.b, 0, mostOn(c.body))) return;
    const odds = c.body.odds as Record<string, unknown> | null;
    if (odds && !Object.hasOwn(odds, m.a)) return;
    if (now > this.until(c, p) + GRACE_MS) return this.held(p, c, m, now, was);
    this.put(p, c, m, this.tappedAt(p, c, m, now));
    this.tellCall(c, p.id);
    this.settleEarly(now);
  }
  /** When it was tapped, for one that's here while it's still open: as it got here, or as the phone says where it was on its way a while. The ball may have been snapped since (every phone gives
   *  back one that came after that), so a phone's word is good for the ten seconds anybody's is, and among friends for as long as its line was down. A second's no more than its clock being out. */
  private tappedAt(p: Person, c: Kept, m: Extract<In, { k: "a" }>, now: number): number {
    const at = m.at;
    if (typeof at !== "number" || !(at < now - 1_000)) return now;
    const down = !this.public && (p.downs ?? []).some(([from, to]) => from <= at + 1_000 && to >= at);
    return Math.max(c.t, now - (down ? LATE_MS : LOBBY.late), at);
  }
  /** Down it goes. What they'd said before stays under it, for the phones to go back to; the same again is what's there already. */
  private put(p: Person, c: Kept, m: { a: string; b: number }, t: number, late?: number) {
    const had = c.ans[p.id];
    if (had && had.a === m.a && had.b === m.b) return;
    const behind = Math.round(this.more(c, p) / 1_000);
    const was = had && changed(had.was, [had.a, had.b, had.t]);
    c.ans[p.id] = { a: m.a, b: m.b, t, ...(late && { late }), ...(behind && { behind }), ...(was && { was }) };
    if (!c.in.includes(p.id)) c.in.push(p.id);
  }
  /** Somebody's phone says one makes no sense any more, by its own plays. As with a question's opening it takes a second one to say so (one, where there's nobody else): it's shut there and then,
   *  and the next can be asked. The room never says whose chips go back. */
  private offed(p: Person, m: Extract<In, { k: "off" }>, now: number) {
    const c = this.s.calls.find((x) => x.id === m.q);
    if (!c || c.off || this.s.meta.game.mode !== "live" || !OFF_WHY.includes(m.why) || c.offs?.includes(p.id) || p.named >= MOST.named) return;
    p.named++;
    c.offs = [...(c.offs ?? []), p.id];
    this.touch("calls");
    if (this.public ? !this.agreed(c.offs) : c.offs.length < 2 && this.present().length > 1) return;
    c.off = m.why;
    this.unturned(c);
    this.news.now = true;
    if (c.shut) return this.tellCall(c);
    c.closes = Math.min(c.closes, now);
    this.shut(c, now);
  }
  /** Tapped in time, and held up by no signal. It counts for five minutes after, where that phone's connection was down as the question shut on it,
   *  and ten seconds after for anybody. A changed page can lie about the moment while it's really off the line: it fools a
   *  table of friends for a few points, a few times a night. */
  private held(p: Person, c: Kept, m: Extract<In, { k: "a" }>, now: number, was?: number) {
    // Among strangers it's ten seconds, which is less than a play and a television's delay take: whoever took their phone off the line to see what came of it first would win every
    // night. And its moment's never put further back than that, for a television that's behind and has seen a play since.
    const late = this.public ? LOBBY.late : LATE_MS;
    // Everybody else being in shuts it early; a phone in a tunnel couldn't know, and has the whole of its time.
    const until = c.latest + this.more(c, p);
    const at = m.at;
    if (typeof at !== "number" || !(at >= c.t - 1_000 && at <= until + 300) || now > until + late || (p.lates ?? 0) >= MOST.late) return;
    // A few seconds' worth of no signal leaves the same connection up, with the answer waiting in it: nothing here can tell that from a phone that's lying,
    // and one that would lie would drop its line and be believed. So ten seconds are anybody's (2026-12-25: three late, and turned away).
    if (now > until + LOBBY.late && !(p.downs ?? []).some(([from, to]) => from <= Math.max(at, c.closes) && to >= c.closes)) {
      // It came down the old line as the signal did, a moment before the phone's on another: that line was dead till now, and it'll be said again.
      p.heard = was;
      return;
    }
    const had = c.ans[p.id];
    if (had && had.t >= at) return;
    if (!had?.late) p.lates = (p.lates ?? 0) + 1;
    this.put(p, c, m, Math.max(c.t, Math.min(this.public ? Math.max(at, now - late) : at, until)), now);
    this.touch("people");
    this.tellCall(c);
  }
  /** Everyone who's looking is in, and nobody's touched theirs for a moment: played back, it shuts. */
  private settleEarly(now: number) {
    const [q, r] = [this.s.quiz, this.round];
    if (q && r && q.k >= r.k && !q.shut) this.quizEarly(now), this.tellQuiz();
    // The one everybody was waiting on to tap Next has gone.
    if (q?.go?.length && q.shut && this.s.meta.started == null) this.quizOn(now), this.tellQuiz();
    for (const c of this.s.meta.game.mode === "back" ? this.s.calls : []) {
      if (c.shut) continue;
      const here = this.present().filter((p) => c.ans[p.id] || !this.watching(p));
      if (here.length && here.every((p) => c.ans[p.id])) {
        const closes = Math.min(c.latest, now + SETTLED_MS);
        if (closes !== c.closes) (c.closes = closes), (c.early = closes < c.latest), this.tellCall(c);
      }
    }
  }
  private shut(c: Kept, now: number) {
    c.shut = true;
    this.tellCall(c);
    const run = this.s.meta.run;
    if (!run) return;
    run.k++;
    run.from = now + READ_MS;
    run.next = run.from + (run.list[run.k]?.after ?? run.tail);
    delete run.skip;
    this.tellMeta();
  }
  /** Played back: straight on to the next question. */
  private skip(now: number) {
    const run = this.s.meta.run;
    if (!run?.next || run.skip || this.s.calls.some((c) => !c.shut) || now < run.from) return;
    const left = (run.next - now) / Math.max(1, run.next - run.from);
    run.skip = now;
    run.next = Math.min(run.next, now + 1_200 + Math.round((run.list[run.k]?.quick ?? 170 * 40) * left));
    this.tellMeta();
  }

  // ---- the talk ----

  /** How long somebody waits after a line of theirs. */
  private pace(p: Person, now: number): number {
    if (this.inIt().length < CROWD.from) return SAY_EVERY_MS;
    const lately = this.byOf(p).filter((l) => now - l.t < CROWD.within).length;
    return Math.min(CROWD.most, SAY_EVERY_MS * 2 ** Math.max(0, lately - CROWD.lines));
  }
  private type(c: Conn, p: Person, raw: string, now: number, tap = false) {
    if (!this.filter || p.hush || p.mute) return this.no(c, "say", "not-now", now);
    if (p.typed >= MOST.typed) return this.no(c, "say", "lots", now);
    const wait = (p.saidAt ?? -Infinity) + this.pace(p, now) - now;
    if (wait > 0) return this.no(c, "say", "soon", now, wait);
    const x = textOf(raw);
    // Among friends it's said that it won't go. A stranger isn't told: it's there on their own phone, and there's nothing to be cross about.
    const stopped = "why" in x && x.why === "word" && this.public && !!x.was;
    if ("why" in x && !stopped) return this.no(c, "say", x.why, now);
    const text = "text" in x ? x.text : x.was;
    // One sent a piece at a time ("ab", then "cd") is stopped at the piece that makes it.
    const piece = !stopped && pieced(this.byOf(p).filter((l) => now - l.t < CROWD.within).sort((a, b) => a.id - b.id).slice(-8).map((l) => l.text), text);
    if (piece && !this.public) return this.no(c, "say", "word", now);
    const bad = stopped || piece;
    // The same thing over again is said once.
    if (this.byOf(p).filter((l) => now - l.t < CROWD.within).some((l) => l.text.toLowerCase() === text.toLowerCase())) return this.no(c, "say", "again", now);
    p.saidAt = now;
    p.typed++;
    const l: Line = { id: this.next(), who: p.id, text, t: now, ...(p.behind && { b: p.behind }), ...(this.s.meta.started == null && { lobby: true }) };
    if (this.keeps && tap && !l.lobby && !bad && !p.quiet && tappedOf(text)) {
      this.s.emoji = [...(this.s.emoji ?? []), { id: l.id, who: p.id, x: text, t: now }].slice(-TAPS);
      this.touch("emoji");
    }
    // On their own phone at once, whatever becomes of it. Nobody else has it till it's known what it means, where there's somebody to ask: a second at most.
    const waits = this.reads && !bad && !p.quiet;
    if (bad || p.quiet || waits) {
      this.s.unheard = [...(this.s.unheard ?? []), l].slice(-LINES_KEPT);
      this.news.unheard.push(l);
      this.touch("unheard");
      if (waits) {
        this.s.held = [...(this.s.held ?? []), l.id].slice(-LINES_KEPT);
        this.touch("held");
        this.toRead.push({ id: l.id, text });
      } else if (bad) this.strike(p, now, l);
      return;
    }
    this.s.lines = [...this.s.lines, l].slice(-LINES_KEPT);
    this.news.lines.push(l);
    this.touch("lines");
  }
  /** What some of them mean (worker.ts asks): everybody has them, or nobody but whoever said it. Null is that nobody could say in time, and the filter's word stands. */
  read(all: [id: number, m: Meant | null][], now: number) {
    const held = new Set(this.s.held ?? []);
    for (const [id, m] of all) {
      if (!held.delete(id)) continue;
      const l = this.s.unheard?.find((x) => x.id === id);
      const p = this.person(l?.who);
      if (!l || !p || p.quiet || p.out || m?.hate) this.untapped([id]);
      // Silenced or taken out while it was being read, and it's theirs alone.
      if (!l || !p || p.quiet || p.out) continue;
      const drop = () => (this.s.unheard = this.s.unheard!.filter((x) => x !== l));
      if (!m?.hate) {
        drop();
        this.s.lines = [...this.s.lines, l].sort((a, b) => a.id - b.id).slice(-LINES_KEPT);
        this.news.lines.push(l);
        this.news.late.add(id);
      } else if (this.public) {
        // Read wrong now and then, so only what it's sure of counts towards the third.
        if (m.sure) this.strike(p, now, l);
      } else {
        // Among friends it's said that it won't go, and it's back in their box: off their phone, or never on it if that's not gone round yet.
        drop();
        this.news.unheard = this.news.unheard.filter((x) => x !== l);
        for (const c of this.conns.values()) if (c.who === p.id) (this.say(c.id, { gone: [id] }, now), this.no(c, "say", "word", now));
      }
    }
    this.s.held = [...held];
    this.touch("held", "lines", "unheard");
  }
  /** The third time is the last anybody hears of them tonight. */
  private strike(p: Person, now: number, l: Line) {
    p.strikes = (p.strikes ?? 0) + 1;
    this.touch("people");
    if (!p.quiet && p.strikes >= TROUBLE.strikes) this.silence(p, "words", now, l);
  }
  /** Emoji nobody else ever had, or that were taken back, aren't in the night's record. */
  private untapped(lines: number[]) {
    if (!this.s.emoji?.some((x) => lines.includes(x.id))) return;
    this.s.emoji = this.s.emoji.filter((x) => !lines.includes(x.id));
    this.touch("emoji");
  }
  /** Everything somebody's said, heard or not. */
  private byOf = (p: Person) => [...this.s.lines, ...(this.s.unheard ?? [])].filter((l) => l.who === p.id);

  // ---- trouble among strangers ----

  /** Nobody hears them for the night, here or in another lobby, by another name on the same connection either. They play on, and nothing says so. */
  private silence(p: Person, why: "words" | "reports", now: number, about?: Line) {
    this.quieten(p, why, now);
    this.note({ k: "quiet", why, ...(why === "reports" && { by: this.reporters(p.id).length }) }, p, now, about);
  }
  private quieten(p: Person, why: "words" | "reports" | "desk", now: number) {
    p.quiet = { t: now, why };
    this.tell(p);
    if (!this.s.hushed?.includes(p.ip)) this.s.hushed = [...(this.s.hushed ?? []), p.ip];
    this.touch("people", "hushed");
  }
  /** The desk's Silence, for somebody who's been reported: as if they'd been stopped three times. */
  silenced(id: string, now: number): boolean {
    const p = this.person(id);
    if (!p || p.quiet) return false;
    this.quieten(p, "desk", now);
    return true;
  }
  /** Heard again (the desk's Undo). What they've said meanwhile stays theirs. */
  unsilence(id: string): boolean {
    const p = this.person(id);
    if (!p?.quiet) return false;
    delete p.quiet;
    delete p.strikes;
    this.tell(p);
    this.s.hushed = (this.s.hushed ?? []).filter((x) => x !== p.ip);
    this.s.reports = (this.s.reports ?? []).filter((x) => x.who !== id);
    this.touch("people", "hushed", "reports");
    return true;
  }
  private note(x: Pick<Note, "k" | "why" | "by">, p: Person, now: number, about?: Line) {
    const all = [...this.s.lines, ...(this.s.unheard ?? [])].sort((a, b) => a.id - b.id);
    const line = about ?? all.filter((l) => l.who === p.id).at(-1);
    const said = (l: Line) => `${this.person(l.who)?.name ?? ""}: ${l.text}`;
    const before = line ? all.filter((l) => l.id < line.id).slice(-2).map(said) : [];
    this.notes.push({ ...x, t: now, who: p.id, name: p.name, ...(p.mark && { mark: p.mark }), ...(line && { line: line.text }), ...(before.length && { before }) });
  }
  /** Who's said so: one voice a connection. */
  private reporters = (id: string) => [...new Set((this.s.reports ?? []).filter((r) => r.who === id).map((r) => this.person(r.by)?.ip))];
  private report(p: Person, m: Extract<In, { k: "report" }>, now: number) {
    const x = this.person(m.who);
    const had = this.s.reports ?? [];
    if (!this.public || !x || x.id === p.id || had.some((r) => r.by === p.id && r.who === x.id) || had.filter((r) => r.by === p.id).length >= 10) return;
    const line = this.s.lines.find((l) => l.id === m.line && l.who === x.id);
    // Somebody who's only just come has their own Hide. It counts from whoever's been here a while, or was here first; and never from their own connection.
    if ((now - p.came < TROUBLE.been && p.came >= x.came) || p.ip === x.ip) return;
    this.s.reports = [...had, { who: x.id, by: p.id, ...(line && { line: line.id }) }];
    this.touch("reports");
    this.note({ k: "report", by: this.reporters(x.id).length }, x, now, line);
    if (x.quiet || this.reporters(x.id).length < reportsOf(this.present().length)) return;
    this.silence(x, "reports", now, line);
    // What they were reported for goes from everybody's phone but theirs.
    const about = new Set(this.s.reports.filter((r) => r.who === x.id).map((r) => r.line));
    const gone = this.s.lines.filter((l) => l.who === x.id && about.has(l.id));
    if (!gone.length) return;
    this.s.lines = this.s.lines.filter((l) => !gone.includes(l));
    this.s.unheard = [...(this.s.unheard ?? []), ...gone];
    this.news.gone.push(...gone);
    this.untapped(gone.map((l) => l.id));
    this.touch("lines", "unheard");
  }
  /** One of three, to a play. It's one each a play, the last they tapped. */
  private cheer(p: Person, m: Extract<In, { k: "cheer" }>, now: number) {
    if (![0, 1, 2].includes(m.e) || !/^\d{6,24}$/.test(m.p ?? "") || this.s.meta.started == null || p.hush || now - (p.cheeredAt ?? 0) < TROUBLE.cheer || (p.cheers ?? 0) >= TROUBLE.cheers) return;
    p.cheeredAt = now;
    p.cheers = (p.cheers ?? 0) + 1;
    const all = (this.s.cheers ??= {});
    all[m.p] = [...(all[m.p] ?? []).filter(([who]) => who !== p.id), [p.id, m.e]];
    newest(all);
    if (all[m.p]) this.news.cheers.add(m.p);
    this.touch("cheers");
  }

  /** From our own server: what Reddit made of a play, one of them, or one from each side on a score. It's held to what a person's words are, and a room
   *  that's talking has no need of it. */
  said(items: { p: string; big?: boolean; all: Reddit[] }[], now: number, stream?: unknown) {
    const had = (this.s.reddit ??= {});
    const fan = (x: Reddit): Reddit[] => {
      const t = textOf(x?.text);
      return "text" in t && t.text === x.text && /^\d{1,6}$/.test(x.team) && /^\w{2,24}$/.test(x.sub) && Number.isFinite(x.at) && x.at < now + 60_000 ? [{ team: x.team, sub: x.sub, text: t.text, at: x.at, ...(x.unliked === true && { unliked: true as const }) }] : [];
    };
    for (const { p, big, all } of items) {
      if (!this.hears || this.s.meta.started == null || !/^\d{6,24}$/.test(p ?? "") || had[p] || !Array.isArray(all)) continue;
      const fine = all.slice(0, big ? 2 : 1).flatMap(fan);
      if (!fine.length || (!big && this.s.lines.filter((l) => l.t > fine[0].at - 60_000).length >= TALKING)) continue;
      had[p] = fine;
      this.news.reddit.add(p);
      this.touch("reddit");
    }
    newest(had);
    for (const k of this.news.reddit) if (!had[k]) this.news.reddit.delete(k);
    if (this.hears && this.s.meta.started != null) this.stream(stream, fan);
  }
  /** The fans' own stream. However much the room's talking: whoever has it on the page asked for all of it. It isn't worth a row by itself, twice a minute all night: a room that sleeps on
   *  it has the next half minute's soon enough. (A private room's asleep between any two messages, and is told far less: it's written.) */
  private stream(all: unknown, fan: (x: Reddit) => Reddit[]) {
    if (!Array.isArray(all)) return;
    const key = (x: Reddit) => `${x.sub}/${x.at}/${x.text}`;
    const known = new Set(this.s.fans?.map(key));
    const more = all.slice(0, STREAM / 2).flatMap(fan).filter((x) => !known.has(key(x)) && known.add(key(x)));
    if (!more.length) return;
    this.s.fans = [...(this.s.fans ?? []), ...more].slice(-STREAM);
    this.news.fans.push(...more);
    this.news.any = true;
    (this.public ? this.loose : this.dirty).add("fans");
  }

  // ---- playing along ----

  /** In on something, till it begins. What it comes to is every phone's to work out, from the game's own plays. */
  private pick(p: Person, m: Extract<In, { k: "pick" }>, now: number) {
    if (!ALONG.includes(m.g) || !Array.isArray(m.x) || this.s.meta.started != null || this.s.meta.ended) return;
    const by = { ...this.s.picks?.[m.g] };
    if (!m.x.length) delete by[p.id];
    else {
      const x = m.g === "squares" ? this.square(p.id, m.x[0], by) : fits(m.g, m.x);
      if (!x) return this.touchPicks(p);
      by[p.id] = { x, t: now };
    }
    this.s.picks = { ...this.s.picks, [m.g]: by };
    this.touchPicks(p);
  }
  private touchPicks(p: Person) {
    (this.news.picks ??= new Set()).add(p.id);
    this.touch("picks");
  }
  /** The one they tapped, if nobody has it; or any that nobody has. */
  private square(id: string, x: unknown, by: Record<string, Picked>): string[] | null {
    const taken = new Set(Object.entries(by).flatMap(([who, p]) => (who === id ? [] : p.x)));
    if (x !== "deal") return typeof x === "string" && /^\d{1,2}$/.test(x) && !taken.has(String(Number(x))) ? [String(Number(x))] : null;
    const free = Array.from({ length: 100 }, (_, i) => String(i)).filter((c) => !taken.has(c));
    return free.length ? [free[Math.floor(this.port.random() * free.length)]] : null;
  }

  // ---- trivia: the lobby's, and half-time's ----

  private tellQuiz() {
    this.news.quiz = true;
    this.touch("quiz");
  }
  private quizzed(ids: string[], now: number) {
    this.s.quiz = { ids, k: -1, t: 0, closes: 0, shut: now, in: [], said: {}, ans: {}, next: now + QUIZ.first, idle: 0 };
    this.tellQuiz();
    // Which they are goes round once, now, and to whoever comes in later.
    for (const x of this.conns.values()) if (this.person(x.who) && !this.person(x.who)!.out) this.say(x.id, { quiz: this.pubQuiz(true) }, now);
  }
  /** A tap on one of the two. It can be changed till the time's up, and it's the last one's time that counts. */
  private tapped(p: Person, m: Extract<In, { k: "t" }>, now: number) {
    const q = this.s.quiz;
    const r = this.round;
    if (!q || q.shut || m.n !== q.k || (m.a !== 0 && m.a !== 1) || now > q.closes + GRACE_MS || (this.s.meta.started != null && !(r && q.k >= r.k))) return;
    q.ans[p.id] = [m.a, Math.max(0, Math.min(r ? HALF.ask : QUIZ.ask, now - q.t))];
    if (!q.in.includes(p.id)) q.in.push(p.id);
    this.quizEarly(now);
    this.tellQuiz();
  }
  /** Everybody's in: nobody waits out a clock. */
  private quizEarly(now: number) {
    const q = this.s.quiz!;
    const r = this.round;
    // Two gone by without them, and they were here for both: they're watching. (At half-time, whoever's just back has as long as whoever's just come.)
    const by = (k: number, p: Person) => q.said[k]?.some((x) => x[0] === p.id);
    const here = this.present().filter((p) => q.in.includes(p.id) || q.k - (r?.k ?? 0) < 2 || by(q.k - 1, p) || by(q.k - 2, p) || q.t - (r ? p.since : p.came) < JUST_MS);
    if (here.length && here.every((x) => q.ans[x.id])) q.closes = Math.min(q.closes, now + (r ? 1_200 : 700));
  }
  private quizShut(now: number) {
    const q = this.s.quiz!;
    q.shut = now;
    q.said[q.k] = Object.entries(q.ans).map(([id, [a, ms]]) => [id, a, ms]);
    const took = q.said[q.k].map((x) => x[2]).sort((a, b) => a - b);
    q.idle = took.length ? 0 : q.idle + 1;
    const r = this.round;
    if (r) {
      const read = now + (took.length ? HALF.closed : 0) + HALF.told;
      // The last of them, or nobody's playing: that's the round.
      if (q.k + 1 >= r.k + r.of || q.idle >= 3) (r.over = read), (q.next = null);
      else q.next = Math.max(read + HALF.gap, q.t + HALF.every);
    } else {
      // Nobody's playing, or that was the last there was: it waits for somebody to want more. (An hour before a game it ran dry in nine minutes, and the last
      // one stood there for whoever came: 2026-12-25.)
      if (q.idle >= 3 || q.k + 1 >= q.ids.length) q.rest = true;
      q.next = this.quizUp(q) + Math.max(QUIZ.least, Math.min(QUIZ.longest, (now - q.t) * QUIZ.stay));
    }
    this.news.now = true;
    this.tellQuiz();
  }
  /** When everybody's run to theirs and the answer's up. */
  private quizUp(q: NonNullable<RoomState["quiz"]>) {
    const bots = this.public && this.inIt().length < SEATS;
    return q.shut! + QUIZ.settle + (bots ? RUN.most : runOf((q.said[q.k] ?? []).map((x) => x[2]).sort((a, b) => a - b)).whole);
  }
  /** Everybody who's playing has tapped Next: on it goes, once what's up has folded away. With nobody playing, it's whoever's there. */
  private quizOn(now: number) {
    const q = this.s.quiz!;
    const here = this.present();
    const plays = here.filter((p) => [0, 1, 2].some((i) => q.said[q.k - i]?.some((x) => x[0] === p.id)));
    const of = plays.length ? plays : here;
    if (!of.length || q.next == null || !of.every((p) => q.go?.includes(p.id))) return;
    q.next = Math.min(q.next, Math.max(now, this.quizUp(q)) + QUIZ.fold);
    this.news.now = true;
  }
  private quizNext(now: number) {
    const q = this.s.quiz!;
    const r = this.round;
    this.news.now = true;
    this.tellQuiz();
    // Everybody put their phone down for the rest of it: a round isn't taken up again in the third quarter.
    if (r && now - r.t > SAME_HALF_MS) return void ((r.over = now), (q.next = null));
    Object.assign(q, { k: q.k + 1, t: now, closes: now + (r ? HALF.ask : QUIZ.ask), in: [], ans: {}, next: null });
    if (r) q.at = { ...q.at, [q.k]: now };
    delete q.shut;
    delete q.go;
  }

  /** The round that's on. */
  private get round(): Round | null {
    const r = this.s.quiz?.rounds?.at(-1);
    return r && r.over == null ? r : null;
  }
  /** It's half-time by one phone's plays, or somebody's tapped Another round. The room can't read a play, and that phone could be in the middle of a
   *  drive: one person's word starts nothing, and what two of them start between them no other phone shows till its own plays are there. */
  private halfTime(p: Person, m: Extract<In, { k: "half" }>, now: number) {
    const { meta, quiz } = this.s;
    if (meta.game.mode !== "live" || meta.started == null || now < meta.started || meta.ended || !meta.quiz || m.n !== (quiz?.rounds?.length ?? 0)) return;
    const asked = new Set(quiz?.ids.slice(0, quiz.k + 1));
    const ids = idsOf(m.ids).filter((x) => !asked.has(x)).slice(0, HALF.round + HALF.spare);
    const had = this.s.half ?? [];
    if (ids.length < HALF.least || had.some((x) => x.who === p.id) || (p.halves ?? 0) >= MOST.halves) return;
    p.halves = (p.halves ?? 0) + 1;
    this.s.half = [...had, { who: p.id, ids, t: now }];
    this.touch("half", "people");
    // Before the first there's nothing to say to anybody: it's half-time on this phone, and it mightn't be on theirs.
    if (quiz?.rounds) this.tellQuiz();
  }
  /** Whoever's said so and hasn't gone. */
  private halves = () => (this.s.half ?? []).filter((x) => ((p) => !!p && !p.out && p.line !== "left")(this.person(x.who)));
  /** Two of them, or one in ten of a crowd; the one that's there where nobody else's is, as for a break's question (`name`): somebody whose friend has
   *  put their phone down as the half ends has nobody else to say so, or to be asked. */
  private halfNeeds = () => ((here) => (here < 2 ? 1 : Math.max(2, Math.ceil(here / 10))))(this.present().length);
  /** When a round can come up on everybody's phone at once, if enough of them have said so: the half's own question has been asked, and shut and read on
   *  the phone that's furthest behind, and every television's got to half-time. Another round's waits for the last one's crown and no more. */
  private halfAt(): number | null {
    const here = this.present();
    if (!this.s.half?.length || !here.length || !this.s.meta.quiz || this.round || this.s.meta.ended) return null;
    const said = this.halves();
    const last = this.s.quiz?.rounds?.at(-1);
    // As the last of enough of them says so.
    const enough = said.findIndex((_, i) => i + 1 >= this.halfNeeds() && (here.length < 2 || this.manyLines(said.slice(0, i + 1).map((x) => x.who))));
    if (enough < 0) return null;
    const from = said[enough].t;
    const shut = this.s.calls.filter((c) => c.t > from - 3 * 60_000).map((c) => Math.max(c.closes, ...here.map((p) => this.until(c, p))) + HALF.after);
    if (last && from - last.t < SAME_HALF_MS) return Math.max(from + 1_500, last.over! + HALF.crown, ...shut);
    return Math.max(from + HALF.wait + Math.max(...here.map((p) => Math.min(BEHIND_MAX, p.behind ?? 0))) * 1_000, ...shut);
  }
  private callRound(now: number) {
    // What most of them would ask; level, the host's, and then whoever said it first. Every phone writes them out from its own numbers.
    const said = this.halves();
    const votes = (ids: string[]) => ((same) => same.length + (same.some((x) => x.who === this.s.meta.host) ? 0.5 : 0))(said.filter((x) => x.ids.join() === ids.join()));
    const { ids: all } = said.reduce((a, x) => (votes(x.ids) > votes(a.ids) ? x : a));
    // Never the two a question with points on it is between, and the half's own came up after they'd said: a tick on one of them would read as how it came out.
    const pairs = this.s.calls.map((c) => c.body.people).filter((x): x is string[] => Array.isArray(x) && x.length === 2);
    const apart = all.filter((id) => !pairs.some((two) => two.every((x) => id.split(":").includes(x))));
    const ids = (apart.length < HALF.least ? all : apart).slice(0, HALF.round);
    const q = (this.s.quiz ??= { ids: [], k: -1, t: 0, closes: 0, in: [], said: {}, ans: {}, next: null, idle: 0 });
    // The lobby's last is whatever it was as the game started.
    Object.assign(q, { ids: [...q.ids.slice(0, q.k + 1), ...ids], shut: q.shut ?? now, in: [], ans: {}, idle: 0, rest: false, next: now + HALF.title });
    q.rounds = [...(q.rounds ?? []), { k: q.k + 1, of: ids.length, t: now }];
    this.s.half = null;
    this.news.ids = this.news.now = true;
    this.touch("half");
    this.tellQuiz();
  }

  // ---- the toy ----

  private climb(p: Person, id: string, now: number) {
    const x = this.person(id);
    if (!this.s.meta.climb || this.s.meta.started != null || !x || x.out || x.id === p.id || now - (p.climbedAt ?? 0) < CLIMB_EVERY_MS) return;
    const top = topOf(this.s.on, id);
    if (now - (this.person(top)?.gotDownAt ?? 0) < REST_MS || now - (x.gotDownAt ?? 0) < REST_MS) return;
    p.climbedAt = now;
    this.s.on = climb(this.s.on, p.id, id);
    this.news.on = true;
    this.touch("on", "people");
  }
  private getOff(p: Person, now: number) {
    // Off whoever you're on, or out from under whoever's on you.
    const under = Object.keys(this.s.on).filter((k) => this.s.on[k] === p.id);
    if (!this.s.on[p.id] && !under.length) return;
    p.gotDownAt = now;
    this.s.on = off(this.s.on, p.id);
    this.news.on = true;
    this.touch("on", "people");
  }

  // ---- what's due ----

  private dues(): { at: number; run: (now: number) => void }[] {
    const { meta, calls, named, vote } = this.s;
    const out: { at: number; run: (now: number) => void }[] = [];
    for (const c of calls) if (!c.shut) out.push({ at: c.closes + GRACE_MS, run: (now) => this.shut(c, now) });
    for (const w of this.s.wants ?? []) for (const [id] of w.by) ((p) => p && (p.line === "lost" || p.line === "left") && out.push({ at: p.since + WANT_MS, run: () => this.unwant(p) }))(this.person(id));
    for (const n of named) out.push(this.lone(n) ? { at: n.t + LONE_MS, run: (now) => this.openNamed(n, now) } : { at: n.t + NAMED_MS, run: () => ((this.s.named = this.s.named.filter((x) => x !== n)), this.touch("named")) });
    if (this.public) {
      const begins = this.beginsAt();
      if (begins != null) out.push({ at: begins, run: (now) => this.begin(now) });
      // Lost this long, they've gone: the door doesn't say there's somebody in it all night.
      for (const p of this.s.people) if (p.line === "lost" && !p.out) out.push({ at: p.since + LOBBY.gone, run: () => ((p.line = "left"), this.tell(p)) });
    }
    if (meta.run?.next && !calls.some((c) => !c.shut) && !meta.ended) {
      const run = meta.run;
      out.push({
        at: run.next!,
        run: (now) => {
          const next = run.list[run.k];
          if (next) this.open(next.body, now);
          else meta.ended = now;
          run.next = null;
          this.tellMeta();
        },
      });
    }
    const q = this.s.quiz;
    const r = this.round;
    if (q && (meta.started == null || r) && !meta.ended) {
      if (!q.shut) out.push({ at: q.closes + GRACE_MS, run: (now) => this.quizShut(now) });
      // Two of you and somebody playing, in the lobby. At half-time it goes on with whoever's there: a phone that's been put down stops nobody. A room
      // with nobody looking at it stays asleep.
      else if (q.next && !q.rest && meta.quiz && q.k + 1 < q.ids.length && this.present().length > (r || this.public ? 0 : 1)) out.push({ at: q.next, run: (now) => this.quizNext(now) });
    }
    const half = this.halfAt();
    if (half != null) out.push({ at: half, run: (now) => this.callRound(now) });
    if (vote && !vote.came) out.push({ at: vote.ends, run: (now) => this.voted(this.enough(), now) });
    const h = this.host;
    if (meta.started == null && !meta.keys && h && (h.line === "lost" || h.line === "left")) {
      const next = this.present().sort((a, b) => a.came - b.came)[0];
      if (next) out.push({ at: h.since + (h.line === "left" ? 0 : STAND_IN_MS), run: () => ((meta.keys = next.id), this.tellMeta()) });
    }
    return out;
  }
  /** When there's next something to do with nobody saying anything; its end, if nothing sooner. */
  nextAt(): number {
    return Math.min(this.diesAt(), ...this.dues().map((d) => d.at));
  }
  diesAt() {
    const { opened, game, closes } = this.s.meta;
    return closes ?? Math.max(opened, game.mode === "live" ? game.starts : 0) + LIVES_MS[game.mode];
  }
  tick(now: number) {
    for (let i = 0; i < 50; i++) {
      const d = this.dues().filter((x) => x.at <= now).sort((a, b) => a.at - b.at)[0];
      if (!d) return;
      d.run(now);
    }
  }
}

/** What's kept by the play is the newest plays': one's number is bigger the later it is. */
function newest(all: Record<string, unknown>) {
  for (const k of Object.keys(all).sort((a, b) => a.length - b.length || a.localeCompare(b)).slice(0, -CHEERED)) delete all[k];
}
/** A pick as it's kept: ids and nothing that could be read. Three players; a side; a side, a player, over or under and the number it was; three again. */
function fits(g: Along, x: unknown[]): string[] | null {
  const id = (v: unknown): v is string => typeof v === "string" && /^\d{1,12}$/.test(v);
  if (g === "few" || g === "td") return x.length === 3 && x.every(id) && new Set(x).size === 3 ? (x as string[]) : null;
  if (g === "winner") return x.length === 1 && id(x[0]) ? (x as string[]) : null;
  return g === "three" && x.length === 4 && id(x[0]) && id(x[1]) && (x[2] === "over" || x[2] === "under") && typeof x[3] === "string" && /^\d{1,3}(\.5)?$/.test(x[3]) ? (x as string[]) : null;
}
/** Trivia as a phone names it: what each is about and nothing that could be read, never one twice. */
const idsOf = (x: unknown): string[] => [...new Set((Array.isArray(x) ? x : []).filter((id): id is string => typeof id === "string" && /^[A-Za-z]{2,40}:\d{1,12}:\d{1,12}$/.test(id)))];
/** The most there can be on one (protocol.ts BET). */
function mostOn(b: Body): number {
  const chips = (b.make as { chips?: unknown } | null | undefined)?.chips;
  return Array.isArray(chips) && chips.length && chips.every((n) => whole(n, 1, BET.all)) ? Math.min(BET.all, 2 * Math.max(...(chips as number[]))) : BET.was;
}
/** A kind of question there is, of this game's own sport's. Which of them anybody can ask for, and whether it fits when its turn comes, is the phones' to say: one that none of them has is asked as the
 *  nearest to it (src/lib/sports/ask-pace.ts). */
const canAsk = (x: unknown, league: string): x is string => ((sport) => (x === "drive" ? sport === "football" : (QUICK as readonly unknown[]).includes(x) && (x as string).startsWith(`${sport}-`)))(league.split("/")[0]);
const pageOf = (m: { v?: unknown }): { v?: number } => (whole(m.v, 1, 99) ? { v: m.v as number } : {});
/** A question a room will pass on: small, about something, with whole odds. What it asks, the phones check. */
function sane(b: unknown): b is Body {
  const x = b as Body;
  if (!x || typeof x !== "object" || !said(x.id, 40) || !said(x.text, 160) || !Number.isFinite(x.at)) return false;
  const odds = Object.values((x.odds ?? {}) as Record<string, unknown>);
  return odds.length === 2 && odds.every((n) => whole(n, 1, 99)) && (odds[0] as number) + (odds[1] as number) === 100 && JSON.stringify(x).length < 1_600;
}
