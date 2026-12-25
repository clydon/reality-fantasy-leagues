"use client";

// The row of what tonight might be (docs/design-round/guests-shape.md, "A guess, and what happened"): each tile asks its question until somebody's seen it
// happen. Till then the big place holds what it's worth, falling a point a minute, and never a picture: your guess is small, said by your own animal. When
// it's known the tile turns over and the picture is whoever it happened to. Drawn three ways for the user to choose from (`&look=`): a, the number in the
// place the picture will be; b, the tile's own light going down behind it; c, two by two, said in whole sentences. Local development only.
import { createContext, useContext, type ReactNode } from "react";
import { Pet } from "./pet";
import type { Tile } from "./glass";
import { answerName, askOn, Castaway, didWords, groupColourOf, groupName, listOf, wasOn, type NightFile, type Shown } from "./glass-parts";

export type Look = "a" | "b" | "c";
export const LookOf = createContext<Look>("a");
/** Whoever's phone it is: a guess is said by their animal. */
export const Guesser = createContext<string>("g:you");

/** A guess, the way it's always shown: whoever made it, saying it. */
export function Guess({ id, children, size = 18, className = "" }: { id: string; children: ReactNode; size?: number; className?: string }) {
  return (
    <span data-guess={id} className={`flex min-w-0 max-w-full items-center gap-[6px] ${className}`}>
      <Pet id={id} size={size} />
      <span className={`relative min-w-0 rounded-[4px] bg-[#3a4150] px-[5px] text-body-small font-semibold leading-[18px]`}>
        <i aria-hidden className="absolute -left-[3px] top-[6px] block size-[6px] rotate-45 bg-[inherit]" />
        <span className="relative block truncate">{children}</span>
      </span>
    </span>
  );
}

/** What's left of it, under its number. It moves once a minute. */
const Left = ({ share, className = "" }: { share: number; className?: string }) => (
  <span aria-hidden data-left={Math.round(share * 100)} className={`block h-[4px] overflow-hidden rounded-full bg-foreground/[.14] ${className}`}>
    <i className="gl-drain block h-full origin-left rounded-full bg-foreground/80" style={{ transform: `scaleX(${share})` }} />
  </span>
);

/** The place for whoever it was: their picture, a team's colour, or the word. */
function Truth({ f, t, who, className = "" }: { f: NightFile; t: Tile; who: string[]; className?: string }) {
  if (t.how === "yesNo") return <span className={`type-caption gl-34 grid place-items-center bg-foreground/[.1] leading-none ${className}`}>{who[0]}</span>;
  if (t.how === "group") return <span className={`type-caption gl-22 grid place-items-center leading-none text-white ${className}`} style={{ background: groupColourOf(f, who[0]) ?? undefined }}>{groupName(f, who[0])}</span>;
  if (who[0] === "Nobody") return <span className={`type-caption gl-17 grid place-items-center bg-foreground/[.1] leading-none ${className}`}>Nobody</span>;
  return (
    <span className={`flex gap-[2px] overflow-hidden ${className}`}>
      {who.slice(0, 2).map((w) => (
        <span key={w} className="block h-full min-w-0 flex-1">
          <Castaway f={{ ...f, groups: [] }} s={w} size="100%" out={t.out} className="!rounded-none" />
        </span>
      ))}
    </span>
  );
}

/** What a tile says once it's known: "Thien voted out"; of a yes or no, "Somebody got an idol". */
function known(f: NightFile, t: Tile, who: string[]): string {
  if (t.how === "yesNo") return who[0] === "Yes" ? didWords(f, t, who) : `No ${t.label.toLowerCase()} tonight`;
  return `${listOf(who.map((w) => answerName(f, t, w)))} ${wasOn(t)}`;
}

export function Tiles({ f, tiles, open = null, live = true, onOpen }: { f: NightFile; tiles: Shown[]; open?: string | null; /** It's begun. */ live?: boolean; onOpen?: (t: Tile) => void }) {
  const look = useContext(LookOf);
  const you = useContext(Guesser);
  const n = tiles.length;
  const c = look === "c";
  const many = n > 4;
  return (
    <ol data-tiles={n} data-look={look} aria-label="Tonight" className="mx-3 grid flex-none gap-px overflow-hidden rounded-[4px] bg-border" style={{ gridTemplateColumns: c ? "repeat(2, minmax(0,1fr))" : `repeat(${Math.max(3, n)}, minmax(0,1fr))` }}>
      {tiles.map((s, i) => {
        const { t, pick, now, said, nth = 0 } = s;
        const ask = `${askOn(t)}${nth ? ` (${nth + 1})` : ""}`;
        const had = !!said && said.mine != null && said.who.includes(said.mine);
        const aria = said
          ? `${didWords(f, t, said.who)}. ${had ? `You had it, ${said.won} points` : `${said.mine ? `You said ${said.mine}` : "You didn’t guess"}${said.won ? `, ${said.won} points` : ""}`}`
          : `${ask} ${pick ? `You say ${pick}` : "You haven’t guessed"}. ${now} points`;
        const p: One = { f, s, ask, words: said ? known(f, t, said.who) : "", had, you, live, many };
        return (
          <li key={t.id} className={`min-w-0 bg-card [perspective:700px] ${c && n % 2 && i === n - 1 ? "col-span-2" : ""}`}>
            <button
              key={said ? "known" : "asked"}
              type="button"
              data-tile={t.id}
              data-now={now}
              data-known={said ? said.who.join() : undefined}
              aria-pressed={open === t.id}
              aria-label={aria}
              onClick={() => onOpen?.(t)}
              className={`nd-press relative block w-full overflow-hidden text-left ${c ? "h-[57px]" : "h-[116px]"} ${said ? "gl-over" : ""} ${open === t.id ? "bg-foreground/[.13]" : ""}`}
            >
              {look === "a" ? <A {...p} /> : look === "b" ? <B {...p} /> : <C {...p} />}
              {open === t.id && <i aria-hidden className="absolute inset-x-0 top-0 z-10 h-0.5 bg-foreground" />}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

interface One {
  f: NightFile;
  s: Shown;
  ask: string;
  words: string;
  had: boolean;
  you: string;
  live: boolean;
  many: boolean;
}

/** Yours, at a tile's foot: a guess, or the way to make one. */
function Yours({ f, s, you }: Pick<One, "f" | "s" | "you">) {
  const { t, pick, waiting, dead, late, from } = s;
  if (waiting) return <Guess id={you}>Saw it</Guess>;
  if (late) return <span className="text-body-small font-semibold text-muted-foreground">Too late</span>;
  if (!pick || dead) return <span className="whitespace-nowrap text-body-small font-bold underline decoration-2 underline-offset-[3px]">{dead ? "Guess again" : "Guess"}</span>;
  return <Guess id={you} size={17}>{`${answerName(f, t, pick)}${from ? `, ${from}` : ""}`}</Guess>;
}
/** ...and once it's known, what it did for you. `say`: there's room for the sentence. */
function Did({ f, s, you, had, say = false }: Pick<One, "f" | "s" | "you" | "had"> & { say?: boolean }) {
  const { t, said } = s;
  const mine = said!.mine;
  if (say)
    return (
      <span className={`block truncate text-body-small font-semibold leading-[17px] ${had ? "text-good" : "text-muted-foreground"}`}>
        {had ? "You had it" : mine ? `You said ${answerName(f, t, mine)}` : "You didn’t guess"}
        {said!.won ? <>, <b className="type-num text-num">+{said!.won}</b></> : null}
      </span>
    );
  if (said!.won)
    return (
      <span className="flex items-center gap-1.5">
        <Pet id={you} size={18} />
        <b className="type-num gl-22 leading-none text-good">+{said!.won}</b>
      </span>
    );
  return mine ? <span className="block max-w-full truncate text-detail font-semibold leading-[19px] text-muted-foreground">{answerName(f, t, mine).length > 6 ? "You: " : "You said "}{answerName(f, t, mine)}</span> : <span className="text-body-small font-semibold text-muted-foreground">No guess</span>;
}
/** The number that's falling; green for the moment it's gone back up. */
function Worth({ s, live, size }: Pick<One, "s" | "live"> & { size: string }) {
  const { now, back = 0, late, dead } = s;
  return (
    <b className={`type-num relative block w-max leading-none ${size} transition-colors duration-500 ${dead || late ? "text-muted-foreground" : back > 0 ? "text-good" : ""}`}>
      <span key={now} className={`inline-block ${live ? "gl-tick" : ""}`}><small className="mr-px text-[.62em] font-[inherit]">+</small>{now}</span>
    </b>
  );
}
/** "now +65": it's what it'd pay this minute. "at the end +70": it waits. Before it starts, "up to +100". */
const When = ({ s, live }: Pick<One, "s" | "live">) => (s.late ? null : <span className="whitespace-nowrap text-detail leading-[12px] text-foreground/75">{still(s) ? "at the end" : live ? "now" : "up to"}</span>);
/** No, to a yes or no: it never falls, and it's paid at the end. */
const still = (s: Shown) => s.t.how === "yesNo" && s.pick === "No";
const shareOf = (s: Shown) => (still(s) ? 1 : Math.min(1, s.now / (s.half ? s.t.size / 2 : s.t.size)));

const Words = ({ words, many = false }: { words: string; many?: boolean }) => <span className={`line-clamp-2 text-balance font-bold leading-[14px] ${many ? "text-detail" : "text-body-small"}`}>{words}</span>;

/** The number's where the picture will be. */
function A({ f, s, ask, words, had, you, live, many }: One) {
  if (s.said)
    return (
      <span className="flex h-full flex-col items-center">
        <Truth f={f} t={s.t} who={s.said.who} className="h-[55px] w-full flex-none" />
        <span className="flex min-h-0 w-full flex-1 flex-col items-center justify-between px-1 pb-[5px] pt-[5px] text-center">
          <Words words={words} many={many} />
          <Did f={f} s={s} you={you} had={had} />
        </span>
      </span>
    );
  return (
    <span className="flex h-full flex-col items-center px-1 pb-[7px] pt-[7px] text-center">
      <span className={`flex h-[30px] items-center text-balance font-semibold leading-[15px] text-foreground/90 ${many ? "text-detail" : "text-body-small"}`}>{ask}</span>
      <span className="mt-[5px] block">
        <Worth s={s} live={live} size="gl-34" />
      </span>
      {still(s) ? <When s={s} live={live} /> : (
        <span className="flex w-full items-center gap-1.5 px-1">
          <Left share={shareOf(s)} className="min-w-0 flex-1" />
          <When s={s} live={live} />
        </span>
      )}
      <span className="mt-auto flex h-[19px] max-w-full items-center">
        <Yours f={f} s={s} you={you} />
      </span>
    </span>
  );
}

/** The tile's lit, and its light goes down. */
function B({ f, s, ask, words, had, you, live, many }: One) {
  if (s.said)
    return (
      <span className="relative block h-full">
        <Truth f={f} t={s.t} who={s.said.who} className="absolute inset-0" />
        <span aria-hidden className="absolute inset-0 block bg-[linear-gradient(180deg,transparent_24%,rgba(8,10,16,.9)_64%)]" />
        <span className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-[4px] px-1 pb-[6px] text-center text-white">
          <Words words={words} many={many} />
          <Did f={f} s={s} you={you} had={had} />
        </span>
      </span>
    );
  return (
    <span className="relative flex h-full flex-col items-center px-1 pb-[7px] pt-[7px] text-center">
      <span aria-hidden data-left={Math.round(shareOf(s) * 100)} className="absolute inset-x-0 bottom-0 top-[39px] block overflow-hidden">
        <i className="gl-drain absolute inset-0 block border-t-2 border-foreground/50 bg-foreground/[.17]" style={{ transform: `translateY(${(1 - shareOf(s)) * 100}%)` }} />
      </span>
      <span className={`relative flex h-[30px] items-center text-balance font-semibold leading-[15px] ${many ? "text-detail" : "text-body-small"}`}>{ask}</span>
      <span className="relative mt-[6px] block">
        <Worth s={s} live={live} size="gl-34" />
      </span>
      <span className="relative flex"><When s={s} live={live} /></span>
      <span className="relative mt-auto flex h-[19px] max-w-full items-center [&_[data-guess]>span:last-child]:bg-[#141a26]">
        <Yours f={f} s={s} you={you} />
      </span>
    </span>
  );
}

/** Two by two: the whole question, then the whole sentence. */
function C({ f, s, ask, words, had, you, live }: One) {
  if (s.said)
    return (
      <span className="flex h-full items-center">
        <Truth f={f} t={s.t} who={s.said.who} className="h-full w-[57px] flex-none" />
        <span className="min-w-0 flex-1 px-2">
          <b className="line-clamp-2 text-body-small font-bold leading-[15px]">{words}</b>
          <span className="mt-[2px] block">
            <Did f={f} s={s} you={you} had={had} say />
          </span>
        </span>
      </span>
    );
  return (
    <span className="relative flex h-full flex-col justify-between px-2 pb-[9px] pt-[5px]">
      <span className="block flex-none truncate text-body-small font-semibold leading-[19px] text-foreground/90">{ask}</span>
      <span className="flex items-end justify-between gap-1">
        <Yours f={f} s={s} you={you} />
        <span className="flex flex-none items-baseline gap-1">
          <When s={s} live={live} />
          {!s.late && <Worth s={s} live={live} size="gl-24" />}
        </span>
      </span>
      {!still(s) && <Left share={shareOf(s)} className="absolute inset-x-0 bottom-0 !h-[3px] !rounded-none" />}
    </span>
  );
}
