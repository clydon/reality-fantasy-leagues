"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { sportsApi, useAfterReveal, useCurrentCouch, useHome, useMakeLine, useMakeOptions, wizardApi, type MakePlayer, type SportStarted } from "../data";
import { toast } from "../ui/toast";
import type { FirstMove } from "@/lib/server/first-move";
import { momentOf, playMoment } from "@/lib/sports/clock";
import { keptPlays } from "@/lib/sports/final";
import type { LiveGame } from "@/lib/sports/live";
import * as MG from "@/lib/sports/make-game";
import { doneAndTells } from "@/lib/who-hears";
import { clockKey, readClock, useLiveGame, useSides } from "./live-game";

// Make a game's model (docs/PLAN-make-a-game.md step 4; docs/PLAN-create-a-game.md B5): what a game can be made of at your moment, and
// the start, for both its sheets: Make a game's own (make-game.tsx: the live view's door, the sports watch along) and Start a game's
// This game chip (couch/gallery-bold/matchup.tsx: a matchup's squares and their setups on the shared parts). Its data is the live
// engine's (lib/sports/make-game.ts), never the catalog's: B5's page spec, docs/design-round/create-a-game-b5-spec.md.

/** What's being made: the choice, before it's an ask (the line null: drawn from the data). */
export interface Draft {
  kind: MG.MakeKind;
  stat: string;
  count: number;
  how: "pick" | "draft";
  partId: string;
  line: number | null;
  of: string | null;
  /** A call's (step 5): which. */
  call?: MG.CallKind;
}

/** A square of a menu, as data: its draft, its chips (Make a game's), its title, the picture's kind, what can change in its slots. */
export type Slot = "part" | "player" | "line" | "stat";
export type Art = { k: "glyph"; name: string } | { k: "call"; call: MG.CallKind } | { k: "pool"; icon: string } | { k: "sides" } | null;
export type MakeChip = "now" | "call" | "ou" | "players" | "score";
export interface SquareData {
  id: string;
  chips: MakeChip[];
  d: Draft;
  title: string;
  art: Art;
  artLast?: boolean;
  sub?: string;
  slots: Slot[];
}

export type SideLike = { id: string; short: string; abbr?: string | null; color?: string | null; alt?: string | null; home: boolean };

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const secsOf = (c: string | null | undefined) => {
  const m = /^(\d+):(\d+)/.exec(c ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const BREAK = /^(end|halftime)\b|end of (the )?(quarter|period|half|\d)|^end /i;

/** Where the game is at your moment, for what's offered. */
export function gameAt(league: string, game: LiveGame | null, m: number): MG.GameAt & { words: string } {
  const plays = (game?.plays ?? []).filter((p) => !p.final && (playMoment(p) ?? Infinity) <= m);
  const last = plays[plays.length - 1] ?? null;
  const fam = league.split("/")[0];
  const reg = game?.sport.periods.regulation ?? 4;
  const word = game?.sport.periods.word ?? "quarter";
  // On, with no plays read yet (a feed that gives only its scoreboard): where the scoreboard says, from no play.
  const sit = game?.situation;
  if (game && game.status === "in" && !last) {
    const period = sit?.period ?? 1;
    const words = sit?.half ? "Halftime" : `${fam === "baseball" ? `Inning ${period}` : fam === "hockey" ? `${ord(period)} ${word}` : `Q${period}`}${sit?.clock ? ` ${sit.clock}` : ""}`;
    const s = secsOf(sit?.clock);
    const len = fam === "football" ? 900 : fam === "basketball" ? 720 : 1200;
    return { status: "in", period, half: null, left: s == null ? 0.5 : Math.min(1, s / len), lastPlay: null, moment: Number.isFinite(m) ? m : Date.now(), between: !!sit?.half, words };
  }
  if (!game || game.status === "pre" || !last) {
    const at = game?.startsAt ?? null;
    const words = at ? `Starts ${new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "Before the start";
    return { status: "pre", period: 1, half: null, left: 1, lastPlay: null, moment: m, between: false, words };
  }
  const over = game.final && m === Infinity;
  const between = BREAK.test(last.text) || last.kind === "end-period";
  const s = secsOf(last.clock);
  const len = fam === "football" ? 900 : fam === "basketball" ? 720 : 1200;
  const left = between ? 0 : fam === "baseball" ? (last.half === "top" ? 0.75 : 0.25) : s == null ? 0.5 : fam === "hockey" ? Math.max(0, 1 - s / len) : Math.min(1, s / len);
  const halfway = reg % 2 === 0 && last.period === reg / 2 && between;
  const words =
    fam === "baseball"
      ? `${last.half === "bottom" ? "Bottom" : "Top"} ${ord(last.period)}`
      : halfway
        ? "Halftime"
        : between
          ? `End of the ${ord(last.period)}`
          : `${fam === "hockey" ? `${ord(last.period)} ${word}` : `Q${last.period}`}${last.clock ? ` ${last.clock}` : ""}`;
  // The next drive counts from the last play the server keeps (final.ts keptPlays): never a stoppage it leaves out (an official
  // timeout, the two-minute warning, a quarter's end), or a call made during one never opened (round 19; window.ts falls back too).
  const anchor = keptPlays(plays).at(-1)?.id ?? last.id;
  const next = fam === "football" ? MG.nextDrive(plays, (game.teams ?? []).map((t) => ({ id: t.id, short: t.name.split(" ").slice(-1)[0] ?? t.name }))) : null;
  return { status: over ? "post" : "in", period: last.period, half: last.half, left, lastPlay: anchor, next, moment: Number.isFinite(m) ? m : Date.now(), between, words: over ? "Final" : words };
}

/**
 * A matchup's Make a game, at your moment: the game, its sides, the parts still to start, the calls, the players with their averages,
 * the squares a menu draws, the ask a draft makes, and the start. `d` is the draft being set (its line worked out when it isn't set).
 */
export function useMakeModel(league: string, event: string, d: Draft | null) {
  const game = useLiveGame(league, event);
  const sides = useSides(league, game) as SideLike[];
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const refresh = useAfterReveal();
  // A tick, so a part that starts while the sheet's open moves on (path 6).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(t);
  }, []);
  // Your moment: the live view's clock kept on this phone (behind live, synced), else now.
  const clock = useMemo(() => readClock(clockKey(league, event)), [league, event]);
  const behind = clock?.mode === "synced";
  const m = behind ? momentOf(clock, now) : now;
  const at = gameAt(league, game, m);
  const { choices, def } = MG.partChoices(league, at);
  // Step 5's calls at your moment (only while it's on): the sides away first, the score as it stands for you.
  const ordered = [...sides].sort((a, b) => Number(a.home) - Number(b.home));
  const calls = MG.callChoices(league, at, ordered, game && at.status === "in" ? (game.stateAt(m).score as Record<string, number>) : {});
  const callOf = (x: Draft | null) => (x?.kind === "call" ? (calls.find((c) => c.id === x.call) ?? null) : null);
  const optsQ = useMakeOptions(league, sides.map((s) => s.id), couch?.id ?? null);
  const opts = optsQ.data;
  // The players are in (or couldn't be read): a menu draws its player squares only then, never a square that moves in late.
  const ready = !!game && sides.length > 0 && (optsQ.isFetched || optsQ.isError);
  const players = opts?.players ?? [];
  const midGame = at.status !== "pre";
  const quick = MG.quickOf(league);
  const amounts = MG.amountsOf(league);
  const live = (keys: string[]) => keys.every((k) => MG.liveStat(league, k));
  const pick = (id: string) => choices.find((c) => c.id === id) ?? choices.find((c) => c.id === def) ?? choices[0];

  // The chosen part started while the sheet was open: the default by now instead (pick's fallback), and the line says so (path 6).
  const missing = d && d.kind !== "call" && !choices.some((c) => c.id === d.partId) ? d.partId : null;
  const moved = missing ? `${missing === "h2" ? "The 2nd half" : "That part"} has started: ${choices.find((c) => c.id === def)?.the ?? "the rest of the game"} instead` : null;

  // A player's number: a leader so far at your moment, else the best average at the stat's positions, else the roster's first there.
  const lines: Record<string, Record<string, number>> = game && at.status !== "pre" ? (game.stateAt(m).lines as Record<string, Record<string, number>>) : {};
  const leaderOf = (stat: string): MakePlayer | null => {
    const a = amounts.find((x) => x.key === stat);
    const pos = new Set(a?.positions ?? []);
    const so = Object.entries(lines)
      .map(([id, l]) => [id, l[stat] ?? 0] as const)
      .sort((x, y) => y[1] - x[1]);
    for (const [id, v] of so) {
      if (v <= 0) break;
      const p = players.find((x) => x.id.endsWith(`:${id}`));
      if (p) return p;
    }
    const at2 = players.filter((p) => pos.has(p.position ?? "") && p.injury !== "O");
    return [...at2].sort((x, y) => (y.avg[stat] ?? -1) - (x.avg[stat] ?? -1))[0] ?? players[0] ?? null;
  };
  const playerOf = (id: string | null) => (id ? (players.find((p) => p.id === id) ?? null) : null);

  // The draft's line, worked out when it isn't set: the game's line (or its usual points) over the part; a player's average over it.
  const chosen = d ? pick(d.partId) : null;
  const ofP = d?.kind === "ou" && d.stat !== "score" ? playerOf(d.of) : null;
  // Asked whenever a player's line is set: their season average when the kept finals don't know it, and their last games (B5).
  const fetched = useMakeLine(ofP ? league : null, ofP?.id ?? null, d?.stat ?? null).data;
  const autoLine = (x: Draft, c = pick(x.partId), p = playerOf(x.of), perFetched?: number | null): number => {
    const share = MG.shareOf(league, c, at);
    if (x.stat === "score") {
      const total = game?.lineAtStart?.overUnder ?? game?.line?.overUnder ?? MG.pointsPerGame(league) ?? 0;
      return MG.lineOver(total, share);
    }
    return MG.lineOver(p?.avg[x.stat] ?? perFetched ?? 0, share);
  };
  const lineNow = d ? (d.line ?? autoLine(d, chosen ?? undefined, ofP, fetched?.perGame ?? null)) : 0;

  const words = (c: MG.PartChoice): MG.PartWords => ({ label: c.label, in: c.in, the: c.the, closes: c.closes });
  const askOf = (x: Draft): MG.MakeAsk => {
    const k = callOf(x);
    if (x.kind === "call" && k) return { kind: "call", stat: "", call: k.id, part: k.part, words: k.words, ...(k.points ? { points: k.points } : {}), ...(k.ofName ? { ofName: k.ofName } : {}) };
    const c = pick(x.partId);
    const p = playerOf(x.of);
    return {
      kind: x.kind,
      stat: x.stat,
      ...(x.kind === "pool" ? { count: x.count, how: x.how } : {}),
      ...(x.kind === "ou" ? { line: x === d ? lineNow : (x.line ?? autoLine(x, c, p)), of: x.stat === "score" ? null : x.of, ofName: p?.short ?? null } : {}),
      part: c.part,
      words: words(c),
    };
  };

  // ---- the menu's squares ----
  const firstQuick = quick.find((c) => !midGame || live(Object.keys(c.points))) ?? quick[0];
  const leadAmount = amounts[0];
  const leader = leadAmount ? leaderOf(leadAmount.key) : null;
  const base = (kind: MG.MakeKind, stat: string, more: Partial<Draft> = {}): Draft => ({ kind, stat, count: 1, how: "pick", partId: def, line: null, of: null, ...more });
  const squares: SquareData[] = [];
  const againAsk = opts?.again?.make;
  if (againAsk && (againAsk.kind !== "pool" || !midGame || live(Object.keys(MG.countedOf(league, againAsk.stat)?.points ?? {})))) {
    const c = MG.countedOf(league, againAsk.stat);
    squares.push({
      id: "again",
      chips: ["now"],
      d: base(againAsk.kind, againAsk.stat, { count: againAsk.count ?? 1, how: againAsk.how ?? "pick" }),
      title: `Again: ${(c?.label ?? MG.pluralOf(league, againAsk.stat)).toLowerCase()} ${againAsk.kind === "pool" ? (againAsk.how === "draft" ? "draft" : "pool") : againAsk.kind === "ou" ? "over/under" : againAsk.kind === "winner" ? "winner" : "most"}`,
      art: { k: "glyph", name: c?.icon ?? "stat" },
      sub: `Made ${new Date(opts!.again!.at).toLocaleDateString("en-US", { weekday: "long" })}`,
      slots: ["part"],
    });
  }
  // Calls (step 5): one question everyone answers in the chat; the first leads For now while the game's on.
  calls.forEach((k, i) => squares.push({ id: `call-${k.id}`, chips: i === 0 ? ["now", "call"] : ["call"], d: base("call", "", { call: k.id, partId: `call-${k.id}` }), title: k.title, art: { k: "call", call: k.id }, slots: [] }));
  if (firstQuick) squares.push({ id: `pool-${firstQuick.id}`, chips: ["now", "players"], d: base("pool", firstQuick.id), title: `${firstQuick.label} pool`, art: { k: "pool", icon: firstQuick.icon }, slots: ["stat", "part"] });
  squares.push({ id: "ou-score", chips: ["now", "ou"], d: base("ou", "score"), title: `${MG.scoreWord(league).replace(/^./, (x) => x.toUpperCase())}, over/under`, art: { k: "glyph", name: "ou" }, artLast: true, slots: ["line", "part"] });
  if (sides.length === 2) squares.push({ id: "winner", chips: ["now", "score"], d: base("winner", "score"), title: `Who wins ${pick(def).the}`, art: { k: "sides" }, slots: ["part"] });
  if (leadAmount && leader) squares.push({ id: `ou-${leadAmount.key}`, chips: ["now", "ou"], d: base("ou", leadAmount.key, { of: leader.id }), title: `${leader.short}'s ${leadAmount.plural}`, art: null, slots: ["player", "line", "part"] });
  if (leadAmount) squares.push({ id: `most-${leadAmount.key}`, chips: ["now", "players"], d: base("most", leadAmount.key), title: `Most ${leadAmount.plural}`, art: { k: "glyph", name: "most" }, slots: ["stat", "part"] });
  // Each chip's own: every pool stat, every player's number, every part's winner.
  for (const c of quick.slice(1)) if (!midGame || live(Object.keys(c.points))) squares.push({ id: `pool-${c.id}`, chips: ["players"], d: base("pool", c.id), title: `${c.label} pool`, art: { k: "pool", icon: c.icon }, slots: ["stat", "part"] });
  for (const a of amounts.slice(1)) {
    const p = leaderOf(a.key);
    if (p) squares.push({ id: `ou-${a.key}`, chips: ["ou"], d: base("ou", a.key, { of: p.id }), title: `${p.short}'s ${a.plural}`, art: null, slots: ["player", "line", "part"] });
    squares.push({ id: `most-${a.key}`, chips: ["players"], d: base("most", a.key), title: `Most ${a.plural}`, art: { k: "glyph", name: "most" }, slots: ["stat", "part"] });
  }
  if (sides.length === 2) for (const c of choices) if (c.id !== def) squares.push({ id: `winner-${c.id}`, chips: ["score"], d: base("winner", "score", { partId: c.id }), title: `Who wins ${c.the}`, art: { k: "sides" }, slots: ["part"] });

  // ---- start ----
  // One start at a time: a second tap while one is on its way would make a second game (the Games tab's tile has the same guard since
  // five taps made five Pick'ems, 2026-12-03; state alone can miss a tap that lands before the button redraws as busy).
  const [busy, setBusy] = useState(false);
  const going = useRef(false);
  /** Make it: they're told after the 10-second Undo (a call goes in the chat). `onMade` gets the game made; `onUndone` its Undo. */
  async function start(x: Draft, o: { onMade: (r: SportStarted, ask: MG.MakeAsk) => void; onUndone?: () => void; another?: boolean; /** The maker's own pick, made with it. */ first?: FirstMove | null }) {
    if (busy || going.current) return;
    if (!couch) return toast.quiet("Start or join a couch first: a game is played on one");
    const homeSide = sides.find((s) => s.home) ?? sides[1] ?? sides[0];
    if (!homeSide) return;
    const ask = askOf(x);
    going.current = true;
    setBusy(true);
    try {
      const r = await sportsApi.start(couch.id, { game: "make", tell: true, league, team: homeSide.id, games: [event], only: true, make: ask, ...(o.first ? { first: o.first } : {}), ...(behind ? { at: Math.round(m) } : {}), ...(o.another ? { another: true } : {}) });
      // Shown at once, everything else read again behind it: awaited, Start it said "Starting…" and Undo looked dead for as long as the
      // slowest read on the page took (home alone took 6 to 9 seconds on production, 2026-12-03).
      void refresh();
      o.onMade(r, ask);
      // BACKLOG 344: the couch has this game already (never a call): nothing made, it's the one shown; a second is one tap.
      if (r.already) {
        toast(`${r.name} is on your couch already`, { label: "Start another", undo: () => void start(x, { ...o, another: true }) });
        return;
      }
      // A call goes in the chat (it tells nobody by push: BACKLOG 308); any other game, whoever it tells hears.
      toast(x.kind === "call" ? `Made. In the chat in ${Math.round((r.holdMs ?? 10_000) / 1000)} seconds` : doneAndTells("Made", r.tells ?? [], r.holdMs ?? 10_000), {
        ms: r.holdMs,
        undo: () => {
          wizardApi.undo(r.seasonId, couch.id, r.leagueId).then(
            () => {
              o.onUndone?.();
              toast(`Not made${r.told && x.kind !== "call" ? ": nobody was told" : ""}`);
              void refresh();
            },
            (e: Error) => toast.quiet(e.message)
          );
        },
      });
    } catch (e) {
      const msg = (e as Error).message;
      toast.quiet(/fetch|network|failed/i.test(msg) ? "Didn't start. Try again." : msg);
    } finally {
      going.current = false;
      setBusy(false);
    }
  }

  return { ready, now, game, sides, ordered, couch, behind, m, at, choices, def, calls, callOf, players, midGame, quick, amounts, live, pick, missing, moved, leaderOf, playerOf, chosen, ofP, fetched, autoLine, lineNow, askOf, squares, start, busy };
}
export type MakeModel = ReturnType<typeof useMakeModel>;
