"use client";

import { called } from "@/lib/game/cast-name.js";
import { chipWord } from "@/lib/game/chip-word";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, Plus, X } from "lucide-react";
import { fullLines } from "@/lib/game/bingo";
import { useEpisodeBingo, useEpisodeCalls, useGameQuestions, type CallQuestion, type GameQuestions, type LiveGames, type LiveSeen, type QuestionView, type ScoreIt } from "../data";
import { FoldMark, gameMark } from "../ui/fold";
import { Avatar } from "../ui/bars";
import { Face } from "./parts";
import { Hearts } from "../ui/hearts";
import { CaptainTag } from "../ui/captain";
import { CastFace, firstOf, whatOf } from "./live-view";
import { signed } from "@/lib/game/glance";
import { nextUp } from "@/lib/game/next-up";
import { benchLeft, splitOf } from "@/lib/game/lineup-night";
import { LINE_ROOM, PINNED_ROOM, watchLine } from "@/lib/game/watch-line";
import { GroupTag } from "./night-parts";
import { useGameChanges } from "./live-cards";
import { CardMini, sipsOf, sipWord, squaresToLine, useSips } from "./bingo";
import { answerWords, momentMark, openSheet, payTag, shortAsk } from "./questions";
import { levelWords } from "@/lib/game/level-split";
import { useSay, type Say } from "./say";

// The watch along's overview (docs/design-round/wa-overview-intent.md, -pfd.md, -shape.md; its shelf: ui/shelf.tsx; the user, 2026-12-19: "a quick reference
// up (show what our picks were, our lineup, predictions, etc) ... With shows it's also very important to have the cast quick
// reference component"): over the split's seam, Yours (a chip a game with your place, a Calls chip pinned at the end, then the chosen
// game's people as faces with names and tonight's points) above the reference (the cast rail; a sport's field). The chips never move
// and nothing chooses for you; a change for you lands on its chip, on the face and as a card in the chat. The face book carries no
// game marks (the user, 2026-12-02: "don't mark players at all").

type Game = LiveGames["games"][number];

/** A call as the overview reads it (show-calls.ts CallView): yours, its stage's word, and how it came out as far as you've seen. */
export type YourCall = {
  id: string;
  question: string;
  yours: string | null;
  openness: string;
  segmentName: string | null;
  decision: { answer: string | null; covered: boolean } | null;
};

/** How long a change keeps its "+1.5" and the green rule along its chip's foot. */
const CHANGED_MS = 8000;

export type ChipChange = { plus: string | null; key: string };
/**
 * Each game's change for 8 s, once your place or total moves (the chip's place rolls and "+1.5" rises out of it). `line`: the
 * newest change said once for a screen reader ("Lineup League: up 1.5, now 1st").
 */
export function useChipChanges(games: Game[], sc: ScoreIt | null) {
  const changes = useGameChanges(games, sc);
  const keys = games.map((g) => `${g.leagueId}=${changes.get(g.leagueId)?.key ?? ""}`).join("|");
  const [was, setWas] = useState<{ keys: string; fresh: Record<string, ChipChange>; line: string | null }>({ keys, fresh: {}, line: null });
  if (was.keys !== keys) {
    const before = new Map(was.keys.split("|").map((x) => x.split("=") as [string, string]));
    const moved = games.filter((g) => {
      const k = changes.get(g.leagueId)?.key ?? "";
      return !!k && before.has(g.leagueId) && before.get(g.leagueId) !== k;
    });
    const fresh = { ...was.fresh };
    for (const g of moved) fresh[g.leagueId] = { plus: changes.get(g.leagueId)?.plus ?? null, key: changes.get(g.leagueId)!.key };
    const said = moved.map((g) => {
      const plus = changes.get(g.leagueId)?.plus;
      const chip = changes.get(g.leagueId)?.chip;
      return `${g.name}: ${[plus ? `up ${plus.replace(/^\+/, "")}` : null, chip ? chip.toLowerCase() : null].filter(Boolean).join(", ") || "changed"}.`;
    });
    setWas({ keys, fresh, line: said.length ? said.join(" ") : was.line });
  }
  const any = Object.keys(was.fresh).length > 0;
  useEffect(() => {
    if (!any) return;
    const t = window.setTimeout(() => setWas((w) => ({ ...w, fresh: {} })), CHANGED_MS);
    return () => window.clearTimeout(t);
  }, [any, was.fresh]);
  return { fresh: was.fresh, line: was.line };
}

const num = (x: number) => (Math.round(x * 10) / 10).toLocaleString("en-US");

// A game's word for its chip (in a plain module so its cases run: tests/game-name.test.js).
export { chipWord };

/** The words on a game's chip: its whole name (lane 5, C33: never a first word, "CALLED" or "LONG" said nothing); a game built on one
 *  matchup or episode ("Riley's draft · Eagles at Jets, Week 12", "Who goes home? · Episode 5") drops what follows " · ", said once
 *  above the row, and keeps the rest whole ("RILEY'S DRAFT", "WHO GOES HOME?"). Release 1's merge gave those chipWord's first word,
 *  so they read "WHO", "CALL", "MORE" (fixed on the final cut, through impeccable clarify). */
const chipName = (name: string): string => (name.includes(" · ") ? name.split(" · ")[0].trim() || name : name);

/** The chip's name tag: the game's whole name in condensed caps (lane 5, C33; the main session's decision 3: "chips keep full game
 *  names", never a first word: "CALLED" or "LONG" said nothing), a matchup's game by its kind (`chipName`). The chip is sized to it,
 *  so it never cuts. `square`: the game's colour before the name. `wrap`: a narrow column (the champion plate's) takes the name on two
 *  lines, centred. */
export function Tag({ id, name, on = false, square = false, wrap = false, cut = false }: { id: string; name: string; on?: boolean; square?: boolean; wrap?: boolean; /** On a chip, where a long name is cut before the row is. */ cut?: boolean }) {
  const { color } = gameMark(id, name);
  return (
    <span aria-hidden className={`flex min-w-0 max-w-full items-center justify-center gap-1 ${cut ? "" : "px-0.5"}`}>
      {square && <i className="size-[7px] flex-none rounded-[1px]" style={{ background: color }} />}
      <span className={`type-caption min-w-0 text-badge ${wrap ? "text-center leading-[1.05]" : cut ? "truncate" : "whitespace-nowrap"} ${on ? "text-foreground" : "text-muted-foreground"}`}>{chipName(name)}</span>
    </span>
  );
}

/** About how wide a chip is with its whole name on one line (condensed caps at 11 px, about 4.8 px a letter, plus its padding):
 *  never narrower than its place ("TIED 2ND"), and past the widest a long name is cut at a word's room, never the row. */
const chipWidth = (name: string) => Math.min(118, Math.max(58, Math.round(chipName(name).length * 4.8 + 13)));
/** The cell for the games there's no room for: "2 more" under GAMES (never "+2", which is points everywhere else). */
const MORE_W = 48;
/** Your games in turns of what fits whole, each turn with its MORE cell where there's more than one. */
function turnsOf(games: Game[], room: number): Game[][] {
  const w = games.map((g) => chipWidth(g.name));
  if (w.reduce((a, x) => a + x, 0) <= room) return [games];
  const turns: Game[][] = [];
  for (let i = 0; i < games.length; ) {
    let [n, used] = [1, w[i]];
    while (i + n < games.length && used + w[i + n] <= room - MORE_W) used += w[i + n++];
    turns.push(games.slice(i, i + n));
    i += n;
  }
  return turns;
}

/**
 * Row 1: your games as chips, one connected strip (a tablist): the game's tag over your place, the chosen one lifted. One game is
 * one wide chip with its whole name. The Calls chip is pinned at the end (your right calls tonight, the needs-you dot while one waits
 * on you). What doesn't fit whole is behind one cell ("2 more", GAMES), which brings the next ones in: nothing's ever half there. A change: the place rolls, "+1.5" rises beside it,
 * a green rule along the chip's foot for 8 s. They're the shelf's doors (ui/shelf.tsx): the one that's open is lifted, none while it's
 * closed, and `doors` are the others pinned after your games (Tonight, the cast).
 */
export function GameChips({
  games,
  calls = null,
  doors = [],
  chosen,
  onChoose,
  fresh,
  waiting = false,
  callsFill = false,
  callsMark = null,
  callsWide = false,
  callsTag = null,
  callsLabel = null,
  callsBet = null,
  callsNext = null,
}: {
  games: Game[];
  calls?: { right: number; decided: number } | null;
  doors?: ShelfDoor[];
  chosen: string | null;
  onChoose: (id: string) => void;
  fresh: Record<string, ChipChange>;
  waiting?: boolean;
  /** With no game beside it, the Calls chip is the row, never a small one at its far end. */
  callsFill?: boolean;
  /** In place of the count while one of yours is on: who to watch (sports/midgame). */
  callsMark?: React.ReactNode;
  /** With points on the calls: room for your bank, your place by it, and both said aloud. */
  callsWide?: boolean;
  callsTag?: string | null;
  callsLabel?: string | null;
  /** Over it, in place of its name: how long the one that's up has, or when the next one comes (sports/midgame NextWords). The chip's wider for it all night, so nothing beside it moves. */
  callsNext?: string | null;
  /** While one's asked in the row under it: how much is on it, in the chip's place. */
  callsBet?: React.ReactNode;
}) {
  const ids = [...games.map((g) => g.leagueId), ...(calls ? ["calls"] : []), ...doors.map((d) => d.id)];
  // A chip pinned at the end (Calls, Tonight, the cast) makes the row a tablist even with one game.
  const pinned = !!calls || doors.length > 0;
  /** The one the keyboard comes to: what's open, else the first. */
  const tab = chosen && ids.includes(chosen) ? chosen : ids[0];
  // Changed chips you haven't chosen since (the quiet dot): a change lands, its chip keeps the dot until you choose it.
  // Kept as the chip changes do (useChipChanges): worked out in render when a change or the choice moves, never in an effect.
  const freshKeys = Object.entries(fresh).map(([id, c]) => `${id}=${c.key}`).join("|");
  const [dots, setDots] = useState<{ keys: string; chosen: string | null; ids: string[] }>({ keys: freshKeys, chosen, ids: [] });
  if (dots.keys !== freshKeys || dots.chosen !== chosen) {
    const landed = freshKeys && dots.keys !== freshKeys ? freshKeys.split("|").map((x) => x.split("=")[0]) : [];
    setDots({ keys: freshKeys, chosen, ids: [...new Set([...dots.ids, ...landed])].filter((id) => id !== chosen) });
  }
  const unseen = new Set(dots.ids);
  const box = useRef<HTMLDivElement>(null);
  // How much room your games have: the row's, less what's pinned after them.
  const [width, setWidth] = useState(358);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const turns = turnsOf(games, width - (calls ? (callsNext != null ? 100 : callsWide ? 76 : 56) : 0) - doors.reduce((t, d) => t + (d.width ?? DOOR_W), 0));
  const turnOf = (id: string | null) => Math.max(0, turns.findIndex((t) => t.some((g) => g.leagueId === id)));
  // The turn with the open one in it, till you ask for the rest; opening another takes you to its own.
  const [turn, setTurn] = useState<{ at: number; chosen: string | null }>(() => ({ at: turnOf(chosen), chosen }));
  if (turn.chosen !== chosen) setTurn({ at: games.some((g) => g.leagueId === chosen) ? turnOf(chosen) : turn.at, chosen });
  const here = turns[turn.at % Math.max(1, turns.length)] ?? [];
  const others = games.filter((g) => !here.includes(g));
  const key = (e: React.KeyboardEvent) => {
    const at = ids.indexOf(chosen ?? "");
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? ids.length - 1 : null;
    if (to == null || to < 0 || to >= ids.length) return;
    e.preventDefault();
    onChoose(ids[to]);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-wa-chip="${CSS.escape(ids[to])}"]`)?.focus());
  };
  const wide = games.length === 1;
  const chip = (g: Game) => {
    const me = g.rows.find((r) => r.you) ?? null;
    const ch = fresh[g.leagueId];
    const on = chosen === g.leagueId;
    // The lead's chip form over the season at your moment (the game-type plan: "2nd", "2 lives", "New", "Won"), never tonight's alone.
    const form = chipForm(g);
    const label = `${g.name}, ${g.life?.line ?? g.lead.line}${ch?.plus ? `, up ${ch.plus.replace(/^\+/, "")} tonight` : ""}`;
    const rise = ch?.plus ? (
      <small key={`plus:${ch.key}`} aria-hidden data-wa-plus className={`type-num pointer-events-none absolute right-1 text-[12px] leading-none text-good ${wide ? "top-0.5" : form.word ? "top-0.5 rounded-[2px] bg-card px-0.5" : "bottom-2"} motion-safe:animate-[chat-in_.3s_cubic-bezier(.16,1,.3,1)_both] [--rise:6px]`}>
        {ch.plus}
      </small>
    ) : null;
    // A change you haven't looked at keeps a quiet dot until you choose its chip (the user: "dot yes, no buzz").
    const foot = unseen.has(g.leagueId) && !on ? <i aria-hidden data-wa-unseen className="absolute right-1 top-1 size-1.5 rounded-full bg-good" /> : null;
    const roll = ch ? "motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both]" : "";
    // A pool on lives (A13): its hearts, up to four; past four the number ("5 lives").
    const hearts = !form.word && /^li(fe|ves)$/.test(form.unit) && Number(form.num) >= 1 && Number(form.num) <= 4 ? Number(form.num) : null;
    const numeral = hearts ? (
      <b key={ch?.key ?? "at-rest"} data-wa-hearts className={`flex items-center leading-none ${roll}`}>
        <Hearts left={hearts} of={hearts} size={wide ? 12 : 10} />
      </b>
    ) : form.word ? (
      <b key={ch?.key ?? "at-rest"} className={`[word-spacing:0.14em] type-caption whitespace-nowrap leading-none ${roll} ${form.tone === "good" ? "text-good" : form.tone === "muted" ? "text-muted-foreground" : ""} text-row`}>
        {form.word}
      </b>
    ) : (
      <b key={ch?.key ?? "at-rest"} className={`flex items-baseline gap-0.5 leading-none ${roll}`}>
        <span className={`type-num ${me ? "" : "text-muted-foreground"} text-num`}>{form.num}</span>
        {form.unit && <small className="text-badge font-bold text-muted-foreground">{form.unit}</small>}
      </b>
    );
    if (wide)
      return (
        <button
          key={g.leagueId}
          type="button"
          role={pinned ? "tab" : undefined}
          aria-selected={pinned ? on : undefined}
          tabIndex={pinned && tab !== g.leagueId ? -1 : 0}
          data-wa-chip={g.leagueId}
          aria-label={label}
          onClick={() => onChoose(g.leagueId)}
          className={`nd-press relative flex h-12 min-w-0 flex-1 items-center gap-2.5 px-3 text-left max-[359px]:gap-1.5 max-[359px]:px-2 ${pinned && on ? "chosen" : ""}`}
        >
          <i aria-hidden className="size-[9px] flex-none rounded-[1px] max-[359px]:hidden" style={{ background: gameMark(g.leagueId, g.name).color }} />
          <b className="min-w-0 flex-1 truncate text-row font-semibold">{chipName(g.name)}</b>
          <span className="flex flex-none items-baseline gap-1">{numeral}</span>
          {rise}
          {foot}
        </button>
      );
    return (
      <button
        key={g.leagueId}
        type="button"
        role="tab"
        aria-selected={on}
        tabIndex={tab === g.leagueId ? 0 : -1}
        data-wa-chip={g.leagueId}
        aria-label={label}
        onClick={() => onChoose(g.leagueId)}
        style={{ flexBasis: chipWidth(g.name) }}
        className={`nd-press relative flex h-12 min-w-0 flex-1 flex-col items-center justify-center gap-[3px] px-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
      >
        <Tag id={g.leagueId} name={g.name} on={on} cut />
        <span className="flex h-5 items-center">{numeral}</span>
        {rise}
        {foot}
      </button>
    );
  };
  const callsOn = chosen === "calls";
  return (
    <div ref={box} className="flex min-w-0" role={wide && !pinned ? undefined : "tablist"} aria-label="Your games" onKeyDown={key}>
      {games.length > 0 && (
        <div key={turn.at} data-wa-chips={games.length} className={`flex min-w-0 flex-1 [&>*+*]:border-l [&>*+*]:border-border ${turns.length > 1 ? "motion-safe:animate-[chat-in_.2s_cubic-bezier(.16,1,.3,1)_both] [--rise:0px]" : ""}`}>
          {here.map(chip)}
        </div>
      )}
      {others.length > 0 && (
        <button
          type="button"
          data-wa-more={others.length}
          aria-label={`${others.length} more ${others.length === 1 ? "game" : "games"}: ${others.map((g) => g.name).join(", ")}`}
          onClick={() => setTurn({ at: (turn.at + 1) % turns.length, chosen })}
          style={{ width: MORE_W }}
          className="nd-press relative flex h-12 flex-none flex-col items-center justify-center gap-[3px] border-l border-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
        >
          <small className="type-caption text-badge text-muted-foreground">{others.length === 1 ? "Game" : "Games"}</small>
          <b className="flex h-5 items-center gap-1 leading-none text-muted-foreground">
            <DoorCount n={others.length} unit="more" />
          </b>
          {others.some((g) => unseen.has(g.leagueId)) && <i aria-hidden data-wa-unseen className="absolute right-1 top-1 size-1.5 rounded-full bg-good" />}
        </button>
      )}
      {calls && callsBet ? (
        <span data-wa-chip="calls" className={callsFill && !games.length ? "flex flex-1 justify-center bg-secondary" : "flex flex-none"}>{callsBet}</span>
      ) : calls && (
        <button
          type="button"
          role="tab"
          aria-selected={callsOn}
          tabIndex={tab === "calls" ? 0 : -1}
          data-wa-chip="calls"
          aria-label={`${callsLabel ?? `Tonight's calls, ${calls.right} right`}${waiting ? ", one waits for your answer" : ""}`}
          onClick={() => onChoose("calls")}
          className={`nd-press relative flex h-12 ${callsFill && !games.length ? "flex-1" : `${callsNext != null ? "w-[100px]" : callsWide ? "w-[76px]" : "w-14"} flex-none border-l`} flex-col items-center justify-center gap-[3px] border-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${callsOn ? "chosen" : ""}`}
        >
          <small className="text-[10px] font-extrabold uppercase tracking-[0.06em] text-muted-foreground tabular-nums" data-calls-next={callsNext ?? undefined}>{callsNext || <>Calls{callsTag && ` ${callsTag}`}</>}</small>
          {callsMark ?? (calls.decided ? (
            <b className="type-num flex items-center gap-0.5 text-num leading-none">
              {calls.right > 0 && <Check className="size-3 text-good" strokeWidth={3} aria-hidden />}
              {calls.right}
            </b>
          ) : (
            <b aria-hidden className="h-5" />
          ))}
          {waiting && <i aria-hidden data-wa-waiting className="absolute right-1 top-1 size-[7px] rounded-full bg-chyron-line motion-safe:animate-[chat-in_.2s_ease-out_both] [--rise:0px]" />}
        </button>
      )}
      {doors.map((d) => (
        <DoorChip key={d.id} door={d} on={chosen === d.id} tab={tab === d.id} fill={!games.length && !calls} onChoose={() => onChoose(d.id)} />
      ))}
    </div>
  );
}

/** One of the shelf's other doors: its word over what it has to say (`value`; `alone`, what goes between them where it's the only door there is and has the row to itself), a dot while something there waits on you. `news` changes when
 *  something in it does: the value rolls, and a door that isn't open keeps the quiet dot till it is. */
export type ShelfDoor = { id: string; label: string; value: React.ReactNode; aria: string; news: string; waiting?: boolean; width?: number; alone?: React.ReactNode };
const DOOR_W = 58;
function DoorChip({ door, on, tab, fill, onChoose }: { door: ShelfDoor; on: boolean; tab: boolean; fill: boolean; onChoose: () => void }) {
  const [was, setWas] = useState({ news: door.news, on, dot: false, moved: false });
  if (was.news !== door.news || was.on !== on) setWas({ news: door.news, on, dot: !on && (was.dot || was.news !== door.news), moved: was.moved || was.news !== door.news });
  if (fill && door.alone)
    // By itself it's a row, not a column in the middle of a wide empty one: its word, who's behind it, how many, and which way it goes.
    return (
      <button type="button" role="tab" aria-selected={on} tabIndex={0} data-wa-chip={door.id} aria-label={door.aria} onClick={onChoose} className={`nd-press relative flex h-12 min-w-0 flex-1 items-center gap-2.5 px-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}>
        <b className="min-w-0 flex-none truncate text-row font-semibold">{door.label}</b>
        <span className="flex h-7 min-w-0 flex-1 items-center overflow-hidden">{!on && door.alone}</span>
        <span className="flex flex-none items-baseline gap-1 leading-none">{door.value}</span>
        <ChevronDown aria-hidden className={`size-4 flex-none text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${on ? "rotate-180" : ""}`} />
      </button>
    );
  return (
    <button
      type="button"
      role="tab"
      aria-selected={on}
      tabIndex={tab ? 0 : -1}
      data-wa-chip={door.id}
      aria-label={`${door.aria}${was.dot ? ", new" : ""}`}
      onClick={onChoose}
      style={fill ? undefined : { width: door.width ?? DOOR_W }}
      className={`nd-press relative flex h-12 ${fill ? "flex-1 border-l first:border-l-0" : "flex-none border-l"} flex-col items-center justify-center gap-[3px] border-border focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground ${on ? "chosen" : ""}`}
    >
      <small className={`type-caption text-badge ${on ? "text-foreground" : "text-muted-foreground"}`}>{door.label}</small>
      <b key={was.news} className={`flex h-5 items-center gap-1 leading-none ${was.moved ? "motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both]" : ""}`}>
        {door.value}
      </b>
      {door.waiting ? (
        <i aria-hidden data-wa-waiting className="absolute right-1 top-1 size-[7px] rounded-full bg-chyron-line motion-safe:animate-[chat-in_.2s_ease-out_both] [--rise:0px]" />
      ) : was.dot ? (
        <i aria-hidden data-wa-unseen className="absolute right-1 top-1 size-1.5 rounded-full bg-good" />
      ) : null}
    </button>
  );
}
/** Who's behind a door that has the row to itself: the first few of them, as many as there's room for whole. */
export const DoorFaces = ({ people }: { people: { name: string; photo: string | null }[] }) => (
  <span aria-hidden className="flex h-7 min-w-0 flex-1 flex-wrap justify-end gap-1 overflow-hidden">
    {people.slice(0, 6).map((p) => (
      <Face key={p.name} src={p.photo} name={p.name} className="size-7 flex-none rounded-[3px] text-badge" />
    ))}
  </span>
);
/** A number with its word, as a door says it ("13 in"). */
export const DoorCount = ({ n, unit }: { n: number; unit?: string }) => (
  <>
    <span className="type-num text-num">{n}</span>
    {unit && <small className="text-badge font-bold text-muted-foreground">{unit}</small>}
  </>
);

/** One of yours in the row: the face (a green rule along its top once it came true; the whole row is yours, so no rule otherwise), the
 *  first name, a second line. */
function Person({ name, sc, second, tone = "rest", onOpen, label, times = null }: { name: string; sc: ScoreIt; /** A captain, whose points count this many times: the page's quiet tag on the face's corner. */ times?: number | null; second: React.ReactNode; tone?: "rest" | "out" | "gone" | "right" | "wrong"; onOpen: () => void; label: string }) {
  const rule = tone === "right" ? "bg-good" : "bg-transparent";
  return (
    <button type="button" data-wa-person={name} aria-label={label} onClick={onOpen} className={`nd-press relative flex h-11 flex-none items-center gap-1.5 pr-1 text-left ${tone === "wrong" ? "opacity-70" : ""}`}>
      <span className={`relative ${tone === "out" || tone === "gone" ? "grayscale" : ""}`}>
        <CastFace name={name} sc={sc} size={28} mark={<i aria-hidden className={`absolute inset-x-0 top-0 h-[2px] ${rule}`} />} />
        {(tone === "out" || tone === "gone") && <i aria-hidden className="absolute inset-0 rounded-[4px] bg-card/55" />}
        {times && <CaptainTag times={times} size="small" />}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        {/* The whole first name (lane 7 part 4: "Sharo…"); the row scrolls sideways under its fade. */}
        <b className="block whitespace-nowrap text-[12.5px] font-semibold">{firstOf(sc, name)}</b>
        <span className="block text-[12px]">{second}</span>
      </span>
    </button>
  );
}

/** What a game's own rule brings to your row (lane 8 part 3, A2), pinned in view beside your people as the bench is, a name over its number:
 *  your tribe slot with its colour, a bounty that moved. They count, so their number is in the ink; a tap opens the door. */
function RuleCells({ door, name, onDoor }: { door: NonNullable<Game["door"]>; name: string; onDoor: () => void }) {
  const cell = (key: string, head: React.ReactNode, points: number | null, label: string) => (
    <button key={key} type="button" data-wa-rule={key} aria-label={`${label}. Opens ${name}.`} onClick={onDoor} className="nd-press my-auto flex h-11 flex-none flex-col items-start justify-center border-l border-border pl-2 pr-1">
      <span className="type-label flex items-center gap-1 whitespace-nowrap text-muted-foreground">{head}</span>
      <b className={`type-num text-num-row ${points ? "" : "text-muted-foreground"}`}>{points == null ? "–" : signed(points)}</b>
    </button>
  );
  return (
    <>
      {door.slots?.map((s, i) =>
        cell(
          `slot-${i}`,
          <>
            {s.colour && <i aria-hidden className="size-2 flex-none rounded-[1px]" style={{ background: s.colour }} />}
            {s.group ?? `No ${s.word}`}
          </>,
          s.group ? s.points : null,
          s.group ? `Your ${s.word}, ${s.group}: ${signed(s.points)} tonight` : `Your ${s.word} slot is empty`
        )
      )}
      {!!door.moved?.length && cell("moved", "Bounty", door.moved.reduce((t, x) => t + x.points, 0), door.moved.map((x) => `${x.label}: ${x.line}, ${signed(x.points)}`).join(". "))}
    </>
  );
}

/** Where the watch along is, for a game whose night lives outside its state (lane 5: Weekly Calls' calls, Bingo Night's card): the
 *  show, the couch, and what's happened at your moment (who left tonight, which moments came up). */
export type OwnNight = { seasonId: string; couchId: string | null; left: Set<string>; happened: Set<string>; /** Who did each moment. */ did: Map<string, Set<string>> };

/** A call at your moment (lane 5, C20): right once what it asks about is in at your moment (who left; a moment that came up), wrong
 *  once someone else left; a moment that hasn't come up yet is still open (it's settled with the results). */
function callAtMoment(q: CallQuestion, yours: string, night: OwnNight): boolean | null {
  if (q.kind === "cast") {
    if (!night.left.size) return null;
    const name = q.options.find((o) => o.key === yours)?.label ?? "";
    return night.left.has(name);
  }
  const moment = q.key.replace(/^m:/, "");
  if (night.happened.has(moment)) return yours === "yes";
  return null;
}

/** Weekly Calls' row (lane 5, C20): your calls tonight, a face for Who goes home? and the moment in words ("Journey? · No"), each
 *  wearing its mark once your clock reaches it (the Win Green tick lands; a wrong one fades with the muted cross). */
function CallsTonight({ n, sc, night, onFace }: { n: number; sc: ScoreIt | null; night: OwnNight; onFace: (name: string) => void }) {
  const say = useSay();
  const c = useEpisodeCalls(night.seasonId, night.couchId, n);
  const d = c.data;
  if (!d) return <span className="flex h-11 items-center text-detail text-muted-foreground">{c.isPending ? "" : "Couldn't load your calls"}</span>;
  const mine = d.questions.filter((q) => d.mine[q.key]);
  if (!mine.length) return <span className="flex h-11 items-center text-detail text-muted-foreground">No calls from you for {say.ep(n, "short")}</span>;
  return (
    <>
      {mine.map((q) => {
        const yours = d.mine[q.key];
        const ok = callAtMoment(q, yours, night);
        const label = q.options.find((o) => o.key === yours)?.label ?? yours;
        if (q.kind === "cast" && sc)
          return (
            <Person
              key={q.key}
              name={label}
              sc={sc}
              tone={ok === true ? "right" : ok === false ? "wrong" : "rest"}
              second={
                <span className="flex items-center gap-1 text-muted-foreground">
                  {ok === true ? <Check className="size-3 text-good" strokeWidth={3} aria-hidden /> : ok === false ? <X className="size-3" strokeWidth={3} aria-hidden /> : null}
                  Goes home
                </span>
              }
              onOpen={() => onFace(label)}
              label={`Your call: ${label} goes home${ok === true ? ", right" : ok === false ? ", wrong" : ""}`}
            />
          );
        return (
          <span key={q.key} data-wa-call-own={q.key} aria-label={`Your call: ${q.what ?? q.lead} · ${label}${ok === true ? ", right" : ok === false ? ", wrong" : ""}`} className={`flex h-11 flex-none items-center gap-1.5 pr-1 ${ok === false ? "opacity-55" : ""}`}>
            <span className="flex min-w-0 flex-col leading-tight">
              <b className="block max-w-[150px] truncate text-detail font-semibold">{q.what ?? q.lead}</b>
              <span className="flex items-center gap-1 text-badge text-muted-foreground">
                {ok === true ? <Check className="size-3 text-good motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]" strokeWidth={3} aria-hidden /> : ok === false ? <X className="size-3" strokeWidth={3} aria-hidden /> : null}
                {label}
              </span>
            </span>
          </span>
        );
      })}
    </>
  );
}

/** Bingo Night's row (lane 5, C22): your card as a mini and how far from a line. */
function CardTonight({ n, night }: { n: number; night: OwnNight }) {
  const q = useEpisodeBingo(night.seasonId, night.couchId, n);
  const say = useSay(night.seasonId);
  const [sips] = useSips();
  const b = q.data;
  if (!b || b.status === "none" || !b.squares.length) return <span className="flex h-11 items-center text-detail text-muted-foreground">{q.isPending ? "" : say.as("No card for this episode")}</span>;
  const left = squaresToLine(b.squares, b.ticked);
  const lines = b.calls ? b.called.length : fullLines(b.squares, new Set(b.ticked)).length;
  const sipped = sips ? sipsOf(b, b.ticked) : null;
  return (
    <span data-wa-card={n} className="flex h-11 flex-none items-center gap-2.5">
      <CardMini squares={b.squares} ticked={b.ticked} cell={8} />
      <span className="type-small text-muted-foreground">
        {sipped != null
          ? b.status === "ready"
            ? "Ticks open at airtime"
            : sipped
              ? `${sipWord(sipped)} so far · any drink, never shots`
              : "A sip when a square happens"
          : lines ? `${lines} ${lines === 1 ? "line" : "lines"}${b.calls ? " called" : ""}` : b.status === "ready" ? "Ticks open at airtime" : left === 1 ? "1 square from a line" : `${left} squares from a line`}
      </span>
    </span>
  );
}

const idList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : typeof v === "string" && v ? [v] : []);
const ordinal = (k: number) => `${k}${k % 10 === 1 && k % 100 !== 11 ? "st" : k % 10 === 2 && k % 100 !== 12 ? "nd" : k % 10 === 3 && k % 100 !== 13 ? "rd" : "th"}`;

/**
 * A game of questions' row (lane 5, C34), from its sheet for tonight as its page reads it: your answers (C34's W8: a face a person
 * answer, the rest in words), each wearing its mark once your moment has it (who left tonight; a moment that came up) or the sheet
 * has settled it; a bank's open bets and what's on the line (W12); a ranking's boot as you ranked them, else your 1st (W13); season
 * calls, your winner, final three and who you said goes next (W9). Never the cast strip.
 */
function sheetTonight(d: GameQuestions | undefined, pending: boolean, n: number, sc: ScoreIt | null, night: OwnNight, onFace: (name: string) => void, onMove: () => void, bankNow: number | null, say: Say): { kicker: string | null; people: React.ReactNode[] } {
  const note = (s: string) => [
    <span key="note" className="flex h-11 items-center text-detail text-muted-foreground">
      {s}
    </span>,
  ];
  // The move while it's open and nothing of yours is in: the calls' answer button (the needs-you dot, the move's own words: C37).
  const move = (words: string) => [
    <button key="move" type="button" data-wa-move onClick={onMove} className="nd-press relative flex h-11 flex-none items-center">
      <span className="flex h-8 items-center gap-1.5 rounded-[2px] px-2.5 text-detail font-bold outline-1 -outline-offset-1 outline-edge">
        <i aria-hidden className="size-2 flex-none rounded-full bg-chyron-line" />
        {words}
      </span>
    </button>,
  ];
  const openNow = (q: QuestionView) => q.status === "open" && (q.episode === n || q.asked === "once");
  if (!d) return { kicker: null, people: pending ? [] : note("Couldn't load your answers") };
  const cast = new Map([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const nameOf = (id: string) => cast.get(id)?.name ?? null;
  const mineOf = (q: QuestionView) => q.mine ?? q.people.find((p) => p.you)?.answer ?? null;
  const pickOf = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) && "answer" in v ? (v as { answer: unknown }).answer : v);
  const goneNames = new Set([...(sc?.gone ?? []).map((g) => g.name), ...night.left]);
  // The mark at your moment: the sheet's own once it's settled; else who left tonight, or a moment that came up, as far as you are.
  const markOf = (q: QuestionView, v: unknown): boolean | null => momentMark(q, v, q.people.find((p) => p.you)?.right, night, nameOf);
  const tone = (m: boolean | null) => (m === true ? "right" : m === false ? "wrong" : "rest") as "right" | "wrong" | "rest";
  const tick = (m: boolean | null) => (m === true ? <Check className="size-3 text-good motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]" strokeWidth={3} aria-hidden /> : m === false ? <X className="size-3" strokeWidth={3} aria-hidden /> : null);
  const said = (m: boolean | null) => (m === true ? ", right" : m === false ? ", wrong" : "");
  const face = (key: string, name: string, second: React.ReactNode, m: boolean | null, label: string, out = false) =>
    sc ? (
      <Person key={key} name={name} sc={sc} tone={out ? "out" : tone(m)} second={second} onOpen={() => onFace(name)} label={`${label}${said(m)}`} />
    ) : (
      <span key={key} className="flex h-11 flex-none items-center text-detail font-semibold">
        {called(name)}
      </span>
    );
  const words = (key: string, head: string, answer: string, m: boolean | null, extra?: string) => (
    <span key={key} data-wa-answer-own={key} aria-label={`Your answer: ${head} ${answer}${said(m)}`} className={`flex h-11 flex-none items-center gap-1.5 pr-1 ${m === false ? "opacity-55" : ""}`}>
      <span className="flex min-w-0 flex-col leading-tight">
        <b className="block max-w-[150px] truncate text-detail font-semibold">{head}</b>
        <span className="flex items-center gap-1 text-badge text-muted-foreground">
          {tick(m)}
          {answer}
          {extra && <span className={/^[\d,.]+$/.test(extra) ? "type-num" : "whitespace-nowrap"}>· {extra}</span>}
        </span>
      </span>
    </span>
  );
  // What's settled first, right before wrong (the check: the news was the cell the row's edge cut), then those that pay by who else said it.
  const rank = (q: QuestionView) => (((m) => (m === true ? 0 : m === false ? 1 : payTag(q) ? 2 : 3))(markOf(q, pickOf(mineOf(q)))));
  const tonight = d.questions.filter((q) => q.episode === n && !q.ticket && mineOf(q) != null).sort((a, b) => rank(a) - rank(b));
  // A bank (W12): your open bets tonight and what's on the line.
  if (d.bank) {
    const bets = tonight.filter((q) => q.wager != null);
    const stakeOf = (v: unknown) => Math.round(Number((v as { stake?: unknown } | null)?.stake) || 0);
    // The bank is the standing of a bank game (lane 7 part 5: "Bank 1,047 · 2 bets open"), whole.
    // At your moment, as the door's ladder has it: a bet that's come in is in it.
    const bank = `Bank ${Math.round(bankNow ?? d.bank.balance).toLocaleString("en-US")}`;
    const waiting = bets.filter((q) => markOf(q, pickOf(mineOf(q))) == null).length;
    if (!bets.length) return { kicker: bank, people: d.questions.some((q) => openNow(q) && q.wager != null) ? move("Place your bets") : note(`No bets for ${say.ep(n, "short")}`) };
    return {
      kicker: `${bank} · ${waiting ? `${waiting} ${waiting === 1 ? "bet" : "bets"} open` : "every bet in"}`,
      people: bets.map((q) => {
        const v = mineOf(q);
        const pick = pickOf(v);
        const m = markOf(q, pick);
        const ids = idList(pick);
        const stake = stakeOf(v).toLocaleString("en-US");
        if ((q.answer === "person" || q.answer === "group") && ids.length === 1 && nameOf(ids[0]))
          // What the bet is on with its stake (two bets on one face read the same: "Cristian 20" twice).
          return face(q.id, nameOf(ids[0])!, <span className="flex items-center gap-1 whitespace-nowrap text-muted-foreground">{tick(m)}<span className="type-num">{stake}</span> · {[shortAsk(q.ask).replace(/^Who\s+/i, "").replace(/\?$/, ""), m == null ? payTag(q) : null].filter(Boolean).join(" · ")}</span>, m, `Your bet: ${nameOf(ids[0])} ${shortAsk(q.ask).replace(/^Who\s+/i, "").replace(/\?$/, "")}, ${stake}`);
        return words(q.id, q.answer === "yesNo" ? shortAsk(q.ask) : q.ask, answerWords(q, pick, cast), m, stake);
      }),
    };
  }
  // A ranking (W13): the boot as you ranked them, once your moment has them; else your 1st.
  const ranking = tonight.find((q) => q.answer === "confidence");
  if (!ranking && d.questions.some((q) => openNow(q) && q.answer === "confidence")) return { kicker: null, people: move("Rank who goes home") };
  if (ranking) {
    const order = idList(mineOf(ranking));
    const at = order.findIndex((id) => night.left.has(nameOf(id) ?? ""));
    if (at >= 0) {
      const name = nameOf(order[at])!;
      return { kicker: `${called(name)} went home · your ${ordinal(at + 1)}`, people: [face(ranking.id, name, <span className="text-muted-foreground">Your {ordinal(at + 1)}</span>, true, `${name}, your ${ordinal(at + 1)}`)] };
    }
    const top = order.map(nameOf).filter((x): x is string => !!x).slice(0, 3);
    return { kicker: null, people: top.length ? top.map((name, i) => face(`${ranking.id}:${i}`, name, <span className="text-muted-foreground">Your {ordinal(i + 1)}</span>, null, `${name}, your ${ordinal(i + 1)}`)) : note(`No ranking for ${say.ep(n, "short")}`) };
  }
  // Season calls (W9): your winner, your final three, and who you said goes next.
  const once = d.questions.filter((q) => q.asked === "once" && mineOf(q) != null);
  const onceOpen = d.questions.filter((q) => q.asked === "once" && openNow(q));
  if (!tonight.length && !once.length && onceOpen.length) return { kicker: null, people: move(`Make your ${onceOpen.length} season ${onceOpen.length === 1 ? "call" : "calls"}`) };
  if (!tonight.length && once.length) {
    const people: React.ReactNode[] = [];
    let next: string | null = null;
    for (const q of once) {
      const ids = idList(mineOf(q));
      if (q.answer === "order") {
        const id = ids.find((x) => !goneNames.has(nameOf(x) ?? ""));
        next = id ? nameOf(id) : null;
        if (next) people.push(face(`${q.id}:next`, next, <span className="text-muted-foreground">Goes next</span>, null, `${next}, who you said goes home next`));
        continue;
      }
      const label = q.answer === "person" && (q.pick ?? 1) > 1 ? `Final ${q.pick}` : /\bwin/i.test(q.ask) ? "Winner" : null;
      if (!label) continue;
      for (const id of ids) {
        const name = nameOf(id);
        if (!name) continue;
        const out = goneNames.has(name);
        people.push(face(`${q.id}:${id}`, name, out ? <b className="font-bold text-live">Out</b> : <span className="text-muted-foreground">{label}</span>, null, `${name}, your ${label.toLowerCase()} call${out ? ", out" : ""}`, out));
      }
    }
    return { kicker: next ? `You said ${called(next)} goes next` : null, people: people.length ? people : note("No calls from you") };
  }
  // A sheet (W8): your answers tonight.
  if (!tonight.length) {
    const open = d.questions.filter((q) => q.episode === n && q.status === "open");
    return { kicker: null, people: open.length ? move(open.every((q) => q.answer === "trivia") ? "Play the trivia" : `Answer ${open.length} ${open.length === 1 ? "question" : "questions"}`) : note(`No answers from you for ${say.ep(n, "short")}`) };
  }
  const marks = tonight.map((q) => markOf(q, pickOf(mineOf(q))));
  const decided = marks.filter((m) => m !== null);
  const right = marks.filter((m) => m === true).length;
  return {
    // News (what's settled so far), else the standing (lane 7 part 5: a label only named what the faces' own lines say).
    kicker: decided.length ? `${right} of ${decided.length} right so far` : null,
    people: tonight.map((q, i) => {
      const v = pickOf(mineOf(q));
      const ids = idList(v);
      const m = marks[i];
      // What it pays beside who else said it (lane 8 part 3): "wins immunity · only you said it".
      const pays = m == null ? payTag(q) : null;
      const what = (q.settle as { by?: string }).by === "players" ? (pays ? null : "most of us") : shortAsk(q.ask).replace(/^Who\s+/i, "").replace(/\?$/, "");
      if ((q.answer === "person" || q.answer === "group") && ids.length === 1 && nameOf(ids[0]))
        return face(q.id, nameOf(ids[0])!, <span className="flex items-center gap-1 whitespace-nowrap text-muted-foreground">{tick(m)}{[what, pays].filter(Boolean).join(" · ")}</span>, m, `Your answer, ${q.ask} ${nameOf(ids[0])}${pays ? `, ${pays}` : ""}`);
      return words(q.id, q.answer === "yesNo" ? shortAsk(q.ask) : q.ask, answerWords(q, v, cast), m, pays ?? undefined);
    }),
  };
}

/** A chip's form (the game-type plan's chip form): a place ("2nd"), a number with its unit ("2 lives"), or a word ("New", "Won",
 *  "Starts"). The finale keeps the place on the chip; the row says "Finale". */
export function chipForm(g: Pick<Game, "lead" | "life">): { word: string | null; num: string; unit: string; tone: "ink" | "good" | "muted" } {
  const life = g.life && g.life.state !== "final" ? g.life : null;
  const form = (life?.chip || g.lead.chip || "–").trim();
  const tone = form === "Won" || form === "Yours" ? "good" : form === "Out" || form === "Starts" ? "muted" : "ink";
  const m = /^(\d+(?:\.\d+)?)(st|nd|rd|th)?(?: (.+))?$/.exec(form);
  if (!m) return { word: form, num: "", unit: "", tone };
  return { word: null, num: m[2] ? `${m[1]}${m[2]}` : m[1], unit: m[3] ?? "", tone };
}

/** The row's fact (the lead's words less the place, which the chip says), or the lifecycle's line. Never "N playing". */
export const factOf = (g: Pick<Game, "lead" | "life">) => g.life?.line ?? g.lead.fact;

/** The row's line: the game's own rule tonight, then the standing while it fits (lib/game/watch-line.ts). */
const lineOf = (g: Game, standing = factOf(g), room = LINE_ROOM) =>
  g.life?.state === "end" || g.life?.state === "before" ? standing : watchLine({ standing, news: g.door?.news ?? null, finale: g.life?.state === "final", alone: !!g.door?.goals, room });
/** A place shared, in the row's own words ("With Jordan" there read as a teammate). */
const level = (fact: string) => fact.replace(/^With /, "Level with ");

/** Words for where you stand against the nearest seat ("level with Jordan", "1.5 ahead of Riley", "2 behind Jordan"). */
export function gapWords(g: Game): string | null {
  const me = g.rows.find((r) => r.you);
  if (!me || g.rows.length < 2) return null;
  const first = (s: string) => s.split(" ")[0];
  const level = g.rows.filter((r) => !r.you && r.total === me.total);
  // Level and placed apart: what split them, never "tied".
  if (level.length && !level.some((r) => r.place === me.place)) {
    const over = level.filter((r) => r.place < me.place).sort((a, b) => b.place - a.place)[0];
    const words = levelWords(over ? over.split : me.split, first((over ?? level[0]).name), !over);
    return words.charAt(0).toLowerCase() + words.slice(1);
  }
  if (level.length) return `tied with ${first(level[0].name)}${level.length > 1 ? ` and ${level.length - 1} more` : ""}`;
  const above = nextUp(g.rows, me.total, (r) => r.total, (r) => first(r.name));
  if (above) return `${num(above.by)} behind ${above.who}`;
  const below = g.rows.filter((r) => r.total < me.total).sort((a, b) => b.total - a.total)[0];
  return below ? `${num(me.total - below.total)} ahead of ${first(below.name)}` : null;
}

/**
 * Row 2: the chosen game's people. A lineup's starters with tonight's points; a team's castaways, who's out in place; a pool's pick;
 * tonight's calls with how each came out. The kicker is the game's name and one fact (never the place: the chip has it). The door at
 * the end opens the game's card in the top.
 */
export function YoursRow({
  game,
  calls,
  bingo = false,
  sc,
  n,
  night = null,
  onFace,
  onDoor,
  onAnswer,
}: {
  game: Game | null;
  calls: YourCall[] | null;
  /** The Bingo chip's row (the gallery pass, part 3): your card for everyone watching, no game needed. */
  bingo?: boolean;
  sc: ScoreIt | null;
  n: number;
  night?: OwnNight | null;
  onFace: (name: string) => void;
  onDoor: () => void;
  onAnswer: (id: string) => void;
}) {
  const say = useSay();
  let kicker = "";
  let people: React.ReactNode[] = [];
  let door = "";
  /** Pinned at the row's end, outside the people's scroller (lane 7 part 10, A2: a lineup's bench cell, always in view). */
  let pinned: React.ReactNode = null;
  const [sips] = useSips();
  // Lane 5 (C34): a game of questions reads its sheet for tonight, as its page does.
  const sheetOn = !calls && !!night && game?.picture?.kind === "sheet";
  const sheet = useGameQuestions(sheetOn ? night!.seasonId : null, sheetOn ? game!.leagueId : null, sheetOn ? n : null);
  if (bingo && night) {
    kicker = sips ? "Sips · only you see your count" : "Your bingo card";
    door = "Open your bingo card";
    // The whole row opens the card (its squares are ticked there, never on the mini).
    people = [
      <button key="card" type="button" data-wa-card-open onClick={onDoor} aria-label={door} className="nd-press flex-none text-left">
        <CardTonight n={n} night={night} />
      </button>,
    ];
  } else if (calls) {
    const decided = calls.filter((c) => c.yours && c.decision && !c.decision.covered && c.decision.answer);
    const right = decided.filter((c) => c.decision!.answer === c.yours).length;
    kicker = decided.length ? `${right} of ${decided.length} right` : "Tonight's calls";
    door = "Open tonight's calls";
    const waiting = calls.filter((c) => c.openness === "open" && !c.yours);
    people = [
      ...waiting.map((w) => (
        <button key={`answer:${w.id}`} type="button" data-wa-answer={w.id} onClick={() => onAnswer(w.id)} aria-label={`Answer: ${w.question}`} className="nd-press relative flex h-11 flex-none items-center">
          <span className="flex h-8 max-w-[170px] items-center gap-1.5 rounded-[2px] px-2.5 text-detail font-bold outline-1 -outline-offset-1 outline-edge">
            <i aria-hidden className="size-2 flex-none rounded-full bg-chyron-line" />
            <span className="truncate">Answer: {w.question.replace(/\?$/, "")}</span>
          </span>
        </button>
      )),
      ...calls
        .filter((c) => c.yours)
        .map((c) => {
          const shown = c.decision && !c.decision.covered && c.decision.answer ? c.decision.answer : null;
          const right = shown != null && shown === c.yours;
          const word = (
            <span className="flex items-center gap-1 text-muted-foreground">
              {right && <Check className="size-3 text-good" strokeWidth={3} aria-hidden />}
              {c.segmentName ?? "Call"}
            </span>
          );
          const tone = shown == null ? "rest" : right ? "right" : "wrong";
          const person = sc?.cast.some((x) => x.name === c.yours) || sc?.gone?.some((x) => x.name === c.yours);
          if (person && sc)
            return <Person key={c.id} name={c.yours!} sc={sc} second={word} tone={tone} onOpen={() => onFace(c.yours!)} label={`Your call, ${c.yours}, ${c.segmentName ?? ""}${right ? ", right" : shown ? ", wrong" : ""}`} />;
          const group = sc?.groups.find((x) => x.name === c.yours);
          return (
            <button key={c.id} type="button" data-wa-call={c.id} onClick={() => onAnswer(c.id)} aria-label={`Your call: ${c.yours}`} className={`nd-press flex h-11 flex-none items-center gap-1.5 pr-1 text-left ${tone === "wrong" ? "opacity-55" : ""}`}>
              {group ? (
                <span aria-hidden className="type-kicker grid size-7 place-items-center rounded-[3px] text-chyron-foreground" style={{ background: group.color ?? "var(--secondary)" }}>
                  {group.name.slice(0, 2).toUpperCase()}
                </span>
              ) : null}
              <span className="flex min-w-0 flex-col leading-tight">
                <b className="block max-w-[96px] truncate text-[12.5px] font-semibold">{c.yours}</b>
                <span className="block text-[12px]">{word}</span>
              </span>
            </button>
          );
        }),
    ];
    if (!people.length) people = [<span key="none" className="flex h-11 items-center text-detail text-muted-foreground">{calls.length ? "None of yours yet" : "No calls yet"}</span>];
  } else if (game) {
    const me = game.rows.find((r) => r.you) ?? null;
    const pic = game.picture;
    door = `Open ${game.name}`;
    if (night && pic?.kind === "calls") {
      // Lane 5, C20: Weekly Calls' night is its calls; the chip has the place.
      kicker = "Tonight's calls";
      people = [<CallsTonight key="calls" n={n} sc={sc} night={night} onFace={onFace} />];
    } else if (night && pic?.kind === "card") {
      // Lane 5, C22: Bingo Night's night is your card.
      kicker = "Your card";
      people = [<CardTonight key="card" n={n} night={night} />];
    } else if (sheetOn && night) {
      const s = sheetTonight(sheet.data, sheet.isPending, n, sc, night, onFace, () => openSheet({ seasonId: night.seasonId, leagueId: game.leagueId, episode: null, game: game.name }), me?.total ?? null, say);
      // The sheet's news, else the standing; the finale named first either way (lane 7 part 5).
      kicker = s.kicker ? (game.life?.state === "final" ? `Finale · ${s.kicker.charAt(0).toLowerCase()}${s.kicker.slice(1)}` : s.kicker) : factOf(game);
      people = s.people;
    } else if (game.door?.final && pic) {
      // Out of the playoffs on the final's night (lane 7 part 11): the two playing it and their points, never your own starters under
      // their names (the cold read took them for the finalists'). The door still has everyone's night.
      kicker = "The final";
      people = game.door.final.map((p) => (
        <span key={p.playerId} data-wa-finalist={p.name} className="flex h-11 flex-none items-center gap-1.5 pr-1">
          <Avatar id={p.userId ?? p.playerId} name={p.name} size={28} />
          <span className="flex flex-col leading-tight">
            <b className="block text-detail font-semibold">{called(p.name)}</b>
            <b className={`type-num text-detail ${p.points > 0 ? "" : "text-muted-foreground"}`}>{signed(p.points)}</b>
          </span>
        </span>
      ));
    } else if (sc && me && pic?.kind === "lineup") {
      const mine = pic.players.find((p) => p.playerId === me.playerId);
      kicker = lineOf(game, undefined, mine?.bench.length || game.door?.slots?.length ? PINNED_ROOM : LINE_ROOM);
      // A tribe that counts takes the bench's place (a bench never does), so three people still fit.
      // In the cast's order all night (PFD R4: the row reordered after a score).
      const castAt = (name: string) => {
        const i = sc.cast.findIndex((c) => c.name === name);
        return i < 0 ? 999 : i;
      };
      // Each starter's night in numbers, signed (l7-p10-wa-shape.md A1): a mixed night shows each sign's part, the plus in the ink, the
      // minus muted ("+1 −0.5"); the why is the door's.
      people = [...(mine?.faces ?? [])].sort((a, b) => castAt(a.name) - castAt(b.name)).map((f) => {
        const s = splitOf(f.moments);
        const mixed = s.up > 0 && s.down < 0;
        return (
          <Person
            key={f.name}
            name={f.name}
            sc={sc}
            times={f.captain ?? null}
            second={
              mixed ? (
                <span className="flex gap-1">
                  <b className="type-num text-detail">{signed(s.up)}</b>
                  <b className="type-num text-detail text-muted-foreground">{signed(s.down)}</b>
                </span>
              ) : (
                <b className={`type-num text-detail ${f.points > 0 ? "" : "text-muted-foreground"}`}>{signed(f.points)}</b>
              )
            }
            onOpen={() => onFace(f.name)}
            label={`${f.name}, your ${f.captain ? "captain" : "starter"}, ${signed(f.points)} tonight${mixed ? `: ${signed(s.up)} and ${signed(s.down)}` : ""}. Opens their page.`}
          />
        );
      });
      // Your bench, one cell pinned in view (A2): its signed sum (A11); a tap opens the door at "On the bench tonight".
      if (mine?.bench.length && !game.door?.slots?.length) {
        const b = benchLeft(mine);
        const said = [...b.faces.map((f) => `${f.name} ${signed(f.points)}`), ...b.rest.map((x) => `${x} 0`)].join(", ");
        pinned = (
          <button
            type="button"
            data-wa-bench={game.leagueId}
            aria-label={`Your bench: ${said}. Opens ${game.name}.`}
            onClick={() => {
              onDoor();
              setTimeout(() => document.querySelector(`[data-game-card="${game.leagueId}"] [data-bench-tonight]`)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 450);
            }}
            className="nd-press my-auto flex h-11 flex-none flex-col items-start justify-center border-l border-border pl-2 pr-1"
          >
            <span className="type-label text-muted-foreground">Bench</span>
            {/* Always muted (the cold read: in the ink it read as points you'd earned; a bench never counts). */}
            <b className="type-num text-num-row text-muted-foreground">{signed(b.net)}</b>
          </button>
        );
      }
      if (game.door)
        pinned = (
          <>
            <RuleCells door={game.door} name={game.name} onDoor={onDoor} />
            {pinned}
          </>
        );
    } else if (sc && me && pic?.kind === "team") {
      const mine = pic.players.find((p) => p.playerId === me.playerId);
      const best = mine?.best ?? null;
      // Best ball (l3-shape.md A13): tonight's best n, never Outlast's "2 of 3 still in".
      // (Three people for $100: all of them count, so it's only what they've made.)
      const yours = best?.all ? (best.tonight ? `${num(best.tonight)} so far tonight` : null) : best ? (best.tonight !== 0 ? `Your best ${best.of} · ${num(best.tonight)} so far` : `Your best ${best.of} count tonight`) : mine ? (mine.in ? `${mine.in} of ${mine.team.length} still in` : `All ${mine.team.length} out`) : null;
      // Sharing the place, whom with comes first (it finishes the chip's "Tied 1st").
      const fact = game.lead.fact;
      const standing = game.life ? game.life.line : (/^With /.test(fact) ? [level(fact), yours] : yours?.toLowerCase() === fact.toLowerCase() ? [fact] : [yours, fact]).filter(Boolean).join(" · ");
      kicker = lineOf(game, standing);
      // Over: how it ended, alone.
      // Whoever's still in first: at the finale two grey faces led the one who could still win it.
      people = (game.life?.state === "end" ? [] : [...(mine?.team ?? [])].sort((a, b) => Number(a.outEp != null && a.outEp !== n) - Number(b.outEp != null && b.outEp !== n))).map((f) => {
        const tonight = f.outEp === n;
        const gone = f.outEp != null && !tonight;
        if (best && !gone)
          return (
            <span key={f.name} className={best.all || f.counts || tonight || !mine?.team.some((x) => x.counts) ? "" : "opacity-60"}>
              <Person
                name={f.name}
                sc={sc}
                tone={tonight ? "out" : "rest"}
                second={
                  best.all && !tonight ? (
                    <b className={`type-num text-detail ${f.points ? "" : "text-muted-foreground"}`}>{signed(f.points)}</b>
                  ) : f.counts ? (
                    // A tick on who counts (lane 8 part 3: "+1 counts" broke over two lines and was cut).
                    <span className="flex items-center gap-1">
                      <Check className="size-3" strokeWidth={3.5} aria-hidden />
                      <b className="type-num text-detail">{signed(f.points)}</b>
                    </span>
                  ) : tonight ? (
                    <b className="text-[12px] font-bold text-live">Out</b>
                  ) : (
                    <span className="type-num text-detail text-muted-foreground">{signed(f.points)}</span>
                  )
                }
                onOpen={() => onFace(f.name)}
                label={`${f.name}, on your team, ${num(f.points)} points tonight${f.counts && !best.all ? ", counting" : ""}${tonight ? ", out tonight" : ""}. Opens their page.`}
              />
            </span>
          );
        return (
          <Person
            key={f.name}
            name={f.name}
            sc={sc}
            tone={tonight ? "out" : gone ? "gone" : "rest"}
            // Still in or out, never the season's total dressed as tonight's "+6" (lane 3, l3-shape.md §D: the door carries totals).
            second={tonight ? <b className="text-[12px] font-bold text-live">Out</b> : gone ? <span className="text-muted-foreground">Out {say.ep(f.outEp, "short")}</span> : f.slot ? <GroupTag word={`for ${f.slot.word}`} colour={f.slot.colour} /> : <span className="text-[12px] text-muted-foreground">Still in</span>}
            onOpen={() => onFace(f.name)}
            label={`${f.name}, on your team${tonight ? ", out tonight" : gone ? `, out in episode ${f.outEp}` : `, ${num(f.points)} points`}${f.slot ? `, for ${f.slot.word}` : ""}. Opens their page.`}
          />
        );
      });
      if (people.length && game.door) pinned = <RuleCells door={game.door} name={game.name} onDoor={onDoor} />;
    } else if (sc && me && pic?.kind === "picks" && pic.coop) {
      // Co-op (lane 4, A27): your answer tonight, then the couch's lives (the lead).
      const mine = pic.picks.find((p) => p.playerId === me.playerId);
      kicker = factOf(game);
      // Over (lane 7 part 5): the result alone, no tonight's answer.
      people = pic.coop.result
        ? []
        : mine?.castaway
        ? [<Person key={mine.castaway} name={mine.castaway} sc={sc} tone="rest" second={<span className="text-muted-foreground">{mine.guessed ? "Our guess" : "Your answer"}</span>} onOpen={() => onFace(mine.castaway!)} label={`${mine.castaway}, ${mine.guessed ? "our guess" : "your answer"}. Opens their page.`} />]
        : [
            <span key="none" className="flex h-11 items-center text-detail text-muted-foreground">
              {pic.coop.question ?? "Your answer"} · not answered
            </span>,
          ];
    } else if (sc && me && pic?.kind === "picks" && pic.scored) {
      // Fresh picks (lane 4, A21): your picks with their points tonight, as a lineup's starters; the lead over them.
      const mine = pic.picks.find((p) => p.playerId === me.playerId);
      kicker = lineOf(game);
      const names = mine ? [mine.castaway, mine.second, ...(mine.more ?? [])].filter((x): x is string => !!x) : [];
      people = names.length
        ? names.map((name, i) => {
            const v = mine?.points?.[i] ?? 0;
            // A game played on goals counts them.
            const g = mine?.goals?.[i];
            if (g != null) return <Person key={name} name={name} sc={sc} second={<span className={`text-detail ${g ? "font-semibold" : "text-muted-foreground"}`}>{g} {g === 1 ? "goal" : "goals"}</span>} onOpen={() => onFace(name)} label={`${name}, your pick, ${g} ${g === 1 ? "goal" : "goals"} tonight. Opens their page.`} />;
            return <Person key={name} name={name} sc={sc} second={<b className={`type-num text-detail font-normal ${v ? "" : "text-muted-foreground"}`}>{v > 0 ? `+${num(v)}` : num(v)}</b>} onOpen={() => onFace(name)} label={`${name}, your pick, ${num(v)} points tonight. Opens their page.`} />;
          })
        : [
            <span key="none" className="flex h-11 items-center text-detail text-muted-foreground">
              No picks for {say.ep(n, "short")}
            </span>,
          ];
    } else if (sc && me && pic?.kind === "picks") {
      const mine = pic.picks.find((p) => p.playerId === me.playerId);
      const best = Math.max(0, ...pic.picks.filter((p) => p.playerId !== me.playerId).map((p) => p.streak));
      const leader = game.rows.find((r) => !r.you && pic.picks.find((p) => p.playerId === r.playerId)?.streak === best);
      // The extra you still hold is yours, so the line says it, never the face it isn't about (the check: "A buyback left" under Brady).
      const held = mine && !mine.out ? (mine.save ?? mine.extra ?? null) : null;
      const base = factOf(game);
      kicker = held ? [base.split(" · ").slice(0, base.startsWith("Finale") ? 2 : 1).map(level).join(" · "), held.charAt(0).toLowerCase() + held.slice(1)].join(" · ") : game.life ? game.life.line : mine?.out ? `Run ended at ${mine.streak}${leader && best ? ` · ${leader.name.split(" ")[0]} has ${best}` : ""}` : factOf(game);
      people = mine?.castaway
        ? [
            <Person
              key={mine.castaway}
              name={mine.castaway}
              sc={sc}
              tone={mine.out ? "out" : "rest"}
              second={mine.out ? <b className="text-[12px] font-bold text-live">Out</b> : <span className="whitespace-nowrap text-muted-foreground">{mine.guessed ? "Our guess" : "Your pick"}</span>}
              onOpen={() => onFace(mine.castaway!)}
              label={`${mine.castaway}, ${mine.guessed ? "our guess" : "your pick"}${mine.out ? ", out tonight" : mine.save || mine.extra ? `, ${mine.save ?? mine.extra}` : ""}. Opens their page.`}
            />,
          ]
        : [
            // Locked with none (l4-shape.md A2): what that costs, said once.
            <span key="none" className="flex h-11 items-center text-detail text-muted-foreground">
              No pick for {say.ep(n, "short")} · counts as a miss
            </span>,
          ];
    } else {
      kicker = lineOf(game);
    }
  }
  // The finale's made call (lane 3 part 3, season-calls): the row says it while the finale plays ("Your pick to win: Linnea · still in";
  // "Your winner: …" read as Linnea having won: lane 7 part 13's cold read).
  // (Made only on the finale's eve, so it's said until the game ends; the live read's life is null while an episode airs.)
  // Season calls (W9, C34): "Your pick to win: Sharonda · you said Cristian next".
  const nextSaid = sheetOn && /^You said /.test(kicker) ? kicker.replace(/^You said (.+) goes next$/, "you said $1 next") : null;
  if (game?.call && game.life?.state !== "end" && game.life?.state !== "archived") kicker = [`Your pick to win: ${called(game.call.name)} · ${game.call.out ? "out" : "still in"}`, nextSaid ?? (game.life ? null : game.lead.fact)].filter(Boolean).join(" · ");
  return <RowFrame id={bingo ? "bingo" : calls ? "calls" : (game?.leagueId ?? "")} kicker={kicker} people={people} pinned={pinned} door={door} onDoor={onDoor} />;
}

/** A row on the shelf: a line over what's in it, sideways under a fade, and the door to the rest of it at its end. */
function RowFrame({ id, kicker, people, pinned = null, door, onDoor }: { id: string; kicker: string; people: React.ReactNode[]; pinned?: React.ReactNode; door: string; onDoor: () => void }) {
  return (
    <div data-wa-row={id} role="tabpanel" aria-label={kicker} className={`relative flex items-stretch ${people.length ? "h-[58px]" : "h-10"}`}>
      <div className="flex min-w-0 flex-1 flex-col justify-center pl-3">
        {/* A part that doesn't fit goes whole, from the end (it wraps under the line, out of sight); a word is never cut in two. */}
        <small className="flex h-[15px] min-w-0 flex-wrap items-center overflow-hidden text-detail font-medium leading-[15px] text-muted-foreground">
          {(kicker.charAt(0).toUpperCase() + kicker.slice(1)).split(" · ").map((x, i) => (
            <span key={i} className="max-w-full truncate whitespace-pre">
              {i ? ` · ${x}` : x}
            </span>
          ))}
        </small>
        {people.length > 0 && (
          <div className={`-mb-1.5 -mt-0.5 flex min-w-0 ${pinned ? "gap-1.5" : "gap-2"} overflow-x-auto pr-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`} style={pinned && people.length <= 3 ? undefined : { maskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)", WebkitMaskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)" }}>
            {people}
          </div>
        )}
      </div>
      {pinned}
      <button type="button" data-wa-door={id} aria-label={door} onClick={onDoor} className="nd-press grid w-11 flex-none place-items-center text-muted-foreground">
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/**
 * Tonight, on the shelf: your calls, what's happened at your moment (the newest first), your bingo card. A stand-in for a show's night
 * (docs/PLAN-show-night.md, branch `guests`: the guesses and the points on them), which takes its place: whatever's here is a panel's
 * worth, and its door says a number.
 */
export function TonightPanel({ calls, bingo, results, sc, stages, onStage, onCovered, onFace, onAll }: { calls: React.ReactNode; bingo: React.ReactNode; results: LiveSeen[]; sc: ScoreIt; stages: { id: string; name: string }[]; onStage: (id: string) => void; onCovered: (id: string) => void; onFace: (name: string) => void; onAll: () => void }) {
  const cell = (r: LiveSeen) => {
    if (r.covered || !r.result)
      return (
        <button key={r.id} type="button" data-wa-result={r.id} onClick={() => onCovered(r.id)} aria-label="A result, covered. Opens it." className="nd-press flex h-11 flex-none items-center gap-1.5 pr-1 text-left">
          <span aria-hidden className="held-hatch size-7 rounded-[4px]" />
          <span className="text-detail text-muted-foreground">Covered</span>
        </button>
      );
    const s = said(r, sc);
    const out = r.result.kind === "elimination";
    if (s.face) return <Person key={r.id} name={s.face} sc={sc} tone={out ? "out" : "rest"} second={<span className={`whitespace-nowrap ${out ? "font-bold text-live" : "text-muted-foreground"}`}>{out ? "Out" : s.stage}</span>} onOpen={() => onFace(s.face!)} label={`${s.line}. Opens their page.`} />;
    return (
      <button key={r.id} type="button" data-wa-result={r.id} onClick={onAll} className="nd-press flex h-11 flex-none items-center gap-1.5 pr-1 text-left">
        <span aria-hidden className="type-caption grid size-7 place-items-center rounded-[4px] text-badge text-chyron-foreground" style={{ background: sc.groups.find((g) => g.name === s.group)?.color ?? "var(--secondary)" }}>
          {(s.group ?? s.stage ?? "").slice(0, 2).toUpperCase()}
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <b className="whitespace-nowrap text-detail font-semibold">{s.group ?? s.line}</b>
          <span className="whitespace-nowrap text-badge text-muted-foreground">{s.stage}</span>
        </span>
      </button>
    );
  };
  const cells = results.length
    ? [...results].sort((a, b) => b.at - a.at).slice(0, 12).map(cell)
    : stages.map((s) => (
        <span key={s.id} className="flex h-11 flex-none items-center">
          <button type="button" data-result-slot={s.id} onClick={() => onStage(s.id)} className="nd-press relative flex h-8 items-center gap-1.5 rounded-[2px] px-2.5 text-detail font-bold text-muted-foreground outline-1 -outline-offset-1 outline-border after:absolute after:-inset-1.5">
            <Plus className="size-3.5" aria-hidden />
            {s.name}
          </button>
        </span>
      ));
  return (
    <div data-wa-tonight-panel className="[&>*+*]:border-t [&>*+*]:border-border">
      {calls}
      <RowFrame id="tonight" kicker={results.length ? `${results.length} ${results.length === 1 ? "result" : "results"}, the newest first` : stages.length ? "Nothing scored yet. Tap one when you see it" : "Nothing yet"} people={cells} door="Open everything tonight" onDoor={onAll} />
      {bingo}
    </div>
  );
}

/** The shelf over the talk: its doors, then whichever's open; one polite line says a change. */
export function YoursPanel({ chips, row, said }: { chips: React.ReactNode; row: React.ReactNode | null; said: string | null }) {
  return (
    <section data-wa-yours aria-label="Your games, tonight and who's in it" className="mx-4 flex-none overflow-hidden rounded-[4px] bg-card">
      <div>{chips}</div>
      {row}
      <p role="status" aria-live="polite" className="sr-only">
        {said}
      </p>
    </section>
  );
}

/** A result in a card's words: what happened, its face (a person) or group, who scored it. */
function said(r: LiveSeen, sc: ScoreIt) {
  const w = whatOf(r.result!, sc);
  const by = r.research ? "research" : r.mine ? (r.by.length > 1 ? `you and ${r.by.length - 1} more` : "you") : r.names.length > 1 ? `${r.names[0]} and ${r.names.length - 1} more` : (r.names[0] ?? "");
  return { face: r.result!.group ? null : (r.result!.people[0] ?? null), group: r.result!.group ?? null, by, stage: w.what, line: r.result!.group ? `${w.who} ${w.what}`.trim() : w.who };
}

/** The games a scored moment names before the rest is a count: two lines at 390. */
const MOVED_SHOWN = 4;

/**
 * A scored moment as a card in the chat at its time: the time and the stage, what happened, who scored it and each of your games it
 * moved ("LL +5"). Covered: the hatch and "A result · covered" (a tap opens Tonight at it). Research's isn't a button.
 */
export function MomentCard({ r, sc, when, moved, onTap }: { r: LiveSeen; sc: ScoreIt; when: string; moved: { id: string; name: string; plus: number }[]; onTap?: () => void }) {
  if (r.covered || !r.result)
    return (
      <li data-chat-result={r.id} data-chat-moment="covered" className="motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
        <button type="button" onClick={onTap} disabled={!onTap} className="nd-press grid min-h-[60px] w-full grid-cols-[36px_1fr_auto] items-center gap-2.5 rounded-[4px] bg-plate px-2.5 py-2 text-left">
          <span aria-hidden className="held-hatch size-9 rounded-[4px]" />
          <span className="min-w-0">
            <span className="type-num block text-[12px] text-muted-foreground">{when}</span>
            <b className="block truncate text-row font-semibold text-muted-foreground">A result · covered</b>
          </span>
          {onTap && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
        </button>
      </li>
    );
  const s = said(r, sc);
  const out = r.result.kind === "elimination";
  const group = s.group ? sc.groups.find((g) => g.name === s.group) : null;
  return (
    <li data-chat-result={r.id} data-chat-moment className="motion-safe:animate-[chat-in_.22s_cubic-bezier(.2,.8,.3,1)_both]">
      <button type="button" onClick={onTap} disabled={!onTap} className="nd-press grid min-h-[60px] w-full grid-cols-[auto_1fr_auto] items-center gap-2.5 rounded-[4px] bg-plate px-2.5 py-2 text-left">
        {s.face ? (
          <CastFace name={s.face} sc={sc} size={36} />
        ) : group ? (
          <span aria-hidden className="type-caption grid size-9 place-items-center rounded-[4px] text-[12px] text-chyron-foreground" style={{ background: group.color ?? "var(--secondary)" }}>
            {group.name.slice(0, 2).toUpperCase()}
          </span>
        ) : (
          <span aria-hidden className="w-0" />
        )}
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 type-label text-muted-foreground">
            <span className="type-num text-[12px] font-normal normal-case tracking-normal">{when}</span>
            {(out || s.stage) && <span className={`truncate ${out ? "text-live" : ""}`}>{out ? "Out" : s.stage}</span>}
          </span>
          <b className="block truncate text-row font-semibold">{s.line}</b>
          {/* With games it moved, the marks and the time carry it (lane 7 part 11: "Scored by y…" cut beside them): who scored it is a tap
              away on Tonight. They wrap to a second line, then the rest as a count. */}
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-detail text-muted-foreground">
            {!moved.length && <span className="min-w-0 flex-1 truncate">Scored by {s.by}</span>}
            {moved.slice(0, MOVED_SHOWN).map((m) => (
              <span key={m.id} data-moment-moved={m.id} className="flex flex-none items-center gap-1">
                <FoldMarkSmall id={m.id} name={m.name} />
                <b className="type-num text-[12.5px] font-normal text-good">+{num(m.plus)}</b>
              </span>
            ))}
            {moved.length > MOVED_SHOWN && <span data-moment-more>and {moved.length - MOVED_SHOWN} more</span>}
          </span>
        </span>
        {onTap && <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
      </button>
    </li>
  );
}

function FoldMarkSmall({ id, name }: { id: string; name: string }) {
  return <Tag id={id} name={name} on square />;
}

export { FoldMark };
