"use client";

// A game's matchup, opened under its row on the week's picks (docs/design-round/week-pickem-journey.md; the user, 2026-12-06: "informed
// picks ... expandable stats; their record, past games, anyone hurt"). The broadcast's stat comparison: the away side's number, the
// stat's name in the middle, the home side's number, the better of the two in full ink (data side by side, on one scale). The line and
// total first, then the record, the record where this game is played, the last five (W, L and T marks, each opening to its score and
// opponent), points scored and allowed a game, who's hurt (each team's worst first, three then the rest), and their meeting this
// season. Records and results are scores: with Hide sports scores on they wait behind one Show records (`shown`), and the line and
// who's hurt still show. Read when opened (GET /api/sports/matchup), held at its height while it loads.

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useHome, useMatchup, usePickRecord, type MatchupSide, type PickMatchup } from "../data";
import { Avatar } from "../ui/bars";
import { PlayerPlate } from "../ui/plate-parts";
import { TeamMark } from "./parts";
import { dayOf, useHideSports } from "./scores";

/** A side as the row above draws it: its id, name, and mark's code and colour. */
type Side = { id: string; short: string; abbreviation: string | null; color: string | null; alt?: string | null };

const pct = (rec: string | null) => {
  const [w, l, t] = (rec ?? "").split("-").map(Number);
  const n = (w || 0) + (l || 0) + (t || 0);
  return n ? ((w || 0) + (t || 0) / 2) / n : null;
};
/** Which side the stat favors: 0 away, 1 home, null even or unknown. */
const better = (a: number | null, b: number | null, higher = true): 0 | 1 | null => (a === null || b === null || a === b ? null : (a > b) === higher ? 0 : 1);
const STATUS: Record<string, string> = { O: "Out", D: "Doubtful", Q: "Questionable", IR: "Injured reserve", PUP: "Unable to practice" };
const statusWords = (code: string, status: string) => STATUS[code] ?? status;

export function MatchupPanel({ league, event, away, home, id, shown, onShow }: { league: string; event: string; away: Side; home: Side; id: string; shown: boolean; onShow: () => void }) {
  // Every team the matchup names wears its mark (the couch's picture for it, else ours: the user, 2026-12-06, "nameplate and team
  // logos whenever possible").
  const q = useMatchup(league, event, away.id, home.id, true);
  return (
    <div id={id} role="region" aria-label={`Matchup: ${away.short} at ${home.short}`} data-matchup={event} className="mx-2 mb-1.5 mt-1 border-t border-border pt-2.5 motion-safe:animate-[nd-fade-in_200ms_cubic-bezier(.16,1,.3,1)_both]">
      {q.isPending ? (
        <div aria-busy className="h-[232px] animate-pulse rounded-[3px] bg-foreground/[0.05]" />
      ) : !q.data ? (
        <button type="button" data-matchup-retry onClick={() => void q.refetch()} className="nd-press flex h-11 w-full items-center justify-center rounded-[3px] text-body-small font-semibold outline-1 -outline-offset-1 outline-edge">
          Couldn&rsquo;t load the matchup · Try again
        </button>
      ) : (
        <Body m={q.data} league={league} away={away} home={home} shown={shown} onShow={onShow} />
      )}
    </div>
  );
}

/**
 * What helps somebody choose, folded where they're choosing (docs/design-round/one-matchup-spec.md: a one-matchup game's page and the
 * matchup's screen, before it starts): the week's picks' Matchup opened in place (the odds, each team's record and last five, who's hurt),
 * then how the couch has done on who wins in this league. Records are held as anywhere for anyone hiding scores.
 */
export function HelpMeChoose({ league, g, couchId, odds = null }: { /** The line, said on the fold itself ("Giants by 3, 42.5 in all"); null where the page has said it. */ odds?: string | null; league: string; g: { id: string; sides: Side[] }; couchId: string | null }) {
  const [open, setOpen] = useState(false);
  const hide = useHideSports(league);
  const [records, setRecords] = useState(false);
  const [away, home] = g.sides;
  if (!away || !home) return null;
  const id = `sheet-matchup-${g.id}`;
  return (
    <div data-matchup-fold={g.id} className="mt-2 rounded-[4px] bg-card px-1.5">
      <button
        type="button"
        data-matchup-open={g.id}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((x) => !x)}
        className="nd-press flex min-h-12 w-full items-center justify-between gap-2 rounded-[3px] pl-2 pr-1 text-left"
      >
        <span className="min-w-0">
          <b className="block text-row font-semibold">Help me choose</b>
          <small className="block truncate text-detail text-muted-foreground">{odds ? `${odds} · last five games, who’s hurt` : "The odds, their last five games, who’s hurt"}</small>
        </span>
        <ChevronDown className={`size-5 flex-none transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <MatchupPanel id={id} league={league} event={g.id} away={away} home={home} shown={!hide || records} onShow={() => setRecords(true)} />}
      {open && <CouchRecord couchId={couchId} league={league} />}
    </div>
  );
}

/** Each of the couch on who wins, this season in this league: right of how many, best first. Nothing until somebody has two decided. */
function CouchRecord({ couchId, league }: { couchId: string | null; league: string }) {
  const people = (usePickRecord(couchId, league).data?.people ?? []).filter((p) => p.of > 1);
  const me = useHome().data?.user.id ?? null;
  if (!people.length) return null;
  return (
    <div data-couch-record className="mx-2 mb-2 border-t border-border pt-2.5">
      <p className="mb-1 text-center text-detail text-muted-foreground">Your couch on who wins, this season</p>
      <ul>
        {people.map((p) => (
          <li key={p.userId} data-couch-record-of={p.name} className="flex min-h-10 items-center gap-2.5 text-body-small">
            <Avatar id={p.userId} name={p.name} size={24} />
            <b className="w-20 flex-none truncate font-semibold">{p.userId === me ? "You" : p.name}</b>
            <span aria-hidden className="relative h-1.5 min-w-0 flex-1 bg-foreground/10">
              <i className={`absolute inset-y-0 left-0 ${p.userId === me ? "bg-foreground" : "bg-foreground/55"}`} style={{ width: `${Math.round((p.right / p.of) * 100)}%` }} />
            </span>
            <span className="w-16 flex-none text-right tabular-nums">
              <b className="type-num text-num-row">{p.right}</b> of {p.of}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Body({ m, league, away, home, shown, onShow }: { m: PickMatchup; league: string; away: Side; home: Side; shown: boolean; onShow: () => void }) {
  const [a, h] = m.sides;
  const sideOf = (id: string | null) => (id === away.id ? away : id === home.id ? home : null);
  const mark = (s: Side | null) => (s ? <TeamMark abbr={s.abbreviation} color={s.color} alt={s.alt} size="xs" team={`team:${league}:${s.id}`} /> : null);
  const line = m.line;
  const fav = line && !line.even && line.favorite ? sideOf(line.favorite) : null;
  const total = line?.total != null ? `total ${line.total}` : null;
  const where = (s: MatchupSide) => s.where?.record ?? "–";
  return (
    <div className="text-detail">
      <p data-matchup-line className="mb-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center">
        <span className="text-muted-foreground">The odds</span>
        {fav && mark(fav)}
        <b className="font-semibold">
          {!line ? "No line yet" : [line.even ? "Even" : fav ? (line.by !== null ? `${fav.short} by ${line.by}` : `${fav.short} favored`) : null, total].filter(Boolean).join(" · ") || "No line yet"}
        </b>
      </p>
      {shown ? (
        <div data-matchup-compare className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
          {/* Each column under its team's mark: the row above names them; a long matchup keeps its columns told apart. */}
          <span className="flex justify-end">{mark(away)}</span>
          <span aria-hidden />
          <span className="flex">{mark(home)}</span>
          <Compare label="Record" a={a.record ?? "–"} b={h.record ?? "–"} win={better(pct(a.record), pct(h.record))} />
          <Compare label="Away · home" a={where(a)} b={where(h)} win={better(pct(a.where?.record ?? null), pct(h.where?.record ?? null))} />
          <LastFive a={a} b={h} league={league} />
          <Compare label="Scored a game" a={a.points?.scored.toFixed(1) ?? "–"} b={h.points?.scored.toFixed(1) ?? "–"} win={better(a.points?.scored ?? null, h.points?.scored ?? null)} />
          <Compare label="Allowed a game" a={a.points?.allowed.toFixed(1) ?? "–"} b={h.points?.allowed.toFixed(1) ?? "–"} win={better(a.points?.allowed ?? null, h.points?.allowed ?? null, false)} />
        </div>
      ) : (
        <div data-matchup-held className="flex items-center justify-between gap-3 rounded-[3px] bg-foreground/[0.05] px-3 py-2">
          <span className="text-muted-foreground">Records and results are hidden</span>
          <button type="button" data-matchup-show onClick={onShow} className="nd-press inline-flex h-11 flex-none items-center rounded-[3px] px-3 text-detail font-semibold outline-1 -outline-offset-1 outline-edge">
            Show records
          </button>
        </div>
      )}
      <Hurt a={a} b={h} sides={[away, home]} league={league} />
      {shown && m.meetings.length > 0 && (
        <p data-matchup-met className="mt-2.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-muted-foreground">
          <span>This season:</span>
          {mark(sideOf(m.meetings[0].winner))}
          <b className="font-semibold text-foreground">
            {m.meetings[0].winner ? `${sideOf(m.meetings[0].winner)?.short} won ${m.meetings[0].score[0]}-${m.meetings[0].score[1]}` : `Tied ${m.meetings[0].score[0]}-${m.meetings[0].score[1]}`}
          </b>
          {m.meetings[0].at ? <span>· {dayOf(m.meetings[0].at)}</span> : null}
        </p>
      )}
    </div>
  );
}

/** One stat, read across: the away side's value, the stat, the home side's; the better side in full ink. */
function Compare({ label, a, b, win }: { label: string; a: string; b: string; win: 0 | 1 | null }) {
  const tone = (i: 0 | 1) => (win === null ? "text-foreground" : win === i ? "font-semibold text-foreground" : "text-muted-foreground");
  return (
    <>
      <span className={`type-num text-right text-num-row tabular-nums ${tone(0)}`}>{a}</span>
      <span className="text-center text-[12px] text-muted-foreground">{label}</span>
      <span className={`type-num text-num-row tabular-nums ${tone(1)}`}>{b}</span>
    </>
  );
}

/** The last five, each a mark (W, L, T), newest nearest the middle; a tap opens each game's score and opponent under them. */
function LastFive({ a, b, league }: { a: MatchupSide; b: MatchupSide; league: string }) {
  const [open, setOpen] = useState(false);
  const mark = (r: MatchupSide["last"][number]) => (
    <span
      key={r.event}
      aria-hidden
      className={`type-caption grid size-[22px] place-items-center rounded-[3px] text-[12px] ${r.result === "W" ? "bg-foreground text-background" : r.result === "T" ? "bg-foreground/30 text-foreground" : "text-muted-foreground outline-1 -outline-offset-1 outline-edge"}`}
    >
      {r.result}
    </span>
  );
  const said = (s: MatchupSide) => s.last.map((r) => `${r.result === "W" ? "Won" : r.result === "L" ? "Lost" : "Tied"} ${r.score[0]}-${r.score[1]} ${r.home ? "against" : "at"} the ${r.opponent?.short ?? "?"}`).join(", ");
  // Each game: the result and score, then the opponent's mark and name ("W 31-17 vs [mark] Ravens").
  const line = (r: MatchupSide["last"][number], right: boolean) => (
    <span key={r.event} className={`flex min-h-7 items-center gap-1.5 whitespace-nowrap ${right ? "justify-end" : ""}`}>
      <b className="font-semibold">{r.result}</b>
      <span className="type-num tabular-nums">
        {r.score[0]}-{r.score[1]}
      </span>
      <span className="text-muted-foreground">{r.home ? "vs" : "at"}</span>
      {r.opponent && <TeamMark abbr={r.opponent.abbreviation} color={r.opponent.color ?? null} alt={r.opponent.alt} size="xs" team={`team:${league}:${r.opponent.id}`} />}
    </span>
  );
  return (
    <>
      <span className="flex justify-end gap-1">{[...a.last].reverse().map(mark)}</span>
      <button type="button" data-matchup-last aria-expanded={open} onClick={() => setOpen((x) => !x)} aria-label={`Last 5. ${a.short}: ${said(a) || "none yet"}. ${b.short}: ${said(b) || "none yet"}.`} className="nd-press -my-2 inline-flex min-h-11 items-center justify-center gap-0.5 px-1 text-[12px] text-muted-foreground">
        Last 5
        <ChevronDown className={`size-3.5 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <span className="flex gap-1">{b.last.map(mark)}</span>
      {open && (
        <>
          <span data-matchup-last-games className="text-[12.5px] leading-snug">{a.last.map((r) => line(r, true))}</span>
          <span aria-hidden />
          <span className="text-[12.5px] leading-snug">{b.last.map((r) => line(r, false))}</span>
        </>
      )}
    </>
  );
}

const HURT_SHOWN = 3;

/** A status on a plate's photo: the worst in the live red (out, a list), the rest quiet, in words ("Questionable"). */
const tagOf = (code: string, status: string) => ({ tone: (code === "O" || code === "IR" || code === "PUP" || /^IL\d+$/.test(code) ? "live" : "quiet") as "live" | "quiet", text: code === "IR" ? "IR" : statusWords(code, status) });

/**
 * Who's hurt: each team under its mark and name, its players as name plates (their face over their surname and position, the team's
 * colour on the plate's end, their status on the photo; the user, 2026-12-06: "player name plates"), the worst and the sport's first
 * positions first: three a team, then the rest on a tap.
 */
function Hurt({ a, b, sides, league }: { a: MatchupSide; b: MatchupSide; sides: [Side, Side]; league: string }) {
  const [all, setAll] = useState(false);
  const more = Math.max(a.hurt.length, b.hurt.length) > HURT_SHOWN;
  const team = (s: MatchupSide, side: Side) => (
    <div key={side.id} className="min-w-0">
      <p className="mb-1.5 flex items-center gap-1.5">
        <TeamMark abbr={side.abbreviation} color={side.color} alt={side.alt} size="xs" team={`team:${league}:${side.id}`} />
        <b className="text-row font-bold">{side.short}</b>
        {s.rosterKnown && !s.hurt.length && <span className="text-muted-foreground">· nobody listed</span>}
        {!s.rosterKnown && <span className="text-muted-foreground">· not listed</span>}
      </p>
      {s.hurt.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {(all ? s.hurt : s.hurt.slice(0, HURT_SHOWN)).map((p, i) => (
            <PlayerPlate key={p.id} name={p.name} photo={p.photo} position={p.position} colour={side.color} tag={tagOf(p.code, p.status)} i={i} />
          ))}
        </div>
      )}
    </div>
  );
  return (
    <div data-matchup-hurt className="mt-3">
      <p className="mb-2 text-center text-[12px] text-muted-foreground">Who&rsquo;s hurt</p>
      <div className="flex flex-col gap-3">
        {team(a, sides[0])}
        {team(b, sides[1])}
      </div>
      {more && (
        <button type="button" data-matchup-hurt-more onClick={() => setAll((x) => !x)} className="nd-press mx-auto flex min-h-11 items-center gap-1 px-2 text-detail font-semibold">
          {all ? "Fewer" : `${a.hurt.length + b.hurt.length - Math.min(a.hurt.length, HURT_SHOWN) - Math.min(b.hurt.length, HURT_SHOWN)} more`}
          <ChevronDown className={`size-3.5 transition-transform duration-200 motion-reduce:transition-none ${all ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
    </div>
  );
}
