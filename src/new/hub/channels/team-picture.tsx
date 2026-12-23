"use client";

// A sport's picture (docs/design-round/hub-channels.md): the two teams' colours meeting on the house's slant, each one's mark as large as a
// show's face; a league's own photo; and the same small, for the row. A mark is only ever the couch's own picture for the team, or our
// letters (docs/PLAN-team-logos.md): never a league's logo.
import { useState, type CSSProperties } from "react";
import { shortState, versusLines, type LeagueChannel, type Match, type SportChannel, type TeamChannel } from "@/lib/hub/sports";
import { teamBg, teamInk } from "@/lib/sports/team-badge";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { useTeamPicture } from "../../ui/team-pictures";
import { colourField } from "../../sports/team-field";

interface Mark {
  abbr: string;
  color: string | null;
  key: string;
}

/** The couch's picture is a finished square on the team's own colour: its edges melt into a field of that same colour. */
const MELT = "radial-gradient(closest-side, #000 74%, transparent 99%)";

/** A team's mark, at any size: the couch's picture of it, else its letters. */
export function TeamMarkAt({ t, size, plain = false, className = "", style }: { t: Mark; size: number; /** As the square it is, where nothing's behind it. */ plain?: boolean; className?: string; style?: CSSProperties }) {
  const picture = useTeamPicture(t.key);
  if (picture)
    // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture, a finished square
    return <img src={picture} alt="" draggable={false} data-team-mark="picture" className={`pointer-events-none max-w-none flex-none select-none object-cover ${plain ? "rounded-[3px]" : ""} ${className}`} style={{ width: size, height: size, ...(plain ? {} : { maskImage: MELT, WebkitMaskImage: MELT }), ...style }} />;
  return (
    <span data-team-mark="letters" className={`type-title pointer-events-none grid flex-none select-none place-items-center leading-none ${plain ? "rounded-[2px]" : ""} ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * (t.abbr.length > 3 ? 0.36 : t.abbr.length > 2 ? 0.46 : 0.58)), color: teamInk(t.color), ...(plain ? { background: teamBg(t.color) } : {}), ...style }}>
      {t.abbr}
    </span>
  );
}

/** A team's colour round its mark (`at`: where that is; `size`: how large), lifted toward the edges of its half. */
const ground = (t: Mark, at: string, size: number, angle: number) => `radial-gradient(circle at ${at}, ${teamBg(t.color)} ${Math.round(size * 0.38)}px, transparent ${Math.round(size * 0.92)}px), linear-gradient(${angle}deg, ${colourField(teamBg(t.color), "lit")}, ${colourField(teamBg(t.color), "rest")} 85%)`;

/** The two of them, each mark at its outer edge, part of it off the phone. On a short phone they're smaller and higher: the time or the score
 *  stands under them, never on them. While its game's on its way, my team's own colour alone; the two come in over it. */
export function Fields({ c, short }: { c: TeamChannel; short: boolean }) {
  const [late] = useState(!c.match);
  const { away, home } = c.match ?? { away: c.team, home: c.team };
  // Between the name, one line or two, and the number.
  const two = !!c.match && versusLines(c.match).length > 1;
  const [size, y, off] = short ? [150, 180, 12] : two ? [200, 280, 14] : [238, 266, 32];
  const x = size / 2 - off;
  // (Under a phone's notch the picture starts higher, and they don't.)
  const down = (n: number) => `calc(${n}px + env(safe-area-inset-top, 0px))`;
  const mark = { top: down(y - size / 2) };
  // A short phone's two lines leave them no room: small, past the time, till a score wants the place.
  const small = short && two;
  return (
    <span aria-hidden className="absolute inset-0 block overflow-hidden" style={late ? { background: ground(c.team, `50% ${down(y)}`, size, 110) } : undefined}>
      {c.match && (
        <span className={`absolute inset-0 block ${late ? "ch-fade" : ""}`}>
          <span className="absolute inset-0 overflow-hidden" style={{ background: ground(away, `${x}px ${down(y)}`, size, 110) }}>
            {!small && <TeamMarkAt t={away} size={size} className="absolute" style={{ ...mark, left: -off }} />}
          </span>
          <span className="absolute inset-y-0 left-[43%] right-0 overflow-hidden [clip-path:polygon(56px_0,100%_0,100%_100%,0_100%)]" style={{ background: ground(home, `calc(100% - ${x}px) ${down(y)}`, size, 250) }}>
            {!small && <TeamMarkAt t={home} size={size} className="absolute" style={{ ...mark, right: -off }} />}
          </span>
          {small && !c.match.told && (
            <span className="absolute right-3 flex gap-1.5" style={{ top: down(204) }}>
              <TeamMarkAt t={away} size={46} plain />
              <TeamMarkAt t={home} size={46} plain />
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/** Where a league's bands sit: how far down, how tall, how many. */
const BANDS = (short: boolean) => (short ? { top: 172, h: 46, most: 2 } : { top: 186, h: 84, most: 3 });
const bandAt = (k: number, short: boolean): CSSProperties => ((b) => ({ top: `calc(${b.top + k * (b.h + 6)}px + env(safe-area-inset-top, 0px))`, height: b.h }))(BANDS(short));
/** A league's picture: its next games, or the ones on now, a band each, the two teams' colours meeting on it. */
export function Bands({ c, short }: { c: LeagueChannel; short: boolean }) {
  if (!c.games.length) return <LeaguePhoto c={c} />;
  const { h, most } = BANDS(short);
  const side = (t: Match["home"], end: string) => (
    <span className={`relative flex min-w-0 flex-1 items-center gap-1.5 ${end}`} style={{ color: teamInk(t.color) }}>
      <TeamMarkAt t={t} size={h - (short ? 6 : 14)} />
      {/* Its score under its letters, where there's the height. */}
      <span className={`flex items-center leading-none ${short ? `gap-1.5 ${end}` : "flex-col gap-1"}`}>
        <b className={`type-caption ${short ? "text-row" : "text-num"}`}>{t.abbr}</b>
        {t.score != null && <span className={`type-score ${short ? "text-row" : "text-num"}`}>{t.score}</span>}
      </span>
    </span>
  );
  return (
    <span aria-hidden className="absolute inset-0 block overflow-hidden bg-[#0a0d13]">
      {/* The first one's colours stand behind the name. */}
      <Half m={c.games[0]} />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,8,12,.42),rgba(6,8,12,.62)_30%,rgba(6,8,12,.94)_64%)]" />
      {c.games.slice(0, most).map((m, k) => (
        <span key={m.id} className="absolute inset-x-0 flex items-center gap-2 overflow-hidden px-4" style={bandAt(k, short)}>
          <Half m={m} />
          {side(m.away, "")}
          <b className="relative flex-none rounded-[3px] bg-[rgba(6,8,12,.62)] px-2 py-1 text-body-small font-bold text-white">{shortState(m)}</b>
          {side(m.home, "flex-row-reverse")}
        </span>
      ))}
    </span>
  );
}
/** Each band is its game's way in. */
export function BandLinks({ c, short }: { c: LeagueChannel; short: boolean }) {
  return c.games.slice(0, BANDS(short).most).map((m, k) => (
    <NavLink key={m.id} href={paths.matchup(m.league, m.id)} data-band={m.id} aria-label={`${m.away.name}${m.away.score != null ? ` ${m.away.score}` : ""} at ${m.home.name}${m.home.score != null ? ` ${m.home.score}` : ""}, ${shortState(m)}`} className="nd-press absolute inset-x-0" style={bandAt(k, short)} />
  ));
}
const Half = ({ m }: { m: Match }) => (
  <>
    <span className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${teamBg(m.away.color)} 26%, ${colourField(teamBg(m.away.color), "lit")} 60%)` }} />
    <span className="absolute inset-y-0 left-[42%] right-0 [clip-path:polygon(24px_0,100%_0,100%_100%,0_100%)]" style={{ background: `linear-gradient(270deg, ${teamBg(m.home.color)} 45%, ${colourField(teamBg(m.home.color), "lit")})` }} />
  </>
);

/** What a sport throws down the page: its teams' colours, one each side; a league's photo's. */
export function SportLight({ c }: { c: SportChannel }) {
  const m = c.kind === "team" ? (c.match ?? { away: c.team, home: c.team }) : c.games[0];
  if (!m) return <LeaguePhoto c={c as LeagueChannel} className="opacity-60 blur-[34px] brightness-[1.15] saturate-[1.5]" />;
  const [a, h] = [m.away, m.home].map((t) => colourField(teamBg(t.color), "lit"));
  return <span className="absolute inset-0 block opacity-70" style={{ background: `radial-gradient(120% 70% at 20% 30%, ${a}, transparent 70%), radial-gradient(120% 70% at 90% 40%, ${h}, transparent 70%)` }} />;
}

export function LeaguePhoto({ c, className = "" }: { c: LeagueChannel; className?: string }) {
  if (!c.art) return <span className={`absolute inset-0 block ${className}`} style={{ background: `linear-gradient(155deg, ${colourField("#5089c9", "lit")}, ${colourField("#5089c9", "rest")} 78%)` }} />;
  // eslint-disable-next-line @next/next/no-img-element -- the league's photo, the app's own or one of ours
  return <img src={c.art.src} alt="" draggable={false} decoding="async" className={`absolute inset-0 size-full object-cover ${className}`} style={{ objectPosition: c.art.position }} />;
}

const OWN: Record<string, string> = { "football/nfl": "#5089c9", "basketball/nba": "#e0703f", "hockey/nhl": "#35a596", "baseball/mlb": "#d1567f" };
const HUES = ["#a76bb0", "#5089c9", "#e0703f", "#35a596", "#d1567f"];
const leagueHue = (league: string) => OWN[league] ?? HUES[[...league].reduce((t, x) => t + x.charCodeAt(0), 0) % HUES.length];

/** Its poster in the row. */
export function SportPoster({ c, dim }: { c: SportChannel; dim: number }) {
  return (
    <>
      {c.kind === "team" ? (
        <span className="grid size-full place-items-center overflow-hidden" style={{ background: `radial-gradient(circle at 50% 50%, ${teamBg(c.team.color)} 26px, transparent 62px), linear-gradient(160deg, ${colourField(teamBg(c.team.color), "lit")}, ${colourField(teamBg(c.team.color), "rest")})` }}>
          <TeamMarkAt t={c.team} size={66} />
        </span>
      ) : (
        <span className="relative grid size-full place-items-center overflow-hidden">
          {/* The same colour every night: its games change, its poster doesn't. */}
          <span className="absolute inset-0" style={{ background: `linear-gradient(155deg, ${colourField(leagueHue(c.league), "lit")}, ${colourField(leagueHue(c.league), "rest")} 82%)` }} />
          <span className="type-title relative px-1 text-center leading-[.9] text-white" style={{ fontSize: Math.min(30, Math.floor(62 / (Math.max(...c.name.split(" ").map((w) => w.length)) * 0.5))) }}>
            {c.name}
          </span>
        </span>
      )}
      <span aria-hidden className="ch-t absolute inset-0 bg-[#0a0d13]" style={{ opacity: dim, transition: "opacity .3s ease" }} />
    </>
  );
}
