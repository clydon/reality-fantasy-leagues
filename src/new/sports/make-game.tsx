"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, ChevronRight, Minus, Plus, Search } from "lucide-react";
import {
  answersApi,
  draftAct,
  sportsApi,
  useAfterReveal,
  useCurrentCouch,
  useGameQuestions,
  useHome,
  useMakeLine,
  useMakeOptions,
  useSeasonDraft,
  wizardApi,
  type MakePlayer,
  type SportStarted,
} from "../data";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { momentOf, playMoment } from "@/lib/sports/clock";
import { keptPlays } from "@/lib/sports/final";
import type { LiveGame } from "@/lib/sports/live";
import * as MG from "@/lib/sports/make-game";
import { clockKey, readClock, useLiveGame, useSides } from "./live-view";
import { Glyph } from "./make-glyphs";
import { makeOpen, openMakeGame, subscribeMake, type MakeTarget } from "./make-open";
import { openSports } from "./sheets";
import { SportPick } from "../stats/sport-pick";
import { CallFace } from "./call-card";

// Make a game on the game you're watching (docs/PLAN-make-a-game.md step 4; the design: docs/design-round/make-a-game-journey.md,
// rounds 1 to 7). One sheet, three doors (a game's sheet, the live view's game button, the Games tab's On now), opened at your
// moment: behind live, your clock's (the live view's, kept on this phone), so only the parts still to start on your screen are
// offered, and your start, picks and calls carry that moment (step 1b). The menu is squares drawn as the answer you'll give, what
// can change in a slot (▾); a square opens its setup (controls, the sentence one line above Start); Start makes it (make-game.ts
// builds the spec on the server from the choice), the couch hears after the 10-second Undo, and your pick or your call opens here.


/** The sheet, mounted once beside the sports sheets. */
export function MakeGameSheet() {
  const { t, n } = useSyncExternalStore(subscribeMake, makeOpen, makeOpen);
  if (!t) return null;
  return <MakeGame key={`${t.league}:${t.event}:${n}`} target={t} onClose={() => openMakeGame(null)} />;
}

type Chip = "now" | "call" | "ou" | "players" | "score";
const CHIPS: { id: Chip; label: string }[] = [
  { id: "now", label: "For now" },
  { id: "call", label: "Call it" },
  { id: "ou", label: "Over/under" },
  { id: "players", label: "Players" },
  { id: "score", label: "The score" },
];

/** What's being made: the choice, before it's an ask (the line null: drawn from the data). */
interface Draft {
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

type View = "menu" | "setup" | "stats" | "player" | "started";

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const secsOf = (c: string | null | undefined) => {
  const m = /^(\d+):(\d+)/.exec(c ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const BREAK = /^(end|halftime)\b|end of (the )?(quarter|period|half|\d)|^end /i;

/** Where the game is at your moment, for what's offered. */
function gameAt(league: string, game: LiveGame | null, m: number): MG.GameAt & { words: string } {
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
  return { status: over ? "post" : "in", period: last.period, half: last.half, left, lastPlay: anchor, moment: Number.isFinite(m) ? m : Date.now(), between, words: over ? "Final" : words };
}

function MakeGame({ target, onClose }: { target: MakeTarget; onClose: () => void }) {
  const { league, event } = target;
  const game = useLiveGame(league, event);
  const sides = useSides(league, game);
  const home = useHome().data;
  const couch = useCurrentCouch(home);
  const refresh = useAfterReveal();
  const nav = useNav();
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
  const opts = useMakeOptions(league, sides.map((s) => s.id), couch?.id ?? null).data;
  const players = opts?.players ?? [];
  const midGame = at.status !== "pre";

  const [chip, setChip] = useState<Chip>("now");
  const [view, setView] = useState<View>("menu");
  const [d, setD] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ r: SportStarted; d: Draft; ask: MG.MakeAsk } | null>(null);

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
  const fetched = useMakeLine(ofP && ofP.avg[d!.stat] == null ? league : null, ofP?.id ?? null, d?.stat ?? null).data;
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
  type Square = MenuSquare & { chips: Chip[] };
  const squares: Square[] = [];
  const againAsk = opts?.again?.make;
  if (againAsk && (againAsk.kind !== "pool" || !midGame || live(Object.keys(MG.countedOf(league, againAsk.stat)?.points ?? {})))) {
    const c = MG.countedOf(league, againAsk.stat);
    squares.push({
      id: "again",
      chips: ["now"],
      d: base(againAsk.kind, againAsk.stat, { count: againAsk.count ?? 1, how: againAsk.how ?? "pick" }),
      title: `Again: ${(c?.label ?? MG.pluralOf(league, againAsk.stat)).toLowerCase()} ${againAsk.kind === "pool" ? (againAsk.how === "draft" ? "draft" : "pool") : againAsk.kind === "ou" ? "over/under" : againAsk.kind === "winner" ? "winner" : "most"}`,
      art: <Glyph name={c?.icon ?? "stat"} className="size-9" />,
      sub: `Made ${new Date(opts!.again!.at).toLocaleDateString("en-US", { weekday: "long" })}`,
      slots: ["part"],
    });
  }
  // Calls (step 5): one question everyone answers in the chat; the first leads For now while the game's on.
  calls.forEach((k, i) => squares.push({ id: `call-${k.id}`, chips: i === 0 ? ["now", "call"] : ["call"], d: base("call", "", { call: k.id, partId: `call-${k.id}` }), title: k.title, art: <CallArt kind={k.id} sides={ordered} />, slots: [] }));
  if (firstQuick) squares.push({ id: `pool-${firstQuick.id}`, chips: ["now", "players"], d: base("pool", firstQuick.id), title: `${firstQuick.label} pool`, art: <PoolArt icon={firstQuick.icon} />, slots: ["stat", "part"] });
  squares.push({ id: "ou-score", chips: ["now", "ou"], d: base("ou", "score"), title: `${MG.scoreWord(league).replace(/^./, (x) => x.toUpperCase())}, over/under`, art: <Glyph name="ou" className="size-9" />, artLast: true, slots: ["line", "part"] });
  if (sides.length === 2) squares.push({ id: "winner", chips: ["now", "score"], d: base("winner", "score"), title: `Who wins ${pick(def).the}`, art: <TwoSides sides={sides} />, slots: ["part"] });
  if (leadAmount && leader) squares.push({ id: `ou-${leadAmount.key}`, chips: ["now", "ou"], d: base("ou", leadAmount.key, { of: leader.id }), title: `${leader.short}'s ${leadAmount.plural}`, art: null, slots: ["player", "line", "part"] });
  if (leadAmount) squares.push({ id: `most-${leadAmount.key}`, chips: ["now", "players"], d: base("most", leadAmount.key), title: `Most ${leadAmount.plural}`, art: <Glyph name="most" className="size-9" />, slots: ["stat", "part"] });
  // Each chip's own: every pool stat, every player's number, every part's winner.
  for (const c of quick.slice(1)) if (!midGame || live(Object.keys(c.points))) squares.push({ id: `pool-${c.id}`, chips: ["players"], d: base("pool", c.id), title: `${c.label} pool`, art: <PoolArt icon={c.icon} />, slots: ["stat", "part"] });
  for (const a of amounts.slice(1)) {
    const p = leaderOf(a.key);
    if (p) squares.push({ id: `ou-${a.key}`, chips: ["ou"], d: base("ou", a.key, { of: p.id }), title: `${p.short}'s ${a.plural}`, art: null, slots: ["player", "line", "part"] });
    squares.push({ id: `most-${a.key}`, chips: ["players"], d: base("most", a.key), title: `Most ${a.plural}`, art: <Glyph name="most" className="size-9" />, slots: ["stat", "part"] });
  }
  if (sides.length === 2) for (const c of choices) if (c.id !== def) squares.push({ id: `winner-${c.id}`, chips: ["score"], d: base("winner", "score", { partId: c.id }), title: `Who wins ${c.the}`, art: <TwoSides sides={sides} />, slots: ["part"] });
  // For now is four: what can be compared at a glance between plays (BACKLOG 348 d); each chip holds the rest.
  const shown = squares.filter((s) => s.chips.includes(chip)).slice(0, chip === "now" ? 4 : 12);

  const open = (x: Draft, next: View = "setup") => {
    setD(x);
    setView(next);
  };

  // ---- start ----
  // One start at a time: a second tap while one is on its way would make a second game (the Games tab's tile has the same guard since
  // five taps made five Pick'ems, 2026-12-03; state alone can miss a tap that lands before the button redraws as busy).
  const going = useRef(false);
  async function start() {
    if (!d || busy || going.current) return;
    if (!couch) return toast.quiet("Start or join a couch first: a game is played on one");
    const home = sides.find((s) => s.home) ?? sides[1] ?? sides[0];
    if (!home) return;
    const ask = askOf(d);
    going.current = true;
    setBusy(true);
    try {
      const r = await sportsApi.start(couch.id, { game: "make", tell: true, league, team: home.id, games: [event], only: true, make: ask, ...(behind ? { at: Math.round(m) } : {}) });
      // Shown at once, everything else read again behind it: awaited, Start it said "Starting…" and Undo looked dead for as long as the
      // slowest read on the page took (home alone took 6 to 9 seconds on production, 2026-12-03).
      void refresh();
      setMade({ r, d, ask });
      setView("started");
      // A call goes in the chat (it tells nobody by push: BACKLOG 308); any other game, the couch hears.
      toast(`Made · ${d.kind === "call" ? "in the chat" : "the couch hears"} in ${Math.round((r.holdMs ?? 10_000) / 1000)} s`, {
        ms: r.holdMs,
        undo: () => {
          wizardApi.undo(r.seasonId, couch.id, r.leagueId).then(
            () => {
              setMade(null);
              setView("setup");
              toast(`Not made${r.told && d.kind !== "call" ? ": nobody was told" : ""}`);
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

  const away = sides.find((s) => !s.home) ?? sides[0];
  const homeSide = sides.find((s) => s.home) ?? sides[1];
  const matchup = away && homeSide ? `${away.short} at ${homeSide.short}` : "This game";
  const backTo = view === "stats" || view === "player" ? "setup" : view === "setup" ? "menu" : null;

  const said = d ? MG.makeWords(league, askOf(d)) : null;
  const titleOf = (x: Draft) =>
    x.kind === "call"
      ? "Call it"
      : x.kind === "pool" ? `${MG.countedOf(league, x.stat)?.label ?? "Stat"} ${x.how === "draft" ? "draft" : "pool"}` : x.kind === "ou" ? "Over/under" : x.kind === "winner" ? "Who wins" : `Most ${MG.pluralOf(league, x.stat)}`;

  return (
    <Sheet
      open
      tall
      onOpenChange={(o) => !o && onClose()}
      title={view === "started" && made ? (made.d.kind === "pool" ? (made.d.how === "draft" ? "The draft" : "Your pick") : "Your call") : view === "setup" && d ? titleOf(d) : view === "stats" ? "What counts" : view === "player" ? "Whose number" : "Make a game"}
      subtitle={
        <span data-make-sub className="flex items-center gap-1.5">
          {sides.length === 2 && <TeamCodes sides={sides} />}
          <span className="truncate">
            {matchup} · {at.words}
            {behind ? " on your clock" : ""}
          </span>
        </span>
      }
      back={backTo ? { label: "Back", onClick: () => setView(backTo) } : undefined}
      foot={
        view === "setup" && d ? (
          <div data-make-foot data-toast-floor className="flex flex-col gap-2">
            <p data-make-said aria-live="polite" className={`${d.kind === "call" && !moved ? "hidden" : "min-h-[60px]"} text-[14px] leading-snug text-muted-foreground`}>
              {moved && <b className="block font-semibold text-chyron-line">{moved}</b>}
              {d.kind !== "call" && (
                <>
                  {`${said?.sentence ?? ""} ${hintOf(league, d, chosen)}`}
                  <span className="block">
                    {said?.closes} · {said?.how}
                  </span>
                </>
              )}
            </p>
            <button type="button" data-make-start disabled={busy || at.status === "post" || (d.kind === "call" && !callOf(d))} onClick={start} className="nd-press type-caption h-14 w-full rounded-[4px] bg-chyron text-[24px] text-chyron-foreground disabled:opacity-60">
              {busy ? "Starting…" : "Start it"}
            </button>
          </div>
        ) : undefined
      }
    >
      <div data-make-game={event} data-make-view={view} className="flex min-h-full flex-col pb-2">
        {at.status === "post" ? (
          <p className="text-[15px] text-muted-foreground">This game is over: nothing left to make a game on.</p>
        ) : view === "menu" ? (
          <Menu chip={chip} setChip={setChip} squares={shown} onOpen={(s, slot) => open(s.d, slot === "player" ? "player" : "setup")} slotText={(s, slot) => slotText(s.d, slot)} tile={(s, slot) => tileOf(s.d, slot)} loading={!game} />
        ) : view === "setup" && d && d.kind === "call" ? (
          <CallSetup league={league} call={callOf(d)} sides={ordered} when={at.words} />
        ) : view === "setup" && d ? (
          <Setup league={league} d={d} setD={(x) => setD(missing ? { ...x, partId: x.partId === missing ? def : x.partId } : x)} choices={choices} at={at} lineNow={lineNow} player={ofP} players={players} midGame={midGame} sides={sides} onStats={() => setView("stats")} onPlayer={() => setView("player")} />
        ) : view === "stats" && d ? (
          <StatsList league={league} d={d} midGame={midGame} onPick={(stat) => (setD({ ...d, stat, line: null }), setView("setup"))} />
        ) : view === "player" && d ? (
          <PlayerList league={league} stat={d.stat} players={players} chosen={d.of} onPick={(id) => (setD({ ...d, of: id, line: null }), setView("setup"))} />
        ) : view === "started" && made ? (
          <After league={league} made={made} couchId={couch?.id ?? null} players={players} sides={sides} at={behind ? Math.round(m) : undefined} when={at.words} onRoom={() => {
            // To the draft room as a page: every sheet down with the push, in the same tap (sheet-history.ts takes their entries).
            nav.push(paths.showPage(made.r.seasonId, "draft"));
            onClose();
            openSports(null);
          }} onDone={onClose} />
        ) : null}
      </div>
    </Sheet>
  );

  /** A slot drawn in the square's picture: the stat as its pictogram and short name, the line as its number, the player as their face. */
  function tileOf(x: Draft, slot: Slot): React.ReactNode {
    if (slot === "line") return <span className="type-caption text-[30px] leading-none tabular-nums">{x.line ?? autoLine(x)}</span>;
    if (slot === "player") {
      const p = playerOf(x.of);
      return <span className="grid size-10 place-items-center rounded-full bg-background text-[14px] font-bold">{initials(p?.name ?? "?")}</span>;
    }
    const counted = x.kind === "pool" ? MG.countedOf(league, x.stat) : null;
    const key = counted ? Object.keys(counted.points)[0] : x.stat;
    const short = counted?.id === "td" ? "TD" : (game?.sport.stat(key)?.short ?? key);
    return (
      <span className="flex items-center gap-1.5">
        {counted && <Glyph name={counted.icon} className="size-6" />}
        <span className="type-caption text-[24px] leading-none">{short}</span>
      </span>
    );
  }

  function slotText(x: Draft, slot: "part" | "player" | "line" | "stat"): string {
    if (slot === "part") return pick(x.partId).label;
    if (slot === "player") return playerOf(x.of)?.short ?? "Someone";
    if (slot === "line") return String(x.line ?? autoLine(x));
    return x.kind === "pool" ? (MG.countedOf(league, x.stat)?.label ?? x.stat) : MG.pluralOf(league, x.stat).replace(/^./, (c) => c.toUpperCase());
  }
}

/** How often the chosen thing comes, over the part ("About 2.4 touchdowns a half"). */
function hintOf(league: string, d: Draft, c: MG.PartChoice | null): string {
  if (d.kind !== "pool" || !c) return "";
  const counted = MG.countedOf(league, d.stat);
  if (!counted) return "";
  const per = MG.countedPerGame(league, counted);
  const share = c.part ? (c.lit[1] - c.lit[0] + 1) / Math.max(1, c.lit[1]) : 1;
  const n = per * (c.part ? share : 1);
  if (!(n > 0)) return "";
  const noun = MG.pluralOf(league, Object.keys(counted.points)[0]);
  const word = counted.id === "td" ? "touchdowns" : noun;
  return `About ${n >= 10 ? Math.round(n) : n.toFixed(1)} ${word} ${c.part ? `in ${c.the}` : "a game"}.`;
}

// ---------------------------------------------------------------------------------------------------------------------------
// The menu.

function Menu({
  chip,
  setChip,
  squares,
  onOpen,
  slotText,
  tile,
  loading,
}: {
  chip: Chip;
  setChip: (c: Chip) => void;
  squares: MenuSquare[];
  onOpen: (s: { d: Draft }, slot?: Slot) => void;
  slotText: (s: { d: Draft }, slot: Slot) => string;
  tile: (s: { d: Draft }, slot: Slot) => React.ReactNode;
  loading: boolean;
}) {
  return (
    <>
      <div role="tablist" aria-label="Kinds of game" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {CHIPS.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={chip === c.id} data-make-chip={c.id} onClick={() => setChip(c.id)} className={`nd-press h-11 flex-none rounded-full px-4 text-[15px] font-semibold ${chip === c.id ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}>
            {c.label}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[152px] animate-pulse rounded-[12px] bg-secondary" />
          ))}
        </div>
      ) : (
        <ul data-make-squares className="mt-3 grid grid-cols-2 gap-2.5">
          {squares.map((s) => {
            // What can change is drawn in the picture as a raised tile with its chevron (the stat, the line, the player); the part
            // is the foot's. What can't (the two teams) stays plain.
            const tiles = s.slots.filter((x) => x !== "part");
            const slotBtn = (slot: Slot) => (
              <button
                key={slot}
                type="button"
                data-make-slot={slot}
                aria-label={`${slotLabel(slot)}: ${slotText(s, slot)}. Change`}
                onClick={() => onOpen(s, slot)}
                className="nd-press relative z-10 inline-flex h-[60px] min-w-0 items-center gap-1 rounded-[8px] bg-foreground/[.08] pl-2.5 pr-1.5 text-foreground"
              >
                {tile(s, slot)}
                <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            );
            const art = s.art ? (
              <span key="art" aria-hidden className="pointer-events-none flex items-center text-foreground">
                {s.art}
              </span>
            ) : null;
            return (
              <li key={s.id} data-make-square={s.id} className={`relative flex min-h-[152px] flex-col rounded-[12px] bg-secondary p-3 ${s.id === "again" ? "outline-2 -outline-offset-2 outline-foreground/80" : ""}`}>
                {/* The square is the button; its slots sit above it, each opening the setup with that choice. */}
                <button type="button" aria-label={`${s.title}: set it up`} onClick={() => onOpen(s)} className="absolute inset-0 rounded-[12px] focus-visible:outline-2 focus-visible:outline-foreground" />
                <div className="flex min-h-[60px] items-center gap-2">{s.artLast ? [...tiles.map(slotBtn), art] : [art, ...tiles.map(slotBtn)]}</div>
                <b className="pointer-events-none mt-2.5 text-[17px] font-bold leading-tight">{s.title}</b>
                {s.sub && <span className="pointer-events-none mt-1 text-[13px] leading-snug text-muted-foreground">{s.sub}</span>}
                {s.slots.includes("part") && (
                  <span className="mt-auto pt-2.5">
                    <button
                      type="button"
                      data-make-slot="part"
                      aria-label={`When: ${slotText(s, "part")}. Change`}
                      onClick={() => onOpen(s, "part")}
                      className="nd-press relative z-10 inline-flex h-9 max-w-full items-center gap-0.5 rounded-[6px] bg-foreground/[.08] px-2.5 text-[14px] font-bold"
                    >
                      <span className="truncate">{slotText(s, "part")}</span>
                      <ChevronDown className="size-3.5 flex-none text-muted-foreground" aria-hidden />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {/* Said once, quietly, under the squares: the ▾ itself is the cue (the line above the grid read as instructions, 348 d). */}
      {!loading && chip !== "call" && squares.some((s) => s.slots.length) && (
        <p data-make-hint className="mt-4 flex items-center justify-center gap-1 text-[13px] text-muted-foreground">
          Change anything with a <ChevronDown className="size-3.5" aria-label="▾" />
        </p>
      )}
      {!loading && chip === "call" && <p data-make-hint className="mt-4 text-center text-[13px] text-muted-foreground">One question on what happens next: everyone answers it in a tap.</p>}
    </>
  );
}
const slotLabel = (s: string) => (s === "part" ? "When" : s === "player" ? "Whose" : s === "line" ? "The line" : "What counts");
type Slot = "part" | "player" | "line" | "stat";
/** A square of the menu: drawn as the answer you'll give, what can change in its slots. */
interface MenuSquare {
  id: string;
  d: Draft;
  title: string;
  art: React.ReactNode;
  /** The picture after the slots' tiles (an over/under's number, then its arrows). */
  artLast?: boolean;
  sub?: string;
  slots: Slot[];
}

function PoolArt({ icon }: { icon: string }) {
  return (
    <span className="relative inline-flex">
      <span className="grid size-12 place-items-center rounded-full bg-foreground/[.08]">
        <Glyph name="person" className="size-7 translate-y-0.5" />
      </span>
      <span className="absolute -bottom-1 -right-1.5 grid size-6 place-items-center rounded-full bg-foreground text-background ring-2 ring-secondary">
        <Glyph name={icon} className="size-4" />
      </span>
    </span>
  );
}

type SideLike = { id: string; short: string; abbr?: string | null; color?: string | null; home: boolean };
function TeamCodes({ sides }: { sides: SideLike[] }) {
  return (
    <span className="inline-flex flex-none gap-1">
      {sides.map((s) => (
        <span key={s.id} className="grid h-5 min-w-7 place-items-center rounded-[3px] px-1 text-[10px] font-extrabold text-white" style={{ background: s.color ? `#${s.color.replace(/^#/, "")}` : "#333" }}>
          {s.abbr ?? s.short.slice(0, 3).toUpperCase()}
        </span>
      ))}
    </span>
  );
}
function TwoSides({ sides }: { sides: SideLike[] }) {
  return (
    <span className="inline-flex items-center gap-2">
      <TeamBadge s={sides[0]} />
      <span className="type-caption text-[20px] text-muted-foreground">or</span>
      <TeamBadge s={sides[1]} />
    </span>
  );
}
function TeamBadge({ s }: { s: SideLike }) {
  return (
    <span className="type-caption grid h-11 min-w-11 place-items-center rounded-[4px] px-1.5 text-[16px] text-white" style={{ background: s.color ? `#${s.color.replace(/^#/, "")}` : "#333" }}>
      {s.abbr ?? s.short.slice(0, 3).toUpperCase()}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------
// The setup: controls, not a sentence (round 3).

function Label({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-5 mb-2 text-[13px] font-extrabold uppercase tracking-[.08em] text-muted-foreground first:mt-1">{children}</h3>;
}

function Setup({
  league,
  d,
  setD,
  choices,
  at,
  lineNow,
  player,
  players,
  midGame,
  sides,
  onStats,
  onPlayer,
}: {
  league: string;
  d: Draft;
  setD: (d: Draft) => void;
  choices: MG.PartChoice[];
  at: MG.GameAt;
  lineNow: number;
  player: MakePlayer | null;
  players: MakePlayer[];
  midGame: boolean;
  sides: SideLike[];
  onStats: () => void;
  onPlayer: () => void;
}) {
  const quick = MG.quickOf(league).filter((c) => !midGame || Object.keys(c.points).every((k) => MG.liveStat(league, k))).slice(0, 4);
  const extra = d.kind === "pool" && !quick.some((c) => c.id === d.stat) ? MG.countedOf(league, d.stat) : null;
  const counted = d.kind === "pool" ? MG.countedOf(league, d.stat) : null;
  const who = counted?.who ?? "player";
  void players;
  return (
    <div data-make-setup={d.kind}>
      {d.kind === "pool" && (
        <>
          <Label>What counts</Label>
          <div role="radiogroup" aria-label="What counts" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {[...quick, ...(extra ? [extra] : [])].map((c) => (
              <Tile key={c.id} on={d.stat === c.id} onClick={() => setD({ ...d, stat: c.id })} label={c.label} data={c.id}>
                <Glyph name={c.icon} className="size-7" />
              </Tile>
            ))}
            <Tile on={false} onClick={onStats} label="All stats" data="all" radio={false}>
              <span className="type-caption text-[22px] leading-none">{MG.statRows(league, { for: "pool", live: midGame }).length}</span>
            </Tile>
          </div>
          <Label>{who === "hitter" ? "Hitters" : who === "pitcher" ? "Pitchers" : who === "kicker" ? "Kickers" : "Players"} each</Label>
          <Stepper value={d.count} min={1} max={MG.MAX_EACH} label={`${who === "player" ? "Players" : `${who[0].toUpperCase()}${who.slice(1)}s`} each`} onChange={(n) => setD({ ...d, count: n })} />
          <Label>How you pick</Label>
          <div role="radiogroup" aria-label="How you pick" className="grid grid-cols-2 gap-2">
            {(
              [
                ["pick", "Pick in private", "Two of you can share a player", "eyeoff"],
                ["draft", "Draft in turns", "Nobody shares a player", "turns"],
              ] as const
            ).map(([id, title, line, icon]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={d.how === id}
                data-make-how={id}
                onClick={() => setD({ ...d, how: id })}
                className={`nd-press flex min-h-[76px] flex-col items-start justify-center gap-1 rounded-[8px] px-3 py-2.5 text-left ${d.how === id ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}
              >
                <span className="flex items-center gap-1.5 text-[15px] font-bold">
                  <Glyph name={icon} className="size-4" />
                  {title}
                </span>
                <span className={`text-[13px] leading-snug ${d.how === id ? "text-background/75" : "text-muted-foreground"}`}>{line}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {d.kind === "ou" && (
        <>
          {d.stat === "score" ? (
            <Label>{MG.scoreWord(league)}, both teams</Label>
          ) : (
            <>
              <button type="button" data-make-who onClick={onPlayer} className="nd-press mt-1 flex min-h-[60px] w-full items-center gap-3 text-left">
                <span className="grid size-12 flex-none place-items-center rounded-full bg-secondary text-[15px] font-bold">{initials(player?.name ?? "?")}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[18px]">{player?.name ?? "Choose a player"}</b>
                  <span className="text-[14px] text-muted-foreground">
                    {player ? `${player.position ?? ""}${player.position ? " · " : ""}${sides.find((s) => s.id === player.team)?.short ?? ""} · ` : ""}
                    <span className="font-semibold text-foreground underline underline-offset-[3px]">change</span>
                  </span>
                </span>
              </button>
              <Label>{MG.pluralOf(league, d.stat)}</Label>
            </>
          )}
          <div className="flex items-center gap-4">
            <StepButton label="Lower the line" onClick={() => setD({ ...d, line: Math.max(0.5, lineNow - 1) })} disabled={lineNow <= 0.5}>
              <Minus className="size-5" aria-hidden />
            </StepButton>
            <span data-make-line className="type-caption min-w-[4ch] text-center text-[56px] leading-none tabular-nums">
              {lineNow}
            </span>
            <StepButton label="Raise the line" onClick={() => setD({ ...d, line: lineNow + 1 })}>
              <Plus className="size-5" aria-hidden />
            </StepButton>
          </div>
          {d.stat !== "score" && player?.avg[d.stat] != null && <p className="mt-2 text-[14px] text-muted-foreground">Averages {player.avg[d.stat]} a game</p>}
        </>
      )}
      {d.kind === "most" && (
        <>
          <Label>Most of</Label>
          <div role="radiogroup" aria-label="Most of" className="flex flex-wrap gap-2">
            {MG.amountsOf(league).map((a) => (
              <button key={a.key} type="button" role="radio" aria-checked={d.stat === a.key} onClick={() => setD({ ...d, stat: a.key })} className={`nd-press h-11 rounded-full px-4 text-[15px] font-semibold ${d.stat === a.key ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}>
                {a.plural.replace(/^./, (x) => x.toUpperCase())}
              </button>
            ))}
          </div>
        </>
      )}
      {d.kind === "winner" && sides.length === 2 && (
        <div className="mt-2">
          <TwoSides sides={sides} />
        </div>
      )}
      <Label>When</Label>
      <Timeline league={league} choices={choices} at={at} partId={d.partId} onPick={(id) => setD({ ...d, partId: id, line: d.kind === "ou" ? null : d.line })} />
      <div role="radiogroup" aria-label="When" className="mt-3 flex flex-wrap gap-2">
        {choices.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={d.partId === c.id} data-make-part={c.id} onClick={() => setD({ ...d, partId: c.id, line: d.kind === "ou" ? null : d.line })} className={`nd-press h-11 rounded-full px-4 text-[15px] font-semibold ${d.partId === c.id ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}>
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w))
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

function Tile({ on, onClick, label, children, data, radio = true }: { on: boolean; onClick: () => void; label: string; children: React.ReactNode; data: string; radio?: boolean }) {
  return (
    <button
      type="button"
      {...(radio ? { role: "radio", "aria-checked": on } : {})}
      data-make-counts={data}
      onClick={onClick}
      className={`nd-press flex h-[88px] w-[84px] flex-none flex-col items-center justify-center gap-1.5 rounded-[8px] px-1 text-center ${on ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`}
    >
      {children}
      <span className="w-full truncate text-[13px] font-semibold">{label}</span>
    </button>
  );
}

function StepButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="nd-press grid size-12 place-items-center rounded-[6px] outline-1 -outline-offset-1 outline-edge disabled:opacity-40">
      {children}
    </button>
  );
}

function Stepper({ value, min, max, label, onChange }: { value: number; min: number; max: number; label: string; onChange: (n: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-4">
      <StepButton label={`Fewer: ${value - 1}`} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min}>
        <Minus className="size-5" aria-hidden />
      </StepButton>
      <span data-make-count aria-live="polite" className="type-caption min-w-[2ch] text-center text-[48px] leading-none tabular-nums">
        {value}
      </span>
      <StepButton label={`More: ${value + 1}`} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
        <Plus className="size-5" aria-hidden />
      </StepButton>
    </div>
  );
}

/** The game's timeline: its periods, the past hatched, Now marked, the chosen part lit; a period's tap chooses the part it starts. */
function Timeline({ league, choices, at, partId, onPick }: { league: string; choices: MG.PartChoice[]; at: MG.GameAt; partId: string; onPick: (id: string) => void }) {
  const fam = league.split("/")[0];
  const reg = fam === "baseball" ? 9 : fam === "hockey" ? 3 : 4;
  const c = choices.find((x) => x.id === partId);
  const past = (n: number) => at.status !== "pre" && (n < at.period || (n === at.period && (at.between || fam === "baseball")));
  const nowAfter = at.status === "pre" ? 0 : at.between || fam === "baseball" ? at.period : at.period - 0.5;
  const label = (n: number) => (fam === "football" || fam === "basketball" ? `Q${n}` : fam === "hockey" ? ord(n) : String(n));
  const cells = Array.from({ length: reg }, (_, i) => i + 1);
  return (
    <div data-make-timeline className="relative pt-6">
      <div className="flex gap-1.5">
        {cells.map((n) => {
          const lit = !!c && n >= c.lit[0] && n <= c.lit[1];
          const starts = choices.find((x) => x.lit[0] === n && x.lit[1] === n) ?? choices.find((x) => x.lit[0] === n);
          const showNow = nowAfter > 0 && Math.ceil(nowAfter) === n && nowAfter === n;
          return (
            <div key={n} className="relative flex-1">
              <button
                type="button"
                disabled={past(n) || !starts}
                aria-label={`${label(n)}${past(n) ? ": already played" : ""}`}
                onClick={() => starts && onPick(starts.id)}
                className={`type-caption h-12 w-full rounded-[4px] text-[18px] ${lit ? "bg-foreground text-background" : past(n) ? "bg-[repeating-linear-gradient(135deg,var(--secondary)_0_6px,transparent_6px_10px)] text-muted-foreground/50" : "bg-card text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
              >
                {label(n)}
              </button>
              {showNow && (
                <span aria-hidden className="absolute -right-[5px] -top-6 bottom-0 flex w-0.5 flex-col items-center bg-foreground">
                  <span className="-mt-0.5 text-[11px] font-extrabold uppercase tracking-[.08em]">Now</span>
                </span>
              )}
            </div>
          );
        })}
      </div>
      {at.status !== "pre" && !at.between && fam !== "baseball" && (
        <span aria-hidden className="absolute top-0 text-[11px] font-extrabold uppercase tracking-[.08em]" style={{ left: `calc(${((at.period - 0.5) / reg) * 100}% - 14px)` }}>
          Now
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------
// All stats (round 5): most likely first, in four tiers; only what the plays carry, mid-game.

function StatsList({ league, d, midGame, onPick }: { league: string; d: Draft; midGame: boolean; onPick: (key: string) => void }) {
  const [q, setQ] = useState("");
  const rows = MG.statRows(league, { for: d.kind === "pool" ? "pool" : "any", live: midGame }).filter((r) => !q || r.label.toLowerCase().includes(q.toLowerCase()));
  const max = Math.max(1, ...rows.map((r) => r.perGame));
  const tiers: MG.Tier[] = ["often", "few", "once", "long"];
  const left = midGame ? MG.statRows(league, { for: d.kind === "pool" ? "pool" : "any", live: false }).filter((r) => !MG.liveStat(league, r.key)) : [];
  return (
    <div data-make-stats>
      <label className="flex h-12 items-center gap-2 rounded-[6px] px-3 outline-1 -outline-offset-1 outline-edge">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find a stat · ${rows.length} in all`} className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
      </label>
      <p className="mt-3 text-[14px] leading-snug text-muted-foreground">
        Most likely first, from {MG.freqGames(league)} recent games.{midGame ? " Only what the live feed tracks, so the game is decided the moment its part ends." : ""}
      </p>
      {tiers.map((t) => {
        const here = rows.filter((r) => r.tier === t);
        if (!here.length) return null;
        return (
          <section key={t} data-make-tier={t}>
            <h3 className="mt-5 mb-1 flex justify-between text-[13px] font-extrabold uppercase tracking-[.08em] text-muted-foreground">
              {MG.TIER_WORDS[t]} <span className="tabular-nums">{here.length}</span>
            </h3>
            <ul>
              {here.map((r) => (
                <li key={r.key}>
                  <button type="button" data-make-stat={r.key} aria-pressed={d.stat === r.key} onClick={() => onPick(r.key)} className="nd-press flex min-h-[56px] w-full items-center gap-3 border-b border-border py-2 text-left">
                    <span className="min-w-0 flex-1">
                      <b className={`block truncate text-[16px] ${d.stat === r.key ? "font-extrabold" : "font-semibold"}`}>{r.label}</b>
                      <span aria-hidden className="mt-1.5 block h-1 rounded-full bg-secondary">
                        <span className="block h-1 rounded-full bg-muted-foreground" style={{ width: `${Math.max(3, Math.round((Math.log10(r.perGame + 1) / Math.log10(max + 1)) * 100))}%` }} />
                      </span>
                    </span>
                    <span className="flex-none text-right text-[13px] text-muted-foreground">
                      <b className="type-caption text-[18px] text-foreground tabular-nums">{r.perGame >= 10 ? Math.round(r.perGame) : r.perGame.toFixed(1)}</b> a game
                      {r.share < 0.95 && <span className="block">in {Math.round(r.share * 100)}% of games</span>}
                    </span>
                    {d.stat === r.key ? <Check className="size-5 flex-none" aria-hidden /> : <span className="size-5 flex-none" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {left.length > 0 && (
        <p data-make-left className="mt-5 text-[13px] leading-snug text-muted-foreground">
          Left out of a game made mid-game: {left.map((r) => r.label.toLowerCase()).join(", ")}. The live feed doesn&rsquo;t carry them all as they happen, so they count only in a game made before the start.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------
// Whose number: a player for an over/under.

function PlayerList({ league, stat, players, chosen, onPick }: { league: string; stat: string; players: MakePlayer[]; chosen: string | null; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const a = MG.amountsOf(league).find((x) => x.key === stat);
  const pos = a?.positions ?? [];
  const rank = (p: MakePlayer) => (pos.includes(p.position ?? "") ? 0 : 1);
  const list = players
    .filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()))
    .sort((x, y) => rank(x) - rank(y) || (y.avg[stat] ?? -1) - (x.avg[stat] ?? -1))
    .slice(0, q ? 40 : 24);
  return (
    <div data-make-players>
      <label className="flex h-12 items-center gap-2 rounded-[6px] px-3 outline-1 -outline-offset-1 outline-edge">
        <Search className="size-4 text-muted-foreground" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a player" className="h-full flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
      </label>
      <ul className="mt-2">
        {list.map((p) => (
          <li key={p.id}>
            <button type="button" data-make-player={p.id} aria-pressed={chosen === p.id} onClick={() => onPick(p.id)} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left">
              <span className="grid size-10 flex-none place-items-center rounded-full bg-secondary text-[13px] font-bold">{initials(p.name)}</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[16px] font-semibold">{p.name}</b>
                <span className="text-[13px] text-muted-foreground">
                  {p.position ?? "—"}
                  {p.injury ? ` · ${p.injury}` : ""}
                </span>
              </span>
              {p.avg[stat] != null && (
                <span className="text-[13px] text-muted-foreground">
                  <b className="type-caption text-[18px] text-foreground tabular-nums">{p.avg[stat]}</b> a game
                </span>
              )}
              {chosen === p.id && <Check className="size-5 flex-none" aria-hidden />}
            </button>
          </li>
        ))}
        {!list.length && <li className="py-4 text-[14px] text-muted-foreground">{players.length ? "Nobody by that name on either team" : "The teams' players are on their way"}</li>}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------
// After Start: your pick (in private), the draft room (in turns), or your call.

function After({
  league,
  made,
  couchId,
  players,
  sides,
  at,
  when,
  onRoom,
  onDone,
}: {
  league: string;
  made: { r: SportStarted; d: Draft; ask: MG.MakeAsk };
  couchId: string | null;
  players: MakePlayer[];
  sides: SideLike[];
  at: number | undefined;
  /** Your moment as the game's clock says it ("Q2 2:58"): Your call's card carries it, as the chat's will. */
  when: string;
  onRoom: () => void;
  onDone: () => void;
}) {
  const { r, d, ask } = made;
  const said = MG.makeWords(league, ask);
  if (d.kind === "pool" && d.how === "draft") {
    return (
      <div data-make-after="draft">
        <p className="text-[15px] leading-snug">{said.sentence}</p>
        <p className="mt-1 text-[14px] text-muted-foreground">{said.how}</p>
        <button type="button" data-make-room onClick={onRoom} className="nd-press mt-4 flex min-h-16 w-full flex-col items-start justify-center gap-1 rounded-[4px] bg-chyron px-3.5 py-2.5 text-left text-chyron-foreground">
          <span className="type-caption text-[22px]">Open the draft room</span>
          <span className="text-[13px] font-semibold">Start the draft when everyone&rsquo;s in</span>
        </button>
      </div>
    );
  }
  if (d.kind === "pool") return <YourPick league={league} r={r} d={d} said={said} couchId={couchId} players={players} sides={sides} at={at} onDone={onDone} />;
  return <YourCall league={league} r={r} d={d} ask={ask} said={said} sides={sides} at={at} when={when} onDone={onDone} />;
}

function YourPick({ league, r, d, said, couchId, players, sides, at, onDone }: { league: string; r: SportStarted; d: Draft; said: ReturnType<typeof MG.makeWords>; couchId: string | null; players: MakePlayer[]; sides: SideLike[]; at: number | undefined; onDone: () => void }) {
  const q = useSeasonDraft(r.seasonId, couchId, { poll: true });
  const game = q.data?.games.find((g) => g.leagueId === r.leagueId) ?? null;
  const counted = MG.countedOf(league, d.stat);
  const [busy, setBusy] = useState(false);
  // A pool's draft opens at once (the maker's): the picks are in private, nobody waits on anyone. Tried again whenever the players it
  // has change: on a season just made, they're still on their way ("Add the cast first"), and tried once the pick stayed shut for good.
  const triedWith = useRef<number | null>(null);
  useEffect(() => {
    if (!game || game.phase === "live" || game.phase === "done" || triedWith.current === game.cast.length) return;
    triedWith.current = game.cast.length;
    void draftAct(r.seasonId, r.leagueId, { action: "start" })
      .then(() => q.refetch())
      .catch(() => {});
  }, [game, r.seasonId, r.leagueId, q]);
  // Who can be picked, with an injury that keeps them out said (docs/PLAN-player-stats.md: the pick's numbers, SportPick). Until the
  // game's own list comes, the players the sheet already holds, keyed by name (348 a: the sheet was empty until it came).
  const byName = useMemo(() => new Map(players.map((p) => [p.name.toLowerCase(), p])), [players]);
  const cast = useMemo(() => {
    if (!game) {
      // Make a game's players are the two sides' rosters already.
      return players.map((p) => ({ id: `n:${p.name.toLowerCase()}`, name: p.name, team: null, position: p.position ?? null, out: p.injury && /^(o|out|ir|d)$/i.test(p.injury) ? p.injury : null }));
    }
    // Only the game's two teams: on either's roster (Make a game's players), else by the team's name (the season holds the league's).
    const ours = (c: { name: string; tribe?: { name: string } | null }) => (players.length ? byName.has(c.name.toLowerCase()) : !sides.length || sides.some((x) => !!c.tribe?.name.endsWith(x.short)));
    return game.cast.filter(ours).map((c) => {
      const p = byName.get(c.name.toLowerCase());
      const inj = p?.injury ?? null;
      return { id: c.id, name: c.name, team: c.tribe?.name ?? null, position: p?.position ?? null, out: inj && /^(o|out|ir|d)$/i.test(inj) ? inj : null };
    });
  }, [game, players, sides, byName]);
  // Picks closed: the part began and the pool's been revealed (blind-draft.ts revealAtClose). Yours as it went in.
  const closed = game?.phase === "done";
  const locked = !!game?.you && (closed || game.locked.includes(game.you));
  const need = game?.size ?? d.count;
  const server = closed ? (game?.teams.find((t) => t.playerId === game.you)?.castawayIds ?? []) : locked ? (game?.mine ?? []) : [];
  const serverKey = server.join("|");

  // A tap is the pick (348 g): a full pick is in at once (locked on the server), a tap on another swaps it, and it changes until it
  // closes. What's shown is the tap's, at once; the saves follow in order behind it, the last tap winning (round 19's rule).
  const [team, setTeam] = useState<string[]>([]);
  const want = useRef<string[] | null>(null);
  const saved = useRef<string[]>([]);
  const saving = useRef(false);
  // The server's word while nothing's on its way.
  useEffect(() => {
    if (saving.current || want.current) return;
    saved.current = serverKey ? serverKey.split("|") : [];
    setTeam(saved.current);
  }, [serverKey]);
  // Picked by name before the game's list came: the same people by its ids.
  const idOf = (id: string) => (id.startsWith("n:") ? (game?.cast.find((c) => c.name.toLowerCase() === id.slice(2))?.id ?? null) : id);
  const sync = useRef<() => Promise<void>>(async () => {});
  // Kept current in an effect (a ref isn't written while rendering).
  useEffect(() => {
    sync.current = async () => {
      if (!game?.you || game.phase !== "live" || saving.current || !want.current) return;
      saving.current = true;
      setBusy(true);
      try {
        while (want.current && want.current.join("|") !== saved.current.join("|")) {
          const next = want.current.map(idOf).filter((x): x is string => !!x);
          if (saved.current.length) {
            await draftAct(r.seasonId, r.leagueId, { action: "unlock", playerId: game.you });
            saved.current = [];
          }
          if (next.length === need) {
            await draftAct(r.seasonId, r.leagueId, { action: "lock", playerId: game.you, castawayIds: next, ...(at ? { at } : {}) });
            saved.current = next;
          }
          if (want.current.some((x) => x.startsWith("n:"))) want.current = want.current.map((x) => idOf(x) ?? x);
        }
        want.current = null;
        await q.refetch();
      } catch (e) {
        want.current = null;
        toast.quiet((e as Error).message || "That didn't go through. Try again.");
        await q.refetch();
        setTeam(saved.current);
      } finally {
        saving.current = false;
        setBusy(false);
      }
    };
  });
  const phase = game?.phase ?? null;
  useEffect(() => {
    if (phase === "live" && want.current) void sync.current();
  }, [phase]);
  const ask = (next: string[]) => {
    setTeam(next);
    want.current = next;
    void sync.current();
  };
  const lastName = (id: string) => cast.find((c) => c.id === id)?.name.split(" ").slice(-1)[0] ?? "";
  const mine = closed ? server : team;
  const names = mine.map(lastName).filter(Boolean);
  const full = mine.length === need;
  const toggle = (id: string) => {
    if (closed) return toast.quiet("Picks have closed: that part of the game has begun");
    if (team.includes(id)) {
      // One pick to make: yours already, so it stays (a tap to check it's in changes nothing). Several: a tap takes that one out.
      if (need === 1) return;
      return ask(team.filter((x) => x !== id));
    }
    if (team.length < need) return ask([...team, id]);
    // A pick that replaces another says whom, with Undo (the journey's path 5).
    const before = team;
    ask([...team.slice(1), id]);
    toast(`Your pick: ${lastName(id)} (was ${lastName(team[0])})`, { undo: () => ask(before) });
  };
  // "at the 2nd-half kickoff": changes until the kickoff; closes at it.
  const closesAt = said.closes.replace(/^Picks close /i, "");
  const until = closesAt.replace(/^at /i, "");
  return (
    <div data-make-after="pick" className="flex flex-1 flex-col">
      <p className="text-[14px] leading-snug text-muted-foreground">
        {said.sentence.replace(/^Each of us picks \d+ \w+ /, "").replace(/^to /, "To ").replace(/\.$/, "")} · {said.closes.toLowerCase()}
      </p>
      {!cast.length ? (
        <div aria-busy className="mt-3 flex flex-col gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="h-14 animate-pulse rounded-[6px] bg-secondary" />
          ))}
        </div>
      ) : (
        <div className="mb-3">
        <SportPick league={league} cast={cast} points={counted?.points ?? { [d.stat]: 1 }} likely={counted?.positions ?? []} picked={mine} onToggle={toggle} poolName={said.name} />
        </div>
      )}
      <div data-make-pick-foot data-toast-floor className="sticky bottom-0 -mx-4 mt-auto flex items-center gap-3 border-t border-border bg-background px-4 pb-1 pt-3">
        <span className="min-w-0 flex-1" aria-live="polite">
          <b className="type-caption block truncate text-[20px]">{names.length ? names.join(", ") : need === 1 ? "Tap a player" : `Pick ${need}`}</b>
          <span className="text-[13px] text-muted-foreground">{closed ? "Picks closed" : full ? `Yours · changes until ${until}` : `${mine.length} of ${need} · closes ${closesAt}`}</span>
        </span>
        <button
          type="button"
          data-make-done
          onClick={() => (closed || full || !mine.length ? onDone() : toast.quiet(`Pick ${need - mine.length} more to be in`))}
          className="nd-press type-caption h-12 rounded-[4px] bg-chyron px-6 text-[22px] text-chyron-foreground"
        >
          {busy && !full ? "…" : "Done"}
        </button>
      </div>
    </div>
  );
}

/** A call's setup: the card it makes, as everyone will get it (348 c: a preview, nothing to change: Start it). */
function CallSetup({ league, call, sides, when }: { league: string; call: MG.CallChoice | null; sides: SideLike[]; when: string }) {
  if (!call) return <p className="text-[15px] text-muted-foreground">That call has gone by: the game moved on. Back to choose another.</p>;
  return (
    <div data-make-call-setup={call.id}>
      <CallFace league={league} ask={call.ask} options={MG.callOptions(call.id, sides)} sides={sides} head="Your call" when={when} />
      <p className="mt-3 text-[14px] leading-snug text-muted-foreground">
        In the game&rsquo;s chat for everyone · closes {call.closes} · settled the moment it plays out
      </p>
    </div>
  );
}

/** A call's picture: the drive's four ends, two teams' marks for who scores, a run for a half inning. */
export function CallArt({ kind, sides }: { kind: MG.CallKind; sides: SideLike[] }) {
  // The drive's four ends, each with its word (348 c: four glyphs alone read as decoration; they're the answers, so they say so).
  if (kind === "drive")
    return (
      <span className="grid grid-cols-[auto_auto] gap-x-2.5 gap-y-1.5" aria-hidden>
        {(
          [
            ["football", "TD"],
            ["goalposts", "FG"],
            ["punt", "Punt"],
            ["steal", "Turnover"],
          ] as const
        ).map(([g, w]) => (
          <span key={g} className="flex items-center gap-1.5">
            <Glyph name={g} className="size-5 flex-none" />
            <span className="type-caption text-[12.5px] leading-none">{w}</span>
          </span>
        ))}
      </span>
    );
  if (kind === "half") return <Glyph name="homer" className="size-9" />;
  return <TwoSides sides={sides} />;
}

function YourCall({ league, r, d, ask, said, sides, at, when, onDone }: { league: string; r: SportStarted; d: Draft; ask: MG.MakeAsk; said: ReturnType<typeof MG.makeWords>; sides: SideLike[]; at: number | undefined; when: string; onDone: () => void }) {
  const q = useGameQuestions(r.seasonId, r.leagueId, null);
  const view = q.data?.questions.find((x) => x.id === d.kind || x.id.startsWith(`${d.kind}.`)) ?? q.data?.questions[0] ?? null;
  const [answered, setAnswered] = useState<string | null>(null);
  // Your answer shows the moment you tap, and the last tap wins: on a slow connection a change of mind made while the first is still
  // saving is sent after it (round 19). A tap before the question's read is kept and sent when it comes (348 a: the answers are known
  // before any read, so they're drawn at once).
  const want = useRef<string | null>(null);
  const saved = useRef<string | null>(null);
  const saving = useRef(false);
  const run = useRef<() => Promise<void>>(async () => {});
  // Kept current in an effect (a ref isn't written while rendering).
  useEffect(() => {
    run.current = async () => {
      if (!view || saving.current || want.current === saved.current) return;
      saving.current = true;
      try {
        while (want.current !== saved.current) {
          const next = want.current;
          await answersApi.answer(r.seasonId, r.leagueId, q.data?.episode ?? null, { [view.id]: next }, at);
          saved.current = next;
        }
        // The chat's card on a call reads the same questions: it shows your call at once.
        void q.refetch();
        toast(`Called · ${said.closes.toLowerCase()}`);
      } catch (e) {
        // Not saved: back to what is.
        want.current = saved.current;
        setAnswered(saved.current);
        toast.quiet((e as Error).message);
      } finally {
        saving.current = false;
      }
    };
  });
  const viewId = view?.id ?? null;
  useEffect(() => {
    if (viewId) void run.current();
  }, [viewId]);
  const answer = (value: string) => {
    setAnswered(value);
    want.current = value;
    void run.current();
  };
  const ordered = [...sides].sort((a, b) => Number(a.home) - Number(b.home));
  const back = answered && (
    <button type="button" onClick={onDone} className="nd-press mt-5 inline-flex h-11 items-center gap-1 text-[15px] font-semibold">
      Back to the game <ChevronRight className="size-4" aria-hidden />
    </button>
  );
  if (d.kind === "most") {
    // Most of: the players are the question's own faces, so they come with its read (four rows drawn where they'll be meanwhile).
    const faces = (view?.faces ?? []).slice(0, 30);
    return (
      <div data-make-after="call">
        <p className="type-caption text-[24px] leading-tight">{said.sentence}</p>
        <p className="mt-1 text-[14px] text-muted-foreground">{said.closes}</p>
        <div role="radiogroup" aria-label="Your call" aria-busy={!view} className="mt-3 flex flex-col">
          {!view
            ? [0, 1, 2, 3].map((i) => <span key={i} className="my-1 h-12 animate-pulse rounded-[6px] bg-secondary" />)
            : faces.map((f) => (
                <button key={f.id} type="button" role="radio" aria-checked={answered === f.id} data-make-call={f.id} onClick={() => answer(f.id)} className="nd-press flex min-h-[56px] items-center justify-between border-b border-border text-left text-[16px] font-semibold">
                  {f.name}
                  {answered === f.id && <Check className="size-5" aria-hidden />}
                </button>
              ))}
        </div>
        {back}
      </div>
    );
  }
  const options =
    d.kind === "call"
      ? MG.callOptions(d.call, ordered)
      : d.kind === "ou"
        ? [{ value: "over", label: `Over ${ask.line ?? view?.line ?? ""}` }, { value: "under", label: `Under ${ask.line ?? view?.line ?? ""}` }]
        : ordered.map((s) => ({ value: s.id, label: s.short }));
  return (
    <div data-make-after="call">
      <CallFace league={league} ask={said.sentence} options={options} sides={ordered} head="Your call" when={when} mine={answered} onTap={answer} foot={said.closes} />
      {back}
    </div>
  );
}
