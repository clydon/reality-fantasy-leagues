"use client";

// Direction A, Broadcast (docs/design-round/tonight-r2-shape.md): Tonight as a broadcast's run of segments. The show's art with a lower
// third saying where you are and what's next, then the strip, the couch, Previously (the recap pager), the season, the games line.

import type { ReactNode } from "react";
import { Tv } from "lucide-react";
import { MovesStrip } from "../../show/strip";
import { StatOfTheWeek } from "../../show/stats";
import { EpisodeGifStrip, showLabel } from "../../show/react";
import { Face } from "../../show/parts";
import { ordinal } from "../../games";
import { Art, away, BootOrder, CastWall, CouchRow, finale, GamesLine, howLeft, RecapDoors, RecapPager, whenAirs, type Night } from "./parts";

/** A segment's tag: the quiet broadcast tag on the ground, cut forward. */
const Seg = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => (
  <div className="mb-3 flex items-center justify-between pl-4 pr-4">
    <span className="type-caption tag-cut bg-quiet-tag py-1 pl-2 pr-4 text-row italic text-quiet-tag-foreground">{children}</span>
    {aside ? <span className="text-detail text-muted-foreground">{aside}</span> : null}
  </div>
);

export function Broadcast({ night }: { night: Night }) {
  const { show, stage, next, now } = night;
  const h = show.header!;
  const E = show.words.ep;
  const f = stage === "end" ? finale(night) : null;
  const tag = stage === "pre" ? "Premiere" : stage === "end" ? "Season over" : `Watched ${E} ${night.seen}`;
  const big = stage === "end" ? `${f?.winner?.name.split(" ")[0] ?? "The season"} won` : next ? `${E} ${next.n} · ${whenAirs(next.at, now)}` : `${E} ${night.seen}`;
  const small = stage === "end" ? `${f?.winner?.name ?? ""} · Sole Survivor · ${h.episodeCount} episodes` : next ? `${away(next.at, now)}${stage === "pre" ? ` · ${night.cast.length} castaways` : ""}` : "";
  return (
    <div data-direction="a">
      <Art night={night} className="h-[318px]">
        <div className="flex h-[318px] flex-col justify-between">
          <p className="type-kicker px-4 pt-[60px] text-white/80">{showLabel(show)}</p>
          <div className="pb-4">
            {/* The lower third: where you are as its tag, what's next (or who won) as its line. */}
            <span className="type-caption tag-cut ml-4 inline-block bg-foreground py-1 pl-2 pr-5 text-row italic text-background">{tag}</span>
            <div className="mr-10 flex items-stretch bg-plate text-plate-foreground shadow-plate [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)]">
              {stage === "end" && f?.winner ? <Face src={f.winner.photo} name={f.winner.name} className="w-[72px] flex-none" /> : null}
              <span className="flex min-w-0 flex-1 flex-col justify-center py-2.5 pl-4 pr-6">
                <b className="type-caption text-headline-card italic leading-[0.95]">{big}</b>
                <small className="mt-1 block text-detail text-plate-muted">{small}</small>
              </span>
            </div>
          </div>
        </div>
      </Art>
      {stage !== "end" && next && (
        <div className="px-4 pt-3">
          <button type="button" className={`nd-press flex h-12 w-full items-center justify-center gap-2 rounded-[3px] type-button ${night.due ? "outline-1 -outline-offset-1 outline-edge" : "bg-chyron text-chyron-foreground"}`}>
            <Tv className="size-5" aria-hidden />
            Watch along · opens {whenAirs(next.at, now)}
          </button>
        </div>
      )}
      <MovesStrip show={show} tab="tonight" night />
      <section className="mt-6">
        <Seg aside={stage === "pre" ? "Ready for the premiere" : undefined}>The couch</Seg>
        <CouchRow night={night} />
      </section>
      {stage === "end" && f && (
        <section className="mt-6 px-4">
          <ol className="overflow-hidden rounded-[4px] bg-card [&>*+*]:border-t [&>*+*]:border-border/70">
            {[f.winner, ...f.rest].filter(Boolean).map((o) => (
              <li key={o!.id} className="flex min-h-14 items-center gap-3 px-3.5 py-2">
                <span className="type-num w-8 text-num text-muted-foreground">{o === f.winner ? "1st" : ordinal(o!.place ?? 0)}</span>
                <Face src={o!.photo} name={o!.name} className="size-10 rounded-[3px]" />
                <span className="min-w-0 flex-1">
                  <b className="block text-row font-bold">{o!.name}</b>
                  <small className={`block text-detail ${o === f.winner ? "text-good" : "text-muted-foreground"}`}>{howLeft(o!)}</small>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {stage === "pre" ? (
        <section className="mt-7 px-4">
          <Seg aside={`${night.cast.length} castaways`}>Meet the cast</Seg>
          <div className="-mx-4 px-4">
            <CastWall night={night} cols={6} />
          </div>
        </section>
      ) : (
        <section className="mt-7">
          <Seg aside={stage === "end" ? "The finale first" : "Newest first"}>Previously</Seg>
          <RecapPager night={night} foot={(e) => <RecapDoors night={night} n={e.number} />} />
          {night.last && !show.readOnly && (
            <div className="mt-4 px-4">
              <EpisodeGifStrip target={{ seasonId: night.seasonId, couchId: night.couchId, episode: night.last.number, label: showLabel(show), solo: show.solo }} ep={E} />
            </div>
          )}
        </section>
      )}
      {stage !== "pre" && !night.story && (
        <section className="mt-7">
          <Seg aside={stage === "end" ? "The whole season" : `Through ${E} ${night.seen}`}>The season</Seg>
          <div className="px-4">
            <BootOrder night={night} />
          </div>
          <StatOfTheWeek seasonId={night.seasonId} show={show} />
        </section>
      )}
      <section className="mt-7">
        <GamesLine night={night} />
      </section>
    </div>
  );
}
