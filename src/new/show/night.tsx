"use client";

import { GameBoard, JoinChip } from "./board";
import { useOnce } from "./night-once";
import { EpisodeGames } from "./game-week";
import { LookProvider, usePeopleLook } from "./people-look";
import { useState, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, X } from "lucide-react";
import { kindOf } from "@/lib/game/spans";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { nightRowOf, type NightChange, type NightLine } from "@/lib/game/night-rows";
import { nightKind, type Square } from "@/lib/game/game-plays";
import { useCouchGames, useCouchOthers, useEpisodeBingo, useSeasonArchive, useSeasonGame, useTrivia, type ArchivedGame, type GameView, type JoinGame, type TableRow } from "../data";
import { gameInk, ordinal, ownName } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { episodesOf, type ShowData } from "../screens/show-space";
import { Avatar } from "../ui/bars";
import { Btn } from "../ui/parts";
import { JoinButton, JoinGameSheet } from "../couch/join-game";
import { askOf, LaunchRow, People, startWords } from "./whats-on";
import { openBingo } from "./bingo";
import { NightBadge, type Door } from "./game-sheets";
import { signed } from "./lineup-sheet";
import { castName, faceIn, first } from "./moves";
import { Block, Face } from "./parts";
import { useMe } from "../session";
import { showLabel } from "./react";
import { oneGame } from "./this-week";
import { openTrivia } from "./trivia";

// Tonight's night (docs/design-round/tonight-night-spec.md, -first-view.md, -shape.md): the last episode you've watched as it went
// in each game you play, for you and for everyone in it. A card a season game, closed to your night (your place and how it moved,
// what the episode did for you, your picks as faces wearing their results, one line of news about someone else), open in place to
// everyone's night (five people at most: everyone, or the top five, or the top three, the one just ahead of you and you), its full
// list the game's episode sheet. Then the night's quick games and the couch's bingo and trivia. Everything is at your own mark (the
// games read is: GhostLogic.viewFor), so nothing past it shows. What changed plays once per episode as a card comes into view.

/** Something has counted in this game, as far as you've seen: before its first episode everyone's level, so no place (round 5). */
export const countedYet = (g: GameView) => g.from !== null && g.through >= g.from;

/** The line under your place: points, your streak now, or who's still in. */
export function yourLine(g: GameView, names?: Record<number, GameLabel> | null): string {
  const me = g.you;
  if (!me) return "Not on the table yet";
  if (!countedYet(g)) return g.draftSoon ? "No team yet" : g.from === null ? "Starts with its phase" : `Starts with ${epName({ episode: "Episode", ep: "Episode", names }, g.from, "short")}`;
  // Last one standing (round e3p): still in with lives, or when you went out, never "streak 0" for a seat that's out.
  if (g.gameType === "pickem" && me.lives !== undefined) return me.outAt != null ? `Out Ep ${me.outAt}${me.total ? ` · best streak ${me.total}` : ""}` : [`Still in`, me.lives != null ? `${me.lives} ${me.lives === 1 ? "life" : "lives"}` : null, me.week ? `${me.week} in a row` : null].filter(Boolean).join(" · ");
  if (g.gameType === "pickem") return `streak ${me.week ?? 0}`;
  if (g.gameType === "weekly-calls") return `${me.total} ${me.total === 1 ? "call" : "calls"} right`;
  // A line worth more than a point (step A9): its total is points.
  if (g.gameType === "weekly-bingo") return g.linePoints && g.linePoints !== 1 ? `${me.total} points` : `${me.total} ${me.total === 1 ? "line" : "lines"}`;
  if (g.gameType === "questions") return `${me.total} ${me.total === 1 ? "point" : "points"}`;
  if (g.gameType === "active-roster") return `${me.total} points`;
  const team = me.team.map((id) => g.cast.find((c) => c.id === id)).filter((c) => !!c);
  // No team of its own: before its draft, or a game in stages (its teams are its stages'; its total is the overall).
  if (!team.length) return g.draftSoon ? "No team yet" : `${me.total} ${me.total === 1 ? "point" : "points"}`;
  return `${team.filter((c) => !c.knocked).length} of ${team.length} still in`;
}

/** Your place in a game: "1st", or "T2" for a tie. */
export const placeOf = (g: GameView) => (!g.you || !countedYet(g) ? "—" : g.you.rank.startsWith("T") ? g.you.rank : ordinal(g.you.place));

/** The latest episode you've seen that has aired, on a show you follow or play: Last time and the night are about it. */
export function latestSeen(show: ShowData): number | null {
  const playing = show.games.some((g) => g.yourRole);
  if (!show.header || (!show.following && !playing)) return null;
  const n = Math.min(show.seenThrough ?? show.latestAired, show.latestAired);
  return n >= 1 ? n : null;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US").replace("-", "−");
const placeWord = (r: Pick<TableRow, "rank" | "place">) => (r.rank.startsWith("T") ? r.rank : ordinal(r.place));
/** A one-episode game's name in plain words: its kind, without the episode it was named for ("Who survives? Ep 7" → "Who survives?"). */
export const quickName = (name: string) => kindOf(name).replace(/[\s·]*\b(ep|episode)\s*\d+$/i, "");
const sqAt = (g: GameView, playerId: string, n: number): Square | null => g.plays.rows[playerId]?.find((s) => s.episode === n) ?? null;

// ---------- reading a game's night ----------

/** How each seat moved over episode `n` (up positive), by player id: the engine's places before it (GameView.was), else, for a game
 *  ranked by points the server counts (calls, bingo, answers), their totals before it ranked the same way. */
function movesOf(g: GameView, n: number): Map<string, number> | null {
  if (g.through !== n || !g.plays.episodes.includes(n) || (g.from !== null && n <= g.from)) return null;
  const out = new Map<string, number>();
  if (g.was) {
    for (const r of g.table) if (g.was[r.playerId] !== undefined) out.set(r.playerId, g.was[r.playerId] - r.place);
    return out.size ? out : null;
  }
  if (!["points", "won", "race"].includes(g.plays.kind) || g.plays.episodes.indexOf(n) < 1) return null;
  const before = g.table.map((r) => {
    const s = sqAt(g, r.playerId, n);
    return { id: r.playerId, total: (s?.total ?? r.total) - (s?.points ?? 0) };
  });
  for (const r of g.table) {
    const mine = before.find((b) => b.id === r.playerId)!.total;
    out.set(r.playerId, before.filter((b) => b.total > mine).length + 1 - r.place);
  }
  return out;
}

/** A face on a card and what happened to them that night: a lineup's points, a pool's pick and how it went, a team's who left. */
type PickOf = { id: string; points?: number; night?: ReturnType<typeof nightKind>; lost?: boolean };

/** Someone's picks that night, in the game's own form. */
function picksOf(g: GameView, r: TableRow, n: number, s: Square | null): PickOf[] {
  const b = g.plays.blocks;
  if (b.includes("lineup") || b.includes("counted")) {
    const w = r.weeks.find((x) => x.episode === n);
    return w ? w.started.map((x) => ({ id: x.id, points: x.points })) : [];
  }
  if (b.includes("pick") && s?.pick) {
    const night = nightKind(s.pick);
    const out: PickOf[] = s.pick.id ? [{ id: s.pick.id, night: s.pick.correct === false ? "home" : night === "home" ? "stayed" : night }] : [];
    if (s.pick.second && !s.pick.second.void) out.push({ id: s.pick.second.id, night: s.pick.second.correct === false ? "home" : s.pick.second.correct ? "stayed" : null });
    return out;
  }
  if (b.includes("boots") || b.includes("team")) {
    const held = s?.held ?? r.team;
    const left = new Set(s?.left ?? []);
    // Who left tonight first (the news), then who's still in; anyone gone before tonight is left off.
    return [...held.filter((id) => left.has(id)).map((id) => ({ id, lost: true })), ...held.filter((id) => !left.has(id) && !faceIn(g, id)?.knocked).map((id) => ({ id }))];
  }
  // Picks scored by what they do (picks, objectives, weeks won): the latest scored episode's picks (`last`, which is the night's
  // when the game counted it), whoever went home that episode crossed; else the picks as they stand.
  if (b.includes("picks") && r.last.length && g.through === n) {
    const out = (id: string) => !!faceIn(g, id)?.knocked && faceIn(g, id)?.out === n;
    return r.last.map((id) => ({ id, ...(out(id) ? { lost: true } : {}) }));
  }
  if (r.team.length) {
    const out = (id: string) => !!faceIn(g, id)?.knocked && faceIn(g, id)?.out === n;
    return [...r.team.filter(out).map((id) => ({ id, lost: true })), ...r.team.filter((id) => !faceIn(g, id)?.knocked).map((id) => ({ id }))];
  }
  return [];
}

type Tone = "good" | "out" | "plain";
/** A tone's ink: teal for good news, live red for someone leaving (DESIGN.md's Red Is For Leaving), the foreground otherwise. */
const ink = (t: Tone) => (t === "good" ? "text-good" : t === "out" ? "text-live" : "");

/** What the night did for someone, in the game's own measure (points carry their unit), and its tone. `top`: the couch's most
 *  points that episode, which reads teal. */
function changeOf(g: GameView, s: Square | null, top: number | null = null): { text: string; unit?: string; tone: Tone } | null {
  if (!s) return null;
  const k = g.plays.kind;
  if (k === "pick" && s.pick) {
    const night = nightKind(s.pick);
    if (night === null) return { text: "Waiting", tone: "plain" };
    const words: Record<string, string> = { stayed: "Stayed", home: "Went home", missed: "Missed", forgiven: "Forgiven", bought: "Bought back", skipped: "Skipped" };
    return { text: words[night], tone: night === "stayed" || night === "forgiven" ? "good" : night === "home" ? "out" : "plain" };
  }
  if (k === "result" && s.result) return { text: `${s.result.r} ${fmt(s.result.us)}–${s.result.them === null ? "" : fmt(s.result.them)}`, tone: s.result.r === "W" ? "good" : "plain" };
  if (k === "won" && s.won) return { text: "Won it", tone: "good" };
  if (s.held) return s.left?.length ? { text: `Lost ${s.left.length}`, tone: "out" } : { text: "All safe", tone: "good" };
  if (s.points === null) return null;
  return { text: signed(s.points), unit: Math.abs(s.points) === 1 ? "point" : "points", tone: top !== null && top > 0 && s.points === top ? "good" : "plain" };
}

/** The second line's words as a game's design says them (night-rows.ts NightLine), when nobody else's night is the news. */
export function lineFor(kind: NightLine, g: GameView, s: Square | null, n: number, total: string): string {
  const me = g.you;
  if (!me) return total;
  if (kind === "opponent" && s?.result) {
    const who = s.result.against ? first(g.table.find((r) => r.playerId === s.result!.against)?.name ?? "them") : s.result.median ? "the middle score" : "a bye";
    return `vs ${who} · ${total}`;
  }
  if (kind === "target" && g.plays.target !== null) return `${fmt(me.total)} of ${fmt(g.plays.target)} to win`;
  if (kind === "lives" && g.plays.lives) return `${g.plays.lives.after[n] ?? g.plays.lives.of} of ${g.plays.lives.of} lives left`;
  if (kind === "weeks" && g.weeksWon) {
    const w = g.weeksWon[me.playerId] ?? 0;
    return `${fmt(w)} ${w === 1 ? "week" : "weeks"} won · ${total}`;
  }
  if (kind === "worth") return `Worth ${fmt(me.total)}`;
  return total;
}

/** The couch's most points in episode `n` among those it isn't waiting on (the episode sheet's "best"), or null. */
function topOf(g: GameView, n: number, waiting: Set<string>): number | null {
  const pts = g.table.filter((r) => !waiting.has(r.playerId)).map((r) => sqAt(g, r.playerId, n)?.points ?? null).filter((p): p is number => p !== null);
  return pts.length ? Math.max(...pts) : null;
}
const waitingOn = (g: GameView, n: number) => new Set((g.waiting ?? []).filter((w) => w.episode === n).map((w) => w.playerId));

/** The night's one piece of news about someone else (a pool's pick that went home, a team's loss, the couch's best night), with who. */
function couchNews(g: GameView, n: number): { who: TableRow[]; words: string } | null {
  if (g.solo === "public") return null;
  const waiting = waitingOn(g, n);
  const others = g.table.filter((r) => !r.you && !waiting.has(r.playerId));
  const at = (r: TableRow) => sqAt(g, r.playerId, n);
  const name = (r: TableRow) => first(r.name);
  const pair = (rs: TableRow[]) => (rs.length === 1 ? name(rs[0]) : `${name(rs[0])} and ${name(rs[1])}`);
  const home = others.filter((r) => {
    const s = at(r);
    return !!s?.pick && (s.pick.correct === false || nightKind(s.pick) === "home");
  });
  if (home.length) return { who: home, words: home.length > 2 ? `${home.length} picks went home` : `${pair(home)}'s ${home.length === 1 ? "pick" : "picks"} went home` };
  const lost = others.filter((r) => (at(r)?.left ?? []).length > 0);
  if (lost.length === 1) {
    const gone = (at(lost[0])?.left ?? []).map((id) => first(castName(faceIn(g, id), g)));
    return { who: lost, words: `${name(lost[0])} lost ${gone.length === 1 ? gone[0] : `${gone.length}`}` };
  }
  if (lost.length > 1) return { who: lost, words: `${lost.length} of the couch lost someone` };
  const top = topOf(g, n, waiting);
  const best = top !== null && top > 0 ? g.table.filter((r) => !waiting.has(r.playerId) && at(r)?.points === top) : [];
  // Everyone level on the night says nothing about anyone.
  if (best.length && best.length < g.table.filter((r) => !waiting.has(r.playerId)).length && g.plays.kind !== "pick" && g.plays.kind !== "result") {
    const pts = top;
    const rest = best.filter((r) => !r.you);
    // Short enough for a row beside three faces: "Ada had the night", "Ada +2 had the night", "You and riley had the night".
    const many = (rs: TableRow[]) => (rs.length <= 2 ? pair(rs) : `${name(rs[0])} +${rs.length - 1}`);
    const who = rest.length === best.length ? `${many(best)} had the night` : !rest.length ? (pts != null ? `Your ${signed(pts)} was the couch's best` : "Your night was the couch's best") : rest.length === 1 ? `You and ${name(rest[0])} had the night` : `You and ${rest.length} others had the night`;
    return { who: rest.length ? rest : best, words: who };
  }
  return null;
}

interface Night {
  g: GameView;
  n: number;
  /** The game counted episode `n` (else the card is your standing alone). */
  played: boolean;
  moves: Map<string, number> | null;
  news: boolean;
}

function nightOf(g: GameView, n: number): Night {
  const played = g.through === n && g.plays.episodes.includes(n) && countedYet(g);
  const moves = played ? movesOf(g, n) : null;
  const me = g.you;
  const s = me && played ? sqAt(g, me.playerId, n) : null;
  const moved = me ? (moves?.get(me.playerId) ?? 0) : 0;
  // News for you: a place moved, a pick that went home, someone of yours left, a week won, a matchup decided.
  const news = played && (moved !== 0 || (!!s?.pick && nightKind(s.pick) !== "stayed") || (s?.left ?? []).length > 0 || !!s?.won || !!s?.result);
  return { g, n, played, moves, news };
}

// ---------- the motion: what changed, once per episode ----------


/** How a place moved: a teal caret up, a bone one down, a muted dash held; nothing when it can't be said. */
function Moved({ by, small, motion }: { by: number | null | undefined; small?: boolean; motion?: boolean }) {
  if (by === null || by === undefined) return null;
  if (by === 0) return null;
  const up = by > 0;
  return (
    <span data-moved={by} aria-label={`${up ? "up" : "down"} ${Math.abs(by)}`} className={`type-num inline-flex flex-none items-center gap-0.5 ${up ? "text-good" : "text-foreground"} ${small ? "text-[12px]" : "text-[17px]"} ${motion ? "nn-caret-in" : ""}`}>
      <svg viewBox="0 0 10 8" aria-hidden className={`${small ? "size-2" : "size-2.5"} ${up ? "" : "rotate-180"}`}>
        <path d="M5 0 10 8H0z" fill="currentColor" />
      </svg>
      {Math.abs(by)}
    </span>
  );
}

// ---------- faces ----------

/** A pick's face wearing its result: points under a starter; a check or a cross on a pool's pick; a lost castaway greyed and crossed. */
function PickFace({ g, p, size, onOpen, motion, named }: { g: GameView; p: PickOf; size: number; onOpen?: (id: string) => void; motion?: boolean; named?: boolean }) {
  const c = faceIn(g, p.id);
  const gone = p.lost || p.night === "home";
  const badge = p.lost ? "home" : p.night && p.night !== "skipped" ? p.night : null;
  const face = (
    <span className="relative block flex-none" style={{ width: size, height: size }}>
      <Face src={c?.photo ?? null} name={c?.name} className="block size-full rounded-[3px] text-xs" />
      {gone && <i aria-hidden className={`absolute inset-0 rounded-[3px] bg-background/55 ${motion ? "nn-lost" : ""}`} />}
      {badge && (
        <span className={`absolute ${size >= 32 ? "-right-1 -top-1" : "-right-1.5 -top-1.5"} ${motion && gone ? "nn-cross-in" : ""}`}>
          <NightBadge kind={badge} className={size >= 32 ? "size-4" : "size-3.5"} />
        </span>
      )}
    </span>
  );
  const label = `${castName(c, g)}${p.points !== undefined ? `, ${signed(p.points)}` : gone ? ", went home" : p.night === "stayed" ? ", stayed" : ""}`;
  const body = (
    <>
      {face}
      {p.points !== undefined && <small className={`type-num mt-1 block text-center leading-none ${size >= 32 ? "text-detail" : "text-badge"} ${p.points > 0 ? "" : "text-muted-foreground"}`}>{signed(p.points)}</small>}
      {named && p.points === undefined && <small className="mt-1 block max-w-16 truncate text-center text-[12px] leading-none text-muted-foreground">{first(castName(c, g))}</small>}
    </>
  );
  return onOpen ? (
    <button type="button" data-night-face={p.id} aria-label={label} onClick={() => onOpen(p.id)} className="nd-press flex flex-none flex-col items-center">
      {body}
    </button>
  ) : (
    <span role="img" aria-label={label} className="flex flex-none flex-col items-center">
      {body}
    </span>
  );
}

/** A row of picks, capped: the first `max` and "+n". */
function Picks({ g, picks, size, max, onOpen, motion, named, points = true }: { g: GameView; picks: PickOf[]; size: number; max: number; onOpen?: (id: string) => void; motion?: boolean; named?: boolean; points?: boolean }) {
  if (!picks.length) return null;
  const shown = picks.slice(0, max).map((p) => (points ? p : { ...p, points: undefined }));
  return (
    <span className="flex items-start gap-1.5">
      {shown.map((p) => (
        <PickFace key={p.id} g={g} p={p} size={size} onOpen={onOpen} motion={motion} named={named} />
      ))}
      {picks.length > max && (
        <span className="type-num grid flex-none place-items-center text-detail text-muted-foreground" style={{ height: size }}>
          +{picks.length - max}
        </span>
      )}
    </span>
  );
}

// ---------- the five rows ----------

/** Everyone, or the top five, or the top three, the one just ahead of you and you, in the table's order ("gap" where places jump). */
export function fiveOf(table: TableRow[]): (TableRow | "gap")[] {
  if (table.length <= 5) return table;
  const i = table.findIndex((r) => r.you);
  if (i < 5) return table.slice(0, 5);
  return [...table.slice(0, 3), ...(i - 1 > 3 ? (["gap"] as const) : []), table[i - 1], table[i]];
}

/** Everyone's night: a row each (place, how they moved, face, name, their picks, the night's change), you on the raised fill. */
function Everyone({ g, n, open, mineAbove = false, ranked = true, names }: { g: GameView; n: number; open: (d: Door) => void; mineAbove?: boolean; ranked?: boolean; names?: Record<number, GameLabel> | null }) {
  const moves = movesOf(g, n);
  const top = topOf(g, n, waitingOn(g, n));
  const rows = fiveOf(g.table);
  const waiting = new Set((g.waiting ?? []).filter((w) => w.episode === n).map((w) => w.playerId));
  const strangers = g.solo === "public";
  return (
    <div data-night-everyone={g.leagueId} className="flex flex-col">
      {rows.map((r, i) =>
        r === "gap" ? (
          <span key={`gap-${i}`} aria-hidden className="flex h-6 items-center justify-center border-t border-border text-detail leading-none tracking-[0.3em] text-muted-foreground">
            ···
          </span>
        ) : (
          <EveryoneRow key={r.playerId} g={g} r={r} n={n} top={top} moved={moves?.get(r.playerId)} behind={waiting.has(r.playerId)} quiet={strangers && !r.you} bare={mineAbove && r.you} ranked={ranked} open={open} names={names} />
        )
      )}
      {g.table.length > 5 && (
        <button type="button" data-night-all={g.leagueId} onClick={() => open({ kind: "episode", episode: n, game: g.leagueId })} className="nd-press flex min-h-11 items-center gap-1 border-t border-border text-body-small font-semibold">
          See all {g.table.length}
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      )}
    </div>
  );
}

function EveryoneRow({ g, r, n, top, moved, behind, quiet, bare, ranked, open, names }: { g: GameView; r: TableRow; n: number; top: number | null; moved: number | undefined; behind: boolean; quiet: boolean; bare: boolean; ranked: boolean; open: (d: Door) => void; names?: Record<number, GameLabel> | null }) {
  const s = sqAt(g, r.playerId, n);
  const picks = quiet || behind || bare ? [] : picksOf(g, r, n, s);
  const change = behind ? null : changeOf(g, s, top);
  return (
    <button
      type="button"
      data-night-row={r.playerId}
      data-night-you={r.you || undefined}
      disabled={quiet}
      onClick={() => open({ kind: "person", playerId: r.playerId, episode: n, game: g.leagueId })}
      className={`flex min-h-12 items-center gap-2 border-t py-1.5 text-left ${r.you ? "-mx-2.5 w-[calc(100%+20px)] rounded-[3px] border-transparent bg-secondary px-2.5" : "w-full border-border"}`}
    >
      {ranked && (
        <>
          <span className="type-num w-7 flex-none text-right text-num-row text-muted-foreground">{r.rank}</span>
          <span className="w-6 flex-none">
            <Moved by={moved} small />
          </span>
        </>
      )}
      <Avatar id={r.userId ?? r.playerId} name={r.name} size={26} bot={r.bot} />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-row font-semibold leading-tight">{r.you ? "You" : r.name}</b>
        {behind && <small className="mt-0.5 block truncate text-detail text-muted-foreground">Hasn&apos;t watched {epName({ episode: "Episode", ep: "Ep", names }, n, "short")} yet</small>}
      </span>
      {picks.length > 0 && <Picks g={g} picks={picks} size={24} max={3} />}
      {change && <b className={`type-num min-w-12 flex-none whitespace-nowrap text-right text-num-row ${ink(change.tone)}`}>{change.text}</b>}
    </button>
  );
}

// ---------- a game's row ----------

/**
 * A game's night as one row, led by the game (the user, 2026-11-21: "too much emphasis on the place you're within the game; more on
 * the game name and length"): its name in caps and its length on the first line, your picks and the news on the second; on the
 * right the night's change, your place small under it. A one-episode game leads with who won it instead (QuickCard). The whole row
 * opens everyone's night in place, which ends with the game's page.
 */
type RowProps = {
  attach?: (el: HTMLDivElement | null) => void;
  data: Record<string, string | undefined>;
  open: boolean;
  opens: boolean;
  onToggle: () => void;
  name: string;
  dot: string;
  length?: string | null;
  second: ReactNode;
  right: ReactNode;
  children?: ReactNode;
};

function Row({ attach, data, open, opens, onToggle, name, dot, length, second, right, children }: RowProps) {
  return (
    <div ref={attach} {...data} data-night-open={open ? "open" : "closed"} className="border-t border-border first:border-t-0">
      <button type="button" data-night-toggle onClick={onToggle} disabled={!opens} aria-expanded={opens ? open : undefined} className="nd-press flex min-h-16 w-full items-center gap-3 py-2 text-left disabled:cursor-default">
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="flex min-w-0 max-w-full items-center gap-2">
              <i className="size-2 flex-none rounded-full" style={{ background: dot }} aria-hidden />
              <b className="type-head min-w-0 truncate" data-night-name>
                {name}
              </b>
            </span>
            {length && (
              <small className="flex-none whitespace-nowrap text-detail text-muted-foreground" data-night-length>
                {length}
              </small>
            )}
          </span>
          <span className="mt-1.5 flex min-h-[22px] min-w-0 items-center gap-2">{second}</span>
        </span>
        <span className="flex flex-none flex-col items-end gap-1">{right}</span>
        {opens && <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />}
      </button>
      {open && (
        <div data-night-well className="mb-2.5 rounded-[4px] bg-card px-2.5 pb-1 pt-1">
          {children}
        </div>
      )}
    </div>
  );
}

/** The open well's last row: the game's own page. */
function GamePageLink({ seasonId, leagueId, name }: { seasonId: string; leagueId: string; name: string }) {
  return (
    <NavLink href={paths.gamePage(seasonId, leagueId)} data-game={leagueId} className="nd-press flex min-h-11 items-center gap-1 border-t border-border text-body-small font-semibold">
      <span className="min-w-0 truncate">{name}&apos;s page</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

/** How long a game runs, in the show's words, and what's left of it at episode `n`: "Season · 7 left", "Eps 4–9 · 3 left",
 *  "From Ep 4", "Ends Ep 9" on its last. */
export function lengthOf(g: GameView, show: ShowData, n: number): string {
  const ep = show.words.ep;
  const last = g.to ?? episodesOf(show);
  const left = last - n;
  const span = g.to === null ? (g.from !== null && g.from > 1 ? `From ${epName(show.words, g.from, "tag")}` : "Season") : `${ep}s ${g.from ?? 1}–${g.to}`;
  return left > 0 ? `${span} · ${left} left` : g.to === null ? span : `Ended ${epName(show.words, g.to, "tag")}`;
}

// ---------- a sport's longer games: today's card (sports keep today's Tonight; show-games-build.md) ----------

/** The night's change as a game's design says it (night-rows.ts NightChange); `changeOf` is the plain reading. */
function changeFor(kind: NightChange, g: GameView, s: Square | null, n: number): ReturnType<typeof changeOf> {
  const plain = changeOf(g, s, topOf(g, n, waitingOn(g, n)));
  if (kind === "lives" && g.plays.lives) {
    const before = g.plays.lives.after[n - 1] ?? g.plays.lives.of;
    const after = g.plays.lives.after[n] ?? before;
    const lost = before - after;
    return lost > 0 ? { text: lost === 1 ? "Lost a life" : `Lost ${lost} lives`, tone: "out" } : { text: "No lives lost", tone: "good" };
  }
  if (kind === "week" && s?.won) return { text: "Won the week", tone: "good" };
  if (g.page?.main === "worth" && plain) return { ...plain, unit: undefined };
  if (kind === "lines" && plain?.unit && s?.points != null && (g.linePoints ?? 1) === 1) return { ...plain, unit: Math.abs(s.points) === 1 ? "line" : "lines" };
  return plain;
}

/** A place as a broadcast number flip: the old one slides up and out as the new one rises in (only while `play`); `from` while it
 *  waits to come into view. */
function PlaceFlip({ from, to, state }: { from: string | null; to: string; state: "still" | "waiting" | "play" }) {
  if (state === "still" || !from || from === to) return <>{to}</>;
  if (state === "waiting") return <>{from}</>;
  return (
    <span className="relative inline-grid overflow-hidden align-bottom" aria-label={to}>
      <span aria-hidden className="nn-flip-out col-start-1 row-start-1">
        {from}
      </span>
      <span aria-hidden className="nn-flip-in col-start-1 row-start-1">
        {to}
      </span>
    </span>
  );
}

/** One longer game's night as a row; open, everyone's night (yours among them), See all and the game's page. */
/** `parent`: a game in stages, whose night is the stage that played it (`night`'s game): the row says the parent's name, length and
 *  overall place, and the stage's faces, change and news, its name on the second line. */
function NightCard({ night, name, show, parent = null, open: openDoor }: { night: Night; name: string; show: ShowData; parent?: GameView | null; open: (d: Door) => void }) {
  const { g, n, played } = night;
  const whole = parent ?? g;
  const [open, setOpen] = useState(false);
  const seasonId = show.header?.seasonId ?? "";
  const me = g.you;
  const s = me && played ? sqAt(g, me.playerId, n) : null;
  const moved = me && night.moves ? night.moves.get(me.playerId) : undefined;
  // How this kind of game says its night (night-rows.ts: a design for every main block the grammar can give a spec).
  const d = nightRowOf(g.page?.main);
  const picks = d.faces === "plays" && me && played ? picksOf(g, me, n, s) : [];
  const change = played ? changeFor(d.change, g, s, n) : null;
  const news = played ? couchNews(g, n) : null;
  const opens = played && g.table.length > 1;
  const [attach, motion] = useOnce(whole.leagueId, n, played && (!!moved || picks.some((p) => p.lost || p.night === "home")));
  const playing = motion === "play";
  const from = me && moved && !parent ? ordinal(me.place + moved) : null;
  // A team game ranks by points (who's still in is its faces); head to head by its record; the rest in their own words.
  const team = g.plays.blocks.includes("boots") || g.plays.blocks.includes("team");
  // (A pick scored by what it does counts points, not a pool's streak.)
  const pointsPick = g.gameType === "pickem" && g.plays.kind === "points";
  const measure = g.plays.kind === "result" && me?.record ? `${me.record.wins}–${me.record.losses}${me.record.ties ? `–${me.record.ties}` : ""}` : (team || pointsPick) && me && countedYet(g) ? `${fmt(me.total)} points` : yourLine(g, show.words.names);
  const line = news ? news.words : parent ? (parent.you ? `${fmt(parent.you.total)} pts overall` : yourLine(parent, show.words.names)) : played ? lineFor(d.line, g, s, n, measure) : yourLine(g, show.words.names);
  return (
    <Row
      attach={attach}
      data={{ "data-night-card": whole.leagueId, "data-night-news": night.news ? "yes" : "no" }}
      open={open}
      opens={opens}
      onToggle={() => opens && setOpen((o) => !o)}
      name={name}
      dot={gameInk(whole.gameName)}
      // A game in stages names the stage that played (with what's left of the game) where another game says its span.
      length={parent ? [g.name.startsWith(`${parent.name} · `) ? g.name.slice(parent.name.length + 3) : g.name, lengthOf(whole, show, n).split(" · ")[1]].filter(Boolean).join(" · ") : lengthOf(whole, show, n)}
      second={
        <>
          {picks.length > 0 && <Picks g={g} picks={picks} size={22} max={4} motion={playing} points={false} />}
          <small data-night-news-line className={`min-w-0 truncate text-detail ${news ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
            {line}
          </small>
        </>
      }
      right={
        <>
          {change && (
            <b data-night-change className={`type-num whitespace-nowrap text-num leading-none ${ink(change.tone)}`}>
              {change.text}
              {change.unit && <small className="ml-0.5 font-sans text-[12px] font-semibold text-muted-foreground">{change.unit}</small>}
            </b>
          )}
          {/* Your place, small, and how it moved (a co-op game has none: the couch wins or loses together). */}
          {d.place && (
            <span className="flex items-center gap-1 whitespace-nowrap text-[12px] leading-none text-muted-foreground">
              <b className="type-num text-num-row font-normal text-foreground" data-night-place>
                <PlaceFlip from={from} to={placeOf(whole)} state={motion} />
              </b>
              {!parent && (motion !== "waiting" || !moved) && <Moved by={moved} small motion={playing} />}
            </span>
          )}
        </>
      }
    >
      {d.open === "matchups" && g.plays.kind === "result" ? (
        <EpisodeGames g={g} episode={n} unit={show.words.episode.toLowerCase()} onOpen={(pid) => openDoor({ kind: "matchup", playerId: pid, episode: n, game: g.leagueId })} />
      ) : (
        <Everyone g={g} n={n} open={openDoor} ranked={d.place} names={show.words.names} />
      )}
      <GamePageLink seasonId={seasonId} leagueId={whole.leagueId} name={name} />
    </Row>
  );
}

// ---------- the night's one-episode games ----------

/** Who won, as a face or two and words, teal when it's you: a one-episode game's (and an extra's) headline. */
function Winner({ faces, words, you }: { faces: { id: string; name: string; bot?: boolean }[]; words: string; you: boolean }) {
  const shown = faces.slice(0, 3);
  return (
    <span className="flex items-center gap-2" data-night-winner>
      {shown.length > 0 && (
        <span className="flex flex-none items-center" aria-hidden>
          {shown.map((f, i) => (
            <span key={f.id} className="rounded-[4px] ring-2 ring-background" style={{ marginLeft: i ? -6 : 0, zIndex: shown.length - i }}>
              <Avatar id={f.id} name={f.name} size={22} bot={f.bot} />
            </span>
          ))}
        </span>
      )}
      <b className={`whitespace-nowrap text-row font-semibold leading-none ${you ? "text-good" : ""}`}>{words}</b>
    </span>
  );
}

/** A one-episode game that played episode `n` (the archive's: a finished game isn't in the running read), as a row led by who won
 *  it; your place and points small under the name; open, its everyone's night from its own read. */
function QuickCard({ a, show, n, open: openDoor }: { a: ArchivedGame; show: ShowData; n: number; open: (d: Door) => void }) {
  const [open, setOpen] = useState(false);
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const q = useSeasonGame(seasonId, couchId, a.leagueId, open);
  const g = q.data?.games[0];
  const opens = a.players > 1;
  const youWon = a.winners.some((w) => w.you) && !a.level && !a.nobody;
  // Who won, in words: you, you and whom, whoever won; level, or nobody.
  const names = [...a.winners].sort((x, y) => Number(y.you) - Number(x.you)).map((w) => (w.you ? "You" : first(w.name)));
  // (The faces say who else: "You won" beside three faces is a shared win, and the second line says T1.)
  const words = a.nobody ? "Nobody scored" : a.level ? `All ${a.players} level` : a.winners.some((w) => w.you) ? "You won" : names.length === 1 ? `${names[0]} won` : names.length === 2 ? `${names[0]} and ${names[1]} won` : `${names.length} tied for 1st`;
  const name = quickName(a.kind);
  return (
    <Row
      data={{ "data-night-quick": a.leagueId }}
      open={open}
      opens={opens}
      onToggle={() => opens && setOpen(!open)}
      name={name}
      dot={gameInk(a.gameName)}
      second={
        <small className="min-w-0 truncate text-detail text-muted-foreground">
          {a.you && !a.nobody ? `You ${placeWord(a.you)} of ${a.players} · ${fmt(a.you.total)} ${a.you.total === 1 ? "point" : "points"}` : a.you ? `${a.players} played` : "You didn't play"}
        </small>
      }
      right={<Winner faces={a.nobody || a.level ? [] : a.winners.map((w) => ({ id: w.id, name: w.name, bot: w.bot }))} words={words} you={youWon} />}
    >
      {g ? <Everyone g={g} n={n} open={openDoor} names={show.words.names} /> : <div aria-busy className="h-24 animate-pulse" />}
      <GamePageLink seasonId={seasonId} leagueId={a.leagueId} name={name} />
    </Row>
  );
}

// ---------- bingo and trivia: every episode's, not a game ----------

/**
 * Bingo and trivia, in Last time (the user, 2026-11-21: they come with every episode for everyone who follows the show, so they're
 * not games: "just an expander to reveal the moments that hit and who got bingo; trivia, the questions and answers and who got it
 * right"). One quiet row that opens in place. Bingo: the moments that happened across the couch's cards, who got a line (first
 * named). Trivia: once you've played this week's round, each question, its answer and who got it right (never anyone's wrong
 * answer); before, only the way to play it, so nothing's spoiled. Nothing when nobody played either.
 */
/** `part="bingo"`: only the night's bingo (Tonight A 2.0 draws trivia as its own plate: show/tonight/sections.tsx Trivia). */
export function EpisodeExtras({ show, n, part }: { show: ShowData; n: number; part?: "bingo" }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const seasonId = show.header?.seasonId ?? null;
  const couchId = show.couch?.id ?? null;
  const on = !!seasonId && n > 0 && !show.readOnly;
  const bingo = useEpisodeBingo(seasonId, couchId, n, on);
  const trivia = useTrivia(seasonId, show.solo ? null : couchId, on && part !== "bingo");
  const b = bingo.data;
  const t = part === "bingo" ? undefined : trivia.data;
  const cards = (b?.people ?? []).filter((p) => p.ticked > 0);
  // Who got bingo: a line that counts, or one still settling (a square waiting on the couch's say), as the closed row's "first" counts.
  const lines = cards.filter((p) => p.lines > 0 || p.waiting > 0);
  const hit = b?.hit ?? [];
  const theirs = t?.couch ?? [];
  const playedTrivia = !!t?.played;
  const last = t?.last?.questions.length ? t.last : null;
  // Once this week's is played, last week's lists only what this week didn't ask again (a season airing can ask who left first each
  // week): the same question twice reads as one quiz shown twice (the step's check, PFD 1).
  const lastAsked = last ? last.questions.filter((q) => !(playedTrivia && t!.questions.some((x) => x.id === q.id))) : [];
  const tally = t?.tally ?? null;
  // Trivia is always on (the gallery pass, part 4): the row shows whenever the round has questions, or there's a round to read back.
  const hasTrivia = !!t && (t.questions.length > 0 || !!last || !!tally);
  const canPlay = !!t && t.questions.length > 0 && !playedTrivia;
  if (!on || !seasonId || (!cards.length && !hasTrivia)) return null;
  const triviaTarget = { seasonId, couchId: show.solo ? null : couchId };
  const openable = cards.length > 0 || playedTrivia || !!last || !!tally;
  const nameOf = (id: string, name: string) => (id === me.id ? "you" : first(name));
  const firstLine = b?.first ? nameOf(b.first.userId, b.first.name) : null;
  // The closed row's words: who got bingo, how trivia went for you (or what's waiting, and who's played it).
  const bingoWords = cards.length ? (firstLine ? `${firstLine === "you" ? "You" : firstLine} got bingo` : hit.length ? `${hit.length} ${hit.length === 1 ? "moment" : "moments"} hit` : "No bingo") : null;
  const best = theirs[0];
  const triviaWords = playedTrivia
    ? `You got ${t!.played!.score} of ${t!.played!.of}${best ? ` · ${first(best.name)} ${best.score}` : ""}`
    : canPlay
      ? `${t!.questions.length} ${t!.questions.length === 1 ? "question" : "questions"} to play${best ? ` · ${first(best.name)} got ${best.score}` : ""}`
      : last
        ? `Last time you got ${last.score} of ${last.of}`
        : null;
  const summary = [bingoWords, cards.length ? triviaWords?.replace(/^You got/, "trivia") : triviaWords].filter(Boolean).join(" · ");
  const title = cards.length && hasTrivia ? "Bingo and trivia" : cards.length ? "Bingo" : "Trivia";
  const label = (s: string) => <p className="type-label mb-1.5 text-muted-foreground">{s}</p>;
  const couchOf = (ids: string[]) => ids.flatMap((id) => (last?.couch.find((p) => p.userId === id) ? [{ userId: id, name: last.couch.find((p) => p.userId === id)!.name }] : []));
  // A round's answers, this week's or the last: the right one with its face (✓ when it was yours, else what you said), and the couch
  // who got it, by face (never anyone's wrong answer).
  type Answered = { id: string; lead: string; what: string | null; answer: { label: string; photo: string | null }; yours: string | null; right: boolean; got: { userId: string; name: string }[] };
  const answers = (list: Answered[], data: string) => (
    <ol className="flex flex-col gap-3">
      {list.map((q) => (
        <li key={q.id} {...{ [data]: q.id }} data-right={q.right ? "yes" : "no"}>
          <p className="text-detail leading-snug text-muted-foreground">
            {q.lead}
            {q.what ? ` ${q.what}` : ""}
          </p>
          <p className="mt-1 flex items-center gap-2">
            {q.answer.photo && <Face src={q.answer.photo} name={q.answer.label} className="size-7 flex-none rounded-[3px] text-xs" />}
            <b className="min-w-0 flex-1 text-row font-semibold leading-tight">
              {q.answer.label}
              {q.right && <Check className="ml-1 inline size-4 align-[-2px] text-good" aria-label="You got it" />}
            </b>
            {q.got.length > 0 && (
              <span className="flex flex-none items-center gap-1" aria-label={`Also right: ${q.got.map((x) => first(x.name)).join(", ")}`}>
                <Check className="size-3.5 text-good" aria-hidden />
                {q.got.slice(0, 4).map((x) => (
                  <Avatar key={x.userId} id={x.userId} name={x.name} size={20} />
                ))}
              </span>
            )}
          </p>
          {/* A miss said in words, never red (a quiz, not a failure): the bold name is the right answer, this line is yours. */}
          {!q.right && (
            <small className="mt-0.5 flex items-center gap-1 text-detail text-muted-foreground">
              <X className="size-3.5 flex-none" aria-hidden />
              {q.yours ? `Not your answer: you said ${q.yours}` : "You skipped it"}
            </small>
          )}
        </li>
      ))}
    </ol>
  );
  return (
    <div data-episode-extras={open ? "open" : "closed"} data-extras-title={title} className="border-t border-border">
      <div className="flex min-h-14 items-center gap-2">
        <button
          type="button"
          data-episode-extras-toggle
          onClick={() => (openable ? setOpen(!open) : openTrivia(triviaTarget))}
          aria-expanded={openable ? open : undefined}
          className="nd-press flex min-h-14 min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="min-w-0 flex-1">
            <b className="block text-row font-semibold">{title}</b>
            {summary && <small className="block truncate text-detail text-muted-foreground">{summary}</small>}
          </span>
          {openable ? (
            <ChevronDown className={`size-4 flex-none text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden />
          ) : (
            !canPlay && <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          )}
        </button>
        {canPlay && (
          <Btn className="h-10 flex-none px-4" data-trivia-play onClick={() => openTrivia(triviaTarget)}>
            Play
          </Btn>
        )}
      </div>
      {open && openable && (
        <div data-episode-extras-body className="mb-3 rounded-[4px] bg-card px-3 py-3 [&>section+section]:mt-3 [&>section+section]:border-t [&>section+section]:border-border [&>section+section]:pt-3">
          {cards.length > 0 && (
            <section data-episode-bingo-hits>
              {label(`Bingo · ${epName(show.words, n, "tag")}`)}
              {hit.length ? (
                <ul className="flex flex-wrap gap-1.5" aria-label="Moments that hit">
                  {hit.map((h) => (
                    <li key={h.key} className="rounded-[3px] bg-secondary px-2 py-1 text-detail leading-tight">
                      {h.label}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-detail text-muted-foreground">No moment settled as happened yet.</p>
              )}
              <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body-small">
                {lines.length ? (
                  lines.map((p) => (
                    <span key={p.userId} className="flex items-center gap-1.5">
                      <Avatar id={p.userId} name={p.name} size={20} />
                      <b className="font-semibold">{nameOf(p.userId, p.name) === "you" ? "You" : first(p.name)}</b>
                      <small className="text-detail text-muted-foreground">
                        {p.lines ? `${p.lines} ${p.lines === 1 ? "line" : "lines"}` : "a line, settling"}
                        {b?.first?.userId === p.userId ? " · first" : ""}
                      </small>
                    </span>
                  ))
                ) : (
                  <span className="text-muted-foreground">Nobody got bingo</span>
                )}
              </p>
              <button type="button" onClick={() => openBingo({ seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo })} className="nd-press mt-1 flex min-h-11 items-center gap-1 text-body-small font-semibold">
                The couch&apos;s cards
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
              </button>
            </section>
          )}
          {playedTrivia && t && (
            <section data-episode-trivia>
              {label("Trivia · this week")}
              {answers(
                t.questions.map((q) => {
                  const yours = t.played!.answers[q.id];
                  return {
                    id: q.id,
                    lead: q.lead,
                    what: q.what,
                    answer: q.options.find((o) => o.key === q.answer) ?? { label: q.answer, photo: null },
                    yours: q.options.find((o) => o.key === yours)?.label ?? yours ?? null,
                    right: yours === q.answer,
                    got: theirs.filter((x) => x.right?.includes(q.id)),
                  };
                }),
                "data-trivia-question"
              )}
            </section>
          )}
          {last && (
            <section data-trivia-last>
              {label(lastAsked.length ? (last.episode ? `${epName(show.words, last.episode, "tag")}'s answers` : "Last week's answers") : last.episode ? `${epName(show.words, last.episode, "tag")}'s round` : "Last week")}
              <p className={`text-body-small ${lastAsked.length ? "mb-2.5" : ""}`} data-trivia-last-score>
                <b className="font-semibold">
                  You got {last.score} of {last.of}
                </b>
                {last.couch.length > 0 && <span className="text-muted-foreground"> · {last.couch.map((p) => `${first(p.name)} ${p.score}`).join(" · ")}</span>}
              </p>
              {lastAsked.length > 0 &&
                answers(
                  lastAsked.map((q) => ({ ...q, got: couchOf(q.couch) })),
                  "data-trivia-last-question"
                )}
            </section>
          )}
          {tally && (
            <section data-trivia-tally>
              {label(`${tally.label} so far`)}
              <ol className="flex flex-col">
                {tally.people.slice(0, 6).map((p, i) => (
                  <li key={p.userId} data-trivia-tally-person={p.you ? "you" : first(p.name)} className="flex min-h-9 items-center gap-2">
                    <span className="text-num-row w-4 flex-none text-muted-foreground tabular-nums">{i + 1}</span>
                    <Avatar id={p.userId} name={p.name} size={20} />
                    <b className="min-w-0 flex-1 truncate text-row font-semibold">{p.you ? "You" : first(p.name)}</b>
                    <span className="flex-none text-body-small tabular-nums">
                      <b className="font-semibold">{p.right} right</b>
                      <span className="text-muted-foreground"> of {p.of}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

// ---------- the section ----------

/** A group's label inside the section: "One-episode games", "Longer games". */
const GroupLabel = ({ children }: { children: ReactNode }) => <p className="type-label pb-1.5 text-muted-foreground">{children}</p>;

/** Block 4: the night in two groups, the shortest first (the user, 2026-11-21): the one-episode games that played it, each led by who
 *  won, and the longer games, soonest to end first, each led by its name and length. Someone who only watches has none of it (bingo
 *  and trivia come with every episode: Last time's EpisodeExtras). */
/** `inChapter`: inside Tonight's You last watched chapter (docs/PLAN-tonight-e.md), whose heading names the episode: a small
 *  "Your games" label instead of its own heading. */
export function YourNight({ show, open, inChapter = false }: { show: ShowData; open: (d: Door) => void; inChapter?: boolean }) {
  const n = latestSeen(show);
  const playing = show.games.some((g) => g.yourRole);
  const seasonId = show.header?.seasonId ?? "";
  // The board's people, one colour each across the couch (people-look.tsx), as on a game's page.
  const look = usePeopleLook((show.play ?? []).flatMap((g) => g.table.map((r) => ({ id: r.userId ?? r.playerId, name: r.name }))));
  const couchId = show.couch?.id ?? null;
  const archive = useSeasonArchive(seasonId, couchId, null, !!seasonId && playing);
  const [quickAll, setQuickAll] = useState(false);
  if (!n || !show.header) return null;
  // Someone who only watches: no game's night (bingo and trivia are Last time's, for everyone).
  if (!playing) return null;
  if (!show.play) return <div aria-busy className="mx-4 mt-[26px] h-[150px] animate-pulse rounded-[4px] bg-card" />;
  // Round 3: one-episode games aren't in the running read once over; the archive has them.
  // An archived game is history: the Games tab's Archive has it, never Tonight.
  const games = show.play.filter((g) => !g.stageOf && !g.archived && !oneGame(g) && !(g.over && g.to !== null));
  // Each game by its own name (one name a game: the census's first answer).
  const sportName = (g: GameView) => ownName(g);
  const early = show.episodes?.episodes.find((e) => e.number === n)?.stage === "early";
  // The longer games, soonest to end first (a game to the season's end, last); four rows, then the rest folded into one.
  const endOf = (g: GameView) => g.to ?? episodesOf(show) + 1;
  // A game in stages: its night is the stage that played the episode (each stage is a game of its own in the read, `stageOf` its parent).
  const stageOn = (g: GameView) => (g.page?.main === "stages" ? (show.play ?? []).find((x) => x.stageOf === g.leagueId && x.from !== null && x.from <= n && (x.to === null || x.to >= n)) ?? null : null);
  const ordered = games.map((g) => ({ ...nightOf(stageOn(g) ?? g, n), parent: stageOn(g) ? g : null })).sort((x, y) => endOf(x.parent ?? x.g) - endOf(y.parent ?? y.g));
  // Your pace: games held at your mark while later episodes are out.
  const behind = n < show.latestAired;
  const quick = (archive.data?.pages[0]?.games ?? []).filter((a) => a.ended === n && a.from === a.to && !!a.you);
  const quickShown = quickAll || quick.length <= 3 ? quick : quick.slice(0, 2);
  const firsts = quick.filter((a) => a.you && a.you.place === 1 && !a.level && !a.nobody).length;
  const short = quick.length > 0;
  return (
    // Early results (the final ones land at noon the next day): every number here is so far, said once.
    <Block
      title={inChapter ? undefined : `Your games after ${epName(show.words, n, "short")}`}
      aside={inChapter ? undefined : <Stamp words={early ? "Early" : behind ? "Your pace" : "Final"} quiet={early || behind} />}
      className={inChapter ? "!mt-[22px]" : ""}
    >
      {inChapter && (
        <p className="mb-2 flex items-center justify-between gap-2 type-label text-muted-foreground">
          Your games after {epName(show.words, n, "short")}
          <Stamp words={early ? "Early" : behind ? "Your pace" : "Final"} quiet={early || behind} />
        </p>
      )}
      <div data-your-night={n} className="flex flex-col">
        {short && (
          <div data-night-group="one-episode">
            {ordered.length > 0 && <GroupLabel>One-episode games</GroupLabel>}
            {quickShown.map((a) => (
              <QuickCard key={a.leagueId} a={a} show={show} n={n} open={open} />
            ))}
            {quick.length > quickShown.length && (
              <button type="button" data-night-quick-fold={quick.length} onClick={() => setQuickAll(true)} className="nd-press flex min-h-14 w-full items-center gap-2 border-t border-border text-left">
                <b className="min-w-0 flex-1 truncate text-row font-semibold">{`${quick.length - quickShown.length} more${firsts ? ` · you won ${firsts} of ${quick.length}` : ""}`}</b>
                <ChevronDown className="size-4 flex-none text-muted-foreground" aria-hidden />
              </button>
            )}
          </div>
        )}
        {ordered.length > 0 && (
          <div data-night-group="longer" className={short ? "mt-5" : undefined}>
            {short && <GroupLabel>{show.header.show.kind === "sport" ? "Longer games" : "Season games"}</GroupLabel>}
            {/* Tonight's board (board.tsx; game-glance.md): a row a game, everyone on its rail, opening in place to the night. A sport's
                games keep today's cards (sports keep today's: show-games-build.md). */}
            {show.header.show.kind === "sport" ? (
              ordered.map((x) => <NightCard key={(x.parent ?? x.g).leagueId} night={x} name={sportName(x.parent ?? x.g)} show={show} parent={x.parent} open={open} />)
            ) : (
            <LookProvider look={look}>
              {/* One name per game (show-games-journey.md, round 1): its own name; its kind is the small word on its card and page. */}
              <GameBoard show={show} n={n} open={open} games={ordered.map((x) => ({ g: x.g, parent: x.parent, name: (x.parent ?? x.g).solo === "public" ? "Everyone" : (x.parent ?? x.g).name }))} />
            </LookProvider>
            )}
          </div>
        )}
      </div>
    </Block>
  );
}

/** The board's stamp: Final, or Early (results so far), or Your pace (held at your mark). */
function Stamp({ words, quiet }: { words: string; quiet: boolean }) {
  return (
    <span data-board-stamp={words} className={`type-caption inline-flex h-[22px] items-center rounded-[4px] px-2 text-[12px] tracking-[0.04em] ${quiet ? "text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--edge)]" : "bg-secondary text-foreground"}`}>
      {words}
    </span>
  );
}

// ---------- the couch's games, for someone who watches ----------

/**
 * In You last watched, for someone who plays no game on the show (the user's yes, 2026-11-28, decisions.md: "Someone who watches sees
 * the couch's games"): the couch's games here that are still on, each read at your own mark by the server (couchOthers, the castaway
 * sheet's read), so nothing past the episode you've seen. A row a game: its night in its own words ("sam had the night", "jordan's
 * pick went home"), who leads; it opens to everyone's standing. A game you could still join says so; joining is above, with the
 * next episode.
 */
export function CouchGames({ show, open }: { show: ShowData; open: (d: Door) => void }) {
  const n = latestSeen(show);
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const playing = show.games.some((g) => g.yourRole);
  const on = !playing && !!n && !!couchId && !show.solo && !show.readOnly;
  const sport = show.header?.show.kind === "sport";
  // A show's board keeps an ended game until it's archived (BACKLOG 576 (f)); a sport's rows are what's still on.
  const others = useCouchOthers(seasonId, on ? couchId : null, !sport);
  const joins = useCouchGames(couchId, on);
  const [joining, setJoining] = useState<JoinGame | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const look = usePeopleLook((others.data?.games ?? []).flatMap((g) => g.table.map((r) => ({ id: r.userId ?? r.playerId, name: r.name }))));
  if (!on || !n) return null;
  const games = (others.data?.games ?? []).filter((g) => !g.stageOf && !oneGame(g));
  if (!games.length) return null;
  // A show's: Tonight's board as the couch's (show games slice 3; the mock's tonight-watch): who leads in place of you, the night's
  // best, each row opening in place to the night and the way into the game. A sport's keeps today's rows.
  if (!sport) {
    const early = show.episodes?.episodes.find((e) => e.number === n)?.stage === "early";
    const behind = n < show.latestAired;
    // Join where your place would be (BACKLOG 576 (h)), from the episode a new player starts at; Ask or Asked where the game asks.
    const joinOf = new Map((joins.data?.games ?? []).filter((j) => j.seasonId === seasonId && !j.ended && !j.you?.playing).map((j) => [j.leagueId, j]));
    const fromOf = (j: JoinGame) => (j.ownPace ? epName(show.words, n + 1, "short") : j.underway ? epName(show.words, j.latest + 1, "short") : null);
    const joinOn = (id: string) => {
      const j = joinOf.get(id);
      return j && couchId ? <JoinChip couchId={couchId} g={j} from={fromOf(j)} onJoin={setJoining} /> : null;
    };
    return (
      <section data-couch-games={n} className="mt-[22px] px-4">
        <p className="mb-2 flex items-center justify-between gap-2 type-label text-muted-foreground">
          The couch&rsquo;s games after {epName(show.words, n, "short")}
          <Stamp words={early ? "Early" : behind ? "Your pace" : "Final"} quiet={early || behind} />
        </p>
        <LookProvider look={look}>
          <GameBoard show={show} games={games.map((g) => ({ g, parent: null, name: g.name }))} n={n} open={open} watcher join={joinOn} />
        </LookProvider>
        {couchId && <JoinGameSheet couchId={couchId} game={joining} onOpenChange={(o) => !o && setJoining(null)} />}
      </section>
    );
  }
  const joinable = new Set((joins.data?.games ?? []).filter((j) => j.seasonId === seasonId && !j.ended && !j.you?.playing && (j.mode === "open" || (j.mode === "ask" && !!j.you?.letIn))).map((j) => j.leagueId));
  return (
    <section data-couch-games={n} className="mt-[22px] px-4">
      <p className="mb-1 type-label text-muted-foreground">The couch&rsquo;s games</p>
      {games.map((g) => {
        const counted = countedYet(g);
        const news = g.through === n && g.plays.episodes.includes(n) && counted ? couchNews(g, n) : null;
        const lead = counted ? g.table.filter((r) => r.place === 1) : [];
        const line = news?.words ?? (counted ? `${g.table.length} playing` : "Not started yet");
        const name = ownName(g);
        return (
          <Row
            key={g.leagueId}
            data={{ "data-couch-game": g.leagueId }}
            open={opened === g.leagueId}
            opens={counted && g.table.length > 0}
            onToggle={() => setOpened((o) => (o === g.leagueId ? null : g.leagueId))}
            name={name}
            dot={gameInk(g.gameName)}
            length={lengthOf(g, show, n)}
            second={
              <small className={`min-w-0 truncate text-detail ${news ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                {line}
                {joinable.has(g.leagueId) && <span className="font-normal text-muted-foreground"> · open to join</span>}
              </small>
            }
            right={
              lead.length > 0 && (
                <span className="flex flex-col items-end leading-none">
                  <b className="whitespace-nowrap text-row font-bold">{lead.length === 1 ? first(lead[0].name) : `${lead.length} tied`}</b>
                  <small className="mt-1 text-[12px] text-muted-foreground">{lead.length === 1 ? "leads" : "for first"}</small>
                </span>
              )
            }
          >
            <Everyone g={g} n={n} open={open} ranked names={show.words.names} />
          </Row>
        );
      })}
    </section>
  );
}

// ---------- the next episode's quick games you could join ----------

/** In Next · Ep N+1: the couch's quick games for it that you're not in (who's in, when it locks, Join), at most two; someone who only
 *  watches, with no quick game to join, gets one season game still open to them. */
export function JoinRows({ show, ep }: { show: ShowData; ep: number }) {
  const couchId = show.couch?.id ?? null;
  const seasonId = show.header?.seasonId ?? null;
  const playing = show.games.some((g) => g.yourRole);
  const q = useCouchGames(couchId, !!couchId && !show.solo && !show.readOnly);
  const [joining, setJoining] = useState<JoinGame | null>(null);
  if (!couchId || !seasonId) return null;
  const open = (q.data?.games ?? []).filter((g) => g.seasonId === seasonId && !g.ended && !g.you?.playing && (g.mode === "open" || (g.mode === "ask" && !!g.you?.letIn)));
  const quick = open.filter((g) => g.span && g.span.from === g.span.to && g.span.from === ep);
  const season = !playing && !quick.length ? open.filter((g) => !(g.span && g.span.from === g.span.to)).slice(0, 1) : [];
  const rows = [...quick.slice(0, 2), ...season];
  if (!rows.length) return null;
  return (
    <>
      {/* The Games tab's rows (BACKLOG 241, the user's yes, 2026-11-21): one game looks the same on both tabs. */}
      {rows.map((g) => {
        const quickOne = !!g.span && g.span.from === g.span.to;
        return (
          <LaunchRow
            key={g.leagueId}
            data={{ "data-join-row": g.leagueId }}
            dot={quickOne ? undefined : gameInk(g.gameName)}
            name={quickOne ? quickName(g.name) : ownName(g)}
            length={quickOne ? null : g.span ? `${show.words.ep}s ${g.span.from}–${g.span.to}` : "Season"}
            href={paths.gamePage(seasonId, g.leagueId)}
            second={
              <>
                <People faces={g.faces.map((f) => ({ id: f.userId, name: f.name }))} />
                <small className="min-w-0 truncate text-detail text-muted-foreground">{quickOne ? `${askOf(g)} · before you watch` : startWords(g, show.words.ep, show.words.names)}</small>
              </>
            }
            right={<JoinButton couchId={couchId} g={g} onJoin={setJoining} />}
          />
        );
      })}
      {quick.length > 2 && (
        <NavLink href={paths.show(seasonId, "games")} className="nd-press flex min-h-11 items-center gap-1 border-t border-border text-body-small font-semibold text-muted-foreground">
          {quick.length - 2} more on the Games tab
          <ChevronRight className="size-4" aria-hidden />
        </NavLink>
      )}
      <JoinGameSheet couchId={couchId} game={joining} onOpenChange={(o) => !o && setJoining(null)} />
    </>
  );
}
