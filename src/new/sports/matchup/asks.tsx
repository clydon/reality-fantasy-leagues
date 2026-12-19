"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { MatchupGame, MatchupTeam } from "../../data";
import { Avatar } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { TeamMark } from "../parts";
import { askResult } from "@/lib/sports/game-asks";
import { StartRow } from "./games";
import { useAnswerAsk, type MatchupAsk, type Moment } from "./model";

// More picks (docs/design-round/matchup-r2-spec.md; first view: matchup-r2-first-view.md; the user, 2026-12-19: "more ways to
// predict/pick/play should be available on the screen..even if some is hidden under a collapsible section"). Beside who wins, the
// questions the game's own data offers ("More than 44 points in all?", "Who scores more in the 1st half?"), each answered in a tap: the
// pair's pick part at a smaller size, the couch's faces on each answer as they're made, Take back on the row once yours. Each is one
// quiet couch game (asks.ts), started by the first answer. One connected panel under who's favoured: its head says the payoff once;
// a fold holds the rest (Start a game on this one: Pick a few, a draft, Squares). Locked at kickoff; while it's on, how the total is
// going; once it's over, the right answer lit and its faces ticked, "+1" or "0" for you. Held: the faces only.

type Pending = { id: string; answer: string | null };

/** The couch's faces on one answer, yours first and ringed, three then "+N" (a size below the pair's: PFD's R7). */
function Faces({ people, meId, ticked }: { people: { userId: string; name: string }[]; meId: string; ticked: boolean }) {
  const ordered = [...people.filter((p) => p.userId === meId), ...people.filter((p) => p.userId !== meId)];
  return (
    <span data-ask-faces className="flex min-h-5 items-center gap-1">
      {ordered.slice(0, 3).map((p) => (
        <span key={p.userId} className={`roll-in relative rounded-[3px] ${p.userId === meId ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
          <Avatar id={p.userId} name={p.name} size={20} />
          {ticked && (
            <span aria-hidden className="absolute -bottom-1 -right-1 grid size-3 place-items-center rounded-full bg-good text-good-foreground">
              <Check className="size-2 stroke-[4]" />
            </span>
          )}
        </span>
      ))}
      {ordered.length > 3 && <span className="text-detail font-semibold text-muted-foreground">+{ordered.length - 3}</span>}
    </span>
  );
}

function AnswerLabel({ a, value, label, sides, league }: { a: MatchupAsk; value: string; label: string; sides: [MatchupTeam, MatchupTeam]; league: string }) {
  const team = a.shape === "side" ? sides.find((s) => s.id === value) : null;
  if (team)
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <TeamMark abbr={team.abbreviation} color={team.color} size="xs" team={`team:${league}:${team.id}`} />
        <span className="type-caption truncate text-[17px] leading-none">{team.name}</span>
      </span>
    );
  return <span className="type-caption text-[17px] leading-none">{label}</span>;
}

function AskRow({ a, g, league, event, moment, held, couchId, meId, onChanged }: { a: MatchupAsk; g: MatchupGame; league: string; event: string; moment: Moment; held: boolean; couchId: string; meId: string; onChanged: () => void }) {
  const write = useAnswerAsk(couchId, league);
  const [pending, setPending] = useState<Pending | null>(null);
  const [saving, setSaving] = useState(false);
  const going = useRef(false);
  const open = moment === "pre" && !a.game?.begun;
  const fromRead = a.game?.answers.find((p) => p.userId === meId)?.answer ?? null;
  const mine = pending ? pending.answer : fromRead;
  // Held on screen until the read says the same (never a flicker back between the save and the read).
  useEffect(() => {
    if (!pending || saving) return;
    const t = setTimeout(() => setPending(null), fromRead === pending.answer ? 0 : 8000);
    return () => clearTimeout(t);
  }, [pending, saving, fromRead]);
  const others = (a.game?.answers ?? []).filter((p) => p.userId !== meId);
  const people = (value: string) => [...(mine === value ? [{ userId: meId, name: "You" }] : []), ...others.filter((p) => p.answer === value)];
  const result = moment === "final" && !held ? askResult(a, g.sides) : null;
  const [away, home] = g.sides;

  const answer = async (value: string | null) => {
    if (going.current || !open) return;
    going.current = true;
    const was = mine;
    const next = value === null || was === value ? null : value;
    setPending({ id: a.id, answer: next });
    setSaving(true);
    const run = (v: string | null) => write({ event, team: home.id, id: a.id, answer: v, line: a.line }).then(onChanged);
    try {
      await run(next);
      // One undo a state (PFD's R10): a first answer's is Take back, on the row; a change's and a take-back's is the toast's.
      if (was !== null) {
        const label = a.answers.find((x) => x.value === next)?.label;
        toast(next && label ? `Changed to ${a.shape === "side" ? `the ${label}` : label}` : "Answer taken back", {
          undo: () => {
            setPending({ id: a.id, answer: was });
            void run(was).catch(() => toast("That didn't go through. Try again.", { quiet: true }));
          },
        });
      }
    } catch (e) {
      setPending(null);
      toast(/start|closed|lock/i.test((e as Error).message || "") ? "Locked at kickoff" : "That didn't go through. Try again.", { quiet: true });
    } finally {
      setSaving(false);
      going.current = false;
    }
  };

  // While it's on, how the total is going (a score: held, nothing); a part once it's over, its score.
  const total = a.id === "total" && moment === "live" && !held && g.sides.every((s) => s.score != null) ? `${(away.score ?? 0) + (home.score ?? 0)} so far` : null;
  const you = result && mine ? (result === mine ? "+1" : "0") : null;
  const nobody = result && !mine && !(a.game?.answers ?? []).some((p) => p.answer === result) ? "No one" : null;
  return (
    <div data-ask-row={a.id} data-ask-mine={mine ?? undefined} className="px-3 py-3">
      <div className="flex min-h-9 items-center gap-2">
        <b data-ask-question className="min-w-0 flex-1 text-[16px] font-semibold leading-tight">{a.ask}</b>
        {open && mine ? (
          <button type="button" data-ask-takeback onClick={() => void answer(null)} disabled={saving} className="nd-press relative inline-flex h-9 flex-none items-center rounded-[4px] px-2.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge after:absolute after:-inset-1.5 disabled:opacity-50">
            Take back
          </button>
        ) : you ? (
          <b data-ask-result={you === "+1" ? "right" : "wrong"} className={`type-num flex-none text-[19px] tabular-nums ${you === "+1" ? "text-good" : "text-muted-foreground"}`}>{you}</b>
        ) : nobody ? (
          <span data-ask-result="nobody" className="flex-none text-body-small text-muted-foreground">{nobody}</span>
        ) : total ? (
          <span data-ask-progress className="flex-none text-body-small font-semibold tabular-nums">{total}</span>
        ) : null}
      </div>
      {/* Two equal answers in one connected pair (the No White Blocks Rule: a lifted grey, never a white plate). */}
      <div className="mt-2 grid grid-cols-2 overflow-hidden rounded-[4px] outline-1 -outline-offset-1 outline-edge">
        {a.answers.map((x, i) => {
          const yours = mine === x.value;
          const right = result !== null && result === x.value;
          const lost = result !== null && !right;
          const cls = `relative flex min-h-[52px] flex-col items-start justify-center gap-1.5 px-3 py-2 text-left transition-[background-color,opacity] duration-200 ${i ? "border-l border-edge" : ""} ${
            right ? "bg-foreground/[0.08]" : yours && !lost ? "bg-foreground/[0.1] shadow-[inset_0_0_0_2px_var(--foreground)]" : open ? "bg-foreground/[0.03]" : ""
          } ${lost ? "opacity-55" : ""}`;
          const body = (
            <>
              <span className="flex w-full items-center justify-between gap-2">
                <AnswerLabel a={a} value={x.value} label={x.label} sides={g.sides} league={league} />
                {right && <Check className="size-4 flex-none stroke-[3] text-good" aria-label="Right" />}
              </span>
              <Faces people={people(x.value)} meId={meId} ticked={right} />
            </>
          );
          return open ? (
            <button
              key={x.value}
              type="button"
              data-ask-answer={x.value}
              aria-pressed={yours}
              aria-label={yours ? `Your answer: ${x.label}. Tap to take it back.` : `${a.ask} ${x.label}`}
              disabled={saving}
              onClick={() => void answer(x.value)}
              className={`nd-press ${cls} focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-100`}
            >
              {body}
            </button>
          ) : (
            <div key={x.value} data-ask-answer={x.value} className={cls}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The panel: before kickoff every question offered, then the fold; once it's begun, only the questions someone answered (an
 * unanswered offer is nothing to look at), and no fold. Solo or with nothing offered, nothing.
 */
export function MorePicks({ g, league, leagueName, event, moment, held, asks, couchId, meId, onChanged }: { g: MatchupGame; league: string; leagueName: string; event: string; moment: Moment; held: boolean; asks: MatchupAsk[]; couchId: string | null; meId: string; onChanged: () => void }) {
  const [folded, setFolded] = useState(true);
  const before = moment === "pre";
  const rows = before ? asks : asks.filter((a) => (a.game?.answers.length ?? 0) > 0);
  if (!couchId || !rows.length) return null;
  return (
    <section data-more-picks aria-labelledby="more-picks" className="mx-4 mt-6 overflow-hidden rounded-[4px] bg-secondary">
      <div className="flex items-baseline justify-between gap-3 px-3 pt-3">
        <h2 id="more-picks" className="type-caption text-[19px]">
          More picks
        </h2>
        {before && <span className="text-body-small text-muted-foreground">+1 each if right</span>}
      </div>
      <div className="divide-y divide-border">
        {rows.map((a) => (
          <AskRow key={a.id} a={a} g={g} league={league} event={event} moment={moment} held={held} couchId={couchId} meId={meId} onChanged={onChanged} />
        ))}
      </div>
      {before && (
        <div className="border-t border-border">
          <button type="button" data-more-ways aria-expanded={!folded} onClick={() => setFolded((f) => !f)} className="nd-press flex min-h-[52px] w-full items-center gap-2 px-3 text-left">
            <span className="min-w-0 flex-1 text-[16px] font-semibold">More ways to play</span>
            <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${folded ? "" : "rotate-180"}`} />
          </button>
          {!folded && (
            <div data-more-ways-open className="motion-safe:animate-[nd-fade-in_200ms_ease-out_both]">
              <StartRow league={league} leagueName={leagueName} event={event} moment={moment} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
