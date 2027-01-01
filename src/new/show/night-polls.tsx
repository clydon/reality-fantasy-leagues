"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import { between, dueNow, footLine, mostSaid, nearEnd, nightLine, rated, usualMs, whoseLine, type Given, type Through } from "@/lib/game/night-polls";
import type { CallsRead } from "../data";
import { colourField } from "../sports/team-field";
import { Away, TimeLeft } from "../sports/midgame/parts";
import { tossed, type Was } from "../sports/midgame/moves";
import { useWriting } from "../sports/midgame/writing";
import { Avatar } from "../ui/bars";
import { FitLine, FitName } from "../ui/fit-line";
import { useWidth } from "../ui/use-width";
import { Face } from "./parts";
import { useUp } from "./use-up";

// The polls on a night of a show (docs/PLAN-show-nights.md; the mock: src/new/dev/along-lab on `along-split`; what's asked and when: src/lib/game/night-polls.ts). The picture's the question:
// it comes down from under the bar over what's at the top and the talk's oldest lines, your faces go and stand with who you mean, and it goes back the same way. What's just been said is never
// under it, and somebody typing never has one come. It waits 45 seconds (use-up.ts, the friend's-call card's own clock), then it's a line in the talk that opens it again.
//
// Nobody has a right answer, so nothing's ever white here but your own ring, nothing falls over and nothing's paid. Nobody else's place is shown till you've said yours, or put it away. Two put
// away unanswered and it's quiet for the night; nothing's sent to anybody, counted, or lit up for one you let go by.

type Polls = NonNullable<CallsRead["polls"]>;
type Poll = Polls["polls"][number];

const UP_MS = 45_000;
/** Yours: till the others are in, or this long; then once they are. */
const WAIT_MS = 14_000;
const ALL_IN_MS = 5_000;
/** One whose moment went by longer ago than this isn't brought up: it's there in the talk. */
const NEWS_MS = 3 * 60_000;
/** Put away unanswered this many times, and it's quiet for the night. */
const QUIET = 2;

// ---- what this phone knows of the night ----

/** came: where your clock was as each was due. had: it's had its turn. shut: you put it away. */
interface Marks {
  came: Record<string, number>;
  had: string[];
  shut: string[];
}
const NONE: Marks = { came: {}, had: [], shut: [] };
const keyOf = (seasonId: string, n: number) => `gys-polls:${seasonId}:${n}`;
function readMarks(seasonId: string, n: number): Marks {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(seasonId, n)) ?? "null") as Partial<Marks> | null;
    const words = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === "string") : []);
    return v ? { came: Object.fromEntries(Object.entries(v.came ?? {}).filter((e): e is [string, number] => Number.isFinite(e[1]))), had: words(v.had), shut: words(v.shut) } : NONE;
  } catch {
    return NONE;
  }
}
/** The ones put away here, for the read: whoever's put one away may see what the others said. */
export const shutPolls = (seasonId: string, n: number): string[] => readMarks(seasonId, n).shut;

export interface NightPollsOn {
  seasonId: string;
  n: number;
  /** "Episode 9", as this show says it. */
  episode: string;
  me: { id: string; name: string };
  read: Polls | null;
  /** Where you are is known: till the episode's own read is in, a live clock would pass for one with no adverts in it, and minutes further on than it is. */
  ready: boolean;
  /** Where you are in it. */
  at: number;
  through: Through;
  slotMs: number;
  /** The episode's running where you are, or it's stopped for an advert on live television. */
  playing: boolean;
  /** Watched to its end, or put away: what's left is asked on the page at its end. */
  over: boolean;
  /** Something else is open, or up: it waits. */
  quiet: boolean;
  /** Who else is on it with you now. */
  here: { id: string; name: string }[];
  /** The show's own colour. */
  colour: string;
  onSay: (key: string, answer: string, asked: number) => void;
  /** One's been put away: what the others said is yours to read. */
  onShut: () => void;
}

export function useNightPolls(o: NightPollsOn): { lines: { key: string; at: number; node: ReactNode }[]; card: ReactNode; end: ReactNode; /** The night ends on how the episode was: the page there needn't ask it as well. */ how: boolean } {
  const { seasonId, n, read, at, over, colour } = o;
  const [marks, setMarks] = useState<Marks>(() => readMarks(seasonId, n));
  const mark = useCallback(
    (f: (m: Marks) => Marks) =>
      setMarks((m) => {
        const to = f(m);
        try {
          localStorage.setItem(keyOf(seasonId, n), JSON.stringify(to));
        } catch {
          /* private browsing: this visit's own memory has it */
        }
        return to;
      }),
    [seasonId, n]
  );
  const { episode } = o;
  const polls = useMemo(() => (read?.polls ?? []).map((p) => rated(p, episode)), [read, episode]);
  const nameOf = useCallback((key: string) => called(read?.people.find((p) => p.key === key)?.name ?? ""), [read]);
  const due = o.ready ? polls.filter((p) => dueNow(p, o.through, over)) : [];
  const skipped = marks.shut.filter((k) => !polls.find((p) => p.key === k)?.yours).length >= QUIET;
  const writing = useWriting();

  // As each comes due: where you were. One that went by before this was open (you came late, or your clock was moved on) has had its turn: it's in the talk, and nothing comes down for it.
  const fresh = due.filter((p) => !(p.key in marks.came));
  const freshKeys = fresh.map((p) => p.key).join();
  useEffect(() => {
    if (!freshKeys || (!o.playing && !over)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock's got to it: what this phone's told of is kept from here on
    mark((m) => {
      const news = (p: Poll) => p.when === "end" || ((p.when === "late" ? o.through.least : o.through.most) - p.at) * o.slotMs < NEWS_MS;
      const late = fresh.filter((p) => !news(p) || p.yours);
      return { ...m, came: { ...m.came, ...Object.fromEntries(fresh.map((p) => [p.key, p.yours?.asked ?? (news(p) ? at : Math.min(at, usualMs(p, o.slotMs)))])) }, had: [...new Set([...m.had, ...late.map((p) => p.key)])] };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as one comes due, never with each tick of the clock
  }, [freshKeys, o.playing, over, mark]);

  // One that was up as the app was closed, or put off by something else for minutes, has had its turn too: come back to later, it would stand in front of the one that's due.
  const hadTurn = (p: Poll) => marks.had.includes(p.key) || at - (marks.came[p.key] ?? at) > NEWS_MS;
  const next = over || skipped ? null : (due.find((p) => p.key in marks.came && !p.yours && !hadTurn(p) && !marks.shut.includes(p.key)) ?? null);
  const poll = (key: string) => polls.find((p) => p.key === key) ?? null;
  const togo = (p: Poll | null) => o.here.filter((h) => !p?.given?.some((g) => g.userId === h.id));
  const [shownKey, setShownKey] = useState<string | null>(null);
  const shown = shownKey ? poll(shownKey) : null;
  const { up, held, hold, leave, raise } = useUp({
    // On a very short screen it would be all there is: it's a line in the talk, and opens from there.
    next: next && o.playing && !(typeof window !== "undefined" && window.innerHeight < 520) ? { id: next.key, ms: UP_MS } : null,
    wait: o.quiet || writing || over,
    of: (id) => ((p) => ({ open: !!p, mine: !!p?.yours }))(poll(id)),
    mineMs: shown?.yours && !togo(shown).length ? ALL_IN_MS : WAIT_MS,
    onTurn: (id, away) => mark((m) => ({ ...m, had: [...new Set([...m.had, id])] , ...(away && !poll(id)?.yours ? { shut: [...new Set([...m.shut, id])] } : {}) })),
  });
  if ((up?.id ?? null) !== shownKey) setShownKey(up?.id ?? null);
  const { onShut } = o;
  const shutN = marks.shut.length;
  const shutWas = useRef(shutN);
  useEffect(() => {
    if (shutWas.current !== shutN) onShut();
    shutWas.current = shutN;
  }, [shutN, onShut]);
  const askedAt = (p: Poll) => marks.came[p.key] ?? p.yours?.asked ?? Math.min(at, usualMs(p, o.slotMs));
  const say = (p: Poll, answer: string) => answer !== p.yours?.answer && o.onSay(p.key, answer, askedAt(p));
  const lines: { key: string; at: number; node: ReactNode }[] = [];
  for (const p of due) {
    // (One that's up has its line already, under it, so nothing in the talk moves as it's put away: 1142.)
    if (p.key !== up?.id && !(p.yours || hadTurn(p))) continue;
    const others = (p.given ?? []).filter((g) => !g.you).length;
    // One you put away with nobody else in it is nothing; nor's one left by on a night you've asked to be left alone.
    if (p.key !== up?.id && !p.yours && (marks.shut.includes(p.key) ? !others : skipped)) continue;
    lines.push({ key: `p:${p.key}`, at: askedAt(p), node: <PollLine p={p} read={read!} nameOf={nameOf} me={o.me} onOpen={() => raise(p.key, !!p.yours || marks.shut.includes(p.key))} /> });
  }
  // The night, once there's nothing more to ask you.
  const told = polls.filter((p) => p.given?.length);
  const done = polls.length > 0 && due.length === polls.length && polls.every((p) => p.yours || hadTurn(p) || marks.shut.includes(p.key)) && !up;
  // (One thing said is on its own line already.)
  const made = polls.some((p) => p.yours) && told.length > 1 ? <Made polls={told as (Poll & { given: Given[] })[]} nameOf={nameOf} colour={colour} /> : null;
  if (done && made && !over) lines.push({ key: "p:night", at: Math.max(...polls.map(askedAt)) + 1, node: <li>{made}</li> });

  const card =
    up && shown ? (
      <div data-poll-place className="pointer-events-none absolute inset-x-0 top-0 z-[25] overflow-clip pb-10">
        <div
          key={up.id}
          className={`pointer-events-auto max-w-[560px] ${up.leaving ? "tb-gone" : "motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]"}`}
          onPointerEnter={() => hold(true)}
          onPointerLeave={() => hold(false)}
          onFocus={(e) => e.target.matches(":focus-visible") && hold(true)}
          onBlur={() => hold(false)}
        >
          <PollCard p={shown} read={read!} nameOf={nameOf} me={o.me} here={togo(shown)} colour={colour} look={!!up.look} onSay={up.leaving || up.look ? undefined : (a) => say(shown, a)} onAway={() => leave(true, !shown.yours)} foot={shown.yours || up.ms === null || up.leaving ? null : <TimeLeft ms={up.ms} held={held} />} />
        </div>
      </div>
    ) : null;

  return { lines, card: over ? null : card, end: over ? <AtTheEnd {...o} polls={due} marks={marks} skipped={skipped} nameOf={nameOf} made={made} say={say} away={(k) => mark((m) => ({ ...m, shut: [...new Set([...m.shut, k])] }))} /> : null, how: over && polls.some((p) => p.key === "give") };
}

/** What's left to ask as it ends, on the page there: over nothing, so with no clock on it, each staying where it is as it's answered. */
function AtTheEnd({ polls, marks, skipped, nameOf, made, say, away, me, here, read, colour, through }: NightPollsOn & { polls: Poll[]; marks: Marks; skipped: boolean; nameOf: (k: string) => string; made: ReactNode; say: (p: Poll, a: string) => void; away: (k: string) => void }) {
  // (Put away part of the way through, there's nothing to ask about how it came out.) Settled as they first read, so nothing here comes or goes under a thumb.
  const [asks, setAsks] = useState<string[] | null>(null);
  if (asks === null && polls.length) setAsks(skipped || !nearEnd(through) ? [] : polls.filter((p) => p.when !== "soon" && !p.yours && !marks.shut.includes(p.key)).map((p) => p.key));
  if (!asks) return null;
  return (
    <div data-polls-end className="mt-4 flex flex-col gap-3 empty:hidden">
      {asks.map((k) => {
        const p = polls.find((x) => x.key === k);
        if (!p || (marks.shut.includes(k) && !p.yours)) return null;
        return (
          <div key={k} className="-mx-4 max-w-[560px]">
            <PollCard p={p} read={read!} nameOf={nameOf} me={me} here={here.filter((h) => !p.given?.some((g) => g.userId === h.id))} colour={colour} look={false} onSay={(a) => say(p, a)} onAway={() => away(k)} foot={null} still />
          </div>
        );
      })}
      {/* Its place is held while there's one coming, so the buttons at the foot stay where they are as it's answered. */}
      {(made || (asks.length > 0 && polls.filter((p) => p.given?.length || asks.includes(p.key)).length > 1)) && <div className="min-h-[104px]">{made}</div>}
    </div>
  );
}

// ---- the card ----

const field = (colour: string) => `linear-gradient(180deg, ${colourField(colour, "rest")}, color-mix(in oklab, ${colourField(colour, "rest")} 22%, #0b0e15) 88%)`;
const FOOT = "polygon(0 0,100% 0,100% calc(100% - 14px),0 100%)";
/** What's always over and under it: the bar and the line, the talk's box, and enough of the talk to follow. */
const roomNow = (many: boolean) => {
  const h = typeof window === "undefined" ? 760 : window.innerHeight;
  return h - 84 - 68 - (h >= 700 ? 150 : many ? 60 : 90);
};

function PollCard({ p, read, nameOf, me, here, colour, look, onSay, onAway, foot, still = false }: { p: Poll; read: Polls; nameOf: (k: string) => string; me: { id: string; name: string }; /** Who's on it and hasn't said, as far as you may know. */ here: { id: string; name: string }[]; colour: string; look: boolean; onSay?: (a: string) => void; onAway: () => void; foot: ReactNode; /** On a page of its own, over nothing. */ still?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const was = useRef<Was | null>(null);
  const [boxRef, w] = useWidth();
  const given = useMemo(() => [...(p.given ?? [])].sort((a, b) => Number(b.you) - Number(a.you)), [p.given]);
  const mine = p.yours?.answer ?? null;
  const open = p.given != null;
  // Everybody's in (or it's only being looked at): the most of you grows, and the rest give it room.
  const sum = open && given.length > 0 && (look || !here.length);
  const sig = given.map((g) => `${g.userId}:${g.answer}`).join();
  useLayoutEffect(() => {
    if (root.current) was.current = tossed(root.current, was.current, true);
  }, [sig]);
  const [room] = useState(() => (still ? 470 : roomNow(p.form === "faces" && read.people.length > 16)));
  const body = { p, given, mine, sum, w, onSay };
  // (Whose it is that everybody's waiting for, once yours is in.)
  const waits = mine && !look && here.length ? (here.length === 1 ? `${here[0].name}’s thinking` : `${here.length} to go`) : null;
  const words = waits ?? (open ? footLine(p, given, nameOf) : p.form === "number" ? "Out of ten" : "No right answer");
  return (
    <section aria-label={p.ask} data-poll={p.key} data-poll-form={p.form} data-poll-stage={sum ? "sum" : mine ? "mine" : "ask"} className="relative text-foreground">
      {/* The line it's over fades out from under it, never cut through. */}
      {!still && <i aria-hidden className="absolute inset-x-0 -bottom-7 h-11 bg-gradient-to-b from-background via-background/80 to-transparent" />}
      {/* (Clipped, never "hidden": that can still be scrolled, and a tap on an answer moved everything in it up a little.) */}
      <div ref={root} className="relative overflow-clip" style={{ background: field(colour), clipPath: FOOT }}>
        {foot && <span className="absolute inset-x-0 top-0 h-0.5">{foot}</span>}
        <div ref={boxRef} className="relative z-[2] flex items-start justify-between gap-2 pl-4 pr-3 pt-3.5 [&_[data-mid-away]]:text-white/80">
          <h2 data-poll-ask className="type-title min-w-0 max-w-[340px] text-balance text-headline leading-[.9] max-[379px]:text-headline-card">{p.ask}</h2>
          {!(still && mine) && <Away onClick={onAway} />}
        </div>
        {p.form === "faces" ? <Faces {...body} people={read.people} height={room - 84 - 52} /> : p.form === "sides" ? <Sides {...body} /> : <Number_ {...body} />}
        <div className="relative flex h-[52px] items-center gap-1 px-4 pb-2.5">
          {!mine && !look && (
            <span data-chip-home="face" className="flex-none rounded-[4px] outline-2 outline-foreground">
              <Avatar id={me.id} name={me.name} size={26} />
            </span>
          )}
          {!look && (
            <span className="flex items-center gap-1 pl-1 opacity-40 grayscale-[.4]" data-chip-from aria-hidden>
              {here.slice(0, w < 380 ? 4 : 6).map((h) => (
                <Avatar key={h.id} id={h.id} name={h.name} size={24} />
              ))}
            </span>
          )}
          <span aria-live="polite" data-poll-words className="ml-auto min-w-0 text-right text-body-small font-semibold leading-tight">
            {words}
          </span>
        </div>
      </div>
    </section>
  );
}

/** Somebody's face where they said. Its attributes are what moves it there (sports/midgame/moves.ts): out of the row at the foot, up and over, the first time it's drawn. */
function Stands({ g, s, style }: { g: Given; s: number; style: CSSProperties }) {
  return (
    <span data-chip-of={g.userId} data-chip-you={g.you || undefined} data-to={g.answer} data-bet="0" className="pointer-events-none absolute block" style={{ width: s, height: s, ...style }}>
      <span data-chip-up className={`block rounded-[4px] ${g.you ? "outline-2 outline-foreground" : "outline-1 outline-black/45"}`}>
        <Avatar id={g.userId} name={g.name} size={s} />
      </span>
    </span>
  );
}
type Body = { p: Poll; given: Given[]; mine: string | null; sum: boolean; w: number; onSay?: (a: string) => void };
const RING = "focus-visible:outline-[3px] focus-visible:outline-foreground";

/** The largest their photos can be, all of them in sight at once, each with room for a name: of two ways as large, the one with fewer rows. */
export function grid(count: number, w: number, h: number): { cols: number; photo: number; row: number } {
  let best = { cols: 1, photo: 0, row: 0 };
  for (let cols = 1; cols <= Math.min(8, count, Math.max(1, Math.floor(w / 54))); cols++) {
    const rows = Math.ceil(count / cols);
    const photo = Math.floor(Math.min(92, w / cols - (cols > 5 ? 6 : 12), h / rows - 27));
    if (photo >= best.photo) best = { cols, photo, row: photo + 27 };
  }
  return best;
}
/** Everybody it could be, and your faces with who each of you means. */
function Faces({ p, given, mine, sum, w, onSay, people, height }: Body & { people: Polls["people"]; height: number }) {
  const wide = w - 24;
  const { cols, photo, row } = grid(people.length, wide, Math.max(150, height));
  const cell = wide / cols;
  const size = Math.min(given.length > 6 ? 22 : 30, Math.round(photo * 0.46));
  const top = mostSaid(given);
  const rows = Math.ceil(people.length / cols);
  const at = (i: number) => {
    const r = Math.floor(i / cols);
    // The last row stands in the middle.
    const inRow = r === rows - 1 ? people.length - r * cols : cols;
    return { x: 12 + ((cols - inRow) * cell) / 2 + ((i % cols) + 0.5) * cell, y: 8 + r * row };
  };
  return (
    <div role="group" aria-label={p.ask} className="relative" style={{ height: rows * row + 14 }}>
      {people.map((x, i) => {
        const a = at(i);
        const here = given.filter((g) => g.answer === x.key);
        const most = sum && top?.answer === x.key && top.n > 1;
        const scale = sum ? (most ? 1.13 : 0.9) : 1;
        return (
          <button
            key={x.key}
            type="button"
            data-poll-answer={x.key}
            aria-pressed={mine === x.key}
            aria-label={`${x.name}${here.length ? `. ${here.map((g) => (g.you ? "You" : g.name)).join(", ")}` : ""}`}
            disabled={!onSay}
            onClick={() => onSay?.(x.key)}
            className={`tb-move absolute text-center ${RING}`}
            style={{ left: a.x - cell / 2, top: a.y, width: cell, height: row, transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: `50% ${photo}px`, opacity: sum && !here.length ? 0.45 : 1, zIndex: most ? 3 : 1 }}
          >
            <span className={`mx-auto block overflow-hidden rounded-[4px] bg-secondary ${mine === x.key && !sum ? "outline-[2.5px] outline-foreground" : ""}`} style={{ width: photo, height: photo }}>
              <Face src={x.photo} name={x.name} className="size-full object-cover object-[50%_14%] text-row" />
            </span>
            <b className="mx-0.5 mt-1 block text-row font-bold leading-none">
              <FitName px={photo < 56 ? 12 : 14} least={9}>
                {called(x.name)}
              </FitName>
            </b>
          </button>
        );
      })}
      {given.map((g) => {
        const i = people.findIndex((x) => x.key === g.answer);
        if (i < 0) return null;
        const a = at(i);
        const with_ = given.filter((x) => x.answer === g.answer);
        const k = with_.indexOf(g);
        const step = with_.length < 2 ? 0 : Math.min(size - 3, (Math.min(cell, photo + 22) - size) / (with_.length - 1));
        return <Stands key={g.userId} g={g} s={size} style={{ left: a.x + (k - (with_.length - 1) / 2) * step - size / 2, top: a.y + photo - size + 4, zIndex: g.you ? 30 : 10 + k }} />;
      })}
    </div>
  );
}

/** Two words meeting on the slant, and each of you over to your side. */
function Sides({ p, given, mine, w, sum, onSay }: Body) {
  const half = w / 2;
  const size = given.length > 6 ? 30 : 44;
  const across = Math.max(1, Math.floor((half - 34) / (size + 6)));
  const top = mostSaid(given);
  const rows = Math.max(1, ...[0, 1].map((s) => Math.ceil(given.filter((g) => g.answer === String(s)).length / across)));
  const height = 92 + Math.max(given.length > 6 ? 3 : 2, rows) * (size + 6);
  return (
    <div role="group" aria-label={p.ask} className="relative" style={{ height }}>
      <i aria-hidden className="pointer-events-none absolute -bottom-16 -top-24 left-0 right-0 block" style={{ background: "linear-gradient(104deg, rgba(255,255,255,.12) 49.8%, rgba(0,0,0,.3) 50.2%)" }} />
      {p.sides!.map((word, s) => {
        const less = sum && top && top.answer !== String(s);
        return (
          <button key={word} type="button" data-poll-answer={s} aria-pressed={mine === String(s)} disabled={!onSay} onClick={() => onSay?.(String(s))} aria-label={`${word}${given.length ? `. ${given.filter((g) => g.answer === String(s)).map((g) => (g.you ? "You" : g.name)).join(", ")}` : ""}`} className={`absolute inset-y-0 text-left ${RING} ${s ? "right-0" : "left-0"}`} style={{ width: half }}>
            <span className={`tb-move absolute top-3 block ${s ? "left-5 right-3" : "left-5 right-6"}`} style={{ opacity: less ? 0.5 : 1 }}>
              <b className="type-title block leading-none">
                <FitLine sizes={[68, 60, 52, 46, 40, 36, 32]}>{word}</FitLine>
              </b>
              {mine === String(s) && <i aria-hidden className="tb-rule mt-1 block h-[3px] w-14 motion-reduce:!animate-none origin-left bg-foreground" />}
            </span>
          </button>
        );
      })}
      {given.map((g) => {
        const s = Number(g.answer);
        const k = given.filter((x) => x.answer === g.answer).indexOf(g);
        return <Stands key={g.userId} g={g} s={size} style={{ left: (s ? half + 16 : 20) + (k % across) * (size + 6), top: 92 + Math.floor(k / across) * (size + 6), zIndex: g.you ? 30 : 10 }} />;
      })}
    </div>
  );
}

/** One to ten along a line, right under what it asks; each of you hangs under your own as you say it, and all of yours as one number, on a pin where it falls. (Nothing's held for them till
 *  there's something to show, and what comes goes under the line, so the numbers never move from under a thumb.) */
function Number_({ p, given, mine, w, sum, onSay }: Body) {
  const col = (w - 32) / 10;
  const x = (v: number) => 16 + (v - 0.5) * col;
  const size = given.length > 6 ? 24 : Math.min(32, Math.floor(col - 3));
  const all = between(given);
  const pinned = sum && given.length > 1;
  const left = Number(all) > 5.5;
  const most = Math.max(0, ...given.map((g) => given.filter((y) => y.answer === g.answer).length));
  const LINE = 52;
  const stack = most ? Math.min(118, most * (size + 3) + 8) : 0;
  const high = pinned ? 72 : 0;
  return (
    <div role="group" aria-label={p.ask} className="relative transition-[height] duration-200 motion-reduce:transition-none" style={{ height: LINE + stack + high + 6 }}>
      <i aria-hidden className="tb-move absolute block w-[3px] origin-top bg-white/85" style={{ left: x(Number(all)) - 1.5, top: LINE, height: stack + high, transform: pinned ? undefined : "scaleY(0)" }} />
      {pinned && (
        <b data-poll-between={all} className="type-num tb-won absolute leading-none [text-shadow:0_3px_16px_rgba(0,0,0,.6)]" style={{ fontSize: 72, top: LINE + stack, ...(left ? { right: w - x(Number(all)) + 10 } : { left: x(Number(all)) + 10 }) }}>
          {all}
        </b>
      )}
      <div className="absolute inset-x-4 flex h-11 overflow-hidden rounded-[4px] bg-black/40" style={{ top: LINE - 44 }}>
        {Array.from({ length: 10 }, (_, i) => String(i + 1)).map((v) => (
          <button key={v} type="button" data-poll-answer={v} aria-pressed={mine === v} aria-label={`${v} out of ten`} disabled={!onSay} onClick={() => onSay?.(v)} className={`type-num grid min-w-0 flex-1 place-items-center text-num ${mine === v ? "chosen" : ""} ${RING} focus-visible:-outline-offset-[3px]`}>
            {v}
          </button>
        ))}
      </div>
      {given.map((g) => {
        const same = given.filter((y) => y.answer === g.answer);
        const k = same.indexOf(g);
        const step = same.length < 2 ? 0 : Math.min(size + 3, (stack - 4 - size) / (same.length - 1));
        return <Stands key={g.userId} g={g} s={size} style={{ left: x(Number(g.answer)) - size / 2, top: LINE + 4 + k * step, zIndex: 30 - k }} />;
      })}
    </div>
  );
}

// ---- in the talk ----

const PLATE = "nd-press flex min-h-[58px] w-full items-center gap-3 rounded-[4px] bg-card px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:outline-foreground";
/** One you've answered, or let go by: what it asked, what you all said, and the way back into it. The same height whichever, so nothing moves as answers come in. */
function PollLine({ p, read, nameOf, me, onOpen }: { p: Poll; read: Polls; nameOf: (k: string) => string; me: { id: string; name: string }; onOpen: () => void }) {
  const given = p.given ?? [];
  const top = mostSaid(given)?.answer ?? p.yours?.answer ?? null;
  const face = p.form === "faces" && top ? (read.people.find((x) => x.key === top) ?? null) : null;
  return (
    <li>
      <button type="button" data-poll-line={p.key} onClick={onOpen} className={PLATE}>
        <span aria-hidden className="grid size-10 flex-none place-items-center overflow-hidden rounded-[3px] bg-secondary">
          {face ? (
            <Face src={face.photo} name={face.name} className="size-full object-cover object-[50%_14%] text-row" />
          ) : given.length ? (
            <b className="type-title px-0.5 text-num leading-none">
              <FitLine sizes={[22, 18, 15, 13, 11]}>{p.form === "number" ? between(given) : top === null ? "Split" : p.sides![Number(top)]}</FitLine>
            </b>
          ) : (
            <span className="opacity-50">
              <Avatar id={me.id} name={me.name} size={28} />
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <b className="line-clamp-2 block text-row font-semibold leading-snug">{p.ask}</b>
          <span data-poll-line-says className="block text-detail font-medium text-muted-foreground">{given.length ? footLine(p, given, nameOf) : p.yours ? "" : "Still open"}</span>
        </span>
        <span aria-hidden className="flex flex-none">
          {given.slice(0, 4).map((g) => (
            <span key={g.userId} className="-ml-1.5 rounded-[3px] ring-2 ring-card">
              <Avatar id={g.userId} name={g.name} size={20} />
            </span>
          ))}
        </span>
        <ChevronDown aria-hidden className="size-4 flex-none text-muted-foreground" />
      </button>
    </li>
  );
}

/** What the night came to, in as few words as it takes. It's what you said, and it says so. */
function Made({ polls, nameOf, colour }: { polls: (Poll & { given: Given[] })[]; nameOf: (k: string) => string; colour: string }) {
  const line = nightLine(polls, nameOf);
  const who = [...new Map(polls.flatMap((p) => p.given).map((g) => [g.userId, g])).values()].sort((a, b) => Number(b.you) - Number(a.you));
  if (!line) return null;
  return (
    <div data-poll-made className="rounded-[4px] px-3.5 pb-4 pt-3.5" style={{ background: field(colour) }}>
      <span className="flex flex-wrap items-center gap-1">
        {who.slice(0, 8).map((g) => (
          <Avatar key={g.userId} id={g.userId} name={g.name} size={24} />
        ))}
        <small className="ml-1.5 text-body-small font-semibold text-white/85">{whoseLine(who.length)}</small>
      </span>
      <p className="type-title mt-3 text-balance text-headline-card leading-none">{line}</p>
    </div>
  );
}
