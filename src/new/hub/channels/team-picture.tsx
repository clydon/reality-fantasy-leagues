"use client";

// A sport's picture (docs/design-round/hub-channels.md): the two teams' colours meeting on the house's slant, each one's mark as large as a
// show's face; a league's own photo; and the same small, for the row. A mark is only ever the couch's own picture for the team, or our
// letters (docs/PLAN-team-logos.md): never a league's logo.
import { useState, type CSSProperties } from "react";
import { shortState, type LeagueChannel, type Match, type Said, type SportChannel, type TeamChannel } from "@/lib/hub/sports";
import { teamBg, teamInk } from "@/lib/sports/team-badge";
import { facing, fieldOf, standing, teamLook } from "@/lib/team-look/colours";
import { sportOf } from "@/lib/team-look/draw";
import { LettersIn, SportMark } from "@/lib/team-look/view";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { useTeamPicture } from "../../ui/team-pictures";
import { OLD, STEP } from "../../sports/catching-up";
import { colourField } from "../../sports/team-field";
import { phoneSize } from "./parts";
import { bandName, bandsIn, marksIn, underDoor } from "./shares";

interface Mark {
  abbr: string;
  color: string | null;
  alt?: string | null;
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
  const kit = teamLook(t);
  // On its own square, or straight on the colour it's lying on. (Home's large ones hang off the phone's edge, as a picture's do: letters keep clear of it, whole.)
  return (
    <span data-team-mark="letters" className={`pointer-events-none grid flex-none select-none place-items-center ${plain ? "rounded-[3px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.2)]" : ""} ${className}`} style={{ width: size, height: size, ...(plain ? { background: fieldOf(kit) } : {}), ...style }}>
      <LettersIn abbr={t.abbr} color={t.color} alt={t.alt} small={size < 56} className={size < 24 ? "h-[60%] w-[94%]" : size > 120 ? "h-[36%] w-[64%]" : "h-[46%] w-[84%]"} />
    </span>
  );
}

/** A team's colour round its mark (`at`: where that is; `size`: how large), lifted toward the edges of its half. */
const ground = (t: Mark, at: string, size: number, angle: number) => `radial-gradient(circle at ${at}, ${teamBg(t.color)} ${Math.round(size * 0.38)}px, transparent ${Math.round(size * 0.92)}px), linear-gradient(${angle}deg, ${colourField(teamBg(t.color), "lit")}, ${colourField(teamBg(t.color), "rest")} 85%)`;

/** The two of them, each mark at its outer edge, part of it off the phone, between the button and the number. Where that leaves them no size they're small, on the
 *  button's own line. */
export function Fields({ c }: { c: TeamChannel }) {
  const [late] = useState(!c.match);
  const own = standing(c.team);
  const [away, home] = c.match ? facing(c.match.away, c.match.home) : [own, own];
  const sport = sportOf(c.match?.league ?? c.league);
  const room = underDoor(c, phoneSize());
  const marks = marksIn(room);
  const { size, y } = marks ?? { size: 150, y: room.door };
  const off = Math.round(size * 0.13);
  const x = size / 2 - off;
  // (Under a phone's notch the picture starts higher, and they don't.)
  const down = (n: number) => `calc(${Math.round(n)}px + env(safe-area-inset-top, 0px))`;
  const mark = { top: down(y - size / 2) };
  return (
    <span aria-hidden className="absolute inset-0 block overflow-hidden" style={late ? { background: ground(own, `50% ${down(y)}`, size, 110) } : undefined}>
      {c.match && (
        <span className={`absolute inset-0 block ${late ? "ch-fade" : ""}`}>
          <span className="absolute inset-0 overflow-hidden" style={{ background: ground(away, `${x}px ${down(y)}`, size, 110) }}>
            {marks && <TeamMarkAt t={away} size={size} className="absolute" style={{ ...mark, left: -off }} />}
          </span>
          <span className="absolute inset-y-0 left-[43%] right-0 overflow-hidden [clip-path:polygon(56px_0,100%_0,100%_100%,0_100%)]" style={{ background: ground(home, `calc(100% - ${x}px) ${down(y)}`, size, 250) }}>
            {marks && <TeamMarkAt t={home} size={size} className="absolute" style={{ ...mark, right: -off }} />}
          </span>
          {marks && sport && <SportMark sport={sport} size={Math.round(size * 0.3)} ring className="absolute" style={{ left: "calc(43% + 28px)", top: down(y), translate: "-50% -50%" }} />}
          {!marks && (
            <span className="absolute right-4 flex items-center gap-2" style={{ top: down(room.door - 21) }}>
              <TeamMarkAt t={away} size={46} />
              {sport && <SportMark sport={sport} size={26} ring />}
              <TeamMarkAt t={home} size={46} />
            </span>
          )}
        </span>
      )}
    </span>
  );
}

/** Where a league's bands sit, under its button. */
function bandsOf(c: LeagueChannel) {
  const { n, h, top } = bandsIn(underDoor(c, phoneSize()));
  return { most: n, h, at: (k: number): CSSProperties => ({ top: `calc(${Math.round(top(k))}px + env(safe-area-inset-top, 0px))`, height: h }) };
}
/** One team on a band: the couch's picture of it, and its letters. With none (nobody's put one up, or whoever's looking is on no couch) the mark would be those
 *  same letters, so it's the team's name instead, once. Its score under that, where there's the height. */
function BandSide({ t, h, home, yours, old = false }: { /** Its score's too old to be read as now. */ old?: boolean; t: Match["home"]; h: number; home?: boolean; /** The side I've said, on a week's picks: it's lit, and the other stands back. */ yours?: string | null }) {
  const low = h < 72;
  const picture = useTeamPicture(t.key);
  const end = home ? "flex-row-reverse" : "";
  return (
    <span data-yours={yours === t.id || undefined} className={`relative flex min-w-0 flex-1 items-center gap-1.5 ${end} ${yours && yours !== t.id ? "opacity-45" : ""}`} style={{ color: teamInk(t.color) }}>
      {picture && <TeamMarkAt t={t} size={h - (low ? 6 : 14)} />}
      <span className={`flex leading-none ${low ? `items-center gap-1.5 ${end}` : `flex-col gap-1 ${picture ? "items-center" : home ? "items-end" : "items-start"}`}`}>
        {picture ? (
          <b className={`type-caption ${low ? "text-row" : "text-num"}`}>{t.abbr}</b>
        ) : (
          <b data-team-name className="type-caption whitespace-nowrap" style={{ fontSize: bandName(t.name, phoneSize(), low && t.score != null ? 28 : 0) }}>
            {t.name}
          </b>
        )}
        {t.score != null && <span className={`type-score ${STEP} ${old ? OLD : ""} ${low ? "text-row" : "text-num"}`}>{t.score}</span>}
      </span>
    </span>
  );
}
/** A league's picture: its next games, or the ones on now, a band each, the two teams' colours meeting on it. */
export function Bands({ c }: { c: LeagueChannel }) {
  if (!c.games.length) return <LeaguePhoto c={c} />;
  const { most, h, at } = bandsOf(c);
  const faced = c.games.map((m) => ((x) => ({ ...m, away: x[0], home: x[1] }))(facing(m.away, m.home)));
  return (
    <span aria-hidden className="absolute inset-0 block overflow-hidden bg-[#0a0d13]">
      {/* The first one's colours stand behind the name. */}
      <Half m={faced[0]} />
      <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,8,12,.42),rgba(6,8,12,.62)_30%,rgba(6,8,12,.94)_64%)]" />
      {faced.slice(0, most).map((m, k) => (
        <span key={m.id} className="absolute inset-x-0 flex items-center gap-2 overflow-hidden px-4" style={at(k)}>
          <Half m={m} />
          {m.yours && <span className={`absolute top-0 h-[3px] w-1/2 bg-white ${m.yours === m.away.id ? "left-0" : "right-0"}`} />}
          <BandSide t={m.away} h={h} yours={m.yours} old={m.old} />
          <b className="relative flex-none rounded-[3px] bg-[rgba(6,8,12,.62)] px-2 py-1 text-body-small font-bold text-white">{shortState(m)}</b>
          <BandSide t={m.home} h={h} yours={m.yours} old={m.old} home />
        </span>
      ))}
    </span>
  );
}
/** Each band is its game's way in. */
export function BandLinks({ c }: { c: LeagueChannel }) {
  const { most, at } = bandsOf(c);
  return c.games.slice(0, most).map((m, k) => (
    <NavLink key={m.id} href={paths.matchup(m.league, m.id)} data-band={m.id} aria-label={`${m.away.name}${m.away.score != null ? ` ${m.away.score}` : ""} at ${m.home.name}${m.home.score != null ? ` ${m.home.score}` : ""}, ${shortState(m)}`} className="nd-press absolute inset-x-0" style={at(k)} />
  ));
}
const Half = ({ m: { away, home } }: { m: Pick<Said, "away" | "home"> }) => (
  <>
    <span className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${teamBg(away.color)} 26%, ${colourField(teamBg(away.color), "lit")} 60%)` }} />
    <span className="absolute inset-y-0 left-[42%] right-0 [clip-path:polygon(24px_0,100%_0,100%_100%,0_100%)]" style={{ background: `linear-gradient(270deg, ${teamBg(home.color)} 45%, ${colourField(teamBg(home.color), "lit")})` }} />
  </>
);

/** What a sport throws down the page: its teams' colours, one each side; a league's photo's. */
export function SportLight({ c }: { c: SportChannel }) {
  const m = c.kind === "team" ? (c.match ?? { away: c.team, home: c.team }) : c.games[0];
  if (!m) return <LeaguePhoto c={c as LeagueChannel} className="opacity-60 blur-[34px] brightness-[1.15] saturate-[1.5]" />;
  const [a, h] = facing(m.away, m.home).map((t) => colourField(teamBg(t.color), "lit"));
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
        <span className="grid size-full place-items-center overflow-hidden" style={{ background: ((on) => `radial-gradient(circle at 50% 50%, ${on} 26px, transparent 62px), linear-gradient(160deg, ${colourField(on, "lit")}, ${colourField(on, "rest")})`)(teamBg(standing(c.team).color)) }}>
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
