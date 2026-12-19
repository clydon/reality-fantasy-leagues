"use client";

import { useRef, useState } from "react";
import { Check, Eye } from "lucide-react";
import { answersApi, type MatchupCouchGame, type MatchupGame, type MatchupTeam } from "../../data";
import { Avatar } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { TeamMark } from "../parts";
import { periodOf } from "../scorebug";
import { clockOf, dayOf } from "../scores";
import { SplitBar } from "./split-bar";
import { usePickWriters, type Moment } from "./model";

// The matchup's hero (docs/design-round/matchup-spec.md: the matchup head, a pick row and the couch's picks, which before kickoff are one
// thing: the two teams ARE the pick, so each team is said once). Two sides facing, each its mark, name and record (a result: held, none),
// the couch's faces on the side they picked, one a person across every couch game here; between them the moment (kickoff, the score and
// clock, Final; held: when it started, never the clock); under them the couch's split as one bar once two have picked. Before kickoff a
// tap on a side is your pick in every couch game you're in on this game that asks who wins (the spec's one pick, every game it counts
// in); in none, it starts or joins the couch's Call it. Its payoff and where it counts are said before the tap; Undo after.

export type Picker = { userId: string; name: string; side: string; you: boolean };

/** Everyone's pick you may see, one a person (the first game's that has them: the read lists a call first). */
export function pickersOf(games: MatchupCouchGame[], meId: string): Picker[] {
  const seen = new Map<string, Picker>();
  for (const g of games)
    for (const p of g.picks) {
      const id = p.userId ?? `seat:${p.name}`;
      if (!seen.has(id)) seen.set(id, { userId: id, name: p.you ? "You" : p.name, side: p.side, you: p.you || p.userId === meId });
    }
  return [...seen.values()];
}

const SIDE_KINDS = new Set(["call", "week", "pick"]);

/** What a pick here writes to: every game you're in that asks who wins this one and is still open; in none, the couch's Call it. */
export function pickPlan(games: MatchupCouchGame[], couchId: string | null) {
  const mineIn = games.filter((g) => g.you.playing && SIDE_KINDS.has(g.kind));
  const targets = mineIn.filter((g) => g.you.open && (g.kind !== "pick" || !!g.question));
  const call = games.find((g) => g.kind === "call") ?? null;
  const viaCall = !mineIn.length && !!couchId;
  const picks = [...new Set(mineIn.map((g) => g.you.pick).filter((p): p is string => !!p))];
  return { mineIn, targets, call, viaCall, mine: picks.length === 1 ? picks[0] : (picks[0] ?? null), differ: picks.length > 1 };
}

/** "Call it", "Week 12 Pick'em", "Riley's Pick'em": a game here by what people call it. */
export function gameName(g: MatchupCouchGame, week: string | null): string {
  if (g.kind === "call") return "Call it";
  if (g.kind === "week") return week ? `${week} Pick'em` : "the week's Pick'em";
  const kind = (g.join.gameName || g.join.name).replace(/\s*·.*$/, "");
  return g.join.runners[0] ? `${g.join.runners[0]}'s ${kind}` : kind;
}

function Side({ t, league, faces, held, mine, canPick, busy, onPick, won }: { t: MatchupTeam; league: string; faces: Picker[]; held: boolean; mine: boolean; canPick: boolean; busy: boolean; onPick: () => void; won: boolean | null }) {
  const lost = won === false;
  const body = (
    <>
      {/* Your side's lift: the lighter grey with a bone edge (the No White Blocks Rule), fading in under the content. */}
      <span aria-hidden className={`pointer-events-none absolute inset-0 rounded-[4px] bg-foreground/[0.09] outline-2 -outline-offset-2 outline-foreground transition-opacity duration-200 ease-out motion-reduce:transition-none ${mine ? "opacity-100" : "opacity-0"}`} />
      <span className={`relative transition-opacity duration-300 ${lost ? "opacity-55" : ""}`}>
        <TeamMark abbr={t.abbreviation} color={t.color} size="lg" team={`team:${league}:${t.id}`} />
      </span>
      <span className={`type-caption relative mt-2 flex items-center gap-1 text-[24px] leading-none ${lost ? "text-muted-foreground" : ""}`}>
        {t.name}
        {won && <Check className="size-5 stroke-[3] text-good" aria-label="Won" />}
      </span>
      <span className="relative mt-1 h-4 text-detail tabular-nums text-muted-foreground">{!held && t.record ? t.record : ""}</span>
      <span data-matchup-faces={t.id} className="relative mt-2 flex min-h-[26px] flex-wrap justify-center gap-1">
        {faces.map((f) => (
          <span key={f.userId} className={`roll-in rounded-[3px] ${f.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`} title={f.name}>
            <Avatar id={f.userId} name={f.name} size={24} />
          </span>
        ))}
      </span>
    </>
  );
  const cls = "relative flex min-w-0 flex-col items-center rounded-[4px] px-1 pb-3 pt-3 text-center";
  if (!canPick) return <div data-matchup-side={t.id} className={cls}>{body}</div>;
  return (
    <button
      type="button"
      data-matchup-pick={t.id}
      aria-pressed={mine}
      aria-label={mine ? `Your pick: the ${t.name}. Tap to take it back.` : `Pick the ${t.name}`}
      disabled={busy}
      onClick={onPick}
      className={`nd-press ${cls} focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-100`}
    >
      {body}
    </button>
  );
}

/** The middle of the head: what the moment says. Held: when it started, never the clock or a count (decisions.md 2026-11-22). */
function Middle({ g, league, moment, held }: { g: MatchupGame; league: string; moment: Moment; held: boolean }) {
  if (moment === "pre")
    return (
      <span data-matchup-when className="flex flex-col items-center gap-0.5 text-center">
        <b className="type-caption text-[17px] text-muted-foreground">{g.at ? dayOf(g.at) : "Time to be set"}</b>
        {g.at && <b className="type-num text-[26px] leading-none tabular-nums">{clockOf(g.at)}</b>}
        {g.network && <span className="text-detail text-muted-foreground">{g.network}</span>}
      </span>
    );
  if (held)
    return (
      <span data-matchup-held className="flex flex-col items-center gap-1 text-center">
        <Eye className="size-5" aria-hidden />
        <b className="text-detail font-semibold">Started</b>
        {g.at && <span className="text-detail text-muted-foreground">{clockOf(g.at)}</span>}
      </span>
    );
  const [a, h] = g.sides;
  const clock = moment === "live" ? liveClock(g, league) : null;
  return (
    <span data-matchup-score className="flex flex-col items-center gap-1 text-center">
      <span className="flex items-baseline gap-2">
        <b key={`a${a.score}`} className={`count-roll type-num text-[44px] leading-none tabular-nums ${moment === "final" && a.winner === false ? "text-muted-foreground" : ""}`}>{a.score ?? 0}</b>
        <span aria-hidden className="text-muted-foreground">–</span>
        <b key={`h${h.score}`} className={`count-roll type-num text-[44px] leading-none tabular-nums ${moment === "final" && h.winner === false ? "text-muted-foreground" : ""}`}>{h.score ?? 0}</b>
      </span>
      {moment === "final" ? (
        <b className="type-caption text-[15px]">{g.detail && /OT/i.test(g.detail) ? "Final · OT" : "Final"}</b>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-detail font-bold">
          <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
          {clock}
        </span>
      )}
    </span>
  );
}

function liveClock(g: MatchupGame, league: string): string {
  // "4:12 - 1st" → "Q1 4:12"; "Halftime" as is.
  const m = /^(\d{1,2}:\d{2})\s*-\s*(\d)(?:st|nd|rd|th)/.exec(g.detail ?? "");
  if (m) return `${periodOf(league, Number(m[2]), false, null).short} ${m[1]}`;
  return g.detail ?? "Live";
}

export function MatchupHero({ g, league, event, moment, held, games, meId, couchId, week, onChanged }: { g: MatchupGame; league: string; event: string; moment: Moment; held: boolean; games: MatchupCouchGame[]; meId: string; couchId: string | null; week: string | null; onChanged: () => void }) {
  const [away, home] = g.sides;
  const plan = pickPlan(games, couchId);
  const write = usePickWriters(league, couchId);
  // The tap shows at once (human guards: every tap answers at once); the reads catch up, and a refusal puts it back.
  const [pending, setPending] = useState<{ side: string | null } | null>(null);
  const going = useRef(false);
  const before = moment === "pre";
  const canPick = before && !!couchId && (plan.targets.length > 0 || plan.viaCall);
  const mine = pending ? pending.side : plan.mine;
  const all = pickersOf(games, meId);
  const shown = pending
    ? [...all.filter((p) => !p.you), ...(pending.side ? [{ userId: meId, name: "You", side: pending.side, you: true }] : [])]
    : all;
  const facesOf = (side: string) => [...shown.filter((p) => p.side === side && p.you), ...shown.filter((p) => p.side === side && !p.you)];
  const counts: [number, number] = [facesOf(away.id).length, facesOf(home.id).length];
  const winner = moment === "final" && !held ? (g.sides.find((s) => s.winner)?.id ?? null) : null;
  const where = plan.targets.length ? plan.targets.map((x) => gameName(x, week)) : plan.viaCall ? [plan.call ? "the couch's Call it" : "a Call it for the couch"] : [];

  const pick = async (side: string) => {
    if (going.current || !canPick) return;
    going.current = true;
    const was = mine;
    const next = was === side ? null : side;
    setPending({ side: next });
    const run = async (s: string | null) => {
      const jobs = plan.targets.length
        ? plan.targets.map((t) =>
            t.kind === "call" ? write.call(event, home.id, s) : t.kind === "week" ? write.week(event, s) : answersApi.answer(t.seasonId, t.leagueId, t.episode, { [t.question!]: s })
          )
        : [write.call(event, home.id, s)];
      await Promise.all(jobs);
      onChanged();
    };
    try {
      await run(next);
      const team = g.sides.find((x) => x.id === side)!;
      toast(next ? `Picked the ${team.name}` : "Pick taken back", { undo: () => void run(was).catch(() => toast("That didn't go through. Try again.", { quiet: true })) });
    } catch (e) {
      const why = (e as Error).message || "";
      toast(/start|kickoff|closed|lock/i.test(why) ? "Locked at kickoff" : "Your pick didn't go through. Try again.", { quiet: true });
    } finally {
      setPending(null);
      going.current = false;
    }
  };

  const yourResult = winner && plan.mine ? (plan.mine === winner ? "right" : "wrong") : null;
  return (
    <section data-matchup-hero aria-label={`${away.name} at ${home.name}`} className="px-4">
      <div className="grid grid-cols-[1fr_minmax(92px,auto)_1fr] items-start gap-1">
        <Side t={away} league={league} faces={facesOf(away.id)} held={held} mine={mine === away.id} canPick={canPick} busy={!!pending} onPick={() => void pick(away.id)} won={winner ? winner === away.id : null} />
        <div className="flex min-h-[132px] items-center justify-center pt-3">
          <Middle g={g} league={league} moment={moment} held={held} />
        </div>
        <Side t={home} league={league} faces={facesOf(home.id)} held={held} mine={mine === home.id} canPick={canPick} busy={!!pending} onPick={() => void pick(home.id)} won={winner ? winner === home.id : null} />
      </div>
      {!before && counts[0] + counts[1] >= 2 && (
        <div data-matchup-split className="mt-1">
          <SplitBar label="The couch" shown={[String(counts[0]), String(counts[1])]} value={counts} colours={[away.color, home.color]} even />
        </div>
      )}
      {/* What a tap does, said before it: the payoff and where it counts; the lock once, as a time. */}
      {canPick && (
        <p data-matchup-payoff className="mt-2 text-center text-body-small text-muted-foreground">
          {plan.viaCall ? (
            <>
              <b className="font-semibold text-foreground">{plan.call ? "Joins the couch's Call it" : "Starts a Call it for the couch"}</b> · +1 if right
            </>
          ) : where.length > 1 ? (
            <>
              <b className="font-semibold text-foreground">Counts in {where.length} games</b> · +{plan.targets[0]?.points ?? 1} each
            </>
          ) : (
            <>
              <b className="font-semibold text-foreground">Counts in {where[0]}</b> · +{plan.targets[0]?.points ?? 1} if right
            </>
          )}
        </p>
      )}
      {before && plan.differ && <p className="mt-1 text-center text-detail text-muted-foreground">Your picks differ between games: a tap sets them all</p>}
      {yourResult && (
        <p data-matchup-result={yourResult} className="mt-2 text-center text-body-small">
          {yourResult === "right" ? (
            <b className="font-semibold text-good">You called it · +1{plan.mineIn.length > 1 ? " in both" : ""}</b>
          ) : (
            <span className="text-muted-foreground">You had the {g.sides.find((s) => s.id === plan.mine)?.name}</span>
          )}
        </p>
      )}
    </section>
  );
}
