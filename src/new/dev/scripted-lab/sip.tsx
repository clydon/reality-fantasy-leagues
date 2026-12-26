"use client";
/* eslint-disable design-system/no-hand-typed-size -- a drawing: its sizes are what is being decided, and become steps when it is built */

// Take a sip (the user, 2026-12-26: a drinking game, "perfect for all shows"): its own game, for any show or any match, with nobody winning. Everybody's dealt one thing that happens on this
// show, and there's one for everybody; it happens, somebody taps it, whoever's it is takes a sip. Nothing to look up and nothing to settle: whoever saw it is taken at their word. It counts
// what the show did, never what anybody drank, and a night's cards come to about ten sips each at the most.
import { GlassWater, Pencil, RotateCcw, Send, Shuffle } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Bar, Face, Must, PEOPLE, Phone, type Who } from "./kit";

type Deal = { name: string; on: string; art: string; at: string; cards: Record<Who | "all", [string, number]>; tone?: number };
const DEALS: Record<string, Deal> = {
  survivor: { name: "Survivor", on: "Any episode", art: "surv-back", at: "52% 20%", cards: { you: ["Somebody says “blindside”", 4], rose: ["Somebody cries about home", 2], mo: ["Jeff says “come on in”", 3], all: ["An idol turns up", 1] } },
  deck: { name: "Below Deck", on: "Any episode", art: "deck-back", at: "46% 20%", cards: { you: ["A guest sends something back", 2], rose: ["Somebody says “charter season”", 3], mo: ["Somebody’s late for their shift", 2], all: ["The anchor drags", 1] } },
  scrubs: { name: "Scrubs", on: "Season 3 · Episode 6", art: "scrubs-back", at: "50% 40%", tone: 0.35, cards: { you: ["J.D. drifts off", 5], rose: ["The Janitor’s behind somebody", 2], mo: ["Dr. Cox uses a girl’s name", 3], all: ["Turk and J.D. hug", 1] } },
  nfl: { name: "Bengals at Colts", on: "Today · 4:30 PM", art: "nfl-back", at: "50% 50%", cards: { you: ["They show a coach’s face", 5], rose: ["A flag", 8], mo: ["Somebody points at the sky", 3], all: ["A touchdown", 4] } },
};
const Art = ({ d, h }: { d: Deal; h: number }) => (
  <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block overflow-hidden" style={{ height: h }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- a drawing's own picture */}
    <img src={`art/${d.art}.jpg`} alt="" className="absolute inset-0 size-full object-cover" style={{ objectPosition: d.at }} />
    <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(8,10,16,${0.35 + (d.tone ?? 0)}) 0%, rgba(8,10,16,${0.15 + (d.tone ?? 0)}) 40%, var(--background) 98%)` }} />
  </span>
);
const often = (n: number) => (n === 1 ? "Once or so" : `About ${n} times`);
/** A person's own colour, dark enough for white words. */
const tint = (w: Who) => `color-mix(in oklab, ${PEOPLE[w].colour} 34%, #10141d)`;

export const Sip = ({ q }: { q: string }) => {
  const d = DEALS[q] ?? DEALS.survivor;
  return (
    <Phone>
      <Art d={d} h={400} />
      <Bar back="Games" title="" />
      <div className="px-4 pt-[92px]">
        <p className="type-kicker text-[13px]">
          {d.name} · {d.on}
        </p>
        <h1 className="type-title mt-1.5 text-[66px]">Take a sip</h1>
        <p className="mt-2 text-[17px] font-semibold">When yours happens, you sip.</p>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 px-4">
        {(["you", "rose", "mo"] as Who[]).map((w) => (
          <span key={w} className="flex h-[196px] flex-col rounded-[6px] p-3 text-white" style={{ background: tint(w) }}>
            <Face who={w} size={40} />
            <b className="mt-3 flex-1 text-[17.5px] font-bold leading-[1.16] [text-wrap:pretty]">{d.cards[w][0]}</b>
            <span className="text-body-small text-white/75">{often(d.cards[w][1])}</span>
          </span>
        ))}
        <span className="col-span-3 flex min-h-[72px] items-center gap-3 rounded-[6px] bg-secondary px-3.5 py-3">
          <span className="flex -space-x-2">
            {(["you", "rose", "mo"] as Who[]).map((w) => (
              <Face key={w} who={w} size={30} />
            ))}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-body-small text-muted-foreground">Everybody</span>
            <b className="mt-0.5 block text-[18px]">{d.cards.all[0]}</b>
          </span>
          <span className="flex-none text-body-small text-muted-foreground">{often(d.cards.all[1])}</span>
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 px-4">
        <Btn wide className="h-[50px]">
          <Shuffle className="size-[18px]" aria-hidden />
          Deal again
        </Btn>
        <Btn wide className="h-[50px]">
          <Pencil className="size-[18px]" aria-hidden />
          Write one
        </Btn>
      </div>
      <div className="px-4 pb-4 pt-4">
        <Must>Watch along</Must>
        <p className="mt-3 text-center text-body-small text-muted-foreground">Anything in the glass. Cocoa counts.</p>
      </div>
    </Phone>
  );
};

/** In the watch along: tap it when it happens, and whoever's it is hears about it. */
export const SipLive = ({ q }: { q: string }) => {
  const d = DEALS[q] ?? DEALS.survivor;
  const n: Record<Who | "all", number> = { you: 3, rose: 1, mo: 2, all: 0 };
  return (
    <Phone>
      <Art d={d} h={180} />
      <Bar back="Leave" title={d.name} end={<span className="type-num text-[22px]">31:20</span>} />
      <div className="flex flex-col gap-3.5 px-4 pt-7">
        {(
          [
            ["rose", "he’s doing the voice again"],
            ["you", "Mo you’re going to need a refill"],
            ["mo", "it’s ginger ale I’m fine"],
          ] as [Who, string][]
        ).map(([w, t]) => (
          <span key={t} className={`flex items-center gap-2.5 ${w === "you" ? "flex-row-reverse" : ""}`}>
            <Face who={w} size={30} />
            <span className={`rounded-[10px] px-3 py-2 text-[15px] ${w === "you" ? "bg-white/[.14]" : "bg-card"}`}>{t}</span>
          </span>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0">
        <div className="mx-4 mb-3 flex items-center gap-3.5 rounded-[6px] p-3.5 text-white" style={{ background: `color-mix(in oklab, ${PEOPLE.mo.colour} 62%, #10141d)` }}>
          <Face who="mo" size={56} />
          <span className="min-w-0 flex-1">
            <b className="type-caption block text-[31px]">Mo, take a sip</b>
            <span className="mt-1 block text-body-small font-semibold text-white/85">Rose heard “come on in”</span>
          </span>
          <GlassWater className="size-9 flex-none" strokeWidth={2} aria-hidden />
        </div>
        <div className="border-t border-border bg-background px-4 pb-4 pt-3">
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="type-section text-[20px]">Tap it when it happens</h2>
            <span className="flex h-9 items-center gap-1.5 text-body-small font-bold">
              <RotateCcw className="size-4" aria-hidden />
              Undo
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(["you", "rose", "mo", "all"] as const).map((w) => (
              <span key={w} className="flex h-[74px] items-center gap-2.5 rounded-[4px] px-2.5 text-white" style={{ background: w === "all" ? "var(--secondary)" : tint(w) }}>
                {w === "all" ? <GlassWater className="size-[26px] flex-none" aria-hidden /> : <Face who={w} size={28} />}
                <b className="min-w-0 flex-1 text-[14.5px] font-bold leading-[1.15]">{d.cards[w][0]}</b>
                <b className={`type-num text-[26px] ${n[w] ? "" : "text-white/50"}`}>{n[w]}</b>
              </span>
            ))}
          </div>
          <span className="mt-3 flex h-[46px] items-center gap-2 rounded-[3px] bg-card px-3.5 text-row text-muted-foreground">
            <span className="flex-1">Say something</span>
            <Send className="size-5" aria-hidden />
          </span>
        </div>
      </div>
    </Phone>
  );
};

/** What the show did. Never who drank what. */
export const SipEnd = ({ q }: { q: string }) => {
  const d = DEALS[q] ?? DEALS.deck;
  const n: [Who | "all", number][] = [["rose", 5], ["you", 3], ["mo", 2], ["all", 1]];
  return (
    <Phone>
      <Art d={d} h={430} />
      <Bar title="" />
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        <p className="type-kicker text-[13px]">{d.name}</p>
        <h1 className="type-title mt-1.5 text-[56px]">That’s the night</h1>
        <div className="mt-5 flex flex-col gap-3.5">
          {n.map(([w, k]) => (
            <span key={w} className="block">
              <span className="flex items-baseline justify-between gap-3">
                <b className="text-[17px] font-semibold">{d.cards[w][0]}</b>
                <b className="type-num text-[26px]">{k}</b>
              </span>
              <span className="mt-1.5 block h-[8px] rounded-[2px] bg-white/10">
                <i className="block h-full rounded-[2px] bg-foreground" style={{ width: `${(k / 5) * 100}%` }} />
              </span>
            </span>
          ))}
        </div>
        <div className="mt-6">
          <Must>Same cards next time</Must>
        </div>
        <Btn wide className="mt-2 h-[50px]">
          <Shuffle className="size-[18px]" aria-hidden />
          Deal new ones
        </Btn>
      </div>
    </Phone>
  );
};
