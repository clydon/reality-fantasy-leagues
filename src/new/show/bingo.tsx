"use client";

import { dayOnly } from "@/lib/game/day-only";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronRight, Grid3x3, RefreshCw, Send, Users, X } from "lucide-react";
import { countedSquares, fullLines, lineState, LINES } from "@/lib/game/bingo";
import { airTime, dayDiff, dayOf } from "../clock";
import { bingoApi, postToCouch, useAfterBingo, useEpisodeBingo, useRefreshBingo, type EpisodeBingo, type Truth } from "../data";
import { useMe } from "../session";
import { orWaiting, takenOut, useOutbox } from "../outbox";
import { Avatar, useNow } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import type { ShowData } from "../screens/show-space";
import { IconBox } from "./parts";
import { SwitchRow } from "../settings/controls";
import { FitLine } from "../ui/fit-line";
import { tells } from "@/lib/who-hears";
import { useSay } from "./say";

// Bingo (docs/PLAN-new-design.md step 12 part 3; the mock's index.html bingoSheet, show.js's bingo job and during-the-episode row,
// episode.js "sam got a line first"), opened from anywhere signed in with openBingo: your card for an episode, three by three, the
// centre free, eight things that might happen, dealt from the episode's bank (the server deals it: bingo.ts; docs/PLAN-bingo-bank.md).
// Before your first tick you can deal yourself a new card, twice, after an "are you sure?" (New card). Before airtime it's ready to
// look at; from airtime, a tap ticks a square (a stamp). On a card dealt from a bank, three in a row asks "Sure all three happened?"
// (Call BINGO, or Undo the last tick): only a called line counts, and calling one tells the couch ("Bingo!"). Once you've seen the
// episode: how each square went (it happened, it didn't, still waiting on the couch), each called line (it counts, it waits, it
// came off), the squares in the couch's called lines waiting on your say ("Did it happen?" Yes / No / Didn't notice), the couch's
// cards (each opens: "Look at their card", as the BINGO notice does, spoiler-guarded by the server) and who got a line first. A
// card from before the banks counts every ticked line, as it always did. Under any bank card, "A square that can't happen? Flag
// it" (step 4): two flags, or an admin's, take a square out of new cards; yours takes it off your card at once if you haven't
// ticked it (Undo in the toast). Weekly Bingo, the talk show's season game, counts the
// lines. Also the rows that open it: Tonight (Extras before airtime, Tonight while it's on), the Games tab's This week, Commercial
// break, the episode page.

export type BingoTarget = {
  seasonId: string;
  couchId: string | null;
  episode: number;
  label: string;
  solo: boolean;
  /** Someone else's card on the couch (step 3's "Look at their card"), read-only. */
  of?: { userId: string; name?: string } | null;
};

type Store = { target: BingoTarget | null; n: number };
let store: Store = { target: null, n: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const SERVER: Store = { target: null, n: 0 };

/** Open a bingo card for an episode: yours (the next to air, one that's on or aired, one you've seen), or with `of`, theirs. */
export function openBingo(target: BingoTarget) {
  store = { ...store, target: null };
  emit();
  setTimeout(() => {
    store = { target, n: store.n + 1 };
    emit();
  }, 30);
}

const close = () => {
  store = { ...store, target: null };
  emit();
};

/** The sheet's host, in the signed-in layout. */
export function BingoSheets() {
  const { target, n } = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
  return <BingoSheet key={n} target={target} onOpenChange={(o) => !o && close()} />;
}

// ---------- Sips (the gallery pass, part 3) ----------

// Sips: the same card played as a drinking game, a sip when a square happens, instead of lines (seed-gallery.md: "off by default,
// sips with any drink, never shots, and no contest for who drank most"). Kept on this phone only, never sent: nobody else sees your
// sips, so nothing can be compared. While it's on, the card counts sips and asks for no line; your ticks are saved as ever.
const SIPS_KEY = "gys-bingo-sips";
const sipsListeners = new Set<() => void>();
function readSips(): boolean {
  try {
    return localStorage.getItem(SIPS_KEY) === "1";
  } catch {
    return false;
  }
}
/** Whether this phone plays bingo as Sips, and the switch. Off by default; off on the server's first draw. */
export function useSips(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(
    (l) => {
      sipsListeners.add(l);
      return () => sipsListeners.delete(l);
    },
    readSips,
    () => false
  );
  const set = (v: boolean) => {
    try {
      if (v) localStorage.setItem(SIPS_KEY, "1");
      else localStorage.removeItem(SIPS_KEY);
    } catch {
      // A private window: it lasts the visit only as far as this draw.
    }
    sipsListeners.forEach((l) => l());
  };
  return [on, set];
}
/** "3 sips": a square ticked is a sip (the free one isn't). */
export const sipsOf = (b: { squares: { key: string }[] }, ticked: readonly number[]) => ticked.filter((i) => b.squares[i]?.key !== "free").length;
export const sipWord = (n: number) => `${n} ${n === 1 ? "sip" : "sips"}`;
const SIPS_LINE = "A sip when a square happens · any drink, never shots";

// ---------- the words ----------

const lineWord = (n: number) => `${n} ${n === 1 ? "line" : "lines"}`;

/** "riley got a line first", "You got a line first". */
function firstWords(b: EpisodeBingo, me: string): string | null {
  if (!b.first) return null;
  return b.first.userId === me ? "You got a line first" : `${b.first.name} got a line first`;
}

/** The squares of a line that aren't free, by label. */
const lineLabels = (b: EpisodeBingo, line: number) => LINES[line].filter((i) => b.squares[i]?.key !== "free").map((i) => b.squares[i].label);

// ---------- the sheet ----------

function BingoSheet({ target, onOpenChange }: { target: BingoTarget | null; onOpenChange: (open: boolean) => void }) {
  const say = useSay();
  const open = !!target;
  const q = useEpisodeBingo(target?.seasonId ?? null, target?.couchId ?? null, target?.episode ?? null, open, target?.of?.userId ?? null);
  const b = q.data;
  const status = (q.error as { status?: number } | null)?.status;
  const theirs = target?.of ? (b?.of?.name ?? target.of.name ?? "Their") : null;
  const now = useNow(false);
  const subtitle = !target
    ? undefined
    : b?.truth
      ? `${target.label} · how it went`
      : theirs
        ? `${target.label}${b?.squares.length ? " · watching together" : ""}`
        : b?.status === "open"
          ? `${target.label} · tap a square when it happens`
          : `${target.label} · ticks open at airtime`;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={theirs ? `${theirs}'s ${say.one ? "" : `${say.ep(target?.episode)} `}bingo` : say.one ? "Bingo" : `${say.Ep(target?.episode)} Bingo`} subtitle={subtitle}>
      {q.isPending && open ? (
        <div aria-busy className="aspect-square w-full animate-pulse rounded-[4px] bg-secondary" />
      ) : !b || !target ? (
        <p className="py-4 text-sm text-muted-foreground">{status === 409 || status === 403 || status === 404 ? ((q.error as Error)?.message ?? "Not open.") : "Couldn't load it. Try again in a moment."}</p>
      ) : theirs ? (
        <TheirCard key={`${b.episode}:${b.of?.userId}`} target={target} b={b} name={theirs} />
      ) : b.status === "none" ? (
        <p className="py-4 type-body ">No card for {say.one ? "the show" : "this episode"} yet: its squares {b.airAt && Date.parse(b.airAt) <= now ? "aren't written" : "are written before it airs"}.</p>
      ) : (
        <Card key={`${b.episode}`} target={target} b={b} />
      )}
    </Sheet>
  );
}

/** The card: the squares, a tick each (from airtime), a line to call (or on an older card, the banner); then how it went. */
function Card({ target, b }: { target: BingoTarget; b: EpisodeBingo }) {
  const say = useSay();
  const me = useMe();
  const after = useAfterBingo();
  // Ticks show at once; the server's answer replaces them.
  const [mine, setMine] = useState<number[]>(b.ticked);
  const [saved, setSaved] = useState(b.ticked);
  if (saved !== b.ticked) {
    setSaved(b.ticked);
    setMine(b.ticked);
  }
  const [last, setLast] = useState<number | null>(null);
  const [calling, setCalling] = useState(false);
  const [popped, setPopped] = useState<number[]>([]);
  const [banner, setBanner] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const live = b.status === "open";
  // Ticks still to send stand, whatever the server's last answer had.
  const unsent = useOutbox().all;
  const here = `bingo:${target.seasonId}:${b.episode}:${target.couchId}:`;
  const ticked = new Set(mine);
  for (const e of unsent) {
    const t = e.kind === "bingo" && e.slot?.startsWith(here) ? (e.body as { square?: number; ticked?: boolean }) : null;
    if (t?.square == null) continue;
    if (t.ticked) ticked.add(t.square);
    else ticked.delete(t.square);
  }
  const full = fullLines(b.squares, ticked);
  const calledLines = b.called.map((c) => c.line).filter((l) => full.includes(l));
  // A card dealt from a bank: a line made asks to be called. The first such line is the one asked about.
  const pending = b.calls && live ? full.filter((l) => !calledLines.includes(l)) : [];
  const inCalled = new Set(calledLines.flatMap((l) => LINES[l]));
  const cheer = (squares: readonly number[]) => {
    setPopped([...squares]);
    setBanner((n) => n + 1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setBanner(0), 1800);
  };
  const tap = async (i: number) => {
    if (!live || b.squares[i]?.key === "free") return;
    const on = !ticked.has(i);
    const next = new Set(ticked);
    if (on) next.add(i);
    else next.delete(i);
    const made = fullLines(b.squares, next).filter((l) => !full.includes(l));
    setMine([...next].sort((x, y) => x - y));
    setLast(on ? i : null);
    // An older card's line counts by itself: Bingo! at once. A bank's waits to be called.
    if (on && made.length && !b.calls && !sips) cheer(made.flatMap((l) => LINES[l]));
    try {
      const card = (await bingoApi.tick(target.seasonId, target.couchId, b.episode, i, on).done) as unknown as EpisodeBingo;
      if (card.squares) after(card, target.couchId);
    } catch (e) {
      if (takenOut(e)) return;
      setMine([...ticked]);
      toast.quiet((e as Error).message);
    }
  };
  const call = async (line: number) => {
    setCalling(true);
    try {
      const sent = bingoApi.call(target.seasonId, target.couchId, b.episode, line);
      const got = await orWaiting<EpisodeBingo>(sent);
      cheer(LINES[line]);
      if (got === "waiting") {
        void sent.done.then((card) => card.squares && after(card as unknown as EpisodeBingo, target.couchId), (e: Error) => takenOut(e) || toast.quiet(e.message));
        return toast("Called. Goes to the couch when you’re back");
      }
      if (got.body.squares) after(got.body, target.couchId);
      const who = tells((got.body as { tells?: string[] }).tells ?? []);
      toast(`Called: ${lineWord(b.called.length + 1)}${who ? `. ${who}` : ""}`);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setCalling(false);
    }
  };
  // Undo: the square just ticked, else the line's last tick.
  const undo = (line: number) => {
    const sq = last !== null && LINES[line].includes(last) ? last : [...b.order].reverse().find((i) => LINES[line].includes(i) && ticked.has(i));
    if (sq !== undefined) void tap(sq);
  };
  const lines = b.calls ? calledLines.length : full.length;
  // The server counts you among who's playing once you've ticked a square: the line says the others.
  const others = b.playing - (b.ticked.length ? 1 : 0);
  const tell = async () => {
    if (!target.couchId) return;
    try {
      await postToCouch(target.seasonId, target.couchId, `Bingo! ${lineWord(lines)} on ${target.label} ${say.ep(b.episode)}`);
      toast("Told the couch · in its chat");
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  const until = b.airAt ? airTime(Date.parse(b.airAt)) : "it airs";
  const [sips, setSips] = useSips();
  const sipped = sipsOf(b, mine);
  // Watching it together (step 13 part 3): who's here with you, on the squares they've ticked (they're where you are).
  const mates = b.together ?? [];
  const matesOn = (key: string) => mates.filter((m) => m.keys.includes(key));
  return (
    <div data-bingo-sheet={b.episode} data-bingo-status={b.truth ? "seen" : b.status}>
      <div className="relative grid grid-cols-3 gap-1.5" role="group" aria-label={say.one ? "Your bingo card" : `${say.Ep(b.episode)} bingo card`} data-bingo-card>
        {b.squares.map((s, i) => (
          <Square
            key={i}
            i={i}
            label={s.label}
            free={s.key === "free"}
            on={ticked.has(i)}
            called={b.calls && inCalled.has(i)}
            truth={b.truth?.[i] ?? null}
            seen={!!b.truth}
            pop={popped.includes(i) && banner > 0}
            live={live}
            mates={s.key === "free" ? [] : matesOn(s.key)}
            onTap={() => void tap(i)}
          />
        ))}
        {banner > 0 && (
          <div key={banner} className="nd-banner pointer-events-none absolute inset-0 grid place-items-center" data-bingo-banner aria-live="polite">
            <span className="type-caption bg-chyron py-2 pl-4 pr-9 text-[52px] leading-none text-chyron-foreground shadow-[0_10px_30px_rgba(0,0,0,.5)] [clip-path:polygon(0_0,100%_0,calc(100%_-_22px)_100%,0_100%)]">
              A line!
            </span>
          </div>
        )}
      </div>
      {mates.length > 0 && (
        <p data-bingo-together className="mt-2.5 flex items-center gap-1.5 text-detail font-semibold text-good">
          <Users className="size-4 flex-none" aria-hidden />
          Watching together · {mates.map((m) => `${m.name} ticked ${m.keys.length}`).join(" · ")}
        </p>
      )}
      {pending.length > 0 && !sips && <CallPanel b={b} line={pending[0]} busy={calling} onCall={() => void call(pending[0])} onUndo={() => undo(pending[0])} />}
      {b.truth ? (
        <HowItWent target={target} b={b} me={me.id} />
      ) : sips ? (
        <div className="mt-3">
          <p data-bingo-line data-bingo-sips={sipped} className="text-row font-semibold">
            {b.status === "ready" ? `Ticks open ${until}` : sipped ? `${sipWord(sipped)} so far` : "Tap a square when it happens"}
          </p>
          <small data-bingo-count className="mt-1 block text-detail text-muted-foreground">
            {SIPS_LINE} · only you see your sips
          </small>
        </div>
      ) : (
        <div className="mt-3">
          <p data-bingo-line className="text-row font-semibold">
            {b.status === "ready"
              ? `Ticks open ${until}`
              : lines
                ? `${lineWord(lines)}${b.calls ? " called" : ""} · ${mine.length} ticked`
                : mine.length
                  ? `${mine.length} ticked · three in a row makes a line`
                  : "Tap a square when it happens"}
          </p>
          <small data-bingo-count className="mt-1 block text-detail text-muted-foreground">
            {b.status === "ready"
              ? "Three in a row, down, across or corner to corner, makes a line"
              : b.scope === "couch"
                ? `${others > 0 ? `${others} more on the couch ${others === 1 ? "is" : "are"} playing` : "Nobody else on the couch has ticked one yet"} · see their cards once you've seen it`
                : "See how your squares went once you've seen it"}
          </small>
          {b.rerollsLeft > 0 && !mine.length && <NewCard key={b.squares.map((s) => s.key).join()} target={target} b={b} />}
          {live && lines > 0 && target.couchId && !target.solo && (
            <Btn wide className="mt-3" onClick={() => void tell()} data-bingo-tell>
              <Send className="size-4" aria-hidden />
              Tell the couch
            </Btn>
          )}
        </div>
      )}
      {!b.truth && (
        <div data-bingo-sips-switch className="mt-3 border-t border-border">
          <SwitchRow on={sips} title="Play it as Sips" line={sips ? "Just on this phone · lines are off while it's on" : SIPS_LINE} onChange={setSips} data="bingo-sips" />
        </div>
      )}
      {b.calls && <FlagSquares target={target} b={b} />}
    </div>
  );
}

/**
 * "This square's unfair" (step 4): flag a square that can't happen (or can't be seen). Two flags, or an admin's, take it out of
 * everyone's new cards; yours takes it off your own card at once if you haven't ticked it (the toast's Undo puts it back), and a
 * card you've ticked keeps it.
 */
function FlagSquares({ target, b }: { target: BingoTarget; b: EpisodeBingo }) {
  const after = useAfterBingo();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const kept = b.ticked.length > 0;
  const flag = async (key: string, on: boolean) => {
    setBusy(key);
    try {
      after(await bingoApi.flag(target.seasonId, target.couchId, b.episode, key, on), target.couchId);
      if (!on) toast("Flag taken back");
      else if (kept) toast("Flagged · it stays on your card: you've ticked it");
      else toast("Flagged · a new square in its place", { undo: () => void flag(key, false) });
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-4 min-h-11 text-detail text-muted-foreground underline underline-offset-2" data-bingo-flag-open>
        A square that can&apos;t happen? Flag it
      </button>
    );
  return (
    <div data-bingo-flags className="mt-4 rounded-[4px] border border-border p-3">
      <p className="text-row font-semibold">This square&apos;s unfair</p>
      <small className="mt-0.5 block text-detail leading-snug text-muted-foreground">
        Two flags, or an admin&apos;s, take a square out of new cards. {kept ? "Yours stays on this card: you've ticked it." : "Yours comes off your card now."}
      </small>
      <ul className="mt-2">
        {b.squares
          .filter((s) => s.key.startsWith("b:"))
          .map((s) => {
            const on = b.flagged.includes(s.key);
            return (
              <li key={s.key} data-flag-square={s.key} className="flex min-h-[48px] items-center gap-3 border-t border-border py-1.5">
                <span className="min-w-0 flex-1 text-body-small leading-snug">{s.label}</span>
                <Btn className="h-10 px-3" disabled={busy === s.key} onClick={() => void flag(s.key, !on)} data-flag={on ? "on" : "off"}>
                  {on ? "Flagged · Undo" : "Flag"}
                </Btn>
              </li>
            );
          })}
      </ul>
    </div>
  );
}

/** "Sure all three happened?": a line made on a bank's card, to call (it counts, the couch hears) or to take the last tick back. */
function CallPanel({ b, line, busy, onCall, onUndo }: { b: EpisodeBingo; line: number; busy: boolean; onCall: () => void; onUndo: () => void }) {
  return (
    <div data-bingo-call={line} className="mt-3 rounded-[4px] border border-border p-3">
      <p className="text-row font-semibold">Sure all three happened?</p>
      <ul className="mt-1.5 flex flex-col gap-0.5 text-body-small">
        {lineLabels(b, line).map((l) => (
          <li key={l} className="flex items-center gap-1.5">
            <Check className="size-3.5 flex-none text-good" strokeWidth={3} aria-hidden />
            {l}
          </li>
        ))}
      </ul>
      <small className="mt-1.5 block text-detail leading-snug text-muted-foreground">
        {b.alone ? "Only a called line counts. Nobody else on the couch watches it: your word settles it." : "Only a called line counts, once two on the couch say its squares happened."}
      </small>
      <div className="mt-3 flex gap-2">
        <Btn className="flex-1" onClick={onUndo} disabled={busy} data-bingo-undo>
          Undo
        </Btn>
        <Btn tone="must" className="flex-1" onClick={onCall} disabled={busy} data-bingo-callit>
          {busy ? "Calling…" : "Call bingo"}
        </Btn>
      </div>
    </div>
  );
}

// ---------- lane 5, part 5: a game of bingo cards on its page (l5-shape.md C22, C23) ----------

/** A card's squares as a 3 by 3 mini (C22, C23): cells only, a tick the lifted fill, a square in a line that counts Win Green. */
export function CardMini({ squares, ticked, counted = [], cell = 10, gap = 2 }: { squares: { key: string }[]; ticked: readonly number[]; counted?: readonly number[]; cell?: number; gap?: number }) {
  const on = new Set(ticked);
  const won = new Set(counted);
  return (
    <span aria-hidden data-card-mini={ticked.length} className="grid flex-none grid-cols-3" style={{ gap, width: cell * 3 + gap * 2 }}>
      {squares.slice(0, 9).map((s, i) => (
        <i key={i} className={`block rounded-[1px] ${won.has(i) ? "bg-good" : on.has(i) || s.key === "free" ? "bg-foreground/70" : "shadow-[inset_0_0_0_1px_var(--edge)]"}`} style={{ width: cell, height: cell }} />
      ))}
    </span>
  );
}

/** The fewest squares still to tick to make a line (0: you have one). */
export function squaresToLine(squares: { key: string }[], ticked: readonly number[]): number {
  const on = new Set(ticked);
  return Math.min(...LINES.map((l) => l.filter((i) => !on.has(i) && squares[i]?.key !== "free").length));
}

/** The squares of a card's lines that count: its called lines (a bank's card), else every full line; once what happened is known, only the
 *  lines that stand (lane 7 part 17's check: three rings over "+2 lines", one still waiting on a second say). */
const countedOf = (b: Pick<EpisodeBingo, "squares" | "ticked" | "calls" | "called" | "truth">) =>
  countedSquares(b.squares, new Set(b.ticked), b.truth, b.calls ? b.called.map((c) => c.line) : null);

/**
 * My card (C23): the next episode's card drawn read-only (it's ticked on the watch along: bingo lives there), when it plays said
 * once, then `last` (the last episode's line). No explaining sentence.
 */
export function MyCard({ target, last }: { target: BingoTarget; last?: React.ReactNode }) {
  const say = useSay();
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  const now = useNow(false);
  const aired = !!b?.airAt && Date.parse(b.airAt) <= now;
  if (q.isPending)
    return (
      <div aria-busy className="grid gap-2">
        <div className="h-6 w-2/3 rounded-[2px] bg-secondary" />
        <div className="aspect-[3/2] rounded-[2px] bg-secondary/60" />
      </div>
    );
  return (
    <div data-my-card={target.episode}>
      <b className="type-head block">{say.one ? "Your card" : `${say.Ep(target.episode, "short")} · your card`}</b>
      <small className="type-small block text-muted-foreground">{b?.status === "open" ? "Tick it on the watch along as it plays" : `Plays on the watch along${b?.airAt && !aired ? ` · ${airTime(Date.parse(b.airAt))}` : ""}`}</small>
      {b && b.squares.length > 0 ? (
        <div className="mt-2.5 grid grid-cols-3 gap-1" role="group" aria-label={say.one ? "Your card" : `Your ${say.ep(b.episode)} card`} data-bingo-card>
          {b.squares.map((sq, i) => (
            <Square key={i} i={i} label={sq.label} free={sq.key === "free"} on={b.ticked.includes(i)} called={false} truth={null} seen={false} pop={false} live={false} mates={[]} onTap={() => {}} />
          ))}
        </div>
      ) : (
        <p className="type-small mt-2 text-muted-foreground">{aired ? "Its squares aren't written yet" : "Its squares are written before it airs"}</p>
      )}
      {last}
    </div>
  );
}

/** The last episode's card under My card (C23): "Ep 5: no line · 3 squares" with its mini; a row that opens Cards at it. */
export function CardResultLine({ target, onOpen }: { target: BingoTarget; onOpen: () => void }) {
  const say = useSay();
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  if (!b || !b.truth || !b.squares.length) return null;
  const n = b.lines.standing;
  return (
    <button type="button" data-card-result-line={b.episode} onClick={onOpen} className="nd-press mt-3 flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2.5 text-left">
      <CardMini squares={b.squares} ticked={b.ticked} counted={countedOf(b)} cell={14} />
      <span className="min-w-0 flex-1">
        <b className="type-row block">{`${say.Ep(b.episode, "short")}: ${n ? lineWord(n) : "no line"} · ${b.ticked.length} ${b.ticked.length === 1 ? "square" : "squares"}`}</b>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Tonight's card's picture for a game of bingo cards (lane 5, C36): the episode's card as a mini, and its lines. */
export function CardNight({ target, bare = false }: { target: BingoTarget; /** The row under it says how many lines: the card alone, and nothing for no card. */ bare?: boolean }) {
  const say = useSay();
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  if (!b) return <span aria-hidden className="block h-11" />;
  if (b.status === "none" || !b.squares.length) return bare ? null : <small className="type-small text-muted-foreground">No card on {say.ep(target.episode, "short")}</small>;
  const n = b.lines.standing;
  return (
    <span data-card-night={b.episode} className="flex items-center gap-2.5">
      <CardMini squares={b.squares} ticked={b.ticked} counted={countedOf(b)} cell={8} gap={2} />
      {!bare && <small className="type-small">{n ? lineWord(n) : "No line"}</small>}
    </span>
  );
}

/**
 * The reveal's slide for a game of bingo (lane 7 part 17): your card as you left it, the squares that came up lifted and any full line
 * ringed, so the night is what you saw, not a number. Low squares, so the ladder stays on the first view. Nothing with no card.
 */
export function CardReveal({ target }: { target: Pick<BingoTarget, "seasonId" | "couchId" | "episode"> }) {
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  if (q.isPending) return <div aria-busy className="mt-4 h-[200px] rounded-[3px] bg-secondary/60" />;
  if (!b?.squares.length) return null;
  const on = new Set(b.ticked);
  const line = new Set(countedOf(b));
  const waits = b.truth ? b.lines.waiting : 0;
  return (
    <>
      <ul data-reveal-card={b.ticked.length} aria-label={`Your card: ${b.ticked.map((i) => b.squares[i]?.label).filter(Boolean).join(", ") || "nothing ticked"}`} className="mt-4 grid grid-cols-3 gap-1">
        {b.squares.slice(0, 9).map((sq, i) => {
          const free = sq.key === "free";
          return (
            <li key={i} className={`grid h-16 place-items-center overflow-hidden rounded-[3px] px-1.5 text-center text-detail font-semibold leading-[1.15] [overflow-wrap:anywhere] ${on.has(i) || free ? "bg-foreground/15" : "bg-secondary/60 text-muted-foreground"} ${line.has(i) ? "outline-2 -outline-offset-2 outline-good" : ""}`}>
              {free ? "Free" : sq.label}
            </li>
          );
        })}
      </ul>
      {/* A full line with no green: it counts once somebody else saw it too. */}
      {waits > 0 && <p className="type-small mt-2 text-muted-foreground">{waits === 1 ? "1 full line waits" : `${waits} full lines wait`} for someone else to say it happened</p>}
    </>
  );
}

/** One person's card on Cards (C23): their mini, lines drawn, their face and name under; a tap opens the card. */
function PersonCard({ target, userId, name, you, onOpen }: { target: BingoTarget; userId: string; name: string; you: boolean; onOpen: () => void }) {
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode, true, you ? null : userId);
  const b = q.data;
  const lines = b?.lines.standing ?? 0;
  return (
    <button type="button" data-bingo-person={name} onClick={onOpen} className="nd-press flex min-w-0 flex-col items-center gap-1 text-center">
      {b && b.squares.length ? <CardMini squares={b.squares} ticked={b.ticked} counted={countedOf(b)} cell={22} gap={4} /> : <span aria-hidden className="block size-[74px] rounded-[2px] bg-secondary/60" />}
      <span className="flex w-full min-w-0 items-center justify-center gap-1">
        <Avatar id={userId} name={name} size={20} />
        <b className="min-w-0 font-semibold">
          <FitLine sizes={[13, 12, 11, 10, 9]}>{you ? "You" : name}</FitLine>
        </b>
      </span>
      <small className="type-small text-muted-foreground">{b && !b.squares.length ? "No card" : lines ? lineWord(lines) : "No line"}</small>
    </button>
  );
}

/** The watch along's door for a game of bingo cards (lane 5, C21): the card itself, ticked where you watch (bingo lives there). */
export function BingoDoor({ target }: { target: BingoTarget }) {
  const say = useSay();
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  if (q.isPending) return <div aria-busy className="aspect-[3/2] w-full rounded-[4px] bg-secondary" />;
  if (!b || b.status === "none" || !b.squares.length) return <p className="type-row text-muted-foreground">No card for {say.ep(target.episode, "short")} yet</p>;
  return (
    <div data-bingo-door={b.episode}>
      <Card key={b.episode} target={target} b={b} />
    </div>
  );
}

/** New card: a fresh deal before your first tick, asked first (the card you had is gone for good). Two a card, never yellow: optional. */
function NewCard({ target, b }: { target: BingoTarget; b: EpisodeBingo }) {
  const say = useSay();
  const after = useAfterBingo();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = b.rerollsLeft;
  const deal = async () => {
    setBusy(true);
    try {
      after(await bingoApi.reroll(target.seasonId, target.couchId, b.episode), target.couchId);
      toast(left > 1 ? "New card · one more if you want it" : "New card · that was your last");
    } catch (e) {
      toast.quiet((e as Error).message);
      setBusy(false);
    }
  };
  if (!asking)
    return (
      <Btn wide className="mt-3" onClick={() => setAsking(true)} data-bingo-new={left}>
        <RefreshCw className="size-4" aria-hidden />
        New card · {left} left
      </Btn>
    );
  return (
    <div data-bingo-sure className="mt-3 rounded-[4px] border border-border p-3">
      <p className="text-row font-semibold">Sure? You can&apos;t get this card back</p>
      <small className="mt-0.5 block text-detail text-muted-foreground">
        {left > 1 ? `${left} new cards left${say.one ? "" : " for this episode"}, until your first tick` : say.one ? "It's your last new card" : "It's your last new card for this episode"}
      </small>
      <div className="mt-3 flex gap-2">
        <Btn className="flex-1" onClick={() => setAsking(false)} disabled={busy} data-bingo-keep>
          Keep this one
        </Btn>
        <Btn tone="ink" className="flex-1" onClick={() => void deal()} disabled={busy} data-bingo-deal>
          {busy ? "Dealing…" : "Deal a new card"}
        </Btn>
      </div>
    </div>
  );
}

/**
 * One square: free (the centre), ticked (a stamp), in a called line (outlined), and once you've seen it, whether it happened;
 * watching together, who else ticked it.
 */
function Square({
  i,
  label,
  free,
  on,
  called,
  truth,
  seen,
  pop,
  live,
  mates,
  onTap,
}: {
  i: number;
  label: string;
  free: boolean;
  on: boolean;
  called: boolean;
  truth: Truth;
  seen: boolean;
  pop: boolean;
  live: boolean;
  mates: { userId: string; name: string }[];
  onTap: () => void;
}) {
  const missed = seen && !free && !on && truth === "yes";
  const wrong = seen && on && truth === "no";
  // Lane 5, C21: three states by fill alone, never a white block or a second yellow: a tick (and the free square) the `chosen` lift.
  const tone = free
    ? "chosen text-muted-foreground"
    : on && !wrong
      ? "chosen text-foreground"
      : wrong
        ? "bg-secondary text-muted-foreground line-through"
        : "bg-secondary text-foreground";
  return (
    <button
      type="button"
      data-square={i}
      data-ticked={on ? "yes" : "no"}
      data-called={called && !free ? "yes" : undefined}
      data-truth={seen && !free ? (truth ?? "waiting") : undefined}
      aria-pressed={free ? undefined : on}
      disabled={free || !live}
      onClick={onTap}
      className={`relative grid aspect-square place-items-center overflow-hidden rounded-[3px] p-1.5 text-center text-detail font-semibold leading-[1.15] [overflow-wrap:anywhere] transition-[transform,background] duration-200 disabled:opacity-100 ${tone} ${on && !seen ? "nd-stamp" : ""} ${pop ? "nd-line" : ""} ${missed ? "outline-2 -outline-offset-2 outline-dashed outline-good" : called && !free ? "outline-[3px] -outline-offset-[3px] outline-foreground" : ""}`}
    >
      {free ? <span className="type-caption text-[18px]">Free</span> : label}
      {mates.length > 0 && (
        <span data-square-mates={mates.map((m) => m.name).join(",")} className="absolute bottom-1 left-1 flex" aria-label={`${mates.map((m) => m.name).join(" and ")} ticked it too`}>
          {mates.slice(0, 3).map((m, k) => (
            <span key={m.userId} className={`rounded-[2px] shadow-[0_0_0_1.5px_var(--secondary)] ${k ? "-ml-1" : ""}`}>
              <Avatar id={m.userId} name={m.name} size={14} />
            </span>
          ))}
        </span>
      )}
      {seen && !free && (on || missed) && truth && (
        <span className={`absolute right-1 top-1 grid size-[18px] place-items-center rounded-full ${truth === "yes" ? "bg-good text-good-foreground" : "bg-live text-live-foreground"}`} aria-label={truth === "yes" ? "it happened" : "it didn't happen"}>
          {truth === "yes" ? <Check className="size-3" strokeWidth={3} aria-hidden /> : <X className="size-3" strokeWidth={3} aria-hidden />}
        </span>
      )}
    </button>
  );
}

/** Each called line once you've seen it: it counts, it waits on the couch, or it came off (and which square didn't happen). */
function CalledLines({ b }: { b: EpisodeBingo }) {
  return (
    <div className="mt-3" data-called-lines>
      {b.called.map((c) => {
        const state = lineState(b.squares, c.line, b.truth);
        const no = LINES[c.line].filter((i) => b.truth?.[i] === "no").map((i) => b.squares[i].label);
        return (
          <div key={c.line} data-called-line={c.line} data-line-state={state} className="flex items-start gap-2.5 border-t border-border py-2 text-detail">
            <span className={`w-[68px] flex-none font-bold ${state === "counts" ? "text-good" : state === "off" ? "text-chyron-line" : "text-muted-foreground"}`}>
              {state === "counts" ? "Counts" : state === "off" ? "Came off" : "Waiting"}
            </span>
            <span className="min-w-0 flex-1 text-muted-foreground">
              {lineLabels(b, c.line).join(" · ")}
              {state === "off" && <span className="block">The couch says {no.map((l) => `“${l}”`).join(" and ")} didn&apos;t happen</span>}
              {state === "waiting" && <span className="block">Waiting on a second say</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * "Did it happen?": the squares in the couch's called lines still waiting on a second say, yours to answer once you've seen it.
 * Yes or No is a say (two agreeing settle it for every card that has the square); Didn't notice just puts it away on this phone.
 */
function DidItList({ target, b }: { target: BingoTarget; b: EpisodeBingo }) {
  const after = useAfterBingo();
  const refresh = useRefreshBingo();
  const keep = `gys-bingo-skip:${b.seasonId}:${b.episode}`;
  const [skipped, setSkipped] = useState<string[]>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(keep) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const [busy, setBusy] = useState<string | null>(null);
  const items = b.didIt.filter((d) => !skipped.includes(d.key));
  if (!items.length) return null;
  const say = async (key: string, v: "yes" | "no") => {
    setBusy(key);
    try {
      after(await bingoApi.say(b.seasonId, target.couchId, b.episode, { [key]: v }), target.couchId);
      refresh(b.seasonId, target.couchId, b.episode);
      toast(v === "yes" ? "Said it happened · two of you settle it" : "Said it didn't · two of you settle it");
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const skip = (key: string) => {
    const next = [...skipped, key];
    setSkipped(next);
    try {
      window.localStorage.setItem(keep, JSON.stringify(next));
    } catch {
      /* private window: put away until the sheet closes */
    }
  };
  return (
    <div className="mt-4" data-did-it-list>
      <h3 className="type-caption text-[20px]">Did it happen?</h3>
      <small className="block text-detail text-muted-foreground">In the couch&apos;s called lines, waiting on a second say</small>
      {items.map((d) => (
        <div key={d.key} data-did-it={d.key} data-mine={d.mine ?? "none"} className="mt-2 border-t border-border pt-2.5">
          <b className="block text-row font-semibold">{d.label}</b>
          <small className="block text-detail text-muted-foreground">
            {d.by.join(" and ")} called it{d.mine ? ` · you said ${d.mine === "yes" ? "it happened" : "it didn't"}` : ""}
          </small>
          <div className="mt-2 flex gap-2">
            <Btn tone={d.mine === "yes" ? "ink" : "optional"} className="flex-1" aria-pressed={d.mine === "yes"} disabled={busy === d.key} onClick={() => void say(d.key, "yes")} data-say="yes">
              Yes
            </Btn>
            <Btn tone={d.mine === "no" ? "ink" : "optional"} className="flex-1" aria-pressed={d.mine === "no"} disabled={busy === d.key} onClick={() => void say(d.key, "no")} data-say="no">
              No
            </Btn>
            <Btn className="flex-1 px-2" disabled={busy === d.key} onClick={() => skip(d.key)} data-say="skip">
              Didn&apos;t notice
            </Btn>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Once you've seen it: your lines that count (and those waiting or come off), the couch's to say about, who got a line first, their cards. */
function HowItWent({ target, b, me }: { target: BingoTarget; b: EpisodeBingo; me: string }) {
  const settling = b.truth?.some((t) => t === null) ?? false;
  const others = b.people.filter((p) => p.userId !== me);
  const first = firstWords(b, me);
  const uncalled = b.calls ? b.lines.ticked - b.lines.called : 0;
  return (
    <div data-bingo-results>
      <div data-bingo-score className="nd-beat mt-3 rounded-[4px] bg-plate p-4 text-plate-foreground">
        <span className="type-caption inline-block bg-chyron py-1 pl-2 pr-4 text-xs tracking-[0.06em] text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_8px)_100%,0_100%)]">
          Your lines
        </span>
        <div className="mt-2 flex items-end gap-2.5">
          <b className="type-num text-[56px] leading-[.85]">{b.lines.standing}</b>
          <span className="pb-1 text-detail text-plate-muted">
            {b.lines.waiting
              ? `${lineWord(b.lines.waiting)} ${b.calls ? "waiting on the couch" : "still settling"}`
              : b.lines.off
                ? b.calls
                  ? `${b.lines.off === 1 ? "A line" : `${b.lines.off} lines`} came off: a square didn't happen`
                  : "A square in a line didn't happen"
                : uncalled > 0
                  ? `${lineWord(uncalled)} you didn't call`
                  : b.lines.standing
                    ? "Every square happened"
                    : b.ticked.length
                      ? "No line this time"
                      : "You didn't tick any"}
          </span>
        </div>
      </div>
      <small data-bingo-how className="mt-2 block text-detail leading-snug text-muted-foreground">
        {b.by === "couch"
          ? b.alone
            ? "Nobody else on the couch watches it: your ticks settle it"
            : "A square counts once two on the couch tick it or say it happened"
          : settling
            ? "A square counts once the full results are in"
            : b.truth?.some((x, i) => x === "yes" && b.squares[i]?.key !== "free" && !b.ticked.includes(i))
              ? "Dashed: it happened and you didn't tick it"
              : "Every square counts: the full results are in"}
      </small>
      {b.calls && b.called.length > 0 && <CalledLines b={b} />}
      <DidItList target={target} b={b} />
      {first && (
        <p data-bingo-first className="mt-3 flex items-center gap-2 text-row font-semibold">
          <Avatar id={b.first!.userId} name={b.first!.name} size={26} />
          {first}
        </p>
      )}
      {others.length > 0 && (
        <div className="mt-2" data-bingo-people>
          {others.map((p) => (
            <button
              type="button"
              key={p.userId}
              data-bingo-person={p.name}
              onClick={() => target.couchId && openBingo({ ...target, of: { userId: p.userId, name: p.name } })}
              className="nd-press flex min-h-[48px] w-full items-center gap-2.5 border-t border-border py-1.5 text-left"
            >
              <Avatar id={p.userId} name={p.name} size={28} />
              <span className="min-w-0 flex-1 truncate text-row font-semibold">{p.name}</span>
              <span className="text-detail text-muted-foreground">
                {lineWord(p.lines)}
                {p.waiting ? ` · ${p.waiting} ${b.calls ? "waiting" : "settling"}` : ""} · {p.ticked} ticked
              </span>
              <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
            </button>
          ))}
        </div>
      )}
      {b.scope === "couch" && !others.length && <p className="mt-2 text-detail text-muted-foreground">Nobody else on the couch played this one.</p>}
      {target.solo && <p className="mt-2 text-detail text-muted-foreground">Just your card: bingo&apos;s better with a couch.</p>}
    </div>
  );
}

/**
 * Someone else's card ("Look at their card", from the BINGO notice or the couch's cards): their ticks and called lines, read-only;
 * once you've seen it, how each square and line stands and the squares of their lines waiting on your say. Before you've seen it
 * (and aren't watching it together with them), the server sends no squares: only the episode to catch up on.
 */
function TheirCard({ target, b, name }: { target: BingoTarget; b: EpisodeBingo; name: string }) {
  const say = useSay();
  if (!b.squares.length) {
    return (
      <p data-bingo-theirs="behind" className="py-4 type-body ">
        See {name}&apos;s card once you&apos;ve caught up on {say.ep(b.episode)}: their ticks say what happened.
      </p>
    );
  }
  const inCalled = new Set(b.called.flatMap((c) => LINES[c.line]));
  return (
    <div data-bingo-theirs={b.of?.userId} data-bingo-status={b.truth ? "seen" : "together"}>
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={`${name}'s ${say.one ? "" : `${say.ep(b.episode)} `}bingo card`} data-bingo-card>
        {b.squares.map((s, i) => (
          <Square
            key={i}
            i={i}
            label={s.label}
            free={s.key === "free"}
            on={b.ticked.includes(i)}
            called={b.calls && inCalled.has(i)}
            truth={b.truth?.[i] ?? null}
            seen={!!b.truth}
            pop={false}
            live={false}
            mates={[]}
            onTap={() => {}}
          />
        ))}
      </div>
      <p data-bingo-line className="mt-3 text-row font-semibold">
        {b.calls ? (b.called.length ? `${name} called ${lineWord(b.called.length)}` : `${name} hasn't called a line`) : `${name}: ${lineWord(b.lines.called)}`} · {b.ticked.length} ticked
      </p>
      {b.truth ? (
        <>
          {b.calls && b.called.length > 0 && <CalledLines b={b} />}
          <DidItList target={target} b={b} />
        </>
      ) : (
        <small className="mt-1 block text-detail text-muted-foreground">You&apos;re watching it together: how it went shows once you&apos;ve seen it.</small>
      )}
    </div>
  );
}

// ---------- where it opens from ----------

/**
 * The episode your bingo card is for, on a show that's a game you follow or play: the one on now; else the next you'd watch once
 * it's aired; else the next to air. Null for a show that isn't a game, or one you don't follow.
 */
export function bingoEpisode(show: ShowData): number | null {
  const up = show.upNext;
  const playing = show.games.some((g) => g.yourRole);
  if (!show.header || !show.ready || (!show.following && !playing)) return null;
  const seen = show.seenThrough ?? show.latestAired;
  // On now, unless you've watched it already (E3: after the finale, "Your card comes before Tuesday" for an episode that aired).
  if (up?.live) return show.seenThrough != null && show.seenThrough >= up.number ? null : up.number;
  if (show.latestAired > seen) return Math.min(seen + 1, show.latestAired);
  return up?.number ?? null;
}

/**
 * A row that opens an episode's card: ready before airtime ("Your bingo card · Ready for Wednesday"), ticking while it's on or
 * aired, and once you've seen it your lines and who got one first. Nothing for a show with too few moments. `need: "mine"`: only
 * once you've ticked something (Tonight's look back at an episode you've seen).
 */
export function BingoRow({ target, icon, need = "any", title }: { target: BingoTarget; icon?: boolean; need?: "mine" | "any"; title?: string }) {
  const say = useSay();
  const me = useMe();
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  const now = useNow(false);
  // Before its squares are written (round e3r §2: a dated line, no grid of empty dashed squares): which episode's card, and the day
  // it comes by, with its date (E3: "before Tuesday" on a Tuesday read as today).
  // Not once it's aired: a card that never came says nothing ("Comes before it airs" on an episode on now read as a promise broken).
  if (b && b.status === "none" && need === "any" && b.airAt && Date.parse(b.airAt) <= now) return null;
  if (b && b.status === "none" && need === "any")
    return (
      <div data-bingo-empty className="flex items-center gap-3 py-1">
        <IconBox icon={Grid3x3} />
        <span className="min-w-0 text-detail leading-snug text-muted-foreground">
          <b className="block text-row text-foreground">{say.one ? "Bingo" : `${say.Ep(b.episode, "short")} bingo card`}</b>
          {b.airAt && dayDiff(Date.parse(b.airAt), now) === 0 ? (dayOnly(Date.parse(b.airAt)) ? "Comes before it’s out today" : "Comes before it airs tonight") : b.airAt ? `Comes before it airs, ${new Date(Date.parse(b.airAt)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}` : "Comes before it airs"}
        </span>
      </div>
    );
  if (!b || b.status === "none" || (need === "mine" && !b.ticked.length)) return null;
  const t = b.airAt ? Date.parse(b.airAt) : null;
  let head = say.one ? "Bingo" : `${say.Ep(b.episode)} bingo`;
  let line: string;
  let state = "";
  if (b.truth) {
    const n = b.lines.standing + b.lines.waiting;
    if (n) head = `${head}: ${lineWord(b.lines.standing)}${b.lines.waiting ? `, ${b.lines.waiting} ${b.calls ? "waiting" : "settling"}` : ""}`;
    // The couch's called squares waiting on your say come first: they're what brings you back (step 3's "Did it?").
    const asks = b.didIt.filter((x) => !x.mine).length;
    line = asks
      ? `Did it happen? ${asks} ${asks === 1 ? "square" : "squares"} to say about`
      : (firstWords(b, me.id) ?? (b.people.length > 1 ? "See the couch's cards" : b.ticked.length ? "How your squares went" : "See how it went"));
  } else if (b.status === "open") {
    const lines = b.calls ? b.lines.called : b.lines.ticked;
    line = b.ticked.length ? `${b.ticked.length} ticked${lines ? ` · ${lineWord(lines)}${b.calls ? " called" : ""}` : ""} · first line wins bragging rights` : "Tap squares as it happens · first line wins bragging rights";
    state = "Open";
  } else {
    if (title) head = title;
    line = `${title ? `Ready for ${t == null ? say.as("the next episode") : dayDiff(t, now) === 0 ? (dayOnly(t) ? "today" : "tonight") : dayOf(t, true)} · ticks open ${t != null && dayOnly(t) ? "when it’s out" : "at airtime"}` : `Opens ${t != null ? airTime(t) : "at airtime"} · tap squares as it happens`}`;
    state = "Ready";
  }
  return (
    <button
      type="button"
      data-bingo-row={b.episode}
      data-bingo-row-status={b.truth ? "seen" : b.status}
      onClick={() => openBingo(target)}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left"
    >
      {icon && <IconBox icon={Grid3x3} />}
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">{head}</b>
        <small className="mt-0.5 block text-detail text-muted-foreground">{line}</small>
      </span>
      {state && <span className="text-detail font-semibold text-muted-foreground">{state}</span>}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** An episode you've seen (the episode page): its bingo under a heading, when you or the couch played it. */
export function BingoResults({ target }: { target: BingoTarget }) {
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  if (!b || !b.truth || (!b.ticked.length && !b.people.length)) return null;
  return (
    <section className="mt-[26px]" data-episode-bingo>
      <h2 className="type-caption mb-1 text-[24px]">Bingo</h2>
      <BingoRow target={target} />
    </section>
  );
}

/**
 * An episode's bingo as the league page's Scores (docs/design-round/bingo-page.md): who got a line first, your card read-only (what
 * you ticked, what happened) with your lines, then everyone else's night, a row each opening their card. Before you've seen the
 * episode: only what to catch up on (the route sends no truth).
 */
export function BingoNight({ target, nameOf = (_, n) => n, cards = false }: { target: BingoTarget; nameOf?: (userId: string, name: string) => string; cards?: boolean }) {
  const say = useSay();
  const me = useMe().id;
  const q = useEpisodeBingo(target.seasonId, target.couchId, target.episode);
  const b = q.data;
  if (q.isPending) return <div aria-busy className="h-48 animate-pulse rounded-[6px] bg-secondary/60" />;
  if (!b || !b.truth)
    return <p data-bingo-night="behind" className="text-[14.5px] text-muted-foreground">How {say.ep(target.episode)}&apos;s cards went shows once you&apos;ve watched it.</p>;
  const first = firstWords(b, me);
  const others = b.people.filter((p) => p.userId !== me);
  const top = Math.max(b.lines.standing, ...others.map((p) => p.lines));
  // Cards (lane 5, C23): everyone's card as a mini, four across, lines drawn, a name under each; the first line said under them.
  if (cards)
    return (
      <div data-bingo-night="seen" data-bingo-cards>
        <div className="grid grid-cols-4 gap-x-2.5 gap-y-3">
          {b.squares.length > 0 && <PersonCard target={target} userId={me} name="You" you onOpen={() => openBingo(target)} />}
          {[...others].sort((x, y) => y.lines - x.lines || y.ticked - x.ticked).map((p) => (
            <PersonCard key={p.userId} target={target} userId={p.userId} name={nameOf(p.userId, p.name)} you={false} onOpen={() => target.couchId && openBingo({ ...target, of: { userId: p.userId, name: nameOf(p.userId, p.name) } })} />
          ))}
        </div>
        <small data-bingo-first className="type-small mt-3 block text-muted-foreground">
          {b.first ? `First line: ${b.first.userId === me ? "you" : nameOf(b.first.userId, b.first.name)}` : top ? "Lines, but nobody's first stands" : "Nobody got a line"}
        </small>
      </div>
    );
  const inCalled = new Set(b.called.flatMap((c) => LINES[c.line]));
  return (
    <div data-bingo-night="seen">
      <p data-bingo-first className="flex items-center gap-2 text-body font-bold">
        {b.first && <Avatar id={b.first.userId} name={b.first.name} size={26} />}
        {(b.first && b.first.userId !== me ? `${nameOf(b.first.userId, b.first.name)} got a line first` : first) ?? (top ? "Lines, but nobody's first stands" : "Nobody got a line")}
      </p>
      {b.squares.length > 0 && (
        <>
          {/* Your card, the sheet's own squares at the sheet's width (they're made for it), your lines said once above it. */}
          <p className="mt-3 text-[14.5px] text-muted-foreground">
            <b className="text-foreground">Your card: {b.lines.standing} {b.lines.standing === 1 ? "line" : "lines"}</b> · {b.ticked.length} ticked
            {b.lines.waiting ? ` · ${b.lines.waiting} waiting` : ""}
            {b.lines.off ? ` · ${b.lines.off} came off` : ""}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1.5" role="group" aria-label={say.one ? "Your bingo card" : `Your ${say.ep(b.episode)} bingo card`} data-bingo-card>
            {b.squares.map((sq, i) => (
              <Square key={i} i={i} label={sq.label} free={sq.key === "free"} on={b.ticked.includes(i)} called={b.calls && inCalled.has(i)} truth={b.truth?.[i] ?? null} seen pop={false} live={false} mates={[]} onTap={() => {}} />
            ))}
          </div>
        </>
      )}
      {!b.squares.length && <p className="mt-2 text-detail text-muted-foreground">You didn&apos;t play a card{say.one ? "" : " this episode"}.</p>}
      {others.length > 0 && (
        <div className="mt-3" data-bingo-people>
          {[...others].sort((x, y) => y.lines - x.lines || y.ticked - x.ticked).map((p) => (
            <button
              type="button"
              key={p.userId}
              data-bingo-person={p.name}
              onClick={() => target.couchId && openBingo({ ...target, of: { userId: p.userId, name: nameOf(p.userId, p.name) } })}
              className="nd-press grid min-h-[48px] w-full grid-cols-[28px_minmax(0,1fr)_auto_16px] items-center gap-2.5 border-t border-border py-1.5 text-left"
            >
              <Avatar id={p.userId} name={p.name} size={28} />
              <span className="min-w-0 truncate text-row font-semibold">{nameOf(p.userId, p.name)}</span>
              <span className="text-right text-detail text-muted-foreground">
                <b className="type-num text-num-row text-foreground">{p.lines}</b> {p.lines === 1 ? "line" : "lines"} · {p.ticked} ticked{p.waiting ? ` · ${p.waiting} waiting` : ""}
              </span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          ))}
        </div>
      )}
      <small className="mt-2 block text-detail text-muted-foreground">Tap someone for their card. A line counts once every square in it happened.</small>
    </div>
  );
}

