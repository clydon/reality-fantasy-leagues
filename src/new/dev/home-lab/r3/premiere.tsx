"use client";

// Round 3, staging 1: Premiere. The page is one strip of film: the season's own poster fills the top edge to edge under a clear bar, and every
// show after it is a scene the width of the phone that melts into the next. No boxes. State is place: everyone stands on the show's
// line of light, and whoever moved walks. Dev only.
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { m, AnimatePresence } from "@/components/motion";
import { teamField } from "../../../sports/team-field";
import { Act, byWords, Door, EASE, Here, Img, Life, Roll, Title, Track, useLive, useNews, whenWords, type R3, type ShowThing, type TeamThing, type Thing } from "./kit";

/** The lead: its poster whole, its title the poster's own, the hour and the one act on its foot. */
function Lead({ t, now, onDone }: { t: Thing; now: number; onDone: () => void }) {
  const news = useNews();
  if (t.kind === "team") return <TeamScene t={t} now={now} lead onDone={onDone} />;
  const s = t.show;
  return (
    <section data-r3-lead={t.id} className="dark relative -mt-[74px] text-white">
      <Door t={t} className="block">
        <m.span className="relative block h-[618px] overflow-hidden" initial={news ? { scale: 1.06 } : false} animate={{ scale: 1 }} transition={{ duration: 0.9, ease: EASE }}>
          {/* The poster whole, a little down from the bar, so its own title reads and nobody's forehead is under the buttons. */}
          <Img src={t.art.poster} className="absolute inset-x-0 top-[16px] h-[585px] w-full" />
        </m.span>
        <span aria-hidden className="absolute inset-x-0 top-0 h-[132px] bg-[linear-gradient(180deg,var(--background)_8%,rgba(11,14,21,.6)_55%,transparent)]" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[120px] bg-[linear-gradient(180deg,transparent,rgba(11,14,21,.86)_42%,var(--background)_80%)]" />
      </Door>
      <div className="relative -mt-[62px] px-4">
        <p className="mb-3 flex items-baseline justify-center gap-2.5 [text-shadow:0_1px_10px_rgba(0,0,0,.8)]">
          <b className="type-tab" style={{ fontSize: 26 }}>
            {s.next?.at ? whenWords(s.next.at, now) : s.ready ? "Out now" : ""}
          </b>
          <span className="type-row text-white/85">Episode {s.next?.n ?? s.ready?.n}</span>
        </p>
        {t.due ? <Act due={t.due} now={now} onDone={onDone} /> : null}
        <Here here={t.here} className="mt-2.5" />
      </div>
    </section>
  );
}

/** What else is due: small, plainly there, a tap each. */
function Also({ xs, now }: { xs: Thing[]; now: number }) {
  if (!xs.length) return null;
  return (
    <div data-r3-also={xs.length} className="mt-2 flex gap-2.5 px-4">
      <AnimatePresence initial={false}>
        {xs.slice(0, 2).map((t) => (
          <m.div key={t.id} layout exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.32, ease: EASE }} className="min-w-0 flex-1">
            <Door t={t} className="flex h-[52px] items-center gap-2.5 pr-1">
              {t.kind === "team" ? (
                <span className="grid size-10 flex-none place-items-center overflow-hidden rounded-[4px]" style={{ background: teamField(sideOf(t).color, "lit") }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the couch's own picture of the team */}
                  <img src={sideOf(t).logo} alt="" className="size-8 object-contain" />
                </span>
              ) : (
                <Img src={t.art.poster} position="50% 20%" className="size-10 flex-none rounded-[4px]" />
              )}
              <span className="min-w-0">
                <b className="block truncate type-row leading-tight">{t.due?.title}</b>
                <small className="block type-small text-muted-foreground">{t.due?.by ? byWords(t.due.by, now) : ""}</small>
              </span>
            </Door>
          </m.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

const sideOf = (t: TeamThing) => (t.game.away.id === t.game.mine ? t.game.away : t.game.home);

/** A show as a scene: its art at full light, melting top and foot; its own title; the line everyone stands on. */
function Scene({ t, now, flip }: { t: ShowThing; now: number; flip: boolean }) {
  const s = t.show;
  const mask = "linear-gradient(180deg, transparent 0%, #000 16%, #000 74%, transparent 100%)";
  const word = s.ready ? `Episode ${s.ready.n}` : s.over ? `All ${s.total}` : s.next?.at ? whenWords(s.next.at, now) : "";
  return (
    <section data-r3-scene={t.id} className="dark relative -mt-7 h-[292px] text-white first:mt-0">
      <Door t={t} className="absolute inset-0 block">
        <Img src={t.art.back} position={flip ? "42% 30%" : "58% 30%"} className="absolute inset-0 size-full" style={{ maskImage: mask, WebkitMaskImage: mask }} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[170px] bg-[linear-gradient(180deg,transparent,rgba(11,14,21,.7)_60%,rgba(11,14,21,.2)_100%)]" />
      </Door>
      <div className="pointer-events-none absolute inset-x-4 top-8 flex justify-start [&>*]:pointer-events-auto">
        {t.moved ? <Life t={t} now={now} /> : <Here here={t.here} />}
      </div>
      <div className="pointer-events-none absolute inset-x-4 bottom-6">
        <div className="mb-3.5 flex items-end justify-between gap-4">
          <Title t={t} width={168} size={46} />
          <span className="flex flex-none items-center gap-2 pb-0.5 type-row [text-shadow:0_1px_8px_rgba(0,0,0,.8)]">
            {s.ready && <NewMark />}
            {word}
          </span>
        </div>
        <Track t={t} />
      </div>
    </section>
  );
}

/** A new episode, arriving on its show once. */
export function NewMark() {
  const news = useNews();
  return (
    <m.span initial={news ? { opacity: 0, scale: 1.5 } : false} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, delay: 0.7, ease: EASE }} className="type-kicker rounded-[2px] bg-white px-1.5 py-[3px] text-[#0b0e15]">
      New
    </m.span>
  );
}

/** My team's game as a scene: two colours meeting, their marks large, the hour or the score between. */
function TeamScene({ t, now, lead = false, onDone, every = null }: { t: TeamThing; now: number; lead?: boolean; onDone?: () => void; every?: number | null }) {
  const g = t.game;
  const live = useLive(g, every);
  const h = lead ? 470 : 292;
  const mask = lead ? "linear-gradient(180deg,#000 72%,transparent 100%)" : "linear-gradient(180deg, transparent 0%, #000 18%, #000 78%, transparent 100%)";
  return (
    <section data-r3-team={g.event} className={`dark relative text-white ${lead ? "-mt-[74px]" : "-mt-7"}`} style={{ height: h }}>
      <Door t={t} className="absolute inset-0 block overflow-hidden">
        <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(104deg, ${teamField(g.away.color, "lit")} 0%, ${teamField(g.away.color, "lit")} 40%, ${teamField(g.home.color, "lit", true)} 60%, ${teamField(g.home.color, "lit", true)} 100%)`, maskImage: mask, WebkitMaskImage: mask }} />
        {([g.away, g.home] as const).map((x, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- the couch's own picture of the team
          <img key={x.id} src={x.logo} alt="" className={`absolute top-1/2 object-contain ${i ? "-right-12" : "-left-12"}`} style={{ width: lead ? 250 : 208, height: lead ? 250 : 208, transform: `translateY(${lead ? "-62%" : "-56%"})`, filter: "drop-shadow(0 12px 30px rgba(0,0,0,.45))" }} />
        ))}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[56%] bg-[linear-gradient(180deg,transparent,rgba(11,14,21,.82)_78%)]" />
      </Door>
      <div className="pointer-events-none absolute inset-x-4 bottom-8 text-center [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        {live ? (
          <>
            <span className="flex items-center justify-center gap-6 type-score" style={{ fontSize: 72 }}>
              <Roll n={live.away} />
              <Roll n={live.home} />
            </span>
            <span className="mt-1.5 flex items-center justify-center gap-2 type-row">
              <i className="size-2 animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />
              {live.clock} · {["", "1st", "2nd", "3rd", "4th"][live.q]}
              {live.down && <span className="font-normal text-white/85">{live.down}</span>}
            </span>
          </>
        ) : (
          <>
            <b className="type-title block" style={{ fontSize: 40 }}>
              {g.away.name} at {g.home.name}
            </b>
            <span className="mt-2 block type-row">
              {whenWords(t.at, now)} <span className="font-normal text-white/85">· {g.line}</span>
            </span>
          </>
        )}
        {t.here.length > 0 && <Here here={t.here} word={live ? "is watching" : "is in"} className="mt-1.5" />}
        {lead && t.due && onDone && <Act due={t.due} now={now} onDone={onDone} className="mt-3" />}
      </div>
    </section>
  );
}

/** The rest of the league: one line. */
export function League({ r, className = "" }: { r: R3; className?: string }) {
  const l = r.league;
  if (!l) return null;
  return (
    <a href={`/league/football/nfl/schedule`} data-r3-league={l.on} className={`nd-press flex h-12 items-center gap-2.5 px-4 type-row ${className}`}>
      {l.on > 0 && <i className="size-2 flex-none animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden />}
      <b>
        {l.name} {l.week}
      </b>
      <span className="font-normal text-muted-foreground">{l.on ? `${l.on} on now` : l.next}</span>
      <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
    </a>
  );
}

export function Premiere({ r, every }: { r: R3; every: number | null }) {
  const [gone, setGone] = useState<string[]>([]);
  const queue = [r.lead, ...r.also].filter((x): x is Thing => !!x);
  // A move done: the next thing takes its place. The show itself stays, below.
  const left = queue.filter((x) => !gone.includes(x.id));
  const lead = left[0] ?? r.lead;
  const also = left.slice(1);
  const rest = [...(r.lead && lead !== r.lead ? [r.lead] : []), ...r.mine].filter((x) => x !== lead);
  return (
    <div data-r3="premiere">
      <AnimatePresence mode="popLayout" initial={false}>
        {lead && (
          <m.div key={lead.id} initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} transition={{ duration: 0.42, ease: EASE }}>
            <Lead t={lead} now={r.now} onDone={() => setGone((g) => [...g, lead.id])} />
          </m.div>
        )}
      </AnimatePresence>
      <Also xs={also} now={r.now} />
      <div className="mt-1">
        {rest.map((t, i) => (t.kind === "show" ? <Scene key={t.id} t={t} now={r.now} flip={i % 2 === 1} /> : <TeamScene key={t.id} t={t} now={r.now} every={every} />))}
      </div>
      <League r={r} className="mt-1" />
      {r.theirs.length > 0 && (
        <div className="mt-4">
          {r.theirs.map((t, i) => (
            <Scene key={t.id} t={t} now={r.now} flip={i % 2 === 0} />
          ))}
        </div>
      )}
    </div>
  );
}
