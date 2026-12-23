"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import type { RedditComment } from "@/lib/server/reddit";
import { inkOf } from "../../games";
import { Avatar, usePersonColour } from "../../ui/bars";
import { RedditBody } from "../../ui/live-chat";
import type { NameCover } from "../../ui/name-cover";
import { AMOUNTS, RedditPanel, useAmount, useSilenced, type LabThread, type RedditAmount } from "./reddit-panel";

// The watch along's second round (docs/design-round/watch-along-2/): the talk under the seam, two ways, drawn inside the real watch along on
// its real reads. Local development only, asked for in the address (?wa=a or ?wa=b): nobody else ever has it.
//   a  one conversation, and people always win: Reddit between two people's messages is one row; under the last message its live lines fill
//      the room that's left, and never push a person off
//   new  a, with the rest of the screen tidied: one hold button, no line of who's watching, the cast's words on their faces, the box plain
//   b  two rooms, one door: Couch and the subreddit as tabs on the seam; a friend's message comes over the thread on a plate

export type LabWay = "a" | "b";
const never = () => () => {};
const useAsked = () =>
  useSyncExternalStore(
    never,
    () => (process.env.NODE_ENV === "development" ? new URLSearchParams(location.search).get("wa") : null),
    () => null
  );
/** The way asked for in the address, on this machine only. */
export function useWatchLab(): LabWay | null {
  const v = useAsked();
  return v === "a" || v === "new" ? "a" : v === "b" ? v : null;
}
/** The rest of the screen tidied too. */
export const useLabTidy = () => useAsked() === "new";
/** The tidy's parts that are only room and place: your game's row its full height, the cast's words on their faces. */
export const LabTidy = () => (
  <style>{`
    [data-wa-row] { height: 58px; }
    [data-wa-row]:not(:has(small + div)) { height: 40px; }
    [data-cast-face] { position: relative; }
    [data-cast-face] > span:last-child { position: absolute; top: 32px; left: 0; right: 0; width: auto; margin: 0; }
    [data-cast-face] > span:last-child > * { background: var(--card); border-radius: 2px; padding: 0 5px; line-height: 14px; }
  `}</style>
);

export type LabItem = {
  key: string;
  when: string;
  fresh: boolean;
  /** A comment of Reddit's, a person's message, or anything else in the chat (a result, a call), drawn as today. */
  reddit?: RedditComment;
  person?: { id: string; name: string; mine: boolean; body: React.ReactNode; said: number };
  node?: React.ReactNode;
};
export type LabHere = { id: string; name: string; where: string; state: "with" | "apart" | "paused" | "ad" | "lost" };

/** Whose fans are talking: a comment's dot is its team's colour on a game, Reddit's orange on a show. `mine`: your own team's subreddit. */
const Dots = createContext<{ of: (sub: string) => string; mine: string | null }>({ of: () => ORANGE, mine: null });
const ORANGE = "#ff4500";
function Dot({ sub, className = "" }: { sub: string; className?: string }) {
  return <i aria-hidden className={`size-2 flex-none rounded-full ${className}`} style={{ background: useContext(Dots).of(sub) }} />;
}

/** Which comment stands for a stretch: the most upvoted once there are votes; live, when nobody has voted yet (docs/design-round/
 *  watch-along-2/intent.md: 3% of a minute's have three), the newest with something to say (four to 22 words, no link). */
const worth = (c: RedditComment) => {
  const words = c.body.trim().split(/\s+/).length;
  return Math.max(0, c.score - 1) * 3 + (words >= 4 ? 2 : 0) + (words <= 22 ? 2 : -2) + (/https?:|!\[/.test(c.body) ? -6 : 0);
};
const oneOf = (cs: RedditComment[], mine: string | null = null) => {
  // Your own team's fans a little ahead, on a game.
  const w = (c: RedditComment) => worth(c) + (mine && c.sub.toLowerCase() === mine.toLowerCase() ? 2 : 0);
  return cs.reduce((a, c) => (w(c) >= w(a) ? c : a));
};

/** Reddit's stars and tildes round a word taken out. */
const plain = (t: string) => t.replace(/(\*{1,3}|~~)(\S[^*~]*?)/g, "$2");
/** A comment's words on one line, its line breaks and markup taken out. */
const flat = (t: string) =>
  plain(t.replace(/!\[[^\]]*\]\([^)]*\)/g, "GIF"))
    .replace(/\s+/g, " ")
    .trim();

// ---- the talk's head, on the seam ----

/** Who's here, as faces: a tap has everyone. Words only when there's something to say (paused, lost). */
function Here({ here, onOpen, open, bare }: { here: LabHere[]; onOpen: () => void; open: boolean; bare?: boolean }) {
  // In a couch of four or so, who's paused or lost is worth a word; in a crowd someone always is.
  const odd = here.length > 4 ? undefined : here.find((h) => h.state === "lost") ?? here.find((h) => h.state === "paused" || h.state === "ad");
  const oddWord = odd && (odd.state === "lost" ? "lost connection" : odd.state === "ad" ? "in an ad break" : "paused");
  const words = bare ? "" : !here.length ? "Just you" : odd ? `${odd.name} ${oddWord}` : here.length > 4 ? "" : `${here.length} here`;
  const most = bare ? 3 : 4;
  return (
    <button
      type="button"
      data-lab-here={here.length}
      aria-expanded={open}
      aria-label={`Who is here: ${here.map((h) => `${h.name}, ${h.where}`).join("; ") || "just you"}`}
      onClick={onOpen}
      className="nd-press relative flex h-9 min-w-0 items-center gap-2 pr-2 text-detail font-semibold text-muted-foreground before:absolute before:-inset-y-1 before:inset-x-0 before:content-['']"
    >
      <span className="flex flex-none">
        {here.slice(0, most).map((h, i) => (
          <span key={h.id} className={`relative rounded-[3px] outline-2 outline-background ${i ? "-ml-1.5" : ""} ${h.state === "lost" ? "opacity-45 grayscale" : ""}`} style={{ zIndex: 9 - i }}>
            <Avatar id={h.id} name={h.name} size={24} />
          </span>
        ))}
      </span>
      {here.length > most && <span className="type-num text-num-row text-foreground">+{here.length - most}</span>}
      {words && <span className="min-w-0 truncate">{words}</span>}
    </button>
  );
}

/** How much of Reddit: a word on the seam, and the way to its threads. */
function AmountWord({ amount, onOpen }: { amount: RedditAmount; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-lab-reddit={amount}
      aria-expanded={false}
      onClick={onOpen}
      className="nd-press relative ml-auto flex h-9 flex-none items-center gap-1.5 pl-2 text-detail font-bold text-muted-foreground before:absolute before:-inset-y-1 before:inset-x-0 before:content-['']"
    >
      <i aria-hidden className={`size-1.5 rounded-full ${amount === "off" ? "bg-edge" : "bg-[#ff4500]"}`} />
      Reddit <span className="text-foreground">{AMOUNTS.find((x) => x.k === amount)!.word.toLowerCase()}</span>
      <ChevronDown className="size-4" aria-hidden />
    </button>
  );
}

const OFF: LabHere["state"][] = ["paused", "ad", "lost"];
/** Everyone on it: with you or apart by how much, then whoever has stopped, and why. */
function HereList({ here, onClose }: { here: LabHere[]; onClose: () => void }) {
  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-10 cursor-default" />
      <div
        role="dialog"
        aria-label="Who is here"
        data-lab-here-list
        className="absolute inset-x-3 top-10 z-20 max-h-[calc(100%-3rem)] overflow-y-auto rounded-[6px] bg-card px-3 py-1 shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        {[...here].sort((a, b) => Number(OFF.includes(a.state)) - Number(OFF.includes(b.state))).map((h) => (
          <div key={h.id} className="flex min-h-12 items-center gap-3 border-b border-border last:border-b-0">
            <span className={h.state === "lost" ? "opacity-45 grayscale" : ""}>
              <Avatar id={h.id} name={h.name} size={30} />
            </span>
            <b className="min-w-0 flex-1 truncate text-row font-semibold">{h.name}</b>
            <span className={`text-detail ${h.state === "with" ? "text-foreground" : "text-muted-foreground"}`}>{h.where}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// ---- the lines ----

/** A person's message: their face where a time used to be, their name in their colour, the time beside it. */
function PersonLine({ p, when, fresh, tight = false, k }: { p: NonNullable<LabItem["person"]>; when: string; fresh: boolean; tight?: boolean; k?: string }) {
  const colour = usePersonColour(p.id);
  const rise = fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : "";
  if (tight && !p.mine)
    // Within seconds of the one before it: a smaller face and the words beside the name, so twelve typing at once still fit.
    return (
      <li data-k={k} data-lab-person={p.name} data-tight className={`-mt-1 flex items-start gap-2 rounded-[4px] bg-card py-1 pl-2.5 pr-2.5 ${rise}`}>
        <Avatar id={p.id} name={p.name} size={20} />
        <span className="min-w-0 flex-1 text-row leading-[1.35] [overflow-wrap:anywhere]">
          <b className="mr-1.5 text-detail font-bold" style={{ color: inkOf(colour) }}>
            {p.name}
          </b>
          {p.body}
        </span>
      </li>
    );
  if (p.mine)
    return (
      <li data-k={k} data-lab-person={p.name} className={`flex flex-col items-end gap-0.5 ${rise}`}>
        <span className="chosen max-w-[82%] rounded-[4px] px-2.5 py-1.5 text-row leading-[1.35] [overflow-wrap:anywhere]">{p.body}</span>
        <small className="type-num text-detail text-muted-foreground">{when}</small>
      </li>
    );
  return (
    <li data-k={k} data-lab-person={p.name} className={`flex items-start gap-2.5 rounded-[4px] bg-card px-2.5 py-2 ${rise}`}>
      <Avatar id={p.id} name={p.name} size={32} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2 text-detail font-bold leading-none" style={{ color: inkOf(colour) }}>
          {p.name}
          <span className="type-num text-detail text-muted-foreground">{when}</span>
        </span>
        <span className="mt-1 block text-row leading-[1.3] [overflow-wrap:anywhere]">{p.body}</span>
      </span>
    </li>
  );
}

function Comment({ c, text, cover, fresh, open, onOpen }: { c: RedditComment; text: (t: string) => string; cover: NameCover | null; fresh?: boolean; open?: boolean; onOpen?: () => void }) {
  return (
    <div data-lab-comment={c.id} onClick={onOpen} className={`flex flex-none gap-2 px-1 ${fresh ? "motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
      <Dot sub={c.sub} className="mt-1.5" />
      <span className="min-w-0 flex-1 text-body-small leading-[1.35] text-foreground/75 [overflow-wrap:anywhere]">
        <RedditBody body={plain(c.body)} text={text} cover={cover} />
        {open && (
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="mt-1 flex h-9 items-center text-detail font-bold text-foreground underline underline-offset-[3px]">
            Upvote or reply on Reddit
          </a>
        )}
      </span>
      {c.score >= 5 && (
        <span className="type-num flex flex-none items-center gap-0.5 self-start pt-[3px] text-detail text-muted-foreground">
          <svg viewBox="0 0 10 10" aria-hidden className="size-[9px] fill-current">
            <path d="M5 1.5 9.2 8.2H.8z" />
          </svg>
          {c.score}
        </span>
      )}
    </div>
  );
}

/** A stretch of Reddit between two people: one line of it and how many more. A tap opens it in place, six of it first. */
function Stretch({ k, cs, text, cover, open, onToggle }: { k: string; cs: RedditComment[]; text: (t: string) => string; cover: NameCover | null; open: boolean; onToggle: () => void }) {
  const [every, setEvery] = useState(false);
  const one = oneOf(cs, useContext(Dots).mine);
  if (!open)
    return (
      <li data-k={k}>
        <button
          type="button"
          data-lab-stretch={cs.length}
          aria-expanded={false}
          aria-label={`${cs.length} from Reddit. ${flat(one.body)}`}
          onClick={onToggle}
          className="nd-press relative flex h-7 w-full items-center gap-2 px-1 text-left before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']"
        >
          <Dot sub={one.sub} />
          <span className="min-w-0 flex-1 truncate text-detail text-muted-foreground">{text(flat(one.body))}</span>
          <span className="flex-none text-detail font-bold text-muted-foreground">{cs.length} from Reddit</span>
          <ChevronRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />
        </button>
      </li>
    );
  const top = every
    ? cs
    : [...cs]
        .sort((a, b) => worth(b) - worth(a))
        .slice(0, 6)
        .sort((a, b) => a.at - b.at);
  return (
    <li data-k={k} data-lab-stretch-open className="rounded-[4px] outline-1 -outline-offset-1 outline-border">
      <button type="button" aria-expanded onClick={onToggle} className="flex h-10 w-full items-center gap-2 px-2.5 text-detail font-bold text-muted-foreground">
        {cs.length} from Reddit
        <ChevronUp className="ml-auto size-4" aria-hidden />
      </button>
      <div className="flex flex-col gap-2 px-2.5 pb-2.5">
        {top.map((c) => (
          <Comment key={c.id} c={c} text={text} cover={cover} />
        ))}
        {!every && cs.length > top.length && (
          <button type="button" onClick={() => setEvery(true)} className="h-10 self-start text-detail font-bold underline underline-offset-[3px]">
            All {cs.length}
          </button>
        )}
      </div>
    </li>
  );
}

/** What Reddit's saying now, at "A few": one of what's come, held long enough to read (6 s, 9 for a long one), then the next. */
function useOneAtATime(cs: RedditComment[], keep: number, on: boolean, mine: string | null) {
  const [shown, setShown] = useState<RedditComment[]>(() => cs.slice(-keep));
  const ref = useRef({ cs, keep, mine });
  useEffect(() => {
    ref.current = { cs, keep, mine };
  });
  useEffect(() => {
    if (!on) return;
    const seen = new Set<string>();
    let t = 0;
    const next = () => {
      const { cs, keep, mine } = ref.current;
      // What's being said now: nothing older than half a minute before the newest (a busy minute's first words, or a thread's early part
      // read late, are history).
      const since = (cs[cs.length - 1]?.at ?? 0) - 30_000;
      const fresh = cs.filter((c) => !seen.has(c.id) && c.at >= since);
      let hold = 1200;
      if (fresh.length) {
        // Opened on a full chat: its last few at once, then one at a time.
        const first = !seen.size;
        for (const x of fresh) seen.add(x.id);
        if (first) setShown(fresh.slice(-keep));
        else {
          const c = oneOf(fresh, mine);
          setShown((s) => [...s.filter((x) => x.id !== c.id), c].slice(-keep));
          hold = c.body.length > 90 ? 9000 : 6000;
        }
      }
      t = window.setTimeout(next, hold);
    };
    t = window.setTimeout(next, 600);
    return () => window.clearTimeout(t);
  }, [on]);
  return shown;
}

/** The newest that fit: at two lines the one alone, whole; taller, a run that fades out at its top. */
function Fits({ cs, height, text, cover, head = false }: { cs: RedditComment[]; height: number; head?: boolean; text: (t: string) => string; cover: NameCover | null }) {
  const [tapped, setTapped] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // The fade is there only when something's cut by it.
  useLayoutEffect(() => {
    const el = box.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (el) el.style.maskImage = !head && first && first.offsetTop < 0 ? "linear-gradient(transparent, #000 28px)" : "";
  });
  return (
    <div ref={box} style={{ height }} className={`relative flex flex-col gap-[9px] overflow-hidden ${head ? "" : "justify-end"}`}>
      {cs.map((c) => (
        <Comment key={c.id} c={c} text={text} cover={cover} fresh open={tapped === c.id} onOpen={() => setTapped((x) => (x === c.id ? null : c.id))} />
      ))}
    </div>
  );
}

const QUIET_MS = 90_000;
function useQuiet(lastSaid: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 2000);
    return () => window.clearInterval(t);
  }, []);
  return now - lastSaid > QUIET_MS;
}

type Row = { key: string; item?: LabItem; cs?: RedditComment[]; tight?: boolean };
/** People this close together are one burst: Reddit doesn't come between them (its comments wait for the next stretch)... */
const BURST_MS = 20_000;
/** ...and one this soon after another is drawn tight. */
const TIGHT_MS = 6_000;

/** Everyone who's been here since you opened it: someone the reads no longer have has lost their connection (a stand-in: the app keeps no
 *  difference between that and leaving yet). */
function useKnown(here: LabHere[]): LabHere[] {
  const [known, setKnown] = useState<LabHere[]>([]);
  const fresh = here.filter((h) => !known.some((k) => k.id === h.id));
  if (fresh.length) setKnown([...known, ...fresh]);
  return [...here, ...known.filter((k) => !here.some((h) => h.id === k.id)).map((k): LabHere => ({ ...k, state: "lost", where: "Lost connection" }))];
}

export function LabChat({
  way,
  items: all,
  here: hereNow,
  sub,
  pane,
  text,
  cover,
  over,
  threads: found,
  subs,
  ready,
  tints = {},
  mine = null,
}: {
  /** The threads in it, the subreddits the app reads here, and whether the first look for them is in. */
  threads: LabThread[];
  subs: string[];
  ready: boolean;
  /** On a game, each team's subreddit's colour, and your own team's subreddit. */
  tints?: Record<string, string | null>;
  mine?: string | null;
  way: LabWay; items: LabItem[]; here: LabHere[]; sub: string | null; pane: React.RefObject<HTMLDivElement | null>; text: (t: string) => string; cover: NameCover | null; over?: React.ReactNode }) {
  const here = useKnown(hereNow);
  const [amount, setAmount] = useAmount();
  const [silenced] = useSilenced();
  const [panel, setPanel] = useState<"main" | "add" | null>(null);
  const [added, setAdded] = useState<LabThread[]>([]);
  const threads = [...found.filter((t) => !added.some((a) => a.sub.toLowerCase() === t.sub.toLowerCase())), ...added];
  const quieted = silenced.join(",");
  const items = useMemo(() => (quieted ? all.filter((x) => !x.reddit || !quieted.split(",").includes(x.reddit.sub.toLowerCase())) : all), [all, quieted]);
  const inks = JSON.stringify(tints);
  const dots = useMemo(() => {
    const of = JSON.parse(inks) as Record<string, string | null>;
    return { of: (s: string) => (of[s.toLowerCase()] ? `color-mix(in oklab, #${of[s.toLowerCase()]} 68%, white)` : ORANGE), mine };
  }, [inks, mine]);
  const [people, setPeople] = useState(false);
  const [room, setRoom] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRoom(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const said = items.filter((x) => x.person);
  const lastSaid = said.length ? said[said.length - 1].person!.said : 0;
  const quiet = useQuiet(lastSaid);
  const list = useRef<HTMLOListElement>(null);
  const [away, setAway] = useState({ below: 0, above: false });
  const pinned = useRef(true);
  const topWas = useRef(0);
  const markRef = useRef(() => {});
  const look = useCallback(() => {
    const el = list.current;
    if (!el) return;
    // Only your own scroll back lets go of the newest; a row arriving never does.
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 30) pinned.current = true;
    else if (el.scrollTop < topWas.current - 1) pinned.current = false;
    topWas.current = el.scrollTop;
    markRef.current();
    const box = el.getBoundingClientRect();
    const rows = [...el.querySelectorAll<HTMLElement>("[data-lab-person]")].map((r) => r.getBoundingClientRect());
    setAway({ below: rows.filter((r) => r.top > box.bottom - 24).length, above: !pinned.current && rows.some((r) => r.bottom < box.top + 8) });
  }, []);
  const [tab, setTab] = useState<"couch" | "reddit">("couch");
  const [openAt, setOpenAt] = useState<string | null>(null);

  // The chat as rows: a stretch of Reddit's comments is one; the last stretch is what's being said now.
  const { rows, live } = useMemo(() => {
    const rows: Row[] = [];
    let cs: RedditComment[] = [];
    let last = -Infinity;
    for (const it of items) {
      if (it.reddit) {
        cs.push(it.reddit);
        continue;
      }
      const gap = it.person ? it.person.said - last : Infinity;
      if (cs.length && gap > BURST_MS) {
        rows.push({ key: `s:${it.key}`, cs });
        cs = [];
      }
      rows.push({ key: it.key, item: it, tight: gap < TIGHT_MS });
      if (it.person) last = it.person.said;
    }
    return { rows, live: cs };
  }, [items]);
  const comments = useMemo(() => items.flatMap((x) => (x.reddit ? [x.reddit] : [])), [items]);
  const few = useOneAtATime(comments, 14, amount === "few" || way === "b", mine);
  const shown = amount === "all" ? comments.slice(-40) : few;

  const settle = useCallback(() => {
    const el = list.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, []);
  // Reddit's room at the foot of the list. It gives way at once when someone speaks; it takes room only with no finger on the chat.
  const touching = useRef(false);
  const alone = !rows.length;
  const want = amount === "off" || !shown.length ? 0 : alone ? room : quiet || amount === "all" ? Math.round(room * 0.6) : room < 190 ? 0 : 60;
  const [foot, setFoot] = useState(want);
  if (want < foot) setFoot(want);
  useEffect(() => {
    if (want <= foot) return;
    const t = window.setInterval(() => !touching.current && setFoot(want), 120);
    return () => window.clearInterval(t);
  }, [want, foot]);
  // What moved slides from where it was (transforms alone), so a stretch folding or the foot growing is one movement.
  const tops = useRef(new Map<string, number>());
  const mark = useCallback(() => {
    const m = new Map<string, number>();
    for (const el of list.current?.querySelectorAll<HTMLElement>("[data-k]") ?? []) m.set(el.dataset.k!, el.offsetTop - (list.current?.scrollTop ?? 0));
    tops.current = m;
  }, []);
  useEffect(() => {
    markRef.current = mark;
  }, [mark]);
  useLayoutEffect(() => {
    const was = tops.current;
    settle();
    mark();
    if (touching.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of list.current?.querySelectorAll<HTMLElement>("[data-k]") ?? []) {
      const from = was.get(el.dataset.k!);
      const d = from == null ? 0 : from - tops.current.get(el.dataset.k!)!;
      if (Math.abs(d) > 1 && Math.abs(d) < 900) el.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.16,1,.3,1)" });
    }
  }, [settle, mark, rows, room, foot, tab, amount]);
  const listRef = useCallback(
    (el: HTMLOListElement | null) => {
      list.current = el;
      if (!el) return;
      const ro = new ResizeObserver(settle);
      ro.observe(el);
      return () => ro.disconnect();
    },
    [settle]
  );
  const go = (dir: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const all = [...el.querySelectorAll<HTMLElement>("[data-lab-person]")];
    const to = dir > 0 ? all.find((r) => r.getBoundingClientRect().top > box.bottom - 24) : all.reverse().find((r) => r.getBoundingClientRect().bottom < box.top + 8);
    if (to) el.scrollBy({ top: to.getBoundingClientRect().top - box.top - 40, behavior: "smooth" });
    else if (dir > 0) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };
  const newest = () => {
    pinned.current = true;
  };

  const head = (left: React.ReactNode, right: React.ReactNode) => (
    <div data-lab-head className="flex h-10 flex-none items-center gap-2 px-3">
      {left}
      {right}
    </div>
  );
  const shell = (children: React.ReactNode) => (
    <Dots.Provider value={dots}>
    <div ref={pane} style={{ flex: "1 1 0" }} className="relative flex min-h-0 flex-col">
      {children}
      {panel && (
        <RedditPanel
          key={panel}
          start={panel}
          threads={threads}
          subs={subs}
          dotOf={dots.of}
          amount={amount}
          setAmount={(a) => (newest(), setAmount(a))}
          onAdd={(t) => setAdded((x) => [...x.filter((a) => a.sub.toLowerCase() !== t.sub.toLowerCase()), { ...t, added: true }])}
          onPutBack={(t) => setAdded((x) => x.filter((a) => a.id !== t.id))}
          onClose={() => setPanel(null)}
        />
      )}
      {people && <HereList here={here} onClose={() => setPeople(false)} />}
      {over}
    </div>
    </Dots.Provider>
  );
  const draw = (r: Row, stretches: boolean) => {
    if (r.cs)
      return stretches ? (
        <Stretch
          key={r.key}
          k={r.key}
          cs={r.cs}
          text={text}
          cover={cover}
          open={openAt === r.key}
          onToggle={() => {
            pinned.current = false;
            setOpenAt((x) => (x === r.key ? null : r.key));
            window.setTimeout(look, 60);
          }}
        />
      ) : null;
    const it = r.item!;
    return it.person ? <PersonLine key={r.key} k={r.key} p={it.person} when={it.when} fresh={it.fresh} tight={r.tight} /> : it.node;
  };
  const finger = (on: boolean) => () => {
    touching.current = on;
  };
  const listEl = (stretches: boolean, last: React.ReactNode = null) => (
    <div className="relative min-h-0 flex-1">
      <ol ref={listRef} data-lab-list onScroll={look} onTouchStart={finger(true)} onTouchEnd={finger(false)} onTouchCancel={finger(false)} aria-label="Chat" className="relative flex h-full flex-col gap-2 overflow-y-auto px-3 pb-2 [&>:first-child]:mt-auto">
        {rows.map((r) => draw(r, stretches))}
        {last}
      </ol>
      {(away.below > 0 || away.above) && (
        <div className="absolute inset-x-0 bottom-2 z-[2] flex justify-center gap-1.5">
          {away.above && (
            <button type="button" aria-label="The message before" onClick={() => go(-1)} className="nd-press grid size-10 place-items-center rounded-full bg-secondary text-foreground shadow-[0_8px_20px_rgba(0,0,0,.45)]">
              <ArrowUp className="size-4" aria-hidden />
            </button>
          )}
          <button type="button" data-lab-skip={away.below} onClick={() => go(1)} className="nd-press flex h-10 items-center gap-2 rounded-full bg-plate px-3.5 text-detail font-bold text-plate-foreground shadow-[0_8px_20px_rgba(0,0,0,.45)]">
            {away.below > 0 ? `${away.below} from the couch` : "Now"}
            <ArrowDown className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );

  if (way === "a") {
    // One list under a thumb: what Reddit's saying now is its last row, two lines tall while people talk, most of the chat once they've
    // been quiet a minute and a half, all of it with nobody. Scrolled back, it goes off the foot with everything else.
    const small = foot < 80;
    const now = foot > 0 && (
      <li data-lab-now={small ? "two lines" : "tall"} style={{ height: foot - (alone ? 8 : 0) }} className={`flex flex-none flex-col ${alone || small ? "" : "border-t border-border pt-1"}`}>
        {!small && !alone && live.length > 0 && (
          <button
            type="button"
            onClick={() => {
              pinned.current = false;
              setOpenAt((x) => (x === "now" ? null : "now"));
            }}
            className="flex h-7 flex-none items-center gap-2 px-1 text-left text-detail font-bold text-muted-foreground"
          >
            {live.length} from Reddit
          </button>
        )}
        <Fits head={small} cs={small ? shown.slice(-1) : shown} height={small ? 44 : foot - 8 - (alone ? 0 : 33)} text={text} cover={cover} />
      </li>
    );
    return shell(
      <>
        {head(<Here here={here} open={people} onOpen={() => setPeople((x) => !x)} />, <AmountWord amount={amount} onOpen={() => setPanel("main")} />)}
        <div ref={body} className="flex min-h-0 flex-1 flex-col">
          {listEl(
            amount !== "off",
            now ||
              (ready && !threads.length && amount !== "off" && (
                <li data-lab-none className="flex-none">
                  <button type="button" onClick={() => setPanel("add")} className="flex h-11 w-full items-center gap-2 px-1 text-left text-body-small text-muted-foreground">
                    <i aria-hidden className="size-1.5 flex-none rounded-full bg-edge" />
                    No thread found
                    <span className="font-bold text-foreground underline underline-offset-[3px]">Add one</span>
                  </button>
                </li>
              ))
          )}
        </div>
      </>
    );
  }

  // B: the couch's room, or the thread's.
  const latest = said[said.length - 1];
  const minute = comments.filter((c) => c.at > (comments[comments.length - 1]?.at ?? 0) - 60_000).length;
  const now = few[few.length - 1];
  const tabs = (
    <div role="tablist" aria-label="The talk" className="flex h-9 flex-none items-stretch overflow-hidden rounded-[4px] bg-card">
      {(["couch", "reddit"] as const).map((k) => (
        <button key={k} type="button" role="tab" aria-selected={tab === k} data-lab-tab={k} onClick={() => (newest(), setTab(k))} className={`flex items-center gap-1.5 px-3 text-detail font-bold ${tab === k ? "chosen" : "text-muted-foreground"}`}>
          {k === "couch" ? "Couch" : `r/${sub ?? "reddit"}`}
          {k === "reddit" && minute > 0 && <span className="type-num text-detail">{minute} a min</span>}
        </button>
      ))}
    </div>
  );
  return shell(
    <>
      {head(
        tabs,
        <span className="ml-auto">
          <Here here={here} bare open={people} onOpen={() => setPeople((x) => !x)} />
        </span>
      )}
      <div ref={body} className="flex min-h-0 flex-1 flex-col">
        {tab === "couch" ? (
          <>
            {listEl(false)}
            {now && (
              <button type="button" data-lab-ticker onClick={() => setTab("reddit")} className="flex h-11 flex-none items-center gap-2 border-t border-border px-4 text-left">
                <Dot sub={now.sub} />
                <span key={now.id} className="min-w-0 flex-1 truncate text-body-small text-foreground/75 motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both]">
                  {text(flat(now.body))}
                </span>
                <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            )}
          </>
        ) : (
          <div className="relative min-h-0 flex-1 px-3">
            <Fits cs={comments.slice(-40)} height={Math.max(0, room - 8 - (latest ? 72 : 0))} text={text} cover={cover} />
            {latest && (
              <button type="button" data-lab-over onClick={() => setTab("couch")} className="absolute inset-x-3 bottom-2 rounded-[4px] text-left shadow-[0_10px_28px_rgba(0,0,0,.5)]">
                <ol>
                  <PersonLine key={latest.key} p={latest.person!} when={latest.when} fresh />
                </ol>
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
