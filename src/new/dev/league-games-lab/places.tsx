"use client";

// The watch along's card in its three places (docs/design-round/league-games-spec.md): the league's Games tab, Home, and the Games page. One card; what stands
// round it is the page's own, as it is today: a picture of it, cut where the card goes in (`pics`), or a plain likeness where there's no picture. Its button
// is an outline here: both pages have a yellow of their own.

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { World } from "./model";
import { NightCard, NightLine, type Doing } from "./parts";

const POSTERS = [["Survivor", "#6b3b1f"], ["Below Deck", "#1f4a66"], ["The Traitors", "#5a1f2e"], ["The Challenge", "#3a3f1f"]];
/** The shows somebody watches, as posters in a row. */
export const Posters = () => (
  <div className="flex gap-2 overflow-hidden px-4 pt-3">
    {POSTERS.map(([name, c], i) => (
      <span key={name} className={`flex aspect-[2/3] w-[84px] flex-none items-end rounded-[3px] p-2 text-badge font-bold text-white ${i ? "opacity-75" : "outline-2 outline-foreground"}`} style={{ background: `linear-gradient(180deg, ${c}, #0b0e15)` }}>
        {name}
      </span>
    ))}
  </div>
);
export type Place = "league" | "home" | "games";
/** A page as it is today, over and under where the card goes, and the ground between. */
export interface Pics {
  home: { over: string; under: string; ground: string };
  games: { over: string; under: string; ground: string };
}
/* eslint-disable @next/next/no-img-element -- pictures of the app's own pages, on the made-up couch */
function Round({ name, at, children }: { name: Place; at: Pics["home"]; children: ReactNode }) {
  return (
    <div data-place={name}>
      <img src={at.over} alt="" className="block w-full" />
      <div className="px-4 py-3" style={{ background: at.ground }}>
        {children}
      </div>
      <img src={at.under} alt="" className="block w-full" />
    </div>
  );
}
/* eslint-enable @next/next/no-img-element */

/** The night itself: over once it's over, whatever's next. */
const card = (w: World, doing: Doing) => {
  const n = w.nights.find((x) => x.state === "over") ?? w.nights[0];
  return n.state === "over" ? <div className="overflow-hidden rounded-[4px] bg-card"><NightLine w={w} n={n} go={doing.go} /></div> : <NightCard w={w} n={n} doing={doing} />;
};
export function HomeLike({ w, doing, pics }: { w: World; doing: Doing; pics?: Pics }) {
  if (pics) return <Round name="home" at={pics.home}>{card(w, doing)}</Round>;
  return (
    <div data-place="home" className="pb-10">
      <div className="flex h-[250px] flex-col justify-end bg-[radial-gradient(120%_90%_at_70%_10%,#8a5230,#2a1a18_55%,#0b0e15)] px-4 pb-5">
        <b className="type-title text-headline">Survivor</b>
        <span className="mt-2 text-row text-foreground/85">Episode 13, Wednesday 8 PM</span>
      </div>
      <Posters />
      <div className="px-4 pt-4">{card(w, doing)}</div>
      <div className="mt-4 flex min-h-[52px] items-center gap-3 border-y border-border px-4">
        <b className="type-caption text-body">{w.league.name}</b>
        <span className="flex-1 truncate text-right text-body-small text-foreground/80">Week 16, five games to come</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </div>
    </div>
  );
}
export function GamesPageLike({ w, doing, pics }: { w: World; doing: Doing; pics?: Pics }) {
  if (pics) return <Round name="games" at={pics.games}>{card(w, doing)}</Round>;
  const small = (name: string, under: string, line: string, end: string) => (
    <span key={name} className="flex h-[84px] w-[212px] flex-none flex-col justify-between rounded-[4px] bg-card p-3">
      <span>
        <b className="block truncate text-row leading-tight">{name}</b>
        <span className="block truncate text-detail text-muted-foreground">{under}</span>
      </span>
      <span className="flex items-baseline justify-between text-detail text-muted-foreground">
        {line}
        <b className="type-num text-num-row text-foreground">{end}</b>
      </span>
    </span>
  );
  return (
    <div data-place="games" className="pb-10">
      <header className="grid h-14 grid-cols-[1fr_auto_1fr] items-center border-b border-border px-2.5">
        <span className="flex items-center gap-0.5 text-row font-semibold">
          <ChevronLeft className="size-5" aria-hidden />
          Home
        </span>
        <h1 className="type-bar-title">Games</h1>
      </header>
      <div className="px-4 pt-4">{card(w, doing)}</div>
      <div className="flex gap-2 overflow-hidden px-4 pt-3">
        {small("Lineup League", "Survivor", "3 points off Mo", "2nd")}
        {small("Fantasy football", "NFL", "You against Sam", "12 to 9")}
      </div>
    </div>
  );
}
