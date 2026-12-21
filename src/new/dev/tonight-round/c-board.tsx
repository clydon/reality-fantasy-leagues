"use client";

// Direction C, The board (docs/design-round/tonight-r2-shape.md): Tonight as a scoreboard. A strip of three cells (watched, next, still
// in), the couch on one episode track, the last episode's box score, its write-up, the season as a grid of who left when.

import type { ReactNode } from "react";
import { Tv } from "lucide-react";
import { MovesStrip } from "../../show/strip";
import { StatsCard } from "../../show/stats";
import { showLabel } from "../../show/react";
import { Avatar } from "../../ui/bars";
import { Face } from "../../show/parts";
import { Art, CastWall, finale, GamesLine, Head, Leaver, RecapDoors, RecapPager, whenAirs, away, type Night } from "./parts";

const Cell = ({ label, big, small }: { label: string; big: ReactNode; small?: ReactNode }) => (
  <div className="flex min-w-0 flex-col gap-0.5 px-3 py-2.5">
    <span className="type-label text-white/70">{label}</span>
    <b className="type-num text-num-lead leading-none">{big}</b>
    {small ? <small className="truncate text-detail text-white/70">{small}</small> : null}
  </div>
);

export function Board({ night }: { night: Night }) {
  const { show, stage, next, now } = night;
  const E = show.words.ep;
  const still = night.cast.filter((c) => !c.left || c.won).length;
  const f = stage === "end" ? finale(night) : null;
  return (
    <div data-direction="c">
      <Art night={night} className="h-[214px]" strength="deep">
        <div className="flex h-[214px] flex-col justify-end">
          <p className="type-kicker px-4 text-white/80">{showLabel(show)}</p>
          <div className="mt-2 grid grid-cols-3 divide-x divide-white/15 border-t border-white/15 bg-black/25 backdrop-blur-[2px]">
            <Cell label="Watched" big={stage === "pre" ? "None" : `${E} ${night.seen}`} small={stage === "end" ? "The finale" : `of ${night.total ?? "?"}`} />
            <Cell label={stage === "end" ? "Winner" : "Next"} big={stage === "end" ? (f?.winner?.name.split(" ")[0] ?? "") : next ? `${E} ${next.n}` : ""} small={stage === "end" ? "Sole Survivor" : next ? whenAirs(next.at, now) : ""} />
            {night.story ? (
              <Cell label="To go" big={night.total ? night.total - night.seen : "?"} small={`of ${night.total ?? "?"} episodes`} />
            ) : (
              <Cell label={stage === "end" ? "Season" : "Still in"} big={stage === "end" ? `${night.total}` : still || night.cast.length} small={stage === "end" ? "episodes" : `of ${night.cast.length}`} />
            )}
          </div>
        </div>
      </Art>
      {stage !== "end" && next && (
        <div className="px-4 pt-3">
          <button type="button" className={`nd-press flex h-12 w-full items-center justify-center gap-2 rounded-[3px] type-button ${night.due ? "outline-1 -outline-offset-1 outline-edge" : "bg-chyron text-chyron-foreground"}`}>
            <Tv className="size-5" aria-hidden />
            Watch along · {away(next.at, now)}
          </button>
        </div>
      )}
      <MovesStrip show={show} tab="tonight" night />
      <section className="mt-6">
        <Head aside="where everyone is">The couch</Head>
        <Track night={night} />
      </section>
      {stage === "pre" ? (
        <section className="mt-7 px-4">
          <Head aside={`${night.cast.length} castaways`}>The cast</Head>
          <div className="-mx-4 px-4">
            <CastWall night={night} cols={6} />
          </div>
        </section>
      ) : (
        night.last && (
          <section className="mt-7">
            {!night.story && <Head aside={stage === "end" ? "The finale" : "Your last episode"}>{`${E} ${night.last.number} box score`}</Head>}
            {!night.story && <BoxScore night={night} />}
            <div className={night.story ? "" : "mt-5"}>
              {night.story ? <Head aside="newest first">What happened</Head> : <p className="type-label mb-2 px-4">What happened · newest first</p>}
              <RecapPager night={night} foot={(e) => <RecapDoors night={night} n={e.number} />} />
            </div>
          </section>
        )
      )}
      {stage !== "pre" && !night.story && (
        <section className="mt-7">
          <Head aside="who left when">The season</Head>
          <Grid night={night} />
          <StatsCard seasonId={night.seasonId} show={show} />
        </section>
      )}
      <section className="mt-7">
        <GamesLine night={night} />
      </section>
    </div>
  );
}

/** The couch on one track of the season's episodes: each person's face above the episode they're on, the next airing marked. */
function Track({ night }: { night: Night }) {
  const total = night.total ?? Math.max(night.seen + 1, 1);
  const eps = Array.from({ length: total }, (_, i) => i + 1);
  const at = new Map<number, typeof night.people>();
  for (const p of night.people) if (p.mark != null) at.set(Math.max(0, p.mark), [...(at.get(Math.max(0, p.mark)) ?? []), p]);
  return (
    <div className="px-4">
      <div className="grid items-end gap-px" style={{ gridTemplateColumns: `repeat(${total + 1}, minmax(0, 1fr))` }}>
        {[0, ...eps].map((n) => (
          <div key={n} className="flex min-h-[64px] flex-col-reverse items-center gap-0.5 pb-1">
            {(at.get(n) ?? []).map((p) => (
              <span key={p.userId} title={p.name} className={p.you ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}>
                <Avatar id={p.userId} name={p.name} size={22} />
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${total + 1}, minmax(0, 1fr))` }}>
        {[0, ...eps].map((n) => {
          const nextUp = night.next?.n === n;
          const aired = n <= night.show.latestAired;
          return (
            <span key={n} className={`flex h-7 items-center justify-center text-badge ${n === 0 ? "" : aired ? "bg-secondary font-semibold" : "bg-card text-muted-foreground"} ${nextUp ? "outline-2 -outline-offset-2 outline-foreground/70" : ""}`}>
              {n === 0 ? "" : n}
            </span>
          );
        })}
      </div>
      {night.next && <p className="mt-1.5 text-detail text-muted-foreground">{`${night.show.words.ep} ${night.next.n}`} airs {whenAirs(night.next.at, night.now)}, outlined</p>}
    </div>
  );
}

/** The last episode as a box score: who left, then what was won, each a tile with faces. */
function BoxScore({ night }: { night: Night }) {
  const e = night.last!;
  const out = (e.out ?? []).filter((o) => !/sole/i.test(o.method ?? ""));
  const won = (e.out ?? []).find((o) => /sole/i.test(o.method ?? ""));
  return (
    <div className="grid grid-cols-2 gap-2 px-4">
      {won && (
        <div className="col-span-2 rounded-[4px] bg-card p-3">
          <p className="type-label mb-2">Won the season</p>
          <Leaver o={won} wide />
        </div>
      )}
      <div className={`rounded-[4px] bg-card p-3 ${out.length > 1 || won ? "col-span-2" : ""}`}>
        <p className="type-label mb-2">{out.length ? `Left · ${out.length}` : "Nobody left"}</p>
        {out.length ? (
          <div className={`grid gap-2 ${out.length > 1 ? "grid-cols-2" : ""}`}>
            {out.map((o) => (
              <Leaver key={o.id} o={o} />
            ))}
          </div>
        ) : (
          <p className="text-detail text-muted-foreground">Everyone is still in.</p>
        )}
      </div>
      {(e.happened ?? []).map((h) => (
        <div key={h.label} className="rounded-[4px] bg-card p-3">
          <p className="type-label mb-2">{h.label}</p>
          <div className="flex flex-col gap-1.5">
            {h.winners.slice(0, 3).map((w) => (
              <span key={w.name} className="flex items-center gap-2">
                <Face src={w.face?.photo ?? null} name={w.name} className="size-8 rounded-[3px]" />
                <b className="text-row font-semibold">{w.name}</b>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The season as a grid: each episode you've watched a column, its leavers' faces in it; the ones still in at the end. */
function Grid({ night }: { night: Night }) {
  const eps = [...night.watched].reverse();
  return (
    <div className="overflow-x-auto px-4 [scrollbar-width:none]">
      <div className="flex gap-1">
        {eps.map((e) => (
          <div key={e.number} className="flex w-[34px] flex-none flex-col items-center gap-1">
            {(e.out ?? []).length ? (
              (e.out ?? []).map((o) => <Face key={o.id} src={o.photo} name={o.name} out={!/sole/i.test(o.method ?? "")} className={`size-[30px] rounded-[2px] ${/sole/i.test(o.method ?? "") ? "outline-2 outline-good" : ""}`} />)
            ) : (
              <span className="grid size-[30px] place-items-center rounded-[2px] bg-card text-badge text-muted-foreground">0</span>
            )}
            <span className="type-num text-badge text-muted-foreground">{e.number}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
