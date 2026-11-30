"use client";

import { useEffect, useState } from "react";
import { Check, X as Cross } from "lucide-react";
import * as MG from "@/lib/sports/make-game";
import { answersApi, couches, useCouchGames, useGamesQuestions } from "../data";
import { Avatar } from "../ui/bars";
import { toast } from "../ui/toast";
import { TeamMark } from "./parts";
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
}) {
  const ordered = [...p.sides].sort((a, b) => Number(a.home) - Number(b.home));
  const games = useCouchGames(p.couchId, !!p.couchId);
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
  const options = MG.callOptions(kind, ordered);
  const [busy, setBusy] = useState<string | null>(null);
  // Closed before you answered (someone not in it yet can't read it until then): said in its place.
  const [closedNow, setClosedNow] = useState(false);
  const mine = typeof view?.mine === "string" ? view.mine : null;
  const open = !closedNow && (!view || view.status === "open");
  const v = view?.verdict ?? null;
  const right = v && v.state === "known" ? v.right.map(String) : null;
  const off = v && v.state === "off" ? v.why : null;
  const labelOf = (value: string) => options.find((o) => o.value === value)?.label ?? value;
  // Who said what, once it's closed (nothing of anyone's before the lock).
  const byAnswer = new Map<string, { userId: string | null; name: string; you: boolean }[]>();
  for (const person of view?.people ?? []) {
    const a = String(person.answer ?? "");
    if (!a) continue;
    byAnswer.set(a, [...(byAnswer.get(a) ?? []), { userId: person.userId, name: person.name, you: person.you }]);
  }

  const answer = async (value: string) => {
    if (!c?.seasonId || busy || !p.couchId) return;
    if (!open) return toast.quiet("Calls on this one have closed");
    setBusy(value);
    try {
      if (!playing) await couches.joinGame(p.couchId, p.leagueId, {});
      const episode = q.data?.episode ?? c.span?.from ?? c.start ?? null;
      await answersApi.answer(c.seasonId, p.leagueId, episode, { [view?.id ?? "call"]: mine === value ? null : value }, p.at ?? undefined);
      await Promise.all([games.refetch(), q.refetch()]);
    } catch (e) {
      const why = (e as Error).message || "";
      if (/closed|under way/i.test(why)) setClosedNow(true);
      else toast.quiet(why || "That didn't go through. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const foot = right
    ? right.length
      ? `${labelOf(right[0])}${mine ? (right.includes(mine) ? " · You called it, +1" : ` · You had ${labelOf(mine)}`) : ""}`
      : "It doesn't count either way"
    : off
      ? off
      : open
        ? `${view?.answered ?? 0} in · ${mine ? "change it until it closes" : "one tap"}`
        : closedNow && !mine
          ? "Calls closed: it's under way"
          : `Locked · ${mine ? `you said ${labelOf(mine)}, ` : ""}waiting for it to play out`;

  return (
    <div data-call-card={p.leagueId} data-call-state={right ? "settled" : off ? "off" : open ? "open" : "locked"} className="rounded-[10px] bg-card p-3 outline-1 -outline-offset-1 outline-edge">
      <div className="flex items-center gap-1.5 text-[12.5px] font-bold">
        <Avatar id={p.by.userId ?? p.by.name} name={p.by.name} size={20} />
        <span className="min-w-0 truncate">{p.by.mine ? "Your call" : `${p.by.name}'s call`}</span>
        <span className="ml-auto flex-none font-semibold text-muted-foreground">{p.when}</span>
      </div>
      <p className="type-caption mt-1.5 text-[20px] leading-tight">{view?.ask ?? p.text}</p>
      <div role="radiogroup" aria-label={view?.ask ?? p.text} className={`mt-2.5 grid gap-2 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
        {options.map((o) => {
          const side = ordered.find((s) => s.id === o.value) ?? null;
          const on = mine === o.value;
          const won = !!right?.includes(o.value);
          const lost = on && !!right && !won;
          const faces = byAnswer.get(o.value) ?? [];
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              data-call-option={o.value}
              disabled={!!busy || (!open && !on)}
              onClick={() => void answer(o.value)}
              className={`nd-press relative flex min-h-12 items-center gap-2 rounded-[6px] px-2.5 text-left text-[15px] font-bold disabled:opacity-100 ${
                on ? "bg-foreground text-background" : won ? "bg-secondary outline-[1.5px] -outline-offset-[1.5px] outline-good" : "outline-1 -outline-offset-1 outline-edge"
              } ${!open && !on && !won ? "text-muted-foreground" : ""}`}
            >
              {side && <TeamMark abbr={side.abbr} color={side.color} size="sm" team={`team:${p.league}:${side.id}`} />}
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {won && <Check className={`size-4 flex-none stroke-[3] ${on ? "" : "text-good"}`} aria-label="What happened" />}
              {lost && <Cross className="size-4 flex-none stroke-[3]" aria-label="Not this time" />}
              {faces.length > 0 && !won && !lost && (
                <span className="flex flex-none -space-x-1" aria-label={faces.map((f) => (f.you ? "You" : f.name)).join(", ")}>
                  {faces.slice(0, 3).map((f) => (
                    <Avatar key={`${f.userId}-${f.name}`} id={f.userId ?? f.name} name={f.name} size={16} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p data-call-foot aria-live="polite" className={`mt-2 text-[13px] ${right && mine && right.includes(mine) ? "font-bold text-good" : "text-muted-foreground"}`}>
        {foot}
      </p>
    </div>
  );
}

/** The night's calls on this game, added up (step 5: "Calls tonight: Andrew 4, You 3"): each person's points across the calls. */
export function CallTally({ rows }: { rows: { name: string; you: boolean; points: number }[] }) {
  if (!rows.length) return null;
  return (
    <p data-call-tally className="mx-3 mb-2 truncate text-[13px] text-muted-foreground">
      <b className="font-bold text-foreground">Calls tonight:</b> {rows.map((r) => `${r.you ? "You" : r.name} ${r.points}`).join(" · ")}
    </p>
  );
}
