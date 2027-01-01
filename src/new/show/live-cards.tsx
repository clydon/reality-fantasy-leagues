"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, VenetianMask } from "lucide-react";
import { Avatar } from "../ui/bars";
import { Hearts } from "../ui/hearts";
import type { LiveGames, LiveSeen, ScoreIt } from "../data";
import { FoldButton, FoldCard, FoldGroup, FoldMark, JustNow, gameMark, useFolds, type FoldChange, type FoldItem, type FoldLineProps } from "../ui/fold";
import { CaptainTag } from "../ui/captain";
import { FitLine, FitName } from "../ui/fit-line";
import { Goals, GroupTag, MovedLine, StageTrack } from "./night-parts";
import { DuelNow } from "./matchup/small";
import { CastFace, firstOf, segmentOfEvent } from "./live-view";
import { called } from "@/lib/game/cast-name.js";
import { signed } from "@/lib/game/glance";
import { cutLineAt } from "@/lib/game/cut-stand";
import { benchLeft, compareOf, reasonsOf, splitOf, splitWords } from "@/lib/game/lineup-night";
import { CastCard, momentsOf, tonightOf, type Going } from "./live-cast-card";
import { BingoDoor } from "./bingo";
import { SheetDoor } from "./questions";
import { CallRows } from "./calls";
import { teamNamed } from "@/lib/game/people-named";
import { useSay } from "./say";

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
// One number a value, as every other view says it ("22", "5.5"): never "22.0" (the game-type plan's numbers rule, lane 1 part 7).
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : `${(Math.round(n * 10) / 10).toLocaleString("en-US")}`);
/** A change's number on a line: whole points plain ("+1"), halves as they are ("+2.5"). */
const num = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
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

function Card({ game, sc, results, onFace, fold, own: part = null }: { game: Game; sc: ScoreIt | null; results: LiveSeen[]; onFace?: (name: string) => void; fold: { onFold: () => void; just: boolean }; /** A game whose night is its own part (a sheet, a bank, a ranking, calls, a card; lane 7 part 5): drawn under the head, the standings under it. */ own?: React.ReactNode }) {
  const say = useSay();
  const goals = game.door?.goals ?? null;
  // A game played on goals: tonight's, over its standings (lane 8 part 3, A5).
  const own = part ?? (goals ? (
    <div data-door-goals>
      <p className="type-label flex justify-between text-muted-foreground">
        Tonight&apos;s goals
        {goals.some((g) => g.also.length) && <span style={{ marginRight: 48 }}>Also hit</span>}
      </p>
      <Goals list={goals} live />
    </div>
  ) : null);
  const rows = game.rows;
  const me = rows.find((r) => r.you) ?? null;
  const pic = sc ? game.picture : null;
  // A lineup's card (Round 2i): the near table, one of them compared with you (tap anyone); the whole card folds in the stack (W2).
  // An Outlast team's is everyone's team at once (docs/design-round/outlast-live-card-journey.md): nothing to compare.
  const near = pic?.kind === "lineup";
  const team = pic?.kind === "team" ? pic.players : null;
  const [vsId, setVsId] = useState<string | null>(null);
  // The season at your moment (the game-type plan: one place a game, never tonight's alone); a lineup's night is its compare below.
  // Seats cut or out of lives go last (lane 7 part 4's check: the cut line read over seats already out).
  const season0 = game.season.length ? game.season : rows;
  const season = season0.some((r) => r.out) ? [...season0].sort((a, b) => Number(!!a.out) - Number(!!b.out) || a.place - b.place) : season0;
  // The bars are the season's, so their longest is too (in a lineup game `rows` are tonight's: every bar was full).
  const max = Math.max(1, ...season.map((r) => r.total));
  // Head to head's door and a cut's have no choice to narrow to, so the whole ladder shows (lane 7 part 4).
  const shown = near && season.length > WINDOW && !game.door?.tonight && !game.door?.cut ? nearOf(season) : windowOf(near ? season : rows.some((r) => r.out) ? season : rows);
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
  const unit = game.measure === "pts" ? "" : ` ${game.measure}`;
  // The door's ladder (lane 7 part 4, l7-p4-wa-shape.md): the game's unit on each row, bars only where they're the measure (a race's
  // to the finish), the next cut as a Live Red line, head to head's game tonight in place of a choice, couch teams a row a team.
  const door = game.door ?? null;
  const tonight = door?.tonight ?? null;
  const barMax = door?.bars === "finish" && door.to ? door.to : max;
  // The seats the next cut would take (cut-stand.ts: by the points since the last one, tonight's in them), under a line where they're the
  // bottom of the ladder, else each said on its row.
  // Before anyone has a point nobody has a place (lane 5's end), and the cut would fall on a tie.
  // (A bank where everyone still has what they started with is level too: places once someone differs; the check.)
  const scored = game.life?.state !== "before" && season.some((r) => r.total !== 0) && season.some((r) => r.total !== season[0].total);
  const decided = /^You've won/.test(game.door?.need ?? "");
  const cutting = new Set(door?.cut && scored ? door.cut.going : []);
  const lined = cutLineAt(season.filter((r) => !r.out).sort((a, b) => a.place - b.place).map((r) => r.playerId), [...cutting]) != null;
  const cutAt = door?.cut && lined ? shown.findIndex((r) => cutting.has(r.playerId)) : -1;
  const BAND = 22;
  // The seats already out sit under a plain gap, apart from the cut line.
  const outFrom = shown.findIndex((r) => r.out);
  const GAP = outFrom > 0 ? 10 : 0;
  const top = (i: number) => i * ROW + (cutAt >= 0 && i >= cutAt ? BAND : 0) + (outFrom > 0 && i >= outFrom ? GAP : 0);
  // A game that's over (a race won, the last one standing) is no draft of tonight: no "So far", nobody to compare with.
  const over = game.life?.state === "end";
  // No bars until someone has a point (the check: an empty track on your plate read as a full bar).
  // At the finale each name's line says the gap in words, and takes the bars' room (they ran over them).
  const barless = (door && !door.bars) || !scored || season.some((r) => r.sub?.includes(" · "));
  // Whom you compare with: head to head's opponent tonight (no choice); else one the card shows, just above you (1st: the one below).
  const opponent = tonight?.vs ? (season.find((r) => r.name === tonight.vs && !r.you) ?? null) : null;
  const mine = me ? (shown.find((r) => r.you) ?? me) : null;
  // Couch teams: someone on another team (a teammate's lineup is half of yours).
  const other = (r: Row) => !r.you && !r.out && (!door?.teams || !mine?.side || r.side !== mine.side);
  // The preset: the seat just above you on points, else one level with you, else the one just below (one rule on every door).
  const rivals = shown.filter(other);
  const at = mine?.total ?? 0;
  // (At the finale whoever can still take it: the one on top, or right behind you.)
  const final = game.life?.state === "final" ? ([...rivals].sort((a, b) => a.place - b.place)[0] ?? null) : null;
  const above = final ?? rivals.filter((r) => r.total > at).sort((a, b) => a.total - b.total)[0] ?? rivals.find((r) => r.total === at) ?? rivals.filter((r) => r.total < at).sort((a, b) => b.total - a.total)[0] ?? null;
  const vs = near && me && !over ? (tonight ? opponent : (rivals.find((r) => r.playerId === vsId) ?? above ?? season.find(other) ?? null)) : null;
  // Who they start isn't this phone's yet (live-games.ts `sealed`: it hasn't locked): your own night, and when theirs shows.
  const kept = pic?.kind === "lineup" && !!vs && !pic.players.some((p) => p.playerId === vs.playerId);
  const teams = pic?.kind !== "team" && pic?.kind !== "picks" ? (door?.teams ?? null) : null;

  const picks = pic?.kind === "picks" ? pic.picks : null;
  return (
    <section data-game-card={game.leagueId} className="rounded-[4px] bg-card p-4">
      <header className="flex items-center gap-2">
        <b className="min-w-0 truncate text-row">{game.name}</b>
        {fold.just && <JustNow />}
        {door?.bars === "finish" && door.to && !door.need ? <span className="ml-auto flex-none text-detail text-muted-foreground">First to {door.to}</span> : null}
        {/* A pool's picks are settled by who goes home, never early or final (A14: the tag goes). */}
        {!over && (!picks || (pic?.kind === "picks" && pic.scored)) && (
          <span className="ml-auto flex flex-none items-center rounded-[2px] bg-secondary px-1.5 py-[2px] text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
            So far
          </span>
        )}
        {(over || (picks && !(pic?.kind === "picks" && pic.scored))) && <span className="ml-auto" />}
        <FoldButton onFold={fold.onFold} label={game.name} />
      </header>
      {/* What makes you win at the finale, else what a rule did to tonight, in the ink (A4); the game's standing rules quiet under it. */}
      {[door?.need ?? door?.rule, door?.need ? door.rule : null, ...(door?.rules ?? [])].map((x, i) => x && (
        <p key={x} data-door-rule className={i ? "type-small mt-1 text-muted-foreground" : "type-body mt-1.5 font-semibold leading-snug [text-wrap:balance]"}>
          {x}
        </p>
      ))}
      {game.call && !over && game.picture?.kind !== "sheet" && (
        <p data-door-call className="type-small mt-1 text-muted-foreground">
          Your pick to win: {called(game.call.name)} · {game.call.out ? "out" : game.call.pays ? `pays ${num(game.call.pays)}` : "still in"}
        </p>
      )}
      {door?.role && <Role role={door.role} />}
      {door?.stages && door.stages.length > 1 && <StageTrack steps={door.stages} detail />}
      {own && <div className="mt-3">{own}</div>}
      {picks && sc && !goals ? (
        <Picks picks={picks} livesOf={pic?.kind === "picks" ? (pic.livesOf ?? null) : null} scored={pic?.kind === "picks" && !!pic.scored} coop={pic?.kind === "picks" ? (pic.coop ?? null) : null} rows={season} sc={sc} onFace={onFace} />
      ) : team && sc ? (
        <Teams teams={team} rows={windowOf(rows, 4)} sc={sc} results={results} onFace={onFace} name={game.name} />
      ) : teams ? (
        <TeamRows teams={teams} rows={season} name={game.name} />
      ) : (
      <>
      {tonight && me && vs && sc && pic && (
        // Head to head's night first (PFD R5): the two of you so far, tonight's two lineups, the ladder under them.
        <div data-tonight-vs={vs.name} className="mt-3">
          <DuelNow
            you={{ id: me.playerId, name: me.name, face: me.userId ?? me.playerId, total: tonight.score?.you ?? null }}
            them={{ id: vs.playerId, name: called(vs.name), face: vs.userId ?? vs.playerId, bot: !vs.userId, total: tonight.score?.them ?? null }}
          />
          {kept && pic.kind === "lineup" ? (
            <>
              <YourNight pic={pic} me={me} sc={sc} onFace={onFace} />
              <p data-kept className="border-t border-border pt-2 text-pretty text-detail text-muted-foreground">{`Who ${vs.name} started shows once you’re ${vs.userId ? "both " : ""}watching`}</p>
            </>
          ) : (
            <Compare key={vs.playerId} pic={pic} me={me} vs={vs} sc={sc} onFace={onFace} rows={[me, vs]} everyone={season} lead final={!!final && !decided} slots={door?.slotsBy ?? null} />
          )}
        </div>
      )}
      {season.length > 1 && (own || (door?.stages && !over)) && !tonight && <p className="type-label mt-4 text-muted-foreground">{door?.stages ? "Overall" : "Standings"}</p>}
      {tonight && (
        <p className="type-label mt-4 flex justify-between text-muted-foreground">
          <span>Standings</span>
        </p>
      )}
      {/* (Nobody else in it: no list of one. A lineup's people are the game: each with what it was for.) */}
      {season.length === 1 && near && me && sc && pic && !own && <YourNight pic={pic} me={me} before={season[0].total - (pic.players.find((p) => p.playerId === me.playerId)?.total ?? 0)} sc={sc} onFace={onFace} />}
      {season.length > 1 && <ol className={`relative ${tonight || own || (door?.stages && !over) ? "mt-1.5" : "mt-3"}`} style={{ height: shown.length * ROW + (cutAt >= 0 ? BAND : 0) + GAP }} aria-label={`${game.name} standings`}>
        {cutAt >= 0 && door?.cut && (
          // The next cut (Knockouts): a Live Red rule and its episode in its own band, above the seats it would take.
          <li aria-label={`Cut after ${say.ep(door.cut.after)}`} data-cut-line={door.cut.after} className="absolute inset-x-0 flex items-center gap-2 px-2" style={{ top: cutAt * ROW, height: BAND }}>
            <span className="type-caption flex-none text-badge text-live">Cut after {say.ep(door.cut.after, "short")}</span>
            <i aria-hidden className="h-px flex-1 bg-live" />
          </li>
        )}
        {shown.map((r, i) => (
          <li
            key={r.playerId}
            data-row={r.name}
            data-you={r.you ? "1" : undefined}
            data-vs={vs?.playerId === r.playerId ? "1" : undefined}
            data-out={r.out ? "1" : undefined}
            className={`absolute inset-x-0 grid items-center gap-2 rounded-[6px] px-2 transition-[top] duration-[450ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${pic?.kind === "team" ? "grid-cols-[34px_24px_1fr_48px_40px]" : barless ? "grid-cols-[34px_24px_1fr_auto]" : "grid-cols-[34px_24px_1fr_70px_44px]"} ${r.you ? "z-[1] chosen" : "border-b border-border"} ${r.out ? "opacity-45" : ""}`}
            style={{ top: top(i), height: ROW - (r.you ? 4 : 0), marginTop: r.you ? 2 : 0 }}
          >
            <span className={`type-num text-right text-num ${r.you ? "" : "text-muted-foreground"}`}>{r.out ? "Out" : scored ? `${r.place}${ord(r.place)}` : ""}</span>
            <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
            <span className={`flex min-w-0 flex-col justify-center text-row leading-tight ${r.you ? "font-extrabold" : ""}`}>
              <span className="truncate">
                {r.you ? "You" : r.name}
                {!lined && cutting.has(r.playerId) && <small data-at-risk className="ml-2 text-detail font-semibold text-live">At risk</small>}
              </span>
              {/* Their night, or what they need, in the game's own measure (A7); never cut. */}
              {r.sub && !r.out && (
                <small data-row-sub className="block font-normal text-muted-foreground">
                  <FitLine sizes={[12, 11, 10]}>{r.sub}</FitLine>
                </small>
              )}
            </span>
            {pic?.kind === "team" ? (
              <span className={`text-right text-body-small font-bold ${r.you ? "" : "text-muted-foreground"}`}>{pic.players.find((p) => p.playerId === r.playerId)?.in ?? 0} in</span>
            ) : barless ? null : (
            <span className={`h-2 overflow-hidden rounded-full ${r.you ? "bg-foreground/20" : "bg-secondary"}`}>
              <i
                className={`block h-full rounded-full transition-[width] duration-[600ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none ${r.you ? "bg-foreground" : "bg-muted-foreground/70"}`}
                style={{ width: `${Math.min(100, (Math.max(0, r.total) / barMax) * 100)}%`, transitionDelay: moving ? "450ms" : "0ms" }}
              />
            </span>
            )}
            {r.ran ? (
              // How far they went leads, the record under it (l7-p11-end-shape.md A5): the record alone read as the order being wrong.
              <span data-ran className="text-right leading-tight">
                <b className={`block text-detail ${r.you ? "font-extrabold" : "font-semibold"}`}>{r.ran}</b>
                <small className="block text-badge text-muted-foreground">{r.shown}</small>
              </span>
            ) : tonight && r.shown ? (
              // Head to head: what orders it over the rest of the record.
              <span data-record className="text-right leading-tight">
                <b className={`block text-detail ${r.you ? "font-extrabold" : "font-semibold"}`}>{r.shown.split(" · ")[0]}</b>
                <small className="block text-badge text-muted-foreground">{r.shown.split(" · ").slice(1).join(" · ")}</small>
              </span>
            ) : (
            <span className={`text-right text-row tabular-nums ${r.you ? "font-extrabold" : ""}`}>
              {r.shown ?? <Count value={r.total} delay={moving ? 900 : 300} />}
              {!r.shown && unit && <span className="sr-only">{unit}</span>}
            </span>
            )}
          </li>
        ))}
      </ol>}
      {/* A lineup game over before tonight (l7-p10-wa-shape.md A10): its season on the bench, under the final ladder. */}
      {over && door?.bench && <BenchSeason bench={door.bench} rows={season} sc={sc} />}
      </>
      )}
      {/* Who to compare with, as faces (l1-views-shape.md, the door: never a line saying to tap a row): one connected group, preset to the
          person just above you (1st: the one below). */}
      {kept && !tonight && me && sc && pic?.kind === "lineup" && (
        <>
          <YourNight pic={pic} me={me} sc={sc} onFace={onFace} />
          <p data-kept className="border-t border-border pt-2 text-pretty text-detail text-muted-foreground">Who everybody else starts shows once it airs</p>
        </>
      )}
      {near && me && vs && !tonight && !kept && rivals.length === 1 && (
        // One seat to compare with: said, not offered as a choice.
        <p data-compare-with className="type-label mt-3 text-muted-foreground">
          Compare tonight with {vs.name}
        </p>
      )}
      {near && me && vs && !tonight && !kept && rivals.length > 1 && (
        <div data-compare-with className="mt-3">
          <p className="type-label text-muted-foreground">Compare tonight with</p>
          {/* Six seats (l7-p10-wa-shape.md A12): each chip its whole name; past four the group scrolls under a fade, the cut-off chip in view. */}
          <div role="radiogroup" aria-label="Compare with" className="mt-1.5 flex overflow-x-auto rounded-[3px] bg-secondary [scrollbar-width:none] [&>*+*]:border-l [&>*+*]:border-border" style={rivals.length > 4 ? { maskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)", WebkitMaskImage: "linear-gradient(to right, #000 calc(100% - 16px), transparent)" } : undefined}>
            {shown
              .filter(other)
              .map((r) => (
                <button
                  key={r.playerId}
                  type="button"
                  role="radio"
                  aria-checked={vs.playerId === r.playerId}
                  data-compare-chip={r.name}
                  onClick={() => setVsId(r.playerId)}
                  className={`nd-press flex h-11 min-w-[72px] flex-1 flex-none items-center justify-center gap-1.5 px-2.5 text-detail ${vs.playerId === r.playerId ? "chosen font-bold" : "text-muted-foreground"}`}
                >
                  <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
                  <span className="whitespace-nowrap">{called(r.name)}</span>
                </button>
              ))}
          </div>
        </div>
      )}
      {near && me && vs && sc && pic && !tonight && !kept && <Compare key={vs.playerId} pic={pic} me={me} vs={vs} sc={sc} onFace={onFace} rows={season} final={!!final && !decided} slots={door?.slotsBy ?? null} first={game.life?.state === "before"} />}
      {/* Points a bounty moved tonight. */}
      {!!door?.moved?.length && (
        <ul data-door-moved className="mt-4 grid gap-3">
          {door.moved.map((x) => (
            <MovedLine key={x.label} x={x} />
          ))}
        </ul>
      )}
      {!!door?.changes?.length && <Changes list={door.changes} />}
    </section>
  );
}

/** Whether you hold the secret role, behind a tap for everyone alike: the phone lies on the couch's table (lane 8 part 3, A11). */
function Role({ role }: { role: { name: string; mine: boolean } }) {
  const [shown, setShown] = useState(false);
  return (
    <button type="button" data-door-role aria-expanded={shown} onClick={() => setShown((x) => !x)} className="nd-press flex min-h-11 items-center gap-2 text-detail font-semibold">
      <VenetianMask aria-hidden className="size-4" />
      {shown ? (role.mine ? `You're the ${role.name}` : `You're not the ${role.name}`) : "Show your role"}
    </button>
  );
}

/** What the game's own rules did this season (lane 8 part 3, A9): an episode, what happened and to whom, newest first; four, then how many
 *  more. */
function Changes({ list }: { list: { episodes: number[]; line: string }[] }) {
  const say = useSay();
  const eps = (xs: number[]) => (xs.length > 1 ? `${say.Ep(xs.slice(0, -1).join(", "), "short")} and ${xs.at(-1)}` : `${say.Ep(xs[0], "short")}`);
  return (
    <div data-door-changes className="mt-4">
      <p className="type-label text-muted-foreground">What changed this season</p>
      <ul className="mt-1.5 grid gap-1.5">
        {list.slice(0, 4).map((x) => (
          <li key={x.line} className="flex gap-3 text-detail">
            <span className="flex-none text-muted-foreground">{eps(x.episodes)}</span>
            <span className="min-w-0">{x.line}</span>
          </li>
        ))}
        {list.length > 4 && <li className="type-small text-muted-foreground">and {list.length - 4} earlier</li>}
      </ul>
    </div>
  );
}

/** Couch teams in the door (lane 7 part 4): a row a team, its place, its people's faces and names ("You and Riley"), its points; yours
 *  lifted. */
function TeamRows({ teams, rows, name }: { teams: NonNullable<NonNullable<Game["door"]>["teams"]>; rows: Row[]; name: string }) {
  return (
    <ol className="mt-3 flex flex-col gap-1" aria-label={`${name}: the teams`}>
      {teams.map((t) => {
        const people = t.seats.map((id) => rows.find((r) => r.playerId === id)).filter((r): r is Row => !!r).sort((a, b) => Number(b.you) - Number(a.you));
        const words = teamNamed(people.map((r) => (r.you ? "You" : r.name)));
        return (
          <li key={t.id} data-team={t.id} data-you={t.you ? "1" : undefined} className={`grid min-h-11 grid-cols-[34px_auto_1fr_auto] items-center gap-2 rounded-[6px] px-2 py-1 ${t.you ? "chosen" : "border-b border-border"}`}>
            <span className={`type-num text-right text-num ${t.you ? "" : "text-muted-foreground"}`}>{teams.some((x) => x.points !== teams[0].points) ? `${t.place}${ord(t.place)}` : ""}</span>
            <span className="flex -space-x-1.5">
              {people.slice(0, 3).map((r) => (
                <Avatar key={r.playerId} id={r.userId ?? r.playerId} name={r.name} size={24} />
              ))}
            </span>
            <span className={`min-w-0 text-row ${t.you ? "font-extrabold" : ""}`}>{words}</span>
            <span className={`text-right text-row tabular-nums ${t.you ? "font-extrabold" : ""}`}>{fmt(t.points)}</span>
          </li>
        );
      })}
    </ol>
  );
}

type LineupSeat = Extract<Picture, { kind: "lineup" }>["players"][number];
type LineupFace = LineupSeat["faces"][number];

/** A face's reason in the door (l7-p10-wa-shape.md A5): a moment that scored for them by its segment where it has one ("Immunity"),
 *  else in its own words, whole; one that cost them always in its own words (a segment holds its costs too: "Sat out" is the
 *  Immunity challenge's, and "Immunity" on a minus read as losing it). A mixed night says both, the bigger first. */
const reasonOf = (sc: ScoreIt, f: LineupFace) => {
  const words = reasonsOf(f).map((m) => (m.points > 0 && m.type && segmentOfEvent(sc, m.type)) || m.label);
  // A mixed night leads with its split, as the row says it ("+1 −0.5 · Immunity · Sat out a challenge"; the check: one face, one notation).
  const split = splitWords(f, signed);
  // (The ×2 is on their face.)
  return [f.captain ? "Captain" : null, split, ...words].filter(Boolean).join(" · ") || "Nothing yet";
};

/** Your lineup's night with nobody to compare it with (lane 7 part 19): each starter, why, and what; then the bench. */
function YourNight({ pic, me, before = null, sc, onFace }: { pic: Extract<Picture, { kind: "lineup" }>; me: Row; /** What you had going into tonight, where there's nobody to say it beside. */ before?: number | null; sc: ScoreIt; onFace?: (name: string) => void }) {
  const mine = pic.players.find((p) => p.playerId === me.playerId);
  if (!mine) return null;
  return (
    <div data-your-night className="mt-3">
      <p className="flex items-baseline justify-between gap-2 text-detail font-semibold">
        Your lineup tonight <span className="type-num text-num-lead">{signed(mine.total)}</span>
      </p>
      {before !== null && <p className="text-detail text-muted-foreground">{before.toLocaleString("en-US", { maximumFractionDigits: 1 })} {before === 1 ? "point" : "points"} before it</p>}
      {!mine.faces.length && <p className="mt-1 text-detail text-muted-foreground">No lineup tonight</p>}
      <ul className="mt-1.5">
        {mine.faces.map((f) => (
          <li key={f.name} className="border-t border-border">
            <button type="button" disabled={!onFace} onClick={() => onFace?.(f.name)} className="nd-press grid min-h-12 w-full grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-2.5 py-1.5 text-left">
              <CastFace name={f.name} sc={sc} size={32} mark={f.captain ? <CaptainTag times={f.captain} size="small" /> : undefined} />
              <span className="min-w-0">
                <b className="type-row block leading-tight">
                  <FitName px={15}>{firstOf(sc, f.name)}</FitName>
                </b>
                <small className="block text-detail text-muted-foreground">{reasonOf(sc, f)}</small>
              </span>
              <span className={`type-num text-num-row ${f.points > 0 ? "" : "text-muted-foreground"}`}>{signed(f.points)}</span>
            </button>
          </li>
        ))}
      </ul>
      {mine.bench.length > 0 && <p data-your-bench className="border-t border-border pt-2 text-detail text-muted-foreground">On your bench: {mine.bench.map((f) => `${firstOf(sc, f.name)} ${signed(f.points)}`).join(", ")}</p>}
    </div>
  );
}

/** Who else started someone (A7), said only where it matters: over the seats beyond the ones named; nothing in a game of two, or where
 *  more than half of every seat started them. */
function ownerWords(players: LineupSeat[], name: string, owners: string[], nameOf: (id: string) => string, benchOf: string | null = null): string | null {
  // The other side benched them (the check): "Only Ada started Ori · on your bench", said in a game of two too.
  const first = (id: string) => called(nameOf(id));
  const benched = !!benchOf && !!players.find((p) => p.playerId === benchOf)?.bench.some((f) => f.name === name);
  const swing = benched ? ` · on ${nameOf(benchOf!) === "you" ? "your" : `${first(benchOf!)}'s`} bench` : "";
  if (players.length <= 2) return swing ? `Only ${first(owners[0])} started ${called(name)}${swing}` : null;
  const others = players.filter((p) => !owners.includes(p.playerId) && p.faces.some((f) => f.name === name)).map((p) => p.playerId);
  if (owners.length + others.length > players.length / 2) return swing ? `${called(name)}${swing}` : null;
  const list = (ids: string[]) => (ids.length > 1 ? `${ids.slice(0, -1).map(first).join(", ")} and ${first(ids[ids.length - 1])}` : first(ids[0]));
  if (!others.length) return `Only ${list(owners)} started ${called(name)}${swing}`;
  return `Also started by ${list(others)}${swing}`;
}

/** A face's moments, opened (A6, player-scoring): for, nothing, against, a run each with a gap and no labels; the number first. */
function Moments({ f, sc, owners, onFace }: { f: LineupFace; sc: ScoreIt; owners: string | null; onFace?: (name: string) => void }) {
  const s = splitOf(f.moments);
  const runs = [s.plus, s.none, s.minus].filter((r) => r.length);
  const first = firstOf(sc, f.name);
  return (
    <div data-moments={f.name} className="min-w-0 pt-1 [animation:describe-open_200ms_cubic-bezier(.16,1,.3,1)_both] motion-reduce:[animation:none]">
      {runs.length ? (
        runs.map((run, i) => (
          <ul key={i} className={i ? "mt-2" : ""}>
            {run.map((m) => (
              <li key={`${m.label}|${m.points}`} className="grid grid-cols-[28px_1fr] gap-1.5 text-detail">
                <b className={`type-num text-right ${m.points > 0 ? "" : "text-muted-foreground"}`}>{signed(m.points)}</b>
                <span className="min-w-0">
                  {m.label}
                  {m.times > 1 ? ` · ${m.times} times` : ""}
                </span>
              </li>
            ))}
          </ul>
        ))
      ) : (
        <p className="text-detail text-muted-foreground">Nothing has counted for {first} yet</p>
      )}
      {owners && <p className="mt-2 text-detail text-muted-foreground">{owners}</p>}
      {onFace && (
        <button type="button" onClick={() => onFace(f.name)} className="nd-press flex h-11 items-center gap-1 text-detail font-semibold">
          {first}&apos;s card
          <ChevronRight className="size-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Yours against theirs (Round 2i; lane 7 part 10, l7-p10-wa-shape.md A5–A9): the two lineups' totals, the starters both have on one
 *  quiet line, the pairs that differ read across (each opens to its moments), then everyone's bench tonight. */
function Compare({ pic, me, vs, sc, onFace, rows, everyone = rows, lead = false, final = false, slots = null, first = false }: { /** Each side's group slots, the last pair (their points are in the totals). */ slots?: NonNullable<Game["door"]>["slotsBy"]; /** Before the first point: no benches of zeros. */ first?: boolean; /** The finale: the pairs that differ are what decides it. */ final?: boolean; pic: Picture; /** Every seat, for who else started someone (a head to head's `rows` are its two: "Also started by" named nobody). */ everyone?: Row[]; me: Row; vs: Row; sc: ScoreIt; onFace?: (name: string) => void; /** The bench table's seats, in the ladder's order. */ rows: Row[]; /** Head to head: the totals are the card's lead numbers. */ lead?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  if (pic.kind !== "lineup") return null;
  const mine = pic.players.find((p) => p.playerId === me.playerId);
  const theirs = pic.players.find((p) => p.playerId === vs.playerId);
  if (!mine || !theirs) return null;
  const c = compareOf(mine, theirs);
  const named = [me, vs, ...everyone];
  const nameOf = (id: string) => (id === me.playerId ? "you" : (named.find((r) => r.playerId === id)?.name ?? ""));
  const n = Math.max(c.mine.length, c.theirs.length);
  const owners = (f: LineupFace, who: string[], benchOf: string | null = null) => ownerWords(pic.players, f.name, who, nameOf, benchOf);
  const toggle = (k: string) => setOpen((o) => (o === k ? null : k));
  const cell = (f: LineupFace | undefined, right: boolean, i: number) => {
    if (!f) return <div className={`h-full rounded-[4px] bg-secondary p-2 text-detail text-muted-foreground ${right ? "text-right" : ""}`}>Empty slot</div>;
    const opened = open === `p${i}`;
    return (
      <button
        type="button"
        data-compare-face={f.name}
        aria-expanded={opened}
        aria-controls={`${vs.playerId}-pair-${i}`}
        onClick={() => toggle(`p${i}`)}
        className={`nd-press flex h-full w-full min-w-0 flex-col justify-start gap-1 bg-secondary p-2 ${opened ? "rounded-t-[4px]" : "rounded-[4px]"} ${right ? "items-end text-right" : "items-start text-left"}`}
      >
        <span className={`flex w-full items-center gap-2 ${right ? "flex-row-reverse" : ""}`}>
          <CastFace name={f.name} sc={sc} size={28} mark={f.captain ? <CaptainTag times={f.captain} size="small" /> : undefined} />
          <b className="type-row min-w-0 flex-1">
            <FitLine two sizes={[15, 13.5, 12, 11]}>{firstOf(sc, f.name)}</FitLine>
          </b>
          <span className={`type-num flex-none text-num-row ${f.points > 0 ? "" : "text-muted-foreground"}`}>{signed(f.points)}</span>
        </span>
        {/* Opened, the moments below say it (the check: "Nothing yet" over "Nothing has counted for Devin yet"). */}
        <span className={`flex w-full items-end gap-1 ${right ? "flex-row-reverse" : ""}`}>
          {!opened && <small className="block min-w-0 flex-1 text-detail text-muted-foreground">{reasonOf(sc, f)}</small>}
          <ChevronDown aria-hidden className={`ml-auto size-3.5 flex-none text-muted-foreground transition-transform motion-reduce:transition-none ${right ? "ml-0 mr-auto" : ""} ${opened ? "rotate-180" : ""}`} />
        </span>
      </button>
    );
  };
  const shared = c.both.length > 0;
  const same = shared && !c.mine.length && !c.theirs.length;
  const openShared = c.both.find((f) => open === `b:${f.name}`) ?? null;
  return (
    <div data-compare={vs.name} className="mt-3">
      {/* (Under head to head's own row, which has both totals: only whose people these are, by their side.) */}
      {!lead && <div className="flex items-baseline justify-between gap-2">
        {/* Two heads, no "vs" (the game-type plan: no codes): "Your lineup · +3" and "Jordan's lineup · +2.5". */}
        <span className="flex items-baseline gap-1.5 text-detail font-semibold">
          Your lineup ·<span className="type-num text-num-row">{signed(mine.total)}</span>
        </span>
        <span className="flex min-w-0 items-baseline gap-1.5 text-detail font-semibold">
          <span className="max-w-[128px] text-right">
            <FitLine sizes={[13, 12, 11, 10]}>{`${vs.name}'s lineup`}</FitLine>
          </span>{" "}
          ·<span className="type-num text-num-row">{signed(theirs.total)}</span>
        </span>
      </div>}
      {shared && (
        // The starters both have (A8): the same points on both sides, so they don't decide it; one quiet line, each face opening its moments.
        <div data-both-lineups className="mt-2.5">
          {same ? <p className="text-detail font-semibold text-muted-foreground">Same lineup as {vs.name} tonight</p> : <p className="type-label text-muted-foreground">Both started</p>}
          <div className="flex flex-wrap gap-x-3">
            {c.both.map((f) => (
              <button key={f.name} type="button" data-both-face={f.name} aria-expanded={open === `b:${f.name}`} onClick={() => toggle(`b:${f.name}`)} className="nd-press flex h-11 items-center gap-1.5">
                <CastFace name={f.name} sc={sc} size={20} />
                <span className="text-detail font-semibold">
                  {firstOf(sc, f.name)}
                  {f.captain && <span className="font-normal text-muted-foreground"> · captain ×{f.captain}</span>}
                </span>
                <span className={`type-num text-detail ${f.points > 0 ? "" : "text-muted-foreground"}`}>{signed(f.points)}</span>
              </button>
            ))}
          </div>
          {openShared && (
            <div className="rounded-[4px] bg-secondary px-2 pb-1">
              <Moments f={openShared} sc={sc} owners={owners(openShared, [me.playerId, vs.playerId])} onFace={onFace} />
            </div>
          )}
        </div>
      )}
      {n > 0 && final && shared && <p className="type-label mt-3 text-muted-foreground">It comes down to</p>}
      {n > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-x-1.5">
          {Array.from({ length: n }, (_, i) => {
            const a = c.mine[i];
            const b = c.theirs[i];
            const opened = open === `p${i}`;
            return (
              <div key={i} className="contents">
                <div className={i ? "mt-1.5" : ""}>{cell(a, false, i)}</div>
                <div className={i ? "mt-1.5" : ""}>{cell(b, true, i)}</div>
                {opened && (
                  // The pair opened (A6): one panel under both cells, each side's moments, who else started them, the card.
                  <div
                    id={`${vs.playerId}-pair-${i}`}
                    ref={(el) => {
                      if (el) requestAnimationFrame(() => el.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
                    }}
                    role="region" aria-label={`${a ? firstOf(sc, a.name) : "Empty"} and ${b ? firstOf(sc, b.name) : "empty"}, tonight's moments`} className="col-span-2 grid grid-cols-2 gap-x-1.5">
                    <div className="rounded-b-[4px] bg-secondary px-2 pb-1">{a && <Moments f={a} sc={sc} owners={owners(a, [me.playerId], vs.playerId)} onFace={onFace} />}</div>
                    <div className="rounded-b-[4px] bg-secondary px-2 pb-1">{b && <Moments f={b} sc={sc} owners={owners(b, [vs.playerId], me.playerId)} onFace={onFace} />}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {slots && (slots[me.playerId]?.length || slots[vs.playerId]?.length) ? (
        <div data-compare-slots className="mt-1.5 grid grid-cols-2 gap-1.5">
          {[slots[me.playerId], slots[vs.playerId]].map((list, side) => (
            <div key={side} className="grid gap-1">
              {(list ?? []).map((s, i) => (
                <div key={i} className={`rounded-[4px] bg-secondary p-2 ${side ? "text-right" : ""}`}>
                  <span className={`flex items-center gap-2 ${side ? "flex-row-reverse" : ""}`}>
                    <span className="type-row min-w-0 flex-1">{s.group ? <SlotName s={s} right={!!side} /> : `No ${s.word}`}</span>
                    <span className={`type-num flex-none text-num-row ${s.points > 0 ? "" : "text-muted-foreground"}`}>{s.group ? signed(s.points) : "–"}</span>
                  </span>
                  <small className="mt-1 block text-detail text-muted-foreground">{s.group ? `${s.word.charAt(0).toUpperCase()}${s.word.slice(1)} slot: ${s.members.map((m) => firstOf(sc, m.name)).join(", ")}` : "Empty slot"}</small>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
      {!first && <BenchTonight pic={pic} rows={rows} sc={sc} />}
    </div>
  );
}

const SlotName = ({ s, right }: { s: { group: string | null; colour: string | null }; right: boolean }) => (
  <span className={`flex items-center gap-1.5 ${right ? "justify-end" : ""}`}>
    {s.colour && <i aria-hidden className="size-2 flex-none rounded-[1px] outline-1 -outline-offset-1 outline-foreground/35" style={{ background: s.colour }} />}
    {s.group}
  </span>
);

/** Everyone's bench tonight (A9, bench-left): a row a seat in the ladder's order, its faces that scored with their points, then the
 *  rest by first name, and the bench's signed sum at the right (in the ink above 0). */
function BenchTonight({ pic, rows, sc }: { pic: Extract<Picture, { kind: "lineup" }>; rows: Row[]; sc: ScoreIt }) {
  const seats = rows.flatMap((r) => {
    const seat = pic.players.find((p) => p.playerId === r.playerId);
    // Someone with nobody on theirs has nothing to say.
    return seat?.bench.length ? [{ r, seat }] : [];
  });
  if (!seats.length) return null;
  // Past six (l7-p18-twelve-shape.md T2), yours and the two benches that scored most: twelve of them were half the door.
  const net = (x: (typeof seats)[number]) => benchLeft(x.seat).net;
  const best = seats.length > 6 ? [...seats].filter((x) => !x.r.you && net(x) > 0).sort((a, b) => net(b) - net(a)).slice(0, 2) : [];
  const shown = seats.length > 6 ? seats.filter((x) => x.r.you || best.includes(x)) : seats;
  if (!shown.length) return null;
  return (
    <div data-bench-tonight className="mt-4">
      <p className="type-label text-muted-foreground">Bench</p>
      <ul className="mt-1">
        {shown.map(({ r, seat }) => {
          const b = benchLeft(seat);
          const said = [...b.faces.map((f) => `${firstOf(sc, f.name)} ${signed(f.points)}`), ...b.rest.map((x) => firstOf(sc, x))].join(", ");
          return (
            <li key={r.playerId} data-bench-row={r.name} className="grid min-h-12 grid-cols-[24px_1fr_auto] items-center gap-2 border-b border-border py-1.5 last:border-b-0">
              <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
              <span className="min-w-0">
                <span className={`type-row block ${r.you ? "font-extrabold" : ""}`}>{r.you ? "You" : r.name}</span>
                <small className="block text-detail text-muted-foreground">{said || "Nobody on the bench"}</small>
              </span>
              <span className={`type-num text-num-row ${b.net > 0 ? "" : "text-muted-foreground"}`}>{signed(b.net)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A lineup game over before tonight (A10): each seat's season on the bench, from the server's read (door.bench). */
function BenchSeason({ bench, rows, sc }: { bench: NonNullable<NonNullable<Game["door"]>["bench"]>; rows: Row[]; sc: ScoreIt | null }) {
  const say = useSay();
  const first = (n: string) => (sc ? firstOf(sc, n) : called(n));
  return (
    <div data-bench-season className="mt-4">
      <p className="type-label text-muted-foreground">Scored on the bench this season</p>
      <ul className="mt-1">
        {rows.map((r) => {
          const b = bench.find((x) => x.playerId === r.playerId);
          if (!b) return null;
          return (
            <li key={r.playerId} data-bench-row={r.name} className="grid min-h-12 grid-cols-[24px_1fr_auto] items-center gap-2 border-b border-border py-1.5 last:border-b-0">
              <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
              <span className="min-w-0">
                <span className={`type-row block ${r.you ? "font-extrabold" : ""}`}>{r.you ? "You" : r.name}</span>
                <small className="block text-detail text-muted-foreground">{b.most ? `Most in ${say.ep(b.most.episode, "short")}: ${b.most.faces.map((f) => `${first(f.name)} ${signed(f.points)}`).join(", ")}` : "Never scored"}</small>
              </span>
              <span className={`type-num text-num-row ${b.points > 0 ? "" : "text-muted-foreground"}`}>{signed(b.points)}</span>
            </li>
          );
        })}
      </ul>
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
  const say = useSay();
  const { did, groupDid, left } = tonightOf(results, sc);
  const groupOf = (n: string) => sc.cast.find((c) => c.name === n)?.group ?? null;
  const tagOf = (n: string) => did.get(n) ?? (groupOf(n) ? groupDid.get(groupOf(n)!) : undefined) ?? null;
  // Four faces a line, each its whole name (lane 8 part 3, A8: at eight they read "Kri…", "IM…"); past four, whoever's gone is one line.
  const COLS = 4;
  const best = teams.some((t) => t.best);
  // No places before anyone's apart (the ladder's rule).
  const apart = rows.some((r) => r.total !== rows[0].total);
  const over = teams.some((t) => t.team.some((f) => f.counted));
  return (
    <>
    {over && <p className="type-label mt-3 text-muted-foreground">How often each one counted</p>}
    <ol className={`${over ? "mt-1.5" : "mt-3"} flex flex-col gap-1`} aria-label={`${name}: everyone's team`}>
      {rows.map((r) => {
        const t = teams.find((x) => x.playerId === r.playerId);
        if (!t) return null;
        const whose = r.you ? "yours" : `${r.name}'s`;
        const gone = t.team.length > COLS ? t.team.filter((f) => f.outEp != null && !left.has(f.name) && !f.counted) : [];
        // Whoever's still in first: they're the ones who can still score (someone going home tonight keeps their place).
        const shown = t.team.filter((f) => !gone.includes(f)).sort((a, b) => Number(a.outEp != null && !left.has(a.name)) - Number(b.outEp != null && !left.has(b.name)));
        return (
          <li
            key={r.playerId}
            data-row={r.name}
            data-you={r.you ? "1" : undefined}
            aria-label={`${r.rank}, ${r.you ? "you" : r.name}, ${fmt(r.total)} points${t.best?.all ? "" : `, ${t.in} of ${t.team.length} still in`}`}
            className={`rounded-[8px] px-2 pb-2 pt-1.5 ${r.you ? "chosen" : "bg-secondary/60"}`}
          >
            <div className="grid grid-cols-[26px_24px_1fr_auto] items-center gap-2">
              <span className={`type-num text-right text-num ${r.you ? "" : "text-muted-foreground"}`}>{apart ? `${r.place}${ord(r.place)}` : ""}</span>
              <Avatar id={r.userId ?? r.playerId} name={r.name} size={24} />
              <span className="min-w-0 leading-tight">
                <b className={`block truncate text-row ${r.you ? "font-extrabold" : "font-semibold"}`}>{r.you ? "You" : r.name}</b>
                {r.sub && <small data-row-sub className="block text-detail text-muted-foreground">{r.sub}</small>}
              </span>
              <span className={`flex items-baseline gap-2 text-right text-row tabular-nums ${r.you ? "font-extrabold" : ""}`}>
                <Count value={r.total} delay={300} />
              </span>
            </div>
            <ul className="mt-1.5 grid gap-1 pl-1" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 72px))` }}>
              {shown.map((f) => {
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
                      aria-label={`${f.name}, ${whose}, ${tonight ? "out tonight" : out ? `out in episode ${f.outEp}` : "still in"}${f.counted ? `, counted ${f.counted.n} of ${f.counted.of} episodes` : best && !out ? `, ${signed(f.points)} tonight${f.counts && !t.best?.all ? ", counting" : ""}` : tag ? `, ${tag} tonight` : ""}`}
                      className="nd-press flex w-full min-w-0 flex-col items-center gap-0.5 rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                    >
                      {/* Out: grey under a scrim of the row's own ground (the plate's ink on yours), so it never tints. */}
                      <span className={`relative grid ${tonight ? "out-drain" : out ? "grayscale" : ""}`}>
                        <CastFace name={f.name} sc={sc} size={44} />
                        {out && <i aria-hidden className={`absolute inset-0 rounded-[4px] ${r.you ? "bg-[#121018]/45" : "bg-card/60"} ${tonight ? "animate-in fade-in duration-700 motion-reduce:animate-none" : ""}`} />}
                      </span>
                      <b className={`block w-full text-center text-[12.5px] leading-tight ${out ? (r.you ? "opacity-60" : "text-muted-foreground") : ""}`}>
                        <FitLine two sizes={[12.5, 11.5, 10.5]}>{first}</FitLine>
                      </b>
                      {/* Whose place they fill, where the team is one from each (never their tribe now: a swap moves them). */}
                      {f.slot && !out && <GroupTag word={f.slot.word} colour={f.slot.colour} />}
                      <span className="flex h-[17px] w-full justify-center">
                        {f.counted ? (
                          <small className="block text-detail leading-[17px] text-muted-foreground">
                            {f.counted.n} of {f.counted.of}
                          </small>
                        ) : best && !out ? (
                          // Tonight's number: bright where it counts, quiet where it doesn't (a tick means done or right, nothing else).
                          <small data-counts={f.counts ? "" : undefined} className={`type-num text-detail leading-[17px] ${f.counts ? "font-extrabold" : "font-medium text-muted-foreground"}`}>{signed(f.points)}</small>
                        ) : tonight ? (
                          <small className="out-wipe block max-w-full truncate rounded-[3px] bg-live px-1 text-badge font-bold leading-[17px] text-live-foreground">Out tonight</small>
                        ) : out ? (
                          <small className={`block truncate text-[11.5px] leading-[17px] ${r.you ? "opacity-70" : "text-muted-foreground"}`}>{say.Ep(f.outEp, "short")}</small>
                        ) : tag ? (
                          <small className="block max-w-full rounded-[3px] bg-quiet-tag px-1 text-badge font-bold uppercase leading-[17px] text-muted-foreground animate-in fade-in slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">
                            <FitLine sizes={[11, 10, 9]}>{tag}</FitLine>
                          </small>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {gone.length > 0 && <p className="mt-1 pl-1 text-detail text-muted-foreground">Out: {gone.map((f) => firstOf(sc, f.name)).join(", ")}</p>}
          </li>
        );
      })}
    </ol>
    </>
  );
}

/** A pool's card (lane 4, l4-shape.md A14): a row a person in the season's order, tonight's pick as a face (sealed "Picked", none "Not
 *  yet"), then their last five nights as cells (kept filled, broken outlined) or their hearts. No "?" tiles, no bare numbers, no prose. */
function Picks({ picks, livesOf, scored = false, coop = null, rows, sc, onFace }: { picks: Extract<Picture, { kind: "picks" }>["picks"]; livesOf: number | null; /** Fresh picks (A21): each pick's points tonight, the night's sum on the right. */ scored?: boolean; /** Co-op (A27): tonight's answers under the couch's hearts, nobody's own column. */ coop?: { lives: number; of: number; question: string | null; result?: "won" | "lost" | null } | null; rows: Row[]; sc: ScoreIt; onFace?: (name: string) => void }) {
  const by = new Map(picks.map((p) => [p.playerId, p]));
  const all = [...rows].sort((a, b) => a.place - b.place).filter((r) => by.has(r.playerId));
  // Past six, whoever hasn't picked is one line at the foot (l7-p18-twelve-shape.md T7): eleven rows said "Not yet". You're always a row.
  const idle = (r: Row) => !r.you && !by.get(r.playerId)!.castaway && !by.get(r.playerId)!.sealed;
  const waits = all.length > 6 ? all.filter(idle).length : 0;
  const order = waits > 1 ? all.filter((r) => !idle(r)) : all;
  return (
    <div className="mt-3">
      {coop ? (
        <div className="flex items-center justify-between gap-2">
          <b className="min-w-0 truncate text-detail text-muted-foreground">{coop.result ? `The couch ${coop.result}` : (coop.question ?? "Tonight's answers")}</b>
          <span className="flex flex-none items-center gap-1.5 text-detail text-muted-foreground">
            <Hearts left={coop.lives} of={coop.of} size={12} />
            {coop.lives} {coop.lives === 1 ? "life" : "lives"} left
          </span>
        </div>
      ) : (
        <b className="text-detail text-muted-foreground">Tonight&apos;s picks</b>
      )}
      <ul className="mt-1.5 flex flex-col">
        {order.map((r) => {
          const p = by.get(r.playerId)!;
          const first = (n: string) => firstOf(sc, n);
          const signed = (v: number) => (v > 0 ? `+${num(v)}` : v < 0 ? `−${num(-v)}` : "0");
          const what = p.castaway
            ? scored
              ? [p.castaway, p.second].filter((x): x is string => !!x).map((c, i) => `${first(c)} ${signed(p.points?.[i] ?? 0)}`).join(" · ")
              : p.second
                ? ((xs) => `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`)([p.castaway, p.second, ...(p.more ?? [])].map(first))
                : first(p.castaway)
            : p.sealed
              ? coop
                ? "Answered · shows once it starts"
                : "Picked · shows once it starts"
              : // Yours: you've started watching, so it's locked (A14's last line: the empty square isn't a move here), never "Not yet".
                r.you
                ? coop
                  ? "Not answered"
                  : "No pick tonight"
                : "Not yet";
          // A run says how long each one's is: what puts one over another (the check: only bars said it).
          const run = !livesOf && !scored && !coop && r.total > 0 ? `${num(r.total)} in a row` : null;
          return (
            <li key={p.playerId} data-pick={r.name} data-out={p.out ? "1" : undefined} className={`grid min-h-12 grid-cols-[28px_minmax(0,1fr)_auto_auto] items-center gap-2.5 py-1.5 ${r.you ? "chosen rounded-[6px] px-2" : "border-b border-border px-2 last:border-b-0"}`}>
              <Avatar id={r.userId ?? r.playerId} name={r.name} size={28} />
              <span className="min-w-0">
                <b className={`block truncate text-row ${r.you ? "font-extrabold" : "font-semibold"}`}>{r.you ? "You" : r.name}</b>
                <small className={`block text-detail ${p.out ? "font-semibold text-live" : "text-muted-foreground"}`}>{p.out ? `${what}${p.guessed ? " · our guess" : ""} · went home` : [what, p.guessed ? "our guess" : null, run].filter(Boolean).join(" · ")}</small>
                {/* The extras they still hold, on a line of their own (never cut beside two picks). */}
                {p.extra && !p.out && <small data-pick-extra className="block text-detail text-muted-foreground">{p.extra.charAt(0).toUpperCase()}{p.extra.slice(1)}</small>}
              </span>
              <button type="button" disabled={!p.castaway || !onFace} onClick={p.castaway && onFace ? () => onFace(p.castaway!) : undefined} aria-label={p.castaway ? `${p.castaway}, ${r.you ? "your" : `${r.name}'s`} pick` : undefined} className={`nd-press relative grid ${p.out ? "grayscale" : ""}`}>
                {/* Two picks, two faces (lane 4 part 5's check: "Eric and Devin" beside Eric alone). Sealed (A4) or none: the words say
                    it, no empty square (it read as a picture that failed to load), never a "?". */}
                {p.castaway ? (
                  p.second ? (
                    <span className="flex -space-x-2">
                      <CastFace name={p.castaway} sc={sc} size={28} />
                      <CastFace name={p.second} sc={sc} size={28} />
                      {(p.more ?? []).slice(0, 2).map((c) => <CastFace key={c} name={c} sc={sc} size={28} />)}
                    </span>
                  ) : (
                    <CastFace name={p.castaway} sc={sc} size={32} />
                  )
                ) : (
                  <span aria-hidden className="size-8" />
                )}
              </button>
              <span className="flex w-[64px] justify-end">
                {coop ? null : scored ? (
                  <b className={`type-num text-num-row ${(p.total ?? 0) === 0 ? "text-muted-foreground" : ""}`}>{p.castaway ? signed(p.total ?? 0) : ""}</b>
                ) : livesOf ? (
                  <Hearts left={Math.max(0, p.lives ?? livesOf)} of={livesOf} size={12} />
                ) : (
                  <span className="flex gap-[3px]" aria-label={`last ${p.runs?.length ?? 0} nights: ${(p.runs ?? []).filter(Boolean).length} kept`}>
                    {(p.runs ?? []).map((k, i) => (
                      <i key={i} aria-hidden className="block size-[10px] rounded-[1px]" style={k ? { background: r.you ? "var(--foreground)" : "color-mix(in oklab, var(--foreground) 60%, transparent)" } : { boxShadow: "inset 0 0 0 1px var(--edge)" }} />
                    ))}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {waits > 1 && (
        <p data-picks-wait={waits} className="px-2 pt-2 text-detail text-muted-foreground">
          {order.some((r) => !r.you) ? `${waits} others ${coop ? "haven't answered" : "haven't picked"} yet` : `Nobody else has ${coop ? "answered" : "picked"} yet`}
        </p>
      )}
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
      ? team.best?.all
        ? `Your team of ${team.team.length} · Ep ${n}`
        : team.in
        ? `${team.in} of ${team.team.length} still in`
        : `All ${team.team.length} out`
      : pick
        ? pick.castaway
          ? `${pick.guessed ? "We guessed" : "You picked"} ${firstOf(sc!, pick.castaway)}${pick.second ? ` and ${firstOf(sc!, pick.second)}` : ""} for Ep ${n}`
          : `No pick for Ep ${n}`
        : `${g.rows.length} playing`;
  const { letters, color } = gameMark(g.leagueId, g.name);
  const streak = g.measure === "in a row";
  // A lineup game's rows are tonight's alone (its season's are `season`, whose place the overview over this says): said, or a 1st here and a 4th there read as a mistake. Nobody's
  // ahead till somebody's scored.
  const tonight = g.season.length > 0;
  const level = tonight && g.rows.every((r) => !r.total);
  return {
    mark: <FoldMark color={color}>{letters}</FoldMark>,
    name: g.name,
    fact,
    place: me ? (streak ? { big: String(Math.round(me.total)), small: "in a row" } : level ? { big: "0", small: "tonight" } : { big: `${me.place}${ord(me.place)}`, small: `${fmt(me.total)}${tonight ? " tonight" : ""}`, fmt: (x) => `${fmt(Math.round(x * 10) / 10)}${tonight ? " tonight" : ""}` }) : null,
  };
}

/** What changed for you in a game since its last read: who scored for you and in what ("Linnea +5 · Reward"), your new place
 *  ("Now 1st"), the points to float off and count. */
function changeOf(was: Game, now: Game, sc: ScoreIt | null): FoldChange | null {
  const a = was.rows.find((r) => r.you);
  const b = now.rows.find((r) => r.you);
  if (!a || !b) return null;
  const delta = Math.round((b.total - a.total) * 10) / 10;
  const when = now.season.length ? " tonight" : "";
  const chip = b.place < a.place ? (when ? `${b.place}${ord(b.place)}${when}` : `Now ${b.place}${ord(b.place)}`) : null;
  const down = b.place > a.place ? `Down to ${b.place}${ord(b.place)}${when}` : null;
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
  } else if (sc && pa?.kind === "picks" && pb?.kind === "picks" && pb.scored) {
    // Fresh picks (A21): the pick that scored, as a lineup's face says it ("Jelly +2").
    const was = pa.picks.find((x) => x.playerId === a.playerId)?.points ?? [];
    const p = pb.picks.find((x) => x.playerId === b.playerId);
    const i = (p?.points ?? []).findIndex((v, k) => v !== (was[k] ?? 0));
    const who = i === 0 ? p?.castaway : i === 1 ? p?.second : null;
    if (p && who) {
      const d = Math.round(((p.points?.[i] ?? 0) - (was[i] ?? 0)) * 10) / 10;
      line = `${firstOf(sc, who)} ${d > 0 ? "+" : ""}${num(d)}`;
    }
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
export function LiveStack({ night, n, games: all, sc, cast = null, calls, after, show, focus, lead = null, flat = false, deeper = false, tail = null }: { night: string; n: number; games: LiveGames["games"]; sc: ScoreIt | null; cast?: { results: LiveSeen[]; onOpen: (name: string) => void; seasonId: string; couchId: string | null; at: string } | null; calls: StackCall[]; after?: React.ReactNode; show?: { id: string; n: number } | null; focus?: string | null; lead?: string | null; flat?: boolean; /** Under the overview: what comes before the cast card (Tonight's feed). */ tail?: React.ReactNode; /** Under the watch along's overview (wa-overview-shape.md): the cast is on its shelf, so the cast card comes last, a line when folded, never opening by itself. */ deeper?: boolean }) {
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
      {(f) =>
        // Lane 5 (C21, C35): a game whose night is outside its state opens its own: the bingo card, or your calls; a game of questions
        // its sheet's own card (SheetDoor), never the ladder.
        // The game's own part, then its standings (lane 7 part 5: every door ends on the ladder in the game's unit).
        <Card
          game={g}
          sc={sc}
          results={cast?.results ?? []}
          onFace={cast ? cast.onOpen : undefined}
          fold={{ onFold: f.fold, just: f.just }}
          own={
            cast && g.picture?.kind === "sheet" ? (
              <div data-game-door="sheet">
                <SheetDoor target={{ seasonId: cast.seasonId, leagueId: g.leagueId, episode: n, game: g.name }} gone={[...(sc?.gone ?? []).map((x) => ({ name: x.name, episode: x.episode })), ...(sc ? [...tonightOf(cast.results, sc).left].map((name) => ({ name, episode: n })) : [])]} night={momentsOf(cast.results, sc)} />
              </div>
            ) : cast && (g.picture?.kind === "card" || g.picture?.kind === "calls") ? (
              <div data-game-door={g.picture.kind}>
                {g.picture.kind === "card" ? (
                  <BingoDoor target={{ seasonId: cast.seasonId, couchId: cast.couchId, episode: n, label: g.name, solo: !cast.couchId }} />
                ) : (
                  <CallRows target={{ seasonId: cast.seasonId, couchId: cast.couchId, episode: n, label: g.name, solo: !cast.couchId }} />
                )}
              </div>
            ) : null
          }
        />
      }
    </FoldCard>
  ) }));
  const castEl = castId ? (
    <FoldCard
      id={castId}
      folds={folds}
      line={{ mark: sc!.cast[0] ? <CastFace name={sc!.cast[0].name} sc={sc!} size={30} /> : <FoldMark color="var(--secondary)">{(sc!.words.people[0] ?? "C").toUpperCase()}</FoldMark>, name: sc!.words.people.charAt(0).toUpperCase() + sc!.words.people.slice(1), fact: "Faces · Stats", place: null }}
      attrs={{ "data-cast-fold": "" }}
    >
      {(f) => <CastCard sc={sc!} results={cast!.results} n={n} at={cast!.at} seasonId={cast!.seasonId} couchId={cast!.couchId} onOpen={cast!.onOpen} onFold={f.fold} just={f.just} going={going} stats={focus === "cast"} />}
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
