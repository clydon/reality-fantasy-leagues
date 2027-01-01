"use client";

// Your night and Your games (docs/design-round/watch-along-one-spec.md): one row that says how you stand in everything you have on this and who to root for, and behind it a line a game. What's true of all
// of them is how many you're winning, never one number (lib/game/night-stand.ts). Worked out from what you've said yourself, so it never knows more than you.
import { Fragment, useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { called } from "@/lib/game/cast-name.js";
import { fullLines } from "@/lib/game/bingo";
import { momentMark } from "@/lib/game/watch-line";
import { gapOf, heldIn, inOrder, isOver, needOf, pairOf, th, tonightIn, yourNight, type YourNight } from "@/lib/game/night-stand";
import { useEpisodeBingo, useEpisodeCalls, useGameQuestions, type LiveGames, type LiveSeen, type QuestionFace, type ScoreIt } from "../data";
import { Avatar } from "../ui/bars";
import { FitFirst, FitLine } from "../ui/fit-line";
import { Sheet } from "../ui/sheet";
import { squaresToLine } from "../show/bingo";
import { GameDoor } from "../show/live-cards";
import { firstOf } from "../show/live-view";
import { answerWords } from "../show/questions";
import type { OwnNight } from "../show/watch-overview";
import { RING } from "./parts";
import { Photo } from "./score";

type Game = LiveGames["games"][number];
const num = (x: number) => (Math.round(x * 10) / 10).toLocaleString("en-US");
const signed = (x: number) => (x > 0 ? `+${num(x)}` : x < 0 ? `−${num(-x)}` : "0");
export const ROW = `nd-press flex w-full items-center gap-3 border-t border-border px-4 text-left first:border-t-0 ${RING}`;

/** How you stand, and who to root for. One row, one tap, and worth reading before it. */
export function NightRow({ says, root = null, right = null, onOpen }: { says: YourNight; root?: { name: string; face: ReactNode } | null; /** What a lobby has there instead: whoever they picked. */ right?: ReactNode; onOpen: () => void }) {
  // (It rolls as it goes up, and only then.)
  const [last, setLast] = useState(says.n), [up, setUp] = useState(false);
  if (says.n !== last) {
    setLast(says.n);
    setUp(last !== null && says.n !== null && says.n > last);
  }
  return (
    <button type="button" data-night data-winning={says.lead === "Winning" ? `${says.n} ${says.of}` : undefined} onClick={onOpen} className={`nd-press mx-3 mt-2.5 flex h-[60px] flex-none items-center gap-2 rounded-[4px] bg-card pl-3.5 pr-1.5 text-left ${RING}`}>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5 whitespace-nowrap">
          <b className={`type-caption text-num ${says.n === null && !says.of ? "min-w-0 max-w-full" : "flex-none"}`}>{says.n === null && !says.of ? <FitLine sizes={[22, 20, 18, 16, 15]}>{says.lead}</FitLine> : says.lead}</b>
          {says.n !== null && <b key={says.n} className={`type-num text-num-lead ${up ? "gl-roll" : ""}`}>{num(says.n)}</b>}
          {says.of && <span className="text-row text-muted-foreground">{says.of}{says.more && <span className="max-[374px]:hidden"> {says.more}</span>}</span>}
        </span>
        {says.under && <span className="mt-0.5 block text-detail text-muted-foreground"><FitLine sizes={[13, 12, 11]}>{says.under}</FitLine></span>}
      </span>
      {root && (
        <span data-root={root.name} className="flex flex-none items-center gap-2.5 text-right">
          <span>
            <span className="block text-detail text-muted-foreground">Root for</span>
            <b className="block text-body font-bold leading-tight">{root.name}</b>
          </span>
          {root.face}
        </span>
      )}
      {right}
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/* ---- a line a game ---- */
/** What's at a line's left: where you are in it. */
function placeOf(g: Game): { words: string; quiet: boolean } {
  const pair = pairOf(g);
  if (pair) return { words: pair.you > pair.them ? "Up" : pair.you < pair.them ? "Down" : "Level", quiet: pair.you <= pair.them };
  if (isOver(g) || g.life?.state === "before") return { words: g.life!.chip || "–", quiet: true };
  const rows = g.season.length ? g.season : g.rows, me = rows.find((r) => r.you);
  if (!me || (g.picture?.kind === "picks" && g.picture.coop)) return { words: me ? "All" : "–", quiet: true };
  if (me.out) return { words: "Out", quiet: true };
  if (rows.length < 2) return { words: "You", quiet: true };
  return gapOf(g) === "All level" || rows.every((r) => r.place === me.place) ? { words: "Level", quiet: true } : { words: th(me.place), quiet: me.place !== 1 };
}

const Words = ({ children }: { children: string[] }) => (children.length ? <FitFirst>{children}</FitFirst> : null);
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? ""));

/** Tonight's calls in a game of them: who you said, and how many have come in. */
function CallsWords({ n, night }: { n: number; night: OwnNight }) {
  const d = useEpisodeCalls(night.seasonId, night.couchId, n).data;
  if (!d) return <Words>{["…"]}</Words>;
  const mine = d.questions.filter((q) => d.mine[q.key]);
  if (!mine.length) return <Words>{["Nothing said for tonight"]}</Words>;
  const said = mine.map((q) => ({ q, label: q.options.find((o) => o.key === d.mine[q.key])?.label ?? d.mine[q.key] }));
  const marks = said.flatMap(({ q, label }) => (q.kind === "cast" ? (night.left.size ? [night.left.has(label)] : []) : night.happened.has(q.key.replace(/^m:/, "")) ? [d.mine[q.key] === "yes"] : []));
  if (marks.length) return <Words>{[`${marks.filter(Boolean).length} of ${marks.length} right so far`]}</Words>;
  const home = said.find(({ q }) => q.kind === "cast");
  return <Words>{[...(home ? [`${called(home.label)} goes home${said.length > 1 ? `, and ${said.length - 1} more` : ""}`] : []), `${said.length} ${said.length === 1 ? "guess" : "guesses"} in`]}</Words>;
}

/** A bingo card's: how far from a line. */
export function CardWords({ n, seasonId, couchId }: { n: number; seasonId: string; couchId: string | null }) {
  const b = useEpisodeBingo(seasonId, couchId, n).data;
  if (!b) return <Words>{["…"]}</Words>;
  if (b.status === "none" || !b.squares.length) return <Words>{["No card for tonight"]}</Words>;
  if (b.status === "ready") return <Words>{["Ticks open at airtime"]}</Words>;
  const left = squaresToLine(b.squares, b.ticked), lines = b.calls ? b.called.length : fullLines(b.squares, new Set(b.ticked)).length;
  return <Words>{[lines ? `${lines} ${lines === 1 ? "line" : "lines"}${b.calls ? " called" : ""}` : left === 1 ? "One square from a line" : `${left} squares from a line`]}</Words>;
}

/** A game of questions': what's open, how many have come in, or what you said. */
function SheetWords({ g, n, night }: { g: Game; n: number; night: OwnNight }) {
  const d = useGameQuestions(night.seasonId, g.leagueId, n).data;
  if (!d) return <Words>{["…"]}</Words>;
  const mineOf = (q: (typeof d.questions)[number]) => q.mine ?? q.people.find((p) => p.you)?.answer ?? null;
  const pick = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) && "answer" in v ? (v as { answer: unknown }).answer : v);
  const cast = new Map<string, QuestionFace>([...d.cast, ...(d.groups ?? [])].map((c) => [c.id, c]));
  const nameOf = (id: string) => cast.get(id)?.name ?? null;
  const open = d.questions.filter((q) => q.status === "open" && (q.episode === n || q.asked === "once") && mineOf(q) == null);
  const said = d.questions.filter((q) => !q.ticket && mineOf(q) != null), tonight = said.filter((q) => q.episode === n);
  const now = tonight.length ? tonight : said;
  const marks = tonight.map((q) => momentMark(q, pick(mineOf(q)), q.people.find((p) => p.you)?.right, night, nameOf)).filter((m) => m !== null);
  const answers = now.flatMap((q) => { const v = pick(mineOf(q)); return typeof v === "string" && nameOf(v) ? [called(nameOf(v)!)] : q.answer === "person" && Array.isArray(v) ? v.slice(0, 3).flatMap((x) => (typeof x === "string" && nameOf(x) ? [called(nameOf(x)!)] : [])) : [answerWords(q, v, cast)]; }).filter(Boolean);
  const bank = d.bank ? `${Math.round(g.rows.find((r) => r.you)?.total ?? d.bank.balance).toLocaleString("en-US")} in the bank` : null;
  const lead = marks.length ? [`${marks.filter(Boolean).length} of ${marks.length} right so far`] : open.length ? [`${open.length} still to answer`] : answers.length ? [`You said ${list(answers)}`, `${answers.length} ${answers.length === 1 ? "answer" : "answers"} in`] : ["Nothing said for tonight"];
  return <Words>{bank ? [`${bank}, ${lead.at(-1)!.replace(/^You/, "you")}`, bank] : lead}</Words>;
}

/** A game's line, a show's or a sport's: where you are in it, what it's called and the gap, what you need, and tonight's. A name is never cut: what doesn't fit beside it goes. */
export function Line({ id, at, quiet = false, name, gap = null, need, faces = null, tonight = null, dim = false, onOpen }: { id: string; at: string; quiet?: boolean; name: string; gap?: string | null; need: ReactNode; faces?: ReactNode; tonight?: number | null; dim?: boolean; onOpen: () => void }) {
  return (
    <button type="button" data-game={id} onClick={onOpen} className={`${ROW} h-[52px] ${dim ? "text-muted-foreground" : ""}`}>
      <b className={`type-num w-10 flex-none text-num ${quiet ? "text-muted-foreground" : ""}`}><FitLine sizes={[22, 20, 18, 16, 14, 12]}>{at}</FitLine></b>
      <span className="min-w-0 flex-1">
        <span className="flex h-[19px] flex-wrap items-baseline gap-x-2 overflow-hidden whitespace-nowrap leading-[19px]">
          <b className="max-w-full text-row font-bold"><FitLine sizes={[15, 14, 13, 12]}>{name}</FitLine></b>
          {gap && <span data-gap className="text-detail text-muted-foreground">{gap}</span>}
        </span>
        <span data-need className="mt-0.5 block whitespace-nowrap text-detail leading-tight text-muted-foreground">{need}</span>
      </span>
      {faces && <span className="flex flex-none gap-1">{faces}</span>}
      {tonight !== null && <span className="flex-none text-right"><b className="type-num block text-num leading-none">{signed(tonight)}</b><span className="block text-badge leading-tight text-muted-foreground">tonight</span></span>}
    </button>
  );
}
function GameLine({ g, sc, n, night, onOpen }: { g: Game; sc: ScoreIt | null; n: number; night: OwnNight; onOpen: () => void }) {
  const at = placeOf(g), pair = pairOf(g), gap = pair ? null : gapOf(g), tonight = tonightIn(g), me = g.rows.find((r) => r.you);
  const say = (name: string) => (sc ? firstOf(sc, name) : called(name));
  const faces = sc && tonight === null && !pair ? heldIn(g).names.slice(0, 3) : [];
  const kind = isOver(g) || g.life?.state === "before" ? null : g.picture?.kind;
  return (
    <Line
      id={g.leagueId}
      at={at.words}
      quiet={at.quiet}
      dim={isOver(g)}
      name={g.name}
      gap={gap}
      need={pair ? <>You <b className="type-num text-num-row text-foreground">{num(pair.you)}</b> – {pair.name.split(" ")[0]} <b className="type-num text-num-row text-foreground">{num(pair.them)}</b></> : kind === "calls" ? <CallsWords n={n} night={night} /> : kind === "card" ? <CardWords n={n} seasonId={night.seasonId} couchId={night.couchId} /> : kind === "sheet" ? <SheetWords g={g} n={n} night={night} /> : <Words>{needOf(g, say)}</Words>}
      faces={pair ? <><Avatar id={me?.userId ?? "you"} name={me?.name ?? "You"} size={28} /><Avatar id={pair.userId ?? pair.id} name={pair.name} size={28} /></> : faces.length > 0 ? faces.map((x) => <Photo key={x} sc={sc!} name={x} className="size-7" />) : null}
      tonight={tonight}
      onOpen={onOpen}
    />
  );
}

/** Something else there is to do or read here, under your games: a line of its own, which opens in the sheet (`card`) or goes somewhere (`onTap`). */
export interface More { id: string; mark: ReactNode; name: string; under: ReactNode; right?: ReactNode; card?: ReactNode; title?: string; onTap?: () => void }

/** A line a game, ten on a phone; then whatever else there is tonight. A line opens that game, in the same sheet (`door`). Their order's held for as long as the page is open, so nothing moves under a thumb. */
export function GamesSheet({ games, more, open, door, onOpen, onClose }: { /** In the order they'd be listed now. */ games: { id: string; name: string; line: ReactNode }[]; more: More[]; /** The game, or the line under them, that's open; null: all of them. */ open: string | null; door: (id: string) => ReactNode; onOpen: (id: string | null) => void; onClose: () => void }) {
  const [held, setHeld] = useState<string[]>(() => games.map((g) => g.id));
  const late = games.map((g) => g.id).filter((id) => !held.includes(id));
  if (late.length) setHeld([...held, ...late]);
  const lines = held.flatMap((id) => games.find((g) => g.id === id) ?? []);
  const game = open ? (games.find((g) => g.id === open) ?? null) : null, other = open && !game ? (more.find((m) => m.id === open && m.card) ?? null) : null;
  const name = games.length ? "Your games" : "Tonight", back = { label: name, onClick: () => onOpen(null) };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={game?.name ?? other?.title ?? other?.name ?? name} back={game || other ? back : undefined}>
      {game ? (
        <div key={game.id}>{door(game.id)}</div>
      ) : other ? (
        other.card
      ) : (
        <div data-games={lines.length} className="-mx-4 -mt-1">
          {lines.map((g) => <Fragment key={g.id}>{g.line}</Fragment>)}
          {more.map((m) => (
            <button key={m.id} type="button" data-more={m.id} onClick={() => (m.card ? onOpen(m.id) : m.onTap?.())} className={`${ROW} h-[52px]`}>
              <span className="grid w-10 flex-none">{m.mark}</span>
              <span className="min-w-0 flex-1">
                <b className="block whitespace-nowrap text-row font-bold leading-tight">{m.name}</b>
                <span className="mt-0.5 block whitespace-nowrap text-detail leading-tight text-muted-foreground">{typeof m.under === "string" ? <FitLine sizes={[13, 12, 11]}>{m.under}</FitLine> : m.under}</span>
              </span>
              {m.right}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/** A show's. */
export function YourGames({ games, sc, results, n, night, seasonId, couchId, at, more, open, onOpen, onFace, onClose }: { games: Game[]; sc: ScoreIt | null; results: LiveSeen[]; n: number; night: OwnNight; seasonId: string; couchId: string | null; at: string; more: More[]; open: string | null; onOpen: (id: string | null) => void; onFace: (name: string) => void; onClose: () => void }) {
  return (
    <GamesSheet
      games={inOrder(games).map((g) => ({ id: g.leagueId, name: g.name, line: <GameLine g={g} sc={sc} n={n} night={night} onOpen={() => onOpen(g.leagueId)} /> }))}
      door={(id) => <GameDoor g={games.find((g) => g.leagueId === id)!} sc={sc} n={n} cast={{ results, onOpen: onFace, seasonId, couchId, at }} fold={null} />}
      {...{ more, open, onOpen, onClose }}
    />
  );
}

/** The row's words, with a game or without one: null where there's nothing behind it. */
export function nightSays(games: Game[], more: More[], guesses: { right: number; of: number } | null): YourNight | null {
  const own = yourNight(games);
  if (own) return own;
  if (!more.length) return null;
  return { lead: guesses?.of ? "Right" : "Play along", n: guesses?.of ? guesses.right : null, of: guesses?.of ? `of ${guesses.of}` : "", under: guesses?.of ? "Your guesses tonight" : list(more.slice(0, 2).map((m, i) => (i ? m.name[0].toLowerCase() + m.name.slice(1) : m.name))) };
}
