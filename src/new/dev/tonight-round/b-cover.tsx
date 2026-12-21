"use client";

// Direction B, Cover story (docs/design-round/tonight-r2-shape.md): the last episode is the cover. A masthead line says where you are
// and what's next; the leavers' photos are the cover photo with the headline across their foot; the write-up is the lede; earlier
// episodes are back issues to swipe; the couch is the byline.

import { useEffect, useRef, useState } from "react";
import { ChevronRight, Tv } from "lucide-react";
import { MovesStrip } from "../../show/strip";
import { showLabel } from "../../show/react";
import { Face } from "../../show/parts";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { away, BootOrder, headlineOf, CouchRow, dated, finale, GamesLine, howLeft, RecapDoors, whenAirs, type Night } from "./parts";

export function Cover({ night }: { night: Night }) {
  const { show, stage, next, now } = night;
  const E = show.words.ep;
  const [pick, setPick] = useState<number | null>(null);
  const e = night.watched.find((x) => x.number === pick) ?? night.last;
  const f = stage === "end" ? finale(night) : null;
  return (
    <div data-direction="b">
      {/* The masthead: the show, where you are, what's next and its one action. */}
      <header className="px-4 pb-3 pt-[60px]">
        <p className="type-kicker text-muted-foreground">{showLabel(show)}</p>
        <div className="mt-1.5 flex items-end justify-between gap-3">
          <p className="min-w-0">
            <b className="type-caption block text-num-lead italic leading-none">{stage === "end" ? "The season is over" : next ? `${E} ${next.n} · ${whenAirs(next.at, now)}` : `${E} ${night.seen}`}</b>
            <small className="mt-1 block text-detail text-muted-foreground">
              {stage === "pre" ? `The premiere · ${away(next?.at ?? null, now)}` : stage === "end" ? `You watched all ${night.total}` : `Watched through ${E} ${night.seen} · ${away(next?.at ?? null, now)}`}
            </small>
          </p>
          {stage !== "end" && next && (
            <button type="button" className={`nd-press flex h-11 flex-none items-center gap-1.5 rounded-[3px] px-3 type-button ${night.due ? "outline-1 -outline-offset-1 outline-edge" : "bg-chyron text-chyron-foreground"}`}>
              <Tv className="size-4" aria-hidden />
              Watch along
            </button>
          )}
        </div>
      </header>
      <MovesStrip show={show} tab="tonight" night />
      {stage === "pre" ? <PremiereCover night={night} /> : e ? <EpisodeCover night={night} e={e} winner={stage === "end" && e.number === night.total ? (f?.winner ?? null) : null} /> : null}
      {stage !== "pre" && e && (
        <article className="px-4 pt-4">
          {e.summary && <p className="type-body text-body leading-relaxed text-foreground/90 first-letter:float-left first-letter:mr-1.5 first-letter:font-display first-letter:text-headline first-letter:font-black first-letter:italic first-letter:leading-[0.8]">{e.summary}</p>}
          {(e.happened ?? []).length > 0 && (
            <div className="mt-4 flex flex-col gap-2 border-l-0">
              {(e.happened ?? []).map((h) => (
                <p key={h.label} className="flex items-center gap-3 rounded-[4px] bg-card px-3.5 py-2.5">
                  <span className="flex -space-x-2">
                    {h.winners.slice(0, 3).map((w) => (
                      <Face key={w.name} src={w.face?.photo ?? null} name={w.name} className="size-9 rounded-full ring-2 ring-card" />
                    ))}
                  </span>
                  <span className="min-w-0">
                    <b className="type-caption block text-body italic leading-none">{h.label}</b>
                    <small className="block text-detail text-muted-foreground">{h.winners.map((w) => w.name).join(" and ")}</small>
                  </span>
                </p>
              ))}
            </div>
          )}
          <RecapDoors night={night} n={e.number} />
        </article>
      )}
      <section className="mt-6">
        <p className="type-label mb-2 px-4">On the couch</p>
        <CouchRow night={night} compact />
      </section>
      {night.watched.length > 1 && <BackIssues night={night} on={e?.number ?? null} pick={setPick} />}
      {stage !== "pre" && !night.story && (
        <section className="mt-6 px-4">
          <p className="type-label mb-2">The season so far</p>
          <BootOrder night={night} size={28} />
        </section>
      )}
      <section className="mt-7">
        <GamesLine night={night} />
      </section>
    </div>
  );
}

/** An episode's cover: its leavers' photos side by side, edge to edge (the winner's alone after the finale; the show's art when nobody
 *  left), the dateline and the headline across their foot. */
function EpisodeCover({ night, e, winner }: { night: Night; e: EpisodeRow; winner: { name: string; photo: string | null; method?: string | null } | null }) {
  const out = winner ? [winner] : (e.out ?? []).filter((o) => !/sole/i.test(o.method ?? ""));
  const art = night.show.header?.show.backdropUrl || night.show.header?.show.artUrl || null;
  const names = winner ? `${winner.name} · Sole Survivor` : out.map((o) => `${o.name} · ${howLeft(o).toLowerCase()}`).join("\n");
  return (
    <section data-cover={e.number} className="relative h-[400px] overflow-hidden">
      <div className="absolute inset-0 flex">
        {out.length ? (
          out.slice(0, 4).map((o) => <Face key={o.name} src={o.photo} name={o.name} className="h-full min-w-0 flex-1 text-6xl" />)
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          art && <img src={art} alt="" className="size-full object-cover" />
        )}
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_14_21/0)_30%,rgb(11_14_21/.7)_60%,var(--background)_96%)]" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-1">
        <p className="type-kicker text-white/85">
          {night.show.words.episode} {e.number} · {dated(night.airOf(e.number))}
        </p>
        <h2 className="type-caption mt-1.5 text-headline italic leading-[0.92] [text-wrap:balance]">{winner ? `${winner.name.split(" ")[0]} won the season` : headlineOf(e, night.show.words.episode)}</h2>
        <p className="mt-2 whitespace-pre-line text-detail text-white/80">{names}</p>
      </div>
    </section>
  );
}

/** Before the premiere: the cast is the cover, every face in one mosaic, the premiere's line across its foot. */
function PremiereCover({ night }: { night: Night }) {
  const { next, now } = night;
  const tribes = [...new Set(night.cast.map((c) => c.tribe?.name).filter(Boolean))];
  return (
    <section data-cover="premiere" className="relative overflow-hidden">
      <div className="grid grid-cols-7 gap-px">
        {night.cast.map((c) => (
          <Face key={c.id} src={c.photo} name={c.name} className="aspect-[3/4] w-full" />
        ))}
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_14_21/0)_25%,rgb(11_14_21/.75)_62%,var(--background)_98%)]" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-1">
        <p className="type-kicker text-white/85">{night.show.words.episode} 1 · {dated(next?.at ?? null)}</p>
        <h2 className="type-caption mt-1.5 text-headline italic leading-[0.92]">{night.cast.length} castaways{tribes.length ? `, ${tribes.length} tribes` : ""}</h2>
        <p className="mt-2 text-detail text-white/80">{[tribes.join(" and "), `the premiere ${whenAirs(next?.at ?? null, now)}`].filter(Boolean).join(" · ")}</p>
      </div>
    </section>
  );
}

/** Earlier episodes as back issues: a row of small covers to swipe, the one you're reading lifted. */
function BackIssues({ night, on, pick }: { night: Night; on: number | null; pick: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(true);
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const f = () => setMore(b.scrollLeft + b.clientWidth < b.scrollWidth - 4);
    f();
    b.addEventListener("scroll", f, { passive: true });
    return () => b.removeEventListener("scroll", f);
  }, []);
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between px-4">
        <p className="type-label">Back issues · {night.watched.length}</p>
        {more && (
          <span className="flex items-center text-detail text-muted-foreground">
            Swipe <ChevronRight className="size-3.5" aria-hidden />
          </span>
        )}
      </div>
      <div ref={box} className="flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {night.watched.map((e) => {
          const o = (e.out ?? []).find((x) => /sole/i.test(x.method ?? "")) ?? (e.out ?? [])[0];
          return (
            <button key={e.number} type="button" aria-pressed={on === e.number} onClick={() => pick(e.number)} className={`nd-press relative h-[150px] w-[112px] flex-none overflow-hidden rounded-[3px] text-left ${on === e.number ? "chosen" : "bg-card"}`}>
              {o ? <Face src={o.photo} name={o.name} className="absolute inset-0 size-full" /> : null}
              <span className="absolute inset-0 bg-[linear-gradient(180deg,transparent_35%,rgb(11_14_21/.92))]" />
              <span className="absolute inset-x-0 bottom-0 p-2">
                <b className="type-num block text-num-row">{night.show.words.ep} {e.number}</b>
                <small className="line-clamp-2 block text-detail font-semibold leading-tight text-white/85">{headlineOf(e, night.show.words.episode)}</small>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
