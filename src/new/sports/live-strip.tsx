"use client";

import { Flag as FlagIcon } from "lucide-react";
import type { Play, ShotAt, Spot, Stats } from "@/lib/sports/sport";
import { TeamMark, teamBg, teamInk } from "./parts";

// The live view's strip under the score (the user, 2026-11-29: "Love the field view. Let's add something like that for all major
// sports"; the story: .impeccable/mocks/live-split/index.html): where the game stands at your moment, from the plays you've
// reached (each play's Spot, set by its sport's reader), never past it. Football's field, baseball's diamond, basketball's court
// and hockey's rink, each one height so the split doesn't move between sports. A sport without a Spot draws nothing.

/** A side as the live view draws it: its name, code and colour (away first, as the score bar has them). */
export type Side = { id: string; name: string; short: string; abbr: string | null; color: string | null; home: boolean };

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

/** The strip for the plays you've reached; null when their sport has none (or nothing's happened yet). */
export function SpotStrip({ sides, plays, lines, people }: { sides: Side[]; plays: Play[]; lines: Record<string, Stats>; people: Record<string, Person> }) {
  let spot: Spot | undefined;
  for (let i = plays.length - 1; i >= 0 && !spot; i--) if (!plays[i].final) spot = plays[i].spot;
  if (!spot || sides.length !== 2) return null;
  if (spot.sport === "football") return <Field spot={spot} sides={sides} people={people} />;
  if (spot.sport === "baseball") return <Diamond spot={spot} lines={lines} people={people} />;
  if (spot.sport === "basketball") return <Court sides={sides} plays={plays} ball={spot.ball} />;
  return <Rink sides={sides} plays={plays} lines={lines} people={people} />;
}

/** A line or mark at a place across the strip (0-100 %), moved by transform so it slides. */
function At({ pct, children }: { pct: number; children: React.ReactNode }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 transition-transform duration-500 ease-out motion-reduce:transition-none" style={{ transform: `translateX(${pct}%)` }}>
      {children}
    </span>
  );
}

/* ---- Football: who has the ball, the down and distance, the line of scrimmage, the line to gain and the drive; a flag ---- */

/** A foul's name as the header can hold it: a long one's side shortened, as TV's graphics do ("Def. Pass Interference"). */
const foulWords = (foul: string) => (foul.length > 18 ? foul.replace(/^Defensive /, "Def. ").replace(/^Offensive /, "Off. ") : foul);
/** The play-by-play's "Y.Diaby" as "Y. Diaby". */
const spaced = (name: string) => name.replace(/^([A-Z][a-z]{0,2})\.(?=\S)/, "$1. ");

function Field({ spot, sides, people }: { spot: Extract<Spot, { sport: "football" }>; sides: Side[]; people: Record<string, Person> }) {
  const [away, home] = sides;
  const off = sides.find((s) => s.id === spot.ball) ?? null;
  const yl = spot.yardLine;
  if (!off || yl == null) return null;
  const homeBall = off.id === home.id;
  // The home side defends the right end zone (it's on the right of the score bar), so it attacks to the left.
  const toGo = homeBall ? 100 - yl : yl;
  const pct = (y: number) => ((10 + (100 - y)) / 120) * 100;
  const spotWords = (y: number) => (y === 50 ? "the 50" : `${(y < 50 ? home : away).abbr ?? ""} ${y < 50 ? y : 100 - y}`);
  const where = spotWords(yl);
  const goal = spot.down != null && spot.distance != null && spot.distance >= toGo;
  const gain = spot.down && spot.distance && !goal ? (homeBall ? yl + spot.distance : yl - spot.distance) : null;
  const drive = spot.driveFrom != null && spot.drivePlays > 0 ? (homeBall ? yl - spot.driveFrom : spot.driveFrom - yl) : null;
  const red = toGo <= 20;
  // A flag on the play you've reached (the user, 2026-11-30: "show who got the penalty and the yards"): in the drive line's
  // place, the foul, then who and the yards, the flagged side's mark at the end; on the field, the flag where the yards were
  // walked off from and those yards hatched to the new line. Until the next snap.
  const flag = spot.flag ?? null;
  const by = flag ? (sides.find((s) => s.id === flag.team) ?? null) : null;
  const walked = flag?.call === "accepted" && flag.from != null && flag.from !== yl ? flag.from : null;
  const who = flag?.name ? spaced(flag.name) : (by?.short ?? null);
  const detail = !flag
    ? null
    : flag.call === "offsetting"
      ? "Down replayed"
      : [who, flag.call === "declined" ? "Declined" : flag.yards != null ? `${flag.yards} yds` : null].filter(Boolean).join(" · ");
  const flagSays = flag
    ? `. Flag: ${flag.call === "offsetting" ? "offsetting fouls" : `${flag.foul} on ${flag.name ? `${(flag.person && people[flag.person]?.name) || spaced(flag.name)}${by ? `, ${by.name}` : ""}` : `the ${by?.name ?? "team"}`}, ${flag.call === "declined" ? "declined" : flag.yards != null ? `${flag.yards} yards` : "accepted"}${walked != null ? ` from ${spotWords(walked)}` : ""}`}`
    : "";
  // The direction arrow gives way to the walked-off yards when they're on its side of the line.
  const yardsAhead = walked != null && (homeBall ? pct(walked) < pct(yl) : pct(walked) > pct(yl));
  const flagKey = flag ? `${flag.team}|${flag.name}|${flag.foul}|${flag.from}|${yl}` : "";
  return (
    <section data-sport-strip="football" aria-label={`${off.short} ball, ${spot.down ? `${ordinal(spot.down)} and ${goal ? "goal" : spot.distance}` : ""} at ${where}${flagSays}`} className="mx-4 mt-2">
      <div className="flex min-h-7 items-center justify-between gap-2 text-[13.5px]">
        <span className="flex min-w-0 items-center gap-1.5">
          <TeamMark abbr={off.abbr} color={off.color} size="xs" />
          {spot.down ? (
            <b data-sport-down className="type-caption flex-none text-[17px] leading-none">
              {ordinal(spot.down)} &amp; {goal ? "Goal" : spot.distance}
            </b>
          ) : (
            <b className="type-caption flex-none text-[17px] leading-none">{off.abbr ?? off.short} ball</b>
          )}
          {/* Where the ball is gives the flag its room (the field shows the spot; the label still says it). */}
          {!flag && <span className="truncate text-muted-foreground">at {where}</span>}
        </span>
        {flag ? (
          <span key={flagKey} data-sport-flag={flag.call} className="flag-in min-w-0 text-right">
            {/* The foul, a long one a step smaller so it holds the line ("Ineligible Downfield Pass" at 390). */}
            <b
              data-sport-foul
              className={`type-caption flex items-center justify-end gap-1 leading-none ${foulWords(flag.foul).length > 21 ? "text-[12.5px]" : "text-[14px]"} ${flag.call === "accepted" ? "" : "text-muted-foreground"}`}
            >
              <FlagIcon aria-hidden className="size-3 flex-none fill-current text-chyron-line" strokeWidth={2.5} />
              <span className="truncate">{flag.call === "offsetting" ? "Offsetting fouls" : foulWords(flag.foul)}</span>
            </b>
            {/* Who: the flagged side's tag, then the player, then the yards. */}
            <span data-sport-flag-who className="mt-[3px] flex items-center justify-end gap-1.5 text-[12.5px] leading-none text-muted-foreground">
              {by && flag.call !== "offsetting" && (
                <span
                  aria-hidden
                  className="type-caption flex-none rounded-[2px] py-[2px] pl-[5px] pr-[7px] text-[10.5px] leading-none tracking-[0.02em] [clip-path:polygon(0_0,100%_0,100%_60%,80%_100%,0_100%)]"
                  style={{ background: teamBg(by.color), color: teamInk(by.color) }}
                >
                  {by.abbr}
                </span>
              )}
              <span className="truncate">{detail}</span>
            </span>
          </span>
        ) : (
          drive != null && (
            <span data-sport-drive className="flex-none text-muted-foreground">
              Drive · {spot.drivePlays} {spot.drivePlays === 1 ? "play" : "plays"}, {drive} yds
            </span>
          )
        )}
      </div>
      <div className={`relative mt-1.5 h-[46px] overflow-hidden rounded-[6px] transition-colors duration-500 ${red ? "bg-[#3a1f22]" : "bg-[#1d2a22]"}`}>
        {/* The end zones, each under its side in the score bar. */}
        <span className="absolute inset-y-0 left-0 grid w-[8.33%] place-items-center" style={{ background: hex(away) }}>
          <b className="type-caption rotate-180 text-[9px] tracking-[.1em] text-white [writing-mode:vertical-rl]">{away.abbr}</b>
        </span>
        <span className="absolute inset-y-0 right-0 grid w-[8.33%] place-items-center" style={{ background: hex(home) }}>
          <b className="type-caption text-[9px] tracking-[.1em] text-white [writing-mode:vertical-rl]">{home.abbr}</b>
        </span>
        {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((y) => (
          <span key={y} aria-hidden className={`absolute inset-y-0 w-px ${y === 50 ? "bg-white/30" : "bg-white/[.13]"}`} style={{ left: `${pct(y)}%` }} />
        ))}
        {[20, 40, 60, 80].filter((y) => Math.abs(y - yl) > 4 && (gain == null || Math.abs(y - gain) > 4)).map((y) => (
          <span key={y} aria-hidden className="absolute bottom-0.5 -translate-x-1/2 text-[9px] font-bold text-white/40" style={{ left: `${pct(y)}%` }}>
            {Math.min(y, 100 - y)}
          </span>
        ))}
        {drive != null && drive > 0 && (
          <span
            aria-hidden
            className="absolute top-[19px] h-2 rounded-[3px] opacity-60 transition-all duration-500 motion-reduce:transition-none"
            style={{ left: `${Math.min(pct(yl), pct(spot.driveFrom!))}%`, width: `${Math.abs(pct(yl) - pct(spot.driveFrom!))}%`, background: hex(off) }}
          />
        )}
        {walked != null && (
          <span
            key={`yards-${flagKey}`}
            aria-hidden
            data-sport-flag-yards
            className="flag-yards absolute top-[17px] h-3 rounded-[2px] shadow-[inset_0_0_0_1px_var(--chyron)]"
            style={{
              left: `${Math.min(pct(yl), pct(walked))}%`,
              width: `${Math.abs(pct(yl) - pct(walked))}%`,
              backgroundImage: "repeating-linear-gradient(135deg, var(--chyron) 0 1.5px, transparent 1.5px 4.5px)",
            }}
          />
        )}
        {gain != null && gain > 0 && gain < 100 && (
          <At pct={pct(gain)}>
            <i data-sport-gain className="absolute inset-y-0 left-0 -ml-[1.5px] w-[3px] bg-chyron" />
          </At>
        )}
        <At pct={pct(yl)}>
          <i data-sport-los className="absolute inset-y-0 left-0 -ml-px w-[2px] bg-white" />
          {!yardsAhead && <i className={`absolute top-[15px] text-[12px] not-italic leading-none text-white ${homeBall ? "-left-[13px]" : "left-[4px]"}`}>{homeBall ? "◀" : "▶"}</i>}
        </At>
        {walked != null && (
          <At pct={pct(walked)}>
            <FlagIcon key={`flag-${flagKey}`} data-sport-flag-spot className="flag-drop absolute left-0 top-[2px] -ml-[2px] size-[13px] fill-chyron text-chyron" strokeWidth={2.5} />
          </At>
        )}
      </div>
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
        <b data-sport-count className="type-num block text-[28px] leading-none tabular-nums">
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
      <div className="min-w-0 text-right text-[13px] leading-[1.45]">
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
              <TeamMark abbr={has.abbr} color={has.color} size="xs" />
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
            <b className="text-foreground">{run.side.abbr ?? run.side.short}</b> on a {run.points}–0 run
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
          <span data-sport-power-play={on.abbr ?? on.id} className="type-caption flex h-6 items-center rounded-[4px] px-2 text-[15px] leading-none text-white" style={{ background: hex(on) }}>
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
