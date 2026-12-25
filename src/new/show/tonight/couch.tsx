"use client";

// Tonight A 2.0's "Episode N on the couch" (docs/design-round/tonight-a2/spec.md, 7; docs/PLAN-talk.md slice 3): the night as one card, its best
// two lines (lib/game/told-night.ts twoOf) and the couch's GIFs, opening the episode with all that was said on it; and the night's bingo as one
// quiet row (EpisodeExtras' bingo half: who got bingo, the moments that hit, the couch's cards). The episode is the last one you've seen;
// nothing past your mark reaches it.
import { useMemo } from "react";
import { ChevronRight, CornerDownRight, MessageCircle } from "lucide-react";
import { gifGoes, howMany, minutesIn, tell, twoOf, whoHears, type Picked } from "@/lib/game/told-night";
import { useEpisodeTalk, type EpisodeLine } from "../../data";
import { useMe } from "../../session";
import { Avatar, useNow, usePersonColour } from "../../ui/bars";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { EpisodeGifStrip, showLabel } from "../react";
import { EpisodeExtras } from "../night";
import { spoken } from "../record/spoken";
import { useWaitsFor } from "../record/waits-for";
import type { ShowData } from "../../screens/show-space";
import type { Lab } from "./data";
import { Head, Photo } from "./parts";
import { agoWords } from "./words";

export function OnTheCouch({ show, lab, bingo = false }: { show: ShowData; lab: Lab; bingo?: boolean }) {
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const n = lab.last!.number;
  const now = useNow(false);
  const target = { seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo, goes: gifGoes(show), name: show.words.names?.[n]?.short };
  return (
    <section className="mt-7 px-4" data-a2-on-couch={n}>
      <Head aside={lab.stage === "complete" ? "The finale" : agoWords(lab.last!.airAt, now)}>{`Episode ${n} on the couch`}</Head>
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
          <span className="type-row block">Say something about Episode {n}</span>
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
        return <Two key={p.said.line.id} p={p} me={me.id} photo={who?.length === 1 ? (lab.cast.find((c) => c.name === who[0]) ?? null) : null} />;
      })}
      {/* The way in, said by what's in it. */}
      <span className="flex min-h-11 items-center gap-1 text-body-small font-bold">
        {left > 0 ? `${left} more on Episode ${n}’s page` : `Episode ${n}’s page`}
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </span>
    </NavLink>
  );
}

function Two({ p, me, photo }: { p: Picked<EpisodeLine>; me: string; photo: Lab["cast"][number] | null }) {
  const { line, answers } = p.said;
  const mine = line.userId === me;
  const colour = usePersonColour(line.userId ?? line.name);
  const a = answers[answers.length - 1];
  return (
    <span className="flex items-start gap-3 border-b border-border py-3">
      <span className={`flex-none ${mine ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}`}>
        <Avatar id={line.userId ?? line.name} name={line.name} size={40} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="type-small block truncate text-muted-foreground">
          <b style={{ color: mine ? "var(--foreground)" : colour }}>{mine ? "You" : line.name}</b>
          {line.at != null ? `, ${minutesIn(line.at)}` : ", afterwards"}
        </span>
        <span className="type-row mt-0.5 line-clamp-2 [overflow-wrap:anywhere]">{line.text}</span>
        {a && (
          <span className="mt-1 flex items-center gap-1.5 text-body-small">
            <CornerDownRight className="size-3.5 flex-none text-muted-foreground" aria-hidden />
            <Avatar id={a.userId ?? a.name} name={a.name} size={18} />
            <span className="min-w-0 truncate">{a.text || "GIF"}</span>
          </span>
        )}
      </span>
      {photo && <Photo c={photo} size={36} />}
    </span>
  );
}
