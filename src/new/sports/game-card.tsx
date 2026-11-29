"use client";

import { useState, type PointerEvent } from "react";
import { Check, ChevronRight, X as Cross } from "lucide-react";
import type { CallPick } from "@/lib/sports/fan-call";
import { useLiveNow, type WeekGame } from "../data";
import { Avatar } from "../ui/bars";
import { toast } from "../ui/toast";
import { TeamMark, teamBg } from "./parts";
import { periodOf } from "./scorebug";
import { clockOf, dayOf, ShowScore, useGameScore } from "./scores";

// The game card (docs/design-round/casual-r1-spec.md "The game card"; docs/PLAN-sport-show.md slice 1): one part for This week,
// Schedule and the sheets. Two rows, a side each (its mark, name and record, the couch's fans under the name), then the score or a
// pill. Before kickoff a pill is your call: one tap in, the same tap out (the couch's one-game Pick'em: POST /api/sports/call; solo,
// your own call). After a call the couch's split runs under the rows, faces either side. Live: the score, period and clock, and
// football's down and distance; the pills are locked. Final: the winner bold, your call ✓ or ✗. A game hidden from you says only when
// it started, with Show the score: calls stay, since they aren't results.

export type Fan = { id: string; name: string };

/** A call's state on a card: every pick on the couch (or yours alone, solo) and, once final, the winner. */
export type CardCall = { picks: CallPick[]; winner: string | null };

export function GameCard({
  g,
  now,
  meId,
  call,
  fans,
  onCall,
  onOpen,
}: {
  g: WeekGame;
  now: number;
  meId: string;
  call: CardCall | null;
  /** Who on the couch follows each side (away, home); none solo. */
  fans: [Fan[], Fan[]];
  /** Make, change or take back your call (null: take it back); none where no call can be made. */
  onCall: ((side: string | null) => Promise<unknown>) | null;
  /** Its top line opens the game's sheet (where to watch, the line, Start a game on it; Watch along while it's on). */
  onOpen?: () => void;
}) {
  const s = useGameScore(g);
  const begun = g.state !== "pre" || (!!g.at && Date.parse(g.at) <= now);
  const final = g.state === "post" || g.final;
  const live = begun && !final;
  const open = s.open && !s.recording;
  const hidden = begun && !open;
  const on = useLiveNow(g.league, g.id, live && open).data;
  const situation = on && on.status === "in" ? on : null;
  // A tap shows at once; the read catches up (and a refusal puts it back).
  const [pending, setPending] = useState<{ side: string | null } | null>(null);
  const picks = call?.picks ?? [];
  const mine = pending ? pending.side : (picks.find((p) => p.userId === meId)?.side ?? null);
  const shownPicks = pending ? [...picks.filter((p) => p.userId !== meId), ...(pending.side ? [{ userId: meId, name: "You", side: pending.side }] : [])] : picks;
  const canCall = !!onCall && !begun;
  const tap = async (side: string) => {
    if (!onCall || !canCall) return;
    const next = mine === side ? null : side;
    setPending({ side: next });
    try {
      await onCall(next);
    } catch (e) {
      toast((e as Error).message || "Couldn't make that call");
    } finally {
      setPending(null);
    }
  };
  const scoreOf = (i: number) => (situation ? (situation.scores[g.sides[i].id] ?? g.sides[i].score ?? 0) : (g.sides[i].score ?? 0));
  const clock = situation ? { period: situation.period, display: situation.clock, detail: situation.detail, half: situation.half } : g.clock;
  const period = periodOf(g.league, clock?.period ?? null, !!clock?.half, clock?.detail ?? null);
  const winner = call?.winner ?? (final ? (g.sides.find((x) => x.winner)?.id ?? null) : null);

  let top: React.ReactNode;
  if (hidden)
    top = (
      <span>
        <b className="font-semibold text-foreground">{s.recording ? "Watching" : "Started"} {g.at ? clockOf(g.at) : ""}</b>
        {g.at ? ` · ${dayOf(g.at, now)}` : ""}
      </span>
    );
  else if (live)
    top = (
      <>
        <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
          <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
          LIVE · {period.short}
          {clock?.display && !clock.half ? ` ${clock.display}` : ""}
        </span>
        {situation?.down && <span>{situation.down}</span>}
      </>
    );
  else if (final)
    top = (
      <>
        <span>
          <b className="font-semibold text-foreground">Final</b>
          {g.at ? ` · ${dayOf(g.at, now)}` : ""}
        </span>
        {g.network && <span>{g.network}</span>}
      </>
    );
  else
    top = (
      <>
        <span>
          <b data-card-when={g.tbd ? "tbd" : undefined} className="font-semibold text-foreground">{g.at ? (g.tbd ? `${dayOf(g.at, now)} · TBD` : `${dayOf(g.at, now)} ${clockOf(g.at)}`) : "Time to be set"}</b>
          {g.network ? ` · ${g.network}` : ""}
        </span>
        {g.line && <span>{g.line}</span>}
      </>
    );

  const counts = g.sides.map((x) => shownPicks.filter((p) => p.side === x.id));
  const total = counts[0].length + counts[1].length;

  return (
    <article data-game-card={g.id} data-card-state={hidden ? "hidden" : live ? "live" : final ? "final" : "pre"} className="relative overflow-hidden rounded-[4px] bg-card px-3 pb-3 pt-2.5">
      {onOpen ? (
        <button type="button" data-card-open onClick={onOpen} aria-label={`${g.sides[0].short} at ${g.sides[1].short}: the game`} className="nd-press -mx-1 -mt-1.5 mb-0.5 flex min-h-11 w-[calc(100%+8px)] items-center justify-between gap-2 rounded-[3px] px-1 text-left text-[13px] text-muted-foreground">
          {top}
          <ChevronRight className="size-4 flex-none" aria-hidden />
        </button>
      ) : (
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] text-muted-foreground">{top}</div>
      )}
      {g.sides.map((x, i) => {
        const lost = final && !hidden && x.winner === false;
        const fansHere = fans[i] ?? [];
        return (
          <div key={x.id} className={`grid min-h-[50px] grid-cols-[40px_1fr_auto] items-center gap-x-2.5 ${i ? "border-t border-border" : ""}`}>
            <TeamMark abbr={x.abbreviation} color={x.color} size="md" team={`team:${g.league}:${x.id}`} />
            <div className="min-w-0 py-1">
              <div className="flex items-baseline gap-[7px]">
                <span className={`type-caption truncate text-[20px] leading-tight ${lost ? "text-muted-foreground" : ""} ${final && !hidden && x.winner ? "font-extrabold" : ""}`}>{x.short}</span>
                {!hidden && !s.hidden && x.record && <span data-card-record className="type-num text-[13px] text-muted-foreground">{x.record}</span>}
              </div>
              {fansHere.length > 0 && (
                <div data-card-fans className="mt-[3px] flex flex-wrap gap-x-2 gap-y-1">
                  {fansHere.slice(0, 3).map((f) => (
                    <span key={f.id} className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground">
                      <Avatar id={f.id} name={f.name} size={18} />
                      {f.id === meId ? "You" : f.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {!begun && onCall ? (
              <Pill label={x.short} mine={mine === x.id} n={total ? counts[i].length : null} disabled={!canCall} onTap={() => void tap(x.id)} />
            ) : begun && !hidden ? (
              <span data-card-score={x.id} className={`type-num min-w-[34px] text-right text-[28px] leading-none tabular-nums ${lost ? "text-muted-foreground" : ""}`}>
                {scoreOf(i)}
              </span>
            ) : (
              <span />
            )}
          </div>
        );
      })}
      {hidden ? (
        <div className="mt-2 flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
          <span>{total ? "Calls stay: they aren't results" : ""}</span>
          {!s.recording && <ShowScore id={g.id} league={g.league} />}
        </div>
      ) : null}
      {total > 0 && <Split g={g} counts={counts} winner={final && !hidden ? winner : null} mine={mine} />}
    </article>
  );
}

/** A side's pill: your call on it. Filled from where you tapped (a scale from the tap: transform only), the couch's count once called. */
function Pill({ label, mine, n, disabled, onTap }: { label: string; mine: boolean; n: number | null; disabled: boolean; onTap: () => void }) {
  const [origin, setOrigin] = useState("50% 50%");
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setOrigin(`${(((e.clientX - r.left) / r.width) * 100).toFixed(0)}% ${(((e.clientY - r.top) / r.height) * 100).toFixed(0)}%`);
  };
  return (
    <button
      type="button"
      data-card-pill={label}
      aria-pressed={mine}
      aria-label={mine ? `Your call: ${label}. Tap to take it back` : `Call ${label}`}
      disabled={disabled}
      onPointerDown={down}
      onClick={onTap}
      className={`relative grid h-11 w-[92px] place-items-center overflow-hidden rounded-[4px] border-[1.5px] disabled:opacity-60 ${mine ? "border-foreground text-background" : "border-edge text-foreground"}`}
    >
      <span
        aria-hidden
        className="absolute inset-0 bg-foreground transition-[transform,opacity] duration-300 ease-[cubic-bezier(.16,1,.3,1)] motion-reduce:transition-none"
        style={{ transformOrigin: origin, transform: mine ? "scale(1.4)" : "scale(0)", opacity: mine ? 1 : 0, borderRadius: "999px" }}
      />
      <span className="type-caption relative z-[1] text-[15px] tracking-[.03em]">{label}</span>
      {n != null && n > 0 && <span className="type-num absolute right-1.5 top-1 z-[1] text-[11px] font-extrabold">{n}</span>}
    </button>
  );
}

/** The couch's calls on a game: faces either side of a bar split by side; once final, the right side says so. */
function Split({ g, counts, winner, mine }: { g: WeekGame; counts: CallPick[][]; winner: string | null; mine: string | null }) {
  const total = counts[0].length + counts[1].length;
  const side = (i: number, left: boolean) => {
    const x = g.sides[i];
    const right = winner === x.id;
    const label = (
      <span className={`type-caption inline-flex items-center gap-0.5 text-[14px] ${right ? "text-good" : "text-foreground"}`}>
        {left && right && <Check className="size-[15px] stroke-[3]" aria-hidden />}
        {left ? `${x.abbreviation ?? x.short} ${counts[i].length}` : `${counts[i].length} ${x.abbreviation ?? x.short}`}
        {!left && right && <Check className="size-[15px] stroke-[3]" aria-hidden />}
      </span>
    );
    const faces = (
      <span className="flex">
        {counts[i].slice(0, 4).map((p) => (
          <span key={p.userId} className="-mr-1.5 last:mr-0">
            <Avatar id={p.userId} name={p.name} size={20} />
          </span>
        ))}
      </span>
    );
    return left ? (
      <>
        {faces}
        {label}
      </>
    ) : (
      <>
        {label}
        {faces}
      </>
    );
  };
  const yours = mine ? g.sides.find((x) => x.id === mine) : null;
  return (
    <div data-card-split={`${counts[0].length}-${counts[1].length}`} className="mt-2.5 border-t border-border pt-2.5">
      <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
        {side(0, true)}
        <span className="flex h-1.5 flex-1 gap-0.5 overflow-hidden rounded-[3px] bg-background">
          {g.sides.map((x, i) => (
            <i key={x.id} className="block h-full" style={{ width: `${(100 * counts[i].length) / total}%`, background: teamBg(x.color) }} />
          ))}
        </span>
        {side(1, false)}
      </div>
      {yours && winner && (
        <p data-card-result={winner === mine ? "right" : "wrong"} className={`mt-1.5 inline-flex items-center gap-1 text-[13px] font-semibold ${winner === mine ? "text-good" : "text-muted-foreground"}`}>
          {winner === mine ? <Check className="size-4" aria-hidden /> : <Cross className="size-4" aria-hidden />}
          Your call: {yours.short}
        </p>
      )}
    </div>
  );
}
