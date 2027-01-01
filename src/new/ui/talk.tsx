"use client";

import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronUp, Clock, Loader, X } from "lucide-react";
import { countWords, foldTalk, footFor, isQuiet, nextNow, plainSince, readNext, standsFor, tallOf, topOf, TWO_LINES, type Count, type Placed, type Stretch } from "@/lib/talk";
import type { RedditComment } from "@/lib/server/reddit";
import type { RedditWindow } from "../data";
import { inkOf } from "../games";
import { inHand } from "../in-hand";
import { Avatar, usePersonColour } from "./bars";
import { RedditBody } from "./live-chat";
import { onlyEmoji } from "@/play/room/emoji";
import { pieces, type NameCover } from "./name-cover";
import type { Finder } from "./reddit-find";
import { AMOUNTS, RedditPanel, useAmount, useSilenced, type PanelThread } from "./reddit-panel";

// The watch along's talk (docs/PLAN-watch-along-talk.md): one conversation, and people always win. A show's watch along and a game's draw
// it alike, as one list in order of time. What friends say keeps its place, on a plate with a face; Reddit between two of them is one row that
// opens where it is; since the last of them it's plain lines, as many as leave their words in sight, over a row that opens the rest. With no
// friends there it's plain lines all the way back, and a poll or a result is one more of them (1142, 1175). The rules are src/lib/talk.ts; this draws
// them and holds the list still: at the newest while you're there, and where you left it when you aren't.

export type TalkLine = {
  key: string;
  /** Where it sits, in ms (the episode's clock, or a game's), and the words for that. */
  place: number;
  when: string;
  /** Arrived after the talk opened: it rises in. */
  fresh: boolean;
  /** What a person said, or anything else (a result, a call, a covered one), drawn by whoever has it. */
  person?: { id: string; name: string; mine: boolean; body: React.ReactNode; onTakeBack?: () => void };
  node?: React.ReactNode;
};
/** Reddit's part: what's come (in order, up to your moment), the count between two places, and the read behind "See all". */
export type TalkReddit = {
  said: Placed[];
  count: (from: number, to: number) => Count;
  /** Nothing from this place on is counted (your moment; a covered result's). */
  end: number;
  threads: PanelThread[];
  /** The first look for threads is in; it couldn't be had. */
  ready: boolean;
  failed?: boolean;
  /** More's on its way (1199): "first", there's nothing of it here yet; "more", what's here is from before where you are. And what was said earlier still is. */
  coming?: "first" | "more" | null;
  earlier?: boolean;
  /** Nobody's said anything yet: when the first is ("at 1:54", "in 3 min"), or null where that isn't known. Left out once somebody has. */
  wait?: string | null;
  /** A place's moment in the thread's own time, and back; a part of the thread, whole. */
  momentOf: (place: number) => number;
  placeOf: (at: number) => number;
  read: (win: RedditWindow) => Promise<RedditComment[]>;
  /** On a game, each team's subreddit's colour (hex, lower-case names), and your own team's subreddit. */
  tints?: Record<string, string | null>;
  mine?: string | null;
};

const ORANGE = "#ff4500";
/** Whose fans are talking: a comment's dot is its team's colour on a game, Reddit's orange on a show. `mine`: your own team's. */
const Dots = createContext<{ of: (sub: string) => string; mine: string | null }>({ of: () => ORANGE, mine: null });
function Dot({ sub, className = "" }: { sub: string; className?: string }) {
  return <i aria-hidden className={`size-2 flex-none rounded-full ${className}`} style={{ background: useContext(Dots).of(sub) }} />;
}

/** A link as its words, or the site it's to: a picture's address ran three lines of letters. */
const linked = (t: string) =>
  t.replace(/(?<!!)\[([^\]]+)\]\(https?:[^)\s]+\)/g, "$1").replace(/(?<!\()https?:\/\/(?:www\.)?([^/\s)]+)[^\s)]*/g, (_, site: string) => (/redd\.it$|imgur/.test(site) ? "(a picture)" : site));
/** Reddit's stars and tildes round a word taken out. */
const plain = (t: string) =>
  linked(t)
    .replace(/(?<!\\)(\*{1,3}|~~)(\S[^*~]*?)\1/g, "$2")
    // The slash that kept a mark from being one ("5\* chef").
    .replace(/\\([*_~^#>\\])/g, "$1");
/** A comment's words on one line, its line breaks and markup taken out. */
const flat = (t: string) =>
  plain(t.replace(/!\[[^\]]*\]\([^)]*\)/g, "GIF"))
    .replace(/\s+/g, " ")
    .trim();
/** Nothing but an emoji or a few is as large as people know it from their messages, as it is in a room (play/room/foot.tsx Words). */
const said = (body: React.ReactNode) => ((n) => (n ? <span data-only-emoji={n} className={`inline-block align-middle leading-[1.15] ${n > 3 ? "text-num" : "text-headline-card"}`}>{body}</span> : body))(typeof body === "string" ? onlyEmoji(body) : 0);
/** Taking a comment down, where whoever's here may (a lobby's watch along: ../lobbies/watching.tsx): one tap, on a line that's open. Null: nobody's offered it. */
export const TakeDown = createContext<((id: string) => void) | null>(null);
type Words = { text: (t: string) => string; cover: NameCover | null };
/** ...and what's covered (a spoiler tag, a hidden name) still covered: a row can't be the way round a cover. */
function OneLine({ body, text, cover }: { body: string } & Words) {
  return pieces(text(flat(body)), cover).map((p, i) =>
    p.kind === "plain" ? (
      p.text
    ) : (
      <span key={i} role="img" data-cover={p.kind} aria-label={p.kind === "spoiler" ? "a spoiler" : "a name"} className="held-hatch rounded-[2px] text-transparent select-none">
        {" ".repeat(Math.max(1, Math.round(p.text.length / 2)))}
      </span>
    )
  );
}

/** Where it starts, in a line across the talk: what's over it was said before anybody had seen any of it. */
export const Begins = ({ children }: { children: React.ReactNode }) => (
  <li data-talk-begins className="flex items-center gap-3 py-1 text-detail font-bold text-foreground before:h-px before:flex-1 before:bg-edge/50 before:content-[''] after:h-px after:flex-1 after:bg-edge/50 after:content-['']">
    {children}
  </li>
);

// ---- on its way ----

/** How wide each one's words are, in turn: as uneven as talk is. */
const BARS = [[92, 48], [74], [88, 66], [58], [96, 34], [81], [90, 72], [66]];
/** Comments on their way, in the shape of them and where they'll be: as many as `tall` px hold (1199: an empty list looked broken). Hidden from a screen reader, which has it said. */
function Coming({ tall, top }: { tall: number; top?: boolean }) {
  const rows: number[][] = [];
  for (let i = 0, y = 0; y < tall && i < 24; i++) {
    rows.push(BARS[i % BARS.length]);
    y += BARS[i % BARS.length].length * 20 + 10;
  }
  return (
    <li data-talk-coming={top ? "earlier" : ""} {...(top ? { "data-reddit-filling": true } : {})} className="flex flex-none flex-col gap-2.5">
      <span className="sr-only">{top ? "Earlier comments coming in" : "Comments coming in"}</span>
      {rows.reverse().map((bars, i) => (
        <span key={i} data-line aria-hidden className="flex gap-2 motion-safe:animate-pulse" style={{ animationDelay: `${i * -140}ms` }}>
          <i className="mt-1.5 size-2 flex-none rounded-full bg-edge/45" />
          <span className="flex min-w-0 flex-1 flex-col">
            {bars.map((w) => (
              <span key={w} className="flex h-5 items-center">
                <i className="h-2.5 rounded-full bg-edge/30" style={{ width: `${w}%` }} />
              </span>
            ))}
          </span>
        </span>
      ))}
    </li>
  );
}

// ---- the lines ----

const RISE = "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]";

/** A person's message: their face where a time used to be, their name in their colour, the time beside it. `tight`: within seconds of the
 *  one before, a smaller face and the words beside the name, so twelve typing at once still fit. */
function PersonLine({ k, p, when, fresh, tight }: { k: string; p: NonNullable<TalkLine["person"]>; when: string; fresh: boolean; tight: boolean }) {
  const colour = usePersonColour(p.id);
  const rise = fresh ? RISE : "";
  if (p.mine)
    return (
      <li data-k={k} data-talk-person={p.name} data-chat-mine className={`flex flex-col items-end gap-0.5 ${rise}`}>
        <span className="flex max-w-[86%] items-start gap-1">
          {p.onTakeBack && (
            <button type="button" data-take-back onClick={p.onTakeBack} aria-label="Take it back" className="relative -my-1 grid size-9 flex-none place-items-center text-muted-foreground before:absolute before:-inset-1 before:content-['']">
              <X className="size-3.5" aria-hidden />
            </button>
          )}
          <span className="chosen min-w-0 rounded-[4px] px-2.5 py-1.5 text-row leading-[1.35] [overflow-wrap:anywhere]">{said(p.body)}</span>
        </span>
        <small className="type-num text-detail text-muted-foreground">{when}</small>
      </li>
    );
  if (tight)
    return (
      <li data-k={k} data-talk-person={p.name} data-tight className={`-mt-1.5 flex items-start gap-2 rounded-[4px] bg-card px-2.5 py-1 ${rise}`}>
        <Avatar id={p.id} name={p.name} size={20} />
        <span className="min-w-0 flex-1 text-row leading-[1.35] [overflow-wrap:anywhere]">
          <b className="mr-1.5 text-detail font-bold" style={{ color: inkOf(colour) }}>
            {p.name}
          </b>
          {said(p.body)}
        </span>
      </li>
    );
  return (
    <li data-k={k} data-talk-person={p.name} className={`flex items-start gap-2.5 rounded-[4px] bg-card px-2.5 py-2 ${rise}`}>
      <Avatar id={p.id} name={p.name} size={32} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2 text-detail font-bold leading-none" style={{ color: inkOf(colour) }}>
          {p.name}
          <span className="type-num text-detail text-muted-foreground">{when}</span>
        </span>
        <span className="mt-1 block text-row leading-[1.3] [overflow-wrap:anywhere]">{said(p.body)}</span>
      </span>
    </li>
  );
}

/** A comment. `two`: no more than two lines of it, on its own under your friends' words, so it says whose it is (the cold read took it for
 *  one of theirs). A tap opens it: whole, with the way to answer it on Reddit. */
const Comment = memo(function Comment({ c, text, cover, fresh, two, open, onOpen }: { c: RedditComment; fresh?: boolean; two?: boolean; open: boolean; onOpen: (id: string) => void } & Words) {
  const down = useContext(TakeDown);
  return (
    <div data-reddit-id={c.id} data-reddit-sub={c.sub} data-reddit-at={c.at} onClick={() => onOpen(c.id)} className={`flex flex-none gap-2 ${fresh ? "motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
      <Dot sub={c.sub} className="mt-1.5" />
      <span className="min-w-0 flex-1 text-body-small leading-[1.4] text-foreground/75 [overflow-wrap:anywhere]">
        <span className={two && !open ? "line-clamp-2" : ""}>
          {two && <span className="mr-1.5 text-detail text-muted-foreground">Reddit</span>}
          <RedditBody body={plain(c.body)} text={text} cover={cover} />
        </span>
        <a
          href={c.url}
          target="_blank"
          rel="noopener noreferrer"
          data-reddit-out
          onClick={(e) => e.stopPropagation()}
          className={open ? "mt-1 flex h-11 items-center text-detail font-bold text-foreground underline underline-offset-[3px]" : "sr-only focus:not-sr-only"}
        >
          Upvote or reply on Reddit
        </a>
        {open && down && (
          <button
            type="button"
            data-take-down={c.id}
            onClick={(e) => {
              e.stopPropagation();
              down(c.id);
            }}
            className="-mt-1 flex h-11 items-center text-detail font-bold text-foreground underline underline-offset-[3px]"
          >
            Take it down
          </button>
        )}
      </span>
      {c.score >= 5 && (
        <span data-reddit-votes={c.score} className="type-num flex flex-none items-center gap-0.5 self-start pt-1 text-detail text-muted-foreground">
          <svg viewBox="0 0 10 10" aria-hidden className="size-[9px] fill-current">
            <path d="M5 1.5 9.2 8.2H.8z" />
          </svg>
          {c.score.toLocaleString("en-US")}
          <span className="sr-only"> upvotes</span>
        </span>
      )}
    </div>
  );
  // (The list's drawn with every tick of the clock, and each read brings the same comments as new things: the same words are left alone.)
}, (a, b) => a.c.id === b.c.id && a.c.score === b.c.score && a.c.body === b.c.body && a.text === b.text && a.cover === b.cover && a.two === b.two && a.open === b.open && a.onOpen === b.onOpen);

/** The best of a stretch shown first... */
const FIRST = 6;

/** A stretch of Reddit's under somebody's words: how many, and one of them. A tap opens it in place, six of it first, then all of it, a read's
 *  worth at a time. */
function StretchRow({ s, reddit, off, open, onToggle, ...words }: { s: Stretch; reddit: TalkReddit; off: string[]; open: boolean; onToggle: () => void } & Words) {
  const mine = useContext(Dots).mine;
  const [held, setHeld] = useState<string | null>(null);
  const hold = useCallback((id: string) => setHeld((x) => (x === id ? null : id)), []);
  // All of it, as far as it's been read (`to`, the thread's own time); null: the best of it alone.
  const [whole, setWhole] = useState<{ cs: Placed[]; to: number } | null>(null);
  const [state, setState] = useState<"reading" | "failed" | null>(null);
  const to = Math.min(s.to, reddit.end);
  const counted = reddit.count(s.from, to);
  const count: Count = { ...counted, n: Math.max(counted.n, s.cs.length) };
  const one = standsFor(s.cs, mine)!;
  if (!open)
    return (
      <li data-k={s.key}>
        <button
          type="button"
          data-talk-stretch={count.n}
          aria-expanded={false}
          onClick={onToggle}
          className="nd-press relative flex h-7 w-full items-center gap-2 text-left text-detail before:absolute before:-inset-y-2 before:inset-x-0 before:content-['']"
        >
          <Dot sub={one.sub} className="opacity-60" />
          {(count.n > 1 || count.more) && <span className="flex-none text-muted-foreground">{countWords(count)} from Reddit</span>}
          <span className="min-w-0 flex-1 truncate text-foreground/75">
            <OneLine body={one.body} {...words} />
          </span>
          <ChevronRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />
        </button>
      </li>
    );
  // Its end on the thread's own clock: the last of what's here at least (live, an ad break has put your clock behind the thread's).
  const end = Math.max(reddit.momentOf(to), s.cs[s.cs.length - 1].at + 1);
  const known = whole ? [...new Map([...s.cs, ...whole.cs].map((c) => [c.id, c])).values()].filter((c) => c.at < whole.to).sort((a, b) => a.at - b.at) : topOf(s.cs, FIRST, mine);
  const more = whole ? whole.to < end : count.n > known.length;
  const done = !!whole && !more;
  const readOn = async () => {
    const from = whole?.to ?? s.cs[0].at;
    const win = readNext(from, end, (a, b) => reddit.count(Math.max(s.from, reddit.placeOf(a)), Math.min(to, reddit.placeOf(b))).n);
    const here = s.cs.filter((c) => c.at >= win.from && c.at < win.to);
    let got: Placed[] = [];
    // What's on the phone may be all there is: then nothing's asked.
    if (here.length < reddit.count(Math.max(s.from, reddit.placeOf(win.from)), Math.min(to, reddit.placeOf(win.to))).n) {
      setState("reading");
      try {
        got = (await reddit.read(win)).map((c) => ({ ...c, place: reddit.placeOf(c.at) })).filter((c) => c.at >= win.from && c.at < win.to && c.place >= s.from && c.place < to && c.score > -3 && !off.includes(c.sub.toLowerCase()));
      } catch {
        setState("failed");
        return;
      }
    }
    setState(null);
    setWhole((w) => ({ cs: [...(w?.cs ?? []), ...got], to: win.to }));
  };
  return (
    <li data-k={s.key} data-talk-stretch-open={known.length}>
      <button type="button" aria-expanded onClick={onToggle} className="flex h-11 w-full items-center gap-2 text-detail font-bold text-muted-foreground">
        {whole || known.length >= count.n ? `${countWords(done ? { n: known.length, more: false } : count)} from Reddit` : `${known.length} of ${countWords(count)} from Reddit`}
        <ChevronUp className="ml-auto size-4" aria-hidden />
      </button>
      <div className="flex flex-col gap-2.5">
        {known.map((c) => (
          <Comment key={c.id} c={c} {...words} open={held === c.id} onOpen={hold} />
        ))}
        {more && (
          <button type="button" data-talk-all disabled={state === "reading"} onClick={readOn} className="flex h-11 items-center gap-2 self-start text-detail font-bold">
            {state === "reading" && <Loader className="size-3.5 motion-safe:animate-spin" aria-hidden />}
            <span className="underline underline-offset-[3px]">{state === "failed" ? "Reddit didn't answer. Try again" : whole ? "See more" : `See all ${countWords(count)}`}</span>
          </button>
        )}
      </div>
    </li>
  );
}

const NOBODY: ReadonlySet<string> = new Set();
/** Which of Reddit's are said, at "A few" (lib/talk.ts nextNow): what's there already at once, then one at a time, each there from then on.
 *  `hold`: one you've opened, or you're paused: nothing new till that's over. */
function useAFew(cs: Placed[], on: boolean, mine: string | null, hold: boolean): ReadonlySet<string> {
  const [chosen, setChosen] = useState(NOBODY);
  const ref = useRef({ cs, mine, hold });
  useEffect(() => {
    ref.current = { cs, mine, hold };
  });
  const any = cs.length > 0;
  const kept = useRef({ seen: new Set<string>(), chosen: new Set<string>() });
  useEffect(() => {
    if (!on || !any) return;
    let t = 0;
    const next = () => {
      const { cs, mine, hold } = ref.current;
      const { seen, chosen } = kept.current;
      const got = nextNow(cs, seen, chosen, mine, hold);
      for (const c of got?.show ?? []) chosen.add(c.id);
      if (got?.show.length) setChosen(new Set(chosen));
      t = window.setTimeout(next, got?.wait ?? 1200);
    };
    t = window.setTimeout(next, 0);
    return () => window.clearTimeout(t);
  }, [on, any]);
  return chosen;
}

/** Whether the talk's gone quiet: by its clock (`here`), and by yours since the last message came. */
function useQuiet(here: number, last: { key: string; place: number; fresh: boolean } | null) {
  const [came, setCame] = useState({ key: last?.key ?? null, wall: -Infinity });
  const [now, setNow] = useState(() => Date.now());
  // One that's come since it opened counts from when it did; the last one there already, from its own place.
  if ((last?.key ?? null) !== came.key) setCame({ key: last?.key ?? null, wall: last?.fresh ? now : -Infinity });
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 2000);
    return () => window.clearInterval(t);
  }, []);
  return isQuiet(here, last?.place ?? null, now - came.wall);
}

/** How much of Reddit: a word on the talk's edge, and the way to its threads. */
function AmountWord({ amount, none, open, onOpen }: { amount: (typeof AMOUNTS)[number]["k"]; none: boolean; open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-talk-reddit={amount}
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={onOpen}
      className="nd-press relative z-[6] ml-auto flex h-10 flex-none items-center gap-1.5 pl-2 text-detail font-bold text-muted-foreground before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']"
    >
      {/* (Its room is who's here's, on the narrowest phones: the word after it says the same.) */}
      <i aria-hidden className={`size-1.5 rounded-full max-[359px]:hidden ${amount === "off" || none ? "bg-edge" : "bg-[#ff4500]"}`} />
      Reddit {/* (With none, the talk's foot says so, and has the way to add one.) */}
      {!none && <span className="text-foreground">{AMOUNTS.find((x) => x.k === amount)!.word.toLowerCase()}</span>}
      <ChevronDown className="size-4" aria-hidden />
    </button>
  );
}

/** The rows drawn: this many, the newest, and this many more each time you've read nearly back to the first of them. */
const [DRAWN, MORE] = [140, 120];

/** A line of the talk and how far over the list's foot it stood: the words keep their place on the phone from there, whatever the top's height. */
type ReadTo = { k: string; up: number };
const isReadTo = (x: unknown) => typeof (x as ReadTo | null)?.k === "string" && Number.isFinite((x as ReadTo).up);

export function Talk({
  lines,
  here,
  reddit,
  pane,
  list,
  text,
  cover,
  left,
  empty,
  over,
  hidden = false,
  still = false,
  attrs,
  finder,
  onPanel,
}: {
  lines: TalkLine[];
  /** Your moment, as a place. */
  here: number;
  reddit: TalkReddit;
  pane: React.RefObject<HTMLDivElement | null>;
  list: React.RefObject<HTMLOListElement | null>;
  /** On the talk's edge, across from Reddit's word. */
  left?: React.ReactNode;
  /** What's said with nothing in it, and nothing on its way. */
  empty?: React.ReactNode;
  /** Over the talk (a call that asks). */
  over?: React.ReactNode;
  /** Out of sight, while you set where you are: it could be ahead of your screen. */
  hidden?: boolean;
  /** Whose list it is, on the list (the checks' handles). */
  attrs?: Record<`data-${string}`, boolean>;
  /** Paused: what Reddit's saying now stands still too. */
  still?: boolean;
  /** Finding another thread, in Reddit's panel. Null for somebody who adds none here (a guest, by a friend's letters): then with no thread there's nothing said
   *  of Reddit at all. */
  finder: Finder | null;
  onPanel?: (open: boolean) => void;
} & Words) {
  const [amount, setAmount] = useAmount();
  const [silenced] = useSilenced();
  // Every thread here switched off: Reddit's off, for as long as that's so.
  const allOff = reddit.threads.length > 0 && reddit.threads.every((t) => silenced.includes(t.sub.toLowerCase()));
  const [panel, setPanel] = useState<"main" | "find" | null>(null);
  const openPanel = (x: "main" | "find" | null) => {
    setPanel(x);
    onPanel?.(x != null);
  };
  const inks = JSON.stringify(reddit.tints ?? {});
  const mine = reddit.mine ?? null;
  const dots = useMemo(() => {
    const of = JSON.parse(inks) as Record<string, string | null>;
    return { of: (s: string) => (of[s.toLowerCase()] ? `color-mix(in oklab, #${of[s.toLowerCase()]} 68%, white)` : ORANGE), mine };
  }, [inks, mine]);
  const words: Words = { text, cover };

  const [room, setRoom] = useState(0);
  const [wide, setWide] = useState(412);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    // While the shelf over it folds, its height moves every frame: the newest stays at the foot (the list's own observer), and what fits is
    // worked out once it's still.
    let t: number | undefined;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t);
      t = window.setTimeout(size, 70);
    });
    const size = () => {
      setRoom(el.clientHeight);
      setWide(el.clientWidth);
    };
    size();
    ro.observe(el);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
    };
  }, []);

  const said = amount === "off" ? NONE : reddit.said;
  const placed = lines.map((l) => ({ key: l.key, place: l.place, when: l.when, fresh: l.fresh, person: !!l.person, of: l }));
  const people = lines.filter((l) => l.person);
  const latest = people[people.length - 1] ?? null;
  const quiet = useQuiet(here, latest && { key: latest.key, place: latest.place, fresh: latest.fresh });
  const alone = !latest;
  // A comment you've opened: it stays, whole, until it's closed.
  const [held, setHeld] = useState<string | null>(null);
  const hold = useCallback((id: string) => setHeld((x) => (x === id ? null : id)), []);
  const chosen = useAFew(said, amount === "few" && !hidden, mine, held != null || still);
  const picked = useCallback((c: Placed) => amount !== "few" || chosen.has(c.id), [amount, chosen]);

  // ---- one list, kept to its newest until you scroll back ----
  // Where you'd read back to, when the phone closed the app in the middle (in-hand.ts): that line, put back where it was as soon as it's here.
  const [wasAt, setWasAt] = useState(() => inHand.read<ReadTo>("read", isReadTo));
  const wasOn = useRef(wasAt);
  const readTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(readTimer.current), []);
  const pinned = useRef(true);
  const topWas = useRef(0);
  const touching = useRef(false);
  const tops = useRef(new Map<string, number>());
  const [away, setAway] = useState({ below: 0, above: false, back: false });
  // At the newest, with no finger on it: only then does anything fold, or go off the top.
  const [atNow, setAtNow] = useState(true);
  const tell = useCallback(() => setAtNow(pinned.current && !touching.current), []);
  const more = useRef<() => void>(() => {});
  const mark = useCallback(() => {
    const el = list.current;
    const m = new Map<string, number>();
    for (const row of el?.querySelectorAll<HTMLElement>("[data-k]") ?? []) m.set(row.dataset.k!, row.offsetTop - el!.scrollTop);
    tops.current = m;
  }, [list]);
  const look = useCallback(() => {
    const el = list.current;
    if (!el) return;
    // Only your own scroll back lets go of the newest; a row arriving never does.
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 30) pinned.current = true;
    else if (el.scrollTop < topWas.current - 1) pinned.current = false;
    topWas.current = el.scrollTop;
    tell();
    mark();
    const box = el.getBoundingClientRect();
    const at = [...el.querySelectorAll<HTMLElement>("[data-talk-person]")].map((r) => r.getBoundingClientRect());
    const next = pinned.current ? { below: 0, above: false, back: false } : { back: el.scrollHeight - el.scrollTop - el.clientHeight > 90, below: at.filter((r) => r.top > box.bottom - 24).length, above: at.some((r) => r.bottom < box.top + 8) };
    setAway((x) => (x.below === next.below && x.above === next.above && x.back === next.back ? x : next));
    window.clearTimeout(readTimer.current);
    readTimer.current = window.setTimeout(() => {
      more.current();
      if (wasOn.current) return;
      // Somebody's own words, where one's in view: Reddit's rows are folded together anew each time.
      const seen = pinned.current ? [] : [...tops.current].filter(([, y]) => y >= 0 && y < el.clientHeight);
      const [k, y] = seen.find(([key]) => key.startsWith("c:")) ?? seen[0] ?? [];
      inHand.put("read", k === undefined ? null : { k, up: el.clientHeight - y });
    }, 300);
  }, [list, mark, tell]);
  const settle = useCallback(() => {
    const el = list.current;
    if (el && pinned.current && !touching.current) el.scrollTo({ top: el.scrollHeight, behavior: "instant" });
  }, [list]);

  // Reddit's plain lines' room, under what friends last said. They keep their two lines in the moment after someone speaks, before anyone on Reddit
  // has; it never changes with a finger on the talk.
  const lately = said.length > 0 && said[said.length - 1].place > here - 90_000;
  const since = alone ? said.length > 0 : plainSince(placed, said, 1, () => 1, picked) < Infinity;
  const want = footFor({ room, amount, alone, quiet, any: since || lately, since });
  const [foot, setFoot] = useState(want);
  useEffect(() => {
    if (want === foot) return;
    const t = window.setInterval(() => !touching.current && setFoot(want), 60);
    return () => window.clearInterval(t);
  }, [want, foot]);

  const small = !alone && foot <= TWO_LINES;
  // Where the plain lines start, and the first row that's drawn. At the newest both move on by themselves; read back, they stay where they were, so
  // nothing you're reading folds or goes: it does once you're back.
  const [edge, setEdge] = useState<{ from: number; first: string | null }>({ from: Infinity, first: null });
  const from = atNow ? plainSince(placed, said, small ? Math.min(foot, 1) : foot, (c) => tallOf(c, wide), picked) : edge.from;
  const rows = foldTalk(placed, said, from, picked);
  const at = (key: string | null | undefined) => (key == null ? -1 : rows.findIndex((r) => r.key === key));
  const newestOf = Math.max(0, rows.length - DRAWN);
  const backTo = at(atNow ? wasAt?.k : edge.first);
  const start = backTo < 0 ? newestOf : Math.min(backTo, newestOf);
  const first = rows[start]?.key ?? null;
  if (atNow && (edge.from !== from || edge.first !== first)) setEdge({ from, first });
  const drawn = rows.slice(start);
  useEffect(() => {
    more.current = () => {
      const el = list.current;
      if (el && start > 0 && !pinned.current && !touching.current && el.scrollTop < 3 * el.clientHeight) setEdge((e) => ({ ...e, first: rows[Math.max(0, start - MORE)].key }));
    };
  });
  // One that comes while you're here rises in.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSettled(true), 1500);
    return () => window.clearTimeout(t);
  }, []);
  const newest = drawn.findLast((r) => r.said)?.key;

  // What's yours, just said: to the newest, wherever you'd read back to.
  const mineLast = latest?.person?.mine && latest.fresh ? latest.key : null;
  const mineWas = useRef(mineLast);
  const [openAt, setOpenAt] = useState<string | null>(null);
  // Only a change in what's drawn moves anything: the clock's own ticks draw the same rows.
  const sig = drawn.map((r) => r.key + (r.line && r.tight ? "*" : "")).join(" ");
  useLayoutEffect(() => {
    if (mineLast && mineLast !== mineWas.current) pinned.current = true;
    mineWas.current = mineLast;
    const el = list.current;
    if (!el || touching.current) return;
    const line = wasOn.current && el.querySelector<HTMLElement>(`[data-k="${CSS.escape(wasOn.current.k)}"]`);
    if (line) {
      pinned.current = false;
      el.scrollTo({ top: line.offsetTop - (el.clientHeight - wasOn.current!.up), behavior: "instant" });
      topWas.current = el.scrollTop;
      wasOn.current = null;
      setWasAt(null);
      return look();
    }
    const was = tops.current;
    if (!pinned.current) {
      // Read back: what you're reading stays under your eye, whatever comes in above it.
      const kept = [...el.querySelectorAll<HTMLElement>("[data-k]")].find((r) => (was.get(r.dataset.k!) ?? -1) >= 0);
      const d = kept ? kept.offsetTop - el.scrollTop - was.get(kept.dataset.k!)! : 0;
      if (Math.abs(d) > 0.5) el.scrollBy({ top: d, behavior: "instant" });
      topWas.current = el.scrollTop;
      return look();
    }
    settle();
    look();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // At the newest: what moved slides from where it was (transforms alone), so a stretch folding or the foot growing is one movement.
    for (const row of el.querySelectorAll<HTMLElement>("[data-k]")) {
      const from = was.get(row.dataset.k!);
      const d = from == null ? 0 : from - tops.current.get(row.dataset.k!)!;
      if (Math.abs(d) > 1 && Math.abs(d) < 900 && from! < el.clientHeight && from! + row.offsetHeight > 0) row.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.16,1,.3,1)" });
    }
  }, [settle, look, list, sig, room, foot, amount, held, openAt, mineLast, atNow]);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    // The shelf over it opens and closes at its top: the words stay where they are on the phone, read back or at the newest, and are only
    // covered or uncovered there.
    let was = el.clientHeight;
    const ro = new ResizeObserver(() => {
      const d = was - el.clientHeight;
      was = el.clientHeight;
      if (pinned.current) settle();
      else if (d) el.scrollBy({ top: d, behavior: "instant" });
      topWas.current = el.scrollTop;
      mark();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [list, settle, mark]);
  const press = () => {
    touching.current = true;
    wasOn.current = null;
    setWasAt(null);
    tell();
  };
  const lift = () => {
    touching.current = false;
    window.setTimeout(() => (settle(), tell()), 80);
  };
  const toNow = () => {
    pinned.current = true;
    tell();
    settle();
    look();
  };
  /** Between people, one at a time: up to the message before, down to the next, and at the end back to now. */
  const go = (dir: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    const box = el.getBoundingClientRect();
    const all = [...el.querySelectorAll<HTMLElement>("[data-talk-person]")];
    const to = dir > 0 ? all.find((r) => r.getBoundingClientRect().top > box.bottom - 24) : all.reverse().find((r) => r.getBoundingClientRect().bottom < box.top + 8);
    if (to) el.scrollBy({ top: to.getBoundingClientRect().top - box.top - 40, behavior });
    else if (dir > 0) toNow();
  };

  // (Its own thread isn't up yet, and what's said before it is here: nothing's missing.)
  const none = reddit.ready && !reddit.threads.length && !(reddit.said.length && reddit.said[reddit.said.length - 1].place < here);
  const on = amount !== "off" && !allOff;
  // On its way: with nothing of it here (or not drawn yet: At a few are chosen a moment after they're in), the room it will have; else a line or two under what's here already.
  const coming = on && !reddit.failed && (reddit.coming || (amount === "few" && said.length > 0 && !chosen.size));
  const comingTall = !coming ? 0 : !alone ? 20 : said.length && reddit.coming === "more" ? 60 : room;
  const waiting = on && !coming && !reddit.failed && reddit.wait !== undefined;
  const footEl = coming ? (
      <Coming tall={comingTall} />
    ) : waiting ? (
      <li data-talk-wait className="flex h-11 flex-none items-center gap-2 text-body-small text-muted-foreground">
        <Clock className="size-3.5 flex-none" aria-hidden />
        {reddit.wait ? `${alone ? "First comment" : "Reddit’s first comment"} ${reddit.wait}` : alone ? "No comments yet" : "Nothing from Reddit yet"}
      </li>
    ) : foot > 0 && (since || lately) ? (
      // (Its two lines held for whoever on Reddit's next, so nothing moves as they come.)
      small && !since && <li data-talk-now="two" aria-hidden style={{ minHeight: TWO_LINES }} className="flex-none" />
    ) : amount !== "off" && reddit.failed ? (
      <li data-talk-none="failed" className="flex h-11 flex-none items-center gap-2 text-body-small text-muted-foreground">
        <Loader className="size-3.5" aria-hidden />
        Reddit isn&rsquo;t answering. Trying again.
      </li>
    ) : amount !== "off" && none && finder ? (
      <li data-talk-none="none" className="flex-none">
        <button type="button" onClick={() => openPanel("find")} className="flex h-11 w-full items-center gap-2 text-left text-body-small text-muted-foreground">
          <i aria-hidden className="size-1.5 flex-none rounded-full bg-edge" />
          No Reddit thread found
          <span className="font-bold text-foreground underline underline-offset-[3px]">Add one</span>
        </button>
      </li>
    ) : amount !== "off" && allOff ? (
      <li data-talk-none="off" className="flex-none">
        <button type="button" onClick={() => openPanel("main")} className="flex h-11 w-full items-center gap-2 text-left text-body-small text-muted-foreground">
          <i aria-hidden className="size-1.5 flex-none rounded-full bg-edge" />
          {reddit.threads.length > 1 ? (reddit.threads.length === 2 ? "Both threads are off" : "Every thread is off") : `r/${reddit.threads[0].sub} is off`}
          <span className="font-bold text-foreground underline underline-offset-[3px]">Turn on</span>
        </button>
      </li>
    ) : null;

  return (
    <Dots.Provider value={dots}>
      <div ref={pane} style={{ flex: "1 1 0" }} className="relative flex min-h-0 flex-col">
        <div data-talk-head className="flex h-10 flex-none items-center gap-2 px-4">
          {left}
          {(finder || !none) && <AmountWord amount={allOff ? "off" : amount} none={none && amount !== "off"} open={panel != null} onOpen={() => openPanel("main")} />}
        </div>
        {/* What friends say, said once to a screen reader; Reddit's lines never interrupt it. */}
        <p aria-live="polite" data-talk-said className="sr-only">
          {!hidden && latest?.fresh && !latest.person!.mine && typeof latest.person!.body === "string" ? `${latest.person!.name}: ${latest.person!.body}` : ""}
        </p>
        <div ref={body} className={`relative min-h-0 flex-1 ${hidden ? "invisible" : ""}`}>
          <ol
            ref={list}
            data-talk
            {...attrs}
            onScroll={look}
            onTouchStart={press}
            onTouchEnd={lift}
            onTouchCancel={lift}
            aria-label="Chat"
            className="relative flex h-full flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 pb-2 [overflow-anchor:none] [&>:first-child]:mt-auto"
          >
            {on && reddit.earlier && said.length > 0 && start === 0 && <Coming top tall={said.length < 6 ? room / 2 : 90} />}
            {drawn.map((r, i) =>
              r.said ? (
                <li key={r.key} data-k={r.key} data-talk-now={r.key !== newest ? undefined : small ? "two" : "plain"} style={small && r.key === newest ? { minHeight: TWO_LINES } : undefined} className="flex-none">
                  <Comment c={r.said} {...words} fresh={settled && i >= drawn.length - 3} two={small && r.key === newest} open={held === r.said.id} onOpen={hold} />
                </li>
              ) : r.stretch ? (
                <StretchRow
                  key={r.key}
                  s={r.stretch}
                  reddit={reddit}
                  off={silenced}
                  {...words}
                  open={openAt === r.key}
                  onToggle={() => {
                    pinned.current = false;
                    tell();
                    setOpenAt((x) => (x === r.key ? null : r.key));
                  }}
                />
              ) : r.line.of.person ? (
                <PersonLine key={r.key} k={r.key} p={r.line.of.person} when={r.line.when} fresh={r.line.fresh} tight={r.tight} />
              ) : (
                <li key={r.key} data-k={r.key}>
                  <ul className="flex flex-col gap-2.5">{r.line.of.node}</ul>
                </li>
              )
            )}
            {!rows.length && !since && !coming && !waiting && empty}
            {footEl}
          </ol>
          {(away.below > 0 || away.above || away.back) && (
            <div className="absolute inset-x-0 bottom-2 z-[2] flex justify-center">
              <span className="flex h-11 items-stretch overflow-hidden rounded-full bg-plate text-detail font-bold text-plate-foreground shadow-[0_8px_20px_rgba(0,0,0,.45)]">
                {away.above && (
                  <button type="button" data-talk-up aria-label="The message before" onClick={() => go(-1)} className="nd-press grid w-12 place-items-center border-r border-border">
                    <ArrowUp className="size-4" aria-hidden />
                  </button>
                )}
                <button type="button" data-talk-down={away.below} onClick={() => go(1)} className="nd-press flex items-center gap-2 px-4">
                  {away.below > 0 ? `${away.below} from ${away.below === 1 ? "a friend" : "friends"}` : "Back to now"}
                  <ArrowDown className="size-4" aria-hidden />
                </button>
              </span>
            </div>
          )}
        </div>
        {panel && (
          <RedditPanel
            amount={amount}
            setAmount={(a) => {
              pinned.current = true;
              setAmount(a);
            }}
            threads={reddit.threads}
            dotOf={dots.of}
            finder={finder}
            start={panel}
            onClose={() => openPanel(null)}
          />
        )}
        {over}
      </div>
    </Dots.Provider>
  );
}
const NONE: Placed[] = [];
