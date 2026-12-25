"use client";

// Rough, moving sketches for a show's night (the user, 2026-12-23: "we are still in the spitballing phase so nothing is concrete"): one shelf over the talk
// with a door for each thing on it, and what happens when people make predictions of their own. Nothing here is a design yet. &n: the couch; &play=1: the
// film. Local development only.
//   x-shelf   the shelf: Tonight, a game, the cast, all closed         x-turn    the fourth place turns through what people made
//   x-strip   one strip, the newest first                              x-list    three, and the rest when it's opened wide
//   x-talk    made and answered in the talk; what's backed goes up      x-doors   Other: "Something happened" or "I bet…"
//   x-verbs   Other: one list of the show's moments, two things to say about each
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, ChevronUp, Gamepad2, Plus, X } from "lucide-react";
import { inkOf } from "../../games";
import { usePersonColour } from "../../ui/bars";
import { Castaway, type NightFile } from "./glass-parts";
import { Pet } from "./pet";
import { useFilm } from "./room";
import type { Guest } from "./night";

export const isShelfFrame = (f: string) => /^x-/.test(f);
type Side = "Yes" | "No";
/** Something to say yes or no to, or a who: the show's (no maker) or somebody's. */
interface Bet {
  id: string;
  by: string | null;
  ask: string;
  /** When it's made, in the film's ms. */
  at: number;
  who?: string;
  now?: number;
  yes: string[];
  no: string[];
  /** Known from: what happened, and to whom. */
  known?: { at: number; who: string; line: string; points: number };
}
const clock = (m: number) => `${Math.floor(m)}:${String(Math.floor((m % 1) * 60)).padStart(2, "0")}`;

const ASKS = ["Somebody cries at Tribal", "Eric sits one out", "Nobody plays an idol", "Devin finds an idol", "Jeff says “blindside” twice", "Thien gets a vote", "They eat something awful", "Somebody naps on camera", "Mike wins by a mile"];
/** What people make, in the order they make them, and who's on which side by the end. */
function madeBy(room: Guest[], many: number): Bet[] {
  const others = room.filter((g) => !g.you);
  return ASKS.slice(0, many).map((ask, i) => {
    const maker = others[i % others.length];
    const side = (g: Guest, k: number) => (k * 5 + i * 3) % 7 < 4;
    const rest = room.filter((g) => !g.you && g.id !== maker.id).filter((_, k) => (k + i) % 4 !== 3);
    return { id: `m${i}`, by: maker.id, ask, at: 1200 + i * (many > 4 ? 900 : 2600), yes: [maker.id, ...rest.filter(side).map((g) => g.id)], no: rest.filter((g, k) => !side(g, k)).map((g) => g.id) };
  });
}
const SHOWS = (t: number): Bet[] => [
  { id: "reward", by: null, ask: "Who wins Reward?", at: 0, yes: [], no: [], who: "Eric", known: { at: 0, who: "Jelly", line: "Jelly won Reward", points: 0 } },
  { id: "immunity", by: null, ask: "Who wins Immunity?", at: 0, yes: [], no: [], who: "Mike", now: 79 - Math.floor(t / 1600), known: { at: 6400, who: "Mike", line: "Mike won Immunity", points: 79 } },
  { id: "out", by: null, ask: "Who gets voted out?", at: 0, yes: [], no: [], who: "Thien", now: t > 6400 ? 70 - Math.floor((t - 6400) / 1600) : 49 - Math.floor(t / 1600) },
];

// ---- a tile, for either kind ----

const Pile = ({ ids, size = 17 }: { ids: string[]; size?: number }) => (
  <span className="flex min-w-0 items-center">
    {ids.slice(0, 4).map((id, i) => (
      <span key={id} className={i ? "-ml-[5px]" : ""}>
        <Pet id={id} size={size} />
      </span>
    ))}
    {ids.length > 4 && <b className="ml-1 text-detail font-bold text-muted-foreground">+{ids.length - 4}</b>}
  </span>
);
/** Somebody's own: their animal, what they said, and a side to take. Taken, it's who's on each. */
function Sides({ b, mine, onSay }: { b: Bet; mine: Side | null; onSay: (s: Side) => void }) {
  return (
    <span className="flex gap-1">
      {(["Yes", "No"] as const).map((s) => (
        <button key={s} type="button" data-side-of={`${b.id}${s}`} onClick={() => onSay(s)} className={`nd-press flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-[3px] px-2 text-detail font-bold ${mine === s ? "bg-foreground/25" : "bg-foreground/[.1]"}`}>
          {s}
          {mine && <Pile ids={[...(mine === s ? ["g:you"] : []), ...(s === "Yes" ? b.yes : b.no)].slice(0, 9)} size={16} />}
        </button>
      ))}
    </span>
  );
}
function TileOf({ f, b, t, mine, onSay, h = 57 }: { f: NightFile; b: Bet; t: number; mine: Side | null; onSay: (s: Side) => void; h?: number }) {
  const known = b.known && t >= b.known.at ? b.known : null;
  if (known)
    return (
      <span key="known" data-known className={`flex h-full items-center ${known.at ? "gl-over" : ""}`} style={{ height: h }}>
        <Castaway f={{ ...f, groups: [] }} s={known.who} size={h} className="!rounded-none" />
        <span className="min-w-0 flex-1 px-2">
          <b className="line-clamp-2 text-body-small font-bold leading-[15px]">{known.line}</b>
          <span className={`block text-body-small font-semibold ${known.points ? "text-good" : "text-muted-foreground"}`}>{known.points ? <>You had it, <b className="type-num text-num">+{known.points}</b></> : `You said ${b.who}`}</span>
        </span>
      </span>
    );
  if (!b.by)
    return (
      <span className="relative flex flex-col justify-between px-2 pb-2 pt-[5px]" style={{ height: h }}>
        <span className="truncate text-body-small font-semibold leading-[19px]">{b.ask}</span>
        <span className="flex items-center justify-between">
          <span className="flex items-center gap-[6px]">
            <Pet id="g:you" size={17} />
            <span className="rounded-[4px] bg-[#3a4150] px-[5px] text-body-small font-semibold leading-[18px]">{b.who}</span>
          </span>
          <span className="flex items-baseline gap-1">
            <span className="text-detail text-foreground/75">now</span>
            <b className="type-num gl-24 leading-none">+{b.now}</b>
          </span>
        </span>
        <i aria-hidden className="absolute inset-x-0 bottom-0 block h-[3px] origin-left bg-foreground/80" style={{ transform: `scaleX(${(b.now ?? 0) / (b.id === "out" ? 70 : 100)})` }} />
      </span>
    );
  return (
    <span className="flex flex-col justify-between px-2 pb-[5px] pt-[4px]" style={{ height: h }}>
      <span className="flex items-center gap-1.5">
        <Pet id={b.by} size={17} />
        <span className="min-w-0 truncate text-body-small font-semibold leading-[18px]">{b.ask}</span>
      </span>
      <Sides b={b} mine={mine} onSay={onSay} />
    </span>
  );
}

// ---- the screen they're all on ----

type Door = "lineup" | "outlast" | "tonight" | "cast";
function Chip({ on, label, children, onClick, data, wide = false, hot = false }: { on: boolean; label: string; children: ReactNode; onClick: () => void; data: Door; wide?: boolean; hot?: boolean }) {
  return (
    <button type="button" data-door={data} aria-expanded={on} onClick={onClick} className={`nd-press relative flex h-12 min-w-0 flex-col items-center justify-center gap-[3px] px-1.5 transition-[flex-grow,background-color] duration-300 ${wide ? "flex-[2.4]" : "flex-1"} ${on ? "bg-foreground/[.2]" : ""} ${hot ? "bg-good/25" : ""}`}>
      {on && <i aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-foreground" />}
      <small className="block max-w-full truncate text-detail font-bold leading-none text-muted-foreground">{label}</small>
      <span className="flex max-w-full items-center gap-1 text-body-small font-bold leading-none">{children}</span>
    </button>
  );
}
function Line({ g, text }: { g: Guest; text: ReactNode }) {
  const ink = inkOf(usePersonColour(g.id));
  return (
    <li className={`gl-in flex flex-none items-start gap-2.5 rounded-[4px] px-2.5 py-1.5 ${g.you ? "chosen" : "bg-card"}`}>
      <Pet id={g.id} size={28} />
      <span className="min-w-0 flex-1">
        <b className="block text-detail font-bold" style={{ color: ink }}>{g.you ? "You" : g.name}</b>
        <span className="block text-body leading-[1.3]">{text}</span>
      </span>
    </li>
  );
}
const SAID = ["Snacks are out", "They’re all coming for Mike", "My arms hurt watching this", "It’s Eric. It’s always nearly Eric", "Why would you say that out loud", "I can’t look", "Devin is burning it all down", "Who packed that bag", "He’s never recovering from that", "No no no"];

function Screen({ f, room, t, open, setOpen, tonight, chip, hot = false, over, extra = [], foot }: { f: NightFile; room: Guest[]; t: number; open: Door | null; setOpen: (d: Door | null) => void; tonight: ReactNode; /** What Tonight says when it's shut. */ chip: ReactNode; hot?: boolean; /** Over the talk. */ over?: ReactNode; /** In the talk, by when. */ extra?: { at: number; key: string; node: ReactNode }[]; /** Over what's typed. */ foot?: ReactNode }) {
  const others = room.filter((g) => !g.you);
  const every = room.length > 6 ? 1100 : 2300;
  const lines = [...Array.from({ length: 24 }, (_, i) => ({ at: (i - 6) * every, key: `s${i}`, node: <Line g={others[(i * 5) % others.length]} text={SAID[i % SAID.length]} /> })), ...extra].filter((x) => x.at <= t).sort((a, b) => a.at - b.at).slice(-9);
  const toggle = (d: Door) => setOpen(open === d ? null : d);
  const yours = (names: [string, string][], line: string) => (
    <span className="block px-3 py-2">
      <span className="block text-detail text-muted-foreground">{line}</span>
      <span className="mt-1 flex gap-4">
        {names.map(([n, s]) => (
          <span key={n} className="flex items-center gap-2">
            <Castaway f={f} s={n} size={30} />
            <span className="leading-tight">
              <b className="block text-body-small">{n}</b>
              <small className="text-detail text-muted-foreground">{s}</small>
            </span>
          </span>
        ))}
      </span>
    </span>
  );
  return (
    <div data-shelf-open={open ?? "none"} className="dark absolute inset-0 flex flex-col overflow-hidden bg-[#0b0a10] text-foreground">
      <header className="flex h-[58px] flex-none items-center gap-3 px-3">
        <span className="grid size-11 place-items-center rounded-[4px] bg-card">
          <X className="size-5" aria-hidden />
        </span>
        <b className="type-caption gl-20 flex-1 leading-none">Episode 12</b>
        <b className="type-num gl-26 leading-none">{clock(53 + t / 1000)}</b>
      </header>
      <section className="mx-3 flex-none overflow-hidden rounded-[4px] bg-card">
        <div className="flex [&>*+*]:border-l [&>*+*]:border-border">
          <Chip data="lineup" label="Lineup" on={open === "lineup"} onClick={() => toggle("lineup")}>1st</Chip>
          <Chip data="outlast" label="Outlast" on={open === "outlast"} onClick={() => toggle("outlast")}>1st</Chip>
          <Chip data="tonight" label="Tonight" on={open === "tonight"} wide={open !== "tonight"} hot={hot && open !== "tonight"} onClick={() => toggle("tonight")}>{open === "tonight" ? <b className="type-num text-num">{t < 6400 ? 0 : 79} pts</b> : chip}</Chip>
          <Chip data="cast" label="Cast" on={open === "cast"} onClick={() => toggle("cast")}>{f.cast.length} in</Chip>
        </div>
        <div className="grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(.16,1,.3,1)]" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
          <div className="min-h-0 overflow-hidden">
            <div key={open ?? "none"} className="gl-fade border-t border-border">
              {open === "tonight" ? tonight : open === "cast" ? <Cast f={f} /> : open === "lineup" ? yours([["Mike", "+5.5"], ["Thien", "+1.5"], ["Sharonda", "+1.5"]], "3 ahead of Riley") : open === "outlast" ? yours([["Eric", "Still in"], ["Thien", "Still in"]], "2 of 2 still in") : <span className="block h-[70px]" />}
            </div>
          </div>
        </div>
      </section>
      <div className="relative mt-2 min-h-0 flex-1 border-t border-border">
        <ol className="absolute inset-0 flex flex-col justify-end gap-1.5 overflow-hidden px-3 pb-2 [mask-image:linear-gradient(transparent,#000_24px)]">
          {lines.map((x) => (
            <Keyed key={x.key}>{x.node}</Keyed>
          ))}
        </ol>
        {over}
      </div>
      {foot}
      <div className="flex flex-none items-center gap-2 px-3 pb-3 pt-2">
        <span className="flex h-11 min-w-0 flex-1 items-center rounded-full bg-card px-4 text-body text-muted-foreground">Tell your friends…</span>
        <span className="grid size-11 place-items-center rounded-full bg-card">
          <Gamepad2 className="size-5" aria-hidden />
        </span>
      </div>
    </div>
  );
}
const Keyed = ({ children }: { children: ReactNode }) => <>{children}</>;

/** Who's in: the same panel wherever somebody's asked who. */
function Cast({ f, ask, onPick }: { f: NightFile; ask?: string; onPick?: (s: string) => void }) {
  return (
    <div data-cast-panel className="px-2.5 pb-2.5 pt-2">
      {ask && <b className="mb-2 block px-0.5 text-row">{ask}</b>}
      <div className="grid grid-cols-6 gap-1.5">
        {f.cast.map((c) => (
          <button key={c.s} type="button" data-cast={c.s} onClick={() => onPick?.(c.s)} className="nd-press min-w-0 text-center">
            <Castaway f={f} s={c.s} size="100%" className="!h-[54px]" />
            <b className="mt-1 block truncate text-detail font-semibold">{c.s}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-px bg-border [&>*]:min-w-0 [&>*]:bg-card">{children}</div>;
const Other = ({ onClick, line = "Tap when you see it" }: { onClick?: () => void; line?: string }) => (
  <button type="button" data-other onClick={onClick} className="nd-press flex h-[57px] w-full items-center gap-2 px-2 text-left">
    <span className="min-w-0 flex-1">
      <b className="block text-body-small font-semibold">Anything else?</b>
      <span className="block text-detail text-muted-foreground">{line}</span>
    </span>
    <span className="grid size-8 flex-none place-items-center rounded-full bg-foreground/[.14]">
      <Plus className="size-5" aria-hidden />
    </span>
  </button>
);

// ---- the sketches ----

export function ShelfFrame({ at, film, room }: { at: string; film: boolean; room: Guest[] }) {
  const file = useQuery({ queryKey: ["guests-lab-glass", "survivor-51-12"], queryFn: async () => (await fetch("/welcome/guests-lab/glass?k=survivor-51-12")).json() as Promise<NightFile>, staleTime: Infinity });
  return file.data ? (
    <div data-show-ready={at} className="relative h-[100svh]">
      <Sketch at={at} film={film} room={room} f={file.data} />
    </div>
  ) : (
    <div className="h-[100svh] bg-[#0b0a10]" />
  );
}

function Sketch({ at, film, room, f }: { at: string; film: boolean; room: Guest[]; f: NightFile }) {
  const now = useFilm(film, 60);
  const t = film ? now : 5200;
  const crowd = room.length > 6;
  const made = madeBy(room, crowd ? 8 : 2);
  const here = made.filter((b) => b.at <= t);
  const shows = SHOWS(t);
  const [open, setOpen] = useState<Door | null>("tonight");
  const [sides, setSides] = useState<Record<string, Side>>({});
  // In the film you take a side a second and a half after most of them come.
  const mineOf = (b: Bet): Side | null => sides[b.id] ?? (film && t > b.at + 1500 && Number(b.id.slice(1)) % 3 !== 2 ? (Number(b.id.slice(1)) % 2 ? "No" : "Yes") : null);
  const say = (b: Bet) => (s: Side) => setSides((x) => ({ ...x, [b.id]: s }));
  const tile = (b: Bet, h?: number) => <TileOf f={f} b={b} t={t} mine={mineOf(b)} onSay={say(b)} h={h} />;
  const just = t >= 6400 && t < 9800;
  const shut = just ? (
    <span key="won" className="gl-roll flex items-center gap-1.5">
      <Castaway f={f} s="Mike" size={18} />
      Mike won Immunity <b className="type-num text-num text-good">+79</b>
    </span>
  ) : (
    <span key="next" className="gl-roll flex items-baseline gap-1">
      {t < 6400 ? "Immunity" : "Voted out"}, now <b className="type-num text-num">+{t < 6400 ? shows[1].now : shows[2].now}</b>
    </span>
  );
  const base = { f, room, t, open, setOpen, chip: shut, hot: just };
  // What Other opens.
  const [door, setDoor] = useState<null | "ask" | "happened" | "bet">(null);
  const [what, setWhat] = useState<string | null>(null);
  const [mine, setMine] = useState<{ line: string; at: number; bet: boolean; who: string }[]>([]);
  const finish = (who: string) => {
    setMine((m) => [...m, { line: `${who} ${door === "bet" ? MOMENTS.find((m) => m[0] === what)![1] : what}`, at: t, bet: door === "bet", who }]);
    setDoor(null);
    setWhat(null);
  };
  const you = room.find((g) => g.you)!;
  const MOMENTS: [did: string, ask: string][] = [["got an advantage", "gets an advantage"], ["went on a journey", "goes on a journey"], ["played an advantage", "plays an advantage"], ["lost their vote", "loses their vote"], ["sat out", "sits out"], ["got pulled by medics", "gets pulled by medics"]];
  const said = mine.map((m) => ({ at: m.at, key: m.line, node: m.bet ? <MadeCard b={{ id: "mine", by: you.id, ask: m.line, at: m.at, yes: room.filter((g) => !g.you).slice(0, 2).map((g) => g.id), no: [] }} t={t} room={room} mine="Yes" onSay={() => {}} /> : <Line g={you} text={<><b>{m.line}</b> <span className="text-good">+5 once somebody else saw it</span></>} /> }));

  switch (at) {
    case "x-shelf":
      return <Screen {...base} tonight={<Grid>{shows.map((b) => <div key={b.id}>{tile(b)}</div>)}<Other /></Grid>} />;
    // The show's three stay put; the fourth place turns through whatever's open.
    case "x-turn": {
      const cards = [...here].reverse();
      const k = cards.length ? Math.floor(t / 2400) % (cards.length + 1) : 0;
      return (
        <Screen
          {...base}
          tonight={
            <Grid>
              {shows.map((b) => <div key={b.id}>{tile(b)}</div>)}
              <div className="relative [perspective:700px]">
                <div key={cards[k]?.id ?? "other"} className="gl-over">{cards[k] ? tile(cards[k]) : <Other />}</div>
                <span aria-hidden className="absolute bottom-[1px] left-1/2 flex -translate-x-1/2 gap-[3px]">
                  {[...cards, null].map((_, i) => <i key={i} className={`block h-[2px] w-2 rounded-full ${i === k ? "bg-foreground" : "bg-foreground/25"}`} />)}
                </span>
              </div>
            </Grid>
          }
        />
      );
    }
    // One strip: whatever came last is first, the show's own among them.
    case "x-strip":
      return (
        <Screen
          {...base}
          tonight={
            <div className="flex gap-px overflow-x-auto bg-border [scrollbar-width:none]">
              {[...here].reverse().map((b) => <div key={b.id} className="gl-slide w-[176px] flex-none bg-card" style={{ "--gl-dx": "-90px" } as React.CSSProperties}>{tile(b)}</div>)}
              {shows.map((b) => <div key={b.id} className="w-[176px] flex-none bg-card">{tile(b)}</div>)}
              <div className="w-[176px] flex-none bg-card"><Other /></div>
            </div>
          }
        />
      );
    // Three and a line saying how many more; opened wide, it's a list.
    case "x-list": {
      const wide = film ? t > 5200 && t < 11200 : true;
      const waiting = here.filter((b) => !mineOf(b)).length;
      return (
        <Screen
          {...base}
          tonight={
            <>
              <Grid>{shows.map((b, i) => <div key={b.id} className={i === 2 ? "col-span-2" : ""}>{tile(b)}</div>)}</Grid>
              <span className="flex h-10 items-center gap-2 border-t border-border px-2.5 text-body-small font-bold">
                <Pile ids={[...new Set(here.map((b) => b.by!))]} />
                <span className="truncate">{here.length} from friends{waiting > 0 && <span className="font-semibold text-muted-foreground">, {waiting} to answer</span>}</span>
                {wide ? <ChevronUp className="ml-auto size-4" aria-hidden /> : <ChevronDown className="ml-auto size-4" aria-hidden />}
              </span>
              <div className="grid transition-[grid-template-rows] duration-300" style={{ gridTemplateRows: wide ? "1fr" : "0fr" }}>
                <ul className="min-h-0 overflow-hidden">
                  {[...here].reverse().slice(0, 6).map((b) => <li key={b.id} className="border-t border-border">{tile(b, 62)}</li>)}
                </ul>
              </div>
            </>
          }
        />
      );
    }
    // Made where everybody's talking already, and answered there. The one most of you are in takes the fourth place.
    case "x-talk": {
      const backed = here.filter((b) => t > b.at + 2600).sort((a, b) => b.yes.length + b.no.length - a.yes.length - a.no.length)[0];
      const openOnes = here.length;
      return (
        <Screen
          {...base}
          tonight={<Grid>{shows.map((b) => <div key={b.id}>{tile(b)}</div>)}{backed ? <div key={backed.id} className="gl-rise">{tile(backed)}</div> : <Other line="Or say it below" />}</Grid>}
          extra={here.map((b) => ({ at: b.at, key: b.id, node: <MadeCard b={b} t={t} room={room} mine={mineOf(b)} onSay={say(b)} /> }))}
          foot={
            openOnes > 0 && (
              <span className="mx-3 flex h-9 flex-none items-center gap-2 border-t border-border text-body-small font-semibold text-muted-foreground">
                <Pile ids={here.map((b) => b.by!)} />
                {openOnes} still open
                <ChevronRight className="ml-auto size-4" aria-hidden />
              </span>
            )
          }
        />
      );
    }
    // Other: which of two things, then what, then who.
    case "x-doors":
    case "x-verbs":
      return (
        <Screen
          {...base}
          extra={said}
          tonight={
            what ? (
              <Cast f={f} ask={door === "bet" ? `Who ${MOMENTS.find((m) => m[0] === what)![1]}?` : `Who ${what}?`} onPick={finish} />
            ) : door === "ask" ? (
              at === "x-doors" ? (
                <div className="grid grid-cols-2 gap-px bg-border">
                  {[["happened", "Something happened", "Say what you just saw"], ["bet", "I bet…", "And see who’s with you"]].map(([k, a, b]) => (
                    <button key={k} type="button" data-which={k} onClick={() => setDoor(k as "happened" | "bet")} className="nd-press h-[114px] bg-card px-3 text-left">
                      <b className="type-head block text-balance">{a}</b>
                      <span className="mt-1 block text-body-small text-muted-foreground">{b}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <Verbs moments={MOMENTS} onSay={(did, bet) => (setDoor(bet ? "bet" : "happened"), setWhat(did))} />
              )
            ) : door ? (
              <div className="grid grid-cols-2 gap-px bg-border">
                {MOMENTS.map(([did, ask]) => (
                  <button key={did} type="button" data-what={did} onClick={() => setWhat(did)} className="nd-press h-11 bg-card px-3 text-left text-body-small font-semibold">
                    {door === "bet" ? `Somebody ${ask}` : `Somebody ${did}`}
                  </button>
                ))}
                <button type="button" className="col-span-2 h-11 bg-card px-3 text-left text-body-small font-semibold text-muted-foreground">{door === "bet" ? "Type your own…" : "Something else…"}</button>
              </div>
            ) : (
              <Grid>
                {shows.map((b) => <div key={b.id}>{tile(b)}</div>)}
                {mine.length && !mine.at(-1)!.bet ? (
                  <div key={mine.length} className="gl-over flex h-[57px] items-center">
                    <Castaway f={{ ...f, groups: [] }} s={mine.at(-1)!.who} size={57} className="!rounded-none" />
                    <span className="min-w-0 px-2">
                      <b className="line-clamp-2 text-body-small font-bold leading-[15px]">{mine.at(-1)!.line}</b>
                      <span className="text-detail text-muted-foreground">You said so</span>
                    </span>
                  </div>
                ) : (
                  <Other onClick={() => setDoor("ask")} line="Saw it, or bet on it" />
                )}
              </Grid>
            )
          }
        />
      );
    default:
      return null;
  }
}

/** One list of what the show's rulebook knows, and for each: I bet it will, or it just did. */
function Verbs({ moments, onSay }: { moments: [string, string][]; onSay: (did: string, bet: boolean) => void }) {
  return (
    <ul>
      {moments.slice(0, 5).map(([did, ask]) => (
        <li key={did} className="flex h-[46px] items-center gap-1.5 border-t border-border pl-3 pr-2 first:border-t-0">
          <span className="min-w-0 flex-1 truncate text-body-small font-semibold">Somebody {ask}</span>
          <button type="button" data-verb={`bet:${did}`} onClick={() => onSay(did, true)} className="nd-press h-9 rounded-[3px] bg-foreground/[.12] px-3 text-body-small font-bold">I bet</button>
          <button type="button" data-verb={`did:${did}`} onClick={() => onSay(did, false)} className="nd-press h-9 rounded-[3px] bg-foreground/[.12] px-3 text-body-small font-bold">Just did</button>
        </li>
      ))}
    </ul>
  );
}
/** Somebody's prediction, as something they said. */
function MadeCard({ b, t, room, mine, onSay }: { b: Bet; t: number; room: Guest[]; mine: Side | null; onSay: (s: Side) => void }) {
  const g = room.find((x) => x.id === b.by)!;
  // The others come in one after another.
  const n = Math.max(0, Math.floor((t - b.at) / 420));
  const [yes, no] = [b.yes.slice(0, 1 + Math.ceil(n / 2)), b.no.slice(0, Math.floor(n / 2))];
  const ink = inkOf(usePersonColour(g.id));
  return (
    <li className="gl-in flex flex-none items-start gap-2.5 rounded-[4px] bg-plate px-2.5 py-2 text-plate-foreground">
      <Pet id={g.id} size={28} />
      <span className="min-w-0 flex-1">
        <b className="block text-detail font-bold" style={{ color: ink }}>{g.you ? "You bet" : `${g.name} bets`}</b>
        <b className="mb-1.5 block text-body font-bold leading-[1.25]">{b.ask}</b>
        <Sides b={{ ...b, yes, no }} mine={mine ?? null} onSay={onSay} />
      </span>
    </li>
  );
}
