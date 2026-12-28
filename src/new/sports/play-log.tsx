"use client";

// Football's play log in the live view (the user, 2026-12-06: "the biggest bit of information to relay is the +/- yardage. Then
// what type of play it was"; option A of .impeccable/mocks/nfl-play-log/, chosen alone, every drive open). Newest first, under a
// header for each drive: a column of yards down the left (a gain teal, a loss red: "for sports we can do loss of yards red, there's
// no going home in sports"), the type in caps beside it, who and which way under it, the down and the clock on the right. A score
// turns its row into a caption plate with the new score; timeouts, the two-minute warning and a quarter's end are thin dividers.
// The rows come from src/lib/sports/football-log.ts.
import { memo, useMemo } from "react";
import { Flag } from "lucide-react";
import { footballLog, type LogDrive, type LogPlay, type LogRow } from "@/lib/sports/football-log";
import type { Play } from "@/lib/sports/sport";
import type { Side } from "./live-strip";
import { teamKeyOf } from "@/lib/sports/team-badge";
import { TeamMark } from "./parts";
import { whenOf } from "./play-words";

const signed = (y: number) => (y > 0 ? `+${y}` : y < 0 ? `−${-y}` : "0");
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** A yard count's colour, on the ground and on a score's plate alike (the plate is dark too: light mode's deeper green and red had stayed on it, 2.7 to 1). */
const tone = (y: number, plate: boolean) => (y > 0 ? "text-good" : y < 0 ? "text-live" : plate ? "text-plate-muted" : "text-muted-foreground");

/** A kick's arc and a field goal's posts, drawn in lucide's stroke so they sit with its icons. */
function KickMark({ goal }: { goal: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="ml-auto block size-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
      {goal ? (
        <>
          <path d="M7 3v8h10V3" />
          <path d="M12 11v10" />
        </>
      ) : (
        <>
          <path d="M3 20C5.5 11 8.5 7 12 7s6.5 4 9 13" strokeDasharray="0.1 3.4" />
          <ellipse cx="12" cy="6.5" rx="3.2" ry="2" transform="rotate(-25 12 6.5)" />
        </>
      )}
    </svg>
  );
}

function DriveHead({ d, side, league, live }: { d: LogDrive; side: Side | null; league: string; live: boolean }) {
  const good = d.result === "Touchdown" || d.result === "Field goal";
  const lost = d.result === "Interception" || d.result === "Fumble" || d.result === "Safety";
  return (
    <li data-log-drive={d.unit} data-log-result={live ? "live" : (d.result ?? "")} className="flex items-center gap-2.5 border-t border-border px-4 pb-2 pt-4 first:border-t-0">
      {side && <TeamMark abbr={side.abbr} color={side.color} alt={side.alt} size="xs" team={teamKeyOf(league, side.id)} />}
      <span className="type-caption text-[19px]">{side?.abbr ?? ""}</span>
      {live ? (
        <span className="flex items-center gap-1.5 text-body-small font-bold">
          <span aria-hidden className="size-2 rounded-full bg-live" />
          On the field
        </span>
      ) : (
        d.result && <span className={`text-body-small font-bold ${good ? "text-good" : lost ? "text-live" : "text-muted-foreground"}`}>{d.result}</span>
      )}
      <span className="ml-auto whitespace-nowrap text-detail text-muted-foreground">
        {d.plays} play{d.plays === 1 ? "" : "s"}
        {d.yards != null && ` · ${d.yards} yd${Math.abs(d.yards) === 1 ? "" : "s"}`}
        {d.secs ? ` · ${mmss(d.secs)}` : ""}
      </span>
    </li>
  );
}

function Score({ r, sides }: { r: LogPlay; sides: Side[] }) {
  const away = sides.find((s) => !s.home), home = sides.find((s) => s.home);
  const dim = (s: Side | undefined) => (s?.id === r.scored ? "" : "opacity-55");
  return (
    <span data-log-score className="type-num inline-flex gap-2.5 whitespace-nowrap text-num">
      <span className={dim(away)}>
        {away?.abbr} {r.play.score[away?.id ?? ""] ?? 0}
      </span>
      <span className={dim(home)}>
        {r.play.score[home?.id ?? ""] ?? 0} {home?.abbr}
      </span>
    </span>
  );
}

function PlayRow({ r, league, sides }: { r: LogPlay; league: string; sides: Side[] }) {
  const plate = !!r.scored;
  const muted = plate ? "text-plate-muted" : "text-muted-foreground";
  const word = r.td ? "Touchdown" : r.type === "Field goal" ? "Field goal" : r.type === "Safety" ? "Safety" : "Score";
  return (
    <li
      data-sport-play={r.play.id}
      data-scored={plate || undefined}
      data-yards={r.yards ?? undefined}
      className={`grid grid-cols-[52px_minmax(0,1fr)_auto] items-start gap-x-3 py-2.5 ${plate ? "mx-3 my-1.5 rounded-[3px] bg-plate px-3 text-plate-foreground shadow-plate" : "border-b border-border px-4"}`}
    >
      <span className={`type-num pt-px text-right text-[30px] leading-[.95] ${r.yards != null ? tone(r.yards, plate) : muted}`}>
        {r.icon ? <KickMark goal={r.icon === "goal"} /> : signed(r.yards ?? 0)}
        {r.icon && <span className="sr-only">{r.type}</span>}
      </span>
      <span className="min-w-0">
        <span className="block text-row font-bold leading-[1.15]">
          {r.type === "Penalty" && <Flag aria-hidden className="mr-1 inline size-3.5 align-[-1px]" />}
          {r.type}
          {r.note && <small className={`ml-1.5 text-detail tracking-[.03em] ${r.noteBad ? "text-live" : r.note === "good" ? "text-good" : muted}`}>{r.note}</small>}
          {r.firstDown && <small className="ml-1.5 text-detail tracking-[.03em] text-good">1st down</small>}
          {plate && <span className="tag-cut ml-1.5 inline-block bg-good py-[3px] pl-[7px] pr-3 align-[2px] text-detail tracking-[.04em] text-good-foreground [--tag-slant:6px]">{word}</span>}
        </span>
        <span className={`mt-0.5 block text-body-small leading-[1.3] ${muted}`}>
          {r.who}
          {r.after && ` · ${r.after}`}
          {r.xp && ` · extra point ${r.xp}`}
        </span>
        {r.flag && (
          <span className={`mt-1 flex items-start gap-1.5 text-detail leading-snug ${muted}`}>
            <Flag aria-hidden className="mt-0.5 size-3.5 flex-none" />
            {r.flag}
          </span>
        )}
      </span>
      <span className={`whitespace-nowrap text-right text-detail leading-[1.35] ${muted}`}>
        {plate ? (
          <Score r={r} sides={sides} />
        ) : (
          <>
            {r.dd && <b className="block text-body-small font-bold text-foreground">{r.dd}</b>}
            {whenOf(league, r.play)}
          </>
        )}
      </span>
    </li>
  );
}

function Marker({ words }: { words: string }) {
  return <li className="flex items-center gap-2.5 px-4 py-1.5 text-[12px] font-semibold uppercase tracking-[.06em] text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">{words}</li>;
}

const Rows = memo(function Rows({ drives, league, sides, scoresOnly, live }: { drives: LogDrive[]; league: string; sides: Side[]; scoresOnly: boolean; live: boolean }) {
  const side = (id: string) => sides.find((s) => s.id === id) ?? null;
  const newest = [...drives].reverse();
  if (scoresOnly) {
    const scores = newest.flatMap((d) => [...d.rows].reverse()).filter((r): r is LogPlay => r.kind === "play" && !!r.scored);
    if (!scores.length) return <p className="mx-4 mt-3 text-detail leading-snug text-muted-foreground">No score yet.</p>;
    return (
      <ol className="mt-1">
        {scores.map((r) => (
          <PlayRow key={r.play.id} r={r} league={league} sides={sides} />
        ))}
      </ol>
    );
  }
  return (
    <ol className="mt-1">
      {newest.map((d, i) => [
        <DriveHead key={`d:${d.unit}:${i}`} d={d} side={side(d.team)} league={league} live={live && i === 0 && !d.result} />,
        ...[...d.rows].reverse().map((r: LogRow) => (r.kind === "marker" ? <Marker key={`m:${r.play.id}`} words={r.words} /> : <PlayRow key={r.play.id} r={r} league={league} sides={sides} />)),
      ])}
    </ol>
  );
});

/** The log for the plays you've reached (`plays`, oldest first); `live`: the game's still on at your moment, so the newest drive
 *  without an end is on the field. */
export function FootballLog({ plays, sides, league, scoresOnly, live }: { plays: Play[]; sides: Side[]; league: string; scoresOnly: boolean; live: boolean }) {
  const sideKey = sides.map((s) => `${s.id}:${s.abbr}:${s.color}:${s.home}`).join("|");
  // Worked out again only when a play is reached or one's words change (ESPN fills in a flag later), not on every redraw of the
  // view (every second while a clock runs): keyed on the plays' ids, words and times.
  const sig = `${plays.length}:${plays.reduce((n, p) => n + p.text.length + (p.at?.length ?? 0), 0)}:${plays[plays.length - 1]?.id}:${plays[plays.length - 1]?.at}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on what the log reads (sig, sideKey)
  const stable = useMemo(() => sides, [sideKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on what the log reads (sig, sideKey)
  const drives = useMemo(() => footballLog(plays, stable), [sig, stable]);
  return <Rows drives={drives} league={league} sides={stable} scoresOnly={scoresOnly} live={live} />;
}
