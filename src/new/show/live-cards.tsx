"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import type { LiveGames, LiveSeen, ScoreIt } from "../data";
import { FoldButton, FoldCard, FoldGroup, FoldMark, JustNow, gameMark, useFolds, type FoldChange, type FoldItem, type FoldLineProps } from "../ui/fold";
import { CastFace, firstOf, segmentOfEvent } from "./live-view";
import { CastCard, CastRail, tonightOf, type Going } from "./live-cast-card";

// The live view's game cards (docs/PLAN-community-scoring.md slice 3b), as the chosen design draws them: Round 2c's Elevator with
// bars (the user, 2026-11-27: "I like B overall, I just wish it had A's bars"). You held on the yellow plate in a window of the
// table at any size; the bars say how far apart everyone is; a result that moves you runs move, bar, number (the user's order).
// Every number is a draft of tonight from the results you can see (live-games.ts), marked Draft. In the watch along's top they stack
// as fold lines (docs/PLAN-watch-along-split.md W2, src/new/ui/fold.tsx), each opening to its card.

type Game = LiveGames["games"][number];
type Row = Game["rows"][number];
type Picture = NonNullable<Game["picture"]>;

const ROW = 44;
const WINDOW = 5;
const fmt = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${Math.round(n * 10) / 10}`);
/** A change's number on a line: whole points plain ("+1"), halves as they are ("+2.5"). */
const num = (n: number) => String(Math.round(n * 10) / 10);
const ord = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");

/** The rows in view: you held in the middle where the table allows (the Elevator), the leader always first. */
function windowOf(rows: Row[], size = WINDOW): Row[] {
  if (rows.length <= size) return rows;
  const at = Math.max(0, rows.findIndex((r) => r.you));
  const start = Math.min(Math.max(1, at - 1), rows.length - (size - 1));
  return [rows[0], ...rows.slice(start, start + size - 1)];
}

/** Round 2's lineup and team cards: the table narrowed to whoever's just above you, you, and just below. */
function nearOf(rows: Row[]): Row[] {
  const at = Math.max(0, rows.findIndex((r) => r.you));
  const start = Math.min(Math.max(0, at - 1), Math.max(0, rows.length - 3));
  return rows.slice(start, start + 3);
}

/** A number that counts to its new value after the move (the user: "the numbers should move afterwards too"). */
function Count({ value, delay }: { value: number; delay: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  // The delay as the value changed (a move ending must not cancel the count it started).
  const wait = useRef(delay);
  useEffect(() => {
    wait.current = delay;
  });
  useEffect(() => {
    const a = from.current;
    from.current = value;
    if (a === value) return;
    let raf = 0;
    const t0 = performance.now() + wait.current;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / 600));
      setShown(Math.round((a + (value - a) * (1 - (1 - k) ** 3)) * 10) / 10);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      setShown(value);
    };
  }, [value]);
  return <>{fmt(shown)}</>;
}

function Card({ game, sc, results, onFace, fold }: { game: Game; sc: ScoreIt | null; results: LiveSeen[]; onFace?: (name: string) => void; fold: { onFold: () => void; just: boolean } }) {
  const rows = game.rows;
  const me = rows.find((r) => r.you) ?? null;
  const max = Math.max(1, ...rows.map((r) => r.total));
  const pic = sc ? game.picture : null;
  // A lineup's card (Round 2i): the near table, one of them compared with you (tap anyone); the whole card folds in the stack (W2).
  // An Outlast team's is everyone's team at once (docs/design-round/outlast-live-card-journey.md): nothing to compare.
  const near = pic?.kind === "lineup";
  const team = pic?.kind === "team" ? pic.players : null;
  const [vsId, setVsId] = useState<string | null>(null);
  const shown = near ? nearOf(rows) : windowOf(rows);
  // Where each row was: a row that moves slides to its new place first, then its bar and number move (move, bar, number).
  const was = useRef(new Map<string, number>());
  const [moving, setMoving] = useState(false);
  const order = shown.map((r) => r.playerId).join(",");
  useLayoutEffect(() => {
    const ids = order.split(",");
    const before = was.current;
    const moved = ids.some((id, i) => before.has(id) && before.get(id) !== i);
    was.current = new Map(ids.map((id, i) => [id, i]));
    if (!moved) return;
    setMoving(true);
    const t = setTimeout(() => setMoving(false), 450);
    return () => clearTimeout(t);
  }, [order]);
  const above = me ? rows.filter((r) => r.total > me.total).at(-1) : null;
  const below = me ? rows.find((r) => r.total < me.total) : null;
  const level = me ? rows.filter((r) => !r.you && r.total === me.total) : [];
  const gap = !me ? "" : above ? `${fmt(above.total - me.total)} behind ${above.name}` : level.length ? `level with ${level[0].name}` : below ? `${fmt(me.total - below.total)} ahead of ${below.name}` : "";
  const unit = game.measure === "pts" ? "" : ` ${game.measure}`;
  const vs = near && me ? (rows.find((r) => r.playerId === vsId && !r.you) ?? above ?? rows.find((r) => !r.you) ?? null) : null;
  // A pool's card says your streak and the best of the rest's.
  const picks = pic?.kind === "picks" ? pic.picks : null;
  const myStreak = picks?.find((p) => p.playerId === me?.playerId)?.streak ?? 0;
  const best = picks ? [...picks].filter((p) => p.playerId !== me?.playerId).sort((a, b) => b.streak - a.streak)[0] : null;
  const bestName = best ? rows.find((r) => r.playerId === best.playerId)?.name : null;
  const mine = team?.find((p) => p.playerId === me?.playerId) ?? null;
  const standing = mine ? (mine.in ? `${mine.in} of ${mine.team.length} still in` : `All ${mine.team.length} out`) : gap;
  const line = picks ? `${myStreak} in a row${best && bestName ? ` · ${bestName} has ${best.streak}` : ""}` : team ? standing : gap;
  return (
    <section data-game-card={game.leagueId} className="rounded-[12px] bg-card p-4">
      <header className="flex items-center gap-2">
        <b className="min-w-0 truncate text-[15.5px]">{game.name}</b>
        {fold.just && <JustNow />}
        <span className="ml-auto flex flex-none items-center gap-1 rounded-[4px] px-2 py-[3px] text-[11.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-muted-foreground/60" title="A draft from tonight's results you can see. Research's results replace it.">
          Early
          <Info className="size-3.5" aria-hidden />
        </span>
        <FoldButton onFold={fold.onFold} label={game.name} />
      </header>
      {me && (
        <div className="mt-1.5 flex items-end gap-2">
          <span className="type-num text-[44px] leading-[.9]" data-game-place={me.place}>
            {me.place}
            <sup className="text-[20px]">{ord(me.place)}</sup>
          </span>
          <span className="pb-1 text-[15px] text-muted-foreground">of {rows.length}</span>
          <span className="ml-auto truncate pb-1 text-[14px] text-muted-foreground">{line}</span>
        </div>
      )}
      {picks && sc ? (
        <Picks picks={picks} rows={rows} sc={sc} onFace={onFace} />
      ) : team && sc ? (
        <Teams teams={team} rows={windowOf(rows, 4)} sc={sc} results={results} onFace={onFace} name={game.name} />
      ) : (
      <ol className="relative mt-3" style={{ height: shown.length * ROW }} aria-label={`${game.name} standings`}>
        {shown.map((r, i) => (
          <li
            key={r.playerId}
            data-row={r.name}
            data-you={r.you ? "1" : undefined}
            data-vs={vs?.playerId === r.playerId ? "1" : undefined}
            onClick={near && !r.you ? () => setVsId(r.playerId) : undefined}
            className={`absolute inset-x-0 grid items-center gap-2 rounded-[6px] px-2 transition-[top] duration-[450ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${pic?.kind === "team" ? "grid-cols-[34px_24px_1fr_48px_40px]" : "grid-cols-[34px_24px_1fr_70px_44px]"} ${r.you ? "z-[1] chosen" : vs?.playerId === r.playerId ? "cursor-pointer outline-2 -outline-offset-2 outline-foreground" : near ? "cursor-pointer border-b border-border" : "border-b border-border"}`}
            style={{ top: i * ROW, height: ROW - (r.you ? 4 : 0), marginTop: r.you ? 2 : 0 }}
          >
            <span className={`type-num text-right text-[20px] ${r.you ? "" : "text-muted-foreground"}`}>{`${r.place}${ord(r.place)}`}</span>
            <span className="grid size-6 place-items-center rounded-[4px] text-[12px] font-extrabold text-[#121018]" style={{ background: r.you ? "var(--secondary)" : r.color, color: r.you ? "var(--foreground)" : undefined, boxShadow: r.you ? "inset 0 0 0 1.5px var(--foreground)" : undefined }}>
              {r.you ? "Y" : r.name[0]?.toUpperCase()}
            </span>
            <span className={`flex min-w-0 items-center gap-1.5 text-[15px] ${r.you ? "font-extrabold" : ""}`}>
              <span className="truncate">{r.you ? "You" : r.name}</span>
              {vs?.playerId === r.playerId && <b className="flex-none rounded-full bg-foreground px-1.5 text-[11.5px] font-extrabold leading-[18px] text-background">VS</b>}
            </span>
            {pic?.kind === "team" ? (
              <span className={`text-right text-[14px] font-bold ${r.you ? "" : "text-muted-foreground"}`}>{pic.players.find((p) => p.playerId === r.playerId)?.in ?? 0} in</span>
            ) : (
            <span className={`h-2 overflow-hidden rounded-full ${r.you ? "bg-foreground/20" : "bg-secondary"}`}>
              <i
                className={`block h-full rounded-full transition-[width] duration-[600ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${r.you ? "bg-foreground" : "bg-muted-foreground/70"}`}
                style={{ width: `${(Math.max(0, r.total) / max) * 100}%`, transitionDelay: moving ? "450ms" : "0ms" }}
              />
            </span>
            )}
            <span className={`text-right text-[15px] tabular-nums ${r.you ? "font-extrabold" : ""}`}>
              <Count value={r.total} delay={moving ? 900 : 300} />
              {unit && <span className="sr-only">{unit}</span>}
            </span>
          </li>
        ))}
      </ol>
      )}
      {near && <p className="mt-3 text-[14px] text-muted-foreground">Tap anyone to compare lineups</p>}
      {near && me && vs && sc && pic && <Compare pic={pic} me={me} vs={vs} sc={sc} onFace={onFace} />}
    </section>
  );
}

const pts = (n: number, whole: boolean) => (whole ? String(Math.round(n)) : fmt(n));

/** Yours against theirs (Round 2i: "Yours 1.5 vs 3.0 Jordan's"): tonight's starters, or the team still in, side by side. */
function Compare({ pic, me, vs, sc, onFace }: { pic: Picture; me: Row; vs: Row; sc: ScoreIt; onFace?: (name: string) => void }) {
  if (pic.kind !== "lineup") return null;
  const whole = false;
  const mine = pic.players.find((p) => p.playerId === me.playerId);
  const theirs = pic.players.find((p) => p.playerId === vs.playerId);
  if (!mine || !theirs) return null;
  const total = (p: typeof mine) => p.total;
  const extra = (p: typeof mine) => p.bench;
  const n = Math.max(mine.faces.length, theirs.faces.length);
  const cell = (f: (typeof mine.faces)[number] | undefined, right: boolean) =>
    f ? (
      // A face opens them on the cast card (live-cast-card.tsx: the row slides over, then their sheet).
      <button type="button" data-compare-face={f.name} onClick={onFace ? () => onFace(f.name) : undefined} className={`nd-press flex min-w-0 items-center gap-2 rounded-[8px] bg-secondary p-2 ${right ? "flex-row-reverse text-right" : "text-left"}`}>
        <CastFace name={f.name} sc={sc} size={34} />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[15px]">{firstOf(sc, f.name)}</b>
          <small className="block truncate text-[12.5px] text-muted-foreground">{(f.event && segmentOfEvent(sc, f.event)) || f.sub}</small>
        </span>
        <span className="type-num flex-none self-start text-[17px]">{pts(f.points, whole)}</span>
      </button>
    ) : (
      <div />
    );
  const word = "bench";
  const list = (fs: (typeof mine.faces)) => (fs.length ? fs.map((f) => `${firstOf(sc, f.name)} ${pts(f.points, whole)}`).join(" · ") : "nobody");
  return (
    <div data-compare={vs.name} className="mt-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex items-baseline gap-2">
          <b className="text-[15px]">Yours</b>
          <span className="type-num text-[34px] leading-none">{pts(total(mine), whole)}</span>
        </span>
        <span className="text-[15px] font-bold text-muted-foreground">vs</span>
        <span className="flex items-baseline gap-2">
          <span className="type-num text-[34px] leading-none">{pts(total(theirs), whole)}</span>
          <b className="max-w-[110px] truncate text-[15px]">{vs.name}&apos;s</b>
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className="contents">
            {cell(mine.faces[i], false)}
            {cell(theirs.faces[i], true)}
          </div>
        ))}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2 text-[13.5px]">
        <span className="min-w-0">
          <b className="block text-muted-foreground">Your {word}</b>
          <span className="block truncate">{list(extra(mine))}</span>
        </span>
        <span className="min-w-0 text-right">
          <b className="block truncate text-muted-foreground">{vs.name}&apos;s {word}</b>
          <span className="block truncate">{list(extra(theirs))}</span>
        </span>
      </div>
    </div>
  );
}

type Team = Extract<Picture, { kind: "team" }>["players"][number];

/**
 * An Outlast game's card (docs/design-round/outlast-live-card-journey.md; PFD: in or out is the thing, for everyone at once):
 * each person's row, their total, and their castaways as named faces in the order they were drafted. Someone out stays where
 * they stood, grey, with the episode they went; tonight's moments you've revealed sit under the face they happened to, and one
 * out tonight drains to grey as its tag wipes in. A face opens them on the cast card. Rows hold their height whatever happens.
 */
function Teams({ teams, rows, sc, results, onFace, name }: { teams: Team[]; rows: Row[]; sc: ScoreIt; results: LiveSeen[]; onFace?: (name: string) => void; name: string }) {
  const { did, groupDid, left } = tonightOf(results, sc);
  const groupOf = (n: string) => sc.cast.find((c) => c.name === n)?.group ?? null;
  const tagOf = (n: string) => did.get(n) ?? (groupOf(n) ? groupDid.get(groupOf(n)!) : undefined) ?? null;
  const cols = Math.max(1, ...teams.map((t) => t.team.length));
  return (
    <ol className="mt-3 flex flex-col gap-1" aria-label={`${name}: everyone's team`}>
      {rows.map((r) => {
        const t = teams.find((x) => x.playerId === r.playerId);
        if (!t) return null;
        const whose = r.you ? "yours" : `${r.name}'s`;
        return (
          <li
            key={r.playerId}
            data-row={r.name}
            data-you={r.you ? "1" : undefined}
            aria-label={`${r.rank}, ${r.you ? "you" : r.name}, ${fmt(r.total)} points, ${t.in} of ${t.team.length} still in`}
            className={`rounded-[8px] px-2 pb-2 pt-1.5 ${r.you ? "chosen" : "bg-secondary/60"}`}
          >
            <div className="grid grid-cols-[26px_24px_1fr_auto] items-center gap-2">
              <span className={`type-num text-right text-[20px] ${r.you ? "" : "text-muted-foreground"}`}>{`${r.place}${ord(r.place)}`}</span>
              <span className="grid size-6 place-items-center rounded-[4px] text-[12px] font-extrabold text-[#121018]" style={{ background: r.you ? "var(--secondary)" : r.color, color: r.you ? "var(--foreground)" : undefined, boxShadow: r.you ? "inset 0 0 0 1.5px var(--foreground)" : undefined }}>
                {r.you ? "Y" : r.name[0]?.toUpperCase()}
              </span>
              <b className={`truncate text-[15px] ${r.you ? "font-extrabold" : "font-semibold"}`}>{r.you ? "You" : r.name}</b>
              <span className={`text-right text-[15px] tabular-nums ${r.you ? "font-extrabold" : ""}`}>
                <Count value={r.total} delay={300} />
              </span>
            </div>
            <ul className="mt-1.5 grid gap-1 pl-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 72px))` }}>
              {t.team.map((f) => {
                const tonight = left.has(f.name);
                const out = f.outEp != null || tonight;
                const tag = tonight ? null : out ? null : tagOf(f.name);
                const first = firstOf(sc, f.name);
                return (
                  <li key={f.name} className="min-w-0">
                    <button
                      type="button"
                      data-outlast-face={f.name}
                      data-out={out ? (tonight ? "tonight" : "1") : undefined}
                      disabled={!onFace}
                      onClick={onFace ? () => onFace(f.name) : undefined}
                      aria-label={`${f.name}, ${whose}, ${tonight ? "out tonight" : out ? `out in episode ${f.outEp}` : "still in"}${tag ? `, ${tag} tonight` : ""}`}
                      className="nd-press flex w-full min-w-0 flex-col items-center gap-0.5 rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                    >
                      {/* Out: grey under a scrim of the row's own ground (the plate's ink on yours), so it never tints. */}
                      <span className={`relative grid ${tonight ? "out-drain" : out ? "grayscale" : ""}`}>
                        <CastFace name={f.name} sc={sc} size={44} />
                        {out && <i aria-hidden className={`absolute inset-0 rounded-[4px] ${r.you ? "bg-[#121018]/45" : "bg-card/60"} ${tonight ? "animate-in fade-in duration-700 motion-reduce:animate-none" : ""}`} />}
                      </span>
                      <b className={`block w-full truncate text-center text-[12.5px] leading-tight ${out ? (r.you ? "opacity-60" : "text-muted-foreground") : ""}`}>{first}</b>
                      <span className="flex h-[17px] w-full justify-center">
                        {tonight ? (
                          <small className="out-wipe block max-w-full truncate rounded-[3px] bg-live px-1 text-[11px] font-bold leading-[17px] text-live-foreground">Out tonight</small>
                        ) : out ? (
                          <small className={`block truncate text-[11.5px] leading-[17px] ${r.you ? "opacity-70" : "text-muted-foreground"}`}>Ep {f.outEp}</small>
                        ) : tag ? (
                          <small className={`block max-w-full truncate rounded-[3px] px-1 text-[11px] font-bold leading-[17px] animate-in fade-in slide-in-from-bottom-1 duration-300 motion-reduce:animate-none bg-quiet-tag uppercase text-muted-foreground`}>{tag}</small>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/** A Survival Pool's card (Round 2h, the user: by tonight's picks): each pick's face and name, whose it is, and their streak. */
function Picks({ picks, rows, sc, onFace }: { picks: Extract<Picture, { kind: "picks" }>["picks"]; rows: Row[]; sc: ScoreIt; onFace?: (name: string) => void }) {
  return (
    <div className="mt-3">
      <b className="text-[14px] text-muted-foreground">Tonight&apos;s picks</b>
      <ul className="mt-2 flex flex-col gap-1.5">
        {picks.map((p) => {
          const r = rows.find((x) => x.playerId === p.playerId);
          if (!r) return null;
          return (
            <li key={p.playerId} data-pick={r.name} data-out={p.out ? "1" : undefined}>
              <button type="button" disabled={!p.castaway || !onFace} onClick={p.castaway && onFace ? () => onFace(p.castaway!) : undefined} className={`nd-press grid w-full grid-cols-[48px_1fr_auto] items-center gap-3 rounded-[8px] p-2 text-left ${r.you ? "chosen" : "bg-secondary"}`}>
              {p.castaway ? <CastFace name={p.castaway} sc={sc} size={48} /> : <span className="grid size-12 place-items-center rounded-[4px] bg-background/30 text-[13px] font-bold">?</span>}
              <span className="min-w-0">
                <b className={`type-caption block truncate text-[20px] ${p.out ? "line-through" : ""}`}>{p.castaway ? firstOf(sc, p.castaway) : "No pick"}</b>
                <small className={`block truncate text-[14px] ${r.you ? "" : "text-muted-foreground"}`}>{p.out ? `out · ${r.you ? "your" : `${r.name}'s`} streak ends` : r.you ? "your pick" : `${r.name}'s pick`}</small>
              </span>
              <span className={`flex items-center gap-1.5 rounded-full py-1 pl-1 pr-2.5 ${r.you ? "bg-[#121018]/15" : "bg-background/40"}`}>
                <span className="grid size-6 place-items-center rounded-[4px] text-[12px] font-extrabold text-[#121018]" style={{ background: r.you ? "#ffffff" : r.color }}>
                  {r.you ? "Y" : r.name[0]?.toUpperCase()}
                </span>
                <b className="text-[16px] tabular-nums">{p.out ? 0 : p.streak}</b>
              </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[14px] text-muted-foreground">Streaks still going grow by 1 at the end</p>
    </div>
  );
}

/** A game's line, folded: what you have in it tonight, and your place with its measure under it. */
export function gameLine(g: Game, sc: ScoreIt | null, n: number): FoldLineProps {
  const me = g.rows.find((r) => r.you) ?? null;
  const pic = sc ? g.picture : null;
  const lineup = pic?.kind === "lineup" && me ? pic.players.find((p) => p.playerId === me.playerId) : null;
  const team = pic?.kind === "team" && me ? pic.players.find((p) => p.playerId === me.playerId) : null;
  const pick = pic?.kind === "picks" && me ? pic.picks.find((p) => p.playerId === me.playerId) : null;
  const fact = lineup
    ? `Your ${lineup.faces.length} starter${lineup.faces.length === 1 ? "" : "s"} · Ep ${n}`
    : team
      ? team.in
        ? `${team.in} of ${team.team.length} still in`
        : `All ${team.team.length} out`
      : pick
        ? pick.castaway
          ? `You picked ${firstOf(sc!, pick.castaway)} for Ep ${n}`
          : `No pick for Ep ${n}`
        : `${g.rows.length} playing`;
  const { letters, color } = gameMark(g.leagueId, g.name);
  const streak = g.measure === "in a row";
  return {
    mark: <FoldMark color={color}>{letters}</FoldMark>,
    name: g.name,
    fact,
    place: me ? (streak ? { big: String(Math.round(me.total)), small: "in a row" } : { big: `${me.place}${ord(me.place)}`, small: fmt(me.total), fmt: (x) => fmt(Math.round(x * 10) / 10) }) : null,
  };
}

/** What changed for you in a game since its last read: who scored for you and in what ("Linnea +5 · Reward"), your new place
 *  ("Now 1st"), the points to float off and count. */
function changeOf(was: Game, now: Game, sc: ScoreIt | null): FoldChange | null {
  const a = was.rows.find((r) => r.you);
  const b = now.rows.find((r) => r.you);
  if (!a || !b) return null;
  const delta = Math.round((b.total - a.total) * 10) / 10;
  const chip = b.place < a.place ? `Now ${b.place}${ord(b.place)}` : null;
  const down = b.place > a.place ? `Down to ${b.place}${ord(b.place)}` : null;
  const pa = was.picture;
  const pb = now.picture;
  let line: string | null = null;
  if (sc && pa?.kind === "lineup" && pb?.kind === "lineup") {
    const before = new Map((pa.players.find((p) => p.playerId === a.playerId)?.faces ?? []).map((f) => [f.name, f.points]));
    const f = (pb.players.find((p) => p.playerId === b.playerId)?.faces ?? []).find((x) => x.points !== (before.get(x.name) ?? 0));
    if (f) {
      const d = Math.round((f.points - (before.get(f.name) ?? 0)) * 10) / 10;
      const part = f.event ? segmentOfEvent(sc, f.event) : null;
      line = `${firstOf(sc, f.name)} ${d > 0 ? "+" : ""}${num(d)}${part ? ` · ${part}` : ""}`;
    }
  } else if (sc && pa?.kind === "team" && pb?.kind === "team") {
    const before = new Map((pa.players.find((p) => p.playerId === a.playerId)?.team ?? []).map((f) => [f.name, f]));
    const team = pb.players.find((p) => p.playerId === b.playerId)?.team ?? [];
    const gone = team.find((f) => f.outEp != null && before.get(f.name)?.outEp == null);
    const up = team.find((f) => f.points > (before.get(f.name)?.points ?? 0));
    if (gone) line = `${firstOf(sc, gone.name)} went home`;
    else if (up) line = `${firstOf(sc, up.name)} +${num(up.points - (before.get(up.name)?.points ?? 0))}`;
  } else if (sc && pa?.kind === "picks" && pb?.kind === "picks") {
    const p = pb.picks.find((x) => x.playerId === b.playerId);
    if (p?.out && !pa.picks.find((x) => x.playerId === a.playerId)?.out) line = `${p.castaway ? firstOf(sc, p.castaway) : "Your pick"} went home · your streak ends`;
  }
  if (!line && !chip && !delta && !down) return null;
  return {
    key: `${b.place}|${b.total}`,
    line: line ?? (delta ? `${delta > 0 ? "+" : ""}${num(delta)} tonight` : down),
    chip,
    plus: delta > 0 && now.measure === "pts" ? `+${num(delta)}` : null,
    from: a.total,
    to: b.total,
  };
}

/** Each game's last change, kept as its read changes (a change is a new place or total for you). */
export function useGameChanges(games: Game[], sc: ScoreIt | null): Map<string, FoldChange | null> {
  const [was, setWas] = useState<Record<string, { key: string; game: Game; change: FoldChange | null }>>({});
  let next: typeof was | null = null;
  for (const g of games) {
    const me = g.rows.find((r) => r.you);
    const key = me ? `${me.place}|${me.total}` : "";
    const w = was[g.leagueId];
    if (w && w.key === key) continue;
    next ??= { ...was };
    next[g.leagueId] = { key, game: g, change: w ? (changeOf(w.game, g, sc) ?? w.change) : null };
  }
  if (next) setWas(next);
  const now = next ?? was;
  return new Map(games.map((g) => [g.leagueId, now[g.leagueId]?.change ?? null]));
}

/** Someone you've just seen go home (tonight's leavers grew since the first read): who, with a new `n` each time. */
function useGoing(left: Set<string> | null): Going | null {
  const key = left ? [...left].sort().join(",") : null;
  const [was, setWas] = useState<{ key: string | null; going: Going | null }>({ key, going: null });
  if (was.key !== key) {
    const before = new Set(was.key ? was.key.split(",") : []);
    const names = key ? key.split(",").filter((x) => x && !before.has(x)) : [];
    setWas({ key, going: names.length && was.key !== null ? { names, n: (was.going?.n ?? 0) + 1 } : was.going });
  }
  return was.going;
}

/** A call in the stack, as the watch along hands it over: its line, its card, whether it waits on you, and what changed. */
export type StackCall = { id: string; line: FoldLineProps; waiting: boolean; change: FoldChange | null; card: (f: { onFold: () => void; just: boolean }) => React.ReactNode };

/**
 * The watch along's top (docs/PLAN-watch-along-split.md W2): the cast card pinned first, tonight's calls (newest first: they're the
 * moment's, and folded they're a line each), then your games, each a fold line that opens to its card (four or more behind one line: FoldGroup). `night`: the season and episode, for what you open or fold yourself. `show`: the chat's call line asking for its card (a new
 * `n` each time): it opens and comes into view.
 */
export function LiveStack({ night, n, games: all, sc, cast = null, calls, after, show, focus, lead = null, flat = false, deeper = false, tail = null }: { night: string; n: number; games: LiveGames["games"]; sc: ScoreIt | null; cast?: { results: LiveSeen[]; onOpen: (name: string) => void; seasonId: string; couchId: string | null; at: string } | null; calls: StackCall[]; after?: React.ReactNode; show?: { id: string; n: number } | null; focus?: string | null; lead?: string | null; flat?: boolean; /** Under the overview: what comes before the cast card (Tonight's feed). */ tail?: React.ReactNode; /** Under the watch along's overview (wa-overview-shape.md): the rail lives above, so the cast card comes last, a line when folded, never opening by itself. */ deeper?: boolean }) {
  // A game opened on its own (the layout round's sheet): its card first, the rest as lines after it.
  const games = lead ? [...all.filter((g) => g.leagueId === lead), ...all.filter((g) => g.leagueId !== lead)] : all;
  const changes = useGameChanges(games, sc);
  const castId = cast && sc ? "cast" : null;
  const going = useGoing(cast && sc ? tonightOf(cast.results, sc).left : null);
  const gameItems: FoldItem[] = games.map((g) => ({ id: `g:${g.leagueId}`, change: changes.get(g.leagueId) ?? null }));
  const callItems: FoldItem[] = calls.map((c) => ({ id: `c:${c.id}`, waiting: c.waiting, change: c.change }));
  // The cast card first, open for a watcher with no games; someone going home (once you've seen it) is its change: it opens itself.
  const castItem: FoldItem | null = castId ? { id: castId, first: !games.length && !deeper, change: going && !deeper ? { key: `out:${going.names.join(",")}` } : null } : null;
  const items: FoldItem[] = deeper ? [...callItems, ...gameItems, ...(castItem ? [castItem] : [])] : [...(castItem ? [castItem] : []), ...callItems, ...gameItems];
  const folds = useFolds(night, items);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show) return;
    folds.open(`c:${show.id}`);
    requestAnimationFrame(() =>
      box.current?.querySelector(`[data-fold="c:${CSS.escape(show.id)}"]`)?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    );
    // Only a new ask.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show?.n]);
  // The watch along's layout round (wa-layout-shape.md): opened from a chip in a sheet, that card open and in view.
  useEffect(() => {
    if (!focus) return;
    folds.open(focus);
    requestAnimationFrame(() => box.current?.querySelector(`[data-fold="${CSS.escape(focus)}"]`)?.scrollIntoView({ block: "nearest" }));
    // Only a new focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  if (!items.length && !after) return null;
  const callEls = calls.map((c) => (
    <FoldCard key={c.id} id={`c:${c.id}`} folds={folds} line={c.line} outline={c.waiting} attrs={{ "data-call-line": c.id }}>
      {(f) => c.card({ onFold: f.fold, just: f.just })}
    </FoldCard>
  ));
  const gameEls = games.map((g) => ({ id: `g:${g.leagueId}`, name: g.name, el: (
    <FoldCard key={g.leagueId} id={`g:${g.leagueId}`} folds={folds} line={gameLine(g, sc, n)} attrs={{ "data-game-line": g.leagueId }}>
      {(f) => <Card game={g} sc={sc} results={cast?.results ?? []} onFace={cast ? cast.onOpen : undefined} fold={{ onFold: f.fold, just: f.just }} />}
    </FoldCard>
  ) }));
  const castEl = castId ? (
    <FoldCard
      id={castId}
      folds={folds}
      {...(deeper
        ? { line: { mark: sc!.cast[0] ? <CastFace name={sc!.cast[0].name} sc={sc!} size={30} /> : <FoldMark color="var(--secondary)">{(sc!.words.people[0] ?? "C").toUpperCase()}</FoldMark>, name: sc!.words.people.charAt(0).toUpperCase() + sc!.words.people.slice(1), fact: "Faces · Stats", place: null } }
        : { folded: (open: () => void) => <CastRail sc={sc!} results={cast!.results} n={n} onOpen={cast!.onOpen} onCard={open} /> })}
      attrs={{ "data-cast-fold": "" }}
    >
      {(f) => <CastCard sc={sc!} results={cast!.results} n={n} at={cast!.at} seasonId={cast!.seasonId} couchId={cast!.couchId} onOpen={cast!.onOpen} onFold={f.fold} just={f.just} going={going} />}
    </FoldCard>
  ) : null;
  return (
    <div ref={box} data-live-stack className="mx-4 mt-3 flex flex-col gap-1.5">
      {!deeper && castEl}
      {callEls}
      {flat ? gameEls.map((g) => g.el) : <FoldGroup folds={folds} items={gameEls} />}
      {after}
      {deeper && tail}
      {deeper && castEl}
    </div>
  );
}
