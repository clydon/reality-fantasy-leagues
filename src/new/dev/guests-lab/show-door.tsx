"use client";

// Round a show's night (docs/design-round/guests-shape.md, "A show's night"): which episode, before anybody's in it; the start, which everybody taps
// so their phones know how far apart their TVs are; your TV's own clock; what else the host can say; what the room says when the host doesn't; and
// a draft of whoever's left. Local development only.
import { useMemo, useState, type ReactNode } from "react";
import { Check, ChevronRight, Pause, Plus, X } from "lucide-react";

import { Sheet } from "../../ui/sheet";
import { PAYS } from "./games";
import { Card } from "./people";
import { Pet } from "./pet";
import { Bar, Fit, useFilm } from "./room";
import type { Guest } from "./night";
import { Castaway } from "./glass-parts";
import { behindOf, type Beat, type SeasonFile } from "./show";
import { clock } from "./glass-night";

const ART: Record<string, string> = { Survivor: "/test-art/guests/survivor-back.jpg", "The Traitors": "/test-art/guests/traitors-back.jpg" };

/** Which show, and which of its episodes. */
type Which = { show: string; ep: number };
function Page({ f, data, dim = false, children }: { f: Which; data: string; dim?: boolean; children: ReactNode }) {
  return (
    <main data-show-page={data} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] px-4 pb-[calc(16px+env(safe-area-inset-bottom,0px))] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
      <img src={ART[f.show]} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[52%_0%]" />
      <span aria-hidden className={`absolute inset-0 -z-10 block ${dim ? "bg-[linear-gradient(180deg,rgba(6,8,12,.72),rgba(6,8,12,.86))]" : "bg-[linear-gradient(180deg,rgba(6,8,12,.5),rgba(6,8,12,.2)_34%,rgba(6,8,12,.93)_70%)]"}`} />
      {children}
    </main>
  );
}

const Whose = ({ code }: { code?: string }) => (
  <span className="flex h-11 flex-none items-center gap-2.5 pt-3 text-body font-bold">
    <Pet id="g:sam" size={30} />
    <span className="min-w-0 flex-1 truncate">Sam&rsquo;s room</span>
    {code && <b className="type-num gl-22 tracking-[.06em]">{code}</b>}
  </span>
);

/** Before a room on an episode shows anybody's face: which one it is, and whether you've seen the one before. */
export function Gate({ f, known }: { f: Which; /** Signed in, and the app knows you're behind. */ known?: number }) {
  return (
    <Page f={f} data="gate">
      <Whose />
      <h1 className="type-title mt-auto">
        <Fit max={92}>{`Episode ${f.ep}`}</Fit>
      </h1>
      <p className="gl-20 mb-5 mt-3 max-w-[30ch] font-semibold leading-snug">{known ? `You’ve seen up to Episode ${known}. The next page shows who’s left after Episode ${f.ep - 1}.` : `The next page shows who’s left after Episode ${f.ep - 1}.`}</p>
      <Bar title={known ? "Go in anyway" : `I’ve seen Episode ${f.ep - 1}`} line={known ? `You’ll still be on Episode ${known} everywhere else` : "Go in"} tone={known ? "glass" : "must"} data="seen" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      <button type="button" data-behind className="nd-press mt-1.5 h-[54px] w-full rounded-[3px] bg-white/[.16] px-4 text-left text-body font-bold">
        I&rsquo;m not there yet
      </button>
    </Page>
  );
}

/** Already on: asked before there's anything to see, because half of what's inside has happened. */
export function LateGate({ f }: { f: Which }) {
  return (
    <Page f={f} data="late-gate">
      <Whose />
      <h1 className="type-title mt-auto">
        <Fit max={92}>It’s already on</Fit>
      </h1>
      <p className="gl-20 mb-5 mt-3 max-w-[30ch] font-semibold leading-snug">Episode {f.ep} started 40 minutes ago. Some of it’s given away inside.</p>
      <Bar title="I’m watching it live" line="Go in" data="live" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      <button type="button" data-behind className="nd-press mt-1.5 h-[58px] w-full rounded-[3px] bg-white/[.16] px-4 text-left">
        <b className="block text-body font-bold">I&rsquo;m behind, or starting now</b>
        <span className="text-body-small text-white/85">Say where you are, and it all waits for you</span>
      </button>
    </Page>
  );
}

const LINE_S = 60;
/** Everybody taps as it starts on their own TV; their animal lands where they did, so the room can see how far apart it is, and each phone knows
 *  what to hold. `you`: your own tap, or null while it's still to come. */
export function StartingLine({ f, room, film = false, tapped = false, onGo }: { f: Which; room: Guest[]; film?: boolean; tapped?: boolean; onGo?: () => void }) {
  const t = useFilm(film, 50);
  const [mine, setMine] = useState<number | null>(tapped ? 40 : null);
  // The film runs a minute in eight seconds, and says so on its clock.
  const [from] = useState(film ? -2 : 34);
  const now = film ? from + t / 200 : from;
  const behind = useMemo(() => behindOf(room), [room]);
  const others = room.filter((g) => !g.you);
  const you = room.find((g) => g.you)!;
  const at = mine != null && !film ? 99 : now;
  const in_ = others.filter((g) => behind.get(g.id)! <= at);
  const all = [...in_.map((g) => ({ g, s: behind.get(g.id)! })), ...(mine != null ? [{ g: you, s: mine }] : [])];
  const crowd = room.length > 12;
  // Everyone within ten seconds of each other stands together, as tall as this phone has room for: never up over the words.
  const [roomFor] = useState(() => (typeof window === "undefined" ? 380 : window.innerHeight - 470));
  const size = crowd ? 22 : roomFor < 250 ? 30 : 36;
  const step = size + 4;
  const high = Math.max(3, Math.floor(roomFor / step));
  const wide = 326;
  const x = (s: number) => Math.min(1, s / LINE_S) * (wide - size);
  // Sized for everybody who'll come, so nobody moves over as they do.
  const later = [...others.map((g) => behind.get(g.id)!), 40].sort((a, b) => a - b);
  const placed = [...Map.groupBy([...all].sort((a, b) => a.s - b.s), (o) => Math.floor(o.s / 10))].flatMap(([k, xs]) => {
    const group = later.filter((s) => Math.floor(s / 10) === k);
    const cols = Math.max(1, Math.ceil(Math.max(group.length, xs.length) / high));
    const from = Math.min(wide - cols * (size + 3), x(group[0] ?? xs[0].s));
    return xs.map((o, i) => ({ ...o, left: from + (i % cols) * (size + 3), r: Math.floor(i / cols) }));
  });
  return (
    <Page f={f} data={mine != null ? "tapped" : "line"} dim>
      <Whose code="TKHP" />
      <h1 className="type-title mt-3 leading-[.92]">
        <span className="block">
          <Fit max={64}>{mine != null ? "You’re set" : "Tap when it starts"}</Fit>
        </span>
        <span className="gl-26 mt-2 block">{mine != null ? (mine > 8 ? `Your TV’s ${Math.round(mine)} seconds behind` : "You’re all together") : "on your own TV"}</span>
      </h1>
      <p className="mt-3 min-h-[44px] text-body font-semibold leading-snug text-white/90">{mine != null ? (mine > 8 ? "So everything here waits till yours gets there. You won’t hear it from us first." : "Nobody hears anything before they’ve seen it.") : "TVs are a few seconds apart, and streaming’s further. This tells us how far."}</p>
      <div className="relative mt-4 min-h-0 flex-1" data-came-in={in_.length}>
        <span aria-hidden className="absolute inset-x-0 bottom-7 block h-[3px] rounded-[2px] bg-white/35" />
        {[0, 20, 40, 60].map((s) => (
          <span key={s} aria-hidden className="absolute bottom-0 text-detail font-semibold text-white/85" style={{ left: s === 60 ? undefined : x(s), right: s === 60 ? 0 : undefined }}>
            {s ? `${s} s` : "First"}
          </span>
        ))}
        {placed.map(({ g, left, r }) => (
          <span key={g.id} data-landed={g.id} className="gl-land absolute block" style={{ left, bottom: 34 + r * step }}>
            <span className={`block rounded-[3px] ${g.you ? "outline-[2.5px] outline-offset-[1.5px] outline-white" : ""}`}>
              <Pet id={g.id} size={size} />
            </span>
          </span>
        ))}
      </div>
      <div className="mt-5 flex-none">
        {mine != null ? (
          <Bar title="In you go" line="Your guesses are in" onClick={onGo} data="on" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
        ) : (
          <button type="button" data-bar="started" onClick={() => setMine(film ? Math.max(0, now) : 40)} className="nd-press relative isolate block h-[132px] w-full text-left text-chyron-foreground">
            <span aria-hidden className="absolute inset-0 -z-10 bg-chyron [clip-path:polygon(0_0,100%_0,calc(100%_-_22px)_100%,0_100%)]" />
            <b className="type-title gl-54 block px-5 leading-none">It&rsquo;s on</b>
            <span className="mt-1.5 block px-5 text-body font-bold opacity-85">Episode {f.ep}&rsquo;s first picture, the recap too</span>
          </button>
        )}
        <button type="button" data-line-other className="nd-press mt-1 h-11 w-full text-center text-row font-bold underline underline-offset-4">
          {mine != null ? "That wasn’t right. Do it again" : "I missed the start"}
        </button>
      </div>
    </Page>
  );
}

/** A recording, or streaming: the host counts everybody in, and the last number is the button on their remote. */
export function PressPlay({ f, room, film = false }: { f: Which; room: Guest[]; film?: boolean }) {
  const t = useFilm(film, 50);
  const tick = film ? 3 - Math.floor(t / 1000) : 0;
  return (
    <Page f={f} data="press-play" dim>
      <Whose code="TKHP" />
      <div className={`flex min-w-0 flex-1 flex-col items-center ${tick > 0 ? "justify-center" : "justify-end pb-6"}`} aria-live="assertive">
        {tick > 0 ? (
          <b key={tick} className="type-score gl-240 gl-count">
            {tick}
          </b>
        ) : (
          <span className="gl-in block w-full text-center">
            <b className="type-title block">
              <Fit max={104}>Press play</Fit>
            </b>
            <span className="gl-22 mt-3 block font-bold">on your TV, now</span>
          </span>
        )}
      </div>
      <Bar title="It’s playing" line={`With ${room.length - 1} others`} data="on" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} />
      <p className="mt-3 text-center text-body font-semibold leading-snug text-white/90">Adverts only you get? Tap pause on this page while they run.</p>
    </Page>
  );
}

/** Your own TV: how far behind the first of you it is, put right by what you notice. */
export function ClockSheet({ open = true, onClose = () => {}, at, behind }: { open?: boolean; onClose?: () => void; at: number; behind: number }) {
  const [s, setS] = useState(behind);
  const nudge = (d: number) => setS((x) => Math.max(0, x + d));
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Your TV" subtitle={s ? `${s} seconds behind most of you. Everything here waits for it` : "Level with most of you"}>
      <div data-clock-sheet={s}>
        <p className="flex items-baseline gap-2.5">
          <b className="type-score gl-54 leading-none" key={s}>{clock((at + behind - s) / 60)}</b>
          <span className="text-body text-muted-foreground">into the episode</span>
        </p>
        <div className="mt-4 overflow-hidden rounded-[4px] bg-background [&>*+*]:border-t [&>*+*]:border-border">
          {[
            { d: 10, t: "Something came too soon", s: "Wait 10 seconds longer" },
            { d: -10, t: "It’s all late", s: "Wait 10 seconds less" },
          ].map((x) => (
            <button key={x.d} type="button" data-nudge={x.d} disabled={x.d < 0 && !s} onClick={() => nudge(x.d)} className="nd-press flex min-h-[62px] w-full items-center gap-3 px-3.5 text-left disabled:opacity-50">
              <span className="min-w-0 flex-1">
                <b className="type-head block">{x.t}</b>
                <span className="block text-body-small text-muted-foreground">{x.s}</span>
              </span>
            </button>
          ))}
          <button type="button" data-hold-here className="nd-press flex min-h-[62px] w-full items-center gap-3 px-3.5 text-left">
            <span className="min-w-0 flex-1">
              <b className="type-head block">I&rsquo;ve paused it</b>
              <span className="block text-body-small text-muted-foreground">Nothing comes till you carry on</span>
            </span>
            <Pause className="size-5" fill="currentColor" strokeWidth={0} aria-hidden />
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/** In, late: what's still to come is theirs to pick, free for their first two minutes. */
export const LateCard = () => (
  <Card data="late" up>
    <b className="type-head block">Guess what&rsquo;s left. It&rsquo;s free for two minutes</b>
    <span className="mt-0.5 block text-body-small text-muted-foreground">After that a new guess pays half. If anything here comes too soon, tap the clock</span>
  </Card>
);
/** More than a minute behind: what that changes, once. */
export const BehindCard = () => (
  <Card data="behind" up>
    <b className="type-head block">You&rsquo;re well behind the others now</b>
    <span className="mt-0.5 block text-body-small text-muted-foreground">Nothing&rsquo;s given away. Your guesses are in, and it all waits till you get there</span>
  </Card>
);
/** The first time somebody with leagues is in a room: whose they are to see. */
export const YoursCard = () => (
  <Card data="yours" up>
    <b className="type-head block">Your own games are up here too</b>
    <span className="mt-0.5 block text-body-small text-muted-foreground">Only on your phone. Nobody here can see them, or that you have any. Cover the code and they&rsquo;re covered too</span>
  </Card>
);
/** Your phone was locked: your answers were already in, so nothing was lost by it. */
export const BackCard = ({ went }: { went: string }) => (
  <Card data="back" up>
    <span className="flex items-center gap-3">
      <Check className="size-7 flex-none text-good" strokeWidth={3} aria-hidden />
      <span className="min-w-0 flex-1">
        <b className="type-head block">{went} happened while you were away</b>
        <span className="mt-0.5 block text-body-small text-muted-foreground">Your guess was already in, so it counted</span>
      </span>
    </span>
  </Card>
);

// ---- a draft of whoever's left ----

/** Three of them, in secret: the app's own points for the few things a room says, and nothing it can't. */
export function CastDraft({ f, room, picked = [] }: { f: SeasonFile; room: Guest[]; picked?: string[] }) {
  const [mine, setMine] = useState(picked);
  const list = [...f.cast].sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
  const left = 3 - mine.length;
  // "Does anyone play an idol or advantage?" is "Plays an idol" of one of them.
  const word = (b: Beat) => (b.out ? b.label : b.how === "yesNo" ? b.ask.replace(/^Does anyone (\w+) /, (_, v: string) => `${v.replace(/^./, (c) => c.toUpperCase())}s `).split(" or ")[0].replace(/\?$/, "") : `Wins ${b.label}`);
  const big = list.length <= 9;
  return (
    <Page f={f} data="cast-draft" dim>
      <header className="flex-none pt-4">
        <div className="flex items-end justify-between gap-3">
          <h1 className="type-title gl-34 leading-none">Pick 3 in secret</h1>
          <b role="timer" className="type-score gl-34 flex-none leading-none">1:14</b>
        </div>
        <span aria-hidden className="mt-2.5 block h-1 w-full overflow-hidden rounded-[2px] bg-white/25">
          <i className="block h-full origin-left bg-white" style={{ transform: "scaleX(.62)" }} />
        </span>
        <p className="mt-2 text-body font-semibold">
          <b className="type-num text-num">5</b> of {room.length} are in
        </p>
      </header>
      <ul className={`mt-3 grid min-h-0 flex-1 content-start gap-1.5 overflow-y-auto [scrollbar-width:none] ${big ? "grid-cols-3" : "grid-cols-4"}`} data-cast={list.length}>
        {list.map((c) => {
          const on = mine.includes(c.s);
          return (
            <li key={c.n}>
              <button type="button" data-castaway={c.s} aria-pressed={on} onClick={() => setMine((m) => (on ? m.filter((x) => x !== c.s) : m.length < 3 ? [...m, c.s] : m))} className={`nd-press relative block w-full overflow-hidden rounded-[3px] text-left ${on ? "bg-white/[.3]" : "bg-[rgba(6,8,12,.6)]"} ${mine.length === 3 && !on ? "opacity-60" : ""}`}>
                <Castaway f={{ cast: f.cast, groups: [] }} s={c.s} size="100%" className={big ? "!h-[104px]" : "!h-[72px]"} />
                <span className="flex items-baseline justify-between gap-1 px-2 py-1.5">
                  <b className={`type-caption truncate leading-none ${big ? "gl-17" : "text-detail"}`}>{c.s}</b>
                  {c.avg != null && <b className="type-num text-num-row leading-none">{c.avg.toFixed(1)}</b>}
                </span>
                {on && <i aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-white" />}
              </button>
            </li>
          );
        })}
      </ul>
      <footer className="flex-none pt-3">
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-body-small font-semibold" aria-label="What scores">
          {f.beats.map((b) => {
            const n = f.pays.find((p) => p.beat === b.id)?.n;
            return n == null ? null : (
              <li key={b.id}>
                {word(b)} <b className={`type-num text-num-row ${n < 0 ? "text-white/80" : ""}`}>{n > 0 ? `+${n}` : `−${-n}`}</b>
              </li>
            );
          })}
        </ul>
        {left ? <Bar disabled title={`Pick ${left} more`} line={list[0]?.avg != null ? "The number is their points an episode so far" : "Any three you like"} tone="glass" data="more" /> : <Bar title="Lock them in" line={`Best team gets ${PAYS[0]} points at the end`} data="lock" />}
      </footer>
    </Page>
  );
}

// ---- Reddit, for whoever's signed in ----

const Dot = ({ off = false }: { off?: boolean }) => <i aria-hidden className={`size-1.5 flex-none rounded-full ${off ? "bg-edge" : "bg-[#ff4500]"}`} />;
/** The seam's word, as the couch's has it. */
export const RedditWord = ({ amount }: { amount: "off" | "a few" }) => (
  <button type="button" data-reddit={amount} className="nd-press flex h-10 items-center gap-1.5 text-detail font-bold text-muted-foreground">
    <Dot off={amount === "off"} />
    Reddit <span className="text-foreground">{amount}</span>
  </button>
);
/** Behind that word, in a party: the couch's panel with one line more, on who has it. */
export function RedditPanel({ host = false }: { host?: boolean }) {
  const threads = [
    { sub: "survivor", t: "Episode 12, live", n: "2,140 comments", added: false },
    { sub: "television", t: "Survivor tonight: live talk", n: "86 comments", added: true },
  ];
  return (
    <div role="dialog" aria-label="Reddit in this chat" data-reddit-panel className="absolute inset-x-3 top-1 z-20 overflow-hidden rounded-[6px] bg-card shadow-[0_18px_40px_rgba(0,0,0,.55)] outline-1 -outline-offset-1 outline-border">
      <div className="flex items-center gap-2 p-2">
        <span role="radiogroup" aria-label="How much of Reddit" className="grid h-11 min-w-0 flex-1 grid-cols-3 overflow-hidden rounded-[4px] bg-background">
          {["Off", "A few", "All"].map((x) => (
            <button key={x} type="button" role="radio" aria-checked={x === "A few"} className={`text-body-small font-bold ${x === "A few" ? "chosen" : "text-muted-foreground"}`}>
              {x}
            </button>
          ))}
        </span>
        <button type="button" aria-label="Close" className="grid size-11 flex-none place-items-center text-muted-foreground">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="px-3">
        {threads.map((x) => (
          <div key={x.sub} className="border-t border-border py-2">
            <button type="button" role="switch" aria-checked className="flex min-h-11 w-full items-center gap-3 text-left">
              <Dot />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">r/{x.sub}</b>
                <small className="block truncate text-detail text-muted-foreground">{x.n}. {x.t}</small>
              </span>
              <span aria-hidden className="relative h-[26px] w-11 flex-none rounded-full bg-good">
                <i className="absolute left-[21px] top-[3px] size-5 rounded-full bg-white" />
              </span>
            </button>
            {x.added && <p className="pl-[18px] text-detail text-muted-foreground">{host ? "You added this, for everyone here with an account" : "You added this. Only you have it"}</p>}
          </div>
        ))}
        <button type="button" className="flex min-h-12 w-full items-center gap-3 border-t border-border text-left text-row font-semibold">
          <Plus className="-ml-1 size-4 flex-none" aria-hidden />
          Add a thread
        </button>
      </div>
    </div>
  );
}
