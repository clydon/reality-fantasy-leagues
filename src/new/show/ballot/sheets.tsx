"use client";

// What's behind a pick: more about them, who picked whom, and the one thing there is to play.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronRight, Pause, Play } from "lucide-react";
import { Sheet } from "../../ui/sheet";
import { useSheetHistory } from "../../ui/sheet-history";
import { useApp } from "./app";
import { readJson } from "./data";
import { listed, nomineeOf, pickedBy, playWord, points, titleOf, weighed, type Award, type Nominee } from "./model";
import { Close, Face, Thumb } from "./parts";
import { sized } from "./pictures";

/* eslint-disable @next/next/no-img-element -- TMDB's and Apple's pictures, in the sizes they come in */
const Head = ({ children, aside }: { children: ReactNode; aside?: ReactNode }) => <div className="mb-2.5 mt-6 flex items-baseline justify-between gap-3 first:mt-1"><h3 className="type-section">{children}</h3>{aside && <span className="type-small text-muted-foreground">{aside}</span>}</div>;
const hours = (m?: number | null) => (m ? (m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`) : "");

interface Work { is?: string; name?: string; year?: number | null; minutes?: number | null; cast?: { id: number; name: string; part?: string | null; picture?: string | null }[]; watch?: { from?: string; stream?: Place[]; free?: Place[]; rent?: Place[] } | null; imdb?: string | null; link?: string | null; courtesy?: string }
interface Place { name: string; logo: string | null }
interface Whole { person: { known?: { id: string; name: string; part?: string | null; picture?: string | null }[]; imdb?: string | null } | null; work: Work | null }

/** Everything about one of them, and where else they're up tonight. Nothing about who won is in it. */
export function More({ a, n, as = n.key, up, open, onOpenChange, onPlay }: { a: Award; n: Nominee; /** a film by itself: whichever of the award's nominees it's asked about as */ as?: string; /** every award it's up for, in place of what else they're up for */ up?: ReactNode; open: boolean; onOpenChange: (o: boolean) => void; onPlay: () => void }) {
  const { b, seasonId, leagueId, go } = useApp();
  const { data } = useQuery({ queryKey: ["new-design", "ballot-more", seasonId, a.key, as], queryFn: () => readJson<Whole>(`/api/seasons/${seasonId}/ballot?league=${leagueId}&award=${a.key}&more=${encodeURIComponent(as)}`), enabled: open, staleTime: 3_600_000 });
  const person = n.kind === "person", w = data?.work ?? null, music = w?.is === "song" || w?.is === "album" || w?.is === "podcast";
  const also = b.awards.flatMap((x) => x.nominees.filter((m) => (n.work ? m.work === n.work : m.self === n.self) && !(x.key === a.key && m.key === n.key)).map((m) => ({ a: x, n: m })));
  const known = (!up && data?.person?.known) || [], cast = (w?.cast ?? []).filter((c) => c.name !== n.name), faces = cast.filter((c) => c.picture), bare = cast.filter((c) => !c.picture);
  const watch = w?.watch ? ([["Stream", w.watch.stream], ["Free", w.watch.free], ["Rent", w.watch.rent]] as const).flatMap(([how, l]) => (l ?? []).map((p) => ({ how, ...p }))).filter((p, i, all) => all.findIndex((x) => x.name === p.name) === i).slice(0, 6) : [];
  const imdb = (person && data?.person?.imdb) || w?.imdb || null;
  const facts = [!person && n.kind === "work" && w?.year, hours(w?.minutes)].filter(Boolean).join(", ");
  const sub = n.kind === "song" || (n.kind === "cover" && n.for) ? [(n.sings || n.who) && `Sung by ${n.sings ?? n.who}`, n.for && `for ${n.for}`].filter(Boolean).join(", ") : person ? [n.for, facts].filter(Boolean).join(", ") : facts || n.who;
  const pic = sized(n.stills[0] ?? n.still, "w780") ?? (person ? null : n.picture);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} tall title={n.name} subtitle={sub || undefined}>
      {n.play ? (
        <button type="button" onClick={onPlay} className="nd-press relative -mx-4 block aspect-video w-[calc(100%+32px)] overflow-hidden bg-secondary text-left">
          {pic && <img src={pic} alt="" className="absolute inset-0 size-full object-cover" />}
          <i aria-hidden className="absolute inset-0 bg-[linear-gradient(0deg,rgba(6,9,14,.85),transparent_55%)]" />
          <span className="absolute bottom-3 left-4 right-4 flex items-center gap-3"><span className="grid size-12 flex-none place-items-center rounded-full bg-foreground/[.22] backdrop-blur-md"><Play className="ml-0.5 size-6 fill-current" aria-hidden /></span><span className="min-w-0"><b className="type-row block">{playWord(n)}</b><span className="type-small block text-[#dfe5f0]">{n.play.is === "scene" ? n.play.title : titleOf(n)}</span></span></span>
        </button>
      ) : pic && <img src={pic} alt="" className="-mx-4 block aspect-video w-[calc(100%+32px)] max-w-none object-cover" />}
      {!person && n.line && <p className="type-body mt-4">{n.line}</p>}
      {!data && <div aria-busy className="mt-6 h-40 animate-pulse rounded-[3px] bg-secondary" />}
      {!!known.length && <><Head>You might know them from</Head><div className="bal-swipe -mx-4 flex gap-2.5 overflow-x-auto px-4">{known.map((k) => <span key={k.id} className="w-[104px] flex-none">{k.picture && <img src={k.picture} alt="" loading="lazy" className="h-[156px] w-[104px] rounded-[3px] object-cover" />}<b className="type-small mt-1.5 block font-semibold leading-[1.2]">{k.name}</b>{k.part && <span className="type-small mt-0.5 block leading-[1.2] text-muted-foreground">{k.part}</span>}</span>)}</div></>}
      {up && <><Head>Up for</Head>{up}</>}
      {data && !up && !!also.length && (
        <>
          <Head aside={`${also.length + 1} in all`}>Also up for</Head>
          <div className="-mx-4">
            {also.map((x) => {
              const mine = nomineeOf(x.a, x.a.pick);
              return (
                <button key={x.a.key + x.n.key} type="button" onClick={() => { onOpenChange(false); go("pick", x.a.key); }} className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border px-4 py-2 text-left">
                  <span className="min-w-0 flex-1"><b className="type-row block">{x.a.called}</b><span className="type-small block text-muted-foreground">{x.n.name !== n.name && x.n.kind !== "work" ? x.n.name : mine ? (mine.key === x.n.key ? "Your pick" : `You picked ${mine.name}`) : "Not picked yet"}</span></span>
                  {mine && <Thumb n={mine} size="w185" className={`h-[44px] w-[34px] flex-none rounded-[2px] ${mine.key === x.n.key ? "" : "opacity-45"}`} />}
                  <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
                </button>
              );
            })}
          </div>
        </>
      )}
      {!music && !!cast.length && (
        <>
          <Head>{person ? `Who else is in it` : "Who’s in it"}</Head>
          <div className="bal-swipe -mx-4 flex gap-3 overflow-x-auto px-4">{faces.map((c) => <span key={c.id + c.name} className="w-[92px] flex-none"><img src={c.picture!} alt="" loading="lazy" className="h-[116px] w-[92px] rounded-[3px] object-cover object-top" /><b className="type-small mt-1.5 block font-semibold leading-[1.2]">{c.name}</b>{c.part && <span className="type-small mt-0.5 block leading-[1.2] text-muted-foreground">{c.part}</span>}</span>)}</div>
          {!!bare.length && <p className={`type-sub text-[#c9d1e0] ${faces.length ? "mt-3" : ""}`}>{!!faces.length && "Also "}{listed(bare.map((c) => c.name))}</p>}
        </>
      )}
      {!!watch.length && (
        <>
          <Head aside={`From ${w!.watch!.from ?? "JustWatch"}`}>Where to watch</Head>
          <div className="flex flex-wrap gap-x-5 gap-y-3">{watch.map((x) => <span key={x.how + x.name} className="flex items-center gap-2.5">{x.logo && <img src={x.logo} alt="" className="size-10 rounded-[6px]" />}<span><b className="type-sub block font-semibold leading-[1.2]">{x.name}</b><span className="type-small block text-muted-foreground">{x.how}</span></span></span>)}</div>
        </>
      )}
      {data && (
        <div className="mt-6 flex items-center justify-between gap-3">
          <p className="type-small text-muted-foreground">{music ? `Courtesy of ${w!.courtesy ?? "iTunes"}.` : w || data.person ? "Pictures and facts from TMDB, which doesn’t endorse or certify us." : ""}</p>
          {(imdb || (music && w?.link)) && <a href={(imdb ?? w!.link)!} target="_blank" rel="noopener noreferrer" className="nd-press type-small -mr-2 flex h-11 flex-none items-center gap-1 px-2 font-semibold">{imdb ? (person && data.person?.imdb ? "Their IMDb page" : "IMDb page") : "On Apple"}<ArrowUpRight className="size-4" aria-hidden /></a>}
        </div>
      )}
    </Sheet>
  );
}

/** It, playing, over whatever's there. Nothing's asked of YouTube or Apple till it's opened. */
export function Playing({ n, open, onClose }: { n: Nominee; open: boolean; onClose: () => void }) {
  return open && n.play ? <Player n={n} onClose={onClose} /> : null;
}
function Player({ n, onClose }: { n: Nominee; onClose: () => void }) {
  useSheetHistory(true, onClose);
  const play = n.play!, heard = play.is === "listen";
  const audio = useRef<HTMLAudioElement>(null), close = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(true), [at, setAt] = useState(0);
  useEffect(() => { close.current?.querySelector("button")?.focus({ preventScroll: true }); }, []);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const title = play.is === "scene" ? (play.title ?? "").replace(/ [-–|] Movie Clip$/i, "") : heard ? n.name : `${titleOf(n)}, the trailer`;
  return (
    <div ref={close} className="bal-down absolute inset-x-0 top-0 z-50 bg-[#05070b] pb-3.5 shadow-[0_24px_40px_rgba(0,0,0,.55)]" role="dialog" aria-label={playWord(n)}>
      <div className="flex h-[54px] items-center gap-3 pl-4 pr-1.5">
        <span className="min-w-0 flex-1"><b className="type-row block truncate leading-[1.2]">{title}</b><span className="type-small block truncate leading-[1.25] text-muted-foreground">{heard ? `${n.sings || n.who ? `${n.sings ?? n.who}. ` : ""}Courtesy of ${play.courtesy ?? "iTunes"}` : play.is === "scene" && play.by ? `${play.by}, on YouTube` : "On YouTube"}</span></span>
        {heard && play.link && <a href={play.link} target="_blank" rel="noopener noreferrer" className="nd-press type-small flex h-11 flex-none items-center gap-1 px-1 font-semibold">Apple Music<ArrowUpRight className="size-4" aria-hidden /></a>}
        <Close onClick={onClose} />
      </div>
      {heard ? (
        <div className="flex items-center gap-4 px-4">
          <span className="relative block size-[170px] flex-none overflow-hidden rounded-[3px] bg-secondary">{n.picture && <img src={n.picture} alt="" className="absolute inset-0 size-full object-cover" />}</span>
          <div className="min-w-0 flex-1">
            <button type="button" aria-label={on ? "Pause" : "Play"} onClick={() => { const el = audio.current; if (el) void (on ? el.pause() : el.play()); }} className="nd-press grid size-[60px] place-items-center rounded-full bg-foreground text-background">{on ? <Pause className="size-7 fill-current" aria-hidden /> : <Play className="ml-1 size-7 fill-current" aria-hidden />}</button>
            <span className="mt-5 block h-[3px] bg-foreground/[.28]"><i className="block h-full origin-left bg-foreground" style={{ transform: `scaleX(${at})` }} /></span>
          </div>
          <audio ref={audio} src={play.url} autoPlay onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime / (e.currentTarget.duration || 30))} />
        </div>
      ) : (
        <iframe title={title} src={`https://www.youtube-nocookie.com/embed/${play.youtube}?autoplay=1&playsinline=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="block aspect-video w-full border-0 bg-black" />
      )}
    </div>
  );
}

/** One award, and who everybody has. */
export function Everybody({ a, open, onOpenChange }: { a: Award; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { b } = useApp(), pays = weighed(b, a);
  const rows = a.nominees.map((n) => ({ n, who: [...(b.you && a.pick === n.key ? [b.you] : []), ...pickedBy(b, a, n.key)] })).sort((x, y) => y.who.length - x.who.length);
  const had = new Set(rows.flatMap((r) => r.who.map((f) => f.id))), waiting = b.others.filter((f) => !had.has(f.id)), top = Math.max(1, ...rows.map((r) => r.who.length));
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={a.called} subtitle="What everybody’s picked">
      <div className="-mx-4">
        {rows.map(({ n, who }) => (
          <div key={n.key} className="relative flex min-h-[84px] items-stretch gap-3 overflow-hidden border-t border-border first:border-t-0">
            {!!who.length && <i aria-hidden className="bal-len absolute inset-y-0 left-0 origin-left bg-secondary [clip-path:polygon(0_0,100%_0,calc(100%_-_18px)_100%,0_100%)]" style={{ width: `${30 + (who.length / top) * 70}%` }} />}
            <Thumb n={n} size="w185" className={`w-[64px] flex-none ${who.length ? "" : "opacity-50"}`} />
            <span className="relative min-w-0 flex-1 py-2.5 pr-4">
              <span className="flex items-baseline justify-between gap-3"><b className={`type-bar-title min-w-0 ${who.length ? "" : "text-muted-foreground"}`}>{n.name}</b>{pays && <span className="type-small flex-none text-muted-foreground">{points(n.worth)}</span>}</span>
              {who.length ? <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5">{who.map((f) => <span key={f.id} className="type-sub flex min-h-8 items-center gap-1.5 font-semibold"><Face f={f} size={28} />{f.you ? "You" : f.name}</span>)}</span> : <span className="type-small mt-1.5 block text-muted-foreground">Nobody</span>}
            </span>
          </div>
        ))}
      </div>
      {!!waiting.length && <p className="type-small mt-4 text-muted-foreground">{listed(waiting.map((f) => f.name))} {waiting.length === 1 ? "hasn’t" : "haven’t"} picked this one.</p>}
    </Sheet>
  );
}
