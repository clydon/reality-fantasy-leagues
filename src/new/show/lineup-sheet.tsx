"use client";

import { epName, epTitle } from "@/lib/game/show-words";
import { useEffect, useRef, type ReactNode } from "react";
import { Clock } from "lucide-react";
import type { GameView, LineupWeek, TableRow } from "../data";
import type { ShowData } from "../screens/show-space";
import { airTime } from "../clock";
import { ordinal } from "../games";
import { gameMark } from "../ui/game-mark";
import { Btn } from "../ui/parts";
import { useNow } from "../ui/bars";
import { FitName } from "../ui/fit-line";
import { CaptainTag } from "../ui/captain";
import { SwipePager, type PagerHandle } from "../ui/swipe-pager";
import { castName, faceIn, openMoves } from "./moves";
import { Face } from "./parts";
import { groupShort } from "./dock";
import { bySlots, slotsFor, slotWord } from "./slot-words";

// A Weekly Lineup player's sheet (the 2026-10-30 mock): week by week as bars, the dashed line their average; then the week
// picked: who started, with what each scored that episode and why, and the bench (scored, didn't count), or for the episode
// being set, who's set (lineups stay private until they lock); then the team over the season, what each castaway earned this
// player in how many starts. Weeks move by a swipe (ui/swipe-pager.tsx: the week follows the finger and the bars' highlight with
// it, a flick counts, the ends stretch and spring back), a tap on a bar or the arrow keys; the first time on a device the next
// week peeks in once. Reduced motion: weeks swap with a short fade. Everything comes from the game's own table rows (TableRow.weeks), so a sheet
// shows nothing past your mark.

type Words = ShowData["words"];
type Item = { n: number; w: LineupWeek | null };

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
/** The quiet marker (docs/PLAN-own-pace-games.md): someone playing at their own pace set that episode's move after it aired, before
 *  they'd watched it. A small clock in the square's corner; the grid's foot says what it means. */
export const LATE_SET = "Set after it aired, before they watched";
export function LateMark({ className = "" }: { className?: string }) {
  return <Clock aria-hidden className={`pointer-events-none absolute size-[10px] text-muted-foreground ${className}`} strokeWidth={2.5} />;
}

/** A week's points: "+4", "−2", "0". */
export const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : "0");

/** Where a player's week placed on the table, by what each week earned: "1", "T2". */
export function weekPlace(g: GameView, playerId: string, episode: number): string {
  const of = (r: TableRow) => r.weeks.find((w) => w.episode === episode)?.total ?? 0;
  const row = g.table.find((r) => r.playerId === playerId);
  const mine = row ? of(row) : 0;
  const tied = g.table.filter((r) => of(r) === mine).length > 1;
  return `${tied ? "T" : ""}${g.table.filter((r) => of(r) > mine).length + 1}`;
}

/** "1st", "Tied 2nd". */
export const placeWords = (rank: string) => (rank.startsWith("T") ? `Tied ${ordinal(Number(rank.slice(1)))}` : ordinal(Number(rank)));

/** Nobody on their team yet, and no week played: the draft is still to come. */
const undrafted = (r: TableRow) => r.team.length === 0 && r.weeks.length === 0;

/** The episode lineups are being set for and who's set, while the game goes on and that episode has no results yet. */
export function nextWeek(g: GameView): { episode: number; airsAt: string | null; done: Map<string, boolean> } | null {
  const p = g.progress;
  if (!p || p.label !== "lineups set" || g.over) return null;
  if (p.episode <= (g.table[0]?.weeks.at(-1)?.episode ?? 0)) return null;
  // (Knocked out, BACKLOG 47: no lineup is theirs, so nobody's told it's set.)
  const out = new Set(g.twists?.out ?? []);
  // Before the draft nobody has a lineup, set or not (lane 6 part 58: a season league's page said "Set" to a seat with no team).
  for (const r of g.table) if (undrafted(r)) out.add(r.playerId);
  return { episode: p.episode, airsAt: g.lineup?.episode === p.episode ? g.lineup.airsAt : null, done: new Map(p.people.filter((x) => !out.has(x.playerId)).map((x) => [x.playerId, x.done])) };
}

/** What scored, without the rulebook's aside: "Voted with the majority (voted for who went home)" is "Voted with the majority". */
export const shortWhy = (label: string) => label.replace(/\s*\([^)]*\)\s*$/, "") || label;

const PEEK_KEY = "gys.lineup-weeks.peeked";
const BAR = 64;
// The bars' highlight sits behind a column: its left edge is the column's index times one column and one gap (4px).
const pillAt = (i: number, n: number) => `translateX(calc(${Math.max(0, Math.min(n - 1, i))} * (100% + 4px)))`;
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LineupSheet({ g, r, week, onWeek, words, onClose, onFace, openEpisode, noTeam }: { g: GameView; r: TableRow; week: number | null; onWeek: (episode: number) => void; words: Words; onClose: () => void; onFace?: (id: string, episode?: number) => void; openEpisode?: (episode: number) => void; noTeam?: boolean }) {
  const next = nextWeek(g);
  const items: Item[] = [...r.weeks.map((w) => ({ n: w.episode, w })), ...(next ? [{ n: next.episode, w: null }] : [])];
  const found = items.findIndex((x) => x.n === week);
  const index = found >= 0 ? found : Math.max(0, items.length - (next && items.length > 1 ? 2 : 1));
  const pager = useRef<PagerHandle>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const chart = useRef<HTMLDivElement>(null);

  // Keep the picked bar in view when there are more than fit.
  useEffect(() => {
    const c = chart.current;
    const col = c?.querySelector<HTMLElement>(`[data-week-bar="${index}"]`);
    if (!c || !col || c.scrollWidth <= c.clientWidth) return;
    c.scrollTo({ left: col.offsetLeft - (c.clientWidth - col.offsetWidth) / 2, behavior: reduced() ? "auto" : "smooth" });
  }, [index]);

  if (!items.length) return <p className="pb-2 text-sm text-muted-foreground">No weeks yet. Lineups count from the first {words.episode.toLowerCase()} with results.</p>;

  const totals = r.weeks.map((w) => w.total);
  // A week's size either way: a negative week is a hatched bar of its size, never a zero's stub nor the next week's dashed box.
  const max = Math.max(1, ...totals.map((t) => Math.abs(t)));
  const avg = totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
  const best = totals.length ? Math.max(...totals) : 0;
  const many = items.length > 8;
  const colour = gameMark(g.leagueId, g.name).color;

  return (
    <div data-lineup-sheet={r.playerId}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="type-label text-muted-foreground">Week by week</p>
        {totals.length > 0 && (
          <small data-week-avg className="text-detail text-muted-foreground">
            {fmt(avg)} a week · best {signed(best)} ({epName(words, r.weeks[totals.indexOf(best)].episode, "tag")})
          </small>
        )}
      </div>
      <div ref={chart} className={`-mx-4 px-4 ${many ? "overflow-x-auto [scrollbar-width:none]" : ""}`}>
        <div className="relative mt-2 grid gap-1" style={{ gridTemplateColumns: many ? `repeat(${items.length}, 42px)` : `repeat(${items.length}, minmax(0, 1fr))`, width: many ? "max-content" : undefined }}>
          <span
            ref={pill}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 rounded-[3px] bg-secondary"
            style={{ width: many ? 42 : `calc((100% - ${(items.length - 1) * 4}px) / ${items.length})`, transform: pillAt(index, items.length) }}
          />
          {totals.some((t) => t !== 0) && <span aria-hidden className="pointer-events-none absolute inset-x-0 z-[1] border-t border-dashed border-muted-foreground/60" style={{ top: 26 + (BAR - (Math.max(0, avg) / max) * BAR) }} />}
          {items.map((it, i) => {
            const on = i === index;
            const set = !it.w && next ? next.done.get(r.playerId) : undefined;
            return (
              <button
                key={it.n}
                type="button"
                data-week-bar={i}
                aria-pressed={on}
                aria-label={it.w ? `${epTitle(words, it.n, "long")}, ${fmt(it.w.total)} points` : `${epTitle(words, it.n, "long")}, ${set ? "set" : "not set yet"}`}
                onClick={() => pager.current?.go(i)}
                className="relative flex flex-col items-center py-1.5"
              >
                <span className={`type-num h-4 text-num-row leading-4 transition-colors duration-200 ${!it.w ? (set ? "text-good" : "text-muted-foreground") : on ? "" : "text-muted-foreground"}`}>
                  {it.w ? fmt(it.w.total) : set ? "Set" : !it.w && next && (g.twists?.out ?? []).includes(r.playerId) ? "Out" : "—"}
                </span>
                <span className="mt-1 flex w-full items-end justify-center" style={{ height: BAR }}>
                  {it.w ? (
                    <span
                      className={`w-6 rounded-t-[2px] transition-colors duration-[260ms] ${it.w.total < 0 ? "bg-[repeating-linear-gradient(135deg,var(--muted-foreground)_0_2px,transparent_2px_5px)]" : on ? "" : "bg-muted-foreground/35"}`}
                      style={{ height: Math.max(3, Math.round((Math.abs(it.w.total) / max) * BAR)), background: on && it.w.total >= 0 ? colour : undefined }}
                    />
                  ) : (
                    <span className={`h-[18px] w-6 rounded-t-[2px] border-[1.5px] border-dashed transition-colors duration-[260ms] ${on ? "border-foreground" : "border-muted-foreground/60"}`} />
                  )}
                </span>
                <span className={`mt-1.5 text-[12px] transition-colors duration-200 ${on ? "font-bold" : "text-muted-foreground"}`}>{many ? epTitle(words, it.n, "col") : epTitle(words, it.n, "tag")}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div aria-hidden className="mt-4 border-t border-border" />
      <SwipePager
        ref={pager}
        count={items.length}
        index={index}
        onIndex={(i) => onWeek(items[i].n)}
        page={(i) => <WeekPane g={g} r={r} it={items[i]} next={next} words={words} onClose={onClose} onFace={onFace} openEpisode={openEpisode} />}
        // The bars' highlight follows the week, finger and all.
        onMove={(at, ms, easing) => {
          const p = pill.current;
          if (!p) return;
          p.style.transition = ms ? `transform ${ms}ms ${easing}` : "none";
          p.style.transform = pillAt(at, items.length);
        }}
        label={`${r.name}'s weeks: swipe, or use the arrow keys`}
        peek={PEEK_KEY}
        className="-mx-4"
        paneClass="px-4 pb-0.5 pt-4"
        attrs={{ "data-weeks": true }}
      />
      {!noTeam && <SeasonTeam g={g} r={r} words={words} onFace={onFace} />}
    </div>
  );
}

/** One week: who started and the bench with that episode's points, or for the episode being set, who's set. */
function WeekPane({ g, r, it, next, words, onClose, onFace: face, openEpisode }: { g: GameView; r: TableRow; it: Item; next: ReturnType<typeof nextWeek>; words: Words; onClose: () => void; onFace?: (id: string, episode?: number) => void; openEpisode?: (episode: number) => void }) {
  const w = it.w;
  // A starter or the bench, tapped: their sheet on this week (BACKLOG 251: how they scored it, the season under it).
  const onFace = face && w ? (id: string) => face(id, it.n) : undefined;
  const title = `${epName(words, it.n, "long")}`;
  const now = useNow(false);
  if (!w) {
    const lateYou = r.you && g.late?.episode === it.n;
    // (A week that locks game by game, under way: its first game has begun, the rest to come. TEMP-UI, BACKLOG 80.)
    const underWay = r.you && !!g.lineup?.eachGame && !!next?.airsAt && Date.parse(next.airsAt) <= now;
    const airs = lateYou ? "Aired · you haven't watched it" : underWay ? `Under way · all locked by ${g.lineup?.eachGame?.until ? airTime(Date.parse(g.lineup.eachGame.until)) : "its last game"}` : next?.airsAt ? `${g.lineup?.sportLock ? "First game" : "Airs"} ${airTime(Date.parse(next.airsAt))}` : null;
    const none = undrafted(r);
    const set = !!next?.done.get(r.playerId);
    const faces = r.you ? (g.lineup?.starters ?? []) : set ? r.team : r.last;
    const caption = r.you ? "Your lineup" : set ? "Their team" : "Stands in";
    // Last week's lineup stands in only where there is one (a first week has none).
    const carries = r.you ? !!g.lineup?.carried : r.last.length > 0;
    const outAfter = r.you ? g.twists?.outAfter : null;
    const note = outAfter != null
      ? `You're out: cut after ${epName(words, outAfter, "short")}. Your points stand; the others play on.`
      : none
      ? r.you ? "Nobody on your team yet. The draft comes first." : `Nobody on ${r.name}'s team yet. The draft comes first.`
      : lateYou
      ? set
        ? "Yours to change until you watch it."
        : `Set your lineup before you watch it.${carries ? " Until you do, last week's stands in." : ""}`
      : r.you
      ? g.lineup?.lockedBy
        ? // (A sport's lineup its day or week has already locked: it can't be changed, whatever its own game's start. BACKLOG 76.)
          set
          ? `Locked when the ${g.lineup.lockedBy}'s first game began. It plays as it stands.`
          : `Locked when the ${g.lineup.lockedBy}'s first game began. ${carries ? "Your last lineup stands in." : "Nobody's in it, so it scores nothing."}`
        : g.lineup?.eachGame
        ? // (Game by game, TEMP-UI: Designs needed item 38.)
          set
          ? "You can change anyone until their game starts. Nobody sees it before then."
          : `Not set yet. You can change anyone until their game starts${carries ? "; until you set one, last week's stands in." : "."}`
        : set
        ? g.lineup?.sportLock ? "Yours to change until it locks. Nobody sees it before then." : "Yours to change until it airs. Nobody sees it before then."
        : `Not set yet.${carries ? " Until you set one, last week's stands in." : ""}`
      : set
        ? `${r.name}'s lineup is in. You'll see it with the results.`
        : `No lineup from ${r.name} yet.${carries ? " If nothing changes by airtime, last week's stands in." : ""}`;
    return (
      <div data-week-pane={it.n}>
        <h3 className="type-caption text-[26px]">{title}</h3>
        <p className="mt-1 text-detail text-muted-foreground">{(outAfter != null ? ["Out", airs] : [none ? "No lineup yet" : set ? "Set" : "Not set yet", airs]).filter(Boolean).join(" · ")}</p>
        <p className="mt-3.5 type-body ">{note}</p>
        {faces.length > 0 && outAfter == null && (
          <>
            <p className="type-label mb-2 mt-4 text-muted-foreground">{caption}</p>
            <div className="flex flex-wrap gap-2">
              {faces.map((id) => {
                const c = faceIn(g, id);
                const mine = r.you && g.twists?.captain?.episode === it.n && g.twists.captain.castawayId === id ? g.twists.captain : null;
                return (
                  <span key={id} className="w-[62px]">
                    <span className="relative block size-[62px] overflow-hidden rounded-[3px]">
                      <Face src={c?.photo ?? null} name={c?.name} draggable={false} out={c?.knocked} className="size-[62px] text-2xl" />
                      {mine && <CaptainTag times={mine.times} />}
                    </span>
                    <small className="mt-1.5 block text-detail font-semibold">
                      <FitName px={13}>{castName(c, g)}</FitName>
                    </small>
                  </span>
                );
              })}
            </div>
          </>
        )}
        {r.you && g.lineup && !g.lineup.locked && (
          <Btn
            wide
            tone={set ? "optional" : "must"}
            className="mt-4"
            onClick={() => {
              onClose();
              openMoves("lineup", g.leagueId);
            }}
          >
            {set ? "Change your lineup" : "Set your lineup"}
          </Btn>
        )}
        <div className="h-2" />
      </div>
    );
  }
  // Round 5 (B2): the captain first among the starters, tagged ×N; each group slot's row after them.
  const cap = w.captain ?? null;
  const started = cap ? [...w.started].sort((a, b) => Number(b.id === cap.id) - Number(a.id === cap.id)) : w.started;
  // Its square: set late by someone playing at their own pace, or (head to head) a matchup waiting on their lineup.
  const sq = g.plays.rows[r.playerId]?.find((s) => s.episode === it.n);
  // An athlete's position is on his face (cast-props.ts); a castaway has none.
  const sport = [...w.started, ...w.bench].some((s) => !!faceIn(g, s.id)?.role);
  const spots = slotsFor(w.started.map((s) => s.id), g.lineup?.lineupSlots);
  const wait = sq?.waiting ? g.waiting?.find((x) => x.episode === it.n && (x.playerId === r.playerId || x.playerId === sq.result?.against)) : undefined;
  return (
    <div data-week-pane={it.n}>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          {openEpisode ? (
            // Everyone's plays that week in the game, as another game's week title opens them (the drill pass, 2026-11-17).
            <h3 className="type-caption text-[26px]">
              <button type="button" data-door-episode={it.n} onClick={() => openEpisode(it.n)} className="-my-1 py-1 text-left underline decoration-border decoration-2 underline-offset-[5px]">
                {title}
              </button>
            </h3>
          ) : (
            <h3 className="type-caption text-[26px]">{title}</h3>
          )}
          <p className="mt-1 text-detail text-muted-foreground">
            {placeWords(weekPlace(g, r.playerId, it.n))} of {g.table.length} that week
            {sq?.late && <span data-late-set> · {LATE_SET}</span>}
            {wait && <span data-waiting-line> · Waiting on {wait.playerId === r.playerId && r.you ? "your" : `${wait.name}'s`} lineup</span>}
          </p>
        </div>
        <b className="type-num flex-none text-[34px]">{signed(w.total)}</b>
      </div>
      <p className="type-label mb-2 mt-[18px] text-muted-foreground">Started</p>
      {w.started.length === 0 && <p className="text-sm text-muted-foreground">Nobody started this week.</p>}
      {sport ? (
        // A sport's nine or ten, a row each as the lineup is set (dock.tsx SportLineup): his spot, his face, what he scored it with, his points.
        <div data-week-rows={started.length}>
          {bySlots(started.map((s) => s.id), g.lineup?.lineupSlots).map((id) => {
            const s = started.find((x) => x.id === id)!;
            return <AthleteRow key={id} g={g} id={id} spot={spots.get(id)} points={s.points} captain={cap?.id === id ? cap.times : null} line={[cap?.id === id ? "Captain" : null, s.why.length ? shortWhy(s.why[0]) : null].filter(Boolean).join(" · ")} onFace={onFace} attrs={{ "data-starter": id }} />;
          })}
        </div>
      ) : (
      /* Cells to the top: a card is a button, and a button stretched to the row's height centres what's in it, so a starter with
          a shorter line under the name (none, for a 0) sat lower than the rest (the user, 2026-11-22; check-lineup-week-cards.js). */
      <div className="grid grid-cols-3 items-start gap-2">
        {started.map((s) => {
          const c = faceIn(g, s.id);
          const captain = cap?.id === s.id;
          return (
            <FaceDoor key={s.id} id={s.id} onFace={onFace} attrs={{ "data-starter": s.id, ...(captain ? { "data-week-captain": "" } : {}) }}>
              <span className="relative block">
                <Face src={c?.photo ?? null} name={c?.name} draggable={false} className="aspect-square w-full rounded-[3px] text-[30px]" />
                {captain && <CaptainTag times={cap!.times} size="card" />}
              </span>
              <div className="mt-[7px] flex items-baseline justify-between gap-1.5">
                <b className="min-w-0 text-row font-semibold">
                  <FitName px={15}>{castName(c, g)}</FitName>
                </b>
                <b className="type-num flex-none text-num">{signed(s.points)}</b>
              </div>
              {/* What scored most: a rulebook's labels run long ("Voted with the majority (voted for who went home)"). */}
              {(captain || s.why.length > 0) && <small className="mt-1 line-clamp-2 text-[12px] leading-[1.3] text-muted-foreground">{[captain ? "Captain" : null, s.why.length ? shortWhy(s.why[0]) : null].filter(Boolean).join(" · ")}</small>}
            </FaceDoor>
          );
        })}
      </div>
      )}
      {(w.slots ?? []).map((x) => (
          <div key={x.slot} data-week-slot={x.slot} className="mt-3 flex min-h-[52px] items-center gap-3 border-t border-border pt-2">
            <span className={`type-kicker flex-none rounded-[2px] px-1.5 py-0.5 ${x.status === "held" ? "bg-good text-good-foreground" : "bg-quiet-tag text-quiet-tag-foreground"}`}>Group slot{(w.slots ?? []).length > 1 ? ` ${x.slot + 1}` : ""}</span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-row font-semibold">{groupShort(x.group) ?? (x.status === "empty" ? "Nothing in it" : "Its group")}</b>
              <small className="block truncate text-detail text-muted-foreground">
                {x.status === "held" ? (x.members.length > 1 ? `Their mean, ${x.members.length} of them` : "Still together") : x.status === "void" ? `Void${x.why[0] ? `: ${x.why[0].charAt(0).toLowerCase()}${x.why[0].slice(1)}` : ""}` : x.status === "dropped" ? "Dropped: the show re-formed its groups" : x.status === "empty" ? "No group picked" : "Waiting"}
              </small>
            </span>
            <span className="flex flex-none -space-x-1.5">
              {x.members.slice(0, 3).map((id) => {
                const c = faceIn(g, id);
                return <Face key={id} src={c?.photo ?? null} name={c?.name} className="size-7 rounded-[3px] text-[12px] outline-2 outline-card" />;
              })}
            </span>
            <b className={`type-num w-10 flex-none text-right text-num ${x.status === "held" ? "" : "text-muted-foreground"}`}>{x.status === "held" ? signed(x.points) : "–"}</b>
          </div>
        ))}
      {w.predictions !== 0 && <p className="mt-3 text-detail text-muted-foreground">{signed(w.predictions)} from predictions</p>}
      {w.bench.length > 0 && (
        <>
          <div className="mb-1 mt-[22px] flex items-baseline justify-between">
            <p className="type-label text-muted-foreground">Bench</p>
            <small className="text-[12px] text-muted-foreground">Scored, didn&apos;t count</small>
          </div>
          {w.bench.map((s) => {
            const c = faceIn(g, s.id);
            if (sport) return <AthleteRow key={s.id} g={g} id={s.id} points={s.points} line="" onFace={onFace} attrs={{ "data-bench": s.id }} quiet />;
            return (
              <FaceDoor key={s.id} id={s.id} onFace={onFace} attrs={{ "data-bench": s.id }} className="flex min-h-[52px] w-full items-center gap-3 border-t border-border">
                <Face src={c?.photo ?? null} name={c?.name} draggable={false} className="size-9 rounded-[3px] opacity-55 grayscale-[0.5]" />
                <span className="min-w-0 flex-1 text-row font-semibold leading-snug text-muted-foreground">{c?.name}</span>
                <b className="type-num flex-none text-num text-muted-foreground">{signed(s.points)}</b>
              </FaceDoor>
            );
          })}
        </>
      )}
      <div className="h-2" />
    </div>
  );
}

/** An athlete in a week that's been played: his spot (else his position), his face, his surname and number, his team and what scored most, and his
 *  points. */
function AthleteRow({ g, id, spot, points, line, captain = null, onFace, attrs, quiet = false, plain = false, className = "" }: { /** Their captain: how many times over. */ captain?: number | null; g: GameView; id: string; spot?: string; points: number; line: string; onFace?: (id: string) => void; attrs: Record<string, string>; /** The bench: it didn't count. */ quiet?: boolean; /** A sum, not what one week gave: no plus. */ plain?: boolean; className?: string }) {
  const c = faceIn(g, id);
  return (
    <FaceDoor id={id} onFace={onFace} attrs={attrs} className={`flex min-h-14 w-full items-center gap-2.5 border-t border-border py-1 ${className}`}>
      <span className={`type-caption grid h-7 w-10 flex-none place-items-center rounded-[3px] text-detail tracking-[0.02em] ${quiet ? "text-muted-foreground" : "bg-secondary"}`}>{spot ?? slotWord(c?.role)}</span>
      <span className="relative block size-10 flex-none overflow-hidden rounded-[3px]">
        <Face src={c?.photo ?? null} name={c?.name} draggable={false} className={`size-10 bg-secondary text-detail ${quiet ? "opacity-60" : ""}`} />
        {captain && <CaptainTag times={captain} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="type-row flex min-w-0 items-baseline gap-1.5 font-bold">
          <span className="min-w-0">
            <FitName px={15} least={12}>
              {castName(c, g)}
            </FitName>
          </span>
          {c?.number ? <span className="type-num flex-none text-detail text-muted-foreground">#{c.number}</span> : null}
        </span>
        <small className="mt-1 block truncate text-detail leading-tight text-muted-foreground">{[c?.tribe?.name.trim().split(/\s+/).at(-1), line].filter(Boolean).join(" · ")}</small>
      </span>
      <b className={`type-num flex-none text-num ${quiet ? "text-muted-foreground" : ""}`}>{plain ? (points < 0 ? `−${fmt(-points)}` : fmt(points)) : signed(points)}</b>
    </FaceDoor>
  );
}

/** The team over the season: what each castaway earned this player, in how many starts; anyone who's left the team after them. */
function SeasonTeam({ g, r, words, onFace }: { g: GameView; r: TableRow; words: Words; onFace?: (id: string) => void }) {
  const firstWeek = r.weeks[0]?.episode ?? null;
  const latest = r.weeks.at(-1)?.episode ?? null;
  const ids = [...new Set([...r.team, ...r.weeks.flatMap((w) => [...w.started, ...w.bench].map((x) => x.id))])];
  const rows = ids.map((id) => {
    const c = faceIn(g, id);
    const starts = r.weeks.filter((w) => w.started.some((s) => s.id === id));
    const earned = starts.reduce((t, w) => t + (w.started.find((s) => s.id === id)?.points ?? 0), 0);
    const on = r.team.includes(id);
    const weeksIn = r.weeks.filter((w) => [...w.started, ...w.bench].some((x) => x.id === id)).map((w) => w.episode);
    const joined = on && firstWeek !== null ? (weeksIn.length ? (weeksIn[0] > firstWeek ? weeksIn[0] : null) : (latest ?? 0) + 1) : null;
    const status = c?.left
      ? `Out${c.out ? ` · ${epTitle(words, c.out, "long")}` : ""}`
      : !on
        ? `Swapped out after ${epName(words, weeksIn.at(-1)!, "short")}`
        : joined
          ? `Joined ${epName(words, joined, "long")}`
          : "Still in";
    const parts = [status, `${starts.length} ${starts.length === 1 ? "start" : "starts"}`, ...(c && !c.left && c.points !== null ? [`${fmt(c.points)} all season`] : [])];
    return { id, c, earned, gone: !on || !!c?.knocked, line: (c?.role && status === "Still in" ? parts.slice(1) : parts).join(" · ") };
  });
  rows.sort((a, b) => Number(a.gone) - Number(b.gone) || b.earned - a.earned || (a.c?.name ?? "").localeCompare(b.c?.name ?? ""));
  if (!rows.length) return null;
  return (
    <>
      <div className="mb-1 mt-[26px] flex items-baseline justify-between">
        <p className="type-label text-muted-foreground">The team</p>
        <small className="text-[12px] text-muted-foreground">{r.you ? "Points for you" : `Points for ${r.name}`}</small>
      </div>
      {rows.map(({ id, c, earned, gone, line }) => c?.role ? (
        <AthleteRow key={id} g={g} id={id} points={earned} line={line} onFace={onFace} attrs={{ "data-team-row": id }} plain className={gone ? "opacity-(--nd-dim)" : ""} />
      ) : (
        <FaceDoor key={id} id={id} onFace={onFace} attrs={{ "data-team-row": id }} className={`flex min-h-14 w-full items-center gap-3 border-t border-border py-1.5 ${gone ? "opacity-(--nd-dim)" : ""}`}>
          <Face src={c?.photo ?? null} name={c?.name} out={c?.knocked} draggable={false} className="size-10 rounded-[3px]" />
          <span className="min-w-0 flex-1">
            <b className="block text-row font-semibold leading-snug">{c?.name}</b>
            <small className="block text-detail text-muted-foreground">{line}</small>
          </span>
          <b className="type-num text-num">{earned < 0 ? `−${fmt(-earned)}` : fmt(earned)}</b>
        </FaceDoor>
      ))}
    </>
  );
}

/** A castaway on the sheet: a door to them in this game (U1 step 2b) when the sheet has one, else as it was. */
function FaceDoor({ id, onFace, attrs, className = "", children }: { id: string; onFace?: (id: string) => void; attrs: Record<string, string>; className?: string; children: ReactNode }) {
  if (!onFace)
    return (
      <div {...attrs} className={className}>
        {children}
      </div>
    );
  return (
    <button type="button" {...attrs} data-door-cast={id} onClick={() => onFace(id)} className={`nd-press block text-left ${className}`}>
      {children}
    </button>
  );
}
