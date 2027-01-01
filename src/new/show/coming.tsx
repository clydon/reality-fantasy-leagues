"use client";

// Whatever the app is still getting, in one look and under one name wherever it's met (docs/design-round/looks-show.md, 6): "Looking up Episode
// 15", that nobody has to wait, a slate for each part (the call sheet's, getting-ready.tsx: what's in is stamped, what's being got has its light, what's to come says
// when), and one way to have it sooner, "Get it now", for whoever wants it. Tonight's results on their way, an episode's page before they're in,
// a show being got ready on its cast and its episodes, episodes nobody has looked up yet: all of them are this.
import type { CSSProperties, ReactNode } from "react";
import { epName } from "@/lib/game/show-words";
import { airTime, justAired } from "../clock";
import { useFinalWhen } from "../final-words";
import type { ShowData } from "../screens/show-space";
import { useShowColour } from "../tune-in";
import { Btn } from "../ui/parts";
import { isBallotGame } from "./ballot/open";
import { openEpisodeAsk } from "./episode-ask";
import { Slate } from "./slate";

/** Whether what happened on it is looked up at all. An award show's isn't for its ballot: who won is its news, an award at a time, and nothing else is to come. Its bingo does wait on what happened. */
export const looksUp = (show: ShowData) => show.header?.show.kind !== "awards" || !!show.play?.some((g) => !isBallotGame(g));

/** The frame: its name, its slates, a line, and what to do about it. `data`: which one it is, for the checks. */
export function ReadyCard({ title, seasonId, art, children, note = "You don’t have to wait. We’ll tell you when it’s in.", foot, className = "pt-8", data }: { title: string; seasonId: string; art: string | null; children: ReactNode; note?: ReactNode; foot?: ReactNode; className?: string; data?: Record<`data-${string}`, string | number | undefined> }) {
  const colour = useShowColour(seasonId, art);
  return (
    <section data-getting-ready {...data} style={{ "--show": colour } as CSSProperties} className={`px-4 ${className}`}>
      <h2 className="type-section [text-wrap:balance]">{title}</h2>
      {/* What there is to do about it, before anything that could be done: nothing. */}
      {note && <p data-no-wait className="type-body mt-2 text-pretty leading-snug">{note}</p>}
      <div className="mt-4 flex flex-col gap-2">{children}</div>
      {foot && <div className="mt-3 flex flex-col items-start gap-1">{foot}</div>}
    </section>
  );
}

/** An episode's results on their way: it aired, who went home, everything else. `stage` early: who went home is in. `ask`: anybody here may get
 *  them now. */
export function ResultsComing({ show, n, stage, airAt, finalAt, ask, className }: { show: ShowData; n: number; stage: "waiting" | "early"; airAt: string | null; finalAt: string | null; ask: boolean; className?: string }) {
  const h = show.header!;
  const when = useFinalWhen(finalAt);
  if (!looksUp(show)) return null;
  // Said as who left only on a show people leave.
  const leaves = h.show.kind === "competition" || !!show.episodes?.episodes.some((e) => e.out?.length);
  return (
    <ReadyCard
      title={`Looking up ${epName(show.words, n, "long")}`}
      seasonId={h.seasonId}
      art={h.show.backdropUrl || h.show.artUrl}
      className={className}
      data={{ "data-stage-bar": stage, ...(stage === "waiting" ? { "data-waiting": n } : {}) }}
      foot={
        ask && (
          <Btn wide data-waiting-get={n} onClick={() => openEpisodeAsk(n)}>
            Get it now
          </Btn>
        )
      }
    >
      <Slate step="aired" state="done" index={0} title={show.streaming ? "It’s out" : "It aired"} count={airAt ? (justAired(airAt) ? "Just now" : airTime(Date.parse(airAt))) : null} />
      <Slate step="who" state={stage === "early" ? "done" : "next"} index={1} title={leaves ? "Who went home" : "What happened"} when="Soon" />
      <Slate step="rest" state="next" index={2} title="Everything else" when={when ?? "Soon"} />
    </ReadyCard>
  );
}

/** An episode you've seen with nothing written up yet: one row, in the place its words will stand. `inCard`: inside a card, raised off it. */
export function NoRecap({ n, inCard = false }: { n: number; inCard?: boolean }) {
  return (
    <button type="button" data-no-recap={n} onClick={() => openEpisodeAsk(n)} className={`nd-press flex min-h-[56px] w-full items-center gap-3 rounded-[4px] px-3.5 text-left ${inCard ? "bg-secondary py-2" : "bg-card"}`}>
      <span className="type-row min-w-0 flex-1">What happened isn&rsquo;t in yet</span>
      <span className="type-row flex-none underline decoration-1 underline-offset-4">Get it now</span>
    </button>
  );
}
