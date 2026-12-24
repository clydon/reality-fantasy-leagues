"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Minus, MoreHorizontal, Plus, RotateCcw } from "lucide-react";
import type { GameView } from "@/lib/game/game-view";
import type { PointsChanged, ScoringMoment, ScoringRead } from "@/lib/game/scoring-page";
import { nth, pts } from "@/lib/game/scoring-words";
import { LEAST, MOST, STEP, setWorth, type PointsBase, type PointsDraft, type PointsEffect, type SavedPoints, type SetKey } from "@/lib/game/scoring-worth";
import { epName } from "@/lib/game/show-words";
import type { PointsSets } from "@/lib/server/game-points";
import { gamePoints, useAfterResults, usePointsSets } from "../data";
import type { ShowData } from "../screens/show-space";
import { Avatar } from "../ui/bars";
import { Btn } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";

// Changing a game's points, on its Scoring page (docs/design-round/scoring-spec.md, "Release 2"; the user, 2026-12-23: "there should be a
// reset to default, clear all, then the ability to change scoring and save as a name. (On additional default is no negative points)"). For
// whoever runs the game: − and + on an opened bar, or another set to start from. Nothing's written till Save, and what it would do is said
// first, in points somebody had (server/game-points.ts pointsPreview). Everybody else is told.

/** Who may change a game's points: whoever runs it, while it's being played and hasn't been frozen. A game where each thing's worth one has no
 *  numbers to change. */
export const mayChange = (g: GameView, d: ScoringRead) => g.yourRole === "commissioner" && !g.archived && !d.frozen && !d.over && !d.fixed;

/** What the show gives it. */
const showOf = (m: ScoringMoment) => m.was ?? m.points;
/** A bar as it's drawn while its number's being changed: what it's worth now, and what the game has saved. */
export type Placed = ScoringMoment & { now?: number; saved?: number };

/** What's been chosen and not saved, by game: a page left and come back to still has it. Gone with the tab. */
const kept = new Map<string, PointsDraft & { from?: SavedPoints }>();

export interface Change {
  draft: PointsDraft;
  /** The saved points it started from. */
  from: SavedPoints | null;
  dirty: boolean;
  /** Numbers changed since the set was picked. */
  edits: number;
  /** What a thing's worth in the draft. */
  now: (m: ScoringMoment) => number;
  /** Where a bar sits while its number's being changed: as the set has it, so it never jumps from under a finger. */
  placed: Placed[];
  /** After Clear all: everything that could score, the show's best first, each where it stays whether or not it's counted. */
  all: { m: Placed; counted: boolean }[] | null;
  /** Clear all, and nothing's been counted yet. */
  none: boolean;
  step: (m: ScoringMoment, by: number) => void;
  count: (m: ScoringMoment) => void;
  uncount: (m: ScoringMoment) => void;
  pick: (key: SetKey, saved: SavedPoints | null) => void;
  /** Back to what's saved. `quietly`: with nothing said (it's just been saved). */
  drop: (quietly?: boolean) => void;
}
/** The draft on a game's page; null for anybody who can't change it. */
export function useChange(g: GameView, d: ScoringRead): Change | null {
  const [state, set] = useState(() => kept.get(g.leagueId) ?? { set: null, points: {} });
  const put = (next: PointsDraft & { from?: SavedPoints }) => {
    const blank = next.set === null && !Object.keys(next.points).length;
    if (blank) kept.delete(g.leagueId);
    else kept.set(g.leagueId, next);
    set(next);
  };
  // Left with something unsaved, by whatever way out: it's said, and it's kept.
  const id = g.leagueId;
  useEffect(
    () => () => {
      if (kept.has(id) && !new URLSearchParams(window.location.search).get("page")) toast.quiet("Not saved yet. Your changes are here when you come back");
    },
    [id]
  );
  if (!mayChange(g, d)) return null;
  const from = state.from ?? null;
  const base = (m: ScoringMoment) => (state.set === null || m.out ? m.points : setWorth(from ?? (state.set as PointsBase), m.id, showOf(m)));
  const now = (m: ScoringMoment) => state.points[m.id] ?? base(m);
  const edits = d.moments.filter((m) => now(m) !== base(m)).length;
  const dirty = d.moments.some((m) => now(m) !== m.points);
  const clear = state.set === "clear";
  const counted = (m: ScoringMoment) => m.id in state.points;
  // What the show gives is said of the number that's drawn, not of the one that's saved.
  const drawn = (m: ScoringMoment, at: number): Placed => ({ ...m, points: at, now: now(m), saved: m.points, was: showOf(m) !== now(m) ? showOf(m) : undefined });
  return {
    draft: { set: state.set, points: state.points },
    from,
    dirty: dirty || (clear && !d.moments.every((m) => m.points === 0)),
    edits,
    now,
    placed: clear ? [] : d.moments.map((m) => drawn(m, base(m))),
    all: clear
      ? d.moments
          .map((m, i) => ({ m, i }))
          .filter(({ m }) => !m.out)
          .sort((a, b) => Number(!!a.m.end) - Number(!!b.m.end) || showOf(b.m) - showOf(a.m) || a.i - b.i)
          .map(({ m }) => ({ m: drawn(m, showOf(m) || 1), counted: counted(m) }))
      : null,
    none: clear && !d.moments.some((m) => now(m) !== 0),
    step(m, by) {
      const n = Math.max(LEAST, Math.min(MOST, now(m) + by));
      const points = { ...state.points, [m.id]: n };
      // Back where it was, and it isn't a change any more; after Clear all it's still one that's counted.
      if (!clear && n === base(m)) delete points[m.id];
      put({ ...state, points });
    },
    count: (m) => put({ ...state, points: { ...state.points, [m.id]: showOf(m) || 1 } }),
    uncount: (m) => put({ ...state, points: Object.fromEntries(Object.entries(state.points).filter(([x]) => x !== m.id)) }),
    pick: (key, saved) => put({ set: key, points: {}, ...(saved ? { from: saved } : {}) }),
    // All of it goes in one tap, so one tap brings it back.
    drop(quietly) {
      const was = state;
      put({ set: null, points: {} });
      if (!quietly) toast("Your changes are gone", { quiet: true, label: "Bring them back", undo: () => put(was) });
    },
  };
}

/** What a draft would do, asked a moment after the last tap; the last answer stays up while the next comes. */
export function useEffectOfDraft(leagueId: string, c: Change | null): { effect: PointsEffect | null; waiting: boolean; failed: boolean } {
  const key = c?.dirty && !c.none ? JSON.stringify(c.draft) : null;
  const [asked, ask] = useState(key);
  useEffect(() => {
    const t = setTimeout(() => ask(key), 250);
    return () => clearTimeout(t);
  }, [key]);
  const q = useQuery({
    queryKey: ["new-design", "points", leagueId, "preview", c?.draft.set ?? null, asked],
    queryFn: () => gamePoints.preview(leagueId, JSON.parse(asked!) as PointsDraft),
    enabled: asked !== null,
    // Between one tap and the next; never another set's answer.
    placeholderData: (prev, old) => (old?.queryKey[4] === (c?.draft.set ?? null) ? prev : undefined),
    staleTime: 60_000,
    retry: 1,
  });
  const waiting = key !== null && (asked !== key || q.isFetching);
  return { effect: key ? (q.data ?? null) : null, waiting, failed: key !== null && !waiting && q.isError };
}

// ---------- words ----------

const SETS: Record<PointsBase, { name: string; line: string }> = {
  show: { name: "The show’s points", line: "What our AI worked out from how the show works" },
  nominus: { name: "No negative points", line: "The show’s points, with nothing taking any off" },
  clear: { name: "Starting from nothing", line: "" },
};
/** Which points these are, by name. */
export function pointsName(d: ScoringRead, c: Change | null): string {
  const more = c?.edits ? `, ${c.edits} changed` : "";
  if (c && c.draft.set !== null) return c.draft.set === "clear" ? SETS.clear.name : `${c.from?.name ?? SETS[c.draft.set as PointsBase].name}${more}`;
  const own = d.set?.key === "nominus" ? SETS.nominus.name : d.set && "name" in d.set ? d.set.name : d.moments.some((m) => m.was !== undefined) ? "This game’s own points" : "The show’s points";
  return `${own}${more}`;
}
/** What it'd do, in one line: an episode of yours, or that yours wouldn't move; and where it'd put you. */
export function effectLine(show: ShowData, e: PointsEffect): string {
  const place = e.you && e.you.place !== e.you.from ? `. You’d be ${nth(e.you.place)}, not ${nth(e.you.from)}` : "";
  if (e.ep) return `${e.ep.was === e.ep.now ? "Your points wouldn’t have changed" : `In ${epName(show.words, e.ep.ep, "long")} you’d have had ${pts(e.ep.now, false)}, not ${pts(e.ep.was, false)}`}${place}`;
  const moved = e.rows.filter((r) => r.total !== r.was || r.place !== r.from).length;
  if (!e.rows.some((r) => r.was)) return "Nothing’s been scored yet, so nobody’s points move";
  return moved ? `${moved === 1 ? "1 person’s" : `${moved} people’s`} points would change${place}` : "Nobody’s points would have changed";
}
const told = (g: GameView) => g.table.some((r) => !r.you && !r.bot);
/** What saving does to everybody else, and the way back, before the tap. */
function afterLine(show: ShowData, g: GameView, d: ScoringRead): string {
  const next = show.upNext && !show.upNext.live && show.upNext.airAt ? ` until ${epName(show.words, show.upNext.number, "long")} airs` : "";
  const again = d.through ? `Every ${show.words.episode.toLowerCase()} is counted again` : "";
  const tells = told(g) ? "everybody’s told" : "";
  const first = [again, tells].filter(Boolean).join(", and ");
  return `${first ? `${first[0].toUpperCase()}${first.slice(1)}. ` : ""}You can undo it${next}.`;
}
/** What it says while there's no answer. */
const noAnswer = (failed: boolean) => (failed ? "We couldn’t work out what that would do. You can still save it" : "Working out what that would do");

// ---------- the top card's rows ----------

export function ResetRow({ d, c }: { d: ScoringRead; c: Change }) {
  const own = d.moments.some((m) => m.was !== undefined);
  if (!own || c.draft.set === "show") return null;
  return (
    <button type="button" data-points-reset onClick={() => c.pick("show", null)} className="scp-reset nd-press">
      <RotateCcw className="size-[18px] flex-none" aria-hidden />
      <span className="type-row flex-1 text-left">Reset to the show’s points</span>
    </button>
  );
}

const DAY = 86_400_000;
const whenWords = (at: string) => {
  const t = new Date(at);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / DAY);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 7 ? `on ${t.toLocaleDateString("en-US", { weekday: "long" })}` : `on ${t.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;
};
/** What whoever runs the game last changed, and what it did to your season: said to everybody, so no number moves without saying so. */
export function ChangedRow({ g, d, x }: { g: GameView; d: ScoringRead; x: PointsChanged }) {
  const [open, setOpen] = useState(false);
  const after = useAfterResults();
  const nameOf = (id: string) => d.moments.find((m) => m.id === id)?.label ?? "";
  return (
    <div data-points-changed={x.things.length}>
      <div className="scp-row">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="nd-press flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
          <span className="min-w-0 flex-1">
            <b className="type-row block">
              {x.who ?? "You"} changed {x.things.length === 1 ? "1 thing" : `${x.things.length} things`} {whenWords(x.at)}
            </b>
            {x.total && <small className="type-small mt-0.5 block text-muted-foreground">{x.total.was === x.total.now ? "Your season so far didn’t move" : `Your season so far was ${pts(x.total.was, false)}, and it’s ${pts(x.total.now, false)} now`}</small>}
          </span>
          <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {x.undo && (
          <Btn
            data-points-undo
            className="h-11! px-4!"
            action={async () => {
              await gamePoints.undo(g.leagueId, x.undo!);
              await after();
              toast("Undone. The points are back as they were");
            }}
          >
            Undo
          </Btn>
        )}
      </div>
      {open && (
        <ul className="pb-2">
          {x.things.map((t) => (
            <li key={t.id} className="flex min-h-10 items-center gap-3">
              <span className="type-row min-w-0 flex-1 font-medium">{nameOf(t.id)}</span>
              <small className="type-small whitespace-nowrap text-muted-foreground">was {pts(t.from)}</small>
              <b className="type-num w-12 text-right text-num">{pts(t.to)}</b>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- one thing, changed where it opens ----------

/** − and + either side of the number, and something to judge it by. Opened, it comes to where Save along the bottom won't cover it. */
export function Steps({ d, c, m }: { d: ScoringRead; c: Change; m: ScoringMoment }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);
  const v = c.now(m);
  const others = d.moments.filter((x) => x.id !== m.id && !x.end && c.now(x) !== 0);
  const same = others.find((x) => c.now(x) === v);
  const up = others.filter((x) => c.now(x) > v).sort((a, b) => c.now(a) - c.now(b))[0];
  const step = (by: number, Icon: typeof Minus, label: string) => (
    <button type="button" aria-label={`${label}: ${m.label}`} aria-disabled={by < 0 ? v <= LEAST : v >= MOST} data-points-step={by} onClick={() => c.step(m, by)} className="scp-pm nd-press">
      <Icon className="size-5" aria-hidden />
    </button>
  );
  return (
    <div className="scp-steps pb-5" data-points-steps={v} ref={box}>
      <div className="flex items-center justify-between">
        {step(-STEP, Minus, "Worth less")}
        <b className="type-num scp-n" aria-live="polite">
          {pts(v)}
        </b>
        {step(STEP, Plus, "Worth more")}
      </div>
      <p className="type-small mt-2 text-center text-muted-foreground">
        <span className="block">{v !== m.points ? `It was ${pts(m.points)}` : "What it’s worth now"}</span>
        {v === 0 ? "It happens, and nobody gets points" : same ? `As much as “${same.label}”` : up ? `Next up is “${up.label}”, ${pts(c.now(up))}` : "Nothing’s worth more"}
      </p>
      {c.all && (
        <button type="button" data-uncount onClick={() => c.uncount(m)} className="scp-name nd-press mt-1 block w-full text-center!">
          Don’t count it
        </button>
      )}
    </div>
  );
}

type Answer = { effect: PointsEffect | null; waiting: boolean; failed: boolean };
/** Everyone's place and points with the draft in, and what they were. */
export function EffectBox({ show, g, effect, waiting, failed }: { show: ShowData; g: GameView } & Answer) {
  return (
    <section className="scp-effect" aria-busy={waiting} data-points-effect aria-label="What it would do">
      <p className="type-head" aria-live="polite">
        {effect ? effectLine(show, effect) : noAnswer(failed)}
      </p>
      {effect && effect.rows.some((r) => r.was) && <Everyone g={g} e={effect} />}
    </section>
  );
}
function Everyone({ g, e }: { g: GameView; e: PointsEffect }) {
  return (
    <>
      <p className="type-label mt-3 text-muted-foreground">Everyone’s season so far</p>
      <ul>
        {e.rows.map((r) => {
          const who = g.table.find((x) => x.playerId === r.playerId);
          const moved = r.total !== r.was || r.place !== r.from;
          const was = [r.place !== r.from ? nth(r.from) : null, r.total !== r.was ? pts(r.was!, false) : null].filter(Boolean).join(", ");
          return (
            <li key={r.playerId} className="scp-seat" data-points-seat={who?.you ? "you" : r.playerId} data-moved={moved || undefined}>
              <b className="type-num w-8 flex-none text-num-row text-muted-foreground">{nth(r.place)}</b>
              <Avatar id={who?.userId ?? r.playerId} name={who?.name ?? ""} size={26} bot={who?.bot} />
              <span className={`type-row min-w-0 flex-1 truncate ${who?.you ? "" : "font-medium"}`}>{who?.you ? "You" : (who?.name ?? "Somebody")}</span>
              {moved && <small className="type-small whitespace-nowrap text-muted-foreground">was {was}</small>}
              {r.total !== undefined && <b className="type-num min-w-11 text-right text-num">{pts(r.total, false)}</b>}
            </li>
          );
        })}
      </ul>
      {e.more > 0 && <p className="type-small pb-1 pt-2 text-muted-foreground">And {e.more} more</p>}
    </>
  );
}

/** After Clear all: everything that could score, the show's best first. A tap counts it at the show's number, where it stands, and it opens
 *  like any other bar from then on. */
export function CountList({ c, bar }: { c: Change; bar: (m: Placed) => ReactNode }) {
  if (!c.all) return null;
  const n = c.all.filter((x) => x.counted && c.now(x.m) !== 0).length;
  return (
    <section data-points-count={n}>
      <div className="px-4 pb-3 pt-7">
        <h2 className="type-section" aria-live="polite">
          {n === 0 ? "Nothing scores yet" : n === 1 ? "1 thing scores" : `${n} things score`}
        </h2>
        <p className="type-sub mt-1.5 text-muted-foreground">Tap something to count it. It starts with the show’s number.</p>
      </div>
      <ul className="scp-bars">
        {c.all.map(({ m, counted }) => (
          <Fragment key={m.id}>
            {counted ? (
              bar(m)
            ) : (
              <li>
                <button type="button" data-count={m.id} onClick={() => c.count(m)} className="scp-bar nd-press" data-band="nil">
                  <b>
                    <Plus className="size-7" strokeWidth={2.6} aria-hidden />
                  </b>
                  <span className="type-row">
                    {m.label}
                    {m.rare && <small data-moment-rare className="type-small block text-muted-foreground">Recaps rarely mention this</small>}
                  </span>
                  <em className="type-num self-center pr-6 text-num not-italic text-muted-foreground">{pts(showOf(m) || 1)}</em>
                </button>
              </li>
            )}
          </Fragment>
        ))}
      </ul>
    </section>
  );
}

// ---------- Save ----------

/** Save and Cancel, along the bottom once something's different: the page's one yellow. What it would do is said here too, unless it's up on
 *  the page already, and a tap has everybody's. */
export function SaveBar({ show, g, d, c, answer, said, onName }: { show: ShowData; g: GameView; d: ScoringRead; c: Change; answer: Answer; said: boolean; onName: () => void }) {
  const save = useSave(g, d, c);
  const [all, setAll] = useState(false);
  if (!c.dirty) return null;
  const { effect, waiting, failed } = answer;
  const few = c.all?.filter((x) => x.counted && c.now(x.m) !== 0).length ?? 0;
  const line = `${c.all ? `Only ${few === 1 ? "1 thing scores" : `${few} things score`}. ` : ""}${effect ? effectLine(show, effect) : noAnswer(failed)}`;
  const opens = !!effect && effect.rows.some((r) => r.was);
  const named = c.edits > 0 || c.draft.set === null || c.draft.set === "clear";
  return (
    <div className="scp-save" data-points-save data-toast-floor>
      {c.none ? (
        <p className="type-row">Count at least one thing, then you can save</p>
      ) : (
        !said && (
          <button type="button" aria-expanded={opens ? all : undefined} disabled={!opens} onClick={() => setAll(!all)} className={`flex min-h-11 w-full items-center gap-3 text-left transition-opacity ${waiting ? "opacity-80" : ""}`} data-points-line>
            <span className="type-row min-w-0 flex-1" aria-live="polite">
              {line}
            </span>
            {opens && <ChevronDown className={`size-5 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${all ? "" : "rotate-180"}`} aria-hidden />}
          </button>
        )
      )}
      {all && opens && !said && !c.none && (
        <div className="scp-all" data-points-everyone>
          <Everyone g={g} e={effect} />
        </div>
      )}
      <div className="flex gap-2">
        <Btn data-points-drop className="w-[34%]" onClick={() => c.drop()}>
          Cancel
        </Btn>
        <Btn data-points-commit tone="must" className="flex-1" disabled={c.none} action={() => save()} busyLabel="Saving">
          {told(g) ? "Save for everybody" : "Save"}
        </Btn>
      </div>
      {!c.none && named && (
        <button type="button" data-points-name onClick={onName} className="scp-name nd-press">
          Save them with a name, to use again
        </button>
      )}
      {!c.none && <small className="type-small block text-muted-foreground">{afterLine(show, g, d)}</small>}
    </div>
  );
}
/** How long the toast's Undo is up: as long as everybody else waits to be told. */
const UNDO_MS = 9_000;
function useSave(g: GameView, d: ScoringRead, c: Change) {
  const after = useAfterResults();
  return async (keep: { name?: string; into?: string } = {}) => {
    const r = await gamePoints.save(g.leagueId, c.draft, keep);
    await after();
    c.drop(true);
    const said = r.named ? `Saved as ${r.named}` : "Saved";
    if (!r.batch) return toast(said);
    toast(`${said}. ${told(g) ? "Everybody’s told in a moment" : d.through ? "Every episode’s counted again" : "The game’s on them now"}`, {
      ms: UNDO_MS,
      undo: async () => {
        try {
          await gamePoints.undo(g.leagueId, r.batch!);
          await after();
          toast(told(g) ? "Undone. Nobody was told" : "Undone");
        } catch (e) {
          toast.quiet((e as Error).message);
        }
      },
    });
  };
}

// ---------- which points to use ----------

/** The points to start from: the show's own, no negative points, the saved ones, or nothing; each with where it'd put you. */
export function SetsSheet({ g, d, c, open, onClose, onName }: { g: GameView; d: ScoringRead; c: Change; open: boolean; onClose: () => void; onName: () => void }) {
  // Asked as the page opens for whoever runs it, so the sheet comes up with its answers in and nothing in it moves.
  const read = usePointsSets(g.leagueId, true);
  const x = read.data;
  const mine = d.moments.filter((m) => m.was !== undefined).length;
  const own = mine > 0 && !d.set;
  const saved: SetKey | "own" = d.set?.key ?? (own ? "own" : "show");
  const on = c.draft.set ?? (c.dirty ? null : saved);
  const does = (key: SetKey | "own") => {
    const s = x?.sets.find((y) => y.key === key);
    if (!s) return x || read.error ? null : "…";
    if (s.place === undefined) return `${s.counts} things score`;
    return `${key === saved ? "You’re" : "You’d be"} ${nth(s.place)}${s.total !== undefined ? `, with ${pts(s.total, false)}` : ""}`;
  };
  const pick = (key: SetKey | "own", from: SavedPoints | null) => {
    // The one it's on already: there's nothing to save, so what was being changed is put away.
    if (key === saved) c.drop(!c.dirty);
    else c.pick(key as SetKey, from);
    onClose();
  };
  const goes = own ? `. Replaces this game’s ${mine === 1 ? "own number" : `${mine} own numbers`}` : "";
  const option = (key: SetKey | "own", name: string, line: string, from: SavedPoints | null = null) => (
    <button type="button" aria-pressed={on === key} data-set={key} onClick={() => pick(key, from)} className="scp-opt nd-press">
      <span className="min-w-0 flex-1 text-left">
        <b className="type-head block">{name}</b>
        {line && <small className="type-small block text-muted-foreground">{line}</small>}
        {does(key) && <small className="type-small mt-1 block font-semibold">{does(key)}</small>}
      </span>
      {saved === key && <em className="scp-now">Now</em>}
    </button>
  );
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Which points to use" subtitle="Look around. Nothing changes until you save">
      <div data-points-sets>
        <ul className="scp-group">
          {own && <li>{option("own", "This game’s own points", `${mine} of them ${mine === 1 ? "differs" : "differ"} from the show’s`)}</li>}
          {(["show", "nominus"] as const).map((k) => (
            <li key={k}>{option(k, SETS[k].name, `${SETS[k].line}${goes}`)}</li>
          ))}
        </ul>
        {!!x?.saved.length && (
          <>
            <p className="type-label mb-1.5 mt-5 text-muted-foreground">Saved</p>
            <ul className="scp-group">
              {x.saved.map((s) => (
                <SavedRow key={s.id} s={s} onGone={() => c.draft.set === `saved:${s.id}` && c.drop(true)}>
                  {option(`saved:${s.id}`, s.name, `Saved by ${s.mine ? "you" : s.by}`, s)}
                </SavedRow>
              ))}
            </ul>
          </>
        )}
        {read.error && <p className="type-small mt-3 text-muted-foreground">We couldn’t work out where each would put you. You can still pick one.</p>}
        <button type="button" data-points-clear aria-pressed={on === "clear"} onClick={() => (c.pick("clear", null), onClose())} className="scp-clear nd-press">
          <span className="min-w-0 flex-1 text-left">
            <b className="type-head block">Clear all</b>
            <small className="type-small block text-muted-foreground">Start from nothing and count only what you like</small>
          </span>
        </button>
        {own && !c.dirty && (
          <button type="button" data-points-name-own onClick={onName} className="scp-name nd-press mt-2">
            Save this game’s points with a name
          </button>
        )}
      </div>
    </Sheet>
  );
}
/** One of the saved ones; yours can be renamed and deleted, and the games on it keep their points either way. */
function SavedRow({ s, onGone, children }: { s: PointsSets["saved"][number]; /** Gone, or called something else: what was being tried from it is put away. */ onGone: () => void; children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const after = useAfterResults();
  return (
    <li data-saved={s.name}>
      <div className="flex items-stretch">
        {children}
        {s.mine && (
          <button type="button" aria-label={`Rename or delete ${s.name}`} aria-expanded={menu} data-saved-menu onClick={() => (setMenu(!menu), setName(null))} className="grid w-12 flex-none place-items-center text-muted-foreground">
            <MoreHorizontal className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {menu && (
        <div className="px-3.5 pb-3.5">
          {name === null ? (
            <div className="flex gap-2">
              <button type="button" data-saved-rename onClick={() => setName(s.name)} className="scp-small nd-press">
                Rename
              </button>
              <Btn
                data-saved-delete
                className="h-11! px-4!"
                action={async () => {
                  await gamePoints.remove(s.id);
                  onGone();
                  await after();
                  toast(`${s.name} is deleted`);
                }}
              >
                Delete
              </Btn>
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <input value={name} autoFocus onChange={(e) => setName(e.target.value)} aria-label="What to call them" maxLength={24} className="scp-field min-w-0 flex-1" />
              <Btn
                className="h-[50px]!"
                disabled={name.trim().length < 2}
                action={async () => {
                  await gamePoints.rename(s.id, name.trim());
                  onGone();
                  await after();
                  setName(null);
                  setMenu(false);
                }}
              >
                Save
              </Btn>
            </div>
          )}
          <small className="type-small mt-2.5 block text-muted-foreground">Games already using it keep their points either way.</small>
        </div>
      )}
    </li>
  );
}

/** Keep these points with a name, or in the saved ones they came from. It saves them for this game too. */
export function NameSheet({ show, g, d, c, open, onClose }: { show: ShowData; g: GameView; d: ScoringRead; c: Change; open: boolean; onClose: () => void }) {
  const sets = usePointsSets(g.leagueId, open);
  const mine = c.from ? (sets.data?.saved.find((s) => s.id === c.from!.id && s.mine) ?? null) : null;
  const [name, setName] = useState("");
  const [as, setAs] = useState<"same" | "new">("same");
  const save = useSave(g, d, c);
  const into = mine && as === "same" ? mine : null;
  const showName = (show.header?.show.name ?? "").replace(/^The /, "");
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={mine ? "Save these points" : "Save with a name"}
      subtitle={pointsName(d, c)}
      foot={
        <div className="grid gap-2">
          <Btn
            data-name-save
            tone="must"
            wide
            busyLabel="Saving"
            disabled={!into && name.trim().length < 2}
            action={async () => {
              await save(into ? { into: into.id } : { name: name.trim() });
              setName("");
              onClose();
            }}
          >
            {into ? `Save ${into.name}` : "Save"}
          </Btn>
          {c.dirty && <small className="type-small block text-muted-foreground">This game gets them too. {afterLine(show, g, d)}</small>}
        </div>
      }
    >
      <div data-name-sheet>
        {mine && (
          <div className="scp-group mb-4">
            {(
              [
                ["same", `Change ${mine.name}`, "Your other games using it keep the points they have"],
                ["new", "Give them a new name", `${mine.name} stays as it was`],
              ] as const
            ).map(([k, t, l]) => (
              <button key={k} type="button" aria-pressed={as === k} onClick={() => setAs(k)} className="scp-opt nd-press border-t border-border first:border-t-0">
                <span className="min-w-0 flex-1 text-left">
                  <b className="type-head block">{t}</b>
                  <small className="type-small block text-muted-foreground">{l}</small>
                </span>
              </button>
            ))}
          </div>
        )}
        {!into && (
          <>
            <label className="block">
              <span className="type-label block text-muted-foreground">What to call them</span>
              <input data-name-field value={name} onChange={(e) => setName(e.target.value)} placeholder="Type a name" maxLength={24} enterKeyHint="done" className="scp-field mt-1.5" />
            </label>
            <p className="type-small mt-3 text-muted-foreground">
              Pick them again for any {showName} game you run, this season or the next. {show.couch && told(g) ? "Your friends here can use them too. Only you can change them." : ""}
            </p>
          </>
        )}
      </div>
    </Sheet>
  );
}
