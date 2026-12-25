"use client";

// What a show's night is drawn from (docs/design-round/guests-shape.md, "The glasses"): a castaway's face, an hourglass, the row of tonight's
// moments at the top, and the graphics that open under it. Local development only.
import { useState, type ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { Face } from "../../show/parts";
import { PALETTE } from "@/lib/people";
import { Pet } from "./pet";
import { Bar } from "./room";
import type { Guest } from "./night";
import type { Tile } from "./glass";
import { SAID } from "./glass";

export interface NightCast {
  n: string;
  s: string;
  p: string | null;
  g: string | null;
}
/** A season's night, as glass-seasons.js wrote it. */
export interface NightFile {
  show: string;
  season: number;
  ep: number;
  last: boolean;
  minutes: number;
  people: string;
  group: string | null;
  cast: NightCast[];
  groups: string[];
  tiles: Tile[];
  bare: Tile[];
  truth: Record<string, string[]>;
  /** `often`: somebody can do it more than once. */
  stats: { id: string; label: string; often: boolean; n: Record<string, number> }[];
  bank: { episode: number; kind: string; question: string; options: string[]; answer: string; why: string | null }[];
}
const SLANT = "polygon(0 0,100% 0,calc(100% - 12px) 100%,0 100%)";

export const groupColourOf = (f: Pick<NightFile, "groups">, g: string) => groupColour(f, g);
const groupColour = (f: Pick<NightFile, "groups">, g: string | null) => (g && f.groups.includes(g) ? PALETTE[f.groups.indexOf(g) % PALETTE.length].hex : null);
/** "Gray Team" is Gray where they're all a Team. */
export const groupName = (f: Pick<NightFile, "groups">, g: string) => (f.groups.length > 1 && f.groups.every((x) => x.split(" ").at(-1) === g.split(" ").at(-1)) ? g.split(" ").slice(0, -1).join(" ") : g);

/** One of them, square; grey once they've gone. */
export function Castaway({ f, s, size, out = false, className = "" }: { f: Pick<NightFile, "cast" | "groups">; s: string; size: number | string; out?: boolean; className?: string }) {
  const c = f.cast.find((x) => x.s === s);
  const colour = groupColour(f, c?.g ?? null);
  return (
    <span className={`relative block flex-none overflow-hidden rounded-[2px] bg-secondary ${className}`} style={{ width: size, height: size }}>
      <Face src={c?.p ?? null} name={s} alt="" className={`size-full object-cover object-[50%_18%] transition-[filter] duration-700 ${out ? "grayscale" : ""}`} />
      {colour && !out && <i aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: colour }} />}
    </span>
  );
}
/** What an answer looks like small: a face, a team's colour, or the word. */
export function Mark({ f, t, a, size, out = false }: { f: NightFile; t: Tile; a: string; size: number; out?: boolean }) {
  if (t.how === "one") return <Castaway f={f} s={a} size={size} out={out} />;
  if (t.how === "group") return <span aria-hidden className="block flex-none rounded-[2px]" style={{ width: size, height: size, background: groupColour(f, a) ?? "var(--secondary)" }} />;
  return (
    <b className="type-caption gl-20 grid flex-none place-items-center rounded-[2px] bg-secondary leading-none" style={{ width: size, height: size }}>
      {a}
    </b>
  );
}
export const answerName = (f: NightFile, t: Tile, a: string) => (t.how === "group" ? groupName(f, a) : a);
/** A tile's own question, ahead of time, in the fewest words: from the rulebook's, whatever the show. "Gets" and "wins", never "is": "Who's voted out?"
 *  could be about last week. */
export function askOn(t: Tile): string {
  if (t.how === "yesNo") return `${t.ask.replace(/^Does anyone /, "Anyone ").split(" or ")[0].replace(/\?$/, "")}?`;
  if (t.id === "ending") return "Who wins it all?";
  if (t.out) return `Who gets ${wasOn(t)}?`;
  return t.id.startsWith("deed:") ? t.ask : `Who wins ${t.label}?`;
}
/** The same once it's happened, to go after a name: "voted out", "won Immunity". */
export const wasOn = (t: Tile) => t.did.replace(/^was /, "");
export const listOf = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : (xs[0] ?? ""));
/** What happened, said the way you'd say it: "Mike won Immunity". */
export function didWords(f: NightFile, t: Tile, who: string[]): string {
  if (who[0] === "Nobody") return "Nobody went";
  if (t.how === "yesNo") return who[0] === "Yes" ? t.did.split(" or ")[0] : "Nobody did";
  const names = listOf(who.map((w) => answerName(f, t, w)));
  return `${names} ${who.length > 1 ? t.did.replace(/^was /, "were ") : t.did}`;
}
/** On a button there's room for a line. */
export function shortDid(f: NightFile, t: Tile, who: string[]): string {
  const all = didWords(f, t, who);
  return all.length <= 24 ? all : t.how === "yesNo" ? "It happened" : `It was ${listOf(who)}`;
}

/** One tile, as the night has it. */
export interface Shown {
  t: Tile;
  /** Your pick, if it's in. */
  pick: string | null;
  /** The points in it: what it pays now, or what No pays at the end. */
  now: number;
  /** It's been said: who, and what it did for you. */
  said: { who: string[]; won: number; mine: string | null } | null;
  /** Said by you, not by enough of the room yet. */
  waiting?: string[] | null;
  /** Your pick can't happen any more. */
  dead?: boolean;
  /** It was changed once it was running, so it pays half. */
  half?: boolean;
  /** The second of its kind tonight, or the third. */
  nth?: number;
  /** Just changed: when it starts to count. */
  from?: string | null;
  /** A yes or no nobody picked in time. */
  late?: boolean;
  /** Something else was said a moment ago: what that gave this one back. */
  back?: number;
}

// ---- what opens under them ----

/** The graphic a tile opens, from behind the row (play.tsx Plate's own move and shape). */
export function Plate({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="pointer-events-auto relative motion-safe:animate-[mid-in_.42s_cubic-bezier(.16,1,.3,1)_both]" style={{ width: wide ? "calc(100% - 12px)" : "min(366px, calc(100% - 12px))", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.5))" }}>
      <div className="relative bg-plate text-plate-foreground" style={{ clipPath: SLANT }}>
        {children}
      </div>
    </div>
  );
}
const Head = ({ ask, line, onAway }: { ask: string; line?: ReactNode; onAway?: () => void }) => (
  <div className="mb-3 flex items-start gap-2">
    <span className="min-w-0 flex-1">
      <b className="type-head block text-balance font-bold">{ask}</b>
      {line && <span className="type-small mt-0.5 block text-muted-foreground">{line}</span>}
    </span>
    {onAway && (
      <button type="button" data-away onClick={onAway} className="nd-press -mr-1 -mt-1.5 h-11 flex-none px-2 text-body-small font-bold underline underline-offset-4">
        Close
      </button>
    )}
  </div>
);
const Quiet = ({ children, data, onClick }: { children: ReactNode; data: string; onClick?: () => void }) => (
  <button type="button" data-quiet={data} onClick={onClick} className="nd-press h-11 min-w-0 flex-1 rounded-[2px] px-2 text-body-small font-bold leading-tight outline-1 -outline-offset-1 outline-edge">
    {children}
  </button>
);

/** Everyone it could be, as faces; teams as teams; yes or no as the pair. */
export function Options({ f, t, on, gone = [], onPick, room = 440, big = false }: { f: NightFile; t: Tile; on: string[]; /** Can't be them any more. */ gone?: string[]; onPick?: (a: string) => void; /** What else is on the page, in px. */ room?: number; big?: boolean }) {
  const xs = t.how === "group" ? f.groups : t.how === "yesNo" ? ["Yes", "No"] : f.cast.map((c) => c.s).filter((s) => !gone.includes(s));
  const n = xs.length;
  const across = t.how !== "one" ? Math.min(3, n) : big ? (n <= 6 ? 3 : n <= 12 ? 4 : 5) : n <= 6 ? 3 : n <= 8 ? 4 : n <= 10 ? 5 : n <= 15 ? 5 : 6;
  const [short] = useState(() => typeof window !== "undefined" && window.innerHeight < 740);
  const tall = big ? (n <= 6 ? (short ? 84 : 146) : n <= 12 ? (short ? 58 : 84) : short ? 46 : 62) : n <= 6 ? 62 : across === 4 ? 58 : across === 5 ? 48 : 42;
  return (
    <div role="group" aria-label={t.ask} data-options={n} className="grid gap-[3px] overflow-y-auto overscroll-contain [scrollbar-width:none]" style={{ gridTemplateColumns: `repeat(${across}, minmax(0,1fr))`, maxHeight: `calc(100svh - ${room}px)` }}>
      {xs.map((a) => {
        const yes = on.includes(a);
        return (
          <button key={a} type="button" data-option={a} aria-pressed={yes} aria-label={t.how === "one" ? (f.cast.find((c) => c.s === a)?.n ?? a) : a} disabled={!onPick} onClick={() => onPick?.(a)} className={`nd-press relative min-w-0 overflow-hidden rounded-[2px] ${yes ? "bg-foreground/[.24]" : "bg-foreground/[.08]"} ${on.length && !yes ? "opacity-75" : ""}`}>
            {t.how === "one" ? (
              <>
                <span className="block" style={{ height: tall }}>
                  <Castaway f={f} s={a} size="100%" />
                </span>
                <b className={`block w-full truncate px-1 text-center font-bold ${big && n <= 6 ? "text-body leading-[30px]" : "text-detail leading-[22px]"}`}>{a}</b>
              </>
            ) : t.how === "group" ? (
              <span className="block px-1.5 pb-2.5 pt-3">
                <i aria-hidden className="mb-2.5 block h-[6px] w-full rounded-[1px]" style={{ background: groupColour(f, a) ?? undefined }} />
                <b className="type-caption gl-22 block text-center leading-none">{groupName(f, a)}</b>
                <span className="mt-2.5 grid grid-cols-3 gap-[2px]">
                  {f.cast.filter((c) => c.g === a).slice(0, 6).map((c) => (
                    <Castaway key={c.n} f={{ ...f, groups: [] }} s={c.s} size="100%" className="!h-[34px]" />
                  ))}
                </span>
              </span>
            ) : (
              <b className={`type-caption grid place-items-center leading-none ${big ? "gl-34 h-[84px]" : "gl-26 h-[54px]"}`}>{a}</b>
            )}
            {yes && <i aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-foreground" />}
          </button>
        );
      })}
    </div>
  );
}

/** A tile that's running, opened: one tap says it happened the way you'd said. Everything else is behind it. */
export function OpenPlate({ f, t, pick, now, half, free, need, start = false, onSay, onElse, onChange, onAway }: { f: NightFile; t: Tile; pick: string; now: number; /** Your pick already pays half. */ half?: boolean; /** It hasn't begun. */ start?: boolean; /** They've just been turned over: a change costs nothing. */ free: boolean; /** How many more have to say the same. */ need: number; onSay: () => void; onElse: () => void; onChange: () => void; onAway: () => void }) {
  const no = t.how === "yesNo" && pick === "No";
  return (
    <div data-open={t.id} className="pb-3 pl-3 pr-5 pt-3">
      <Head ask="Has it happened?" line={no ? `You said No. That’s worth ${now} at the end` : "Say it wrong, and it pays you nothing"} onAway={onAway} />
      <Bar title={no ? shortDid(f, t, ["Yes"]) : `Yes, ${shortDid(f, t, t.how === "yesNo" ? ["Yes"] : [pick]).replace(/^(Somebody|It) /, (x) => x.toLowerCase())}`} line={no ? `${SAID} points for saying so` : `${half ? Math.round(now / 2) : now} points, and ${SAID} for saying so${need > 0 ? `, once ${need === 1 ? "one more of you does" : `${need} more do`}` : ""}`} onClick={onSay} tone={no ? "glass" : "must"} data="say" />
      <div className="mt-2 flex gap-2">
        {t.how !== "yesNo" && <Quiet data="else" onClick={onElse}>{t.out ? "It was somebody else" : "Somebody else won"}</Quiet>}
        {(t.how !== "yesNo" || start) && <Quiet data="change" onClick={onChange}>{free ? "Change it, free" : "Change it, for half"}</Quiet>}
      </div>
    </div>
  );
}

/** Picking, or saying who: the same faces in the same places. Saying it says it back first. */
export function FacesPlate({ f, t, is, gone, now, half, free = false, start = [], onPick, onSay, onAway, room }: { f: NightFile; t: Tile; is: "pick" | "say"; gone?: string[]; now: number; half?: boolean; /** They've just been turned over. */ free?: boolean; start?: string[]; onPick?: (a: string) => void; onSay?: (who: string[]) => void; onAway: () => void; room?: number }) {
  const [who, setWho] = useState<string[]>(start);
  return (
    <div data-faces={is} className="pb-3 pl-3 pr-5 pt-3">
      <Head ask={is === "say" ? (t.out ? "Who was it?" : "Who won?") : t.ask} line={is === "say" ? "Tap two if it was two" : half ? `Changed now, it pays half: ${Math.round(now / 2)}. It counts in two minutes` : free ? `${now} points if you’re right. Free to change for two minutes` : `${now} points if you’re right`} onAway={onAway} />
      <Options f={f} t={t} on={who} gone={gone} onPick={(a) => (is === "pick" ? (setWho([a]), onPick?.(a)) : setWho((x) => (x.includes(a) ? x.filter((y) => y !== a) : [...x, a])))} room={room} />
      {is === "say" && t.out && !who.length && (
        <div className="mt-2.5 flex">
          <Quiet data="nobody" onClick={() => onSay?.(["Nobody"])}>Nobody goes tonight</Quiet>
        </div>
      )}
      {is === "say" && who.length > 0 && (
        <div className="mt-2.5">
          <Bar title={shortDid(f, t, who)} line={`${SAID} points for saying so`} onClick={() => onSay?.(who)} data="say" />
        </div>
      )}
    </div>
  );
}

const Faces = ({ who, you, crowd }: { who: string[]; you: string; crowd: boolean }) => (
  <span className="flex flex-wrap gap-[3px]" data-had={who.length}>
    {[...who].sort((a, b) => Number(b === you) - Number(a === you)).slice(0, crowd ? 20 : 12).map((w, i) => (
      <span key={w} className={`gl-cheer block ${w === you ? "rounded-[3px] outline-2 outline-foreground" : ""}`} style={{ animationDelay: `${(i * 70) % 300}ms` }}>
        <Pet id={w} size={crowd ? 26 : 32} />
      </span>
    ))}
    {crowd && who.length > 20 && <span className="self-center pl-1 text-body-small font-bold">and {who.length - 20} more</span>}
  </span>
);

/** It's been said: who it was, who had it, and what that did for you. */
export function SaidPlate({ f, t, who, had, others = [], room, mine, pays, saidIt, by, foot, still = false }: { f: NightFile; t: Tile; who: string[]; had: string[]; room: Guest[]; mine: string | null; /** For your pick. */ pays: number; /** Friends who'd said somebody else, and who. */ others?: { id: string; a: string }[]; /** You said it yourself. */ saidIt: boolean; /** Whoever did. */ by: string; foot?: ReactNode; still?: boolean }) {
  const you = room.find((g) => g.you)!.id;
  const crowd = room.length > 12;
  const alone = room.length === 1;
  const right = had.includes(you);
  const more = had.length - (right ? 1 : 0);
  const line = alone ? (right ? "You had it" : mine ? `You said ${answerName(f, t, mine)}` : "") : right ? (more ? `You and ${more === 1 ? room.find((g) => g.id === had.find((h) => h !== you))!.name : `${more} others`} had it` : "Only you had it") : `${had.length ? `${had.length === 1 ? room.find((g) => g.id === had[0])!.name : `${had.length} of you`} had it` : "Nobody had it"}${mine ? `. You said ${answerName(f, t, mine)}` : ""}`;
  const points = (
    <span className="flex items-baseline gap-2.5">
      {pays > 0 && <b className="type-num gl-34 leading-none text-good">+{pays}</b>}
      {saidIt && (
        <span className="text-body-small font-bold">
          <span className="type-num text-num text-good">+{SAID}</span> for saying so
        </span>
      )}
    </span>
  );
  return (
    <div data-said-tile={t.id} data-won={pays}>
      {t.out ? (
        <div className="flex h-[148px] items-stretch overflow-hidden">
          <span className={`relative flex w-[132px] flex-none overflow-hidden ${still ? "grayscale" : "gl-grey"}`}>
            {who.slice(0, 2).map((w) => (
              <span key={w} className="block h-full min-w-0 flex-1">
                <Castaway f={{ ...f, groups: [] }} s={w} size="100%" className="!h-full" />
              </span>
            ))}
          </span>
          <span className="flex min-w-0 flex-1 flex-col justify-center gap-2 pl-3.5 pr-6">
            <b className={`type-title block break-words leading-[.9] ${who.length > 1 || who[0].length > 8 ? "gl-34" : "gl-44"}`}>{listOf(who)}</b>
            <span className="type-caption gl-17 leading-none text-live">{wasOn(t)}</span>
            {points}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-3 pl-3 pr-5 pt-3">
          <span className="gl-land flex flex-none gap-[3px]">
            {who.slice(0, 3).map((w) => (
              <Mark key={w} f={f} t={t} a={w} size={who.length > 1 ? 46 : 62} />
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <b className="type-head block text-balance">{didWords(f, t, who)}</b>
            <span className="mt-1.5 block">{points}</span>
          </span>
        </div>
      )}
      <div className="px-3 pb-3 pr-6 pt-2.5">
        <p className={`text-body-small ${right ? "font-bold" : "text-muted-foreground"}`}>{line}</p>
        {had.length > 0 && !alone && (
          <span className="mt-[22px] block">
            <Faces who={had} you={you} crowd={crowd} />
          </span>
        )}
        {others.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-3.5 gap-y-1.5">
            {others.map((o) => (
              <li key={o.id} className="flex items-center gap-1.5 text-body-small text-muted-foreground" data-guessed={o.id}>
                <Pet id={o.id} size={20} />
                {room.find((g) => g.id === o.id)?.name} said {answerName(f, t, o.a)}
              </li>
            ))}
          </ul>
        )}
        {foot ?? (
          <div className="mt-3 flex items-center gap-3 border-t border-border pt-2.5">
            <small className="type-small min-w-0 flex-1 text-muted-foreground">{by}</small>
            <button type="button" data-undo className="nd-press h-11 flex-none rounded-[2px] px-3.5 text-body-small font-bold outline-1 -outline-offset-1 outline-edge">
              {saidIt ? "Take it back" : "Not what I saw"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
/** A tile that's done, opened again: somebody else might win it later. */
export const AgainFoot = ({ onAgain }: { onAgain?: () => void }) => (
  <button type="button" data-again onClick={onAgain} className="nd-press mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[2px] text-row font-bold outline-1 -outline-offset-1 outline-edge">
    <RotateCw className="size-4" strokeWidth={2.5} aria-hidden />
    Another one tonight? Guess again
  </button>
);

/** One thing that's been said, folded to a line in the talk where it happened. */
export function SaidLine({ f, t, who, had, you, pays }: { f: NightFile; t: Tile; who: string[]; had: Guest[]; you: string; pays: number }) {
  const mine = had.some((g) => g.id === you);
  const names = had.filter((g) => g.id !== you).map((g) => g.name);
  return (
    <li data-said-line={t.id} className="flex flex-none items-center gap-2.5 rounded-[3px] bg-plate px-2.5 py-1.5 text-plate-foreground">
      <Mark f={f} t={t} a={who[0]} size={34} out={t.out} />
      <span className="min-w-0 flex-1 leading-snug">
        <b className="block truncate text-row font-bold">{didWords(f, t, who)}</b>
        <span className="block truncate text-detail text-muted-foreground">{had.length ? `${listOf([...(mine ? ["You"] : []), ...(names.length > 3 ? [`${names.length} others`] : names)])} had it` : "Nobody had it"}</span>
      </span>
      {pays > 0 && <b className="type-num gl-22 flex-none leading-none text-good">+{pays}</b>}
    </li>
  );
}
