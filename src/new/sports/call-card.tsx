"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, MessageCircleQuestion, MoreHorizontal, X as Cross } from "lucide-react";
import * as MG from "@/lib/sports/make-game";
import { answersApi, couches, sportsApi, useCouchGames, useGamesQuestions } from "../data";
import { Avatar } from "../ui/bars";
import { ChatCallLine, type CallLineStatus } from "../ui/live-chat";
import { FoldButton, FoldCard, JustNow, callLine, type Folds } from "../ui/fold";
import { toast } from "../ui/toast";
import { callAbout } from "@/lib/sports/call-prompt";
import { TeamMark } from "./parts";
import type { Answer } from "./watch-yours";
import type { Side } from "./live-strip";

// A call in the chat (docs/PLAN-make-a-game.md step 5; the journey's "Calls go into the chat"): a call made on the game (Make a
// game's Call it) is a game of one question on the couch, and its line in the chat is this card. The question, its answers as
// buttons, one tap each: someone not in it yet is in with the same tap (couches.joinGame, then the answer). Change it until it
// closes; then it waits for the drive (the next score, the half inning) to play out, and settles in place: what happened, and
// "You called it, +1". Behind live, your call carries your moment (step 1b). Sized to the chat's plates: a few lines, never a sheet.

export function CallCard(p: {
  league: string;
  leagueId: string;
  couchId: string | null;
  /** The game's sides (live-strip.tsx Side, the home side's `home`). */
  sides: Side[];
  /** The question as its line says it (the card's words before you're in). */
  text: string;
  by: { name: string; userId: string | null; mine: boolean };
  /** When it was made, as the game's clock said it ("Q2 3:12"). */
  when: string;
  /** Your moment, behind live (null live): your call carries it. */
  at: number | null;
  /** On the call's own page (BACKLOG 308): its title says whose call and when, so no header here. */
  bare?: boolean;
  /** A card in the live view's strip (your games and calls on this game): the strip's card, its foot at the bottom, and outlined
   *  in the chyron's line while it's open and waiting on your answer. */
  strip?: boolean;
  /** Told what the card shows (open, locked, settled, off), as it changes: the strip orders its cards by it. */
  onState?: (leagueId: string, state: "open" | "locked" | "settled" | "off") => void;
  /** The plays reached at your moment (a count): while the call waits on its result, each new one asks again at once, so the result
   *  follows the play on screen rather than the next 15 s read (BACKLOG 348 f). */
  beat?: number;
  /** In the chat: a line, not a second card to answer (348 e). `onShow` brings the strip's card into view (false: none there, so the
   *  line opens the card in place). */
  line?: { onShow: (leagueId: string) => boolean; inStrip: boolean };
  /** In the live view's top (docs/PLAN-watch-along-split.md W2): folded to its line unless it waits on your answer or just changed
   *  (src/new/ui/fold.tsx); `id` is its item in `folds`. */
  fold?: { folds: Folds; id: string };
}) {
  const ordered = [...p.sides].sort((a, b) => Number(a.home) - Number(b.home));
  const games = useCouchGames(p.couchId, !!p.couchId, { calls: true });
  const c = (games.data?.games ?? []).find((g) => g.leagueId === p.leagueId) ?? null;
  // A call newer than the couch's games as read here (just made, here or by someone else): read them again.
  const missing = games.isFetched && !games.isFetching && !c;
  const { refetch } = games;
  useEffect(() => {
    if (missing) void refetch();
  }, [missing, refetch]);
  const playing = !!c?.you?.playing;
  // Asked again every 15 s until it's settled (it settles the moment it plays out, as the plays come in).
  const [settled, setSettled] = useState(false);
  const q = useGamesQuestions(playing && c?.seasonId ? [{ seasonId: c.seasonId, leagueId: p.leagueId }] : [], settled ? false : 15_000)[0] ?? { data: undefined, refetch: async () => undefined };
  const view = q.data?.questions[0] ?? null;
  const done = view?.verdict?.state === "known" || view?.verdict?.state === "off";
  if (done !== settled) setSettled(done);
  const kind = MG.callKindOf(view?.ask ?? p.text);
  const options = MG.callOptions(kind, ordered, view?.ask ?? p.text);
  const [busy, setBusy] = useState<string | null>(null);
  // The answer on its way, shown as yours the moment you tap (null: taking yours back), until the reads after it agree (round 19: on a
  // slow connection a tap showed nothing for the join, the answer and two reads, so people tapped again, and a second tap on your own
  // answer takes it back).
  const [pending, setPending] = useState<string | null | undefined>(undefined);
  // Closed before you answered (someone not in it yet can't read it until then): said in its place.
  const [closedNow, setClosedNow] = useState(false);
  // Your own call, made by mistake and noticed after Start's Undo: ⋯ › Delete, asked in place (BACKLOG 346, as a show's call card).
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // The question comes into view as it opens: a card at the foot of the chat had its buttons under the input.
  const askRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asking) askRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [asking]);
  // A tap on your own answer: a short press, nothing changed (348 g: it used to take your call back, and a tap to check it's in is
  // the commonest tap there is).
  const [nudge, setNudge] = useState<{ value: string; n: number } | null>(null);
  // The chat's line opened in place (a call with no card in the strip).
  const [expanded, setExpanded] = useState(false);
  const saidMine = typeof view?.mine === "string" ? view.mine : null;
  const mine = pending !== undefined ? pending : saidMine;
  const open = !closedNow && (!view || view.status === "open");
  // Behind live on your own clock (BACKLOG 308): what happened waits until you're past the play that decided it.
  // An over/under known before its part is over (`over` the moment it passes) waits for the part's end, as no play's said to settle it.
  const ahead = p.at != null && (typeof view?.settledAt === "number" ? view.settledAt > p.at : kind === "ou" && view?.verdict?.state === "known");
  const v = ahead ? null : (view?.verdict ?? null);
  const right = v ? rightOf(view) : null;
  // An over/under's number, said with how it came out ("It came to 31").
  const cameTo = right && kind === "ou" && v?.state === "known" && typeof v.value === "number" ? `It came to ${v.value}: ` : "";
  const off = v && v.state === "off" ? v.why : null;
  const labelOf = (value: string) => options.find((o) => o.value === value)?.label ?? value;
  // Who said what, once it's closed (nothing of anyone's before the lock).
  const byAnswer = new Map<string, { userId: string | null; name: string; you: boolean }[]>();
  for (const person of view?.people ?? []) {
    const a = String(person.answer ?? "");
    if (!a) continue;
    byAnswer.set(a, [...(byAnswer.get(a) ?? []), { userId: person.userId, name: person.name, you: person.you }]);
  }

  const send = async (next: string) => {
    if (!c?.seasonId || !p.couchId) return;
    setBusy(next);
    setPending(next);
    let sent = false;
    try {
      if (!playing) await couches.joinGame(p.couchId, p.leagueId, {});
      const episode = q.data?.episode ?? c.span?.from ?? c.start ?? null;
      await answersApi.answer(c.seasonId, p.leagueId, episode, { [view?.id ?? "call"]: next }, p.at ?? undefined);
      sent = true;
      await Promise.all([games.refetch(), q.refetch()]);
    } catch (e) {
      const why = (e as Error).message || "";
      if (/closed|under way/i.test(why)) setClosedNow(true);
      else toast.quiet(why || "That didn't go through. Try again.");
    } finally {
      // Sent, it stays shown until the reads agree (someone just in reads the call only once they're in: the effect below); not
      // sent, back to what is.
      if (!sent) setPending(undefined);
      setBusy(null);
    }
  };
  const answer = (value: string) => {
    if (!c?.seasonId || busy || !p.couchId) return;
    if (!open) return toast.quiet("Calls on this one have closed");
    if (mine === value) return setNudge((x) => ({ value, n: (x?.n ?? 0) + 1 }));
    void send(value);
  };
  if (pending !== undefined && !busy && saidMine === pending) setPending(undefined);

  const state = right ? "settled" : off ? "off" : open ? "open" : "locked";
  // Everyone else who's answered (the delete's question says so).
  const others = Math.max(0, (view?.answered ?? 0) - (mine ? 1 : 0));
  const remove = async () => {
    if (!p.couchId || deleting) return;
    setDeleting(true);
    try {
      await sportsApi.deleteCall(p.couchId, p.leagueId);
      toast("Deleted · gone for everyone");
      void games.refetch();
    } catch (e) {
      toast.quiet((e as Error).message || "That didn't go through. Try again.");
      setAsking(false);
    } finally {
      setDeleting(false);
    }
  };
  // The result follows the play (348 f): a new play at your moment while it waits asks again now, then twice more as the server's own
  // read of the plays (kept 15 s) catches up.
  const waitingOn = !!c?.seasonId && playing && !settled;
  const { beat } = p;
  const refetchQ = q.refetch;
  useEffect(() => {
    if (!waitingOn || beat == null) return;
    void refetchQ();
    const ts = [4_000, 12_000].map((ms) => window.setTimeout(() => void refetchQ(), ms));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [beat, waitingOn, refetchQ]);
  const { onState, leagueId } = p;
  useEffect(() => {
    onState?.(leagueId, state);
  }, [state, onState, leagueId]);

  const foot = right
    ? right.length
      ? `${cameTo}${labelOf(right[0])}${mine ? (right.includes(mine) ? " · You called it, +1" : ` · You had ${labelOf(mine)}`) : ""}`
      : "It doesn't count either way"
    : off
      ? off
      : open
        ? `${view?.answered ?? 0} in · ${mine ? "change it until it closes" : "one tap"}`
        : closedNow && !mine
          ? "Calls closed: it's under way"
          : `Locked · ${mine ? `you said ${labelOf(mine)}, ` : ""}waiting for it to play out`;

  // The chat's line and the top's: who made it and the question, and on the right what's yours to do or how it went. What happened
  // first, then how you did ("Field goal · you missed": a cross beside the result read as "not a field goal").
  const status: CallLineStatus = right
      ? right.length
        ? { text: mine ? (right.includes(mine) ? labelOf(right[0]) : `${labelOf(right[0])} · you missed`) : labelOf(right[0]), mark: mine && right.includes(mine) ? "won" : null }
        : { text: "No result", mark: null }
      : off
        ? { text: "Off", mark: null }
        : mine
          ? { text: labelOf(mine), mark: "mine" }
          : open && (playing || p.line?.inStrip || p.fold)
            ? { text: "Answer", mark: "ask" }
            : { text: "See it", mark: null };
  if (p.line && !expanded) {
    return (
      <ChatCallLine
        by={{ userId: p.by.userId, name: p.by.name, mine: p.by.mine }}
        ask={view?.ask ?? p.text}
        status={status}
        attrs={{ "data-call-chat-line": p.leagueId, "data-call-state": state }}
        onClick={() => {
          if (!p.line!.onShow(p.leagueId)) setExpanded(true);
        }}
      />
    );
  }

  if (p.fold) {
    const won = status.mark === "won";
    return (
      <FoldCard
        id={p.fold.id}
        folds={p.fold.folds}
        outline={open && !mine}
        line={callLine({ by: p.by, ask: view?.ask ?? p.text, status: won ? { ...status, text: "+1" } : status, said: mine ? labelOf(mine) : null, more: p.when, state: open ? "Open" : "Locked" })}
        attrs={{ "data-strip-call": p.leagueId, "data-call-state": state, "data-call-yours": open && !mine ? "" : undefined }}
      >
        {(f) => card({ onFold: f.fold, just: f.just })}
      </FoldCard>
    );
  }
  return card(null);

  function card(fold: { onFold: () => void; just: boolean } | null) {
    return (
      <div
        data-call-card={p.leagueId}
        data-call-state={state}
        data-call-yours={open && !mine ? "" : undefined}
        className={
          p.strip
            ? `flex h-full flex-col rounded-[12px] bg-card p-4 ${open && !mine && !fold ? "outline-[1.5px] -outline-offset-[1.5px] outline-chyron-line" : ""}`
            : "rounded-[10px] bg-card p-3 outline-1 -outline-offset-1 outline-edge"
        }
      >
        {!p.bare && (
          <div className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold">
            <Avatar id={p.by.userId ?? p.by.name} name={p.by.name} size={20} />
            <span className="min-w-0 truncate">{p.by.mine ? "Your call" : `${p.by.name}'s call`}</span>
            {fold?.just && <JustNow />}
            <span className="ml-auto flex-none font-semibold text-muted-foreground">{p.when}</span>
            {p.by.mine && open && !asking && p.couchId && (
              <button type="button" data-call-more-menu aria-label="Delete this call" onClick={() => setAsking(true)} className="-my-2.5 -mr-2 grid size-11 flex-none place-items-center rounded-full text-muted-foreground">
                <MoreHorizontal className="size-4" aria-hidden />
              </button>
            )}
            {fold && <FoldButton onFold={fold.onFold} label={view?.ask ?? p.text} />}
          </div>
        )}
        <p className="type-head">{view?.ask ?? p.text}</p>
        {/* Open, the answers are buttons; once it's closed (locked, settled), a row of pills: every answer still there, yours filled,
            what happened ticked, but nothing that asks for a tap (the user, 2026-11-30: "once locked... a bit smaller"): a line of words,
            most often one. */}
        <div role="radiogroup" aria-label={view?.ask ?? p.text} className={open ? `mt-2.5 grid gap-2 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}` : "-ml-2 mt-1.5 flex flex-wrap gap-1"}>
          {options.map((o) => {
            const side = ordered.find((s) => s.id === o.value) ?? null;
            const on = mine === o.value;
            const won = !!right?.includes(o.value);
            const lost = on && !!right && !won;
            // Closed, your own face leaves your answer (its fill says it's yours); everyone else's stays.
            const faces = (byAnswer.get(o.value) ?? []).filter((f) => open || !f.you);
            const across = !!side && options.length === 3 && open;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                data-call-option={o.value}
                disabled={!!busy || (!open && !on)}
                onClick={() => void answer(o.value)}
                style={nudge?.value === o.value ? { animation: "nd-nudge 180ms cubic-bezier(.2,.8,.3,1)" } : undefined}
                onAnimationEnd={() => setNudge(null)}
                className={`nd-press relative flex items-center text-left disabled:opacity-100 ${open ? `min-h-12 gap-2 rounded-[6px] px-2.5 text-row font-bold ${across ? "justify-center" : ""}` : `h-7 gap-1 rounded-[4px] text-[13.5px] font-semibold ${side ? "pl-0.5 pr-1.5" : "px-1.5"}`} ${
                  on ? "bg-foreground text-background" : won ? (open ? "bg-secondary" : "text-good") + " outline-[1.5px] -outline-offset-[1.5px] outline-good" : open ? "outline-1 -outline-offset-1 outline-edge" : ""
                } ${!open && !on && !won ? "text-muted-foreground" : ""}`}
              >
                {side && <TeamMark abbr={side.abbr} color={side.color} size={open ? "sm" : "xs"} className={open ? "" : "scale-[.85]"} team={`team:${p.league}:${side.id}`} />}
                {/* Three across, a side's mark says it (a name cut to "Ca…" said nothing); its name stays for a screen reader. */}
                <span className={across ? "sr-only" : open ? "min-w-0 flex-1 truncate" : "whitespace-nowrap"}>{o.label}</span>
                {won && <Check className={`${open ? "size-4" : "size-3.5"} flex-none stroke-[3] ${on ? "" : "text-good"}`} aria-label="What happened" />}
                {lost && <Cross className={`${open ? "size-4" : "size-3.5"} flex-none stroke-[3]`} aria-label="Not this time" />}
                {faces.length > 0 && !won && !lost && (
                  <span className="flex flex-none -space-x-1" aria-label={faces.map((f) => (f.you ? "You" : f.name)).join(", ")}>
                    {faces.slice(0, 3).map((f) => (
                      <Avatar key={`${f.userId}-${f.name}`} id={f.userId ?? f.name} name={f.name} size={open ? 16 : 14} />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {asking && open ? (
          <div ref={askRef} data-call-delete-ask className={`${p.strip ? "mt-auto pt-2.5" : "mt-2"} flex flex-wrap items-center gap-2`}>
            <span className="min-w-0 flex-[1_1_100%] text-detail leading-snug">
              <b>Delete this call?</b> {others > 0 ? `${others} ${others === 1 ? "has" : "have"} answered. ` : "Nobody else has answered. "}
              <span className="text-muted-foreground">It goes for everyone.</span>
            </span>
            <button type="button" onClick={() => setAsking(false)} className="nd-press ml-auto h-11 rounded-full bg-secondary px-4 text-body-small font-bold">
              Keep it
            </button>
            <button type="button" data-call-delete disabled={deleting} onClick={() => void remove()} className="nd-press h-11 rounded-full bg-live px-4 text-body-small font-bold text-live-foreground disabled:opacity-60">
              {deleting ? "Deleting…" : "Delete"}
            </button>
          </div>
        ) : (
          <p data-call-foot aria-live="polite" className={`${p.strip ? "mt-auto pt-2.5" : "mt-2"} text-detail ${right && mine && right.includes(mine) ? "font-bold text-good" : "text-muted-foreground"}`}>
            {foot}
          </p>
        )}
      </div>
    );
  }
}

/**
 * A call's face as its card draws it while it's open: who asks and when, the question, the answers. Make a game's setup shows it as
 * the card the start makes (a preview: nothing to tap), and Your call, right after Start, with its answers live at once (BACKLOG 348
 * a, c: the setup listed the answers as a line of words, and Your call drew an empty band until its read came).
 */
export function CallFace(p: {
  league: string;
  ask: string;
  options: { value: string; label: string }[];
  /** The sides, away first, for the answers that are a side. */
  sides: { id: string; abbr?: string | null; color?: string | null }[];
  head: string;
  when: string;
  /** Live: each answer a button; without it, a preview. */
  onTap?: (value: string) => void;
  mine?: string | null;
  foot?: React.ReactNode;
}) {
  const live = !!p.onTap;
  const cols = p.options.length === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div data-call-face={live ? "live" : "preview"} className="rounded-[12px] bg-secondary p-4">
      <div className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold">
        <span className="min-w-0 truncate">{p.head}</span>
        <span className="ml-auto flex-none font-semibold text-muted-foreground">{p.when}</span>
      </div>
      <p className="type-head">{p.ask}</p>
      <div role={live ? "radiogroup" : "list"} aria-label={live ? p.ask : "Everyone answers"} className={`mt-2.5 grid gap-2 ${cols}`}>
        {p.options.map((o) => {
          const side = p.sides.find((x) => x.id === o.value) ?? null;
          const across = !!side && p.options.length === 3;
          const on = p.mine === o.value;
          const cls = `relative flex min-h-12 items-center gap-2 rounded-[6px] px-2.5 text-row font-bold ${across ? "justify-center" : ""} ${on ? "bg-foreground text-background" : "outline-1 -outline-offset-1 outline-edge"}`;
          const inner = (
            <>
              {side && <TeamMark abbr={side.abbr ?? null} color={side.color ?? null} size="sm" team={`team:${p.league}:${side.id}`} />}
              <span className={across ? "sr-only" : "min-w-0 flex-1 truncate"}>{o.label}</span>
            </>
          );
          return live ? (
            <button key={o.value} type="button" role="radio" aria-checked={on} data-make-call={o.value} onClick={() => p.onTap!(o.value)} className={`nd-press ${cls}`}>
              {inner}
            </button>
          ) : (
            <span key={o.value} role="listitem" data-call-preview={o.value} className={cls}>
              {inner}
            </span>
          );
        })}
      </div>
      {p.foot && <div className="mt-2.5 text-detail text-muted-foreground">{p.foot}</div>}
    </div>
  );
}

/** The night's calls on this game, added up (step 5: "Calls tonight: Andrew 4, You 3"): each person's points across the calls. */
export function CallTally({ rows }: { rows: { name: string; you: boolean; points: number }[] }) {
  if (!rows.length) return null;
  return (
    <p data-call-tally className="mx-3 mb-2 truncate text-detail text-muted-foreground">
      <b className="font-bold text-foreground">Calls tonight:</b> {rows.map((r) => `${r.you ? "You" : r.name} ${r.points}`).join(" · ")}
    </p>
  );
}

/** The calls on one game (step 5; BACKLOG 308), from the couch's games (each call's line says which game it's on), oldest first; the
 *  ones you're in read for how they went (asked again every 20 s while `poll`), and the night's tally from those that settled.
 *  `stateOf`: a call you're in, as its card would draw it at `at` (your moment, behind live): open, locked, or settled (null: not
 *  read yet, or you're not in it). */
export function useGameCalls(couchId: string | null, league: string, event: string, poll = false, at: number | null = null) {
  const games = useCouchGames(couchId, !!couchId, { calls: true });
  const calls = (games.data?.games ?? []).filter((g) => g.call && g.call.league === league && g.call.event === event).sort((a, b) => a.call!.at - b.call!.at);
  const mineIn = calls.filter((g) => g.you?.playing && g.seasonId);
  const reads = useGamesQuestions(mineIn.map((g) => ({ seasonId: g.seasonId as string, leagueId: g.leagueId })), poll ? 20_000 : false);
  const views = new Map(mineIn.map((g, i) => [g.leagueId, reads[i]?.data?.questions[0] ?? null]));
  const stateOf = (leagueId: string): "open" | "locked" | "settled" | null => {
    const v = views.get(leagueId);
    if (!v) return null;
    const played = (v.verdict?.state === "known" || v.verdict?.state === "off") && !(at != null && typeof v.settledAt === "number" && v.settledAt > at);
    return played ? "settled" : v.status === "open" ? "open" : "locked";
  };
  return { calls, tally: tallyOf(reads.map((r) => r.data?.questions[0] ?? null)), ready: !!games.data, stateOf, viewOf: (leagueId: string) => views.get(leagueId) ?? null, refetch: games.refetch };
}

/** What was right in a call's question once it's known: its answers', or an over/under's side of its line (the engine keeps the number,
 *  never a list: its card said "No result" on every one). Null while it isn't known; [] when it counts for nobody. */
function rightOf(q: { line?: unknown; verdict?: { state: string; right?: string[]; value?: number } | null } | null): string[] | null {
  const v = q?.verdict;
  if (v?.state !== "known") return null;
  if (!v.right?.length && typeof v.value === "number" && typeof q?.line === "number") return [v.value > q.line ? "over" : "under"];
  return (v.right ?? []).map(String);
}

/** Your answers to the couch's made calls on the game, as the Calls row's chips have them: what you said, what about, and how it came
 *  out once it's settled at your moment (`at`, behind live; null live). */
export function madeAnswers(made: Pick<ReturnType<typeof useGameCalls>, "calls" | "viewOf">, sides: Side[], at: number | null): Answer[] {
  return made.calls.flatMap((c) => {
    const v = made.viewOf(c.leagueId);
    const mine = typeof v?.mine === "string" ? v.mine : null;
    if (!v || !mine || (at != null && c.call!.at > at)) return [];
    const label = MG.callOptions(MG.callKindOf(v.ask), sides, v.ask).find((o) => o.value === mine)?.label ?? mine;
    const known = at == null || (typeof v.settledAt === "number" && v.settledAt <= at) ? rightOf(v) : null;
    const state = known?.length ? (known.includes(mine) ? "right" : "wrong") : null;
    const side = sides.find((s) => s.id === mine) ?? null;
    const about = callAbout(v.ask);
    return [{ key: `m:${c.leagueId}`, label, second: about, state, mark: side ? { team: side } : null, opens: "plays" as const, about: v.ask, aria: `${v.ask} ${label}${state ? `, ${state}` : ""}` }];
  });
}

/** Each person's points across the calls that have settled (`[]` while none has): the tally's rows, most first, you first on a tie. */
export function tallyOf(questions: ({ verdict?: { state: string } | null; settledAt?: number | null; people: { name: string; you: boolean; earned?: number | null }[] } | null)[], at: number | null = null) {
  const by = new Map<string, { name: string; you: boolean; points: number }>();
  let settled = false;
  for (const q of questions) {
    if (!q || q.verdict?.state !== "known") continue;
    // Behind live (`at`, your moment): a call that's played out past it isn't counted yet.
    if (at != null && typeof q.settledAt === "number" && q.settledAt > at) continue;
    settled = true;
    for (const person of q.people) {
      const was = by.get(person.name) ?? { name: person.name, you: person.you, points: 0 };
      by.set(person.name, { ...was, points: was.points + (person.earned ?? 0) });
    }
  }
  return settled ? [...by.values()].sort((a, b) => b.points - a.points || Number(b.you) - Number(a.you)) : [];
}

/**
 * The game's calls outside the chat (BACKLOG 308; docs/design-round/call-elsewhere-journey.md): one row on the game's sheet, never a
 * row a call. A call just made that you're not in leads ("Alex's call · 1 min ago", its question: Call it); else how many tonight and
 * the tally. Held from you (scores hidden, behind, a final you haven't seen), only how many: nothing of how they went. A tap opens the
 * watch along, where the cards are.
 */
export function CallsRow(p: { couchId: string | null; league: string; event: string; held: boolean; over: boolean; onOpen: (live: boolean) => void }) {
  const { calls, tally } = useGameCalls(p.couchId, p.league, p.event);
  const now = useNowMinute();
  if (!calls.length) return null;
  const newest = calls[calls.length - 1];
  // Just made, you're not in it, and the game's yours to see: Call it, straight into the watch along live (held, it waits there too).
  const fresh = !p.over && !p.held && !newest.you?.playing && now - newest.call!.at < 3 * 60_000 && now >= newest.call!.at;
  const n = `${calls.length} ${calls.length === 1 ? "call" : "calls"}`;
  const ago = Math.max(1, Math.round((now - newest.call!.at) / 60_000));
  const title = fresh ? `${newest.call!.by}'s call · ${ago} min ago` : p.over ? n : `${n} tonight`;
  const line = fresh
    ? newest.call!.text
    : p.held
      ? "In the watch along"
      : tally.length
        ? tally.map((r) => `${r.you ? "You" : r.name} ${r.points}`).join(" · ")
        : calls.some((c) => c.you?.playing)
          ? "Waiting for them to play out"
          : `${newest.call!.by}'s, in the watch along`;
  return (
    <button
      type="button"
      data-game-calls={calls.length}
      data-calls-state={fresh ? "fresh" : p.held ? "held" : "tally"}
      onClick={() => p.onOpen(fresh)}
      aria-label={`Calls on this game: ${title}. ${line}. Opens the watch along.`}
      className="nd-press flex min-h-[60px] w-full items-center gap-3 border-b border-border py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
    >
      <span className="grid size-8 flex-none place-items-center rounded-full bg-secondary" aria-hidden>
        <MessageCircleQuestion className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-row font-semibold ${fresh ? "text-chyron-line" : ""}`}>{title}</span>
        <span className="mt-[3px] block truncate text-detail text-muted-foreground">{line}</span>
      </span>
      <span className="flex flex-none items-center gap-0.5 text-body-small font-bold">
        {fresh ? "Call it" : "Open"}
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </span>
    </button>
  );
}

/** Now, to the minute (a row's "1 min ago"), read after mount. */
function useNowMinute() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
