"use client";

import { createContext, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Clock, Loader, SmilePlus, X } from "lucide-react";
import { countWords, foldTalk, footFor, isQuiet, nextNow, plainSince, readNext, tallOf, topOf, TWO_LINES, type Count, type Left, type Placed } from "@/lib/talk";
import type { RedditComment } from "@/lib/server/reddit";
import type { RedditWindow } from "../data";
import { inHand } from "../in-hand";
import { Avatar } from "./bars";
import { RedditBody } from "./live-chat";
import { onlyEmoji } from "@/play/room/emoji";
import { RedditMark } from "@/play/room/foot";
import type { NameCover } from "./name-cover";
import type { Finder } from "./reddit-find";
import { RedditPanel, useAmount, useSilenced, type PanelThread } from "./reddit-panel";

// The watch along's talk (docs/design-round/watch-along-one-spec.md, "The talk" and "Reddit"): one conversation, and people always win. A show's watch along and a game's draw it
// alike, as one list in order of time, the newest at the bottom. What friends say has their face; Reddit is quieter, with its mark: between two of them its best three and any somebody
// here put their face on, and what that leaves out is a line with its number once there's enough of it. Since the last of them it's as many as leave their words in sight, and with no
// friends there it's every one. A tap on one of Reddit's puts your face on it, where friends see it; its votes are Reddit's own, in a column of their own, and open it there. The
// rules are src/lib/talk.ts; this draws them and holds the list still: at the newest while you're there, and where you left it when you aren't.
// With no Reddit at all it's whole: friends, what's been scored or played, and your games' own lines (the access it's read by ends in the first months of 2027).

export type TalkLine = {
  key: string;
  /** Where it sits, in ms (the episode's clock, or a game's). */
  place: number;
  /** Arrived after the talk opened: it rises in. */
  fresh: boolean;
  /** What a person said, or anything else (a result, a call, a covered one), drawn by whoever has it. */
  person?: { id: string; name: string; mine: boolean; body: React.ReactNode; /** Said after their name, where there's something to say of it ("4 min behind", "only you", "Waiting to send"). */ note?: string | null; onTakeBack?: () => void };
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

/** Whose face is on which of Reddit's, by its id. `put`: yours on it, or off; null where there's nobody to see it. */
export type TalkFaces = { of: ReadonlyMap<string, { id: string; name: string }[]>; mine: ReadonlySet<string>; you: { id: string; name: string }; put: (c: RedditComment, on: boolean) => void };

/** Reddit's orange, as quiet as the rest of its line. */
const ORANGE = "#8a2f0d";
/** Whose fans are talking: a comment's mark is on its team's colour on a game, and on Reddit's orange on a show. `mine`: your own team's. */
const Dots = createContext<{ of: (sub: string) => string; team: (sub: string) => boolean; mine: string | null }>({ of: () => ORANGE, team: () => false, mine: null });

/** A link as its words, or the site it's to: a picture's address ran three lines of letters. */
const linked = (t: string) =>
  t.replace(/(?<!!)\[([^\]]+)\]\(https?:[^)\s]+\)/g, "$1").replace(/(?<!\()https?:\/\/(?:www\.)?([^/\s)]+)[^\s)]*/g, (_, site: string) => (/redd\.it$|imgur/.test(site) ? "(a picture)" : site));
/** Reddit's stars and tildes round a word taken out. */
const plain = (t: string) =>
  linked(t)
    .replace(/(?<!\\)(\*{1,3}|~~)(\S[^*~]*?)\1/g, "$2")
    // The slash that kept a mark from being one ("5\* chef").
    .replace(/\\([*_~^#>\\])/g, "$1");
/** Nothing but an emoji or a few is as large as people know it from their messages, as it is in a room (play/room/foot.tsx Words). */
const said = (body: React.ReactNode) => ((n) => (n ? <span data-only-emoji={n} className={`inline-block align-middle leading-[1.15] ${n > 3 ? "text-num" : "text-headline-card"}`}>{body}</span> : body))(typeof body === "string" ? onlyEmoji(body) : 0);
/** Taking a comment down, where whoever's here may (a lobby's watch along: ../lobbies/watching.tsx): one tap, on a line that's open. Null: nobody's offered it. */
export const TakeDown = createContext<((id: string) => void) | null>(null);
type Words = { text: (t: string) => string; cover: NameCover | null };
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

/** What somebody said: their face, their name over it, and their words, yours among them. `tight`: within seconds of the one before, a smaller face and the name beside the words, so twelve
 *  typing at once still fit. */
function PersonLine({ k, p, fresh, tight }: { k: string; p: NonNullable<TalkLine["person"]>; fresh: boolean; tight: boolean }) {
  const name = p.mine ? "You" : p.name;
  const back = p.mine && p.onTakeBack && (
    <button type="button" data-take-back onClick={p.onTakeBack} aria-label="Take it back" className="relative -my-1 ml-auto grid size-9 flex-none place-items-center text-muted-foreground before:absolute before:-inset-1 before:content-['']">
      <X className="size-3.5" aria-hidden />
    </button>
  );
  return (
    <li data-k={k} data-talk-person={p.name} data-chat-mine={p.mine || undefined} data-tight={tight || undefined} className={`flex items-start gap-2.5 ${tight ? "-mt-1" : ""} ${fresh ? RISE : ""}`}>
      <span className="grid w-8 flex-none justify-items-center">
        <Avatar id={p.id} name={p.name} size={tight ? 20 : 32} />
      </span>
      <span className="min-w-0 flex-1 text-body leading-snug [overflow-wrap:anywhere]">
        {tight ? (
          <b className="mr-1.5 text-detail font-semibold text-muted-foreground">{name}</b>
        ) : (
          <small className="block text-detail font-semibold leading-tight text-muted-foreground">
            {name}
            {p.note && <span className="font-normal">, {p.note}</span>}
          </small>
        )}
        {said(p.body)}
        {tight && p.note && <small className="ml-1.5 text-detail text-muted-foreground">{p.note}</small>}
      </span>
      {back}
    </li>
  );
}

/** About how many letters of a comment's three lines there are at the narrowest: over it, and it's measured. */
const LONG = 90;
/** One of Reddit's. `few`: with people talking, no more than three lines of it, the rest a tap on More away. A tap anywhere else on it puts your face on it, by any friend's (`hint`: the newest has
 *  the sign for that); where there's nobody to see one, it opens what can be done with it. */
const Comment = memo(function Comment({ c, text, cover, fresh, few, open, onOpen, theirs, on, hint, put }: { c: RedditComment; fresh?: boolean; few?: boolean; open: boolean; onOpen: (id: string) => void; theirs: { id: string; name: string }[]; on: { id: string; name: string } | null; hint: boolean; put: TalkFaces["put"] | null } & Words) {
  const down = useContext(TakeDown);
  const { of, team } = useContext(Dots);
  const box = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  const clamp = !!few && !open;
  useLayoutEffect(() => {
    const el = box.current;
    if (el && clamp && c.body.length > LONG) setCut(el.scrollHeight > el.clientHeight + 2);
  }, [clamp, c.body]);
  const many = theirs.length > 2;
  const faces = (
    <>
      {theirs.map((w) => (
        <span key={w.id} className="flex-none">
          <Avatar id={w.id} name={w.name} size={26} />
        </span>
      ))}
      {on && (
        <span className="tk-on flex-none">
          <Avatar id={on.id} name={on.name} size={26} />
        </span>
      )}
    </>
  );
  const tap = put ? () => put(c, !on) : () => onOpen(c.id);
  return (
    <div data-reddit-id={c.id} data-reddit-sub={c.sub} data-reddit-at={c.at} className={`flex flex-none items-start ${fresh ? "motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
      <div onClick={tap} className="nd-press -my-[9px] flex min-h-11 min-w-0 flex-1 items-start gap-2.5 rounded-[3px] py-[9px] pl-1.5">
        <span className="mt-0.5 flex-none">
          <RedditMark size={20} on={of(c.sub)} edge={team(c.sub)} />
        </span>
        <span className="min-w-0 flex-1 text-body leading-snug text-[color-mix(in_oklab,var(--foreground)_80%,var(--background))] [overflow-wrap:anywhere]">
          <span ref={box} className={clamp ? "line-clamp-3" : ""}>
            <RedditBody body={plain(c.body)} text={text} cover={cover} />
          </span>
          {few && c.body.length > LONG && (cut || open) && (
            <button
              type="button"
              data-reddit-more
              aria-expanded={open}
              onClick={(e) => {
                e.stopPropagation();
                onOpen(c.id);
              }}
              className="relative block h-7 text-detail font-bold text-muted-foreground before:absolute before:-inset-x-2 before:-inset-y-2 before:content-['']"
            >
              {open ? "Less" : "More"}
            </button>
          )}
          {many && <span className="mt-1 flex gap-1 overflow-x-auto [scrollbar-width:none]">{faces}</span>}
          {open && down && (
            <button
              type="button"
              data-take-down={c.id}
              onClick={(e) => {
                e.stopPropagation();
                down(c.id);
              }}
              className="flex h-11 items-center text-detail font-bold text-foreground underline underline-offset-[3px]"
            >
              Take it down
            </button>
          )}
        </span>
        {put && !many && (
          <button
            type="button"
            data-face={on ? "on" : "off"}
            aria-pressed={!!on}
            aria-label={on ? "Take your face off it" : "Put your face on it"}
            onClick={(e) => {
              e.stopPropagation();
              tap();
            }}
            className={`-my-0.5 flex flex-none gap-1 ${theirs.length || on || hint ? "" : "sr-only"}`}
          >
            {faces}
            {hint && !on && <SmilePlus className="mt-0.5 size-[22px] text-muted-foreground" strokeWidth={1.75} aria-hidden />}
          </button>
        )}
      </div>
      <a
        href={c.url}
        target="_blank"
        rel="noopener noreferrer"
        data-reddit-out
        data-reddit-votes={c.score >= 5 ? c.score : undefined}
        aria-label={`${c.score >= 5 ? `${c.score.toLocaleString("en-US")} votes. ` : ""}Open it on Reddit`}
        className="type-num -my-[9px] flex h-11 w-12 flex-none items-start justify-end gap-px pt-[13px] text-detail text-muted-foreground"
      >
        <ArrowUp className={`size-3 ${c.score >= 5 ? "" : "opacity-60"}`} strokeWidth={2.5} aria-hidden />
        {c.score >= 5 && short(c.score)}
      </a>
    </div>
  );
  // (The list's drawn with every tick of the clock, and each read brings the same comments as new things: the same words are left alone.)
}, (a, b) => a.c.id === b.c.id && a.c.score === b.c.score && a.c.body === b.c.body && a.text === b.text && a.cover === b.cover && a.few === b.few && a.open === b.open && a.onOpen === b.onOpen && a.on === b.on && a.hint === b.hint && a.put === b.put && a.theirs === b.theirs);
/** "402", "12k": its column holds four of them. */
const short = (n: number) => (n < 1000 ? String(n) : n < 10_000 ? `${(Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, "")}k` : `${Math.floor(n / 1000)}k`);
const NO_FACES: { id: string; name: string }[] = [];

/** The best of what was left out shown first... */
const FIRST = 6;

/** What was left out of Reddit's, in a line with its number. A tap opens it in place, six of it first, then all of it, a read's worth at a time. */
function LeftRow({ left: s, alone, reddit, off, open, onToggle, draw }: { left: Left; /** Nothing of Reddit's own is showing over it. */ alone: boolean; reddit: TalkReddit; off: string[]; open: boolean; onToggle: () => void; draw: (c: Placed) => React.ReactNode }) {
  const mine = useContext(Dots).mine;
  // All of it, as far as it's been read (`to`, the thread's own time); null: the best of it alone.
  const [whole, setWhole] = useState<{ cs: Placed[]; to: number } | null>(null);
  const [state, setState] = useState<"reading" | "failed" | null>(null);
  const to = Math.min(s.to, reddit.end);
  const count = s.count;
  const word = `${countWords(count)} more${alone ? " from Reddit" : ""}`;
  const button = (
    <button type="button" data-talk-stretch={count.n} aria-expanded={open} onClick={onToggle} className="nd-press -my-3 flex h-11 items-center gap-1.5 rounded-[3px] pl-9 pr-3 text-body-small text-muted-foreground">
      {word}
      {open ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
    </button>
  );
  if (!open) return <li data-k={s.key}>{button}</li>;
  // Its end on the thread's own clock: the last of what's here at least (live, an ad break has put your clock behind the thread's).
  const end = Math.max(reddit.momentOf(to), (s.cs[s.cs.length - 1]?.at ?? 0) + 1);
  const known = whole ? [...new Map([...s.cs, ...whole.cs].map((c) => [c.id, c])).values()].filter((c) => c.at < whole.to).sort((a, b) => a.at - b.at) : topOf(s.cs, FIRST, mine);
  const more = whole ? whole.to < end : count.n > known.length;
  const readOn = async () => {
    const from = whole?.to ?? s.cs[0]?.at ?? reddit.momentOf(s.from);
    const win = readNext(from, end, (a, b) => reddit.count(Math.max(s.from, reddit.placeOf(a)), Math.min(to, reddit.placeOf(b))).n);
    const here = s.cs.filter((c) => c.at >= win.from && c.at < win.to);
    let got: Placed[] = [];
    // What's on the phone may be all there is: then nothing's asked.
    if (here.length < reddit.count(Math.max(s.from, reddit.placeOf(win.from)), Math.min(to, reddit.placeOf(win.to))).n) {
      setState("reading");
      try {
        got = (await reddit.read(win))
          .map((c) => ({ ...c, place: reddit.placeOf(c.at) }))
          .filter((c) => c.at >= win.from && c.at < win.to && c.place >= s.from && c.place < to && c.score > -3 && !s.shown.has(c.id) && !off.includes(c.sub.toLowerCase()));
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
      {button}
      <div className="mt-2.5 flex flex-col gap-2.5">
        {known.map(draw)}
        {more && (
          <button type="button" data-talk-all disabled={state === "reading"} onClick={readOn} className="-my-1.5 flex h-11 items-center gap-2 self-start pl-9 text-body-small font-bold">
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

/** Whether anything of Reddit's is heard here: how much you've said, and every thread here switched off is off. */
export function useRedditOn(threads: PanelThread[]) {
  const [amount] = useAmount();
  const [silenced] = useSilenced();
  return amount !== "off" && !(threads.length > 0 && threads.every((t) => silenced.includes(t.sub.toLowerCase())));
}
/** Reddit at the foot, beside the box you type in: whose, how much, and the way to another thread. Lit while you hear it, as in a room (play/room/foot.tsx FromFans). */
export function RedditButton({ threads, open, onOpen }: { threads: PanelThread[]; open: boolean; onOpen: () => void }) {
  const on = useRedditOn(threads);
  return (
    <button type="button" data-talk-reddit={on ? "on" : "off"} aria-expanded={open} aria-haspopup="dialog" aria-label={`Reddit, ${on ? "on" : "off"}. Whose, and how much`} onClick={onOpen} className="nd-press grid size-12 flex-none place-items-center rounded-full">
      {on ? <RedditMark size={32} on="#ff4500" /> : <RedditMark size={32} on="var(--card)" ink="var(--muted-foreground)" />}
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
  faces = null,
  panel,
  setPanel,
  empty,
  over,
  hidden = false,
  still = false,
  attrs,
  finder,
}: {
  lines: TalkLine[];
  /** Your moment, as a place. */
  here: number;
  reddit: TalkReddit;
  pane: React.RefObject<HTMLDivElement | null>;
  list: React.RefObject<HTMLOListElement | null>;
  /** Whose face is on which of Reddit's. Null: nobody's to put one on, or see it. */
  faces?: TalkFaces | null;
  /** Reddit's panel, opened from the foot (RedditButton): its page, or the finding of another thread. */
  panel: "main" | "find" | null;
  setPanel: (x: "main" | "find" | null) => void;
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
} & Words) {
  const [amount, setAmount] = useAmount();
  const [silenced] = useSilenced();
  // Every thread here switched off: Reddit's off, for as long as that's so.
  const allOff = reddit.threads.length > 0 && reddit.threads.every((t) => silenced.includes(t.sub.toLowerCase()));
  const inks = JSON.stringify(reddit.tints ?? {});
  const mine = reddit.mine ?? null;
  const dots = useMemo(() => {
    const of = JSON.parse(inks) as Record<string, string | null>;
    return { of: (s: string) => (of[s.toLowerCase()] ? `#${of[s.toLowerCase()]}` : ORANGE), team: (s: string) => !!of[s.toLowerCase()], mine };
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
  const placed = lines.map((l) => ({ key: l.key, place: l.place, fresh: l.fresh, person: !!l.person, of: l }));
  const on = amount !== "off" && !allOff;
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
  // At the newest, a line that would be cut across at the top isn't there till there's room for it. Read back, everything is.
  const whole = useCallback(() => {
    const el = list.current;
    if (!el) return;
    const top = pinned.current ? el.scrollTop : -1;
    for (const row of el.children as Iterable<HTMLElement>) {
      const cut = top > 0 && row.offsetTop < top && row.offsetTop + row.offsetHeight > top && row.offsetHeight < el.clientHeight / 2;
      if (cut !== (row.style.visibility === "hidden")) row.style.setProperty("visibility", cut ? "hidden" : "");
    }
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
    whole();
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
  }, [list, mark, tell, whole]);
  const settle = useCallback(() => {
    const el = list.current;
    if (el && pinned.current && !touching.current) el.scrollTo({ top: el.scrollHeight, behavior: "instant" });
    whole();
  }, [list, whole]);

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
  const faced = useMemo(() => new Set([...(faces?.of.keys() ?? []), ...(faces?.mine ?? [])]), [faces]);
  const rows = foldTalk(placed, said, { plainFrom: from, picked, faced, mine, count: (a, b) => reddit.count(a, Math.min(b, reddit.end)) });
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
    // Reddit's newest may be one line or two, so the room for two is kept: under everything, never as a hole in the middle of the talk.
    const [now, spare] = [el.querySelector<HTMLElement>("[data-talk-now]"), el.querySelector<HTMLElement>("[data-talk-spare]")];
    if (spare) spare.style.height = `${Math.max(0, TWO_LINES - (now?.offsetHeight ?? TWO_LINES))}px`;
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

  // On its way: with nothing of it here (or not drawn yet: At a few are chosen a moment after they're in), the room it will have; else a line or two under what's here already.
  const coming = on && !reddit.failed && (reddit.coming || (amount === "few" && said.length > 0 && !chosen.size));
  const comingTall = !coming ? 0 : !alone ? 20 : said.length && reddit.coming === "more" ? 60 : room;
  // (When the first is, to somebody with nobody else here to read. With none at all there's nothing said of Reddit: it's whole without.)
  const waiting = on && alone && !lines.length && !coming && !reddit.failed && reddit.wait !== undefined;
  const footEl = coming ? (
      <Coming tall={comingTall} />
    ) : waiting ? (
      <li data-talk-wait className="flex h-11 flex-none items-center gap-2 text-body-small text-muted-foreground">
        <Clock className="size-3.5 flex-none" aria-hidden />
        {reddit.wait ? `First comment ${reddit.wait}` : "No comments yet"}
      </li>
    ) : foot > 0 && (since || lately) ? (
      // (Its lines held for whoever on Reddit's next, so nothing moves as they come.)
      small && !since && <li data-talk-now="two" aria-hidden style={{ minHeight: TWO_LINES }} className="flex-none" />
    ) : null;

  const draw = (c: Placed, o: { fresh?: boolean; hint?: boolean } = {}) => (
    <Comment c={c} {...words} fresh={o.fresh} few={!alone} open={held === c.id} onOpen={hold} theirs={faces?.of.get(c.id) ?? NO_FACES} on={faces?.mine.has(c.id) ? faces.you : null} hint={!!o.hint && !!faces} put={faces?.put ?? null} />
  );

  return (
    <Dots.Provider value={dots}>
      <div ref={pane} style={{ flex: "1 1 0" }} className="relative flex min-h-0 flex-col">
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
            className="relative flex h-full flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 py-2.5 [overflow-anchor:none] [scrollbar-width:none] [&>:first-child]:mt-auto"
          >
            {on && reddit.earlier && said.length > 0 && start === 0 && <Coming top tall={said.length < 6 ? room / 2 : 90} />}
            {drawn.map((r, i) =>
              r.said ? (
                <li key={r.key} data-k={r.key} data-talk-now={r.key !== newest ? undefined : small ? "two" : "plain"} className="flex-none">
                  {draw(r.said, { fresh: settled && i >= drawn.length - 3, hint: r.key === newest })}
                </li>
              ) : r.left ? (
                <LeftRow
                  key={r.key}
                  left={r.left}
                  alone={!drawn[i - 1]?.said}
                  reddit={reddit}
                  off={silenced}
                  draw={(c) => <div key={c.id}>{draw(c)}</div>}
                  open={openAt === r.key}
                  onToggle={() => {
                    pinned.current = false;
                    tell();
                    setOpenAt((x) => (x === r.key ? null : r.key));
                  }}
                />
              ) : r.line.of.person ? (
                <PersonLine key={r.key} k={r.key} p={r.line.of.person} fresh={r.line.fresh} tight={r.tight} />
              ) : (
                <li key={r.key} data-k={r.key}>
                  <ul className="flex flex-col gap-2.5">{r.line.of.node}</ul>
                </li>
              )
            )}
            {!rows.length && !since && !coming && !waiting && empty}
            {footEl}
            {small && since && <li data-talk-spare aria-hidden className="-mt-2.5 flex-none" />}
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
            onClose={() => setPanel(null)}
          />
        )}
        {over}
      </div>
    </Dots.Provider>
  );
}
const NONE: Placed[] = [];
