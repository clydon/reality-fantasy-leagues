"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { MatchupGame, MatchupTeam } from "../../data";
import { Avatar } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { Face } from "../../show/parts";
import { LEADER_STATS, askResult, partPoints } from "@/lib/sports/game-asks";
import { StartRow } from "./games";
import { useAnswerAsk, type MatchupAsk, type Moment } from "./model";
import { useLookRound } from "../../look-round";
import { usePerson } from "../../data";
import { colourOf } from "@/lib/people";
import type { LookId } from "@/lib/look-round";

// More picks (docs/design-round/matchup-r2-spec.md; first view: matchup-r2-first-view.md; the user, 2026-12-19: "more ways to
// predict/pick/play should be available on the screen..even if some is hidden under a collapsible section"). Beside who wins, the
// questions the game's own data offers ("More than 44 points in all?", "Who scores more in the 1st half?"), each answered in a tap: the
// pair's pick part at a smaller size, the couch's faces on each answer as they're made, Take back on the row once yours. Each is one
// quiet couch game (asks.ts), started by the first answer. One connected panel under who's favoured: its head says the payoff once;
// a fold, More ways to play, holds the rest as the same rows (most passing, rushing and receiving yards, each two leaders' plates;
// the 2nd half), then Start a game on this one (Pick a few, a draft, Squares). Locked at kickoff; while it's on, how the total is
// going and each leader's number so far; once it's over, the right answer lit and its faces ticked, "+1" or "0" for you (a most's from
// the engine's verdict, on the couch's read). Held: the faces only.

type Pending = { id: string; answer: string | null };

/** The couch's faces on one answer, yours first and ringed, three then "+N" (a size below the pair's: PFD's R7). */
function Faces({ people, meId, ticked, look = "today", pen }: { people: { userId: string; name: string }[]; meId: string; ticked: boolean; look?: LookId; pen?: string }) {
  const ordered = [...people.filter((p) => p.userId === meId), ...people.filter((p) => p.userId !== meId)];
  // The look round (dev only): yours ringed in A's white, B's lit amber on a rounder face that drops in, C's marker colour under it.
  const ring = look === "b" ? "outline-2 outline-offset-1 outline-(--lk-lit)" : look === "c" ? "" : "outline-2 outline-offset-1 outline-foreground";
  return (
    <span data-ask-faces className="flex min-h-5 max-w-full items-center justify-center gap-1">
      {ordered.slice(0, 3).map((p) => (
        <span key={p.userId} className={`${look === "b" ? "lk-drop rounded-[6px]" : "roll-in rounded-[3px]"} relative ${p.userId === meId ? ring : ""}`}>
          <span className={look === "b" ? "block overflow-hidden rounded-[6px]" : "block"}>
            <Avatar id={p.userId} name={p.name} size={20} />
          </span>
          {look === "c" && <span aria-hidden className="absolute -bottom-[5px] left-0.5 right-0.5 h-[2.5px] rounded-full" style={{ background: p.userId === meId ? pen : "color-mix(in oklab, var(--foreground) 22%, transparent)" }} />}
          {ticked && (
            <span aria-hidden className="absolute -bottom-1 -right-1 grid size-3 place-items-center rounded-full bg-good text-good-foreground">
              <Check className="size-2 stroke-[4]" />
            </span>
          )}
        </span>
      ))}
      {/* Who they are, as the pair names its faces (the user's rule: a face never says who someone is on its own; the cold read: a
          ringed square alone didn't say "me"): You first, then first names, on the faces' line. */}
      {ordered.length > 0 && (
        <span data-ask-names className="ml-0.5 min-w-0 truncate text-detail text-muted-foreground">
          {ordered.slice(0, 2).map((p) => (p.userId === meId ? "You" : p.name)).join(" · ")}
          {ordered.length > 2 ? ` +${ordered.length - 2}` : ""}
        </span>
      )}
    </span>
  );
}

function AnswerLabel({ a, value, label, sides, number }: { a: MatchupAsk; value: string; label: string; sides: [MatchupTeam, MatchupTeam]; number: string | null }) {
  // A leader (a most's answer): their headshot in a round crop (never a couch member's square face), surname and number (an athlete
  // is never a first name), and the number that matters now under it (the season's going in, the game's once it's on), muted.
  if (a.shape === "person") {
    const x = a.answers.find((v) => v.value === value);
    return (
      <span data-ask-person className="flex min-w-0 max-w-full items-center gap-2 text-left">
        {x?.photo ? (
          <Face src={x.photo} name={label} className="size-[30px] flex-none rounded-full bg-secondary" />
        ) : (
          <span aria-hidden className="type-num grid size-[30px] flex-none place-items-center rounded-full bg-secondary text-[12px] text-muted-foreground tabular-nums">
            {x?.jersey ?? label.slice(0, 1)}
          </span>
        )}
        <span className="min-w-0">
          <span className="flex min-w-0 items-baseline gap-1">
            <span className="type-caption truncate text-[16px] leading-none">{label}</span>
            {x?.jersey ? <span className="type-num flex-none text-detail leading-none font-normal text-muted-foreground tabular-nums">#{x.jersey}</span> : null}
          </span>
          {number && <span data-ask-number className="mt-0.5 block truncate text-detail leading-none text-muted-foreground tabular-nums">{number}</span>}
        </span>
      </span>
    );
  }
  // A team's name alone: no mark or team colour in the panel (the shape: the pair carries the teams; nothing here may outweigh it).
  const team = a.shape === "side" ? sides.find((s) => s.id === value) : null;
  return <span className="type-caption truncate text-[18px] leading-none">{team?.name ?? label}</span>;
}

// The look round (docs/design-round/look-round-shape.md; dev only): an answer pair in each look's own form. A: two halves meeting on
// the seam's slant, a team's half in its colour, yours lit with a white rule on top. B: two lit tiles in the board's well, yours with an
// amber rim and its bulbs on, the right one flipping to its lit side. C: the sheet's two boxes either side of a rule, yours ringed in
// your marker, what came true highlighted, a wrong pick of yours struck through.
const PAIR: Record<LookId, string> = {
  today: "overflow-hidden rounded-[4px] outline-1 -outline-offset-1 outline-edge",
  a: "gap-[3px]",
  b: "gap-1.5 rounded-[14px] bg-(--lk-well) p-1.5 shadow-[inset_0_2px_6px_rgba(0,0,0,.55)]",
  c: "border-y border-border",
};
const TAKE_BACK: Record<LookId, string> = {
  today: "rounded-[4px] outline-1 -outline-offset-1 outline-edge",
  a: "rounded-[2px] italic uppercase text-[12.5px] tracking-[0.03em] outline-1 -outline-offset-1 outline-edge",
  b: "rounded-full text-(--lk-lit) outline-[1.5px] -outline-offset-[1.5px] outline-(--lk-lit)/60",
  c: "underline decoration-2 underline-offset-4",
};
function cellOf(look: LookId, i: number, s: { right: boolean; lift: boolean; open: boolean }): string {
  if (look === "a") return `${s.right ? "shadow-[inset_0_3px_0_var(--good)]" : s.lift ? "shadow-[inset_0_3px_0_#fff]" : ""}`;
  if (look === "b")
    return `rounded-[10px] ${s.right ? "bg-[#1f4a52] shadow-[inset_0_0_0_2.5px_var(--good)]" : s.lift ? "bg-[#2e2c80] shadow-[inset_0_0_0_2.5px_var(--lk-lit),inset_0_2px_0_2.5px_rgba(255,255,255,.1)]" : "bg-[#24236a] shadow-[inset_0_2px_0_rgba(255,255,255,.08)]"}`;
  return `${i ? "border-l border-border" : ""}`;
}
/** A: a half in its team's colour (deep at rest, lit when yours or right), else the panel's; its inner edge on the seam's slant. */
function cellStyleA(i: number, color: string | null, lit: boolean): React.CSSProperties {
  const ok = !!color && /^[0-9a-f]{6}$/i.test(color);
  const bg = ok ? (lit ? `oklch(from #${color} clamp(0.46, l, 0.6) max(c, 0.1) h)` : `oklch(from #${color} clamp(0.22, calc(l * 0.62), 0.32) calc(c * 0.8) h)`) : lit ? "#222b40" : "var(--card)";
  return { background: bg, clipPath: i ? "polygon(8px 0,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)", marginLeft: i ? -5 : 0 };
}
/** C: your marker's ring, drawn around the answer as a hand draws it. */
function MarkerRing({ pen }: { pen: string }) {
  return (
    <svg aria-hidden viewBox="0 0 160 60" preserveAspectRatio="none" className="pointer-events-none absolute -inset-x-3 -inset-y-2 h-[calc(100%+16px)] w-[calc(100%+24px)] overflow-visible" style={{ color: pen }}>
      <path className="lk-draw" style={{ ["--lk-len" as string]: 460 }} d="M 26 8 C 70 0, 140 2, 154 22 C 162 40, 130 56, 80 57 C 34 58, 4 48, 5 30 C 6 14, 34 6, 72 5 C 92 4, 108 7, 118 11" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
/** C: a struck pick, the marker drawn across it. */
function MarkerStrike() {
  return (
    <svg aria-hidden viewBox="0 0 100 10" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-[-4px] top-1/2 h-2 w-[calc(100%+8px)] -translate-y-1/2 overflow-visible text-foreground/80">
      <path className="lk-draw" style={{ ["--lk-len" as string]: 120 }} d="M 2 6 C 30 3, 70 7, 98 4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function AskRow({ a, g, league, event, moment, held, couchId, meId, onChanged }: { a: MatchupAsk; g: MatchupGame; league: string; event: string; moment: Moment; held: boolean; couchId: string; meId: string; onChanged: () => void }) {
  const write = useAnswerAsk(couchId, league);
  const look = useLookRound();
  const me = usePerson(meId);
  const pen = colourOf(meId, me?.colour);
  const [pending, setPending] = useState<Pending | null>(null);
  const [saving, setSaving] = useState(false);
  const going = useRef(false);
  const open = moment === "pre" && !a.game?.begun;
  // Locked while it's on (the critique: a locked row neither said so nor answered a tap): a tap on it says so.
  const locked = moment === "live" && !held;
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
  // How it came out, once it's over and shown: the right answers ([] where none counted: a part tied, nobody with the stat), else
  // null. A most's is the engine's verdict on the couch's read; the total's and a part's are read off the final's line score.
  const result = moment === "final" && !held ? (a.shape === "person" ? (a.game?.result?.right ?? null) : ((r) => (r === null ? null : r === "none" ? [] : [r]))(askResult(a, g.sides))) : null;
  const [away, home] = g.sides;
  // A leader's number: the season's going in; once it's on and shown, the game's so far (the read's leaders: each side's top), the
  // game's at the final; held, none.
  const leaderKey = a.shape === "person" ? LEADER_STATS.find((c) => `most.${c.stat}` === a.id)?.key : undefined;
  const numberOf = (value: string): string | null => {
    if (a.shape !== "person") return null;
    if (moment === "pre") return a.answers.find((x) => x.value === value)?.stat ?? null;
    if (held || g.leadersOf !== "game") return null;
    return g.leaders.find((r) => r.key === leaderKey)?.sides.find((l) => l && `espn:${l.id}` === value)?.stat ?? null;
  };

  const answer = async (value: string | null) => {
    if (going.current || !open) return;
    going.current = true;
    // A new move puts away the last one's toast: an Undo only ever undoes the last thing done (PFD's round 2, finding 1).
    toast.dismiss();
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
        toast(next && label ? `${a.ask} ${label}` : "Pick taken back", {
          quiet: true,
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

  // While it's on, how the total is going (a score: held, nothing); a part once it's over, its score (a part to the end, the 2nd half,
  // is over only at the final).
  const word = a.ask.match(/ (\w+) in all\?$/)?.[1] ?? "points";
  const partOver = !!a.periods && !a.toEnd && (away.lines.length > a.periods[1] || (away.lines.length === a.periods[1] && /half/i.test(g.detail ?? "")));
  const partScore = partPoints(a, g.sides);
  const total =
    moment !== "live" || held
      ? null
      : a.id === "total" && g.sides.every((s) => s.score != null)
        ? `${(away.score ?? 0) + (home.score ?? 0)} ${word} so far`
        : partOver && partScore
          ? `${partScore[0]}–${partScore[1]} after the ${a.make.words.label.toLowerCase()}`
          : null;
  // Why it was right, on its plate: the total's and a part's score; a most's number is on every plate already (the game's), so only
  // where the read hasn't the right one's, the verdict's.
  const outcome =
    result === null
      ? null
      : a.id === "total"
        ? `${(away.score ?? 0) + (home.score ?? 0)} in all`
        : a.shape === "person"
          ? result.some((r) => numberOf(r)) || a.game?.result?.value == null
            ? null
            : `${a.game.result.value.toLocaleString("en-US")}${/yards$/.test(a.ask.replace(/\?$/, "")) ? " yds" : ""}`
          : partScore
            ? `${partScore[0]}–${partScore[1]}`
            : null;
  const you = result && result.length && mine ? (result.includes(mine) ? "+1 pt" : "0 pts") : null;
  const nobody = result === null ? null : !result.length ? (a.shape === "side" ? "Tied" : "No one") : !mine && !(a.game?.answers ?? []).some((p) => result.includes(p.answer)) ? "No one" : null;
  return (
    <div data-ask-row={a.id} data-ask-mine={mine ?? undefined} className="pb-7 pt-6">
      <div className="flex min-h-9 items-center gap-2">
        <b data-ask-question className="min-w-0 flex-1 text-[16px] font-semibold leading-tight">{a.ask}</b>
        {open && mine ? (
          <button type="button" data-ask-takeback onClick={() => void answer(null)} disabled={saving} className={`nd-press relative inline-flex h-8 flex-none items-center px-2.5 text-body-small font-bold after:absolute after:-inset-1.5 disabled:opacity-50 ${TAKE_BACK[look]}`}>
            Take back
          </button>
        ) : you ? (
          <b data-ask-result={you === "+1 pt" ? "right" : "wrong"} className={`${look === "today" ? "type-num" : "lk-num"} flex-none text-[19px] tabular-nums ${you === "+1 pt" ? "text-good" : "text-muted-foreground"}`}>{you}</b>
        ) : nobody ? (
          <span data-ask-result="nobody" className="flex-none text-body-small text-muted-foreground">{nobody}</span>
        ) : total ? (
          <span data-ask-progress className="flex-none text-body-small font-semibold tabular-nums">{total}</span>
        ) : null}
      </div>
      {/* Two equal answers in one connected pair (the No White Blocks Rule: a lifted grey, never a white plate). */}
      <div className={`mt-2 grid grid-cols-2 ${PAIR[look]}`}>
        {a.answers.map((x, i) => {
          const yours = mine === x.value;
          const right = result !== null && result.includes(x.value);
          const lost = result !== null && !right;
          // A leader's plate is a line taller (the headshot, the number under the name): a closer gap keeps it near the others (≤ 72px).
          const lift = yours && !lost && !held;
          // A leader's half wears their team's colour too (the read lists the away team's leader first).
          const team = a.shape === "side" ? g.sides.find((s) => s.id === x.value) : a.shape === "person" ? (g.sides[i] ?? null) : null;
          const cls =
            look === "today"
              ? `relative flex min-h-[56px] flex-col items-center justify-center ${a.shape === "person" ? "gap-1" : "gap-1.5"} px-3 py-2 text-center transition-[background-color,opacity] duration-200 ${i ? "border-l border-edge" : ""} ${
                  right ? "bg-foreground/[0.08]" : lift ? "bg-foreground/[0.1] shadow-[inset_0_0_0_2px_var(--foreground)]" : open ? "bg-foreground/[0.03]" : ""
                } ${lost ? "opacity-55" : ""}`
              : `relative flex min-h-[58px] flex-col items-center justify-center ${a.shape === "person" ? "gap-1" : "gap-1.5"} px-3 py-2.5 text-center transition-[background-color,box-shadow,opacity] duration-200 ${lost ? "opacity-55" : ""} ${cellOf(look, i, { right, lift, open })} ${right && look === "b" ? "lk-flip" : ""}`;
          const cellStyle = look === "a" ? cellStyleA(i, team?.color ?? null, right || lift) : undefined;
          const body = (
            <>
              <span className="relative flex max-w-full items-center justify-center gap-1.5">
                {look === "c" && right && <span aria-hidden className="lk-swipe absolute -inset-x-2 bottom-[-3px] top-[30%] rounded-[2px] bg-(--lk-hi)/30" />}
                {look === "c" && yours && !held && <MarkerRing key={`${x.value}${result ? "r" : ""}`} pen={pen} />}
                <span className="relative flex min-w-0 items-center justify-center gap-1.5">
                  <AnswerLabel a={a} value={x.value} label={x.label} sides={g.sides} number={numberOf(x.value)} />
                  {right && <Check className="size-4 flex-none stroke-[3] text-good" aria-label="Right" />}
                </span>
                {look === "c" && lost && yours && <MarkerStrike />}
              </span>
              {look === "b" && (open || right) && (
                <span aria-hidden className="flex gap-[5px]">
                  {[0, 1, 2].map((k) => (
                    <i key={`${k}${lift || right}`} className={`size-[4px] rounded-full ${lift || right ? "lk-bulb bg-(--lk-lit)" : "bg-black/35"}`} style={lift || right ? { animationDelay: `${k * 40}ms` } : undefined} />
                  ))}
                </span>
              )}
              {/* Why it was right, on it ("51 in all", "13–10"): the row's end says only what it was worth to you. */}
              {right && outcome && <span data-ask-outcome className="text-detail font-semibold tabular-nums">{outcome}</span>}
              <Faces people={people(x.value)} meId={meId} ticked={right} look={look} pen={pen} />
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
              style={cellStyle}
            >
              {body}
            </button>
          ) : locked ? (
            <button key={x.value} type="button" data-ask-answer={x.value} aria-disabled onClick={() => toast.quiet("Locked at kickoff")} className={cls} style={cellStyle}>
              {body}
            </button>
          ) : (
            <div key={x.value} data-ask-answer={x.value} className={cls} style={cellStyle}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * The panel: before kickoff the open questions (the total, the 1st half), then the fold with the rest and Start a game on this one;
 * once it's begun, only the questions someone answered (an unanswered offer is nothing to look at), folded or not, and no fold. Solo
 * or with nothing offered, nothing.
 */
export function MorePicks({ g, league, leagueName, event, moment, held, asks, couchId, meId, onChanged }: { g: MatchupGame; league: string; leagueName: string; event: string; moment: Moment; held: boolean; asks: MatchupAsk[]; couchId: string | null; meId: string; onChanged: () => void }) {
  const [folded, setFolded] = useState(true);
  const fold = useRef<HTMLDivElement>(null);
  // Opened at the view's bottom edge, its first row would land out of sight: brought into view (PFD's round 2, finding 8).
  useEffect(() => {
    if (!folded) (fold.current?.firstElementChild ?? fold.current)?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [folded]);
  const before = moment === "pre";
  const rows = before ? asks.filter((a) => !a.folded) : asks.filter((a) => (a.game?.answers.length ?? 0) > 0);
  const inFold = before ? asks.filter((a) => a.folded) : [];
  if (!couchId || (!rows.length && !inFold.length)) return null;
  return (
    // No outer box (the shape: the answers are outlined already; a box would nest them): the page's list, hairlines between.
    <section data-more-picks aria-labelledby="more-picks" className="mx-4 mt-8">
      <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
        <h2 id="more-picks" className="type-caption text-[19px]">
          More picks
        </h2>
        {before ? <span className="text-body-small text-muted-foreground">+1 each if right</span> : moment === "live" && !held ? <span data-more-locked className="text-body-small text-muted-foreground">Locked at kickoff</span> : null}
      </div>
      <div className="divide-y divide-border">
        {rows.map((a) => (
          <AskRow key={a.id} a={a} g={g} league={league} event={event} moment={moment} held={held} couchId={couchId} meId={meId} onChanged={onChanged} />
        ))}
      </div>
      {before && (
        <div className="border-y border-border">
          <button type="button" data-more-ways aria-expanded={!folded} onClick={() => {
              toast.dismiss();
              setFolded((f) => !f);
            }} className="nd-press flex min-h-14 w-full items-center gap-2 text-left">
            <span className="min-w-0 flex-1 text-[16px] font-semibold">More ways to play</span>
            <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground transition-transform duration-200 motion-reduce:transition-none ${folded ? "" : "rotate-180"}`} />
          </button>
          {!folded && (
            <div ref={fold} data-more-ways-open className="border-t border-border motion-safe:animate-[nd-fade-in_200ms_ease-out_both]">
              {inFold.length > 0 && (
                <div className="divide-y divide-border">
                  {inFold.map((a) => (
                    <AskRow key={a.id} a={a} g={g} league={league} event={event} moment={moment} held={held} couchId={couchId} meId={meId} onChanged={onChanged} />
                  ))}
                </div>
              )}
              {/* Last: a longer game on this one (Pick a few, a draft, Squares). */}
              <div className={`-mx-4 ${inFold.length ? "border-t border-border" : ""}`}>
                <StartRow league={league} leagueName={leagueName} event={event} moment={moment} />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
