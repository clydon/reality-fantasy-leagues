"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { RotateCcw } from "lucide-react";
import type { Play, ShotAt, Spot, Stats } from "@/lib/sports/sport";
import { createFieldPlayer } from "./field-motion.js";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { useTeamPicture } from "../ui/team-pictures";
import { TeamMark } from "./parts";

// The live view's strip under the score (the user, 2026-11-29: "Love the field view. Let's add something like that for all major
// sports"; the story: .impeccable/mocks/live-split/index.html): where the game stands at your moment, from the plays you've
// reached (each play's Spot, set by its sport's reader), never past it. Football's field, baseball's diamond, basketball's court
// and hockey's rink, each one height so the split doesn't move between sports. A sport without a Spot draws nothing.

/** A side as the live view draws it: its name, code and colour (away first, as the score bar has them). */
export type Side = { id: string; name: string; short: string; abbr: string | null; color: string | null; alt?: string | null; home: boolean };

type Person = { name: string; team: string };

const hex = (s: Side | null | undefined) => (s?.color ? `#${s.color}` : "var(--foreground)");
const rgb = (c: string | null | undefined) => (c && /^[0-9a-f]{6}$/i.test(c) ? [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)) : null);
/** Each side's colour for marks on the dark court and rink: a near-black lightened, and the home side's white when the two are
 *  too alike to tell apart (Suns and Jazz, both purple: the user's game, 2026-11-29). */
function markColours(away: Side, home: Side): [string, string] {
  const [a, h] = [rgb(away.color), rgb(home.color)];
  // A dark colour halfway to white, keeping its hue (the Suns' deep purple a light purple), so it shows on the dark wood and ice.
  const lit = (c: number[] | null, side: Side) =>
    !c ? "var(--foreground)" : 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 35 ? `rgb(${c.map((x) => Math.round((x + 255 * 1.2) / 2.2)).join(",")})` : hex(side);
  const close = a && h && Math.hypot(a[0] - h[0], a[1] - h[1], a[2] - h[2]) < 90;
  return [lit(a, away), close ? "#f4f2f8" : lit(h, home)];
}
const lastName = (n: string | undefined) => (n ? (n.trim().split(/\s+/).slice(-1)[0] ?? n) : "");
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n] ?? "th"}`;

/** The sports that draw a strip (each one's own Spot). */
const STRIP_SPORTS = new Set(["football", "baseball", "basketball", "hockey"]);

/**
 * The strip for the plays you've reached; null when their sport has none. `rest` (the watch along's overview, wa-overview-shape.md
 * A3): before the first play, the strip's place at its own height, so nothing moves when play starts: football's field at rest, its
 * head saying `words`; the diamond's, court's and rink's a card of the matchup and `words` (when it starts, or how it stands with no
 * plays in yet), never an empty court (lane 6 part 41).
 *  `league`: with it, whoever has the ball over the field is your couch's picture of them, where there is one; on the turf it's letters.
 */
export function SpotStrip({ league, sides, plays, lines, people, onField, rest }: { league?: string; sides: Side[]; plays: Play[]; lines: Record<string, Stats>; people: Record<string, Person>; onField?: (s: FieldState | null) => void; rest?: { sport: string; words: string | null; matchup?: string | null } | null }) {
  let spot: Spot | undefined;
  for (let i = plays.length - 1; i >= 0 && !spot; i--) if (!plays[i].final) spot = plays[i].spot;
  if (sides.length !== 2) return null;
  if (!spot) {
    if (!rest || !STRIP_SPORTS.has(rest.sport)) return null;
    // Football's field, its turf drawn and nothing on it (the same Field the first play draws on, so it never remounts).
    if (rest.sport === "football") return <Field league={league} sides={sides} plays={plays} people={people} onField={onField} rest={rest.words} />;
    return <StripRest sport={rest.sport} words={rest.words} matchup={rest.matchup ?? null} />;
  }
  if (spot.sport === "football") return <Field league={league} sides={sides} plays={plays} people={people} onField={onField} />;
  if (spot.sport === "baseball") return <Diamond spot={spot} lines={lines} people={people} />;
  if (spot.sport === "basketball") return <Court sides={sides} plays={plays} ball={spot.ball} />;
  return <Rink sides={sides} plays={plays} lines={lines} people={people} />;
}

/* ---- Football: the field from above, each play drawn as it happens (field-motion.js) ---- */

/** What the field tells the score bar above it (live-view.tsx): who has the ball (the football under their mark), the side a
 *  flag is on (a yellow flag on theirs), and the score to show until the ball lands (a touchdown's points come with it). */
export type FieldState = { poss: string | null; flagged: string | null; hold: Record<string, number> | null };

type FootballSpot = Extract<Spot, { sport: "football" }>;

/** A spot as ESPN's words say it: "HOU 38", "50". */
function spotWords(y: number, sides: Side[]) {
  const home = sides.find((s) => s.home), away = sides.find((s) => !s.home);
  return y === 50 ? "50" : `${(y < 50 ? home : away)?.abbr ?? ""} ${y < 50 ? y : 100 - y}`;
}
/** A spot's down and distance as ESPN says it ("2nd & 7 at HOU 36", "1st & Goal at BUF 5"); null without a down. */
function snapWords(s: FootballSpot, sides: Side[]) {
  if (!s.down || s.yardLine == null || s.distance == null) return null;
  const homeBall = sides.find((x) => x.id === s.ball)?.home;
  const toGo = homeBall ? 100 - s.yardLine : s.yardLine;
  return `${ordinal(s.down)} & ${s.distance >= toGo ? "Goal" : s.distance} at ${spotWords(s.yardLine, sides)}`;
}
/** A marker's kind as ESPN types it ("timeout" Timeout, "end-period" End period, "two-minute-warning" Two-minute warning). */
const typeWords = (kind: string) => {
  const w = kind.replace(/-/g, " ").replace(/^two minute/, "two-minute");
  return w.charAt(0).toUpperCase() + w.slice(1);
};
/** What the field says while nothing's played, as people say it and never as ESPN files it ("Official timeout", "End period"). */
const stopWords = (p: Play) =>
  p.kind === "official-timeout" ? "Timeout" : p.kind === "end-of-half" ? "Halftime" : p.kind === "end-of-game" ? "Final" : /^end/.test(p.kind) ? `End of ${p.period > 4 ? "overtime" : `the ${ordinal(p.period)}`}` : undefined;

function Field({ league, sides, plays, people, onField, rest = null }: { league?: string; sides: Side[]; plays: Play[]; people: Record<string, Person>; onField?: (s: FieldState | null) => void; rest?: string | null }) {
  const snaps = plays.filter((p) => !p.final && p.spot?.sport === "football" && p.kind !== "replaced");
  const i = snaps.length - 1;
  const play = snaps[i];
  const before = snaps[i - 1];
  const spot = play?.spot as FootballSpot | undefined;
  const rootRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const player = useRef<ReturnType<typeof createFieldPlayer> | null>(null);
  const shown = useRef<{ id: string; i: number } | null>(null);
  const onFieldRef = useRef(onField);
  const [k, setK] = useState(1);
  useEffect(() => {
    onFieldRef.current = onField;
  });
  // The player on the strip once it's drawn (a real game's plays load after the view opens: the strip draws nothing until its first
  // play, or the turf at rest before kickoff), so it never holds an empty root. Declared before the effects that show a play, so
  // it's there when the first one comes in the same render.
  const drawn = sides.length === 2 && (!!spot || rest !== null);
  useLayoutEffect(() => {
    if (!drawn || !rootRef.current) return;
    player.current = createFieldPlayer(rootRef.current, { onState: (s: FieldState) => onFieldRef.current?.(s) });
    shown.current = null;
    return () => {
      player.current?.destroy();
      player.current = null;
      onFieldRef.current?.(null);
    };
  }, [drawn]);
  // The field is drawn at 358 by 96 (390 less its margins) and scaled to the width it has.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => setK(box.clientWidth / 358 || 1));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);
  // The strip's head is the player's own to draw, so a picture's handed to it in the strip's style: it comes when it comes, and nothing's drawn again.
  const pictureOf = (s: Side | undefined) => (league && s ? teamKeyOf(league, s.id) : null);
  const [first, second] = [useTeamPicture(pictureOf(sides[0])), useTeamPicture(pictureOf(sides[1]))];
  const pictures = Object.fromEntries([first, second].flatMap((src, k) => (src ? [[`--fp-pic-${sides[k].id}`, `url("${src}")`]] : []))) as CSSProperties;
  const sideKey = sides.map((s) => `${s.id}:${s.color}:${s.abbr}:${s.home}`).join("|");
  // The play as the field reads it: its words, the spot before it and its own, and the score after it.
  const input = useMemo(() => {
    if (!play || !spot) return null;
    const away = sides.find((s) => !s.home), home = sides.find((s) => s.home);
    const prev = before?.spot as FootballSpot | undefined;
    const said = /\bfor (-?\d+) yards?\b/.exec(play.text) ?? (/for no gain/.test(play.text) ? ["", "0"] : null);
    const state = (s: FootballSpot | undefined, team: string | null) =>
      s && s.yardLine != null ? { down: s.down ?? 0, distance: s.distance, yardLine: s.yardLine, team, text: snapWords(s, sides) } : null;
    const end = state(spot, spot.ball);
    return {
      p: {
        id: play.id,
        text: play.text,
        type: /timeout|two-minute|^end/.test(play.kind) ? typeWords(play.kind) : play.kind,
        say: stopWords(play),
        period: play.period,
        clock: play.clock,
        start: state(prev, play.team ?? prev?.ball ?? null) ?? (play.team ? { down: 0, distance: null, yardLine: null, team: play.team, text: null } : null),
        end,
        next: { start: end },
        awayScore: away ? (play.score[away.id] ?? 0) : 0,
        homeScore: home ? (play.score[home.id] ?? 0) : 0,
        // What it was before it: whose points this play's are.
        before: before?.score ?? null,
        statYardage: said ? Number(said[1]) : null,
        yardsAfterCatch: null,
      },
      game: { sides: sides.map((s) => ({ ...s, abbr: s.abbr ?? s.short, color: s.color && /^[0-9a-f]{6}$/i.test(s.color) ? s.color : "4a4558" })) },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the plays and the sides' looks, not the arrays' identity
  }, [play?.id, before?.id, sideKey, play?.score]);
  // A play you've just reached is drawn as it happens; arriving further on (a jump, catching up, opening the view) shows where
  // things stand, settled. Before anything's painted: the score on top was up for a frame before the field said to hold it.
  useLayoutEffect(() => {
    if (!input || !player.current) return;
    const was = shown.current;
    const animate = !!was && was.id !== input.p.id && i > was.i && i - was.i <= 2;
    shown.current = { id: input.p.id, i };
    player.current.show(input.p, input.game, { animate });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per play
  }, [input]);
  const replay = () => input && player.current?.show(input.p, input.game, { animate: true });
  // Before the first play: the turf at rest (the player draws it), the head saying when it starts.
  const resting = !spot && rest !== null;
  useEffect(() => {
    if (!resting || !player.current) return;
    player.current.rest({ sides: sides.map((s) => ({ ...s, abbr: s.abbr ?? s.short, color: s.color && /^[0-9a-f]{6}$/i.test(s.color) ? s.color : "4a4558" })) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the sides' looks, not the array's identity
  }, [resting, sideKey]);
  if (sides.length !== 2 || (!spot && !resting)) return null;
  const off = spot ? (sides.find((s) => s.id === spot.ball) ?? null) : null;
  const flag = spot?.flag ?? null;
  const by = flag ? (sides.find((s) => s.id === flag.team) ?? null) : null;
  const where = spot?.yardLine != null ? spotWords(spot.yardLine, sides) : null;
  const snap = spot ? snapWords(spot, sides) : null;
  const flagSays = flag
    ? `. Flag: ${flag.call === "offsetting" ? "offsetting fouls" : `${flag.foul} on ${flag.name ? `${(flag.person && people[flag.person]?.name) || flag.name}${by ? `, ${by.name}` : ""}` : `the ${by?.name ?? "team"}`}, ${flag.call === "declined" ? "declined" : flag.yards != null ? `${flag.yards} yards` : "accepted"}`}`
    : "";
  return (
    <section ref={rootRef} data-sport-strip="football" data-sport-strip-rest={resting || undefined} aria-label={resting ? (rest ?? "The field") : `${off?.short ?? "The"} ball${snap ? `, ${snap.replace(" & ", " and ")}` : where ? ` at ${where}` : ""}${flagSays}`} className="fp mx-4 mt-2" style={pictures}>
      <div className="fp-head">
        {resting && <b className="fp-dd text-muted-foreground">{rest}</b>}
        <span className="fp-snap" data-fp-snap />
        <span className="fp-result off" data-fp-result aria-hidden>
          <span className="fp-l1 type-caption" data-fp-l1 />
          <span className="fp-l2" data-fp-l2 />
        </span>
      </div>
      <div
        ref={boxRef}
        data-fp-field
        // At rest there's no play to replay: the field is only a picture.
        {...(resting
          ? { "aria-hidden": true }
          : {
              role: "button",
              tabIndex: 0,
              "aria-label": "Replay the last play",
              onClick: replay,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  replay();
                }
              },
            })}
        className={`fp-field ${resting ? "cursor-default" : ""}`}
        style={{ height: 96 * k }}
      >
        <div className="fp-inner" style={{ transform: `scale(${k})` }}>
          <svg viewBox="0 0 358 96" width={358} height={96} data-fp-svg aria-hidden />
          <div className="fp-ov" data-fp-ov aria-hidden />
        </div>
        <span className="fp-replay" data-fp-replay aria-hidden>
          <RotateCcw className="size-[13px]" strokeWidth={2.4} />
        </span>
      </div>
      <p className="sr-only" aria-live="polite" data-fp-live />
    </section>
  );
}

/** The diamond's, court's or rink's place before the first play: a card of the matchup ("Lynx at Liberty") and `words` ("Tip-off 7:30
 *  PM", "Liberty lead 61–58 · no plays in yet") at the drawn strip's own height (the diamond's 76, the court's and rink's 80), so the
 *  overview never changes height when play starts; never an empty court (the main session, 2026-12-21). */
function StripRest({ sport, words, matchup }: { sport: string; words: string | null; matchup: string | null }) {
  return (
    <section
      data-sport-strip={sport}
      data-sport-strip-rest
      aria-label={[matchup, words].filter(Boolean).join(", ") || (sport === "hockey" ? "The rink" : sport === "baseball" ? "The diamond" : "The court")}
      className={`mx-4 mt-2 flex flex-col justify-center gap-0.5 rounded-[8px] bg-card px-3 ${sport === "baseball" ? "h-[76px]" : "h-[80px]"}`}
    >
      {matchup && <b className="truncate text-row font-semibold">{matchup}</b>}
      {words && <span className="truncate text-detail text-muted-foreground">{words}</span>}
    </section>
  );
}

/* ---- Baseball: the runners, the count, the outs, who's pitching to whom ---- */

function Diamond({ spot, lines, people }: { spot: Extract<Spot, { sport: "baseball" }>; lines: Record<string, Stats>; people: Record<string, Person> }) {
  const base = (x: number, y: number, on: boolean, name: string) => (
    <rect key={name} data-base={name} data-on={on || undefined} x={x - 7} y={y - 7} width={14} height={14} transform={`rotate(45 ${x} ${y})`} className={on ? "fill-chyron stroke-chyron" : "fill-none stroke-muted-foreground"} strokeWidth={2} />
  );
  const outs = Math.min(3, spot.outs);
  const pitcher = spot.pitcher ? people[spot.pitcher] : undefined;
  const batter = spot.batter ? people[spot.batter] : undefined;
  const pc = spot.pitcher ? (lines[spot.pitcher]?.PC ?? 0) : 0;
  const day = spot.batter ? `${lines[spot.batter]?.H ?? 0}-${lines[spot.batter]?.AB ?? 0}` : null;
  const on = ["first", "second", "third"].filter((_, i) => spot.bases[i]);
  return (
    <section
      data-sport-strip="baseball"
      aria-label={`${on.length ? `On ${on.join(" and ")}` : "Nobody on"}, ${spot.balls} and ${spot.strikes}, ${outs} ${outs === 1 ? "out" : "outs"}`}
      className="mx-4 mt-2 grid h-[76px] grid-cols-[64px_auto_1fr] items-center gap-3.5 rounded-[8px] bg-card px-3"
    >
      <svg viewBox="0 0 74 62" className="h-[56px] w-[64px]" aria-hidden>
        {base(37, 11, spot.bases[1], "second")}
        {base(62, 33, spot.bases[0], "first")}
        {base(12, 33, spot.bases[2], "third")}
        <path d="M37 57 l-6 -5 h12 z" className="fill-muted-foreground" />
      </svg>
      <div>
        <b data-sport-count className="type-num block text-num-lead leading-none tabular-nums">
          {spot.balls}–{spot.strikes}
        </b>
        <span data-sport-outs={outs} className="mt-1.5 flex items-center gap-1 text-[11.5px] text-muted-foreground">
          {[0, 1, 2].map((i) => (
            <i key={i} className={`size-2.5 rounded-full border-2 ${i < outs ? "border-live bg-live" : "border-muted-foreground"}`} />
          ))}
          <span className="ml-1">
            {outs} {outs === 1 ? "out" : "outs"}
          </span>
        </span>
      </div>
      <div className="min-w-0 text-right text-detail leading-[1.45]">
        {pitcher && (
          <p className="truncate">
            <span className="text-muted-foreground">Pitching</span> {lastName(pitcher.name)} · {pc}
          </p>
        )}
        {batter && (
          <p className="truncate">
            <span className="text-muted-foreground">At bat</span> {lastName(batter.name)} · {day}
          </p>
        )}
      </div>
    </section>
  );
}

/* ---- Basketball: who has the ball, the run, each side's last shots where they were taken ---- */

/** The points one side has scored in a row, up to the last play (0 when the last points were traded). */
function runOf(plays: Play[], sides: Side[]): { side: Side; points: number; against: number } | null {
  let was: Record<string, number> = {};
  const gains: { team: string; points: number }[] = [];
  for (const p of plays) {
    if (p.final) continue;
    for (const s of sides) {
      const d = (p.score[s.id] ?? 0) - (was[s.id] ?? 0);
      if (d > 0) gains.push({ team: s.id, points: d });
    }
    if (Object.keys(p.score).length) was = p.score;
  }
  const last = gains[gains.length - 1];
  if (!last) return null;
  let points = 0;
  for (let i = gains.length - 1; i >= 0 && gains[i].team === last.team; i--) points += gains[i].points;
  const side = sides.find((s) => s.id === last.team);
  return side && points >= 6 ? { side, points, against: 0 } : null;
}

const recentShots = (plays: Play[], n: number) => {
  const out: { team: string; shot: ShotAt; id: string }[] = [];
  for (let i = plays.length - 1; i >= 0 && out.length < n; i--) {
    const s = plays[i].spot;
    if (s && (s.sport === "basketball" || s.sport === "hockey") && s.shot && plays[i].team) out.push({ team: plays[i].team!, shot: s.shot, id: plays[i].id });
  }
  return out;
};

function ShotDot({ left, top, made, color, id }: { left: number; top: number; made: boolean; color: string; id: string }) {
  return (
    <i
      data-shot={id}
      data-made={made || undefined}
      className="absolute -ml-[5px] -mt-[5px] size-[10px] rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,.55)] motion-safe:animate-[chat-pop_.3s_ease-out]"
      style={{ left: `${left}%`, top: `${top}%`, background: made ? color : "transparent", border: made ? "none" : `2px solid ${color}` }}
    />
  );
}

function Court({ sides, plays, ball }: { sides: Side[]; plays: Play[]; ball: string | null }) {
  const [away, home] = sides;
  const has = sides.find((s) => s.id === ball) ?? null;
  const run = runOf(plays, sides);
  const shots = recentShots(plays, 8);
  const [awayInk, homeInk] = markColours(away, home);
  // Each side's shots at the basket under its mark: the away side's at the left, the home side's at the right (ESPN's y is feet
  // out from the baseline, x across the court's 50).
  const place = (team: string, s: ShotAt) => {
    const out = (Math.max(0, s.y) + 2) / 94;
    return { left: (team === home.id ? 1 - out : out) * 100, top: Math.min(92, Math.max(8, (s.x / 50) * 100)) };
  };
  const line = "absolute border-[1.5px] border-white/25";
  return (
    <section data-sport-strip="basketball" aria-label={has ? `${has.short} ball` : "The court"} className="mx-4 mt-2">
      <div className="flex min-h-7 items-center justify-between gap-2 text-[13.5px]">
        <span className="flex min-w-0 items-center gap-1.5">
          {has ? (
            <>
              <TeamMark abbr={has.abbr} color={has.color} alt={has.alt} size="xs" />
              <b data-sport-ball={has.abbr ?? has.id} className="type-caption text-[17px] leading-none">
                {has.abbr ?? has.short} ball
              </b>
            </>
          ) : (
            <b className="type-caption text-[17px] leading-none text-muted-foreground">Loose ball</b>
          )}
        </span>
        {run && (
          <span data-sport-run className="flex-none text-muted-foreground">
            <b className="text-foreground">{run.side.abbr ?? run.side.short}</b> on {/^(8|11|18)$|^8\d$/.test(String(run.points)) ? "an" : "a"} {run.points}–0 run
          </span>
        )}
      </div>
      <div className="relative mt-1.5 h-[46px] overflow-hidden rounded-[4px] bg-[#2a2219]">
        <span aria-hidden className={`${line} left-0 top-[13px] h-5 w-[12%] border-l-0`} />
        <span aria-hidden className={`${line} right-0 top-[13px] h-5 w-[12%] border-r-0`} />
        <span aria-hidden className={`${line} -left-[10%] -top-[6px] h-[58px] w-[26%] rounded-[50%] border-white/20`} />
        <span aria-hidden className={`${line} -right-[10%] -top-[6px] h-[58px] w-[26%] rounded-[50%] border-white/20`} />
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-[1.5px] bg-white/30" />
        <span aria-hidden className={`${line} left-1/2 top-[11px] size-6 -translate-x-1/2 rounded-full border-white/30`} />
        <span aria-hidden className="absolute left-[1.6%] top-[20px] size-1.5 rounded-full border-[1.5px] border-[#ff8a3d]" />
        <span aria-hidden className="absolute right-[1.6%] top-[20px] size-1.5 rounded-full border-[1.5px] border-[#ff8a3d]" />
        {has && <span aria-hidden className={`absolute top-[15px] text-[12px] leading-none text-white ${has.id === home.id ? "left-[54%]" : "right-[54%]"}`}>{has.id === home.id ? "▶" : "◀"}</span>}
        {shots.map(({ team, shot, id }) => {
          const at = place(team, shot);
          return <ShotDot key={id} id={id} left={at.left} top={at.top} made={shot.made} color={team === away.id ? awayInk : homeInk} />;
        })}
      </div>
    </section>
  );
}

/* ---- Hockey: a power play, shots on goal, the recent shots at each net ---- */

function Rink({ sides, plays, lines, people }: { sides: Side[]; plays: Play[]; lines: Record<string, Stats>; people: Record<string, Person> }) {
  const [away, home] = sides;
  // The side on a power play as the last play that said its strength has it.
  let pp: string | null = null;
  for (let i = plays.length - 1; i >= 0; i--) {
    const s = plays[i].spot;
    if (s?.sport === "hockey" && s.powerPlay !== undefined) {
      pp = s.powerPlay;
      break;
    }
  }
  const on = sides.find((s) => s.id === pp) ?? null;
  const sog: Record<string, number> = {};
  for (const [id, s] of Object.entries(lines)) {
    const team = people[id]?.team;
    if (team) sog[team] = (sog[team] ?? 0) + (s.SOG ?? 0);
  }
  const shots = recentShots(plays, 8);
  const [awayInk, homeInk] = markColours(away, home);
  // Each side's shots at the net beside its mark (ESPN's x runs the rink's length, ends swapping each period).
  const place = (team: string, s: ShotAt) => ({ left: 50 + (team === home.id ? 1 : -1) * (Math.min(100, Math.abs(s.x)) / 100) * 47, top: Math.min(90, Math.max(10, ((s.y + 42.5) / 85) * 100)) });
  return (
    <section data-sport-strip="hockey" aria-label={on ? `${on.short} power play` : "Even strength"} className="mx-4 mt-2">
      <div className="flex min-h-7 items-center justify-between gap-2 text-[13.5px]">
        {on ? (
          <span data-sport-power-play={on.abbr ?? on.id} className="type-caption flex h-6 items-center rounded-[4px] px-2 text-row leading-none text-white" style={{ background: hex(on) }}>
            {on.abbr ?? on.short} power play
          </span>
        ) : (
          <span className="text-muted-foreground">Even strength</span>
        )}
        <span data-sport-shots className="flex-none text-muted-foreground">
          Shots{" "}
          <b className="type-num text-foreground tabular-nums">
            {sog[away.id] ?? 0}–{sog[home.id] ?? 0}
          </b>
        </span>
      </div>
      <div className="relative mt-1.5 h-[46px] overflow-hidden rounded-[23px] bg-[#1c2731]">
        <span aria-hidden className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#c8102e]" />
        <span aria-hidden className="absolute inset-y-0 left-[33.5%] w-[3px] bg-[#2f5fb3]" />
        <span aria-hidden className="absolute inset-y-0 right-[33.5%] w-[3px] bg-[#2f5fb3]" />
        <span aria-hidden className="absolute inset-y-0 left-[6%] w-[1.5px] bg-[#c8102e]/70" />
        <span aria-hidden className="absolute inset-y-0 right-[6%] w-[1.5px] bg-[#c8102e]/70" />
        <span aria-hidden className="absolute left-[6.3%] top-4 h-3.5 w-[9px] rounded-r-full bg-[#2f5fb3]/60" />
        <span aria-hidden className="absolute right-[6.3%] top-4 h-3.5 w-[9px] rounded-l-full bg-[#2f5fb3]/60" />
        <span aria-hidden className="absolute left-1/2 top-[14px] size-[18px] -translate-x-1/2 rounded-full border-[1.5px] border-[#2f5fb3]/80" />
        {shots.map(({ team, shot, id }) => {
          const at = place(team, shot);
          return <ShotDot key={id} id={id} left={at.left} top={at.top} made={shot.made} color={team === away.id ? awayInk : homeInk} />;
        })}
      </div>
    </section>
  );
}
