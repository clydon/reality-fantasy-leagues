"use client";

// Direction D, The season line (docs/design-round/tonight-r2-shape.md): the season as one rail of episodes, past ones wearing who left,
// the couch's faces on their stops, the next airing marked. The rail is the pager: picking a stop you've watched picks the recap
// under it, never past your mark.

import { useEffect, useRef, useState } from "react";
import { MovesStrip } from "../../show/strip";
import { StatOfTheWeek, StatsCard } from "../../show/stats";
import { EpisodeGifStrip, showLabel } from "../../show/react";
import { Avatar } from "../../ui/bars";
import { Face } from "../../show/parts";
import { WatchAlong, whoWhere, BootOrder, Art, away, CastWall, dated, finale, GamesLine, RecapCard, RecapDoors, whenAirs, type Night } from "./parts";

export function SeasonLine({ night }: { night: Night }) {
  const { show, stage, next, now } = night;
  const E = show.words.ep;
  const [pick, setPick] = useState<number | null>(null);
  const on = pick ?? night.last?.number ?? null;
  const e = night.watched.find((x) => x.number === on) ?? null;
  const f = stage === "end" ? finale(night) : null;
  return (
    <div data-direction="d">
      <Art night={night} className="h-[188px]">
        <div className="flex h-[188px] flex-col justify-end px-4 pb-3">
          <p className="type-kicker text-white/80">{showLabel(show)}</p>
          <b className="type-caption mt-1 block text-headline-card italic leading-[0.95]">
            {stage === "end" ? `${f?.winner?.name.split(" ")[0] ?? ""} won it` : next ? `${stage === "pre" ? "Premiere" : `${E} ${next.n}`} · ${whenAirs(next.at, now)}` : `${E} ${night.seen}`}
          </b>
          <small className="mt-1 block text-detail text-white/80">
            {stage === "pre" ? `${away(next?.at ?? null, now)} · nothing watched yet` : stage === "end" ? `You've watched all ${night.total}` : `${away(next?.at ?? null, now)} · you've watched ${E} ${night.seen}`}
          </small>
        </div>
      </Art>
      <Rail night={night} on={on} pick={setPick} />
      <MovesStrip show={show} tab="tonight" night />
      {stage !== "end" && next && (
        <div className="px-4 pt-3">
          <WatchAlong night={night} />
        </div>
      )}
      {stage === "pre" ? (
        <section className="mt-6 px-4">
          <p className="type-label mb-2">The cast · {night.cast.length}</p>
          <CastWall night={night} cols={6} />
        </section>
      ) : (
        e && (
          <section className="mt-5 px-4">
            {/* The finale's card names the winner itself (RecapCard's leavers: the winner first). */}
            <RecapCard night={night} e={e} tone="bare">
              <RecapDoors night={night} n={e.number} />
            </RecapCard>
            {!show.readOnly && (
              <div className="mt-4">
                <EpisodeGifStrip target={{ seasonId: night.seasonId, couchId: night.couchId, episode: e.number, label: showLabel(show), solo: show.solo }} ep={E} />
              </div>
            )}
          </section>
        )
      )}
      {stage !== "pre" && !night.story && (
        <section className="mt-6 px-4">
          <p className="type-label mb-2">The season so far</p>
          <BootOrder night={night} size={28} />
        </section>
      )}
      {stage !== "pre" && (
        <section className="mt-4">
          <StatOfTheWeek seasonId={night.seasonId} show={show} />
          <StatsCard seasonId={night.seasonId} show={show} />
        </section>
      )}
      <section className="mt-7">
        <GamesLine night={night} />
      </section>
    </div>
  );
}

/** The season's rail: a stop an episode. Above each stop the couch's faces on it; below, who left in it; the stop you're reading is
 *  lifted, the next airing ringed, the rest ahead faint. It opens scrolled to your stop. */
function Rail({ night, on, pick }: { night: Night; on: number | null; pick: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const total = night.total ?? Math.max(night.seen + 1, 1);
  const eps = Array.from({ length: total }, (_, i) => i + 1);
  const byEp = new Map(night.watched.map((e) => [e.number, e]));
  useEffect(() => {
    const b = box.current;
    const at = b?.querySelector<HTMLElement>(`[data-stop="${on ?? 1}"]`);
    if (b && at) b.scrollLeft = Math.max(0, at.offsetLeft - b.clientWidth / 2 + at.clientWidth / 2);
  }, [on]);
  const word = night.show.words.ep;
  return (
    <nav aria-label="The season's episodes" className="border-b border-border/70 bg-[var(--background)]">
      <div ref={box} className="flex overflow-x-auto px-3 pb-2 pt-3 [scrollbar-width:none]">
        {eps.map((n) => {
          const e = byEp.get(n);
          const seen = n <= night.seen;
          const nextUp = night.next?.n === n;
          // Before the premiere nobody is on a stop (a face on Ep 1 read as "watched it": the cold read).
          const people = night.people.filter((p) => p.mark === n);
          const out = e?.out ?? [];
          return (
            <button
              key={n}
              type="button"
              data-stop={n}
              disabled={!seen}
              aria-pressed={on === n}
              aria-label={seen ? `${word} ${n}` : `${word} ${n}, not watched yet`}
              onClick={() => pick(n)}
              className={`nd-press relative flex w-[68px] flex-none flex-col items-center gap-1 rounded-[3px] px-1 py-1.5 ${on === n ? "chosen" : ""}`}
            >
              <span className="grid h-[34px] grid-cols-2 content-end gap-0.5">
                {people.slice(0, 4).map((p) => (
                  <span key={p.userId} className={p.you ? "rounded-[2px] outline-1 outline-offset-1 outline-foreground" : ""}>
                    <Avatar id={p.userId} name={p.name} size={16} />
                  </span>
                ))}
              </span>
              <span className="relative flex w-full items-center">
                <i className={`h-[2px] flex-1 ${n === 1 ? "opacity-0" : seen ? "bg-foreground/60" : "bg-border"}`} />
                <span className={`type-num grid size-8 flex-none place-items-center rounded-[3px] text-num-row ${seen ? "bg-secondary" : nextUp ? "outline-2 -outline-offset-2 outline-foreground/70" : "bg-card text-muted-foreground"}`}>{n}</span>
                <i className={`h-[2px] flex-1 ${n === total ? "opacity-0" : n < night.seen ? "bg-foreground/60" : "bg-border"}`} />
              </span>
              <small className={`text-badge ${nextUp ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{nextUp ? whenAirs(night.next!.at, night.now).split(" ")[0] : dated(night.airOf(n)).replace(/^\w+, /, "")}</small>
              <span className="flex min-h-[30px] flex-wrap justify-center gap-0.5">
                {seen &&
                  out.slice(0, 4).map((o) => (
                    <Face key={o.id} src={o.photo} name={o.name} out={!/sole/i.test(o.method ?? "")} className={`rounded-[2px] border-b-2 ${out.length > 2 ? "size-[16px]" : "size-6"} ${/sole/i.test(o.method ?? "") ? "border-good" : "border-live"}`} />
                  ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="px-4 pb-2.5 text-detail text-muted-foreground">{whoWhere(night)}</p>
    </nav>
  );
}
