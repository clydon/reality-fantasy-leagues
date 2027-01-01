"use client";

// Take a sip as one list (docs/design-round/take-a-sip-list-spec.md): the page that lies on the table, a line swapped for another, the picture that's sent, and the
// two places it's opened from. Two headings of one size, the glass beside each saying the same as its words: a sip gone, all of it gone.
import { ChevronLeft, ChevronRight, Gamepad2, Plus, Send, Shuffle, Smile, Undo2 } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { Ground, type SipGround } from "../../sip/ground";
import { FitLine } from "../../ui/fit-line";
import { Avatar } from "../../ui/bars";
import { Btn } from "../../ui/parts";
import type { Line } from "@/lib/game/sip/list";

export interface Night {
  name: string;
  when: string;
  on: SipGround;
}
const none = () => {};

/** A glass: one sip out of it, or the lot. */
export function Glass({ empty = false, size = 34 }: { empty?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 24 28" width={(size * 24) / 28} height={size} fill="none" aria-hidden className="flex-none">
      {!empty && <path d="M4.9 9h14.2l-1.5 15.2H6.4z" fill="currentColor" opacity=".95" />}
      <path d="M3.4 2h17.2l-2.3 24H5.7z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

const Head = ({ empty = false, size, children }: { empty?: boolean; size: number; children: ReactNode }) => (
  <h2 className="type-title flex items-center gap-3 !leading-none" style={{ fontSize: size }}>
    <Glass empty={empty} size={size * 0.72} />
    {children}
  </h2>
);

/** All of a list's letters are one size, the largest its longest line fits at, measured: nothing on it matters more than the rest. */
function useOneSize(most: number, words: string) {
  const box = useRef<never>(null);
  useLayoutEffect(() => {
    const ul = box.current as HTMLElement | null;
    if (!ul) return;
    const fit = () => {
      const lines = [...ul.querySelectorAll<HTMLElement>("[data-fit]")];
      ul.style.setProperty("--letter", "100px");
      const at = Math.min(most, ...lines.map((l) => (l.parentElement!.clientWidth / l.offsetWidth) * 99));
      ul.style.setProperty("--letter", `${Math.floor(at * 2) / 2}px`);
    };
    fit();
    void document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [most, words]);
  return box;
}
const Words = ({ l }: { l: Line }) => (
  <button type="button" data-sip-line={l.words} className="type-caption flex min-h-[50px] w-full min-w-0 flex-1 items-center text-left" style={{ fontSize: "var(--letter)" }}>
    <span data-fit className="whitespace-nowrap">{l.words}</span>
  </button>
);

/** The list, as it lies on the table all night. The screen's kept lit while it's up (ui/keep-awake.ts). */
export function ListPage({ night, list, undo = false }: { night: Night; list: Line[]; /** A new one just came: the last one's a tap away, where the night's name was. */ undo?: boolean }) {
  const usual = list.filter((l) => !l.rare);
  const rare = list.filter((l) => l.rare);
  const box = useOneSize(46, list.map((l) => l.words).join());
  return (
    <div data-sip-list className="relative isolate flex h-dvh min-h-[600px] flex-col overflow-hidden">
      <Ground on={night.on} height={210} dim={0.16} />
      <div className="flex h-[52px] flex-none items-center justify-between pl-2 pr-4">
        <button type="button" onClick={none} className="nd-press flex h-11 items-center gap-0.5 rounded-[4px] pl-1 pr-3 text-row font-bold">
          <ChevronLeft className="size-5" aria-hidden />
          Back
        </button>
        {undo ? <button type="button" className="nd-press flex h-11 items-center gap-1.5 pl-3 text-row font-bold"><Undo2 className="size-[18px]" aria-hidden />Undo</button> : <span className="text-row font-semibold text-white/80">{`${night.name} · ${night.when}`}</span>}
      </div>
      <div ref={box} className="flex min-h-0 flex-1 flex-col px-4">
        <Head size={50}>Take a sip</Head>
        <ul className="mt-2.5 flex min-h-0 flex-1 flex-col">
          {usual.map((l) => (
            <li key={l.words} className="flex min-h-0 flex-1 items-stretch border-t border-white/[0.13]">
              <Words l={l} />
            </li>
          ))}
        </ul>
        {rare.length > 0 && (
          <div className="-mx-4 flex-none bg-secondary px-4 pb-1.5 pt-3.5" data-sip-rare>
            <Head size={38} empty>Finish it</Head>
            {rare.map((l) => <Words key={l.words} l={l} />)}
          </div>
        )}
      </div>
      <div className="grid flex-none grid-cols-2 gap-2 px-4 pb-4 pt-3">
        <Btn wide className="h-12"><Shuffle className="size-[18px]" aria-hidden />New list</Btn>
        <Btn wide className="h-12"><Send className="size-[18px]" aria-hidden />Send it</Btn>
      </div>
    </div>
  );
}

/** The phone on its side: a line all the way across, the letters nearly half as big again, and the two headings down the side of them. */
export function Sideways({ list }: { list: Line[] }) {
  const usual = list.filter((l) => !l.rare);
  const box = useOneSize(48, list.map((l) => l.words).join());
  return (
    <div data-sip-list="sideways" ref={box} className="fixed inset-0 z-10 flex flex-col overflow-hidden bg-background">
      <div className="grid min-h-0 flex-1 grid-cols-[172px_1fr] pl-6">
        <div className="flex flex-col justify-between pb-1.5 pt-3">
          <h2 className="type-title !leading-[0.92]" style={{ fontSize: 62 }}><span className="mb-3 block"><Glass size={48} /></span>Take<br />a sip</h2>
          <button type="button" className="nd-press -ml-1.5 flex h-11 items-center gap-0.5 self-start pr-3 text-row font-bold"><ChevronLeft className="size-5" aria-hidden />Back</button>
        </div>
        <ul className="flex min-h-0 flex-col pr-6">
          {usual.map((l) => <li key={l.words} className="flex min-h-0 flex-1 items-stretch border-t border-white/[0.13] first:border-t-0"><Words l={l} /></li>)}
        </ul>
      </div>
      {list.filter((l) => l.rare).map((l) => (
        <div key={l.words} className="grid h-[62px] flex-none grid-cols-[172px_1fr] items-center bg-secondary pl-6 pr-6">
          <Head size={32} empty>Finish it</Head>
          <Words l={l} />
        </div>
      ))}
    </div>
  );
}

/** A line tapped: what could be there instead, or your own words. */
export function SwapSheet({ line, others, typed = "" }: { line: Line; others: string[]; typed?: string }) {
  return (
    <section data-sip-swap className="nd-sheet absolute inset-x-0 bottom-0 rounded-t-[10px] border-t border-border bg-card px-4 pb-5 pt-5">
      <h2 className="type-sheet-title leading-none">{line.words}</h2>
      <p className="type-sub mt-1.5 text-muted-foreground">Swap it for</p>
      <ul className="mt-2">
        {others.map((w) => (
          <li key={w} className="border-t border-border first:border-t-0">
            <button type="button" className="nd-press min-h-[50px] w-full text-left text-body font-semibold">{w}</button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <label className="flex h-12 min-w-0 flex-1 items-center rounded-[4px] bg-secondary px-3.5">
          <input defaultValue={typed} placeholder="Or write your own" aria-label="Or write your own" className="h-full w-full min-w-0 bg-transparent text-body font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground" />
        </label>
        <Btn className="h-12" disabled={!typed}>Use it</Btn>
      </div>
    </section>
  );
}

/** The picture that's sent: to a group chat, to somebody with no app. */
export function Picture({ night, list }: { night: Night; list: Line[] }) {
  return (
    <div data-sip-picture className="relative isolate flex h-[488px] w-[390px] flex-col overflow-hidden bg-background">
      <Ground on={night.on} height={180} dim={0.1} />
      <div className="flex flex-1 flex-col px-5 pt-5">
        <span className="text-row font-semibold text-white/85">{`${night.name} · ${night.when}`}</span>
        <div className="mt-1.5"><Head size={46}>Take a sip</Head></div>
        <ul className="mt-2 flex flex-1 flex-col">
          {list.filter((l) => !l.rare).map((l) => (
            <li key={l.words} className="type-caption flex flex-1 items-center border-t border-white/[0.13]"><span className="block w-full"><FitLine sizes={[29, 27, 25]}>{l.words}</FitLine></span></li>
          ))}
        </ul>
      </div>
      {list.filter((l) => l.rare).map((l) => (
        <div key={l.words} className="bg-secondary px-5 pb-3 pt-3">
          <Head size={30} empty>Finish it</Head>
          <span className="type-caption mt-1.5 block"><FitLine sizes={[29, 27, 25]}>{l.words}</FitLine></span>
        </div>
      ))}
      <p className="px-5 py-2.5 text-detail font-semibold text-muted-foreground">gameyourshow.com</p>
    </div>
  );
}

/** Its door: the same row before the episode (Tonight) and in the watch along. */
export function Door() {
  return (
    <button type="button" data-sip-door className="nd-press flex min-h-14 w-full items-center gap-3 rounded-[4px] bg-card px-3.5 text-left">
      <Glass size={26} />
      <b className="min-w-0 flex-1 text-row font-bold">Take a sip</b>
      <span className="text-detail text-muted-foreground">Tonight’s list</span>
      <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
    </button>
  );
}

/** The watch along's talk while a list's on: the glass by the people who are here opens it, and nothing of it is over what they say. */
export function WatchTalk() {
  const say: [string, string, string][] = [["rose", "Rose", "ok the music just went dark"], ["mo", "Mo", "sip"], ["kim", "Kim", "I missed it, was getting chips"]];
  return (
    <div data-sip-watch className="flex h-[400px] flex-col bg-background px-4 pb-4 pt-3">
      <div className="flex items-center gap-2">
        <span className="flex gap-1">{["jo", "rose", "mo", "kim"].map((id) => <Avatar key={id} id={id} name={id} size={28} />)}</span>
        <button type="button" className="nd-press flex h-11 items-center gap-1.5 rounded-[3px] bg-secondary px-3 text-row font-bold"><Plus className="size-4" aria-hidden />Invite</button>
        <button type="button" data-sip-door="watch" className="nd-press ml-auto flex h-11 items-center gap-2 rounded-[3px] bg-secondary px-3 text-row font-bold"><Glass size={20} />Take a sip</button>
      </div>
      <ul className="flex flex-1 flex-col justify-end gap-3.5 pb-4">
        {say.map(([id, name, words]) => (
          <li key={id} className="flex items-start gap-2.5"><Avatar id={id} name={name} size={32} /><span className="text-row leading-snug"><b className="block text-detail text-muted-foreground">{name}</b>{words}</span></li>
        ))}
      </ul>
      <div className="flex items-center gap-2">
        <span className="flex h-12 flex-1 items-center justify-between rounded-full bg-secondary px-4 text-row text-muted-foreground">Tell your friends…<Smile className="size-5" aria-hidden /></span>
        <span className="grid size-12 place-items-center rounded-full bg-secondary"><Gamepad2 className="size-5" aria-hidden /></span>
      </div>
    </div>
  );
}
