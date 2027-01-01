"use client";

// Tonight A 2.0's "Episode N on the couch" (docs/design-round/tonight-a2/spec.md, 7; docs/PLAN-talk.md slice 3): the night as one card, its best
// two lines (lib/game/told-night.ts twoOf) and the couch's GIFs, opening the episode with all that was said on it; and the night's bingo as one
// quiet row (EpisodeExtras' bingo half: who got bingo, the moments that hit, the couch's cards). The episode is the last one you've seen;
// nothing past your mark reaches it.
import { useMemo } from "react";
import { ChevronRight, MessageCircle } from "lucide-react";
import { gifGoes, howMany, minutesIn, tell, twoOf, whoHears } from "@/lib/game/told-night";
import { useEpisodeTalk } from "../../data";
import { useMe } from "../../session";
import { useNow } from "../../ui/bars";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { CardLine } from "../card-line";
import { EpisodeGifStrip, showLabel } from "../react";
import { EpisodeExtras } from "../night";
import { spoken } from "../record/spoken";
import { useWaitsFor } from "../record/waits-for";
import type { ShowData } from "../../screens/show-space";
import type { Lab } from "./data";
import { Head } from "./parts";
import { agoWords } from "./words";
import { useSay } from "../say";

export function OnTheCouch({ show, lab, bingo = false }: { show: ShowData; lab: Lab; bingo?: boolean }) {
  const say = useSay();
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const n = lab.last!.number;
  const now = useNow(false);
  const target = { seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo, goes: gifGoes(show), name: show.words.names?.[n]?.short };
  return (
    <section className="mt-7 px-4" data-a2-on-couch={n}>
      <Head aside={lab.stage === "complete" && !say.one ? "The finale" : agoWords(lab.last!.airAt, now)}>{`${say.Ep(n)} on the couch`}</Head>
      <div className="mt-3 rounded-[4px] bg-card px-3.5">
        {!show.readOnly && <Night show={show} lab={lab} n={n} />}
        <div className="py-3.5">
          <EpisodeGifStrip target={target} ep={show.words.ep} onCard />
        </div>
      </div>
      {/* The night's bingo: the couch's results for the episode, one quiet row (your own card for the next one is the watch along's). */}
      {bingo && (
        <div className="mt-3">
          <EpisodeExtras show={show} n={n} part="bingo" />
        </div>
      )}
    </section>
  );
}

/** What was said on it: two lines that stand for the rest, and the way in to all of them. */
function Night({ show, lab, n }: { show: ShowData; lab: Lab; n: number }) {
  const say = useSay();
  const me = useMe();
  const talk = useEpisodeTalk(show.header!.seasonId, show.couch?.id ?? null, n);
  const { two, left, minutes } = useMemo(() => {
    const { lines, minutes } = talk.data && "lines" in talk.data ? talk.data : { lines: [], minutes: [] };
    const told = tell(minutes.map((m, i) => ({ key: String(i), at: m.at })), spoken(lines));
    // Three on a big night.
    const all = howMany(told);
    const two = twoOf(told, me.id, all > 20 ? 3 : 2);
    return { two, left: all - two.reduce((x, p) => x + 1 + Math.min(1, p.said.answers.length), 0), minutes };
  }, [talk.data, me.id]);
  const href = `${paths.show(show.header!.seasonId, "episodes")}?page=ep${n}`;
  const hears = whoHears(show);
  const waits = useWaitsFor(talk);
  if (waits) return <div aria-busy className="h-[74px] animate-pulse border-b border-border" />;
  if (!two.length)
    return (
      <NavLink href={href} data-night-talk={0} className="nd-press flex min-h-[56px] items-center gap-3 border-b border-border">
        <MessageCircle className="size-5 flex-none text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 py-2">
          <span className="type-row block">Say something about {say.ep(n)}</span>
          {hears && <span className="type-small block text-balance text-muted-foreground">{hears}</span>}
        </span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
    );
  return (
    <NavLink href={href} data-night-talk={two.length} className="nd-press block border-b border-border pb-1">
      {two.map((p) => {
        // Whose moment it was said at, where that's one person.
        const who = p.moment === null ? null : minutes[Number(p.moment)].people;
        const { line, answers } = p.said;
        const a = answers[answers.length - 1];
        return (
          <CardLine
            key={line.id}
            line={{ ...line, answer: a ? { userId: a.userId, name: a.name, text: a.text || "GIF" } : null }}
            when={line.at != null ? minutesIn(line.at) : "afterwards"}
            photo={who?.length === 1 ? (lab.cast.find((c) => c.name === who[0]) ?? null) : null}
          />
        );
      })}
      {/* The way in, said by what's in it. */}
      <span className="flex min-h-11 items-center gap-1 text-body-small font-bold">
        {left > 0 ? `${left} more on ${say.ep(n)}’s page` : `${say.Ep(n)}’s page`}
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </span>
    </NavLink>
  );
}
