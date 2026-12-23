"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronUp, Loader } from "lucide-react";
import type { RedditComment } from "@/lib/server/reddit";
import { inkOf } from "../../games";
import { Avatar, usePersonColour } from "../../ui/bars";
import { RedditBody } from "../../ui/live-chat";
import { pieces, type NameCover } from "../../ui/name-cover";
import { useSheetHistory } from "../../ui/sheet-history";
import { AMOUNTS, RedditPanel, useAmount, useSilenced, type LabThread, type RedditAmount } from "./reddit-panel";

// The watch along's second round (docs/PLAN-watch-along-talk.md, docs/design-round/watch-along-2/): one conversation, and people always win,
// drawn inside the real watch along on its real reads. Local development only, asked for in the address (?wa=new): nobody else ever has it.
//   - Reddit between two people's messages is one row; a tap opens it in place.
//   - What Reddit's saying now is the list's last row: two lines while people talk, most of the chat once they're quiet.
//   - The rest of the screen tidied around it (LabTidy, and the hooks marked `tidy` in the two views).

const never = () => () => {};
/** The new screen, asked for in the address, on this machine only. */
export const useWatchLab = () =>
  useSyncExternalStore(
    never,
    () => process.env.NODE_ENV === "development" && new URLSearchParams(location.search).get("wa") === "new",
    () => false
  );
/** The tidy's parts that are only room and place: your game's row as tall as what's in it, the cast's words on their faces. */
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
  /** A comment of Reddit's, a person's message (or GIF), or anything else in the chat (a result, a call, a covered one), drawn as today. */
  reddit?: RedditComment;
  person?: { id: string; name: string; mine: boolean; body: React.ReactNode; said: number };
  node?: React.ReactNode;
};
/** Someone else on it. `ahead`: how far (ms), when they're ahead of you and you can catch up. */
export type LabHere = { id: string; name: string; where: string; state: "with" | "apart" | "paused" | "ad" | "lost"; ahead?: number };

const ORANGE = "#ff4500";
/** Whose fans are talking: a comment's dot is its team's colour on a game, Reddit's orange on a show. `mine`: your own team's subreddit. */
const Dots = createContext<{ of: (sub: string) => string; mine: string | null }>({ of: () => ORANGE, mine: null });
function Dot({ sub, className = "" }: { sub: string; className?: string }) {
  return <i aria-hidden className={`size-2 flex-none rounded-full ${className}`} style={{ background: useContext(Dots).of(sub) }} />;
}

/** Which comment stands for a stretch: the most upvoted once there are votes; live, when nobody has voted yet (docs/design-round/
 *  watch-along-2/intent.md: 4 in 100 of a minute's have three), the newest with something to say (four to 22 words, no link). */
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
const plain = (t: string) => t.replace(/(\*{1,3}|~~)(\S[^*~]*?)\1/g, "$2");
/** A comment's words on one line, its line breaks and markup taken out. */
const flat = (t: string) =>
  plain(t.replace(/!\[[^\]]*\]\([^)]*\)/g, "GIF"))
    .replace(/\s+/g, " ")
    .trim();
/** ...and what's covered (a spoiler tag, a hidden name) still covered: a row can't be the way round a cover. */
function OneLine({ body, text, cover }: { body: string; text: (t: string) => string; cover: NameCover | null }) {
  return pieces(text(flat(body)), cover).map((p, i) =>
    p.kind === "plain" ? (
      p.text
    ) : (
      <span key={i} aria-label={p.kind === "spoiler" ? "a spoiler" : "a name"} className="held-hatch rounded-[2px] text-transparent select-none">
        {p.text}
      </span>
    )
  );
}

// ---- the talk's head, on the seam ----

const OFF: LabHere["state"][] = ["paused", "ad", "lost"];
/** Who's here, as faces: a tap has everyone. Words when somebody has stopped: theirs alone in a small couch, how many lost in a crowd. */
function Here({ here, known, onOpen, open }: { here: LabHere[]; known: boolean; onOpen: () => void; open: boolean }) {
  const few = here.length <= 4;
  const odd = few ? (here.find((h) => h.state === "lost") ?? here.find((h) => OFF.includes(h.state))) : undefined;
  const lost = here.filter((h) => h.state === "lost").length;
  const oddWord = odd && (odd.state === "lost" ? "lost connection" : odd.state === "ad" ? "in an ad break" : "paused");
  const words = !here.length ? (known ? "Just you" : "") : odd ? `${odd.name} ${oddWord}` : few ? (here.some((h) => h.where) ? `${here.length} ${here.length === 1 ? "friend" : "friends"} here` : "") : lost ? `${lost} lost` : "";
  const faces = odd ? [odd] : [...here].sort((a, b) => Number(OFF.includes(a.state)) - Number(OFF.includes(b.state))).slice(0, 4);
  return (
    <button
      type="button"
      data-lab-here={here.length}
      aria-expanded={open}
      aria-label={`Who is here: ${here.map((h) => (h.where ? `${h.name}, ${h.where}` : h.name)).join("; ") || "just you"}`}
      onClick={onOpen}
      className="nd-press relative flex h-10 min-w-0 items-center gap-2 pr-2 text-detail font-semibold text-muted-foreground before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']"
    >
      <span className="flex flex-none">
        {faces.map((h, i) => (
          <span key={h.id} className={`relative rounded-[3px] outline-2 outline-background ${i ? "-ml-1.5" : ""} ${h.state === "lost" ? "opacity-45 grayscale" : ""}`} style={{ zIndex: 9 - i }}>
            <Avatar id={h.id} name={h.name} size={24} />
          </span>
        ))}
      </span>
      {here.length > 4 && <span className="type-num text-num-row text-foreground">+{here.length - 4}</span>}
      {words && <span className="min-w-0 truncate">{words}</span>}
    </button>
  );
}

/** How much of Reddit: a word on the seam, and the way to its threads. Off when you've switched off every thread here. */
function AmountWord({ amount, none, open, onOpen }: { amount: RedditAmount; none: boolean; open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      data-lab-reddit={amount}
      aria-expanded={open}
      aria-haspopup="dialog"
      onClick={onOpen}
      className="nd-press relative ml-auto flex h-10 flex-none items-center gap-1.5 pl-2 text-detail font-bold text-muted-foreground before:absolute before:-inset-y-0.5 before:inset-x-0 before:content-['']"
    >
      <i aria-hidden className={`size-1.5 rounded-full ${amount === "off" || none ? "bg-edge" : "bg-[#ff4500]"}`} />
      Reddit <span className="text-foreground">{none ? "none yet" : AMOUNTS.find((x) => x.k === amount)!.word.toLowerCase()}</span>
      <ChevronDown className="size-4" aria-hidden />
    </button>
  );
}

/** Everyone on it: with you or apart by how much, then whoever has stopped, and why. Someone ahead: Catch up. */
function HereList({ here, onCatchUp, onClose }: { here: LabHere[]; onCatchUp?: (h: LabHere) => void; onClose: () => void }) {
  useSheetHistory(true, onClose);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <button type="button" aria-label="Close" onClick={onClose} className="fixed inset-0 z-10 cursor-default" />
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-label="Who is here"
        data-lab-here-list
        className="absolute inset-x-3 top-11 z-20 max-h-[calc(100%-3rem)] overflow-y-auto rounded-[6px] bg-card px-3 py-1 shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border motion-safe:animate-[chat-in_.2s_cubic-bezier(.2,.8,.3,1)_both]"
      >
        {!here.length && <p className="py-3 text-body-small text-muted-foreground">Nobody else has it open.</p>}
        {[...here]
          .sort((a, b) => Number(OFF.includes(a.state)) - Number(OFF.includes(b.state)))
          .map((h) => (
            <div key={h.id} className="flex min-h-12 items-center gap-3 border-b border-border last:border-b-0">
              <span className={h.state === "lost" ? "opacity-45 grayscale" : ""}>
                <Avatar id={h.id} name={h.name} size={30} />
              </span>
              <b className="min-w-0 flex-1 truncate text-row font-semibold">{h.name}</b>
              <span className={`text-detail ${h.state === "with" ? "text-foreground" : "text-muted-foreground"}`}>{h.where}</span>
              {onCatchUp && (h.ahead ?? 0) > 5000 && (
                <button type="button" onClick={() => (onCatchUp(h), onClose())} className="h-11 text-detail font-bold underline underline-offset-[3px]">
                  Catch up
                </button>
              )}
            </div>
          ))}
      </div>
    </>
  );
}

// ---- the lines ----

/** A person's message: their face where a time used to be, their name in their colour, the time beside it. */
function PersonLine({ p, when, fresh, tight = false, k }: { p: NonNullable<LabItem["person"]>; when: string; fresh: boolean; tight?: boolean; k: string }) {
  const colour = usePersonColour(p.id);
  const rise = fresh ? "motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]" : "";
  if (p.mine)
    return (
      <li data-k={k} data-lab-person={p.name} className={`flex flex-col items-end gap-0.5 ${rise}`}>
        <span className="chosen max-w-[82%] rounded-[4px] px-2.5 py-1.5 text-row leading-[1.35] [overflow-wrap:anywhere]">{p.body}</span>
        <small className="type-num text-detail text-muted-foreground">{when}</small>
      </li>
    );
  if (tight)
    // Within seconds of the one before it: a smaller face and the words beside the name, so twelve typing at once still fit.
    return (
      <li data-k={k} data-lab-person={p.name} data-tight className={`-mt-1.5 flex items-start gap-2 rounded-[4px] bg-card px-2.5 py-1 ${rise}`}>
        <Avatar id={p.id} name={p.name} size={20} />
        <span className="min-w-0 flex-1 text-row leading-[1.35] [overflow-wrap:anywhere]">
          <b className="mr-1.5 text-detail font-bold" style={{ color: inkOf(colour) }}>
            {p.name}
          </b>
          {p.body}
        </span>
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

/** A comment. `two`: no more than two lines of it. A tap opens it: whole, with the way to answer it on Reddit. */
function Comment({ c, text, cover, fresh, two, open, onOpen }: { c: RedditComment; text: (t: string) => string; cover: NameCover | null; fresh?: boolean; two?: boolean; open?: boolean; onOpen?: () => void }) {
  return (
    <div data-lab-comment={c.id} onClick={onOpen} className={`flex flex-none gap-2 px-1 ${fresh ? "motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
      <Dot sub={c.sub} className="mt-1.5" />
      <span className="min-w-0 flex-1 text-body-small leading-[1.4] text-foreground/75 [overflow-wrap:anywhere]">
        <span className={two && !open ? "line-clamp-2" : ""}>
          <RedditBody body={plain(c.body)} text={text} cover={cover} />
        </span>
        <a href={c.url} target="_blank" rel="noopener noreferrer" className={open ? "mt-1 flex h-11 items-center text-detail font-bold text-foreground underline underline-offset-[3px]" : "sr-only focus:not-sr-only"}>
          Upvote or reply on Reddit
        </a>
      </span>
      {c.score >= 5 && (
        <span className="type-num flex flex-none items-center gap-0.5 self-start pt-1 text-detail text-muted-foreground">
          <svg viewBox="0 0 10 10" aria-hidden className="size-[9px] fill-current">
            <path d="M5 1.5 9.2 8.2H.8z" />
          </svg>
          {c.score}
        </span>
      )}
    </div>
  );
}

/** A stretch of Reddit between two people: how many, and one of them. A tap opens it in place, six of it first. `not`: the one still at
 *  the list's foot, so it's never said twice. */
function Stretch({ k, cs, not, text, cover, open, onToggle }: { k: string; cs: RedditComment[]; not: string | null; text: (t: string) => string; cover: NameCover | null; open: boolean; onToggle: () => void }) {
  const [every, setEvery] = useState(false);
  const mine = useContext(Dots).mine;
  const others = cs.filter((c) => c.id !== not);
  const one = oneOf(others.length ? others : cs, mine);
  if (!open)
    return (
      <li data-k={k}>
        <button
          type="button"
          data-lab-stretch={cs.length}
          aria-expanded={false}
          onClick={onToggle}
          className="nd-press relative flex h-7 w-full items-center gap-2 px-1 text-left text-detail before:absolute before:-inset-y-2 before:inset-x-0 before:content-['']"
        >
          <Dot sub={one.sub} className="opacity-60" />
          {cs.length > 1 && <span className="flex-none text-muted-foreground">{cs.length} from Reddit</span>}
          <span className="min-w-0 flex-1 truncate text-foreground/75">
            <OneLine body={one.body} text={text} cover={cover} />
          </span>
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
      <button type="button" aria-expanded onClick={onToggle} className="flex h-11 w-full items-center gap-2 px-2.5 text-detail font-bold text-muted-foreground">
        {every || cs.length <= 6 ? `${cs.length} from Reddit` : `6 of ${cs.length} from Reddit`}
        <ChevronUp className="ml-auto size-4" aria-hidden />
      </button>
      <div className="flex flex-col gap-2 px-1.5 pb-2.5">
        {top.map((c) => (
          <Comment key={c.id} c={c} text={text} cover={cover} />
        ))}
        {!every && cs.length > top.length && (
          <button type="button" onClick={() => setEvery(true)} className="h-11 self-start px-1 text-detail font-bold underline underline-offset-[3px]">
            See all {cs.length}
          </button>
        )}
      </div>
    </li>
  );
}

/** What Reddit's saying now, at "A few": one of what's come since someone last spoke, held long enough to read (6 s, 9 for a long one),
 *  then the next. `hold`: one you've opened stays until you close it. */
function useOneAtATime(cs: RedditComment[], keep: number, on: boolean, mine: string | null, hold: boolean) {
  const [shown, setShown] = useState<RedditComment[]>([]);
  const ref = useRef({ cs, keep, mine, hold });
  useEffect(() => {
    ref.current = { cs, keep, mine, hold };
  });
  useEffect(() => {
    if (!on) return;
    const seen = new Set<string>();
    let t = 0;
    const next = () => {
      const { cs, keep, mine, hold } = ref.current;
      // What's being said now: nothing older than half a minute before the newest (a busy minute's first words, or a thread's early part
      // read late, are history).
      const since = (cs[cs.length - 1]?.at ?? 0) - 30_000;
      const fresh = hold ? [] : cs.filter((c) => !seen.has(c.id) && c.at >= since);
      let wait = 1200;
      if (fresh.length) {
        // Opened on a full chat: its last few at once, then one at a time.
        const first = !seen.size;
        for (const x of fresh) seen.add(x.id);
        if (first) setShown(fresh.slice(-keep));
        else {
          const c = oneOf(fresh, mine);
          setShown((s) => [...s.filter((x) => x.id !== c.id), c].slice(-keep));
          wait = c.body.length > 90 ? 9000 : 6000;
        }
      }
      t = window.setTimeout(next, wait);
    };
    t = window.setTimeout(next, 600);
    return () => window.clearTimeout(t);
  }, [on]);
  const here = new Set(cs.map((c) => c.id));
  return shown.filter((c) => here.has(c.id));
}

/** A run of what's being said now, the newest at its foot, fading out at its top when there's more than fits. */
function Run({ cs, height, text, cover, open, onOpen }: { cs: RedditComment[]; height: number; text: (t: string) => string; cover: NameCover | null; open: string | null; onOpen: (id: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (el) el.style.maskImage = first && first.offsetTop < 0 ? "linear-gradient(transparent, #000 28px)" : "";
  });
  return (
    <div ref={box} style={{ height }} className="relative flex flex-col justify-end gap-[9px] overflow-hidden">
      {cs.map((c) => (
        <Comment key={c.id} c={c} text={text} cover={cover} fresh open={open === c.id} onOpen={() => onOpen(open === c.id ? null : c.id)} />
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
/** Reddit's last row: two lines of a comment. */
const TWO = 44;

/** Everyone who's been here since you opened it: someone the reads no longer have has lost their connection (a stand-in: the app keeps no
 *  difference between that and leaving yet). */
function useKnown(here: LabHere[]): LabHere[] {
  const [known, setKnown] = useState<LabHere[]>([]);
  const fresh = here.filter((h) => !known.some((k) => k.id === h.id));
  if (fresh.length) setKnown([...known, ...fresh]);
  return [...here, ...known.filter((k) => !here.some((h) => h.id === k.id)).map((k): LabHere => ({ ...k, state: "lost", where: "Lost connection", ahead: 0 }))];
}

export function LabChat({
  items: all,
  here: hereNow,
  pane,
  text,
  cover,
  over,
  threads: found,
  subs,
  ready,
  failed = false,
  tints = {},
  mine = null,
  asOf = null,
  onCatchUp,
  known = false,
}: {
  /** Whether who's here has been read: nothing is said of it before (and never on a game, which has no such read yet). */
  known?: boolean;
  items: LabItem[];
  here: LabHere[];
  pane: React.RefObject<HTMLDivElement | null>;
  text: (t: string) => string;
  cover: NameCover | null;
  over?: React.ReactNode;
  /** The threads in it, the subreddits the app reads here, whether the first look for them is in, and whether it couldn't be had. */
  threads: LabThread[];
  subs: string[];
  ready: boolean;
  failed?: boolean;
  /** On a game, each team's subreddit's colour, and your own team's subreddit. */
  tints?: Record<string, string | null>;
  mine?: string | null;
  /** Behind live, your moment (ms): no thread posted after it is offered, since its title could tell you. */
  asOf?: number | null;
  onCatchUp?: (h: LabHere) => void;
}) {
  const here = useKnown(hereNow);
  const [amount, setAmount] = useAmount();
  const [silenced] = useSilenced();
  const [panel, setPanel] = useState<"main" | "add" | null>(null);
  const [added, setAdded] = useState<LabThread[]>([]);
  const threads = [...found.filter((t) => !added.some((a) => a.sub.toLowerCase() === t.sub.toLowerCase())), ...added];
  const allOff = threads.length > 0 && threads.every((t) => silenced.includes(t.sub.toLowerCase()));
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
  const latest = said[said.length - 1];
  const quiet = useQuiet(latest?.person?.said ?? 0);
  const [openAt, setOpenAt] = useState<string | null>(null);
  // A comment of what's being said now, opened: it stays, whole, until it's closed.
  const [held, setHeld] = useState<string | null>(null);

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
  // How many since someone last spoke: it only grows (the lab's lines are capped, the count isn't to fall with them).
  const after = latest?.key ?? "";
  const [most, setMost] = useState({ after, n: 0 });
  if (most.after !== after) setMost({ after, n: live.length });
  else if (live.length > most.n) setMost({ after, n: live.length });

  const few = useOneAtATime(live, 14, amount === "few", mine, held != null);
  // With the room to itself, what was said just before the first of those tops it up, so it opens full.
  const before = few.length ? live.filter((c) => c.at < few[0].at) : live;
  const upTo = quiet || !rows.length ? [...before.slice(-60).sort((a, b) => worth(b) - worth(a)).slice(0, Math.max(0, 14 - few.length)).sort((a, b) => a.at - b.at), ...few] : few;
  const shown = amount === "all" ? live.slice(-40) : upTo;

  // ---- one list, kept to its newest until you scroll back ----
  const list = useRef<HTMLOListElement>(null);
  const pinned = useRef(true);
  const topWas = useRef(0);
  const touching = useRef(false);
  const tops = useRef(new Map<string, number>());
  const [away, setAway] = useState({ below: 0, above: false });
  const mark = useCallback(() => {
    const m = new Map<string, number>();
    for (const el of list.current?.querySelectorAll<HTMLElement>("[data-k]") ?? []) m.set(el.dataset.k!, el.offsetTop - (list.current?.scrollTop ?? 0));
    tops.current = m;
  }, []);
  const look = useCallback(() => {
    const el = list.current;
    if (!el) return;
    // Only your own scroll back lets go of the newest; a row arriving never does.
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 30) pinned.current = true;
    else if (el.scrollTop < topWas.current - 1) pinned.current = false;
    topWas.current = el.scrollTop;
    mark();
    const box = el.getBoundingClientRect();
    const rows = [...el.querySelectorAll<HTMLElement>("[data-lab-person]")].map((r) => r.getBoundingClientRect());
    setAway({ below: rows.filter((r) => r.top > box.bottom - 24).length, above: !pinned.current && rows.some((r) => r.bottom < box.top + 8) });
  }, [mark]);
  const settle = useCallback(() => {
    const el = list.current;
    if (el && pinned.current && !touching.current) el.scrollTop = el.scrollHeight;
  }, []);
  // Reddit's room at the foot of the list: two lines while people talk (a third of it at All), most of it once they've been quiet, all of it
  // with nobody. Where the small phone hasn't room for both, Reddit's goes. It never changes with a finger on the chat.
  const alone = !rows.length;
  const want = amount === "off" || !shown.length ? (amount === "off" || !live.length ? 0 : TWO) : alone ? room : quiet ? Math.round(room * 0.6) : amount === "all" ? Math.max(TWO, Math.round(room * 0.34)) : room < 190 ? 0 : TWO;
  const [foot, setFoot] = useState(want);
  useEffect(() => {
    if (want === foot) return;
    const t = window.setInterval(() => !touching.current && setFoot(want), 60);
    return () => window.clearInterval(t);
  }, [want, foot]);
  // What moved slides from where it was (transforms alone), so a stretch folding or the foot growing is one movement.
  useLayoutEffect(() => {
    if (touching.current) return;
    const was = tops.current;
    settle();
    mark();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const el of list.current?.querySelectorAll<HTMLElement>("[data-k]") ?? []) {
      const from = was.get(el.dataset.k!);
      const d = from == null ? 0 : from - tops.current.get(el.dataset.k!)!;
      if (Math.abs(d) > 1 && Math.abs(d) < 900) el.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.16,1,.3,1)" });
    }
  }, [settle, mark, rows, room, foot, amount, held]);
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
  const press = () => {
    touching.current = true;
  };
  const lift = () => {
    touching.current = false;
    window.setTimeout(settle, 80);
  };
  const go = (dir: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const all = [...el.querySelectorAll<HTMLElement>("[data-lab-person]")];
    const to = dir > 0 ? all.find((r) => r.getBoundingClientRect().top > box.bottom - 24) : all.reverse().find((r) => r.getBoundingClientRect().bottom < box.top + 8);
    if (to) el.scrollBy({ top: to.getBoundingClientRect().top - box.top - 40, behavior: "smooth" });
    else if (dir > 0) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  const small = foot <= TWO;
  // How many there have been, where there's room for a line of it.
  const head = !alone && foot >= 140;
  const newest = shown[shown.length - 1] ?? null;
  const atFoot = small ? (shown.find((c) => c.id === held) ?? newest) : null;
  const say = ready && amount !== "off" && !live.length ? (!threads.length ? "none" : allOff ? "off" : null) : null;
  const now =
    foot > 0 ? (
      small ? (
        <li data-lab-now="two lines" style={{ minHeight: TWO }} className="flex-none">
          {atFoot && <Comment key={atFoot.id} c={atFoot} text={text} cover={cover} fresh two open={held === atFoot.id} onOpen={() => setHeld((x) => (x === atFoot.id ? null : atFoot.id))} />}
        </li>
      ) : (
        <li data-lab-now="tall" style={{ height: foot - (alone ? 8 : 0) }} className={`flex flex-none flex-col ${alone ? "" : "border-t border-border pt-1"}`}>
          {head && <p className="flex h-7 flex-none items-center px-1 text-detail text-muted-foreground">{most.n} from Reddit</p>}
          <Run cs={shown} height={foot - (alone ? 8 : 5) - (head ? 28 : 0) - 8} text={text} cover={cover} open={held} onOpen={setHeld} />
        </li>
      )
    ) : say || failed ? (
      <li data-lab-none={failed ? "failed" : say} className="flex-none">
        {failed ? (
          <p className="flex h-11 items-center gap-2 px-1 text-body-small text-muted-foreground">
            <Loader className="size-3.5" aria-hidden />
            Reddit isn&rsquo;t answering. Trying again.
          </p>
        ) : (
          <button type="button" onClick={() => setPanel(say === "none" ? "add" : "main")} className="flex h-11 w-full items-center gap-2 px-1 text-left text-body-small text-muted-foreground">
            <i aria-hidden className="size-1.5 flex-none rounded-full bg-edge" />
            {say === "none" ? "No Reddit thread found" : threads.length > 1 ? "Both threads are off" : `r/${threads[0]?.sub} is off`}
            <span className="font-bold text-foreground underline underline-offset-[3px]">{say === "none" ? "Find one" : "Turn on"}</span>
          </button>
        )}
      </li>
    ) : null;

  return (
    <Dots.Provider value={dots}>
      <div ref={pane} style={{ flex: "1 1 0" }} className="relative flex min-h-0 flex-col">
        <div data-lab-head className="flex h-10 flex-none items-center gap-2 px-3">
          <Here here={here} known={known} open={people} onOpen={() => setPeople((x) => !x)} />
          <AmountWord amount={allOff ? "off" : amount} none={ready && !threads.length && amount !== "off"} open={panel != null} onOpen={() => setPanel("main")} />
        </div>
        {/* What friends say, said once to a screen reader; Reddit's lines never interrupt it. */}
        <p aria-live="polite" className="sr-only">
          {latest?.fresh && !latest.person!.mine && typeof latest.person!.body === "string" ? `${latest.person!.name}: ${latest.person!.body}` : ""}
        </p>
        <div ref={body} className="flex min-h-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            <ol
              ref={listRef}
              data-lab-list
              onScroll={look}
              onTouchStart={press}
              onTouchEnd={lift}
              onTouchCancel={lift}
              aria-label="Chat"
              className="relative flex h-full flex-col gap-2.5 overflow-y-auto px-3 pb-2 [&>:first-child]:mt-auto"
            >
              {rows.map((r) => {
                if (r.cs)
                  return amount === "off" ? null : (
                    <Stretch
                      key={r.key}
                      k={r.key}
                      cs={r.cs}
                      not={atFoot?.id ?? null}
                      text={text}
                      cover={cover}
                      open={openAt === r.key}
                      onToggle={() => {
                        pinned.current = false;
                        setOpenAt((x) => (x === r.key ? null : r.key));
                        window.setTimeout(look, 60);
                      }}
                    />
                  );
                const it = r.item!;
                return it.person ? <PersonLine key={r.key} k={r.key} p={it.person} when={it.when} fresh={it.fresh} tight={r.tight} /> : it.node;
              })}
              {now}
            </ol>
            {(away.below > 0 || away.above) && (
              // Between people, one at a time: up to the message before, down to the next, and at the end back to now.
              <div className="absolute inset-x-0 bottom-2 z-[2] flex justify-center">
                <span className="flex h-11 items-stretch overflow-hidden rounded-full bg-plate text-detail font-bold text-plate-foreground shadow-[0_8px_20px_rgba(0,0,0,.45)]">
                  {away.above && (
                    <button type="button" aria-label="The message before" onClick={() => go(-1)} className="nd-press grid w-12 place-items-center border-r border-border">
                      <ArrowUp className="size-4" aria-hidden />
                    </button>
                  )}
                  <button type="button" data-lab-skip={away.below} onClick={() => go(1)} className="nd-press flex items-center gap-2 px-4">
                    {away.below > 0 ? `${away.below} from ${away.below === 1 ? "a friend" : "friends"}` : "Back to now"}
                    <ArrowDown className="size-4" aria-hidden />
                  </button>
                </span>
              </div>
            )}
          </div>
        </div>
        {panel && (
          <RedditPanel
            key={panel}
            start={panel}
            threads={threads}
            subs={subs}
            dotOf={dots.of}
            asOf={asOf}
            amount={amount}
            setAmount={(a) => {
              pinned.current = true;
              setAmount(a);
            }}
            onAdd={(t) => setAdded((x) => [...x.filter((a) => a.sub.toLowerCase() !== t.sub.toLowerCase()), { ...t, added: true }])}
            onPutBack={(t) => setAdded((x) => x.filter((a) => a.id !== t.id))}
            onClose={() => setPanel(null)}
          />
        )}
        {people && <HereList here={here} onCatchUp={onCatchUp} onClose={() => setPeople(false)} />}
        {over}
      </div>
    </Dots.Provider>
  );
}
