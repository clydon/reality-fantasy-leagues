"use client";

// Your films: the one page a game played with them is on, from when they're dealt till it's over. Yours, each with every award it's up for along its foot; the awards, with whoever of yours is up for each;
// and everybody's. There's nothing to do on it but look, till somebody says who won one.
import { useEffect, useState } from "react";
import { ChevronLeft, Ellipsis, UserPlus } from "lucide-react";
import { CALLED } from "@/lib/game/awards/ballot.js";
import { lockTime } from "../../../clock";
import { useApp } from "../app";
import { ord, winnersOf, type Award } from "../model";
import { IsIn } from "../night";
import { Crowd, Paper, type Mark } from "../paper";
import { FitLine, Press } from "../parts";
import { ahead, sized } from "../pictures";
import { filmsIn, handOf, wordsFor } from "./films";
import { Hand, Table } from "./parts";

type View = "yours" | "awards" | "all";
/** Which of them was open, for as long as the app is: back from a card, it's the one you left. */
const last = new Map<string, View>();

export function YourFilms() {
  const { b, leagueId, go, leave, menu, invite, reveal } = useApp(), { page } = b, x = filmsIn(b)!, w = wordsFor(x.are);
  const me = b.you, mine = handOf(x, me), begun = page.night.begun, told = b.awards.some((a) => a.won), waiting = b.awards.filter((a) => a.covered);
  const [view, show] = useState<View>(() => (mine.length ? (last.get(leagueId) ?? "yours") : last.get(leagueId) === "awards" ? "awards" : "all"));
  const setView = (v: View) => { last.set(leagueId, v); show(v); };
  const playing = page.people.filter((p) => p.playing);
  const people = begun ? playing.map((f) => ({ f, top: f.points })) : [...playing].sort((p, q) => q.picked - p.picked).map((f) => ({ f, top: f.picked }));
  const mark = (a: Award): Mark => (a.covered ? "covered" : a.won && a.won.right !== null ? (a.won.right ? "right" : "wrong") : a.won ? "wrong" : "open");
  const at = page.night.startsAt && !begun ? lockTime(Date.parse(page.night.startsAt)) : null;
  // What a card opened from here shows is had before it's asked for.
  const keys = mine.map((f) => f.key).join();
  useEffect(() => { ahead(mine.slice(0, 5).flatMap((f) => [sized(f.n.still, "w780"), sized(f.n.lettering, "w300")])); // eslint-disable-next-line react-hooks/exhaustive-deps -- by which they are
  }, [keys]);
  const open = (a: Award) => (a.covered ? reveal(a) : a.won ? go("winner", a.key) : go(begun && me ? "tell" : "award", a.key));
  return (
    <main data-at={begun ? "films-night" : "films-before"} data-view={view} className="bal-page-tall mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      <div className="flex h-[56px] flex-none items-center gap-0.5 pl-1 pr-1">
        <button type="button" aria-label="Back" onClick={leave} className="nd-press grid size-11 flex-none place-items-center"><ChevronLeft className="size-6" aria-hidden /></button>
        <div className="min-w-0 flex-1 pr-3"><h1 className="type-title"><FitLine sizes={[34, 32, 30, 28, 26, 24, 22]}>{CALLED[x.how]}</FitLine></h1></div>
        {begun && me?.playing ? <span className="flex items-baseline gap-2"><b className="type-score text-headline-card">{me.points}</b><span className="type-row text-[#c9d1e0]">{told && me.place && playing.length > 1 ? ord(me.place) : me.points === 1 ? "point" : "points"}</span></span> : !!mine.length && x.are !== "both" && <span className="type-row whitespace-nowrap text-[#c9d1e0]">{w.count(mine.length)}</span>}
        <button type="button" aria-label="Options" onClick={menu} className="nd-press grid size-11 flex-none place-items-center"><Ellipsis className="size-5" aria-hidden /></button>
      </div>
      <div className="flex-none pb-2.5 pt-1">
        {!begun && <p className="type-small px-3 pb-2 text-[#c9d1e0]">How many awards each of you is up for</p>}
        <Crowd even list={people.map((p) => ({ ...p, under: p.f.name, you: p.f.you }))} onTap={(f) => go("friend", f.id)} />
      </div>
      <div className={`mx-3 mb-2 grid flex-none gap-1 rounded-[4px] bg-card p-1 ${mine.length ? "grid-cols-3" : "grid-cols-2"}`}>{([...(mine.length ? [["yours", w.yours]] : []), ["awards", "By award"], ["all", "Everybody’s"]] as [View, string][]).map(([k, t]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`type-button min-h-11 min-w-0 truncate rounded-[3px] px-1 ${view === k ? "chosen" : "text-muted-foreground"}`}>{t}</button>)}</div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {view === "yours" ? <Hand x={x} films={mine} who={me} onTap={(k) => go("film", k)} />
          : view === "awards" ? <Paper b={b} has={b.mine} own={b.mine} theirs mark={mark} won={winnersOf} onTap={open} />
          : <Table rows={people.map(({ f }) => ({ f, films: handOf(x, f) }))} onTap={(k) => go("film", k)} />}
      </div>
      <div className="flex min-h-[68px] flex-none items-center gap-3 px-3 pb-[env(safe-area-inset-bottom,0px)]">
        {begun && waiting.length ? <div className="w-full"><IsIn a={waiting[0]} more={waiting.length - 1} onClick={() => reveal(waiting[0])} /></div>
          : page.ended ? <Press tone="go" className="flex-1" onClick={() => go("end")}>How it ended</Press>
          : begun && me ? (view === "awards" ? <p className="type-row px-1 text-[#c9d1e0]">Seen who won one? Tap it.</p> : <Press className="flex-1" onClick={() => setView("awards")}>Say who won one</Press>)
          : <>{invite && !begun && <Press onClick={invite} className="flex-none !px-3.5"><UserPlus className="size-5" aria-hidden />Invite</Press>}<p className="type-row min-w-0 px-1 text-[#c9d1e0]">{begun ? "You’re looking on." : at ? <>Nothing to do till it starts<span className="type-small block text-muted-foreground">{at}</span></> : "Nothing to do till it starts"}</p></>}
      </div>
    </main>
  );
}
