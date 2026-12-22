"use client";

import { X } from "lucide-react";
import type { CallView, Standing } from "@/lib/sports/call-view";
import type { MidWho } from "@/lib/server/sports/midgame";
import { Face } from "../../show/parts";
import { Avatar } from "../../ui/bars";
import type { Side } from "../live-strip";
import { TeamMark } from "../parts";

// What a mid-game call is drawn from, wherever it is (docs/design-round/midgame-calls.md, 3): whose it is, the pair of answers with how
// likely each is and then everyone's faces, the climb to the number, the time left.

/** Everyone's answers, as far as you may see them. */
export type Said = (MidWho & { answer: string })[];

/** ESPN's picture of a player by their id, at the size the rosters' come in; one it hasn't got is their initial (Face). */
export const headshotOf = (league: string, id: string) => `https://a.espncdn.com/combiner/i?img=/i/headshots/${league.endsWith("college-football") ? "college-football" : "nfl"}/players/full/${id}.png&w=160&h=160&scale=crop`;

/** Whose question it is: a player's face with their side's mark at its foot, a side's mark, or both sides', overlapped. */
export function Mark({ v, sides, league, size = 40 }: { v: CallView; sides: Side[]; league: string; size?: number }) {
  const club = sides.find((s) => s.id === v.team);
  const mark = (s: Side, big: boolean) => <TeamMark abbr={s.abbr} color={s.color} size={big ? "sm" : "xs"} team={`team:${league}:${s.id}`} />;
  if (v.person)
    return (
      <span className="relative block flex-none" style={{ width: size, height: size }} aria-hidden>
        <Face src={headshotOf(league, v.person)} name={v.title} alt="" className="absolute inset-0 size-full rounded-full bg-secondary object-cover" />
        {club && size >= 30 && (
          <span className="absolute -bottom-1 -right-1 origin-bottom-right" style={{ transform: `scale(${(size * 0.5) / 26})` }}>
            {mark(club, false)}
          </span>
        )}
      </span>
    );
  if (club)
    return (
      <span className="grid flex-none place-items-center" style={{ width: size }}>
        {mark(club, size >= 38)}
      </span>
    );
  return (
    <span className="relative block flex-none" style={{ width: size, height: size }} aria-hidden>
      {sides.map((s, i) => (
        <span key={s.id} className={`absolute ${i ? "bottom-0 right-0" : "left-0 top-0"}`} style={{ transform: `scale(${(size * 0.66) / 26})`, transformOrigin: i ? "bottom right" : "top left" }}>
          {mark(s, false)}
        </span>
      ))}
    </span>
  );
}

/** The number to watch for, set as the score is. */
export function Big({ text, n }: { text: string; n?: number }) {
  const at = n == null ? -1 : text.indexOf(` ${n} `);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at + 1)}
      <span className="type-num text-num leading-none">{n}</span>
      {text.slice(at + 1 + String(n).length)}
    </>
  );
}

const CUT = ["polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)", "polygon(8px 0,100% 0,100% 100%,0 100%)"];

/** The two answers, one connected pair on the forward slant (DESIGN.md, Answer pairs). Before you answer, buttons, each with how likely it
 *  is; after, yours lifted under the white rule and everyone's faces with their names, and no odds beside them (they'd read as votes). */
export function Pair({ v, odds, sides, league, mine, said, onAnswer }: { v: CallView; odds: Record<string, number> | null; sides: Side[]; league: string; mine: string | null; said: Said; onAnswer?: (value: string) => void }) {
  return (
    <div role="group" aria-label={`${v.lead}. ${v.ask}`} className="flex gap-[3px]" data-mid-pair>
      {v.answers.map((a, i) => {
        const on = mine === a.value;
        const side = a.team ? sides.find((s) => s.id === a.team) : null;
        const here = said.filter((x) => x.answer === a.value).sort((x, y) => Number(y.you) - Number(x.you));
        const pc = mine ? null : (odds?.[a.value] ?? null);
        return (
          <button
            key={a.value}
            type="button"
            data-mid-answer={a.value}
            aria-pressed={on}
            aria-label={pc == null ? undefined : `${a.label}, ${pc}% likely${here.length ? `. ${names(here)}` : ""}`}
            disabled={!onAnswer}
            onClick={() => onAnswer?.(a.value)}
            style={{ clipPath: CUT[i] }}
            className={`nd-press group/answer relative min-w-0 flex-1 bg-edge p-px text-left transition-opacity duration-200 motion-reduce:transition-none focus-visible:outline-none ${mine && !on && !here.length && !onAnswer ? "opacity-55" : ""}`}
          >
            {/* The edge is a sheet under the face: a cut corner takes no outline. */}
            <span
              className={`flex size-full min-h-[58px] items-center gap-2 bg-plate group-focus-visible/answer:[box-shadow:inset_0_0_0_3px_var(--foreground)] ${i === 0 ? "pl-3 pr-4" : "pl-5 pr-3"} ${on ? "[background-image:linear-gradient(color-mix(in_oklab,var(--foreground)_14%,transparent),color-mix(in_oklab,var(--foreground)_14%,transparent))] [box-shadow:inset_0_2px_0_var(--foreground)]" : ""}`}
              style={{ clipPath: CUT[i] }}
            >
              {a.person && <Face src={headshotOf(league, a.person)} name={a.label} alt="" aria-hidden className="size-8 flex-none rounded-full bg-secondary text-detail" />}
              {side && <TeamMark abbr={side.abbr} color={side.color} size="xs" team={`team:${league}:${side.id}`} />}
              <span className="flex min-w-0 flex-1 flex-col justify-center">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="type-row truncate font-bold">{a.label}</b>
                  {pc != null && !a.person && !side && <Odds pc={pc} />}
                </span>
                {here.length > 0 ? (
                  <span className="mt-1 flex items-center gap-1.5">
                    <span className="flex flex-none gap-0.5">
                      {here.slice(0, 4).map((w, n) => (
                        <span key={w.who} className="motion-safe:animate-[chip-land_.24s_cubic-bezier(.16,1,.3,1)_both]" style={{ animationDelay: `${120 + n * 60}ms` }}>
                          <Avatar id={w.userId ?? w.who} name={w.name} size={18} bot={w.bot} />
                        </span>
                      ))}
                    </span>
                    <small className="truncate text-detail text-muted-foreground">{names(here)}</small>
                  </span>
                ) : (
                  pc != null && (a.person || side) && <Odds pc={pc} />
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
export const names = (xs: { you: boolean; name: string }[]) => xs.map((x) => (x.you ? "You" : x.name)).join(", ");

/** How likely an answer is, quieter than the answer. */
function Odds({ pc }: { pc: number }) {
  return (
    <span data-mid-odds={pc} className="type-small flex-none whitespace-nowrap tabular-nums text-muted-foreground">
      {pc}% likely
    </span>
  );
}

/** The climb: from nothing to the number asked for, what was there as it was asked quieter than what's come since; a pair's two numbers
 *  read across one bar, split by share, each at its own face, yours
 *  ringed (`mine`). */
export function Climb({ v, s, league, mine = null, tall = false }: { v: CallView; s: Standing; league: string; mine?: string | null; tall?: boolean }) {
  const t = v.track;
  const num = tall ? "text-num" : "text-num-row";
  const bar = `relative min-w-0 flex-1 overflow-hidden rounded-[1px] bg-secondary ${tall ? "h-2" : "h-1.5"}`;
  const settle = "transition-transform duration-500 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none";
  if (s.both) {
    const [a, b] = s.both;
    const lead = a === b ? 0 : a > b ? 1 : -1;
    const face = (i: number) => v.answers[i]?.person && <Face src={headshotOf(league, v.answers[i].person!)} name={v.answers[i].label} alt="" aria-hidden className={`flex-none rounded-full bg-secondary text-badge ${tall ? "size-7" : "size-5"} ${v.answers[i].value === mine ? "outline-2 outline-foreground" : ""}`} />;
    const won = (i: number) => !!s.answer && s.answer === mine && v.answers[i]?.value === mine;
    const share = a + b > 0 ? Math.max(0, Math.min(1, a / (a + b))) : 0.5;
    return (
      <span className="flex min-w-0 items-center gap-2" data-mid-climb={`${a}-${b}`} aria-label={`${v.answers[0]?.label} ${a}, ${v.answers[1]?.label} ${b}`}>
        {face(0)}
        <b className={`type-num flex-none ${num} ${lead < 0 ? "text-muted-foreground" : ""}`}>{a}</b>
        <span aria-hidden className={`flex min-w-0 flex-1 gap-[3px] ${tall ? "h-2" : "h-1.5"}`}>
          <i className={`rounded-[1px] ${won(0) ? "bg-good" : lead >= 0 ? "bg-foreground" : "bg-edge"}`} style={{ width: `${share * 100}%` }} />
          <i className={`flex-1 rounded-[1px] ${won(1) ? "bg-good" : lead <= 0 ? "bg-foreground" : "bg-edge"}`} />
        </span>
        <b className={`type-num flex-none ${num} ${lead > 0 ? "text-muted-foreground" : ""}`}>{b}</b>
        {face(1)}
      </span>
    );
  }
  if (!t) return null;
  const now = s.now ?? t.from;
  const share = Math.max(0, Math.min(1, now / t.to));
  const then = Math.max(0, Math.min(1, t.from / t.to));
  const reached = s.answer === "yes";
  const done = !!s.answer;
  return (
    <span className="flex min-w-0 items-center gap-2" data-mid-climb={now} aria-label={`${now} of ${t.to} ${t.unit}`}>
      {!reached && (
        <b key={now} className={`type-num flex-none motion-safe:animate-[count-roll_.2s_cubic-bezier(.16,1,.3,1)_both] ${num} ${done ? "text-muted-foreground" : ""}`}>
          {now}
        </b>
      )}
      <span aria-hidden className={bar}>
        <i className={`absolute inset-0 origin-left ${settle} ${reached ? "bg-good" : done ? "bg-muted-foreground" : "bg-foreground"}`} style={{ transform: `scaleX(${share})` }} />
        {!reached && then > 0 && <i className="absolute inset-y-0 left-0 border-r-2 border-plate bg-edge" style={{ width: `${then * 100}%` }} />}
      </span>
      <b className={`type-num flex-none ${num} ${reached ? "text-good" : "text-muted-foreground"}`}>{reached ? now : t.to}</b>
    </span>
  );
}

/** The time left: a foot line shortening, felt and never counted (no digits, no colour change); held while a finger or focus is on it. */
export function TimeLeft({ ms, held }: { ms: number; held: boolean }) {
  return <i aria-hidden data-mid-left className="absolute inset-x-0 bottom-0 h-0.5 origin-left animate-[fold-drain_linear_forwards] bg-edge motion-reduce:hidden" style={{ animationDuration: `${ms}ms`, animationPlayState: held ? "paused" : "running" }} />;
}

/** Put away: the 44 px corner. */
export function Away({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" data-mid-away aria-label="Put this away" onClick={onClick} className="nd-press -mr-1.5 -mt-1.5 grid size-11 flex-none place-items-center rounded-full text-muted-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-foreground">
      <X className="size-4" aria-hidden />
    </button>
  );
}
