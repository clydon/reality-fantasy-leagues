"use client";
/* eslint-disable design-system/no-hand-typed-size -- a drawing: its sizes are what is being decided, and become steps when it is built */

// Who and what the scripted games' drawings are about, and the small pieces they share (lab.tsx, settle.tsx, sip.tsx).
import type { CSSProperties, ReactNode } from "react";
import { createContext, useContext } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Eye, MoreHorizontal } from "lucide-react";
import { faceUri } from "../../ui/face-art";

// ---------- who and what ----------

export type Who = "you" | "rose" | "mo";
export const PEOPLE: Record<Who, { name: string; face: string; colour: string }> = {
  you: { name: "You", face: "fox.quiff.happy.smile", colour: "#30aff8" },
  rose: { name: "Rose", face: "older.bun.glasses.smile", colour: "#c57eda" },
  mo: { name: "Mo", face: "bear.beanie.shades.smirk", colour: "#f2804b" },
};
export const Face = ({ who, size = 32, dim = false, ring = false }: { who: Who; size?: number; dim?: boolean; ring?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element -- drawn here, a data URL
  <img src={faceUri(PEOPLE[who].face, PEOPLE[who].colour, size * 2)} alt={PEOPLE[who].name} style={{ width: size, height: size }} className={`flex-none rounded-[3px] ${dim ? "opacity-35 grayscale" : ""} ${ring ? "outline-2 outline-offset-1 outline-foreground" : ""}`} />
);
export type Pic = string;
/** Where the face is in each show's pictures, and how close to go. */
export const CROP: Record<string, { pos: string; origin: string; zoom: number }> = { hp: { pos: "50% 30%", origin: "50% 26%", zoom: 1 }, scrubs: { pos: "50% 8%", origin: "50% 12%", zoom: 1 }, st: { pos: "50% 22%", origin: "50% 34%", zoom: 1.06 } };
/** A character's own picture, by the face; or the show's own art. */
export const Poster = ({ p, className = "", style, zoom = 1.28 }: { p: Pic; className?: string; style?: CSSProperties; zoom?: number }) => {
  const s = useShow();
  const art = /^(back|poster|wall)$/.test(p);
  const file = s.id === "hp" ? p : p === "wall" ? "st-back-wall" : `${s.id}-${p}`;
  const c = CROP[s.id];
  return (
    <span className={`block overflow-hidden bg-secondary ${/absolute/.test(className) ? "" : "relative"} ${className}`} style={style}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing's own picture */}
      <img src={`art/${file}.jpg`} alt="" className="absolute inset-0 size-full object-cover" style={art ? { objectPosition: s.backAt ?? "42% 30%" } : { objectPosition: c.pos, transform: `scale(${zoom * c.zoom})`, transformOrigin: c.origin }} />
    </span>
  );
};

export interface Ask {
  q: string;
  /** The same, once it's been. */
  past: string;
  p: Pic;
  book?: boolean;
  /** Something small: nobody writes it up, so whoever watched settles it. */
  small?: boolean;
  /** What each of the three said, then what's so, and why. */
  said: Record<Who, boolean>;
  is: boolean;
  why: string;
  /** A small one: what each says they saw. null, not sure. */
  saw?: Partial<Record<Who, boolean | null>>;
}
export interface Thought {
  who: Who;
  says: string;
  p: Pic;
  pays: 1 | 4 | 8;
  got: "yes" | "half" | "no";
  why: string;
}
export type When = "Before you watch" | "While you watch" | "After you’ve seen it" | "All season";
export interface Part {
  name: string;
  line: string;
  p: Pic;
  when: When;
  on: boolean;
}
export interface Show {
  id: "hp" | "scrubs" | "st";
  name: string;
  season: string;
  /** The next one. */
  ep: number;
  /** How much its art's turned down behind words: a bright one more. */
  dim: number;
  day: string;
  backAt?: string;
  book: boolean;
  parts: Part[];
  asks: Ask[];
  /** To start from, and what each would pay. */
  starters: [string, Pic, 1 | 4 | 8][];
  thoughts: Thought[];
}
export const parts = (on: string[], pics: [Pic, Pic, Pic, Pic, Pic, Pic]): Part[] =>
  (
    [
      ["Will we see it?", "Five yes or no’s", "Before you watch"],
      ["I think…", "Your own guess, any words", "Before you watch"],
      ["Every time", "Call the things it always does", "While you watch"],
      ["The awards", "Hero, worst idea, best line", "After you’ve seen it"],
      ["Season calls", "Five big ones, once", "All season"],
      ["Theories", "Pin one. Early pays most", "All season"],
    ] as [string, string, When][]
  ).map(([name, line, when], i) => ({ name, line, when, p: pics[i], on: on.includes(name) }));
export const SHOWS: Record<string, Show> = {
  hp: {
    id: "hp", name: "Harry Potter", season: "Season 1", ep: 3, dim: 0, day: "Sunday", book: true,
    parts: parts(["Will we see it?", "I think…", "The awards", "Season calls"], ["snape", "neville", "hagrid", "hermione", "harry", "albus"]),
    asks: [
      { q: "Does Harry get on a broom?", past: "Did Harry get on a broom?", p: "harry", said: { you: true, rose: true, mo: true }, is: true, why: "In the first flying lesson" },
      { q: "Does Snape take points off Gryffindor?", past: "Did Snape take points off Gryffindor?", p: "snape", said: { you: true, rose: true, mo: false }, is: true, why: "Twice, both times Harry’s fault" },
      { q: "Does Peeves turn up?", past: "Did Peeves turn up?", p: "back", book: true, said: { you: true, rose: false, mo: false }, is: false, why: "Nobody mentions him" },
      { q: "Does Neville drop something?", past: "Did Neville drop something?", p: "neville", small: true, said: { you: true, rose: false, mo: true }, is: true, why: "", saw: { you: true, rose: true, mo: null } },
      { q: "Does Hagrid hit his head?", past: "Did Hagrid hit his head?", p: "hagrid", small: true, said: { you: false, rose: true, mo: false }, is: false, why: "", saw: { you: false, rose: false, mo: false } },
    ],
    starters: [
      ["Harry’s late for class", "harry", 1],
      ["McGonagall smiles at somebody", "minerva", 4],
      ["Draco says sorry", "draco", 8],
    ],
    thoughts: [
      { who: "you", says: "Neville breaks something and Snape makes him pay for it", p: "neville", pays: 4, got: "half", why: "Neville melts a cauldron. Snape blames Harry" },
      { who: "rose", says: "Ron gets a letter from his mum", p: "ron", pays: 1, got: "yes", why: "At breakfast, by owl" },
      { who: "mo", says: "Dumbledore breaks one of his own rules", p: "albus", pays: 8, got: "no", why: "He’s only in it for a minute" },
    ],
  },
  scrubs: {
    id: "scrubs", name: "Scrubs", season: "Season 3", ep: 6, dim: 0.3, day: "when you like", backAt: "50% 40%", book: false,
    parts: parts(["Will we see it?", "Every time", "The awards"], ["janitor", "elliot", "cox", "turk", "kelso", "jd"]),
    asks: [
      { q: "Does Dr. Cox call J.D. a girl’s name?", past: "Did Dr. Cox call J.D. a girl’s name?", p: "cox", said: { you: true, rose: true, mo: true }, is: true, why: "Angela, then Violet" },
      { q: "Does somebody get punched?", past: "Did somebody get punched?", p: "carla", said: { you: false, rose: false, mo: true }, is: true, why: "Turk, by Carla’s brother" },
      { q: "Do they lose a patient?", past: "Did they lose a patient?", p: "elliot", said: { you: false, rose: false, mo: true }, is: false, why: "She pulls through" },
      { q: "Does Dr. Kelso eat a muffin?", past: "Did Dr. Kelso eat a muffin?", p: "kelso", small: true, said: { you: true, rose: false, mo: false }, is: false, why: "", saw: { you: false, rose: false } },
      { q: "Does Turk ask for food?", past: "Did Turk ask for food?", p: "turk", small: true, said: { you: true, rose: false, mo: true }, is: true, why: "", saw: { you: true, rose: true, mo: null } },
    ],
    starters: [
      ["J.D. misses something obvious", "jd", 1],
      ["Dr. Cox tells somebody well done", "cox", 4],
      ["The Janitor’s nice to J.D.", "janitor", 8],
    ],
    thoughts: [],
  },
  st: {
    id: "st", name: "Stranger Things", season: "Season 1", ep: 4, dim: 0.18, day: "Friday", backAt: "50% 25%", book: false,
    parts: parts(["I think…", "Theories", "Will we see it?"], ["eleven", "dustin", "steve", "hopper", "will", "joyce"]),
    asks: [
      { q: "Does Eleven’s nose bleed?", past: "Did Eleven’s nose bleed?", p: "eleven", said: { you: true, rose: true, mo: true }, is: true, why: "Over Mike’s radio" },
      { q: "Does Steve say sorry to Nancy?", past: "Did Steve say sorry to Nancy?", p: "steve", said: { you: false, rose: true, mo: false }, is: false, why: "He’s worried about his own parents" },
      { q: "Does Nancy tell her mom the truth?", past: "Did Nancy tell her mom the truth?", p: "nancy", said: { you: false, rose: true, mo: false }, is: true, why: "She shouts it at her" },
      { q: "Does Hopper drink coffee?", past: "Did Hopper drink coffee?", p: "hopper", small: true, said: { you: true, rose: false, mo: true }, is: true, why: "", saw: { you: true, rose: false } },
      { q: "Does Dustin eat something?", past: "Did Dustin eat something?", p: "dustin", small: true, said: { you: true, rose: true, mo: false }, is: true, why: "", saw: { you: true, rose: true, mo: true } },
    ],
    starters: [
      ["Hopper goes in on his own", "hopper", 1],
      ["Steve does something brave", "steve", 4],
      ["Every one of them tells the truth", "mike", 8],
    ],
    thoughts: [],
  },
};
export const ShowCtx = createContext<Show>(SHOWS.hp);
export const useShow = () => useContext(ShowCtx);
export const BOLD: Record<1 | 4 | 8, string> = { 1: "Likely", 4: "Bold", 8: "Wild" };

// ---------- small pieces ----------

export const Phone = ({ children, h = 760, art, className = "" }: { children: ReactNode; h?: number; art?: { p: Pic; h: number; dim?: number }; className?: string }) => {
  const s = useShow();
  const more = art && /^(back|poster|wall)$/.test(art.p) ? s.dim : 0;
  return (
  <main data-frame className={`relative isolate mx-auto w-[412px] overflow-hidden bg-background text-foreground ${className}`} style={{ minHeight: h }}>
    {art && (
      <span aria-hidden className="absolute inset-x-0 top-0 -z-10 block" style={{ height: art.h }}>
        <Poster p={art.p} className="absolute inset-0" zoom={1.12} />
        <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(8,10,16,${Math.min(0.85, (art.dim ?? 0.5) + more * 0.4)}) 0%, rgba(8,10,16,${0.3 + more}) 34%, var(--background) 98%)` }} />
      </span>
    )}
    {children}
  </main>
  );
};
export const Bar = ({ back = "Tonight", title, end }: { back?: string; title?: string; end?: ReactNode }) => {
  const s = useShow();
  return (
  <div className="flex h-[52px] items-center gap-2 px-2 pt-1">
    <span className="flex h-10 items-center gap-0.5 rounded-[3px] bg-black/35 pl-1.5 pr-3 text-row font-semibold">
      <ChevronLeft className="size-5" aria-hidden />
      {back}
    </span>
    <span className="min-w-0 flex-1 truncate text-center text-row font-semibold">{title ?? s.name}</span>
    <span className="flex h-10 min-w-[72px] items-center justify-end pr-2">{end ?? <MoreHorizontal className="size-5" aria-hidden />}</span>
  </div>
  );
};
/** What a game with questions out of the book wears, everywhere it's shown. */
export const Book = ({ small = false }: { small?: boolean }) => (
  <span data-book className={`inline-flex flex-none items-center gap-1.5 rounded-[2px] bg-[#f4b860] font-bold text-[#201303] ${small ? "h-[20px] px-1.5 text-[11px]" : "h-[26px] px-2 text-[13px]"}`}>
    <BookOpen className={small ? "size-3" : "size-[15px]"} strokeWidth={2.5} aria-hidden />
    Book spoilers
  </span>
);
/** One of the two small ones: watch out for it, because nobody else will tell you. */
export const Spot = ({ small = false }: { small?: boolean }) => (
  <span className={`inline-flex flex-none items-center gap-1.5 rounded-[2px] bg-white/[.16] font-bold ${small ? "h-[20px] px-1.5 text-[11px]" : "h-[26px] px-2 text-[13px]"}`}>
    <Eye className={small ? "size-3" : "size-[15px]"} strokeWidth={2.5} aria-hidden />
    Yours to spot
  </span>
);
/** Yes and No, big enough for anybody: the one you're on is lifted, with a line along its top. */
export const YesNo = ({ on, h = 44, wide = false }: { on: boolean | null; h?: number; wide?: boolean }) => (
  <span className={`flex gap-1.5 ${wide ? "w-full" : "flex-none"}`}>
    {[true, false].map((v) => (
      <span key={String(v)} className={`grid place-items-center rounded-[3px] text-row font-bold ${wide ? "flex-1" : "w-[52px]"} ${on === v ? "chosen" : `bg-secondary ${on === null ? "" : "text-muted-foreground"}`}`} style={{ height: h }}>
        {v ? "Yes" : "No"}
      </span>
    ))}
  </span>
);
/** What a guess pays: three steps, the one it's on lifted. */
export const Pays = ({ n, reading = false }: { n: 1 | 4 | 8; reading?: boolean }) => (
  <div className="flex gap-1.5" aria-label={`Pays ${n}`}>
    {([1, 4, 8] as const).map((x) => (
      <span key={x} className={`flex h-[54px] items-center justify-between rounded-[3px] px-3 ${x === n && !reading ? "chosen flex-[1.55]" : "flex-1 bg-white/[.06] text-muted-foreground"}`}>
        <span className="text-body-small font-semibold">{BOLD[x]}</span>
        <b className={`type-num ${x === n && !reading ? "text-[30px]" : "text-[22px]"}`}>{x}</b>
      </span>
    ))}
  </div>
);
export const Quote = ({ children, size = 27 }: { children: ReactNode; size?: number }) => (
  <p className="font-semibold leading-[1.16] tracking-[-.01em] [text-wrap:pretty]" style={{ fontSize: size }}>
    <span className="text-muted-foreground">I think </span>
    {children}
  </p>
);
export const Foot = ({ children, note }: { children: ReactNode; note?: ReactNode }) => (
  <div className="absolute inset-x-0 bottom-0 border-t border-border bg-background px-4 pb-4 pt-3">
    {children}
    {note && <p className="mt-2 text-center type-small text-muted-foreground">{note}</p>}
  </div>
);
export const Must = ({ children, end }: { children: ReactNode; end?: ReactNode }) => (
  <span className="flex h-[56px] w-full items-center gap-3 bg-chyron px-4 text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
    <b className="type-tab flex-1 text-left" style={{ fontSize: 22 }}>
      {children}
    </b>
    {end && <span className="text-row font-bold">{end}</span>}
    <ChevronRight className="mr-2 size-6" strokeWidth={2.75} aria-hidden />
  </span>
);
