"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { airTime } from "../clock";
import { epName, type GameLabel } from "@/lib/game/show-words";
import { momentVotes, useMomentVotes, type OpenVote } from "../data";
import { useAfter } from "../backstage/settings";
import type { ShowData } from "../screens/show-space";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Choice, Choices } from "./choice";

// Settings Round 3b (A17, BACKLOG 230; docs/design-round/settings-r3b-spec.md, "When the show's rules change mid-season"; PFD R4
// and R5): the players' vote on a moment the show springs mid-season, a quiet line under the strip that opens a sheet with both
// answers equal, neither chosen, each saying what it does to the standings, the default named "for now". What a game does with a
// new one, and whoever runs it's own call, is on its settings (twists.tsx).

export const pts = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 100) / 100}`;

/**
 * The players' vote, under the strip: one quiet line while a vote is open in one of your games ("Vote · Count 'Mutinied to another
 * tribe' from the start?"), opening the vote. Never the yellow (PFD R2: your own moves own it); it's due when the episode airs.
 */
export function MomentVoteLine({ show }: { show: ShowData }) {
  const seasonId = show.header?.seasonId ?? "";
  const couchId = show.couch?.id ?? null;
  const plays = show.games.some((g) => g.yourRole);
  const data = useMomentVotes(seasonId, couchId, plays);
  const [open, setOpen] = useState<OpenVote | null>(null);
  const votes = data.data?.votes ?? [];
  if (!votes.length || !couchId) return null;
  const v = votes.find((x) => !x.mine) ?? votes[0];
  return (
    <>
      <section className="px-3 pt-1.5" data-moment-vote-line={v.id}>
        <button type="button" onClick={() => setOpen(v)} className="nd-press flex min-h-12 w-full items-center gap-2.5 rounded-[3px] bg-card px-3 py-1.5 text-left outline-1 -outline-offset-1 outline-border">
          <span className="min-w-0 flex-1">
            <span className="type-caption block truncate text-[12px] tracking-[0.05em] text-muted-foreground">
              {v.mine ? "You voted" : "Vote"} · {v.gameName}
              {v.closes ? ` · by ${airTime(Date.parse(v.closes))}` : ""}
              {votes.length > 1 ? ` · +${votes.length - 1} more` : ""}
            </span>
            {/* Never cut (the check's fix): the question leads, and a long name takes a second line. */}
            <b className="block text-pretty text-row font-semibold leading-snug">From the start? &ldquo;{v.name}&rdquo;</b>
          </span>
          <span className="flex flex-none items-center gap-0.5 text-body-small font-bold">
            {v.mine ? "See it" : "Vote"}
            <ChevronRight className="size-4" aria-hidden />
          </span>
        </button>
      </section>
      {open && <MomentVoteSheet seasonId={seasonId} couchId={couchId} v={votes.find((x) => x.id === open.id && x.leagueId === open.leagueId) ?? open} ep={show.words.ep} names={show.words.names} onClose={() => setOpen(null)} />}
    </>
  );
}

/** The vote itself: the moment and its points; two equal answers, each with what it does to the standings; the default named. */
export function MomentVoteSheet({ seasonId, couchId, v, ep, names, onClose }: { seasonId: string; couchId: string; v: OpenVote; ep: string; names?: Record<number, GameLabel> | null; onClose: () => void }) {
  // A team's game by its name ("Chiefs at Bills"), else "Ep 4".
  const at = (n: number) => epName({ episode: ep, ep, names }, n, "short");
  const after = useAfter();
  const [busy, setBusy] = useState(false);
  const vote = async (answer: "start" | "next") => {
    setBusy(true);
    try {
      await momentVotes.cast(seasonId, couchId, v.leagueId, v.id, answer);
      await after();
      toast(answer === "start" ? "Voted: from the start" : `Voted: from ${at(v.from)}`);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const earlier = v.earlier.length
    ? v.earlier
        .slice(0, 4)
        .map((x) => `${x.name} ${pts(x.points)} in ${at(x.episode)}`)
        .join(", ") + (v.earlier.length > 4 ? `, and ${v.earlier.length - 4} more` : "")
    : null;
  const startLine = earlier
    ? `Scores it in ${ep}s already played: ${earlier}${v.unseen ? `, plus any in the ${v.unseen} you haven't watched` : ""}, for whoever had them playing.`
    : v.unseen
      ? `Scores it in ${ep}s already played too, including ${v.unseen} you haven't watched.`
      : `Scores it in ${ep}s already played. It hasn't happened in any yet.`;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={`“${v.name}” is new`} subtitle={`${pts(v.points)} in ${v.gameName} · the show added it this season`}>
      <div data-moment-vote={v.id} className="flex flex-col gap-2 pb-2">
        <p className="type-body ">Should it count in the {ep}s already played, or only from {at(v.from)} on?</p>
        <Choices>
        <Choice data="vote-start" title="From the start" line={startLine} chosen={v.mine === "start"} onPick={() => !busy && void vote("start")} />
        <Choice data="vote-next" title={`From ${at(v.from)}`} line={`Nothing already played changes. It counts from ${at(v.from)} on.`} chosen={v.mine === "next"} onPick={() => !busy && void vote("next")} />
        </Choices>
        <p className="text-detail leading-snug text-muted-foreground" data-vote-standing>
          For now it counts from {at(v.from)}. {v.voted} of {v.of} voted{v.closes ? `; the vote closes ${airTime(Date.parse(v.closes))}` : ""}. More than half decides it; nobody voting keeps {at(v.from)}.
        </p>
        {/* Quiet (the check's fix): leaving isn't an answer, so it's never the heaviest thing here. */}
        <button type="button" onClick={onClose} className="mt-1 min-h-11 text-row font-semibold text-muted-foreground">
          {v.mine ? "Done" : "Not now"}
        </button>
      </div>
    </Sheet>
  );
}
