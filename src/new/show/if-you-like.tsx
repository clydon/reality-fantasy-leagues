"use client";

import { ChevronRight, X } from "lucide-react";
import { lockTime } from "../clock";
import { useAfterCouch, useSeasonWaivers, waivers, type WaiverWeek } from "../data";
import { NavLink } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { useAction } from "../ui/busy";
import { toast } from "../ui/toast";
import { playsWaivers } from "./waivers";

// If you like (docs/design-round/games-due-spec.md; the user, 2026-12-23: "that includes optional things like waivers. We just don't want things
// to become noise so optional things could maybe be disposable"). What you may do and lose nothing by leaving, in one line under what's due: no
// fill, no colour, no count, never a push. Its × puts it away for that window, on your account, everywhere it's said, with Undo; the game's own
// card has it then, and its Waivers page always does. The next window brings it back; three put away in a row with none used, and it stops coming
// up by itself until you use one (season-waivers.ts `window.away`). A place of yours that's empty is never here: that's due.

/** The optional swaps to say over the games: open now, yours to use, not put away, and nothing due in that game's waivers. */
export const likes = (games: WaiverWeek[]) => games.filter((g) => g.window?.left && !g.window.away && g.closes && g.revealFirst === null && !g.replace.length);

/** The line's words: what, how many games when it's more than one, a reason for somebody who uses it, until when. */
export function likeWords(open: WaiverWeek[]): { what: string; why: string | null; until: string } {
  const until = lockTime(Math.min(...open.map((g) => Date.parse(g.closes!))));
  const one = open.length === 1 ? open[0] : null;
  const what = one ? `swap a player in ${one.name}` : `swap a player in ${open.length} games`;
  // Somebody who has swapped before hears what makes it worth a look: who's free with more points than their lowest still in.
  const better = open.flatMap((g) => {
    if (!g.window?.uses) return [];
    const low = g.team.filter((f) => f.out == null).sort((a, b) => a.points - b.points)[0];
    const n = low ? g.free.filter((f) => f.points > low.points).length : 0;
    return low && n ? [{ low, n }] : [];
  })[0];
  return { what, why: better ? `${better.n} free ${better.n === 1 ? "has" : "have"} more points than ${better.low.name.split(" ")[0]}` : null, until };
}

export function IfYouLike({ show, className = "px-4 pt-2" }: { show: ShowData; className?: string }) {
  const seasonId = show.header?.seasonId ?? "";
  const wv = useSeasonWaivers(seasonId, show.couch?.id ?? null, playsWaivers(show));
  const after = useAfterCouch();
  const { state, run } = useAction();
  const open = likes(wv.data?.games ?? []);
  if (!open.length) return null;
  const w = likeWords(open);
  const which = open.map((g) => ({ leagueId: g.leagueId, periodId: g.period!.id }));
  const away = async (on: boolean) => {
    try {
      await waivers.away(seasonId, which, on);
      await after();
      if (on) toast("Put away till the next one", { undo: () => void away(false) });
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };
  return (
    <section data-if-you-like={open.length} className={className}>
      <div className="flex items-center">
        <NavLink href={`${paths.showPage(seasonId, "waivers")}${open.length === 1 ? `?game=${open[0].leagueId}` : ""}`} className="nd-press flex min-h-11 min-w-0 flex-1 items-center py-1.5">
          <span className="type-small min-w-0 text-pretty text-muted-foreground">
            If you like: <b className="font-semibold text-foreground">{w.what}</b>
            {w.why ? ` · ${w.why}` : ""}
            {` · until ${w.until}`.replace(/(\d) ([AP]M)/, "$1 $2").replace("until ", "until ")}
          </span>
          <ChevronRight className="ml-1 size-4 flex-none text-muted-foreground" aria-hidden />
        </NavLink>
        <button type="button" data-like-away data-busy={state === "busy" || undefined} aria-label="Put this away" aria-busy={state === "busy" || undefined} onClick={() => void run(() => away(true))} className="nd-press -mr-3 grid size-11 flex-none place-items-center text-muted-foreground">
          <X className="size-[18px]" aria-hidden />
        </button>
      </div>
    </section>
  );
}
