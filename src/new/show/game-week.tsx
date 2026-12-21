"use client";

import { startWord } from "@/lib/sports/make-game";
import { bySlots, slotsFor, slotWord } from "./slot-words";
import { statWords } from "@/lib/sports/box-words";
import { useWeekShow } from "../sports/week-show";
import { ShowButton } from "../sports/scores";
import { airTime, dayOf, timeOf } from "../clock";
import { epName } from "@/lib/game/show-words";
import { raceStep } from "@/lib/sports/race";
import { matchSlots } from "@/lib/lineup-slots";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { PriceEnd } from "./price-end";
import { Check, ChevronDown, ChevronRight, EyeOff, Lock, MessageCircleQuestion, Trophy, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { bets as betWrites, moves as moveWrites, type GameView, type TableRow, type WaiverWeek } from "../data";
import type { ShowData } from "../screens/show-space";
import { Avatar, Faces } from "../ui/bars";
import { ordinal } from "../games";
import { Btn, Chip } from "../ui/parts";
import { Segmented } from "../settings/controls";
import { toast } from "../ui/toast";
import type { SideBet } from "@/lib/game/week-view";
import { signed } from "./lineup-sheet";
import { castName, faceIn, first, openMoves } from "./moves";
import { Face } from "./parts";
import { liveWords, oneGame, recordWords, scoreWords, type WeekCard, type WeekSide, weekShowOf } from "./this-week";
import { num, recordWords as recordSaid } from "@/lib/game/glance";

// The parts a game's own page leads with (the design round's step 2: docs/design-round/step2-game-page-spec.md): This week (the
// matchup: you and who you play, each with a record, the starters, the one state line and the move), the side bets row and its
// sheet (call, post, settle), Your team, and the matchup sheet's body (two lineups on one points scale: data round 3's B, the
// why of a week). Lower Third: faces and condensed numbers over the show's art, one plate for the move only while it's due.

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US").replace("-", "−");
/** Who the odd one out plays: the others' middle score, or in a categories game the others' middle in each category (no score). */
const middleOf = (g: GameView, cap = true) => (g.categories ? `${cap ? "T" : "t"}he others' middle` : `${cap ? "T" : "t"}he middle score`);

/** Ink for a tag on a colour read from the show's art: plate ink on a light one, white on a dark one. */
export function inkOn(colour: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour.trim());
  const rgb = m ? [m[1], m[2], m[3]].map((h) => parseInt(h, 16) / 255) : (colour.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map((n) => Number(n) / 255);
  if (rgb.length < 3) return "var(--plate-foreground)";
  const [r, g, b] = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "var(--plate-foreground)" : "#ffffff";
}

// ---------- This week ----------

/** One side of the matchup, centred toward the other so the two read as one figure: their face, name and record (and their seed),
 *  and (a show's few) their starters under them. */
function Side({ g, s, faces, small, compact = false, proj = null, points = null }: { g: GameView; s: WeekSide; faces: string[] | "hidden" | null; small: boolean; compact?: boolean; proj?: { value: number | null; of: boolean } | null; points?: string | null }) {
  return (
    <div className="flex min-w-0 flex-col items-center text-center" data-week-side={s.playerId}>
      <Avatar id={s.userId ?? s.playerId} name={s.name} size={compact ? 44 : 56} />
      <b className={`type-caption mt-2 max-w-full leading-[.95] [overflow-wrap:anywhere] ${compact ? "text-[22px]" : "text-[26px]"}`}>{s.name}</b>
      <span className={`type-num mt-1 text-muted-foreground ${compact ? "text-body-small" : "text-row"}`} data-week-record aria-label={g.categories?.by === "categories" && s.record ? `${s.record.split("–").map((n, i) => `${n} ${["categories won", "lost", "tied"][i]}`).join(", ")}` : undefined}>
        {s.record ?? ""}
        {s.seed !== null && <span className="ml-1.5 tracking-[0.04em]">· Seed {s.seed}</span>}
      </span>
      {/* Lane 6 part 8: the week being played, its points so far in the score bug's size (the shape's live state). */}
      {points !== null && (
        <b className="type-score mt-1 text-[30px] leading-none" data-week-points={points}>
          {points}
        </b>
      )}
      {/* Lane 6 part 6 (l6-p6-s3-shape.md): the side's projected total in upright plain figures and worded "proj" (lane 6 part 10: the italic score face is for points scored), never a score's size; "of" once the
          week's games are on. "–" for a side whose starters are hidden. */}
      {proj && (
        <span className="mt-1 text-detail leading-none text-muted-foreground" data-week-proj={proj.value ?? "hidden"}>
          <span className={`tabular-nums text-foreground/90 ${proj.of ? "text-detail" : "text-[20px] font-semibold"}`}>{proj.value === null ? "–" : proj1(proj.value)}</span> proj
        </span>
      )}
      {small && faces && <Starters g={g} faces={faces} count={s.name === "You" ? (g.lineup?.slots ?? undefined) : undefined} className="mt-2.5 justify-center" />}
    </div>
  );
}

/** A sport's positions in the order a lineup card reads them (quarterback first, defense last); anything else after, as given. */
export const POSITION_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "OP", "K", "PK", "DEF", "DST", "D/ST", "PG", "SG", "G", "SF", "PF", "F", "C", "UTIL"];
const byPosition = (g: GameView, ids: string[]) =>
  [...ids].sort((a, b) => {
    const pa = POSITION_ORDER.indexOf((faceIn(g, a)?.role ?? "").toUpperCase()), pb = POSITION_ORDER.indexOf((faceIn(g, b)?.role ?? "").toUpperCase());
    return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
  });

/** Starters as faces (a sport's with their position under each); "hidden": the other side before it locks (dashed places). */
function Starters({ g, faces, count, className = "" }: { g: GameView; faces: string[] | "hidden"; count?: number; className?: string }) {
  const slots = Array.isArray(faces) ? slotsFor(faces, g.lineup?.lineupSlots) : new Map<string, string>();
  if (faces === "hidden") {
    const n = count ?? g.lineup?.slots ?? 2;
    return (
      <span role="img" aria-label="Their lineup shows when it locks" className={`flex gap-1 ${className}`} data-week-hidden>
        {Array.from({ length: Math.min(n, 4) }, (_, i) => (
          <span key={i} className="grid size-[30px] place-items-center rounded-[2px] border border-dashed border-edge text-muted-foreground">
            {i === 0 && <Lock className="size-3" aria-hidden />}
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className={`flex flex-wrap gap-1 ${className}`} data-week-starters>
      {count !== undefined &&
        Array.from({ length: Math.max(0, count - faces.length) }, (_, i) => <span key={`gap-${i}`} aria-label="A place still to fill" className="size-[30px] rounded-[2px] border border-dashed border-foreground/60" />)}
      {(slots.size ? bySlots(faces, g.lineup?.lineupSlots) : byPosition(g, faces)).map((id) => {
        const c = faceIn(g, id);
        // A sport's starter by the slot he fills (the flex as W/R/T; K, D/ST: round e3n), else his position.
        const word = slots.get(id) ?? slotWord(c?.role);
        return (
          <span key={id} className="flex w-[32px] flex-col items-center">
            <Face src={c?.photo ?? null} name={c?.name} out={c?.knocked} className="size-[30px] rounded-[2px] text-detail" />
            {word && <span className="mt-0.5 whitespace-nowrap text-badge font-bold tracking-[0.02em] text-muted-foreground">{word}</span>}
          </span>
        );
      })}
    </span>
  );
}

/** Lane 6 part 6 (l6-p6-s3-shape.md, the block): a sport's two lineups read across, slot by slot, each starter's face, surname and
 *  number, the slot between (the before frames' two strips of 18 unnamed faces couldn't be read QB against QB). Theirs hidden until
 *  kickoff: a hatched place each, no name and no time (a kickoff would name his team). No numbers: the sheet has them. */
function PairStrip({ g, mine, theirs, live = null, hidden = 0 }: { g: GameView; mine: string[]; theirs: string[] | "hidden" | null; live?: NonNullable<GameView["weekLive"]>["players"] | null; /** Theirs kept secret till each kicks off (lane 6 part 9). */ hidden?: number }) {
  const blank = (id: string): Line => ({ id, points: 0, why: [] });
  const shown = Array.isArray(theirs);
  const pairs = (pairLines(g, mine.map(blank), (shown ? theirs : mine).map(blank), false) ?? []).map((p) => (shown ? p : { ...p, b: null }));
  // Lane 6 part 10 (the part 9 check: muted grey meant three things): muted is one thing, a settled pair's lower number. A pair with
  // a man still playing, to come or hidden has no verdict yet: both full ink (a bye counts nothing).
  // The part 10 check: one weight rule with the sheet, the pair's higher bold even while it's played, the lower regular.
  const scoreOf = (l: Line | null) => {
    const st = l ? live?.[l.id] : null;
    return !st ? null : st.state === "live" || st.state === "final" ? (st.points ?? 0) : st.state === "bye" ? 0 : null;
  };
  const settledOf = (l: Line | null) => ["final", "bye"].includes((l ? live?.[l.id]?.state : null) ?? "");
  const half = (l: Line | null, end: boolean, lower = false, settled = false) => {
    if (!l)
      return (theirs === "hidden" || hidden > 0) && end ? (
        <span className="flex items-center justify-between gap-1.5" aria-hidden>
          <span className="held-hatch h-2.5 w-14 rounded-[1px]" />
          <span className="held-hatch size-6 flex-none rounded-[2px]" />
        </span>
      ) : (
        <span className={`text-detail text-muted-foreground ${end ? "text-left" : "text-right"}`}>–</span>
      );
    const c = faceIn(g, l.id);
    const face = <Face src={c?.photo ?? null} name={c?.name} out={c?.knocked} className="size-6 flex-none rounded-[2px] text-badge" />;
    // His number under his surname, in plain figures (the part 9 check: "#17 20.3" read as two scores, "C. MCCAFF…" cut for it).
    const name = (
      <span className={`flex min-w-0 flex-1 flex-col ${end ? "items-start" : "items-end"}`}>
        <b className="max-w-full truncate text-row font-semibold leading-none">{castName(c, g)}</b>
        {c?.number && <span className="mt-0.5 text-badge leading-none tabular-nums text-muted-foreground">#{c.number}</span>}
      </span>
    );
    // Lane 6 part 9 (the main session's call: the standard fantasy matchup view): in a week counted as it's played, each starter's
    // points beside the slot once his game has started (a red dot while it's on), his projection muted before kickoff, a bye said.
    const st = live?.[l.id] ?? null;
    const pr = st?.state === "pre" && g.projFor === g.weekLive?.episode ? (c?.projected ?? null) : null;
    const num = !st ? null : st.state === "live" || st.state === "final" ? (
      <span className="flex flex-none items-center gap-1" data-week-pair-points={st.state}>
        {st.state === "live" && <i aria-label="playing now" data-week-live-dot className="size-1.5 rounded-full bg-live" />}
        <b className={`type-num text-num-row leading-none ${lower ? (settled ? "font-normal text-muted-foreground" : "font-normal") : ""}`}>{proj1(st.points ?? 0)}</b>
      </span>
    ) : st.state === "pre" ? (
      // A projection never reads as a score: upright plain figures in ink and its word (lane 6 part 10: muted is a settled pair's
      // lower alone; the italic score face is for points scored).
      <span className="flex-none text-badge leading-none text-muted-foreground" data-week-pair-points="pre">
        {pr !== null ? (
          <>
            <span className="text-detail tabular-nums text-foreground/90">{proj1(pr)}</span> proj
          </>
        ) : (
          "–"
        )}
      </span>
    ) : st.state === "bye" ? (
      <span className="type-kicker flex-none text-muted-foreground" data-week-pair-points="bye">Bye</span>
    ) : (
      // The shield's own mark in his points' place (the main session on part 9: a blank row didn't say what Show would show).
      <span className="flex flex-none items-center text-muted-foreground" role="img" aria-label="score hidden" data-week-pair-points="held">
        <EyeOff className="size-4" aria-hidden />
      </span>
    );
    return <span className="flex min-w-0 items-center gap-1.5">{end ? [num && <span key="n" className="mr-1">{num}</span>, name, <span key="f">{face}</span>] : [<span key="f">{face}</span>, name, num && <span key="n" className="ml-1">{num}</span>]}</span>;
  };
  return (
    <div className="mt-3" data-week-pairs>
      {pairs.map((p, i) => {
        const a = scoreOf(p.a), b = scoreOf(p.b);
        const both = a !== null && b !== null && a !== b;
        const done = settledOf(p.a) && settledOf(p.b);
        return (
          <div key={`${p.slot}-${i}`} className="grid min-h-9 grid-cols-[1fr_44px_1fr] items-center gap-1.5 border-t border-border/60 py-0.5" data-week-pair={p.slot}>
            {half(p.a, false, both && a! < b!, done)}
            <span className="type-label text-center text-muted-foreground">{p.slot}</span>
            {half(p.b, true, both && b! < a!, done)}
          </div>
        );
      })}
    </div>
  );
}

/** Whether a lineup can still change: not locked, and (a sport's week) a player of yours whose game hasn't kicked off. One rule for the
 *  page and the matchup sheet (lane 6 part 10: Fan's page offered "Change your lineup" with every game of his kicked off). */
export function lineupChangeable(l: GameView["lineup"] | null | undefined): boolean {
  if (!l || l.locked) return false;
  const games = Object.values(l.games ?? {});
  return !games.length || games.some((x) => !x.locked && !x.bye);
}

/** A projection to one place always ("14.0" in a column of tenths, never "14": the check's P2). */
const proj1 = (n: number) => n.toFixed(1).replace("-", "−");

/** A side's projected total for the week the projections are for (each starter's at this game's table), or null. */
function projTotal(g: GameView, ids: string[] | "hidden" | null, n: number | null): number | null {
  if (!Array.isArray(ids) || !ids.length || n === null || g.projFor !== n) return null;
  // A starter with no game this week projects nothing (the part 8 check: a bye's projection counted in the side's total).
  const bye = (id: string) => g.weekLive?.players[id]?.state === "bye" || !!g.lineup?.games?.[id]?.bye;
  const xs = ids.filter((id) => !bye(id)).map((id) => faceIn(g, id)?.projected).filter((x): x is number => x != null);
  return xs.length ? Math.round(xs.reduce((t, x) => t + x, 0) * 10) / 10 : null;
}

/** A plate for a result you're seeing for the first time (the news): the week's tag in its result's tone, never yellow. */
function NewsPlate({ last, onOpen, words }: { last: NonNullable<WeekCard["last"]>; onOpen: () => void; words: ShowData["words"] }) {
  const tone = last.result === "win" ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground";
  return (
    <button type="button" data-open-last data-week-news onClick={onOpen} className="nd-press mt-3 block w-full text-left">
      <span className="flex min-h-[52px] overflow-hidden rounded-[3px] bg-plate text-plate-foreground shadow-plate">
        <span className={`tag-cut type-caption flex flex-none items-center whitespace-nowrap py-1 pl-3 pr-[26px] text-row tracking-[0.04em] ${tone}`}>
          {epName(words, last.episode, "tag")}
        </span>
        <span className="tag-tuck flex min-w-0 flex-1 flex-col justify-center py-2 pl-[26px] pr-3">
          <b className="type-head">{last.line.replace(`${epName(words, last.episode, "tag")} · `, "").replace(/(\d)–(\d)/g, "$1–\u2060$2")}</b>
          <span className="mt-[3px] text-detail leading-[1.3] text-plate-muted">{last.open ? `Not final: ${last.open} can still change theirs` : "See how it went"}</span>
        </span>
        <span className="grid w-11 flex-none place-items-center">
          <ChevronRight className="size-[22px]" aria-hidden />
        </span>
      </span>
    </button>
  );
}

/** A picked player's surname and, under it in plain figures, their number (athlete-last-name-number: "Kelce" over "#87"; the
 *  lineup slot's pattern, so a number never reads as a score beside it). */
function PickName({ name, number }: { name: string; number: string | null }) {
  return (
    <span className="flex w-full flex-col items-center">
      <span className="w-full truncate text-detail font-semibold leading-tight">{name}</span>
      {number && <span className="text-badge leading-none tabular-nums text-muted-foreground">#{number}</span>}
    </span>
  );
}

/** This week: the matchup over the show's art (or your place and gap), its one state line, the move while it's due, last week. */
export function WeekBlock({ g, w, colour, note, move, reveal, revealHere = false, news, onMatchup, onLast, words, league = null }: { g: GameView; w: WeekCard; colour: string | null; note?: string | null; move: ReactNode; reveal: ReactNode; /** The page draws the held week's reveal (this-week.ts weekShowOf): the card's own Show stays off. */ revealHere?: boolean; news?: boolean; onMatchup: (episode: number | null) => void; onLast: (episode: number, playerId?: string) => void; words: ShowData["words"]; league?: string | null }) {
  const small = (g.lineup?.slots ?? 2) <= 4;
  // A sport's lineup of five or more reads as one paired table under smaller heads (lane 6 part 6).
  const paired = !small && w.kind === "matchup" && !!w.mine && !!w.them && w.mine.some((id) => !!faceIn(g, id)?.role);
  const pYou = paired ? projTotal(g, w.mine, w.episode) : null;
  // Theirs partly secret: no projected total from the few shown (the part 9 check: "31.5 proj" from 3 of 9).
  const pThem = paired && !w.theirsHidden ? projTotal(g, w.theirs, w.episode) : null;
  const projOn = paired && (pYou !== null || pThem !== null) && w.tone !== "behind" && w.tone !== "early";
  // A side with no total to project (theirs partly secret) says nothing, never "– proj".
  const projOf = (v: number | null) => (projOn && (v !== null || !w.score) ? { value: v, of: !!w.score } : null);
  const champion = w.champion;
  // When the page opened, read once (a kickoff already past is never "next").
  const [openedAt] = useState(() => Date.now());
  // Lane 6 part 8 (the shape's live state): the week counted as it's played, its points a side and each starter's game.
  const live = paired && g.weekLive && g.weekLive.episode === w.episode ? g.weekLive : null;
  const anyLive = !!live && Object.values(live.players).some((x) => x.state === "live");
  // The tag row's words for a sport's week under way: LIVE while a game of the matchup is on, else its next kickoff.
  const kicks = paired ? [...Object.values(live?.players ?? {}).map((x) => (x.state === "pre" ? x.at : null)), ...(!live && g.lineup?.games && g.lineup.episode === w.episode ? Object.values(g.lineup.games).map((x) => (!x.locked ? x.at : null)) : [])] : [];
  const nextKick = kicks.filter((x): x is string => !!x).map((x) => Date.parse(x)).filter((t) => t > openedAt).sort((a, b) => a - b)[0] ?? null;
  // Begun and held for you: the whole week (not shown yet), or a game kicked off since you showed it.
  // Lane 6 part 9: while the week counts for you, only a game of a starter's still held asks for a Show.
  const begunHeld = paired && g.weekBegun && g.weekBegun.episode === w.episode && (!live || Object.values(live.players).some((x) => x.state === "held")) ? g.weekBegun : null;
  // One Show a page (lane 6 part 48): the card's own only where the page draws no reveal of the week.
  const weekShow = !!begunHeld && !!league && weekShowOf(w.tone, { revealEp: revealHere ? w.episode ?? 0 : null, begunHeld: true }) === "week";
  // The part 10 check: in a week that counts, the Show names whose score it shows ("Show Broncos D/ST"), never the whole week.
  const heldNames = live ? (w.mine ?? []).filter((id) => live.players[id]?.state === "held").map((id) => castName(faceIn(g, id), g)) : [];
  const sportTag = anyLive ? "Live" : nextKick !== null && (live || begunHeld) ? `Next game ${airTime(nextKick)}` : null;
  const [tag, ...rest0] = w.label.split(" · ");
  const rest = sportTag ? [sportTag] : rest0;
  const label = w.them ? `Open the matchup: you, ${w.you.record ?? ""}, against ${w.them.name}, ${w.them.record ?? ""}` : "Open your week";
  return (
    <section className="relative px-4 pb-1" data-week-card data-week-tone={w.tone} data-week-kind={w.kind}>
      <p className="flex min-h-7 items-center gap-2.5" data-week-label>
        {tag && (
          <span className="tag-cut gp-tag-in type-caption flex h-7 flex-none items-center bg-quiet-tag pl-2.5 pr-[22px] text-row tracking-[0.04em] text-quiet-tag-foreground" style={colour ? { background: colour, color: inkOn(colour) } : undefined}>
            {tag}
          </span>
        )}
        <span className="flex min-w-0 items-center gap-1.5 truncate text-row font-semibold text-foreground/85" data-week-tag-words>
          {anyLive && <i className="size-1.5 flex-none rounded-full bg-live" aria-hidden />}
          {rest.join(" · ")}
        </span>
      </p>
      {champion ? (
        <button type="button" data-open-matchup onClick={() => onMatchup(w.episode)} className="nd-press mt-3 flex w-full items-center gap-3 text-left">
          <Avatar id={champion.userId ?? champion.playerId} name={champion.name} size={56} />
          <span className="min-w-0">
            <b className="type-caption block text-[30px] italic leading-[.95]">{champion.name === "You" ? "You won it" : `${champion.name} won it`}</b>
            <span className="type-num mt-1 block text-num-row text-muted-foreground">{champion.record}</span>
          </span>
        </button>
      ) : w.kind === "matchup" ? (
        <button type="button" data-open-matchup onClick={() => onMatchup(w.episode)} aria-label={label} className="nd-press mx-auto mt-3 grid w-full max-w-[340px] grid-cols-[1fr_auto_1fr] items-start gap-1">
          <Side g={g} s={w.you} faces={w.mine} small={small} compact={paired} proj={projOf(pYou)} points={live ? (w.score?.you ?? null) : null} />
          {/* The centre: "vs", or a live dot while a game of the matchup is on (the score bug's grammar: each side's number under it). */}
          {live ? (
            <span className="mt-[18px] flex h-[19px] items-center justify-center" data-week-centre={anyLive ? "live" : "vs"}>
              {anyLive ? <i aria-label="Live" className="size-1.5 rounded-full bg-live" /> : <span className="type-caption text-[19px] tracking-[0.06em] text-foreground/70">vs</span>}
            </span>
          ) : (
            <span className="type-caption mt-[18px] text-[19px] tracking-[0.06em] text-foreground/70">{w.score ? `${w.score.you}–${w.score.them}` : "vs"}</span>
          )}
          {w.them ? (
            <Side g={g} s={w.them} faces={w.theirs} small={small} compact={paired} proj={projOf(pThem)} points={live ? (w.score?.them ?? null) : null} />
          ) : (
            <div className="flex min-w-0 flex-col items-center text-center">
              <span className="type-caption grid size-14 place-items-center rounded-[3px] border border-dashed border-edge text-row text-muted-foreground">–</span>
              <b className="type-caption mt-2 text-[22px] leading-[.95] text-muted-foreground">{w.stand === "median" ? (g.categories ? "The others' middle" : "The middle score") : "A bye"}</b>
              <span className="mt-1 text-detail leading-snug text-muted-foreground">{w.stand === "median" ? (g.categories ? "Odd one out: beat the others' middle in each category" : "Odd one out: beat the others' middle score") : "Nobody to play"}</span>
            </div>
          )}
        </button>
      ) : (
        <button type="button" data-open-matchup onClick={() => onMatchup(w.episode)} aria-label={label} className="nd-press mt-3 flex w-full items-center gap-3 text-left">
          <Avatar id={w.you.userId ?? w.you.playerId} name="You" size={56} />
          <b className="type-caption text-[26px] leading-[.95]" data-week-big={w.big ? "" : undefined}>{w.big ?? (w.kind === "solo" ? "Your season" : "You")}</b>
        </button>
      )}
      {/* The draft under way: your picks so far (lane 6 part 21). */}
      {w.kind === "standing" && w.label === "The draft" && !!w.mine?.length && (
        // Each pick's face with its name (a face over "QB" alone said nothing to who it was).
        <ul className="mt-3 flex gap-3" data-week-picks aria-label="Your picks so far">
          {w.mine.map((id) => {
            const c = faceIn(g, id);
            return (
              <li key={id} className="flex w-16 flex-col items-center gap-1 text-center">
                <Face src={c?.photo ?? null} name={c?.name} className="size-10 rounded-[2px] text-detail" />
                <PickName name={castName(c, g)} number={c?.number ?? null} />
              </li>
            );
          })}
        </ul>
      )}
      {/* Lane 6 part 22 (S7): a question of several picks, your picks as named faces; once settled, each one's points or a dash. A
          one-game draft's team the same way (part 32), each one's points as they count (`scored`; nothing under them while held). */}
      {!!w.picks?.length && (
        <ul className="mt-3 flex gap-3" data-week-picks="answers" aria-label="Your picks">
          {w.picks.map((p) => {
            const c = faceIn(g, p.id);
            return (
              <li key={p.id} data-pick-right={p.right === null ? "" : String(p.right)} className={`flex flex-col items-center gap-1 text-center ${w.picks!.some((x) => x.stat) ? "w-[76px]" : "w-16"} ${p.right === false ? "opacity-60" : ""}`}>
                <Face src={c?.photo ?? p.photo} name={c?.name ?? p.name} className="size-10 rounded-[2px] text-detail" />
                <PickName name={c ? castName(c, g) : p.name} number={c?.number ?? null} />
                {/* The stat the game is about, so far (the main session, 12-21: the data lover's biggest gap); open scores only. */}
                {p.stat && (
                  <span className={`whitespace-nowrap text-detail tabular-nums leading-none ${p.stat.lead ? "font-semibold text-foreground" : "text-muted-foreground"}`} data-pick-stat={p.stat.line}>
                    {p.stat.line}
                  </span>
                )}
                {p.scored !== undefined ? (
                  p.scored !== null && <b className="type-num text-num-row leading-none" data-pick-scored={p.scored}>{num(p.scored)}</b>
                ) : (
                  p.right !== null && <b className={`type-num text-num-row leading-none ${p.right ? "text-good" : "text-muted-foreground"}`}>{p.right ? `+${p.points}` : "–"}</b>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {paired && (
        <button type="button" onClick={() => onMatchup(w.episode)} aria-label={label} className="nd-press block w-full text-left">
          <PairStrip g={g} mine={w.mine!} theirs={w.theirs} live={live?.players ?? null} hidden={w.theirsHidden ?? 0} />
          {/* The hatches said (the part 9 cold read: unlabelled, they read as loading). */}
          {!!w.theirsHidden && w.them && (
            <span className="flex items-center gap-1.5 border-t border-border/60 pt-2 text-detail text-muted-foreground" data-week-secret={w.theirsHidden}>
              <Lock className="size-3.5 flex-none" aria-hidden />
              {`${w.them.name}'s other ${w.theirsHidden} show as each game starts`}
            </span>
          )}
          {/* The table opens the sheet, said (the check's P1: it read as static beside last week's chevron). */}
          <span className="flex min-h-11 items-center justify-between border-t border-border/60 text-row font-semibold" data-week-pairs-door>
            {live ? "Each player's points" : projOn ? "Each player's projection" : "Each player's week"}
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </span>
        </button>
      )}
      {!paired && !small && w.kind === "matchup" && w.mine && w.mine.length > 0 && (
        // A sport's lineup: yours by position, theirs under it the same way once the game shows it (lane 6 part 3, the main session:
        // every fantasy app shows your opponent's lineup all week), each row under its owner's name; else theirs in one line.
        <div className="mt-3" data-week-rows>
          {w.them && Array.isArray(w.theirs) && w.theirs.length > 0 && <p className="mb-1 text-badge font-bold uppercase tracking-[0.06em] text-muted-foreground">You</p>}
          <Starters g={g} faces={w.mine} />
          {w.them && Array.isArray(w.theirs) && w.theirs.length > 0 ? (
            <div data-week-theirs>
              <p className="mb-1 mt-2.5 text-badge font-bold uppercase tracking-[0.06em] text-muted-foreground">{w.them.name}</p>
              <Starters g={g} faces={w.theirs} />
            </div>
          ) : w.them && (
            <p className="mt-2 flex items-center gap-1.5 text-detail text-muted-foreground" data-week-theirs>
              {w.theirs === "hidden" ? <Lock className="size-3.5 flex-none" aria-hidden /> : null}
              {w.theirs === "hidden" ? (w.tone === "behind" && w.episode != null ? `${w.them.name}'s lineup shows with ${epName(words, w.episode, "short")}'s results` : g.lineup?.games ? `${w.them.name}'s starters show as each game starts` : `${w.them.name}'s ${g.lineup?.slots ?? ""} show when the week locks`) : Array.isArray(w.theirs) ? `${w.them.name}'s ${w.theirs.length} are locked in · the matchup has them` : null}
            </p>
          )}
        </div>
      )}
      {w.state && (
        <p className={`mt-3 type-body text-foreground/90 ${weekShow ? "flex items-center justify-between gap-3" : ""}`} data-week-state>
          {!small && w.them ? w.state.replace(/ · [^·]*'s (shows when it locks|starters show as each game kicks off)$/, "") : w.state}
          {/* Lane 6 part 6: set, the week ahead as projected ("You're set · projected to win by 14.2"). */}
          {projOn && !w.score && pYou !== null && pThem !== null && /^You're set\b/.test(w.state) && (pYou === pThem ? " · projected even" : ` · projected to ${pYou > pThem ? "win" : "lose"} by ${proj1(Math.abs(pYou - pThem))}`)}
          {/* Lane 6 part 8: a week under way but held for you: its one Show (asked first: it counts the week as watched for you). */}
          {weekShow && begunHeld && league && <ShowButton ids={begunHeld.events} later={begunHeld.later} week={epName(words, begunHeld.episode, "short")} what={heldNames.length === 1 ? `Show ${heldNames[0]}` : heldNames.length ? `Show ${heldNames.length} hidden` : null} league={league} data={{ "data-week-show": String(begunHeld.episode) }} />}
        </p>
      )}
      {note && (
        <p className="mt-2 type-body text-foreground/90" data-week-waivers>
          {note}
        </p>
      )}
      {w.note && (
        <p className="mt-2 type-body text-muted-foreground" data-week-note>
          {w.note}
        </p>
      )}
      {reveal}
      {move}
      {w.last &&
        (news ? (
          <NewsPlate last={w.last} words={words} onOpen={() => onLast(w.last!.episode, w.last!.playerId)} />
        ) : (
          <button type="button" data-open-last onClick={() => onLast(w.last!.episode, w.last!.playerId)} className="nd-press mt-3 flex min-h-11 w-full items-center gap-2.5 border-t border-border pt-2 text-left">
            <ResultSquare r={w.last.result} />
            <span className="min-w-0 flex-1 text-row font-semibold">{w.last.line.replace(`${epName(words, w.last.episode, "tag")} · `, "")}</span>
            <span className="text-detail text-muted-foreground">
              {epName(words, w.last.episode, "tag")}
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
    </section>
  );
}

/** A week's result as the season grid squares it: W teal, L and T on the input fill, a quiet week a dash. */
export function ResultSquare({ r }: { r: "win" | "loss" | "tie" | "quiet" | "final" }) {
  // A final someone else played (a seat out of it): the title's mark, never a grey F (round e3n's check).
  if (r === "final") return <b aria-label="The final" className="grid size-6 flex-none place-items-center rounded-[2px] bg-input text-foreground"><Trophy className="size-3.5" aria-hidden /></b>;
  const t = r === "win" ? "W" : r === "loss" ? "L" : r === "tie" ? "T" : "–";
  return <b className={`type-num grid size-6 flex-none place-items-center rounded-[2px] text-num-row ${r === "win" ? "bg-good text-good-foreground" : r === "quiet" ? "border border-dashed border-edge text-muted-foreground" : "bg-input text-foreground"}`}>{t}</b>;
}

/** The waiver week in a line (an exclusive draft's): who you lost and that you're owed one, your claim once it's in, what the
 *  week gave you once it ran (and why, when it wasn't your first choice). Null when there's no week, or shared teams. */
export function waiverLine(ww: WaiverWeek | undefined, g: GameView, when: (iso: string) => string, words: ShowData["words"], short?: boolean): string | null {
  if (!ww || ww.shared || !ww.period || ww.revealFirst !== null) return null;
  const name = (id: string | undefined) => castName(faceIn(g, id ?? "") ?? ww.free.find((f) => f.id === id), g) || "someone";
  if (ww.stage === "open") {
    const spot = ww.spots.find((s) => s.addIds.length);
    if (spot) {
      const order = spot.addIds.slice(0, 2).map((id) => name(id));
      return `Your claim is in: ${order[0]} first${order[1] ? `, then ${order[1]}` : ""}${ww.period.due ? ` · claims run ${when(ww.period.due)}` : ""}`;
    }
    if (ww.replace.length) return `${name(ww.replace[0])} went home in ${epName(words, ww.period.episode, "short")}.${short ? "" : " You're owed a replacement."}`;
    return null;
  }
  if (ww.stage === "processed" && ww.run && ww.run.episode === ww.period.episode) {
    const mine = ww.run.moves.find((m) => m.you && m.add);
    if (mine?.add) {
      const why = mine.choice && mine.choice > 1 && mine.why ? `, your ${mine.why.replace(/\.?$/, ".").replace(/^(\d+\w+) choice: /, "$1 choice: ")}` : ".";
      const early = ww.period.due && Date.parse(ww.run.at) < Date.parse(ww.period.due) ? " It ran early: everyone owed one had claimed." : "";
      return `You got ${castName(faceIn(g, mine.add.id) ?? mine.add, g)}${why}${early}`;
    }
  }
  return null;
}

// ---------- side bets: the row and its sheet ----------

/** The side bets row: how many on the episode the move is for, how many you've called; for whoever runs the game, calls to settle. */
export function SideBetsRow({ g, words, onOpen, runs }: { g: GameView; words: ShowData["words"]; onOpen: () => void; runs: boolean }) {
  const b = g.bets;
  if (!b) return null;
  const open = b.bets.filter((x) => x.open);
  const played = b.bets.filter((x) => x.played);
  const ep = open[0]?.episode ?? b.postTo;
  let detail: string;
  if (runs && b.unsettled > 0) detail = `${b.unsettled} ${b.unsettled === 1 ? "call" : "calls"} to settle on ${epName(words, played[0]?.episode, "short")}${open.length ? ` · ${open.length} open on ${epName(words, ep, "short")}, you've called ${open.filter((x) => x.mine).length}` : ""}`;
  else if (open.length) detail = `${open.length} on ${epName(words, ep, "short")} · you've called ${open.filter((x) => x.mine).length}`;
  else if (played.length && played.every((x) => x.settled)) detail = `${epName(words, played[0].episode, "short")}: you called ${played.filter((x) => x.mine?.correct).length} of ${played.length} right`;
  else if (played.length) detail = `${epName(words, played[0].episode, "short")}: ${played.some((x) => x.stage === "early") ? "settled with the final results" : "waiting to be settled"}`;
  else if (b.postTo !== null) detail = `None on ${epName(words, b.postTo, "short")} yet · post one`;
  else return null;
  return (
    <button type="button" onClick={onOpen} data-side-bets-row className="nd-press mx-4 mt-1 flex min-h-[56px] w-[calc(100%-32px)] items-center gap-3 border-b border-border py-2 text-left">
      <span className="grid size-10 flex-none place-items-center rounded-[3px] bg-secondary">
        <MessageCircleQuestion className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-row font-semibold">Side bets</b>
        <small className={`mt-0.5 block text-detail ${runs && b.unsettled > 0 ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{detail}</small>
      </span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

const WORTH = [1, 2, 3, 5];

/** The side bets sheet's body: each bet (your call, everyone's once it's locked, the marks once it's settled), Settle for whoever
 *  runs the game, and Post a side bet. */
export function BetsBody({ g, words, seasonId, runs, onPerson }: { g: GameView; words: ShowData["words"]; seasonId: string; runs: boolean; onPerson?: (playerId: string) => void }) {
  const qc = useQueryClient();
  const b = g.bets;
  const refresh = () => qc.invalidateQueries({ queryKey: ["new-design", "games", seasonId] });
  if (!b) return null;
  return (
    <div className="pb-3" data-bets-sheet>
      {b.bets.length === 0 && <p className="mt-1 text-row text-muted-foreground">No side bets yet. Anyone playing can post one: a question about the next {words.episode.toLowerCase()}, worth a few points to whoever calls it.</p>}
      {[...b.bets]
        .sort((p, q) => (runs ? Number(q.played && !q.settled) - Number(p.played && !p.settled) : 0))
        .map((x) => (
          <BetItem key={x.betId} g={g} x={x} words={words} runs={runs} onSaved={refresh} onPerson={onPerson} />
        ))}
      {b.postTo !== null && <PostBet g={g} episode={b.postTo} words={words} onSaved={refresh} />}
    </div>
  );
}

function BetItem({ g, x, words, runs, onSaved, onPerson }: { g: GameView; x: SideBet; words: ShowData["words"]; runs: boolean; onSaved: () => void; onPerson?: (playerId: string) => void }) {
  const [call, setCall] = useState(x.mine?.text ?? "");
  const [busy, setBusy] = useState(false);
  const changed = call.trim() !== (x.mine?.text ?? "");
  const save = async () => {
    setBusy(true);
    try {
      if (x.mine) await moveWrites.unguess(g.leagueId, x.epId, x.betId, x.mine.id);
      if (call.trim()) await moveWrites.guess(g.leagueId, x.epId, x.betId, g.playerId, call.trim());
      await onSaved();
      toast(call.trim() ? `Called: ${call.trim()}` : "Your call is taken back");
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  const meta = [`${x.points} ${x.points === 1 ? "pt" : "pts"}`, x.byYou ? "posted by you" : x.by ? `posted by ${first(x.by)}` : null, `${x.calls} called`].filter(Boolean).join(" · ");
  return (
    <article className="border-t border-border py-3.5 first:border-t-0" data-bet={x.betId} data-bet-state={x.open ? "open" : x.settled ? "settled" : x.played ? "to-settle" : "locked"}>
      <p className="text-detail text-muted-foreground">
        {epName(words, x.episode, "tag")} · {meta}
      </p>
      <h3 className="mt-1 text-[17px] font-semibold leading-snug">{x.label}</h3>
      {x.open ? (
        <div className="mt-2.5">
          {x.options ? (
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Your call">
              {x.options.map((o) => (
                <Chip key={o} on={call === o} role="radio" aria-checked={call === o} data-call={o} onClick={() => setCall(call === o ? "" : o)} className="h-11 px-3.5 text-row">
                  {o}
                </Chip>
              ))}
            </div>
          ) : (
            <input value={call} onChange={(e) => setCall(e.target.value)} placeholder="Your call" aria-label="Your call" className="h-11 w-full rounded-[3px] bg-input/40 px-3 outline-1 -outline-offset-1 outline-input" />
          )}
          <p className="mt-2 text-detail text-muted-foreground">Everyone&apos;s calls show when {epName(words, x.episode, "tag")} starts.{x.calls < 2 ? " It pays once two have called it." : ""}</p>
          {changed && (
            <Btn tone="ink" wide disabled={busy} onClick={save} className="mt-2.5" data-call-save>
              {busy ? "Saving…" : call.trim() ? `Call it: ${call.trim()}` : "Take back your call"}
            </Btn>
          )}
        </div>
      ) : (
        <Calls g={g} x={x} runs={runs} onSaved={onSaved} onPerson={onPerson} />
      )}
    </article>
  );
}

/** Everyone's calls on a locked bet; once its episode is in, the marks, and for whoever runs the game, Settle. */
function Calls({ g, x, runs, onSaved, onPerson }: { g: GameView; x: SideBet; runs: boolean; onSaved: () => void; onPerson?: (playerId: string) => void }) {
  const calls = useMemo(() => x.everyone ?? [], [x.everyone]);
  const answers = useMemo(() => [...new Set(calls.map((c) => c.guess.trim()))], [calls]);
  // The AI's answer, when it gave one it wasn't sure enough to settle with, starts chosen (BACKLOG 87).
  const aiPick = x.ai?.answer && !x.ai.settled ? (answers.find((a) => a.toLowerCase() === x.ai!.answer!.toLowerCase()) ?? null) : null;
  const [pick, setPick] = useState<string | null>(aiPick);
  const [busy, setBusy] = useState(false);
  const settle = async (right: string) => {
    setBusy(true);
    try {
      for (const c of calls) await betWrites.mark(g.leagueId, x.epId, x.betId, c.predId, c.guess.trim().toLowerCase() === right.toLowerCase());
      await onSaved();
      const winners = calls.filter((c) => c.guess.trim().toLowerCase() === right.toLowerCase()).map((c) => (c.you ? "you" : first(c.name)));
      toast(right ? `Settled: ${right}${winners.length && x.calls >= 2 ? ` · +${x.points} to ${winners.join(" and ")}` : ""}` : "Settled: nobody called it");
      setPick(null);
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  const flip = async (predId: string, now: boolean | null) => {
    try {
      await betWrites.mark(g.leagueId, x.epId, x.betId, predId, now === true ? false : true);
      await onSaved();
    } catch (e) {
      toast.quiet(`Not saved: ${(e as Error).message}`);
    }
  };
  if (!calls.length) return <p className="mt-2 text-detail text-muted-foreground">Nobody called it.</p>;
  const canSettle = runs && x.played;
  return (
    <div className="mt-2">
      <ul className="flex flex-col">
        {calls.map((c) => (
          <li key={c.predId} className="flex min-h-11 items-center gap-2.5" data-call-of={c.playerId}>
            {/* Who called it opens their sheet in the game (the drill pass, 2026-11-17). */}
            <button type="button" data-door-person={c.playerId} disabled={!onPerson} onClick={() => onPerson?.(c.playerId)} className="nd-press flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left disabled:pointer-events-none">
              <Avatar id={g.table.find((r) => r.playerId === c.playerId)?.userId ?? c.playerId} name={c.name} size={26} />
              <span className="min-w-0 flex-1 text-row">
                <b className="font-semibold">{c.you ? "You" : first(c.name)}</b> <span className="text-muted-foreground">·</span> {c.guess}
              </span>
            </button>
            {c.correct !== null &&
              (canSettle ? (
                <button type="button" onClick={() => flip(c.predId, c.correct)} aria-label={`${c.correct ? "Right" : "Wrong"}: tap to change`} className="grid size-11 place-items-center">
                  <Mark ok={c.correct} />
                </button>
              ) : (
                <Mark ok={c.correct} />
              ))}
            {c.correct === true && x.calls >= 2 && <span className="type-num text-num-row">+{x.points}</span>}
          </li>
        ))}
      </ul>
      {!x.played && <p className="mt-1.5 text-detail text-muted-foreground">Locked. The AI settles it with the final results.</p>}
      <Settled x={x} runs={canSettle} />
      {x.played && x.calls < 2 && <p className="mt-1.5 text-detail text-muted-foreground">Fewer than two called it, so it pays nothing.</p>}
      {canSettle && !x.settled && (
        <div className="mt-3 rounded-[3px] bg-secondary/60 p-3" data-settle>
          <p className="text-body-small font-semibold">What happened?</p>
          {x.ai && (
            <p className="mt-1 text-detail text-muted-foreground" data-settle-ai>
              {x.ai.answer ? `The AI's answer: ${x.ai.answer}, but it wasn't sure enough to settle it.` : "The AI couldn't find the answer in the episode's sources."}
              {x.ai.answer && x.ai.evidence ? ` ${x.ai.evidence}` : ""}
            </p>
          )}
          {!x.ai && x.stage === "early" && <p className="mt-1 text-detail text-muted-foreground">The AI settles it with the final results, or settle it now.</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {answers.map((a) => (
              <Chip key={a} on={pick === a} data-settle-answer={a} onClick={() => setPick(pick === a ? null : a)} className="h-11 px-3.5 text-row">
                {a}
              </Chip>
            ))}
            {!(x.options && x.options.length === 2 && x.options.every((o) => answers.some((a) => a.toLowerCase() === o.toLowerCase()))) && (
              <Chip on={pick === ""} data-settle-answer="" onClick={() => setPick(pick === "" ? null : "")} className="h-11 px-3.5 text-row">
                None of these
              </Chip>
            )}
          </div>
          {pick !== null && (
            <Btn tone="ink" wide disabled={busy} onClick={() => settle(pick)} className="mt-2.5" data-settle-save>
              {busy ? "Settling…" : pick ? `Settle: ${pick}` : "Settle: nobody called it"}
            </Btn>
          )}
          <p className="mt-2 text-detail text-muted-foreground">
            Each call matching it is marked right, the rest wrong. Right calls get +{x.points} in {"that"} week&apos;s total{x.calls >= 2 ? ", so a close matchup that week can change" : ""}. Tap a mark after to change it.
          </p>
        </div>
      )}
    </div>
  );
}

/** Who settled a played bet, or what it's waiting on (BACKLOG 87: the AI settles with the final results; whoever runs the game can
 *  change a mark, and the page says so). `runs`: the reader can change the marks. */
function Settled({ x, runs }: { x: SideBet; runs: boolean }) {
  if (!x.played || !x.everyone?.length) return null;
  const d = x.decided;
  const name = (who: string | null, you: boolean) => (you ? "you" : who ? first(who) : "whoever runs the game");
  let line: string | null = null;
  if (x.settled && d?.by === "ai") line = `Settled by the AI: ${x.ai?.answer ?? "nobody called it"}.${x.ai?.evidence ? ` ${x.ai.evidence}` : ""}${runs ? " Wrong? Tap a mark to change it." : ""}`;
  else if (x.settled && d?.by === "changed") line = `Changed by ${name(d.who, d.you)}. The AI said ${x.ai?.answer ?? "nobody called it"}.`;
  else if (x.settled && d?.by === "person") line = `Settled by ${name(d.who, d.you)}.`;
  else if (!x.settled && !runs) {
    if (x.stage === "early") line = "Settled with the final results.";
    else if (x.ai) line = x.ai.answer ? "Waiting on whoever runs the game: the AI wasn't sure." : "Waiting on whoever runs the game: the AI couldn't find the answer.";
    else line = "Waiting to be settled.";
  }
  if (!line) return null;
  const tag = d && x.settled ? d.by : x.stage === "early" ? "early" : "waiting";
  return (
    <p className="mt-1.5 text-detail text-muted-foreground" data-settled-by={tag}>
      {line.charAt(0).toUpperCase() + line.slice(1)}
    </p>
  );
}

function Mark({ ok }: { ok: boolean }) {
  return <i className={`grid size-5 place-items-center rounded-full not-italic ${ok ? "bg-good text-good-foreground" : "bg-input text-muted-foreground"}`}>{ok ? <Check className="size-3" strokeWidth={3.5} aria-label="Right" /> : <X className="size-3" strokeWidth={3.5} aria-label="Wrong" />}</i>;
}

/** Post a side bet: the question and its worth. */
function PostBet({ g, episode, words, onSaved }: { g: GameView; episode: number; words: ShowData["words"]; onSaved: () => void }) {
  const [label, setLabel] = useState("");
  const [points, setPoints] = useState(2);
  const [busy, setBusy] = useState(false);
  const post = async () => {
    setBusy(true);
    try {
      await betWrites.post(g.leagueId, label.trim(), points);
      setLabel("");
      await onSaved();
      toast(`Posted for ${epName(words, episode, "short")}. Everyone's told.`);
    } catch (e) {
      toast.quiet(`Not posted: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="mt-2 border-t border-border pt-4" data-post-bet>
      <h3 className="type-head">Post a side bet</h3>
      <p className="mt-1 text-detail text-muted-foreground">
        On {epName(words, episode, "short")}. Ask it so a call can be right or wrong: &ldquo;Will an idol be played?&rdquo;, &ldquo;Who goes home?&rdquo;
      </p>
      <input value={label} onChange={(e) => setLabel(e.target.value.slice(0, 200))} placeholder="Your question" aria-label="Your question" data-post-label className="mt-2.5 h-11 w-full rounded-[3px] bg-input/40 px-3 outline-1 -outline-offset-1 outline-input" />
      <div className="mt-2.5 flex items-center gap-1.5" role="radiogroup" aria-label="Worth">
        <span className="mr-1 text-detail text-muted-foreground">Worth</span>
        {WORTH.map((n) => (
          <Chip key={n} on={points === n} role="radio" aria-checked={points === n} data-post-worth={n} onClick={() => setPoints(n)} className="h-11 min-w-11 justify-center text-row">
            {n}
          </Chip>
        ))}
        <span className="ml-1 text-detail text-muted-foreground">pts</span>
      </div>
      <Btn tone="ink" wide disabled={busy || !label.trim()} onClick={post} className="mt-3" data-post-save>
        {busy ? "Posting…" : "Post it"}
      </Btn>
    </section>
  );
}

// ---------- your team ----------

/** Your castaways (or players): each a face, how they stand, their points so far in this game; a face opens them. */
/** A multiplier as a person reads it: 2, 1½. */
const timesSay = (x: number) => (Number.isInteger(x) ? String(x) : Number.isInteger(x * 2) ? `${Math.floor(x) || ""}½` : String(x));

export function YourTeam({ g, words, onFace, onSheet, held = false, league = null }: { g: GameView; words: ShowData["words"]; onFace: (id: string) => void; onSheet: () => void; held?: boolean; league?: string | null }) {
  const r = g.you;
  // BACKLOG 471 (13): a whole team's captain (a sport's draft where everyone counts: no lineup), named here until the game starts,
  // one tap on whoever you want, with Undo; their points shown as they count.
  const cap = !g.lineup && g.twists?.captain?.epId ? g.twists.captain : null;
  // A sport's categories game scores no points (lane 6 S4): each player's stat line, never a column of zeros or a total.
  const cats = !!g.categories;
  const client = useQueryClient();
  const [naming, setNaming] = useState<string | null>(null);
  const nameCaptain = async (id: string, undoing = false) => {
    if (!cap || !r || naming) return;
    const was = cap.castawayId;
    setNaming(id);
    try {
      await moveWrites.captain(g.leagueId, cap.epId!, r.playerId, id);
      await client.invalidateQueries({ queryKey: ["new-design"] });
      if (!undoing && was && was !== id) toast(`${castName(faceIn(g, id), g)} is your captain`, { undo: () => void nameCaptain(was, true), label: "Undo" });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't name your captain");
    } finally {
      setNaming(null);
    }
  };
  if (!r || !r.team.length) return null;
  // A game with a lineup (Weekly Lineup, best ball: the table's weeks): only who started scores, so each number is what they scored
  // for you as a starter, with what they scored on the bench beside it, and the numbers add up to your total (the bench's truth
  // check: docs/PLAN-game-preview.md, "Noticed, not fixed" 4). Anyone who scored for you and has left your team stays listed.
  const lineup = r.weeks.length > 0;
  const counted = new Map<string, number>();
  const benched = new Map<string, number>();
  for (const w of r.weeks) {
    for (const x of w.started) counted.set(x.id, (counted.get(x.id) ?? 0) + x.points);
    for (const x of w.bench) benched.set(x.id, (benched.get(x.id) ?? 0) + x.points);
  }
  const predictions = r.weeks.reduce((t, w) => t + (w.predictions ?? 0), 0);
  const gone = lineup ? [...counted.keys()].filter((id) => !r.team.includes(id) && (counted.get(id) ?? 0) !== 0) : [];
  const ids = [...[...r.team].sort((a, b) => Number(!!faceIn(g, a)?.knocked) - Number(!!faceIn(g, b)?.knocked)), ...gone];
  // Round 5 (B2; Designs needed 30): an auction's prices beside each, and what you spent.
  const prices = g.prices ?? null;
  const spent = prices ? prices.spent[r.playerId] : undefined;
  // Two labelled columns, Started and Bench, once anyone's bench scored (the main session's note on part 3: "0" beside "158.5 on the
  // bench" read as two unrelated numbers); the heads say what each is, so no sentence explains it.
  const benchCol = lineup && !prices && ids.some((id) => (benched.get(id) ?? 0) !== 0);
  // Best ball (lane 6 S6): nobody sets a lineup, the week's best n count by themselves, so the columns are what counted and what just
  // missed, a tick on whoever counted in the latest week, and each player's weeks counted (the data lover's counted rate).
  const best = g.best && lineup ? g.best : null;
  const lastWeek = best ? r.weeks[r.weeks.length - 1] : null;
  const countedLast = new Set(lastWeek?.started.map((x) => x.id) ?? []);
  const weeksCounted = new Map<string, number>();
  if (best) for (const w of r.weeks) for (const x of w.started) weeksCounted.set(x.id, (weeksCounted.get(x.id) ?? 0) + 1);
  const oneRole = new Set(g.cast.map((c) => c.role).filter(Boolean)).size <= 1;
  return (
    <section className="mt-8 px-4" data-your-team data-game-you>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="type-caption text-[24px]">Your team</h2>
        {/* A game on one game has no weeks to go through (lane 6 part 21). */}
        {!(g.from != null && g.last != null && g.from === g.last) && <button type="button" data-door-you onClick={onSheet} className="inline-flex min-h-11 items-center gap-0.5 text-body-small font-semibold">
          {raceStep(words.episode) === "week" ? "Week by week" : `Each ${raceStep(words.episode)}`}
          <ChevronRight className="size-4" aria-hidden />
        </button>}
      </div>
      {spent !== undefined && <p data-team-spent className="-mt-1 mb-0.5 text-detail font-semibold">Spent {spent} of {prices!.budget}</p>}
      {cap && (
        <p className="-mt-1 mb-1 text-detail text-muted-foreground" data-team-key>
          {cap.open ? `Your captain scores ${timesSay(cap.times)}×: change it until ${startWord(league)}.` : `Your captain scores ${timesSay(cap.times)}×.`}
        </p>
      )}
      {(lineup || benchCol) && !held && !cats && (
        <div aria-hidden className="flex justify-end gap-2 pb-1.5 pt-1 text-[12px] font-extrabold uppercase leading-[1.2] tracking-[0.06em] text-muted-foreground" data-team-heads>
          <span className="w-16 text-right">{best ? "Counted" : "Points"}</span>
          {benchCol && <span className="w-[4.5rem] whitespace-nowrap text-right">{best ? "Missed" : "On bench"}</span>}
        </div>
      )}
      <ul>
        {ids.map((id) => {
          const c = faceIn(g, id);
          if (!c) return null;
          const yours = r.team.includes(id);
          const paid = prices?.paid[id];
          const isCap = !c.left && !!g.twists?.captain && (!!g.lineup || !!cap) && g.twists.captain.castawayId === id;
          // A whole team's captain says it beside the name (C) and under the points; a lineup's in the line, as before.
          const captain = isCap && !cap ? `Captain ×${g.twists!.captain!.times}` : null;
          const rate = best && yours && r.weeks.length ? `counted ${weeksCounted.get(id) ?? 0} of ${r.weeks.length}` : null;
          // A position every player shares (golf's one: "G") says nothing (lane 6 part 25), nor does a sport's "Still in".
          const line = !yours ? "No longer on your team" : c.left ? (c.out ? `Out · ${epName(words, c.out, "tag")}` : "Out") : [captain, oneRole ? null : c.role, c.tribe?.name, rate].filter(Boolean).join(" · ") || (league ? null : "Still in");
          // A whole team's captain: their points as they count (times the captain's multiplier).
          const points = lineup ? (counted.get(id) ?? 0) : (c.points ?? 0) * (isCap && cap ? cap.times : 1);
          // Before kickoff, anyone else on your team can be made captain in one tap (nothing's scored yet: the tap takes the points' place).
          const offer = !!cap?.open && yours && !c.left && !isCap && !held;
          // BACKLOG 471 (the user, 2026-12-13): their projection, as it counts (a captain's times): before the game in the points' place,
          // while it's played under the points so far, after it how they did against it ("it adds an unwritten trust level").
          const proj = yours && c.projected != null ? Math.round(c.projected * (isCap && cap ? cap.times : 1) * 10) / 10 : null;
          // Under or against the points only where they're the projection's week alone (a one-week game): a season's total over a week's
          // projection read as "39.2 of 11.7 proj" (the part 10 cold read). Before the first week the total is nothing, so it stands in.
          const oneWeek = g.from != null && g.last != null && g.from === g.last;
          const projWhen = proj === null ? null : g.through < (g.from ?? 1) && g.early == null ? "before" : !oneWeek ? null : g.over || (g.last != null && g.through >= g.last) ? "after" : g.early != null ? "during" : null;
          const bench = lineup ? (benched.get(id) ?? 0) : 0;
          // Nothing counted yet and no projection to stand in: a dash, never a "0" that reads as scored nothing (lane 6 part 21).
          const unplayed = projWhen === null && proj === null && g.through < (g.from ?? 1) && g.early == null;
          return (
            <li key={id} className="flex items-center gap-2 border-t border-border">
              <button type="button" data-door-cast={id} onClick={() => onFace(id)} className="nd-press flex min-h-14 min-w-0 flex-1 items-center gap-3 py-1.5 text-left">
                <span className="relative flex-none">
                  <Face src={c.photo} name={c.name} out={c.knocked || !yours} className="size-10 flex-none rounded-[2px] text-row" />
                  {best && !held && countedLast.has(id) && (
                    <i data-team-counted={lastWeek!.episode} className="absolute -bottom-1 -right-1 grid size-[18px] place-items-center rounded-full bg-good not-italic text-good-foreground ring-2 ring-background">
                      <Check className="size-3" strokeWidth={3.5} aria-label={`Counted in ${epName(words, lastWeek!.episode, "short")}`} />
                    </i>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <b className={`flex min-w-0 items-center gap-1.5 text-row font-semibold ${c.knocked || !yours ? "text-muted-foreground" : ""}`}>
                    {/* An athlete by surname (athlete-last-name-number; lane 6 part 32: "Gardner Minshew II" here, "Minshew II" in the card). */}
                    <span className="truncate">{league ? castName(c, g) : c.name}</span>
                    {/* An athlete's number beside his name (the cold read: "Chase #1" on the lineup read as Chase Brown here). */}
                    {league && c.number && <span className="type-num flex-none text-detail font-normal text-muted-foreground">#{c.number}</span>}
                    {isCap && cap && (
                      <span data-team-captain className="type-kicker flex-none rounded-[2px] bg-foreground px-1 leading-[16px] text-background" aria-label="captain">
                        C
                      </span>
                    )}
                  </b>
                  {(line || (offer && proj !== null)) && <small className="block text-detail text-muted-foreground">{offer && proj !== null ? [line, `proj ${fmt(proj)}`].filter(Boolean).join(" · ") : line}</small>}
                  {/* BACKLOG 471, 10: a sport's player's newest game, what scored (a game being played: so far). */}
                  {!held && yours && league && c.stats?.length ? (
                    <small className="line-clamp-2 text-detail text-foreground/85" data-team-stats={id}>
                      {/* Its week named (the part 10 cold read: a week under way mixes this week's lines with last week's). */}
                      {c.statsOf != null && <span className="text-muted-foreground">{`${epName(words, c.statsOf, raceStep(words.episode) === "week" ? "short" : "tag")}: `}</span>}
                      {/* A number never wraps from its stat ("19 / BIR" at 390, lane 6 part 25). */}
                      {statWords(c.stats, league).replace(/(\d) (?=\S)/g, "$1\u00a0")}
                    </small>
                  ) : null}
                </span>
                {paid ? (
                  <PriceEnd points={points} paid={paid} />
                ) : offer || cats ? null : (
                  <span className={`flex flex-none flex-col items-end ${lineup ? "min-w-16" : ""}`}>
                    <span className={`type-num text-num leading-none ${held || unplayed || projWhen === "before" ? "text-muted-foreground" : ""}`} data-team-points={held ? "held" : unplayed ? "to come" : points}>
                      {held || unplayed ? "–" : projWhen === "before" ? fmt(proj!) : fmt(points)}
                    </span>
                    {projWhen === "before" && <small className="mt-1 text-detail leading-none text-muted-foreground" data-team-proj={proj}>proj</small>}
                    {projWhen === "during" && <small className="mt-1 text-detail leading-none text-muted-foreground" data-team-proj={proj}>{`of ${fmt(proj!)} proj`}</small>}
                    {projWhen === "after" && !held && (
                      <small className={`mt-1 text-detail leading-none ${points >= proj! ? "font-semibold text-good" : "text-muted-foreground"}`} data-team-proj={proj}>
                        {`${points >= proj! ? "+" : "−"}${fmt(Math.abs(Math.round((points - proj!) * 10) / 10))} vs proj`}
                      </small>
                    )}
                    {isCap && cap && !held && projWhen === null && <small className="mt-1 text-detail leading-none text-muted-foreground">{`${timesSay(cap.times)}× as captain`}</small>}
                  </span>
                )}
                {benchCol && !offer && !cats && (
                  // What they scored while you sat them: lit when it beat what they scored as a starter (a call that cost you).
                  <span className={`type-num w-[4.5rem] flex-none text-right text-num-row leading-none ${bench > points && !held && !best ? "text-foreground" : "text-muted-foreground"}`} data-team-bench={held ? "held" : bench} aria-label={held ? undefined : best ? `${fmt(bench)} that didn't count` : `${fmt(bench)} on the bench`}>
                    {held ? "–" : best && bench === 0 ? "" : fmt(bench)}
                  </span>
                )}
              </button>
              {offer && (
                <button
                  type="button"
                  data-make-captain={id}
                  disabled={!!naming}
                  onClick={() => void nameCaptain(id)}
                  className="nd-press inline-flex h-11 flex-none items-center rounded-[3px] px-3 text-body-small font-semibold outline-1 -outline-offset-1 outline-edge disabled:opacity-60"
                >
                  {naming === id ? "Naming…" : "Make captain"}
                </button>
              )}
            </li>
          );
        })}
        {lineup && predictions !== 0 && (
          <li className="flex min-h-12 items-center gap-3 border-t border-border py-1.5" data-team-predictions>
            <span className="min-w-0 flex-1 text-row font-semibold">Predictions</span>
            <span className="type-num text-num leading-none" data-team-points={predictions}>
              {fmt(predictions)}
            </span>
          </li>
        )}
        {lineup && !cats && (
          <li className="flex min-h-12 items-center gap-3 border-t-2 border-foreground/40 py-1.5" data-team-total>
            <span className="min-w-0 flex-1 text-row font-bold">Your total</span>
            <span className="type-num text-num leading-none">{fmt(r.total)}</span>
          </li>
        )}
      </ul>
    </section>
  );
}

// ---------- the matchup sheet's body ----------

type Line = { id: string; points: number; why: string[] };

/** Who `pid` played in week `n`, and what each side shows: played (each side's lines and bench), locked (who started, who sat),
 *  or still to lock (yours as it stands; theirs their whole team, unsplit, since a split would give the lineup away). Any seat's
 *  week: the league's games (`games`) say who plays whom before the results do. */
export function matchupOf(g: GameView, pid: string, n: number) {
  const row = (id: string | null | undefined) => (id ? (g.table.find((r) => r.playerId === id) ?? null) : null);
  const a = row(pid);
  const sq = g.plays.rows[pid]?.find((s) => s.episode === n) ?? null;
  const wk = g.games && g.games.episode === n ? (g.games.games.find((x) => x.a === pid || x.b === pid) ?? null) : null;
  const next = g.matchups?.next && g.matchups.next.episode === n && pid === g.playerId ? g.matchups.next : null;
  const oppId = sq?.result?.against ?? next?.opponent ?? (wk ? (wk.a === pid ? wk.b : wk.a) : null);
  const b = row(oppId && oppId !== pid ? oppId : null);
  const wa = a?.weeks.find((w) => w.episode === n) ?? null;
  const wb = b?.weeks.find((w) => w.episode === n) ?? null;
  const played = !!sq && sq.points !== null;
  const lockedOf = (id: string | null | undefined): string[] | null => {
    if (!id) return null;
    if (g.locked && g.locked.episode === n && id === g.playerId) return g.locked.mine;
    if (g.locked && g.locked.episode === n && pid === g.playerId && id === g.matchups?.next?.opponent) return g.locked.theirs;
    if (wk?.locked) return wk.a === id ? wk.locked.a : wk.b === id ? wk.locked.b : null;
    return null;
  };
  const stand = next?.stand ?? (wk && !wk.b ? wk.stand : null) ?? (sq?.result?.median ? "median" : null);
  return { a, b, sq, wa, wb, played, lockA: lockedOf(a?.playerId), lockB: lockedOf(b?.playerId), next, stand, quiet: played && !sq?.result };
}

/** A sport's week: each starter at his own game (a lineup with positions). */
const sportWeek = (g: GameView) => !!(g.lineup?.games || g.lineup?.eachGame);

export function MatchupTitle(g: GameView, pid: string, n: number, words: ShowData["words"]): { title: string; subtitle: string } {
  const m = matchupOf(g, pid, n);
  const an = m.a ? (m.a.you ? "You" : first(m.a.name)) : "";
  const bn = m.b ? (m.b.you ? "you" : first(m.b.name)) : m.stand === "median" ? middleOf(g, false) : "a bye";
  // The last round of the playoffs is named (round e3n's check: the championship's sheet was titled "Wk 17").
  const po = g.matchups?.playoffs;
  const last = !!po && po.bracket.at(-1)?.episode === n;
  const title = last ? `${g.lineup?.games || g.lineup?.eachGame ? "The championship" : "The final"} · ${epName(words, n, "short")}` : epName(words, n, "short");
  const pair = `${an} vs ${bn}`;
  let subtitle: string;
  if (m.quiet) subtitle = `${pair} · counted for nobody, records unchanged`;
  else if (m.played && m.sq?.result) {
    const r = m.sq.result;
    const by = fmt(Math.abs(r.us - (r.them ?? 0)));
    // Lane 6 part 7: a side still to play the week at its own pace can change that lineup: a lead, not a result (as the page's plate).
    const open = [m.a, m.b].find((x) => x && !x.you && x.toPlay?.includes(n)) ?? null;
    const verb = r.r === "W" ? (m.a?.you ? "you won" : `${an} won`) : r.r === "L" ? (m.a?.you ? "you lost" : `${an} lost`) : "a tie";
    subtitle = open
      ? `${pair} · ${r.r === "T" ? "level" : `${m.a?.you ? "you're" : `${an}'s`} ${r.r === "W" ? "ahead" : "behind"} by ${by}`} · not final: ${first(open.name)} can still change theirs`
      : `${pair} · ${verb === "a tie" ? "a tie" : `${verb} by ${by}`}`;
  } else if (sportWeek(g) && n > g.through && (g.revealFirst === n || (!!g.catchUp && n <= g.catchUp.latest)))
    // Lane 6 part 6 (the shape's sublines): a week played but held at your own pace isn't pending.
    subtitle = `${pair} · ${epName(words, n, "short")}'s results are hidden`;
  // Lane 6 part 8 (the check: Fan's held sheet said "final once the box scores are in"): a week under way, held for you.
  else if (sportWeek(g) && m.a?.you && g.weekBegun?.episode === n && g.weekLive?.episode !== n) subtitle = `${pair} · under way · scores hidden`;
  else if (m.lockA && sportWeek(g) && m.a?.you && g.lineup?.games && g.lineup.episode === n) {
    const ids = m.lockA;
    // Lane 6 part 8: a week counted as it's played says what's still on (a game kicked off isn't over).
    const lv = g.weekLive?.episode === n ? g.weekLive : null;
    const on = lv ? ids.filter((id) => lv.players[id]?.state === "live" || lv.players[id]?.state === "held").length : 0;
    const toPlay = ids.filter((id) => !g.lineup!.games![id]?.locked).length + on;
    // Lane 6 part 9: once it's counted as it's played, the page's own words (clinched, who's on now by name).
    // Who's on now is the sheet's own line under the heads (a tap there finds his pair): the subline keeps the standing.
    const standing = lv ? liveWords(g, lv, m.b ? first(m.b.name) : null).split(" · ").filter((x) => !/ on now$| to come$/.test(x)).join(" · ") : "";
    subtitle = lv ? `${pair} · ${standing}` : toPlay === ids.length ? `${pair} · each starter locks as his game starts` : toPlay ? `${pair} · ${toPlay} of your ${ids.length} still to play` : `${pair} · final once the box scores are in`;
  } else if (m.lockA) subtitle = `${pair} · locked, results when they're in`;
  else subtitle = `${pair} · ${g.lineup?.games || g.lineup?.eachGame ? "each player locks as his game starts" : "lineups lock when it airs"}`;
  return { title, subtitle };
}

/** One side of a week: its starters, its bench, or (theirs before the lock) its whole team; once played, what the bench scored
 *  and the best lineup it could have started from the same people. */
interface SideLines {
  starters: Line[] | null;
  bench: Line[] | null;
  team: Line[] | null;
  total: number | null;
  best: ReturnType<typeof bestOf> | null;
  /** Yours, still to fill before the lock: how many starters short. */
  short: number;
}

function sideLines(g: GameView, who: TableRow | null, w: TableRow["weeks"][number] | null, lock: string[] | null, n: number, played: boolean, fallback: number | null): SideLines {
  const none: SideLines = { starters: null, bench: null, team: null, total: null, best: null, short: 0 };
  if (!who) return none;
  const blank = (id: string): Line => ({ id, points: 0, why: [] });
  if (played && w) return { ...none, starters: w.started, bench: w.bench.map((x) => ({ ...x, why: [] as string[] })), total: w.total, best: bestOf(w) };
  if (played) return { ...none, starters: [], total: fallback };
  if (lock) return { ...none, starters: lock.map(blank), bench: who.team.filter((id) => !lock.includes(id)).map(blank) };
  if (who.you && g.lineup?.episode === n) return { ...none, starters: g.lineup.starters.map(blank), bench: g.lineup.roster.filter((id) => !g.lineup!.starters.includes(id)).map(blank), short: Math.max(0, g.lineup.slots - g.lineup.starters.length) };
  return { ...none, team: who.team.map(blank) };
}

/** Two teams on one signed points scale (data round 3's B, and step 2b's full teams): each side's starters with a bar from zero
 *  and the reasons, then its bench (or, before the lock, the other side's whole team); once played, what each left on the bench
 *  and its best possible lineup. */
/** A week's matchup, in the card's own form at the top (two faces, the result square or "vs" between, the totals), then each side's
 *  starters on one signed points scale, then its bench (or, before the lock, the other side's whole team, by position); once
 *  played, each side's best lineup from the same people, named as the swap that would have made it (shows only: a sport's slots
 *  by position would make it wrong). Your side, before the lock, opens your lineup. */
export function MatchupBody({ g, pid, n, words, sport, league = null, onFace, onCompare, onPerson }: { g: GameView; pid: string; n: number; words: ShowData["words"]; sport?: boolean; league?: string | null; onFace: (id: string, holder?: string) => void; onCompare: (a: string, b: string) => void; onPerson?: (playerId: string) => void }) {
  const m = matchupOf(g, pid, n);
  // Lane 6 part 6 (BACKLOG 472, the user: "scroll thru projected individual stats, then toggle actual"): this week's projections,
  // Actual by default once it's played; no switch before (Actual would be all dashes) or in a week held for you.
  const projHere = g.projFor === n && g.cast.some((c) => c.projected != null);
  // Lane 6 part 8 (the shape's live state): your week being played and counted for you, each starter's game and points so far.
  const live = sport && m.a?.you && !m.played && g.weekLive?.episode === n ? g.weekLive : null;
  const counted = m.played || !!live;
  const [lens, setLens] = useState<"proj" | "actual">(counted ? "actual" : "proj");
  const withLive = (x: SideLines, total: number | null): SideLines => (live && x.starters ? { ...x, starters: x.starters.map((l) => ({ ...l, points: live.players[l.id]?.points ?? 0 })), total } : x);
  const A = withLive(sideLines(g, m.a, m.wa, m.lockA, n, m.played, m.sq?.result?.us ?? m.sq?.points ?? null), live?.you ?? null);
  const B0 = withLive(sideLines(g, m.b, m.wb, m.lockB, n, m.played, m.sq?.result?.them ?? null), live?.them ?? null);
  // Theirs partly secret (lane 6 part 9): no bench, which would hold the starters still to kick off.
  const B = !m.played && g.locked?.episode === n && g.locked.hidden ? { ...B0, bench: null } : B0;
  const all = [A, B].flatMap((s) => [...(s.starters ?? []), ...(s.bench ?? [])]);
  const max = Math.max(1, ...all.map((l) => Math.abs(l.points)));
  const neg = all.some((l) => l.points < 0);
  const name = (r: TableRow | null) => (r ? (r.you ? "You" : first(r.name)) : "");
  // Lane 6 part 7 (the check's P1): while a side still plays the week at its own pace it's a lead, never a W (the subline says so).
  const pending = [m.a, m.b].some((x) => x && !x.you && x.toPlay?.includes(n));
  const res = m.played && m.sq?.result && !pending ? m.sq.result : null;
  // Lane 6 part 6: before the week's played, each side's projected total under its record (muted, "proj").
  const projSide = (x: SideLines) => (projHere && !m.played && x.starters?.length && !(x === B && g.locked?.episode === n && g.locked.hidden) ? projTotal(g, x.starters.map((l) => l.id), n) : null);
  // Played so far: "of 118.4 proj" under the points while any starter is still to play.
  const toCome = !!live && Object.values(live.players).some((x) => x.state === "pre" || x.state === "live");
  const headBody = (r: TableRow, total: number | null, proj: number | null = null) => (
    <>
      <Avatar id={r.userId ?? r.playerId} name={r.name} size={44} />
      <b className="type-head mt-1.5 max-w-full truncate">{name(r)}</b>
      {/* A one-game game's record says nothing the score doesn't. */}
      <span className="type-num mt-1 text-detail text-muted-foreground">{oneGame(g) ? "" : (recordWords(r.record) ?? "")}</span>
      {total !== null && <b className="type-num mt-1.5 text-[34px] leading-none">{sport ? proj1(total) : fmt(total)}</b>}
      {total !== null && proj !== null && toCome && (
        <span className="mt-1 text-[12px] leading-none text-muted-foreground" data-matchup-proj={proj}>
          <span className="text-detail tabular-nums text-foreground/90">{proj1(proj)}</span> proj
        </span>
      )}
      {total === null && proj !== null && (
        <span className="mt-1 text-detail leading-none text-muted-foreground" data-matchup-proj={proj}>
          <span className="text-[20px] font-semibold tabular-nums text-foreground/90">{proj1(proj)}</span> proj
        </span>
      )}
    </>
  );
  // Each head opens that person's sheet in the game (the drill pass, 2026-11-17: who you play, their season and their team).
  const head = (r: TableRow | null, total: number | null, proj: number | null = null) =>
    r ? (
      onPerson ? (
        <button type="button" data-door-person={r.playerId} aria-label={`${name(r)}: their season`} onClick={() => onPerson(r.playerId)} className="nd-press flex min-w-0 flex-col items-center rounded-[3px] text-center">
          {headBody(r, total, proj)}
        </button>
      ) : (
        <div className="flex min-w-0 flex-col items-center text-center">{headBody(r, total, proj)}</div>
      )
    ) : (
      <div className="flex min-w-0 flex-col items-center text-center">
        <span className="type-caption grid size-11 place-items-center rounded-[3px] border border-dashed border-edge text-muted-foreground">–</span>
        <b className="type-head mt-1.5 text-muted-foreground">{m.stand === "median" ? middleOf(g) : "A bye"}</b>
        {total !== null ? <b className="type-num mt-1.5 text-[34px] leading-none">{fmt(total)}</b> : <span className="mt-1 text-detail text-muted-foreground">{m.stand === "median" ? "known when results are in" : "nobody to play"}</span>}
      </div>
    );
  // A bye on the bench is no game to play (lane 6 part 8: "Change your lineup" stayed with every game kicked off and the lineup locked).
  const someOpen = !!g.lineup?.games && Object.keys(g.lineup.games).length > 0 && lineupChangeable(g.lineup);
  const yours = m.a?.you && !m.played && (!m.lockA || (sport && someOpen)) && g.lineup?.episode === n;
  const pairs = A.starters?.length && B.starters?.length && !A.team && !B.team ? pairLines(g, A.starters, B.starters, counted) : null;
  // Lane 6 part 9 (the part 8 check's P2 4): once a game of yours has kicked off, the lineup link goes under the pairs (the week's
  // live pair is what the first view is for), and its place says who's on now, a tap scrolling to his pair.
  const begun = !!sport && !!g.lineup?.games && g.lineup.episode === n && Object.values(g.lineup.games).some((x) => x.locked && !x.bye);
  const change = yours && g.lineup ? (
    <button type="button" onClick={() => openMoves("lineup", g.leagueId)} data-matchup-change={begun ? "under" : "top"} className={`${begun ? "mt-3" : "mt-2"} inline-flex min-h-11 items-center gap-0.5 text-row font-semibold`}>
      {A.short > 0 ? `${g.lineup.slots - A.short} of ${g.lineup.slots} set · set your lineup` : "Change your lineup"}
      <ChevronRight className="size-4" aria-hidden />
    </button>
  ) : null;
  const liveIds = live ? Object.entries(live.players).filter(([, x]) => x.state === "live").map(([id]) => id) : [];
  const nextIds = live && !liveIds.length ? (() => {
    const pre = Object.entries(live.players).filter(([, x]) => x.state === "pre" && x.at).sort((p, q) => Date.parse(p[1].at!) - Date.parse(q[1].at!));
    return pre.length ? pre.filter(([, x]) => x.at === pre[0][1].at).map(([id]) => id) : [];
  })() : [];
  // In the sheet's own order (QB first), so the first named is the first pair down.
  const order = (pairs ?? []).flatMap((p) => [p.a?.id, p.b?.id]);
  // Yours first, theirs after as a count (lane 6 part 10's cold read: "On now: J. Allen, S. Diggs, N. Collins" mixed both sides while
  // the page counts yours alone).
  const sideA = new Set((pairs ?? []).map((p) => p.a?.id).filter(Boolean));
  const jumpIds = (liveIds.length ? liveIds : nextIds).sort((p, q) => Number(!sideA.has(p)) - Number(!sideA.has(q)) || order.indexOf(p) - order.indexOf(q));
  const jumpMine = m.a?.you ? jumpIds.filter((id) => sideA.has(id)) : jumpIds;
  const jumpTheirs = m.a?.you ? jumpIds.length - jumpMine.length : 0;
  const jumpWords = jumpMine.length
    ? `${jumpMine.slice(0, 2).map((id) => castName(faceIn(g, id), g)).join(", ")}${jumpMine.length > 2 ? ` +${jumpMine.length - 2}` : ""}${jumpTheirs ? ` · ${jumpTheirs} of theirs` : ""}`
    : `Theirs: ${jumpIds.slice(0, 2).map((id) => castName(faceIn(g, id), g)).join(", ")}${jumpIds.length > 2 ? ` +${jumpIds.length - 2}` : ""}`;
  const jump = (id: string) => {
    const el = document.querySelector(`[data-matchup-sheet] [data-pair-ids~="${CSS.escape(id)}"]`);
    if (!(el instanceof HTMLElement)) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.animate([{ backgroundColor: "color-mix(in oklab, var(--foreground) 10%, transparent)" }, { backgroundColor: "transparent" }], { duration: 1400, easing: "ease-out" });
  };
  // Lane 6 part 7 (the part 6 check's P2 3): a week held for you shows from here by the page's own Show (its asks first).
  const weekShow = useWeekShow(sport ? g.leagueId : null, n);
  // A sport's sheet never says a season figure in a week (a held viewer's would run past their mark): projected, or nothing.
  const lensWord = sport ? (projHere && !counted ? "projected" : null) : "season pts";
  return (
    <div className="pb-3" data-matchup-sheet={`${pid}:${n}`}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2" data-matchup-head>
        {head(m.a, m.sq?.result?.us ?? A.total, projSide(A))}
        <span className="mt-3 flex justify-center">{res ? <ResultSquare r={res.r === "W" ? "win" : res.r === "L" ? "loss" : "tie"} /> : live && Object.values(live.players).some((x) => x.state === "live") ? <i aria-label="Live" data-matchup-live className="mt-1.5 size-1.5 rounded-full bg-live" /> : <span className="type-caption text-row tracking-[0.06em] text-muted-foreground">and</span>}</span>
        {head(m.b, m.sq?.result?.them ?? B.total, projSide(B))}
      </div>
      {(!begun || !(pairs && jumpIds.length > 0)) && change}
      {/* Under way: who's on now (a tap finds his pair), and the lineup's door beside it while a game of yours is still open (the
          part 9 check: under the pairs it sat 2400 px down on a Sunday with Jacobs to come). */}
      {begun && pairs && jumpIds.length > 0 && (
        <div className="mt-2 flex items-center justify-between gap-3">
        <button type="button" onClick={() => jump(jumpIds[0])} data-matchup-jump={liveIds.length ? "live" : "next"} className="inline-flex min-h-11 min-w-0 items-center gap-1.5 text-row font-semibold">
          {liveIds.length ? <i className="size-1.5 flex-none rounded-full bg-live" aria-hidden /> : null}
          <span className="truncate">
            {liveIds.length ? "On now: " : "Next: "}
            {jumpWords}
            {!liveIds.length && live!.players[jumpIds[0]]?.at ? ` · ${airTime(Date.parse(live!.players[jumpIds[0]].at!))}` : ""}
          </span>
          <ChevronDown className="size-4 flex-none" aria-hidden />
        </button>
        {yours && g.lineup && (
          <button type="button" onClick={() => openMoves("lineup", g.leagueId)} data-matchup-change="beside" className="inline-flex min-h-11 flex-none items-center gap-0.5 text-row font-semibold text-muted-foreground">
            Lineup
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
        </div>
      )}
      {/* Lane 6 part 8: a week under way held for you: its one Show, as on the page. */}
      {sport && league && !live && !m.played && m.a?.you && g.weekBegun?.episode === n && (
        <div className="mt-2 flex justify-center">
          <ShowButton ids={g.weekBegun.events} later={g.weekBegun.later} week={epName(words, n, "short")} league={league} data={{ "data-matchup-week-show": String(n) }} />
        </div>
      )}
      {weekShow && !m.played && (
        <Btn tone={weekShow.moveDue ? "optional" : "must"} wide className="mt-3" data-matchup-show={n} onClick={weekShow.go}>
          {`Show ${epName(words, n, "short")}'s results`}
        </Btn>
      )}
      {pairs ? (
        <PairedLineups g={g} pairs={pairs} a={A.starters!} b={B.starters!} played={counted} onCompare={onCompare} proj={projHere} lens={counted ? lens : "proj"} onLens={counted && projHere ? setLens : undefined} league={league} week={n} live={live?.players ?? null} secret={!m.played && g.locked?.episode === n && !!g.locked.hidden} />
      ) : (
      <div className="mt-2 grid grid-cols-2 gap-3">
        <Column g={g} who={null} total={null} lines={A.team ?? A.starters} max={max} neg={neg} played={m.played} collapse={!!A.team} slotted={!A.team} label={A.team ? sport ? "Their team" : "Their team · season pts" : m.played ? "Starting" : lensWord ? `Starting · ${lensWord}` : "Starting"} lens={lensWord} caps={!!sport} onFace={(id) => onFace(id, m.a?.playerId)} />
        <Column g={g} who={null} total={null} lines={B.team ?? B.starters ?? (m.b ? [] : null)} max={max} neg={neg} played={m.played} collapse={!!B.team} slotted={!B.team} label={B.team ? sport ? "Their team" : "Their team · season pts" : m.played ? "Starting" : lensWord ? `Starting · ${lensWord}` : "Starting"} lens={lensWord} caps={!!sport} onFace={(id) => onFace(id, m.b?.playerId)} />
      </div>
      )}
      {/* Lane 6 part 9: a game keeping starters secret shows each of theirs at his kickoff; the rest, said. */}
      {!m.played && m.a?.you && m.b && g.locked?.episode === n && !!g.locked.hidden && (
        <p className="mt-2 flex items-center gap-1.5 text-detail text-muted-foreground" data-matchup-secret={g.locked.hidden}>
          <Lock className="size-3.5 flex-none" aria-hidden />
          {`${first(m.b.name)}'s other ${g.locked.hidden} show as each game starts`}
        </p>
      )}
      {(A.team || B.team) && (
        <p className="mt-2 flex items-center gap-1.5 text-detail text-muted-foreground" data-matchup-hidden>
          <Lock className="size-3.5 flex-none" aria-hidden />
          {A.team && B.team ? "Until the lock, everyone on each team." : `Until the lock, everyone on ${name(m.b)}'s team.`}
        </p>
      )}
      {(A.bench || B.bench) && (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-1" data-matchup-bench>
          {A.bench ? <Column g={g} who={null} total={null} lines={A.bench} max={max} neg={neg} played={m.played} dim noBars label={m.played || !lensWord ? "Bench" : `Bench · ${lensWord}`} lens={lensWord} caps={!!sport} onFace={(id) => onFace(id, m.a?.playerId)} /> : <div />}
          {B.bench ? <Column g={g} who={null} total={null} lines={B.bench} max={max} neg={neg} played={m.played} dim noBars label={m.played || !lensWord ? "Bench" : `Bench · ${lensWord}`} lens={lensWord} caps={!!sport} onFace={(id) => onFace(id, m.b?.playerId)} /> : <div />}
        </div>
      )}
      {m.played && !sport && (A.best || B.best) && (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-2 text-detail leading-snug" data-matchup-best>
          {[A, B].map((s, i) => (
            <p key={i} className="text-muted-foreground">
              {s.best ? (
                s.best.cost > 0 && s.best.inId && s.best.outId ? (
                  // The swap that would have scored more: the two side by side that week (the drill pass, 2026-11-17).
                  <button type="button" data-best-door={`${s.best.inId}:${s.best.outId}`} onClick={() => onCompare(s.best!.inId!, s.best!.outId!)} className="nd-press -my-1 flex min-h-11 w-full items-center gap-1 py-1 text-left">
                    <span className="min-w-0 flex-1">
                      Best lineup <b className="type-num text-num-row text-foreground">{fmt(s.best.best)}</b> (+{fmt(s.best.cost)}): {castName(faceIn(g, s.best.inId), g)} for {castName(faceIn(g, s.best.outId), g)}
                    </span>
                    <ChevronRight className="size-4 flex-none" aria-hidden />
                  </button>
                ) : s.best.cost > 0 ? (
                  <>
                    Best lineup <b className="type-num text-num-row text-foreground">{fmt(s.best.best)}</b> (+{fmt(s.best.cost)})
                  </>
                ) : (
                  "Best lineup: as started"
                )
              ) : null}
            </p>
          ))}
        </div>
      )}
      {m.played && !m.wa && (
        <p className="mt-2 text-detail text-muted-foreground" data-matchup-no-lines>
          Each player&apos;s line for this week isn&apos;t in yet, only the totals.
        </p>
      )}
      {m.played && (m.wa?.predictions || m.wb?.predictions) ? (
        <p className="mt-3 text-detail text-muted-foreground">
          Side bets that {words.episode.toLowerCase()}: {m.a?.you ? "you" : first(m.a?.name ?? "")} {signed(m.wa?.predictions ?? 0)}
          {m.b ? `, ${m.b.you ? "you" : first(m.b.name)} ${signed(m.wb?.predictions ?? 0)}` : ""} (in the totals)
        </p>
      ) : null}
    </div>
  );
}

function Column({ g, who, total, lines: given, max, neg, played, dim, noBars, label, collapse, slotted, onFace, lens = "season pts", caps = false }: { g: GameView; who: TableRow | null; total: number | null; lines: Line[] | "hidden" | null; max: number; neg: boolean; played: boolean; dim?: boolean; noBars?: boolean; label?: string; collapse?: boolean; slotted?: boolean; onFace: (id: string) => void; lens?: string | null; /** A sport's names in condensed caps, as its pairs (lane 6 part 7). */ caps?: boolean }) {
  const [all, setAll] = useState(false);
  // A sport's starters by their slots, in the lineup's order and words (round e3n's check: K, the flex as W/R/T).
  const ls = g.lineup?.lineupSlots ?? null;
  const slots = slotted && Array.isArray(given) ? slotsFor(given.map((l) => l.id), ls) : new Map<string, string>();
  const ids = Array.isArray(given) ? (slots.size ? bySlots(given.map((l) => l.id), ls) : byPosition(g, given.map((l) => l.id))) : [];
  const sorted = Array.isArray(given) ? ids.map((id) => given.find((l) => l.id === id)!) : given;
  const lines = Array.isArray(sorted) && collapse && !all && sorted.length > 8 ? sorted.slice(0, 6) : sorted;
  const hidden = Array.isArray(sorted) && Array.isArray(lines) ? sorted.length - lines.length : 0;
  return (
    <div className="min-w-0">
      {who && (
        <div className="mb-2 flex items-center gap-2">
          <Avatar id={who.userId ?? who.playerId} name={who.name} size={28} />
          <b className="type-head min-w-0 truncate">{who.you ? "You" : first(who.name)}</b>
          {total !== null && <b className="type-num ml-auto text-num-lead leading-none">{fmt(total)}</b>}
        </div>
      )}
      {label && lines && lines !== "hidden" && lines.length > 0 && <p className="type-label mt-1 text-muted-foreground">{label}</p>}
      {lines === "hidden" ? (
        <p className="flex items-center gap-1.5 text-detail text-muted-foreground" data-matchup-hidden>
          <Lock className="size-3.5" aria-hidden />
          Shows when it locks
        </p>
      ) : lines === null ? (
        <p className="text-detail text-muted-foreground">No lineup</p>
      ) : (
        <ul className="flex flex-col">
          {lines.map((l) => {
            const c = faceIn(g, l.id);
            const w = (Math.abs(l.points) / max) * 100;
            return (
              <li key={l.id}>
                <button type="button" data-door-cast={l.id} onClick={() => onFace(l.id)} className={`nd-press flex min-h-11 w-full flex-col justify-center border-t border-border py-1.5 text-left ${dim ? "text-muted-foreground" : ""}`}>
                  <span className="flex w-full items-center gap-1.5">
                    <Face src={c?.photo ?? null} name={c?.name} out={c?.knocked} className="size-7 flex-none rounded-[2px] text-[12px]" />
                    <span className={`min-w-0 flex-1 truncate ${caps ? `font-semibold ${dim ? "text-detail" : "text-row"}` : "text-body-small font-semibold"}`}>{castName(c, g)}</span>
                    {(slots.get(l.id) ?? c?.role) && <span className="text-badge font-bold tracking-[0.04em] text-muted-foreground">{slots.get(l.id) ?? slotWord(c?.role)}</span>}
                    {played ? <b className={`type-num text-num-row ${caps ? (dim ? "font-normal text-muted-foreground" : "") : l.points > 0 ? "text-good" : "text-muted-foreground"}`}>{caps ? proj1(l.points) : signed(l.points)}</b> : lens === "projected" ? <span className={`tabular-nums text-muted-foreground ${dim ? "text-detail" : "text-body-small"}`} data-column-proj>{c?.projected != null ? proj1(c.projected) : "–"}</span> : lens ? <span className="type-num text-num-row text-muted-foreground">{fmt(c?.points ?? 0)}</span> : null}
                  </span>
                  {played && !noBars && (
                    <span className="relative mt-1 block h-1.5 w-full" aria-hidden>
                      <span className={`absolute top-0 h-full ${neg ? "left-1/2" : "left-0"} w-px bg-edge`} />
                      {l.points !== 0 && (
                        <span
                          className={`absolute top-0 h-full rounded-[1px] ${l.points > 0 ? "bg-good" : "bg-muted-foreground/60"}`}
                          style={neg ? (l.points > 0 ? { left: "50%", width: `${w / 2}%` } : { right: "50%", width: `${w / 2}%` }) : { left: 0, width: `${w}%` }}
                        />
                      )}
                    </span>
                  )}
                  {played && l.why.length > 0 && <span className="mt-1 line-clamp-2 text-[12px] leading-tight text-muted-foreground">{l.why.join(", ")}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hidden > 0 && (
        <button type="button" onClick={() => setAll(true)} className="inline-flex min-h-11 items-center text-body-small font-semibold" data-matchup-more>
          {hidden} more
        </button>
      )}
    </div>
  );
}

// ---------- step 2b: the league's week, a person's season, a castaway's and an athlete's weeks ----------

/** The league's other games this week (head to head): the two faces and records, then whether each is set, locked, or the
 *  score; each opens that matchup. Yours isn't repeated (it's the card above). */
export function WeekGames({ g, words, onOpen, behind = false }: { g: GameView; words: ShowData["words"]; onOpen: (playerId: string, episode: number) => void; behind?: boolean }) {
  const wk = g.games;
  if (!wk) return null;
  const others = wk.games.filter((x) => x.a !== g.playerId && x.b !== g.playerId);
  if (!others.length) return null;
  const row = (id: string | null) => (id ? (g.table.find((r) => r.playerId === id) ?? null) : null);
  const side = (r: TableRow | null, end?: boolean) =>
    r ? (
      <span className={`flex min-w-0 items-center gap-1.5 ${end ? "flex-row-reverse text-right" : ""}`}>
        <Avatar id={r.userId ?? r.playerId} name={r.name} size={26} />
        <span className="min-w-0">
          <b className="block truncate text-row font-semibold leading-tight">{first(r.name)}</b>
          {g.categories?.by === "categories" ? (
            <span className="type-num block text-detail text-muted-foreground">{recordWords(r.record, true) ?? ""}</span>
          ) : (
            <span className="block text-detail leading-tight text-muted-foreground">{r.record ? recordSaid(r.record) : ""}</span>
          )}
        </span>
      </span>
    ) : (
      <span className={`text-detail text-muted-foreground ${end ? "text-right" : ""}`}>{middleOf(g)}</span>
    );
  const status = (x: (typeof others)[number]) => {
    if (x.locked) return "Locked";
    // A week this seat hasn't caught up on: its lineups and scores wait for it, never "not set" (Round e3n).
    if (behind) return "After you catch up";
    const a = row(x.a), b = row(x.b);
    const out = [x.set.a ? null : a, x.b && x.set.b === false ? b : null].filter(Boolean) as TableRow[];
    if (!out.length) return x.b ? "Both set" : "Set";
    return `${out.map((r) => first(r.name)).join(" and ")} not set`;
  };
  return (
    <section className="mx-4 mt-5" data-week-games>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <h2 className="type-caption text-[20px]">The other games</h2>
        <span className="text-detail text-muted-foreground">
          {epName(words, wk.episode, "tag")}
        </span>
      </div>
      {others.map((x) => (
        <button key={x.a} type="button" data-week-game={x.a} onClick={() => onOpen(x.a, wk.episode)} className="nd-press grid min-h-[56px] w-full grid-cols-[1fr_auto_1fr_auto] items-center gap-2 border-t border-border py-1.5 text-left">
          {side(row(x.a))}
          <span className="text-detail text-muted-foreground">and</span>
          {side(row(x.b), true)}
          <span className="flex items-center gap-0.5 pl-1 text-detail text-muted-foreground">
            <span className="max-w-[86px] text-right leading-tight">{status(x)}</span>
            <ChevronRight className="size-4 flex-none" aria-hidden />
          </span>
        </button>
      ))}
    </section>
  );
}

/** That week's games (head to head), on an episode's sheet: each pairing and its score; each opens its matchup. */
export function EpisodeGames({ g, episode, onOpen, unit = "week" }: { g: GameView; episode: number; onOpen: (playerId: string) => void; unit?: string }) {
  if (g.plays.kind !== "result") return null;
  const seen = new Set<string>();
  const games: { a: TableRow; b: TableRow | null; us: number; them: number | null; r: "W" | "L" | "T"; median: boolean }[] = [];
  for (const r of g.table) {
    const s = g.plays.rows[r.playerId]?.find((x) => x.episode === episode);
    if (!s?.result || seen.has(r.playerId)) continue;
    const b = s.result.against ? (g.table.find((x) => x.playerId === s.result!.against) ?? null) : null;
    seen.add(r.playerId);
    if (b) seen.add(b.playerId);
    if (b?.you) games.push({ a: b, b: r, us: s.result.them ?? 0, them: s.result.us, r: s.result.r === "W" ? "L" : s.result.r === "L" ? "W" : "T", median: false });
    else games.push({ a: r, b, us: s.result.us, them: s.result.them, r: s.result.r, median: s.result.median });
  }
  if (!games.length) return null;
  return (
    <section className="mb-3" data-episode-games>
      <p className="type-label mb-1 text-muted-foreground">That {unit}&apos;s games</p>
      {games.map((x) => (
        <button key={x.a.playerId} type="button" data-episode-game={x.a.playerId} onClick={() => onOpen(x.a.playerId)} className="nd-press grid min-h-12 w-full grid-cols-[1fr_auto_1fr_auto] items-center gap-2 border-t border-border py-1 text-left">
          <span className="flex min-w-0 items-center gap-1.5">
            <ResultSquare r={x.r === "W" ? "win" : x.r === "L" ? "loss" : "tie"} />
            <b className="truncate text-row font-semibold">{x.a.you ? "You" : first(x.a.name)}</b>
          </span>
          <span className="type-num text-num-row">{scoreWords(x.us, x.them)}</span>
          <b className="truncate text-right text-row font-semibold">{x.b ? (x.b.you ? "You" : first(x.b.name)) : x.median ? middleOf(g) : "A bye"}</b>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </button>
      ))}
    </section>
  );
}

/** A week's best lineup from the same people (the top scores among its starters and bench, as many as started) against what was
 *  started: the cost, and the swap that would have made it (the bench player in, the starter out). Shows only: a sport's slots
 *  by position would make the plain top-N wrong. */
export function bestOf(w: TableRow["weeks"][number]): { scored: number; best: number; cost: number; inId: string | null; outId: string | null } {
  const lines = [...w.started.map((x) => ({ ...x, start: true })), ...w.bench.map((x) => ({ ...x, start: false }))].sort((p, q) => q.points - p.points);
  const pick = lines.slice(0, w.started.length);
  const scored = w.started.reduce((t, x) => t + x.points, 0);
  const best = pick.reduce((t, x) => t + x.points, 0);
  const inId = pick.find((x) => !x.start)?.id ?? null;
  const outId = [...w.started].sort((p, q) => p.points - q.points).find((x) => !pick.some((y) => y.id === x.id))?.id ?? null;
  return { scored, best, cost: Math.max(0, best - scored), inId, outId };
}

/** A week-by-week table with pinned names and a pinned total opens on its latest weeks, the leftmost one whole beside the names
 *  (scrolled to the very end, the first week's numbers peeked half-cut from under them; left at the start, the last ones did
 *  under the total): the earliest week from which every later one still fits before the total. Week headings carry
 *  data-week-col; the row's first and last headings are the pinned ones. The pinned ones stick inside the scroller's padding (the
 *  page's gutter), so the room between them is the scroller's width less both gutters, both pins and the table's cell spacing.
 *  The weeks in view share that room evenly (each widened, never narrowed), so the leftmost isn't left half-cut by the numbers'
 *  end against the total; a short season's few weeks fill the row too, up to 64px each. */
function useOpenOnLatest(scrollerRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const at = (x: Element) => x.getBoundingClientRect();
    const head = el.querySelectorAll<HTMLElement>("thead tr:last-child th");
    const cols = [...el.querySelectorAll<HTMLElement>("thead th[data-week-col]")];
    if (head.length < 2 || !cols.length) return;
    const cs = getComputedStyle(el);
    const padL = parseFloat(cs.paddingLeft) || 0, padR = parseFloat(cs.paddingRight) || 0;
    const table = el.querySelector("table");
    const gap = table ? parseFloat(getComputedStyle(table).borderSpacing) || 0 : 0;
    const pin = at(head[0]).width, total = at(head[head.length - 1]).width;
    // Where a column starts in the scrolled content, from the padding's edge (where the pinned names stick).
    const left = (x: Element) => at(x).left - box.left + el.scrollLeft - padL;
    const end = () => left(cols[cols.length - 1]) + at(cols[cols.length - 1]).width;
    const room = el.clientWidth - padL - padR - pin - total - 2 * gap;
    const from = cols.find((c) => end() - left(c) <= room) ?? cols[cols.length - 1];
    const n = cols.length - cols.indexOf(from);
    const each = Math.min(room / n, el.scrollWidth <= el.clientWidth ? 64 : Infinity) - (n > 1 ? gap * (n - 1) / n : 0);
    if (each > at(from).width + 0.5) for (const c of cols) c.style.minWidth = c.style.width = `${each}px`;
    if (el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, Math.min(left(from) - pin - gap, el.scrollWidth - el.clientWidth));
  }, [scrollerRef]);
}

/** A person's season under their week-by-week chart, as one table a week a column: the result each week (head to head: the
 *  square, who, the score), then a castaway a row (started on the raised fill, benched dim, the week they went home marked, their
 *  points for this person pinned at the end), then what the bench cost each week. */
export function PersonSeason({ g, r, words, sport, at = null, onMatchup, onWeek, onFace }: { g: GameView; r: TableRow; words: ShowData["words"]; sport?: boolean; at?: number | null; onMatchup: (episode: number) => void; onWeek?: (episode: number) => void; onFace: (id: string, episode?: number) => void }) {
  const weeks = r.weeks;
  const scroller = useRef<HTMLDivElement>(null);
  useOpenOnLatest(scroller);
  if (!weeks.length) return null;
  const sqOf = (n: number) => (g.plays.rows[r.playerId] ?? []).find((s) => s.episode === n) ?? null;
  const h2h = g.plays.kind === "result";
  const ids = byPosition(g, [...new Set([...r.team, ...weeks.flatMap((w) => [...w.started.map((x) => x.id), ...w.bench.map((x) => x.id)])])]);
  const cell = (id: string, w: (typeof weeks)[number]) => {
    const s = w.started.find((x) => x.id === id);
    if (s) return { start: true, p: s.points };
    const b = w.bench.find((x) => x.id === id);
    return b ? { start: false, p: b.points } : null;
  };
  const counted = (id: string) => weeks.reduce((t, w) => t + (w.started.find((x) => x.id === id)?.points ?? 0), 0);
  const costs = weeks.map((w) => bestOf(w));
  const season = costs.reduce((t, c) => t + c.cost, 0);
  const opp = (id: string | null | undefined) => (id ? g.table.find((x) => x.playerId === id) : undefined);
  const COL = "w-[40px] min-w-[40px]";
  return (
    <section data-person-season className="pb-2">
      <p className="mb-1.5 mt-5 flex items-baseline justify-between gap-2">
        <span className="type-label text-muted-foreground">The season</span>
        <span className="text-detail text-muted-foreground">started · on the bench, dim · <i className="inline-block size-1.5 rounded-full bg-live align-middle" aria-hidden /> went home</span>
      </p>
      <div ref={scroller} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" data-lineup-matrix>
        <table className="border-separate border-spacing-x-[3px] border-spacing-y-0 text-detail">
          <thead>
            <tr>
              <th className="sticky left-0 z-[1] bg-card" />
              {weeks.map((w) => {
                const s = sqOf(w.episode);
                const o = opp(s?.result?.against);
                return (
                  <th key={w.episode} data-week-col className={`${COL} pb-1 align-bottom font-normal`}>
                    {h2h && s?.result ? (
                      // The week's matchup: its square, who against and the week's name, one door.
                      <button type="button" data-person-week={w.episode} onClick={() => onMatchup(w.episode)} aria-label={`${epName(words, w.episode, "long")}: ${s.result.r === "W" ? "won" : s.result.r === "L" ? "lost" : "tied"} against ${o?.name ?? "the middle score"}, ${scoreWords(s.result.us, s.result.them)}`} className="nd-press flex min-h-11 w-full flex-col items-center justify-end gap-0.5">
                        <ResultSquare r={s.result.r === "W" ? "win" : s.result.r === "L" ? "loss" : "tie"} />
                        <span className="text-badge font-semibold">{o ? (o.you ? "You" : first(o.name)) : "Mid"}</span>
                        <span className={`type-caption block text-center text-detail ${w.episode === at ? "text-foreground" : "text-muted-foreground"}`}>
                          {epName(words, w.episode, "narrow")}
                        </span>
                      </button>
                    ) : onWeek ? (
                      // Their week, in place: the lineup above turns to it and comes into view (the drill pass, 2026-11-17).
                      <button
                        type="button"
                        data-season-week={w.episode}
                        aria-pressed={w.episode === at}
                        aria-label={`${epName(words, w.episode, "long")}: their lineup that ${words.episode.toLowerCase()}`}
                        onClick={(ev) => {
                          onWeek(w.episode);
                          ev.currentTarget.closest<HTMLElement>("[data-sheet-player]")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                        }}
                        className={`nd-press type-caption flex min-h-11 w-full items-end justify-center text-center text-detail underline decoration-border decoration-2 underline-offset-[4px] ${w.episode === at ? "text-foreground" : "text-muted-foreground"}`}
                      >
                        {epName(words, w.episode, "narrow")}
                      </button>
                    ) : (
                      <span className="type-caption block text-center text-detail text-muted-foreground">
                        {epName(words, w.episode, "narrow")}
                      </span>
                    )}
                  </th>
                );
              })}
              <th className="sticky right-0 z-[1] bg-card pl-2 text-right align-bottom">
                <span className="type-caption pb-0.5 text-detail font-normal text-muted-foreground">Pts</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ids.map((id) => {
              const c = faceIn(g, id);
              return (
                <tr key={id}>
                  <th scope="row" className="sticky left-0 z-[1] bg-card pr-1 text-left font-normal">
                    <button type="button" data-door-cast={id} onClick={() => onFace(id)} className="flex min-h-11 max-w-[104px] items-center gap-1.5">
                      <Face src={c?.photo ?? null} name={c?.name} out={c?.knocked} className="size-6 flex-none rounded-[2px] text-badge" />
                      <span className={`truncate text-detail font-semibold ${c?.knocked ? "text-muted-foreground" : ""}`}>{castName(c, g)}</span>
                      {c?.role && <span className="text-badge font-bold text-muted-foreground">{c.role}</span>}
                    </button>
                  </th>
                  {weeks.map((w) => {
                    const x = cell(id, w);
                    return (
                      <td key={w.episode} className={`relative ${COL} h-11 rounded-[2px] border-t border-border p-0 text-center align-middle ${x?.start ? "bg-secondary" : ""}`}>
                        {x ? (
                          // That castaway that week: their sheet, at that episode of their story (the drill pass, 2026-11-17).
                          <button type="button" data-season-cell={`${id}:${w.episode}`} aria-label={`${castName(c, g)}, ${epName(words, w.episode, "long")}: ${signed(x.p)}${x.start ? "" : " on the bench"}`} onClick={() => onFace(id, w.episode)} className={`nd-press type-num grid h-11 w-full place-items-center text-num-row ${x.start ? "text-foreground" : "text-muted-foreground"}`}>
                            {signed(x.p)}
                          </button>
                        ) : (
                          <span className="text-muted-foreground/50">·</span>
                        )}
                        {c?.out === w.episode && <i aria-label="went home" className="pointer-events-none absolute right-0.5 top-1 size-1.5 rounded-full bg-live" />}
                      </td>
                    );
                  })}
                  <td className="sticky right-0 z-[1] border-t border-border bg-card pl-2 text-right">
                    <b className="type-num text-num-row">{signed(counted(id))}</b>
                  </td>
                </tr>
              );
            })}
            {[...new Set(weeks.flatMap((w) => (w.slots ?? []).map((x) => x.slot)))].map((k) => (
                // Round 5 (B2, V-L2-004): a group slot's points each week, so the table adds up to the total.
                <tr key={`slot-${k}`} data-person-slot={k}>
                  <th scope="row" className="sticky left-0 z-[1] bg-card pr-1 text-left text-detail font-semibold">
                    Group slot{weeks.some((w) => (w.slots ?? []).length > 1) ? ` ${k + 1}` : ""}
                  </th>
                  {weeks.map((w) => {
                    const x = (w.slots ?? []).find((y) => y.slot === k);
                    return (
                      <td key={w.episode} className={`${COL} h-11 rounded-[2px] border-t border-border text-center ${x?.status === "held" ? "bg-secondary" : ""}`}>
                        <span className={`type-num text-num-row ${x?.status === "held" ? "" : "text-muted-foreground"}`}>{x?.status === "held" ? signed(x.points) : "–"}</span>
                      </td>
                    );
                  })}
                  <td className="sticky right-0 z-[1] border-t border-border bg-card pl-2 text-right">
                    <b className="type-num text-num-row">{signed(weeks.reduce((t, w) => t + ((w.slots ?? []).find((y) => y.slot === k && y.status === "held")?.points ?? 0), 0))}</b>
                  </td>
                </tr>
              ))}
            {!sport && (
              <tr data-person-bench>
                <th scope="row" className="sticky left-0 z-[1] bg-card pr-1 text-left text-detail font-semibold text-muted-foreground">
                  Bench cost
                </th>
                {costs.map((c, i) => (
                  <td key={weeks[i].episode} className={`${COL} h-11 border-t border-border text-center`}>
                    <span className={`type-num text-num-row ${c.cost > 0 ? "text-foreground" : "text-muted-foreground"}`}>{c.cost > 0 ? fmt(c.cost) : "0"}</span>
                  </td>
                ))}
                <td className="sticky right-0 z-[1] border-t border-border bg-card pl-2 text-right">
                  <b className="type-num text-num-row">{fmt(season)}</b>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {!sport && (
        <p className="mt-1.5 text-detail leading-snug text-muted-foreground">
          Bench cost: what the best lineup from the same people would have added that {words.episode.toLowerCase()}. {season > 0 ? `${fmt(season)} over the season.` : "None this season."}
        </p>
      )}
    </section>
  );
}

/** The athlete chart's three stats' colours (Ember, Orchid, Lake: the chart set). */
export const STACK = ["#f2804b", "#a76bb0", "#5089c9"];

type Logged = { episode: number; opponent: string | null; items: { label: string; value: string }[] };

/** An athlete's season, game by game: their three main stats (the ones they record most, by how much they move), each a small bar
 *  chart on its own scale, the opponent under each game. The log stays under it as the table. */
export function AthleteChart({ games, words }: { games: Logged[]; words: ShowData["words"] }) {
  const ordered = [...games].sort((p, q) => p.episode - q.episode);
  if (ordered.length < 2) return null;
  const num = (v: string) => (/^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : null);
  const labels = new Map<string, (number | null)[]>();
  ordered.forEach((gm, i) => {
    for (const it of gm.items) {
      const v = num(it.value);
      if (v === null) continue;
      if (!labels.has(it.label)) labels.set(it.label, Array(ordered.length).fill(null));
      labels.get(it.label)![i] = v;
    }
  });
  const spread = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null);
    return v.length < 2 ? 0 : Math.max(...v) - Math.min(...v);
  };
  const picked = [...labels]
    .filter(([, xs]) => xs.filter((x) => x !== null).length >= 2 && xs.some((x) => x))
    .sort((p, q) => q[1].filter((x) => x !== null).length - p[1].filter((x) => x !== null).length || spread(q[1]) - spread(p[1]))
    .slice(0, 3);
  if (!picked.length) return null;
  return (
    <section className="mt-3" data-athlete-chart>
      <p className="type-label mb-1 text-muted-foreground">Game by game</p>
      {picked.map(([label, xs], li) => {
        const max = Math.max(1, ...xs.map((x) => Math.abs(x ?? 0)));
        const wide = xs.length > 8;
        return (
          <div key={label} className="flex items-end gap-2 border-t border-border py-1.5" data-athlete-stat={label}>
            <span className="w-[56px] flex-none pb-0.5 text-detail font-semibold">{label}</span>
            <div className={`min-w-0 flex-1 ${wide ? "overflow-x-auto [scrollbar-width:none]" : ""}`}>
              <div className="flex items-end gap-1" style={{ width: wide ? xs.length * 32 : undefined }}>
                {xs.map((x, i) => (
                  <span key={i} className="flex min-w-[28px] flex-1 flex-col items-center gap-0.5">
                    <span className="type-num text-badge text-muted-foreground">{x ?? "–"}</span>
                    {/* A bar from the zero line: up for a positive, a muted bar under the line for a negative, the line alone for 0. */}
                    <span className="flex h-[40px] w-full flex-col justify-end">
                      {x !== null && x > 0 && <span className="block w-full rounded-[1px]" style={{ height: Math.max(2, (x / max) * 34), background: STACK[li] }} />}
                    </span>
                    <span className="block h-px w-full bg-edge" />
                    <span className="flex h-[10px] w-full flex-col">{x !== null && x < 0 && <span className="block w-full rounded-[1px] bg-muted-foreground/60" style={{ height: Math.max(2, (-x / max) * 10) }} />}</span>
                    {li === picked.length - 1 && <span className="max-w-full truncate text-badge text-muted-foreground">{ordered[i].opponent ?? `${words.ep}${ordered[i].episode}`}</span>}
                  </span>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

// ---------- step 2c: side by side, the compare, and the game's own scoring table ----------

type Pair = { slot: string; a: Line | null; b: Line | null };

/** A number as the page shows it, and a total from the numbers shown (so the parts always add up to it). */
const r1 = (n: number) => Math.round(n * 10) / 10;
const sumShown = (xs: number[]) => r1(xs.reduce((t, x) => t + r1(x), 0));
// A sport's position as a lineup card says it: slot-words.ts (one word everywhere: round e3n).
export { slotWord };

/** Pairs two lineups to read across. A sport's by position (QB with QB, your nth RB with their nth RB; anyone left without a
 *  partner as Flex); a show's by rank once scored (your best against their best, "Best", "2nd best": its slots are
 *  interchangeable, so a slot pairing would be invented). Null for a show before it's scored: two plain lists then. */
export function pairLines(g: GameView, a: Line[], b: Line[], played: boolean): Pair[] | null {
  // Cast properties (chunk 5): a game with lineup slots pairs slot by slot, each side's starters matched to its slots as the engine
  // matches them (QB with QB, W/R/T with W/R/T), its own label on each row.
  const plan = g.slotPlan;
  if (plan) {
    const byId = (xs: Line[]) => new Map(xs.map((l) => [l.id, l]));
    const mineA = byId(a), mineB = byId(b);
    const oa = matchSlots(a.map((l) => l.id), plan.fits, plan.widths);
    const ob = matchSlots(b.map((l) => l.id), plan.fits, plan.widths);
    return plan.labels.map((label, i) => ({ slot: slotWord(label), a: (oa[i] && mineA.get(oa[i]!)) || null, b: (ob[i] && mineB.get(ob[i]!)) || null }));
  }
  const role = (l: Line) => (faceIn(g, l.id)?.role ?? "").toUpperCase();
  const sport = [...a, ...b].some((l) => role(l));
  const byPts = (xs: Line[]) => [...xs].sort((p, q) => q.points - p.points);
  if (!sport) {
    if (!played) return null;
    const A = byPts(a), B = byPts(b);
    return Array.from({ length: Math.max(A.length, B.length) }, (_, i) => ({ slot: i === 0 ? "Best" : `${ordinal(i + 1)} best`, a: A[i] ?? null, b: B[i] ?? null }));
  }
  const order = (r: string) => (POSITION_ORDER.indexOf(r) < 0 ? 99 : POSITION_ORDER.indexOf(r));
  const roles = [...new Set([...a, ...b].map(role))].sort((p, q) => order(p) - order(q));
  const out: Pair[] = [];
  const leftA: Line[] = [], leftB: Line[] = [];
  for (const r of roles) {
    const A = byPts(a.filter((l) => role(l) === r)), B = byPts(b.filter((l) => role(l) === r));
    const n = Math.min(A.length, B.length);
    for (let i = 0; i < n; i++) out.push({ slot: slotWord(r) || "–", a: A[i], b: B[i] });
    leftA.push(...A.slice(n));
    leftB.push(...B.slice(n));
  }
  // Flex: the rest, best against best; placed before a sport's kicker and defense, as a lineup card reads.
  const flex: Pair[] = Array.from({ length: Math.max(leftA.length, leftB.length) }, (_, i) => ({ slot: "Flex", a: byPts(leftA)[i] ?? null, b: byPts(leftB)[i] ?? null }));
  const tail = out.findIndex((p) => ["K", "DEF"].includes(p.slot));
  return tail < 0 ? [...out, ...flex] : [...out.slice(0, tail), ...flex, ...out.slice(tail)];
}

/** Yours and theirs: one pair of colours for both sides, in the bars, the compare's series and its key (never a person's colour,
 *  never the due yellow, never the win's teal). */
const YOURS = "var(--foreground)";
const THEIRS = "#8f8aa3";

/** One pair, read across from the slot in the middle. Each side's bar starts at a zero line set in from the slot and grows
 *  outward for points, on one scale; a negative is a short outline pointing back toward the slot. The higher number is bold, the
 *  lower muted. A Flex row says each player's own position. */
function PairRow({ g, p, max, played, onCompare, proj = false, lens = "actual", league = null, week = null, live = null, secret = false }: { g: GameView; p: Pair; max: number; played: boolean; onCompare: (a: string, b: string) => void; proj?: boolean; lens?: "proj" | "actual"; league?: string | null; week?: number | null; live?: WeekLivePlayers | null; secret?: boolean }) {
  // Lane 6 part 6 (l6-p6-s3-shape.md): the number and the stat line by the lens, Projected or Actual; Actual's bar carries a tick at
  // the player's projection (did he reach it, without reading), green once he passed it.
  const projOf = (l: Line | null) => (proj && l ? (faceIn(g, l.id)?.projected ?? null) : null);
  // Lane 6 part 8: a week being played, each starter's game: to come (his kickoff in the number's place), live, final, a bye.
  const stOf = (l: Line | null) => (l && live ? (live[l.id] ?? null) : null);
  const waits = (l: Line | null) => lens === "actual" && ["pre", "bye", "held"].includes(stOf(l)?.state ?? "");
  const valueOf = (l: Line | null) => (lens === "proj" ? projOf(l) : played && l && !waits(l) ? l.points : null);
  const va = valueOf(p.a), vb = valueOf(p.b);
  // A bye scores nothing: the side that played wins the pair (the part 8 check: Taylor's 48.1 read as a loss beside a BYE).
  const cmp = (l: Line | null, v: number | null) => (v === null && lens === "actual" && stOf(l)?.state === "bye" ? 0 : v);
  const ca = cmp(p.a, va), cb = cmp(p.b, vb);
  const win = ca !== null && cb !== null && p.a && p.b ? (ca > cb ? "a" : cb > ca ? "b" : null) : null;
  // Lane 6 part 10: muted means one thing, a settled pair's lower number (never a live one, never a projection).
  const settled = lens === "actual" && [p.a, p.b].every((l) => !live || ["final", "bye"].includes(stOf(l)?.state ?? ""));
  const numbers = lens === "proj" ? proj : played;
  // Lane 6 part 7 (the part 6 check's P1: Diggs "rec yds · receptions" against Collins "rec yds · rec TDs"): both sides' lines on the
  // same stats, the three that score most between the two, so the pair reads across.
  // Projected: his projection's line; Actual: his line for this week (only when his newest line is this week's).
  const statsIn = (id: string) => {
    const c = faceIn(g, id);
    return lens === "proj" ? (proj ? c?.projStats : null) : played && week !== null && c?.statsOf === week ? c?.stats : null;
  };
  const pairKeys = (() => {
    const sum = new Map<string, number>();
    for (const l of [p.a, p.b]) for (const x of (l ? statsIn(l.id) : null) ?? []) sum.set(x.key, (sum.get(x.key) ?? 0) + Math.abs(x.points));
    return [...sum].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => k);
  })();
  const side = (l: Line | null, end: boolean, k: "a" | "b") => {
    if (!l)
      return secret && end ? (
        <span className="flex items-center justify-between gap-1.5 self-center" aria-label="shows as his game starts" data-pair-secret>
          <span className="held-hatch h-2.5 w-14 rounded-[1px]" />
          <span className="held-hatch size-7 flex-none rounded-[2px]" />
        </span>
      ) : (
        <span className={`self-center text-detail text-muted-foreground ${end ? "text-left" : "text-right"}`}>–</span>
      );
    const c = faceIn(g, l.id);
    const w = (Math.abs(l.points) / max) * 100;
    const strong = win === k;
    const v = k === "a" ? va : vb;
    const pr = projOf(l);
    // A stat of the pair's he has no figure for is left out, never said as 0 (his line lists only what scored most).
    const own = statsIn(l.id) ?? [];
    const mine = pairKeys.map((key) => own.find((x) => x.key === key)).filter((x): x is NonNullable<typeof x> => !!x);
    // A starter with no line that week says so (the check's P1: a bare "0" read as broken); why (a bye, out) isn't in the view.
    const st = stOf(l);
    const line = league && mine.length ? statWords(mine, league) : lens === "actual" && played && l.why.length ? l.why.join(" · ") : league && lens === "actual" && played && !waits(l) && l.points === 0 && week !== null ? (st?.state === "live" ? null : "No stats") : null;
    // Actual, his game still to come: its kickoff, muted ("SUN" over "1:00 PM"); no game this week: a quiet BYE.
    const num =
      lens === "actual" && st?.state === "held" ? (
        <span className="flex flex-none items-center text-muted-foreground" role="img" aria-label="score hidden" data-pair-held>
          <EyeOff className="size-4" aria-hidden />
        </span>
      ) : lens === "actual" && st?.state === "pre" ? (
        <span className="flex flex-none flex-col items-center leading-none text-muted-foreground" data-pair-kick={st.at ?? ""}>
          {st.at && <span className="type-kicker ">{dayOf(Date.parse(st.at))}</span>}
          <span className="type-num mt-0.5 text-[12px]">{st.at ? timeOf(Date.parse(st.at)) : "–"}</span>
          {/* His projection under his kickoff, as the page's table has it (the part 10 check: a projection there, a kickoff here). */}
          {pr !== null && (
            <span className="mt-1 text-badge" data-pair-kick-proj={pr}>
              <span className="tabular-nums text-foreground/90">{proj1(pr)}</span> proj
            </span>
          )}
        </span>
      ) : lens === "actual" && st?.state === "bye" ? (
        <span className="type-kicker flex-none rounded-[2px] bg-quiet-tag px-1.5 py-0.5 text-quiet-tag-foreground" data-pair-bye>
          Bye
        </span>
      ) : numbers ? (
        <span className={`flex flex-none flex-col leading-none ${end ? "items-start" : "items-end"}`}>
          <span className="flex items-center gap-1">
            {lens === "actual" && st?.state === "live" && <i aria-label="playing now" data-pair-live className="size-1.5 rounded-full bg-live" />}
            {/* A projection in upright plain figures, a score in the italic score face; the lower muted only once both are settled. */}
            <b className={lens === "proj" ? `text-body tabular-nums ${strong ? "font-bold" : "font-normal"}` : `type-num text-[17px] ${strong ? "text-foreground" : win && settled ? "font-normal text-muted-foreground" : "font-normal text-foreground"}`}>{v === null ? "–" : lens === "proj" || league ? proj1(v) : signed(r1(v))}</b>
          </span>
          {lens === "actual" && st?.state === "live" && pr !== null && <span className="mt-0.5 text-[12px] text-muted-foreground"><span className="tabular-nums text-foreground/90">{proj1(pr)}</span> proj</span>}
        </span>
      ) : null;
    return (
      <span className={`flex min-w-0 flex-col ${end ? "items-start" : "items-end"}`}>
        <span className={`flex w-full min-w-0 items-center gap-1.5 ${end ? "" : "flex-row-reverse"}`}>
          {/* A projection is never drawn as a score (the check, PFD R1): muted, the pair's higher by weight alone. */}
          {num}
          <span className={`min-w-0 flex-1 ${end ? "text-left" : "text-right"}`}>
            {/* A name in a row is read (the type pass, DESIGN.md's reading layer): normal width, a long surname wrapping, never cut. */}
            <span className={`block text-row font-semibold leading-tight [overflow-wrap:anywhere] ${win && win !== k && settled && numbers ? "text-muted-foreground" : ""}`}>{castName(c, g)}</span>
            {p.slot === "Flex" && c?.role && <span className="block text-badge font-bold text-muted-foreground">{slotWord(c.role.toUpperCase())}</span>}
          </span>
          <Face src={c?.photo ?? null} name={c?.name} out={c?.knocked} className="size-7 flex-none rounded-[2px] text-[12px]" />
        </span>
        {/* His number first (the check: "#17 23.7" read as two numbers side by side), then the line, broken only between its parts. */}
        {(line || c?.number) && (
          <span className={`mt-0.5 w-full text-[12px] leading-snug text-muted-foreground ${end ? "text-left" : "text-right"}`} data-pair-line={lens}>
            {[c?.number ? `#${c.number}` : null, ...(line ? line.split(" · ") : [])].filter(Boolean).map((part, i, all) => (
              // Each part kept whole, its dot after it, so a wrapped line never starts with one.
              <span key={i}>
                <span className="whitespace-nowrap">{`${part}${i < all.length - 1 ? " ·" : ""}`}</span>{" "}
              </span>
            ))}
          </span>
        )}
        {played && lens === "actual" && !waits(l) && (
          <span className={`relative mt-1 flex h-1.5 w-full ${end ? "" : "justify-end"}`} aria-hidden>
            {l.points > 0 && <span className="h-full rounded-[1px]" style={{ width: `${Math.max(3, w)}%`, background: k === "a" ? YOURS : THEIRS }} />}
            {l.points < 0 && <span className={`h-full rounded-[1px] border border-muted-foreground ${end ? "" : "ml-auto"}`} style={{ width: `${Math.max(6, w / 3)}%` }} />}
            {pr !== null && pr > 0 && (
              <span data-pair-tick={l.points >= pr ? "passed" : "short"} className={`absolute -top-1 h-3.5 w-0.5 ${l.points >= pr && st?.state !== "live" ? "bg-good" : "bg-edge"}`} style={{ [end ? "left" : "right"]: `${Math.min(100, (pr / max) * 100)}%` }} />
            )}
          </span>
        )}
      </span>
    );
  };
  const can = !!(p.a && p.b);
  const label = can ? `${p.slot}: ${faceIn(g, p.a!.id)?.name} ${played ? signed(r1(p.a!.points)) : ""} against ${faceIn(g, p.b!.id)?.name} ${played ? signed(r1(p.b!.points)) : ""}. Compare them.` : undefined;
  return (
    <button type="button" disabled={!can} aria-label={label} onClick={() => can && onCompare(p.a!.id, p.b!.id)} data-pair={p.slot} data-pair-ids={[p.a?.id, p.b?.id].filter(Boolean).join(" ")} className={`grid min-h-[52px] w-full grid-cols-[1fr_44px_1fr] items-start gap-1.5 border-t border-border py-2 text-left ${can ? "nd-press" : "cursor-default"}`}>
      {side(p.a, false, "a")}
      {/* The slot, and a chevron that says the row opens (the main session: no "Tap a pair" sentence). */}
      <span className="mt-1.5 flex flex-col items-center text-muted-foreground">
        <span className="type-label text-center text-muted-foreground">{p.slot}</span>
        {can && <ChevronRight className="mt-1 size-3.5 opacity-70" aria-hidden />}
      </span>
      {side(p.b, true, "b")}
    </button>
  );
}

/** Two lineups read across, slot by slot (null pairing: a show before it's scored, two plain lists instead, by the caller). */
type WeekLivePlayers = NonNullable<GameView["weekLive"]>["players"];

export function PairedLineups({ g, pairs, a, b, played, onCompare, proj = false, lens = "actual", onLens, league = null, week = null, live = null, secret = false }: { g: GameView; pairs: Pair[]; a: Line[]; b: Line[]; played: boolean; onCompare: (a: string, b: string) => void; proj?: boolean; lens?: "proj" | "actual"; onLens?: (to: "proj" | "actual") => void; league?: string | null; week?: number | null; live?: WeekLivePlayers | null; /** Theirs partly secret till each kicks off (lane 6 part 9): an empty side hatched. */ secret?: boolean }) {
  // One scale for the bars and the projection ticks on them.
  const projs = proj ? [...a, ...b].map((l) => faceIn(g, l.id)?.projected ?? 0) : [];
  const max = Math.max(1, ...[...a, ...b].map((l) => Math.abs(l.points)), ...(played ? projs : []));
  return (
    <div className="mt-2" data-matchup-pairs>
      {/* Lane 6 part 6: Projected | Actual once the week's played (Yahoo's switch, BACKLOG 472); before it, the rows are projected. */}
      {/* The lens stays in view while the pairs scroll (the part 6 check: "Projected" was gone by row 2; a projection must never
          read as a result). */}
      {onLens ? (
        <div className="sticky top-0 z-10 -mx-1 bg-card px-1 pt-1 pb-2" data-pair-lens={lens}>
          <div className="mx-auto w-[220px]">
            <Segmented label="Show each player's" options={[{ id: "proj", title: "Projected" }, { id: "actual", title: "Actual" }]} value={lens} onPick={onLens} attrs={(id) => ({ "data-lens": id })} />
          </div>
        </div>
      ) : proj && !played ? (
        <p className="type-label sticky top-0 z-10 bg-card py-1.5 text-center text-muted-foreground" data-pair-lens="proj">Projected</p>
      ) : null}
      {pairs.map((p, i) => (
        <PairRow key={`${p.slot}-${i}`} g={g} p={p} max={max} played={played} onCompare={onCompare} proj={proj} lens={lens} league={league} week={week} live={live} secret={secret} />
      ))}
    </div>
  );
}

/** Two players side by side (from a matchup's pair): this week and every week of this game at its scoring, as one chart the
 *  width of the screen (yours and theirs in their pair of colours, the week you came from tinted, values on the bars when it
 *  fits), then the weeks in numbers. Who has each is said in words. */
export function CompareBody({ g, a, b, episode, words, onFace, onEpisode }: { g: GameView; a: string; b: string; episode?: number | null; words: ShowData["words"]; onFace: (id: string, episode?: number | null) => void; onEpisode?: (n: number) => void }) {
  const cw0 = g.castWeeks;
  // Lane 6 part 9: a pair opened from a week being played has that week too, its points so far (castWeeks counts results only).
  const wl = g.weekLive && cw0 && !cw0.episodes.includes(g.weekLive.episode) && (g.weekLive.players[a] || g.weekLive.players[b]) ? g.weekLive : null;
  const soFar = (id: string) => wl?.players[id]?.points ?? 0;
  const cw = cw0 && wl ? { ...cw0, episodes: [...cw0.episodes, wl.episode], points: { ...cw0.points, [a]: [...(cw0.points[a] ?? cw0.episodes.map(() => 0)), soFar(a)], [b]: [...(cw0.points[b] ?? cw0.episodes.map(() => 0)), soFar(b)] } } : cw0;
  const holders = (id: string) => g.table.filter((r) => r.team.includes(id));
  const whose = (id: string) => {
    const hs = holders(id);
    return hs.length ? hs.map((r) => (r.you ? "Yours" : `${first(r.name)}'s`)).join(", ") : "Free";
  };
  const ca = faceIn(g, a), cb = faceIn(g, b);
  if (!cw || !ca || !cb) return <p className="pb-3 text-row text-muted-foreground">No weeks counted yet in this game.</p>;
  const sa = (cw.points[a] ?? cw.episodes.map(() => 0)).map(r1), sb = (cw.points[b] ?? cw.episodes.map(() => 0)).map(r1);
  // The week under way is "so far", never in the season's total or its count of weeks.
  const counted = cw.episodes.length - (wl ? 1 : 0);
  const ta = sumShown(sa.slice(0, counted)), tb = sumShown(sb.slice(0, counted));
  const at = episode != null ? cw.episodes.indexOf(episode) : -1;
  const top = Math.max(1, ...sa, ...sb), bot = Math.min(0, ...sa, ...sb);
  const n = cw.episodes.length, W = 356, colW = Math.max(30, Math.floor(W / n)), SW = Math.max(W, n * colW);
  const H = 130, PAD = 16;
  const y = (v: number) => PAD + ((top - v) / (top - bot)) * (H - PAD * 2);
  // Values on the bars only when two side by side fit (each about 6.5px a character at 11px); else the weeks in numbers below.
  const bw0 = Math.min(22, (colW - 12) / 2);
  const labels = n <= 6 && Math.max(...[...sa, ...sb].map((v) => signed(v).length)) * 6.5 <= bw0 + 2;
  const head = (c: NonNullable<typeof ca>, total: number, wk: number | null, colour: string) => (
    <button type="button" data-door-cast={c.id} onClick={() => onFace(c.id, at >= 0 ? episode : null)} className="nd-press flex min-w-0 flex-col items-center text-center">
      <Face src={c.photo} name={c.name} out={c.left} className="size-14 rounded-[3px] text-[22px]" />
      <b className="type-head mt-1.5 flex max-w-full items-center gap-1 truncate">
        <i className="inline-block size-2.5 flex-none rounded-[2px]" style={{ background: colour }} aria-hidden />
        {castName(c, g)}
      </b>
      <span className="mt-0.5 text-detail text-muted-foreground">{[c.role ? slotWord(c.role.toUpperCase()) : null, whose(c.id)].filter(Boolean).join(" · ")}</span>
      {wk !== null && <b className="type-num mt-1 text-num-lead leading-none">{signed(wk)}</b>}
      <span className="mt-0.5 text-detail text-muted-foreground">
        {wk !== null ? `${epName(words, episode!, "tag")}${wl && episode === wl.episode ? " so far" : ""} · ` : ""}
        {fmt(total)} over {counted} {counted === 1 ? "week" : "weeks"}
      </span>
    </button>
  );
  return (
    <div className="pb-3" data-compare={`${a}:${b}`}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        {head(ca, ta, at >= 0 ? sa[at] : null, YOURS)}
        <span className="mt-5 text-detail text-muted-foreground">and</span>
        {head(cb, tb, at >= 0 ? sb[at] : null, THEIRS)}
      </div>
      <p className="type-label mb-1 mt-4 text-muted-foreground">Week by week</p>
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <div className="relative" style={{ width: SW }}>
        <svg width={SW} height={H + 20} role="img" aria-label={cw.episodes.map((e, i) => `${epName(words, e, "short")}: ${castName(ca, g)} ${signed(sa[i])}, ${castName(cb, g)} ${signed(sb[i])}`).join("; ")} className="block">
          {at >= 0 && <rect x={at * colW + 1} width={colW - 2} y={0} height={H + 2} rx={3} fill="var(--secondary)" />}
          <line x1={0} x2={SW} y1={y(0)} y2={y(0)} stroke="var(--edge)" strokeWidth={1} />
          {cw.episodes.map((e, i) => {
            const bw = Math.min(22, (colW - 12) / 2), x0 = i * colW + colW / 2 - bw - 1;
            return (
              <g key={e}>
                {[sa[i], sb[i]].map((v, k) => {
                  const x = x0 + k * (bw + 2);
                  return (
                    <g key={k}>
                      {v > 0 && <rect x={x} width={bw} y={y(v)} height={Math.max(1, y(0) - y(v))} fill={k ? THEIRS : YOURS} rx={1} />}
                      {v < 0 && <rect x={x + 0.5} width={bw - 1} y={y(0)} height={Math.max(1, y(v) - y(0))} fill="none" stroke="var(--muted-foreground)" rx={1} />}
                      {labels && v !== 0 && (
                        <text x={x + bw / 2} y={v > 0 ? y(v) - 4 : y(v) + 11} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
                          {signed(v)}
                        </text>
                      )}
                    </g>
                  );
                })}
                <text x={i * colW + colW / 2} y={H + 14} textAnchor="middle" fontSize={11} fontWeight={i === at ? 700 : 400} fill={i === at ? "var(--foreground)" : "var(--muted-foreground)"}>
                  {epName(words, e, "narrow")}
                </text>
              </g>
            );
          })}
        </svg>
        {/* Each week a door, in place: the heads above read that week (the drill pass, 2026-11-17). */}
        {onEpisode && (
          <div className="absolute inset-0 flex">
            {cw.episodes.map((e, i) => (
              <button key={e} type="button" data-compare-week={e} aria-pressed={i === at} aria-label={`${epName(words, e, "short")}: ${castName(ca, g)} ${signed(sa[i])}, ${castName(cb, g)} ${signed(sb[i])}`} onClick={() => onEpisode(e)} className="h-full flex-none rounded-[3px] active:bg-foreground/[0.06]" style={{ width: colW }} />
            ))}
          </div>
        )}
        </div>
      </div>
      {!labels && (
        <table className="mt-2 w-full text-row" data-compare-table>
          <thead>
            <tr className="text-detail text-muted-foreground">
              <th className="py-1 text-left font-normal">{words.episode}</th>
              <th className="py-1 text-right font-semibold">{castName(ca, g)}</th>
              <th className="py-1 text-right font-semibold">{castName(cb, g)}</th>
            </tr>
          </thead>
          <tbody>
            {cw.episodes.map((e, i) => (
              <tr key={e} className={`border-t border-border ${i === at ? "bg-secondary" : ""}`}>
                <td className="text-muted-foreground">
                  {onEpisode ? (
                    <button type="button" data-compare-row={e} aria-pressed={i === at} onClick={() => onEpisode(e)} className="flex min-h-11 w-full items-center text-left underline decoration-border decoration-2 underline-offset-[4px]">
                      {epName(words, e, "tag")}
                    </button>
                  ) : (
                    <span className="block py-1.5">
                      {epName(words, e, "tag")}
                    </span>
                  )}
                </td>
                <td className={`type-num py-1.5 text-right ${sa[i] > sb[i] ? "font-bold" : "text-muted-foreground"}`}>{signed(sa[i])}</td>
                <td className={`type-num py-1.5 text-right ${sb[i] > sa[i] ? "font-bold" : "text-muted-foreground"}`}>{signed(sb[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** The game's own scoring table (the stat table's game lens): everyone in the pool by the name the game reads them by (a first
 *  name, the last initial only when two would read the same), their points each week at this game's scoring and the total (from
 *  the numbers shown), and who has them as faces (yours first and ringed; three and a count past four, so a castaway everyone
 *  holds fits the same width; one holder named), or Free; filtered (All, Free, yours; a sport's positions; a search past 40),
 *  sorted by the total or by any week (tap its heading), opening on the latest week, your rows lifted on the raised fill.
 *  `ground`: what the table sits on (the page; a sheet's panel), which the pinned names and total are filled with, out over the
 *  gutters, so nothing scrolling under them shows past them. */
export function GameTable({ g, words, onFace, ground = "var(--background)" }: { g: GameView; words: ShowData["words"]; onFace: (id: string, episode?: number) => void; ground?: string }) {
  const cw = g.castWeeks;
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(40);
  const [sortBy, setSortBy] = useState<number | "total">("total");
  const scroller = useRef<HTMLDivElement>(null);
  useOpenOnLatest(scroller);
  const holders = useMemo(() => {
    const m = new Map<string, TableRow[]>();
    for (const r of g.table) for (const id of r.team) m.set(id, [...(m.get(id) ?? []), r]);
    return m;
  }, [g.table]);
  const roles = [...new Set(g.cast.map((c) => slotWord((c.role ?? "").toUpperCase())).filter(Boolean))].sort((p, q2) => (POSITION_ORDER.indexOf(p) < 0 ? 99 : POSITION_ORDER.indexOf(p)) - (POSITION_ORDER.indexOf(q2) < 0 ? 99 : POSITION_ORDER.indexOf(q2)));
  const eps = cw?.episodes ?? [];
  const shownPts = (id: string) => (cw?.points[id] ?? eps.map(() => 0)).map(r1);
  const total = (id: string) => sumShown(shownPts(id));
  const key = (id: string) => (sortBy === "total" ? total(id) : (shownPts(id)[sortBy] ?? 0));
  const mine = new Set(g.you?.team ?? []);
  const rows = g.cast
    .filter((c) => (filter === "free" ? !holders.has(c.id) && !c.left : filter === "mine" ? mine.has(c.id) : filter === "all" ? true : slotWord((c.role ?? "").toUpperCase()) === filter))
    .filter((c) => !q.trim() || c.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((p, q2) => key(q2.id) - key(p.id) || p.name.localeCompare(q2.name));
  const big = g.cast.length > 40;
  const chips: [string, string][] = [["all", "All"], ["free", "Free"], ["mine", "Yours"], ...roles.map((r) => [r, r] as [string, string])];
  // Who holds them, under the name: their faces, yours first; one holder named beside theirs; nobody, Free (or when they left).
  const whose = (c: (typeof g.cast)[number], yours: boolean) => {
    const hs = [...(holders.get(c.id) ?? [])].sort((p, q2) => Number(q2.you) - Number(p.you));
    const pos = c.role ? slotWord(c.role.toUpperCase()) : null;
    const said = hs.map((r) => (r.you ? "you" : first(r.name)));
    return (
      <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-detail leading-tight text-muted-foreground" data-holders={hs.length}>
        {pos && <span className="flex-none">{pos}</span>}
        {hs.length ? (
          <>
            <Faces marks={hs.map((r) => ({ userId: r.userId ?? r.playerId, name: r.name, you: r.you }))} size={20} max={pos ? 3 : 4} ground={yours ? "var(--secondary)" : "var(--tg)"} />
            {hs.length === 1 && (
              <span className="min-w-0 truncate" aria-hidden>
                {hs[0].you ? "Yours" : first(hs[0].name)}
              </span>
            )}
            <span className="sr-only">, held by {said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said.at(-1)}` : said[0]}</span>
          </>
        ) : (
          <span className="min-w-0 truncate">{c.left ? `Out · ${epName(words, c.out!, "tag")}` : "Free"}</span>
        )}
      </span>
    );
  };
  // The pinned names and total cover the gutter beside them with the ground, so weeks scrolling under them never show past them;
  // your row's lift reaches 8px into it (as a lifted standings row does), and between two of your rows their hairline runs on
  // across the lift.
  const gutter = (side: "left" | "right", yours = false, joined = false) => {
    const lift = `linear-gradient(to ${side === "left" ? "left" : "right"}, var(--secondary) 8px, var(--tg) 8px)`;
    const background = !yours ? "var(--tg)" : joined ? `linear-gradient(var(--border), var(--border)) ${side === "left" ? "right" : "left"} top / 8px 1px no-repeat, ${lift}` : lift;
    return <span aria-hidden className={`absolute inset-y-0 w-4 ${side === "left" ? "right-full" : "left-full"}`} style={{ background }} />;
  };
  return (
    <div className="pb-3" data-game-table>
      {big && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${g.cast.length}`} aria-label="Search by name" className="mb-2 h-11 w-full rounded-[3px] bg-input/40 px-3 outline-1 -outline-offset-1 outline-input" />}
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2 [scrollbar-width:none]" role="radiogroup" aria-label="Who to show">
        {chips.map(([k, label]) => (
          <Chip key={k} on={filter === k} role="radio" aria-checked={filter === k} data-table-filter={k} onClick={() => setFilter(k)} className="h-11 flex-none px-3.5 text-row">
            {label}
          </Chip>
        ))}
      </div>
      <p className="mb-1 text-detail text-muted-foreground">
        {rows.length} shown · sorted by {sortBy === "total" ? "the total" : `${epName(words, eps[sortBy], "short")}`} (tap a heading to sort by it)
      </p>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-row text-muted-foreground">Nobody here by that name{filter !== "all" ? " in this filter" : ""}.</p>
      ) : (
        <div ref={scroller} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]" style={{ "--tg": ground } as CSSProperties}>
          <table className="border-separate border-spacing-0 text-body-small">
            <thead>
              <tr>
                <th className="sticky left-0 z-[1] bg-(--tg)">{gutter("left")}</th>
                {eps.map((e, i) => (
                  <th key={e} data-week-col className="w-[46px] min-w-[46px] pb-1">
                    <button type="button" onClick={() => setSortBy(i)} aria-pressed={sortBy === i} className={`type-caption min-h-11 w-full text-center text-detail ${sortBy === i ? "text-foreground underline underline-offset-4" : "font-normal text-muted-foreground"}`}>
                      {epName(words, e, "narrow")}
                    </button>
                  </th>
                ))}
                <th className="sticky right-0 z-[1] bg-(--tg) pb-1 pl-3 text-right">
                  {gutter("right")}
                  <button type="button" onClick={() => setSortBy("total")} aria-pressed={sortBy === "total"} className={`type-caption min-h-11 text-detail ${sortBy === "total" ? "text-foreground underline underline-offset-4" : "font-normal text-muted-foreground"}`}>
                    Total
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, shown).map((c, i, list) => {
                const pts = shownPts(c.id);
                const yours = mine.has(c.id);
                const joined = yours && i > 0 && mine.has(list[i - 1].id);
                return (
                  <tr key={c.id} data-table-row={c.id} className={yours ? "[&>*]:bg-secondary" : ""}>
                    <th scope="row" className={`sticky left-0 z-[1] text-left font-normal ${yours ? "" : "bg-(--tg)"}`}>
                      {gutter("left", yours, joined)}
                      <button type="button" data-door-cast={c.id} onClick={() => onFace(c.id)} className="flex min-h-12 w-[120px] items-center gap-2 border-t border-border pr-2 text-left">
                        <Face src={c.photo} name={c.name} out={c.left} className="size-7 flex-none rounded-[2px] text-[12px]" />
                        <span className="min-w-0 flex-1">
                          <b className={`block truncate text-row font-semibold leading-tight ${c.left ? "text-muted-foreground" : ""}`}>{castName(c, g)}</b>
                          {whose(c, yours)}
                        </span>
                      </button>
                    </th>
                    {eps.map((e, i) => (
                      <td key={e} className="h-12 w-[46px] border-t border-border p-0 text-center align-middle">
                        {c.left && c.out !== null && e > c.out ? (
                          <span className="text-muted-foreground/60">·</span>
                        ) : (
                          // That castaway that week: their sheet, at that episode of their story (the drill pass, 2026-11-17).
                          <button type="button" data-table-cell={`${c.id}:${e}`} aria-label={`${castName(c, g)}, ${epName(words, e, "short")}: ${signed(pts[i])}`} onClick={() => onFace(c.id, e)} className={`nd-press type-num grid h-12 w-full place-items-center text-num-row ${pts[i] > 0 ? "text-foreground" : "text-muted-foreground"}`}>
                            {signed(pts[i])}
                          </button>
                        )}
                      </td>
                    ))}
                    <td className={`sticky right-0 z-[1] border-t border-border pl-3 text-right ${yours ? "" : "bg-(--tg)"}`}>
                      {gutter("right", yours, joined)}
                      <b className="type-num text-num-row">{fmt(total(c.id))}</b>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + 40)} className="mt-1 inline-flex min-h-11 items-center text-row font-semibold" data-table-more>
          Show {Math.min(40, rows.length - shown)} more
        </button>
      )}
    </div>
  );
}
