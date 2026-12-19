"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lock } from "lucide-react";
import { answersApi, type MatchupCouchGame, type MatchupGame, type MatchupTeam } from "../../data";
import { Avatar } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { TeamMark } from "../parts";
import { periodOf } from "../scorebug";
import { clockOf, dayOf } from "../scores";
import { usePickWriters, type Moment } from "./model";
import { useLookRound } from "../../look-round";
import { LookMiddle, LookSide } from "./hero-looks";

// The matchup's hero (docs/design-round/matchup-spec.md: the matchup head, a pick row and the couch's picks, which before kickoff are one
// thing: the two teams ARE the pick, so each team is said once). Two sides facing, each its mark, name and record (a result: held, none),
// the couch's faces and first names on the side they picked, one a person across every couch game here; between them the moment
// (kickoff; the score and clock; held, "Started" and its time in the kickoff's own shape, never the clock). Before kickoff both sides
// rest on a quiet plate, two equal buttons (the check: they didn't read as buttons), and a tap is your pick in every couch game you're
// in on this game that asks who wins (the spec's one pick, every game it counts in); in none, it starts or joins the couch's Call it.
// Its reach and payoff are said before the tap; Undo after. Once it's final and shown, the winner's side takes the lift, its faces a
// tick each, the loser's side dims, and one line says how it went for you.

export type Picker = { userId: string; name: string; side: string; you: boolean };

/** Everyone's pick you may see, one a person (the first game's that has them: the read lists a call first). */
export function pickersOf(games: MatchupCouchGame[], meId: string): Picker[] {
  const seen = new Map<string, Picker>();
  for (const g of games)
    for (const p of g.picks) {
      const id = p.userId ?? `seat:${p.name}`;
      if (!seen.has(id)) seen.set(id, { userId: id, name: p.you || p.userId === meId ? "You" : p.name, side: p.side, you: p.you || p.userId === meId });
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

/** First names, yours as You first, three then "+N" (the user's rule: a face never says who someone is on its own). */
const namesOf = (faces: Picker[]) => (faces.length ? `${faces.slice(0, 3).map((f) => f.name).join(" · ")}${faces.length > 3 ? ` +${faces.length - 3}` : ""}` : "");

type SideState = "open" | "picked" | "plain" | "won" | "lost";

function Side({ t, league, faces, recordShown, state, mine, ball, busy, tab, onPick }: { t: MatchupTeam; league: string; faces: Picker[]; recordShown: boolean; state: SideState; mine: boolean; ball: boolean; busy: boolean; tab: false | "open" | "locked"; onPick: (() => void) | null }) {
  const dim = state === "lost";
  const body = (
    <>
      {/* Before kickoff both sides rest on a quiet plate; yours takes the lighter grey lift with a bone edge (the No White Blocks Rule),
          fading in under the finger. After a final the winner's side keeps the lift; your pick, if it lost, a hairline. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-0 rounded-[4px] transition-[background-color,outline-color] duration-200 ease-out motion-reduce:transition-none ${
          state === "picked"
            ? "bg-foreground/[0.1] outline-2 -outline-offset-2 outline-foreground"
            : state === "open"
              ? "bg-foreground/[0.04] outline-1 -outline-offset-1 outline-edge"
              : state === "won"
                ? "bg-foreground/[0.08]"
                : mine && state === "lost"
                  ? "outline-1 -outline-offset-1 outline-edge"
                  : ""
        }`}
      />
      {/* Yours, in a word on the plate's edge (the brief: a lift alone read as a form field); never a tick, which means counted or
          right (PFD's R8). Before kickoff only. */}
      {tab && (
        <span data-matchup-yours className="roll-in absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[3px] bg-background px-1.5 text-[11px] font-bold uppercase leading-4 tracking-[0.06em] outline-1 -outline-offset-1 outline-foreground">
          {tab === "locked" && <Lock aria-hidden className="-mt-px mr-1 inline size-2.5 stroke-[3]" />}
          Your pick
        </span>
      )}
      <span className={`relative transition-opacity duration-300 ${dim ? "opacity-50" : ""}`}>
        <TeamMark abbr={t.abbreviation} color={t.color} size="lg" team={`team:${league}:${t.id}`} />
      </span>
      <span className={`type-caption relative mt-2 flex items-center gap-1.5 text-[24px] leading-none ${dim ? "text-muted-foreground" : ""}`}>
        {ball && <span aria-label="Has the ball" className="inline-block size-0 border-y-[5px] border-l-[7px] border-y-transparent border-l-foreground" />}
        {t.name}
        {state === "won" && <Check className="size-5 stroke-[3] text-good" aria-label="Won" />}
      </span>
      <span className="relative mt-1 h-4 text-detail tabular-nums text-muted-foreground">
        {recordShown && t.record ? <span className="motion-safe:animate-[nd-fade-in_300ms_ease-out_both]">{t.record}</span> : null}
      </span>
      <span data-matchup-faces={t.id} className={`relative mt-2 flex min-h-[26px] flex-wrap justify-center gap-1 transition-opacity duration-300 ${dim ? "opacity-50" : ""}`}>
        {faces.map((f) => (
          <span key={f.userId} className={`roll-in relative rounded-[3px] ${f.you ? "outline-2 outline-offset-1 outline-foreground" : ""}`}>
            <Avatar id={f.userId} name={f.name} size={24} />
            {state === "won" && (
              <span aria-hidden className="absolute -bottom-1 -right-1 grid size-3.5 place-items-center rounded-full bg-good text-good-foreground">
                <Check className="size-2.5 stroke-[4]" />
              </span>
            )}
          </span>
        ))}
      </span>
      <span data-matchup-names={t.id} className={`relative mt-1 min-h-4 max-w-full truncate text-detail ${dim ? "text-muted-foreground/70" : "text-muted-foreground"}`}>
        {namesOf(faces)}
      </span>
    </>
  );
  const cls = "relative flex min-w-0 flex-col items-center rounded-[4px] px-1 pb-2.5 pt-3 text-center";
  if (!onPick) return <div data-matchup-side={t.id} className={cls}>{body}</div>;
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

/** The middle of the head: what the moment says. Held: "Started" and its time in the kickoff's own shape (one footprint, nothing
 *  that reads as a score), never the clock or a count (decisions.md 2026-11-22). */
function Middle({ g, league, moment, held }: { g: MatchupGame; league: string; moment: Moment; held: boolean }) {
  if (moment === "pre" || held)
    return (
      <span data-matchup-when={held ? "held" : "pre"} className="flex flex-col items-center gap-0.5 text-center">
        <b className="type-caption text-[17px] text-muted-foreground">{held ? "Started" : g.at ? dayOf(g.at) : "Time to be set"}</b>
        {g.at && <b className="type-num text-[26px] leading-none tabular-nums">{clockOf(g.at)}</b>}
        {!held && g.network && <span className="text-detail text-muted-foreground">{g.network}</span>}
      </span>
    );
  const [a, h] = g.sides;
  return (
    <span data-matchup-score className="flex flex-col items-center gap-1.5 text-center">
      <span className="flex items-center gap-2">
        <b key={`a${a.score}`} className={`count-roll type-num text-[52px] leading-none tabular-nums ${moment === "final" && a.winner === false ? "text-muted-foreground" : ""}`}>{a.score ?? 0}</b>
        <span aria-hidden className="h-[3px] w-3 rounded-full bg-muted-foreground" />
        <b key={`h${h.score}`} className={`count-roll type-num text-[52px] leading-none tabular-nums ${moment === "final" && h.winner === false ? "text-muted-foreground" : ""}`}>{h.score ?? 0}</b>
      </span>
      {moment === "final" ? (
        <b className="type-caption text-[15px]">{g.detail && /OT/i.test(g.detail) ? "Final · OT" : "Final"}</b>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-detail font-bold">
          <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
          {liveClock(g, league)}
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

/** Where a pick went, said as done (the cold read: game names with a tick beside Take back read as buttons still to press, and nothing
 *  said it saved): "✓ Saved in Call it and Pick'em", "Saved in 3 games" past two so it never wraps; "Saving…" until it lands. Then Take
 *  back, the same small part on every pick (the shape: 32 px, a 44 px tap). */
export function Where({ names, saving, onTakeBack }: { names: string[]; saving: boolean; onTakeBack: () => void }) {
  const look = useLookRound();
  // The look round (dev only): Take back in each look's own small form (asks.tsx's row Take back matches).
  const tb = look === "a" ? "rounded-[2px] italic uppercase text-[12.5px] tracking-[0.03em] outline-1 -outline-offset-1 outline-edge" : look === "b" ? "rounded-full text-(--lk-lit) outline-[1.5px] -outline-offset-[1.5px] outline-(--lk-lit)/60" : look === "c" ? "underline decoration-2 underline-offset-4" : "rounded-[4px] outline-1 -outline-offset-1 outline-edge";
  // The week is in the top bar: here a week's Pick'em is "Pick'em".
  const short = names.map((n) => n.replace(/^Week \d+ /, ""));
  const said = short.length > 2 ? `${short.length} games` : short.join(" and ");
  return (
    <div data-matchup-where={saving ? "saving" : "saved"} className="mt-2 flex min-h-11 items-center justify-center gap-x-3 text-body-small">
      <span data-matchup-where-games={short.join("|")} className="inline-flex min-w-0 items-center gap-1 truncate font-semibold">
        {saving ? (
          <span className="text-muted-foreground">Saving…</span>
        ) : (
          <>
            <Check aria-hidden className="chip-land size-4 flex-none stroke-[3]" />
            <span className="truncate">Saved in {said}</span>
          </>
        )}
      </span>
      <button type="button" data-matchup-takeback onClick={onTakeBack} disabled={saving} className={`nd-press relative inline-flex h-8 flex-none items-center px-2.5 font-bold after:absolute after:-inset-1.5 disabled:opacity-50 ${tb}`}>
        Take back
      </button>
    </div>
  );
}

export function MatchupHero({ g, league, event, moment, held, recordsHeld, games, meId, couchId, week, onChanged }: { g: MatchupGame; league: string; event: string; moment: Moment; held: boolean; recordsHeld: boolean; games: MatchupCouchGame[]; meId: string; couchId: string | null; week: string | null; onChanged: () => void }) {
  const [away, home] = g.sides;
  const plan = pickPlan(games, couchId);
  const write = usePickWriters(league, couchId);
  // The tap shows at once (human guards: every tap answers at once); it holds until the read says the same (never a flicker back to the
  // old side between the save and the read), and a refusal puts it back.
  const [pending, setPending] = useState<{ side: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const going = useRef(false);
  const before = moment === "pre";
  const canPick = before && !!couchId && (plan.targets.length > 0 || plan.viaCall);
  const mine = pending ? pending.side : plan.mine;
  useEffect(() => {
    if (!pending || saving) return;
    const t = setTimeout(() => setPending(null), plan.mine === pending.side ? 0 : 8000);
    return () => clearTimeout(t);
  }, [pending, saving, plan.mine]);
  const all = pickersOf(games, meId);
  const shown = pending ? [...all.filter((p) => !p.you), ...(pending.side ? [{ userId: meId, name: "You", side: pending.side, you: true }] : [])] : all;
  const facesOf = (side: string) => [...shown.filter((p) => p.side === side && p.you), ...shown.filter((p) => p.side === side && !p.you)];
  const winner = moment === "final" && !held ? (g.sides.find((s) => s.winner)?.id ?? null) : null;
  const where = plan.targets.length ? plan.targets.map((x) => gameName(x, week)) : [];
  const stateOf = (id: string): SideState => (canPick ? (mine === id ? "picked" : "open") : winner ? (winner === id ? "won" : "lost") : mine === id && !held ? "picked" : "plain");

  const pick = async (side: string | null) => {
    if (going.current || !canPick) return;
    going.current = true;
    // A new move puts away the last one's toast: an Undo only ever undoes the last thing done.
    toast.dismiss();
    const was = mine;
    const next = side === null || was === side ? null : side;
    setPending({ side: next });
    setSaving(true);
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
      const team = g.sides.find((x) => x.id === next);
      // One undo a state (PFD's R10): a first pick's is Take back, on screen; a change's and a take-back's is the toast's, since Take
      // back can't put the side you had back.
      const undo = () => {
        setPending({ side: was });
        void run(was).catch(() => toast("That didn't go through. Try again.", { quiet: true }));
      };
      if (was !== null) toast(next && team ? `Changed to the ${team.name}` : "Pick taken back", { undo, quiet: true });
    } catch (e) {
      setPending(null);
      const why = (e as Error).message || "";
      toast(/start|kickoff|closed|lock/i.test(why) ? "Locked at kickoff" : "Your pick didn't go through. Try again.", { quiet: true });
    } finally {
      setSaving(false);
      going.current = false;
    }
  };

  // "Your pick" on your side: before kickoff, and while it's on with a lock (the cold read: live, nothing said it was still yours or
  // locked). Not held (a pick is no spoiler, but the hero then shows nothing of the game's moment) and not once it's over (the line says
  // how it went).
  const yoursTab = (id: string): false | "open" | "locked" => (mine !== id ? false : canPick ? "open" : moment === "live" && !held ? "locked" : false);
  const each = plan.mineIn.length > 1 ? " in each game" : "";
  const yourResult = winner && plan.mine ? (plan.mine === winner ? "right" : "wrong") : null;
  const recordShown = !held && !recordsHeld;
  const ball = moment === "live" && !held ? (g.live?.ball ?? null) : null;
  const look = useLookRound();
  const sideProps = (t: MatchupTeam, side: "away" | "home") => ({ t, side, league, faces: facesOf(t.id), recordShown, state: stateOf(t.id), mine: mine === t.id, ball: ball === t.id, busy: saving, tab: yoursTab(t.id), meId });
  // The look round (dev only): the same sides and moment in another look's frame.
  const heads =
    look === "a" ? (
      <div className="relative -mx-4 grid grid-cols-2">
        <LookSide look="a" {...sideProps(away, "away")} onPick={canPick ? () => void pick(away.id) : null} />
        <LookSide look="a" {...sideProps(home, "home")} onPick={canPick ? () => void pick(home.id) : null} />
        <div className="pointer-events-none absolute left-1/2 top-[104px] z-[3] -translate-x-1/2">
          <LookMiddle look="a" g={g} moment={moment} held={held} liveClock={liveClock(g, league)} />
        </div>
      </div>
    ) : look === "b" ? (
      <div className="grid grid-cols-[1fr_minmax(92px,auto)_1fr] items-center gap-2 pt-2">
        <LookSide look="b" {...sideProps(away, "away")} onPick={canPick ? () => void pick(away.id) : null} />
        <LookMiddle look="b" g={g} moment={moment} held={held} liveClock={liveClock(g, league)} />
        <LookSide look="b" {...sideProps(home, "home")} onPick={canPick ? () => void pick(home.id) : null} />
      </div>
    ) : look === "c" ? (
      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch border-y border-border">
        <LookSide look="c" {...sideProps(away, "away")} onPick={canPick ? () => void pick(away.id) : null} />
        <div className="flex flex-col items-center">
          <span aria-hidden className="h-5 w-px bg-border" />
          <LookMiddle look="c" g={g} moment={moment} held={held} liveClock={liveClock(g, league)} />
          <span aria-hidden className="w-px flex-1 bg-border" />
        </div>
        <LookSide look="c" {...sideProps(home, "home")} onPick={canPick ? () => void pick(home.id) : null} />
      </div>
    ) : null;
  return (
    <section data-matchup-hero aria-label={`${away.name} at ${home.name}`} className="px-4">
      {heads ?? (
      <div className="grid grid-cols-[1fr_minmax(96px,auto)_1fr] items-start gap-1.5">
        <Side t={away} league={league} faces={facesOf(away.id)} recordShown={recordShown} state={stateOf(away.id)} mine={mine === away.id} ball={ball === away.id} busy={saving} tab={yoursTab(away.id)} onPick={canPick ? () => void pick(away.id) : null} />
        <div className="flex min-h-[150px] items-center justify-center pt-1">
          <Middle g={g} league={league} moment={moment} held={held} />
        </div>
        <Side t={home} league={league} faces={facesOf(home.id)} recordShown={recordShown} state={stateOf(home.id)} mine={mine === home.id} ball={ball === home.id} busy={saving} tab={yoursTab(home.id)} onPick={canPick ? () => void pick(home.id) : null} />
      </div>
      )}
      {/* What a tap does, said before it: the reach and the payoff, in one line. Once picked, where it went (a tick a game as its save
          lands: counted, never "chosen") and Take back (PFD's R9, R10): changing is the other side, at rest as it was. */}
      {canPick && mine ? (
        <Where names={where.length ? where : ["Call it"]} saving={saving} onTakeBack={() => void pick(null)} />
      ) : canPick ? (
        <p data-matchup-payoff className="mt-2 flex min-h-11 flex-wrap items-center justify-center gap-x-1 text-center text-body-small text-muted-foreground">
          {plan.viaCall ? (
            <>
              {/* Until you've picked, the line says the tap itself (the cold read: nothing said a team box picks). */}
              {/* What joining means, said as what she'd see (the cold read: "joins the couch's Call it" read as signing up to something). */}
              <b className="font-semibold text-foreground">Tap who wins</b> · the couch sees your pick · +1 if right
            </>
          ) : where.length > 1 ? (
            <>
              <b className="font-semibold text-foreground">Tap who wins</b> · counts in {where.length} games · +{plan.targets[0]?.points ?? 1} each
            </>
          ) : (
            <>
              <b className="font-semibold text-foreground">Tap who wins</b> · counts in {where[0]} · +{plan.targets[0]?.points ?? 1} if right
            </>
          )}
        </p>
      ) : null}
      {before && plan.differ && <p className="mt-1 text-center text-detail text-muted-foreground">Your picks differ between games: a tap sets them all</p>}
      {yourResult && (
        <p data-matchup-result={yourResult} className="mt-3 text-center text-body-small">
          {yourResult === "right" ? (
            <b className="font-semibold text-good">You called it · +1{each}</b>
          ) : (
            <span>
              You had the {g.sides.find((s) => s.id === plan.mine)?.name} · <b className="font-semibold">0 pts</b>
            </span>
          )}
        </p>
      )}
    </section>
  );
}
