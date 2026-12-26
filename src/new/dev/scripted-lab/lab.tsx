"use client";

// Games for a show that's a story (docs/design-round/scripted-games-shape.md; BACKLOG 1085), drawn before anything's built: what each asks, how it's answered and how it comes out, for a made-up
// couch on three shows that are nothing alike: Harry Potter (there's a book), Scrubs (a joke that comes back every week) and Stranger Things (a mystery). Harry Potter's Episode 3 hadn't aired
// when these were drawn, so everything that "happened" here is made up. Pictures are the ones the app finds by itself (the characters' own, the show's art), given by --art and never kept in
// the repo.
//
//   node scripts/dev-test/lab-static.js scripted-lab --art=<folder>      ?f=<frame>&show=hp|scrubs|st
import type { CSSProperties, ReactNode } from "react";
import { createContext, useContext } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, ExternalLink, MoreHorizontal, Pencil, Pin, Plus, RotateCcw, Send, Shuffle, X } from "lucide-react";
import { faceUri } from "../../ui/face-art";
import { Btn } from "../../ui/parts";

// ---------- who and what ----------

type Who = "you" | "rose" | "mo";
const PEOPLE: Record<Who, { name: string; face: string; colour: string }> = {
  you: { name: "You", face: "fox.quiff.happy.smile", colour: "#30aff8" },
  rose: { name: "Rose", face: "older.bun.glasses.smile", colour: "#c57eda" },
  mo: { name: "Mo", face: "bear.beanie.shades.smirk", colour: "#f2804b" },
};
const Face = ({ who, size = 32, dim = false, ring = false }: { who: Who; size?: number; dim?: boolean; ring?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element -- drawn here, a data URL
  <img src={faceUri(PEOPLE[who].face, PEOPLE[who].colour, size * 2)} alt={PEOPLE[who].name} style={{ width: size, height: size }} className={`flex-none rounded-[3px] ${dim ? "opacity-35 grayscale" : ""} ${ring ? "outline-2 outline-offset-1 outline-foreground" : ""}`} />
);
type Pic = string;
/** Where the face is in each show's pictures, and how close to go. */
const CROP: Record<string, { pos: string; origin: string; zoom: number }> = { hp: { pos: "50% 30%", origin: "50% 26%", zoom: 1 }, scrubs: { pos: "50% 8%", origin: "50% 12%", zoom: 1 }, st: { pos: "50% 22%", origin: "50% 34%", zoom: 1.06 } };
/** A character's own picture, by the face; or the show's own art. */
const Poster = ({ p, className = "", style, zoom = 1.28 }: { p: Pic; className?: string; style?: CSSProperties; zoom?: number }) => {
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

interface Ask {
  q: string;
  p: Pic;
  book?: boolean;
  /** What each of the three said, then what's so, and why. */
  said: Record<Who, boolean>;
  is: boolean;
  why: string;
}
interface Thought {
  who: Who;
  says: string;
  p: Pic;
  pays: 1 | 4 | 8;
  got: "yes" | "half" | "no";
  why: string;
}
type When = "Before you watch" | "While you watch" | "After you’ve seen it" | "All season";
interface Part {
  name: string;
  line: string;
  p: Pic;
  when: When;
  on: boolean;
}
interface Show {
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
const parts = (on: string[], pics: [Pic, Pic, Pic, Pic, Pic, Pic]): Part[] =>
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
const SHOWS: Record<string, Show> = {
  hp: {
    id: "hp", name: "Harry Potter", season: "Season 1", ep: 3, dim: 0, day: "Sunday", book: true,
    parts: parts(["Will we see it?", "I think…", "The awards", "Season calls"], ["snape", "neville", "hagrid", "hermione", "harry", "albus"]),
    asks: [
      { q: "Does Harry get on a broom?", p: "harry", said: { you: true, rose: true, mo: true }, is: true, why: "In the first flying lesson" },
      { q: "Does Snape take points off Gryffindor?", p: "snape", said: { you: true, rose: true, mo: false }, is: true, why: "Twice, both times Harry’s fault" },
      { q: "Does Hermione get one wrong in class?", p: "hermione", said: { you: false, rose: false, mo: true }, is: false, why: "She answers four, all right" },
      { q: "Does Peeves turn up?", p: "back", book: true, said: { you: true, rose: false, mo: false }, is: false, why: "Nobody mentions him" },
      { q: "Does Hagrid say too much?", p: "hagrid", book: true, said: { you: true, rose: false, mo: true }, is: true, why: "Outside his hut, then changes the subject" },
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
      { q: "Does Dr. Cox call J.D. a girl’s name?", p: "cox", said: { you: true, rose: true, mo: true }, is: true, why: "Three of them, one after another" },
      { q: "Does the Janitor get one over on J.D.?", p: "janitor", said: { you: true, rose: true, mo: false }, is: true, why: "With a mop and a wet floor sign" },
      { q: "Does Kelso do something kind?", p: "kelso", said: { you: false, rose: true, mo: false }, is: false, why: "Not where anybody could see" },
      { q: "Does Elliot lose her temper?", p: "elliot", said: { you: true, rose: false, mo: true }, is: true, why: "At a vending machine" },
      { q: "Do they lose a patient?", p: "carla", said: { you: false, rose: false, mo: true }, is: false, why: "Everybody goes home" },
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
      { q: "Do the lights flicker?", p: "wall", said: { you: true, rose: true, mo: true }, is: true, why: "Before the title’s even up" },
      { q: "Does Hopper believe a kid?", p: "hopper", said: { you: false, rose: true, mo: false }, is: false, why: "He nearly does, twice" },
      { q: "Does Eleven’s nose bleed?", p: "eleven", said: { you: true, rose: true, mo: true }, is: true, why: "In the garage" },
      { q: "Does Dustin settle a fight?", p: "dustin", said: { you: true, rose: false, mo: false }, is: true, why: "Between Mike and Lucas" },
      { q: "Does Nancy tell her mom the truth?", p: "nancy", said: { you: false, rose: true, mo: false }, is: false, why: "She says she’s at a friend’s" },
    ],
    starters: [
      ["Hopper goes in on his own", "hopper", 1],
      ["Steve does something brave", "steve", 4],
      ["Every one of them tells the truth", "mike", 8],
    ],
    thoughts: [],
  },
};
const ShowCtx = createContext<Show>(SHOWS.hp);
const useShow = () => useContext(ShowCtx);
const BOLD: Record<1 | 4 | 8, string> = { 1: "Likely", 4: "Bold", 8: "Wild" };

// ---------- small pieces ----------

const Phone = ({ children, h = 760, art, className = "" }: { children: ReactNode; h?: number; art?: { p: Pic; h: number; dim?: number }; className?: string }) => {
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
const Bar = ({ back = "Tonight", title, end }: { back?: string; title?: string; end?: ReactNode }) => {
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
const Book = ({ small = false }: { small?: boolean }) => (
  <span data-book className={`inline-flex flex-none items-center gap-1.5 rounded-[2px] bg-[#f4b860] font-bold text-[#201303] ${small ? "h-[20px] px-1.5 text-[11px]" : "h-[26px] px-2 text-[13px]"}`}>
    <BookOpen className={small ? "size-3" : "size-[15px]"} strokeWidth={2.5} aria-hidden />
    Book spoilers
  </span>
);
/** Yes and No, big enough for anybody: the one you're on is lifted, with a line along its top. */
const YesNo = ({ on, h = 44, wide = false }: { on: boolean | null; h?: number; wide?: boolean }) => (
  <span className={`flex gap-1.5 ${wide ? "w-full" : "flex-none"}`}>
    {[true, false].map((v) => (
      <span key={String(v)} className={`grid place-items-center rounded-[3px] text-row font-bold ${wide ? "flex-1" : "w-[52px]"} ${on === v ? "chosen" : `bg-secondary ${on === null ? "" : "text-muted-foreground"}`}`} style={{ height: h }}>
        {v ? "Yes" : "No"}
      </span>
    ))}
  </span>
);
/** What a guess pays: three steps, the one it's on lifted. */
const Pays = ({ n, reading = false }: { n: 1 | 4 | 8; reading?: boolean }) => (
  <div className="flex gap-1.5" aria-label={`Pays ${n}`}>
    {([1, 4, 8] as const).map((x) => (
      <span key={x} className={`flex h-[54px] items-center justify-between rounded-[3px] px-3 ${x === n && !reading ? "chosen flex-[1.55]" : "flex-1 bg-white/[.06] text-muted-foreground"}`}>
        <span className="text-body-small font-semibold">{BOLD[x]}</span>
        <b className={`type-num ${x === n && !reading ? "text-[30px]" : "text-[22px]"}`}>{x}</b>
      </span>
    ))}
  </div>
);
const Quote = ({ children, size = 27 }: { children: ReactNode; size?: number }) => (
  <p className="font-semibold leading-[1.16] tracking-[-.01em] [text-wrap:pretty]" style={{ fontSize: size }}>
    <span className="text-muted-foreground">I think </span>
    {children}
  </p>
);
const Foot = ({ children, note }: { children: ReactNode; note?: ReactNode }) => (
  <div className="absolute inset-x-0 bottom-0 border-t border-border bg-background px-4 pb-4 pt-3">
    {children}
    {note && <p className="mt-2 text-center type-small text-muted-foreground">{note}</p>}
  </div>
);
const Must = ({ children, end }: { children: ReactNode; end?: ReactNode }) => (
  <span className="flex h-[56px] w-full items-center gap-3 bg-chyron px-4 text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]">
    <b className="type-tab flex-1 text-left" style={{ fontSize: 22 }}>
      {children}
    </b>
    {end && <span className="text-row font-bold">{end}</span>}
    <ChevronRight className="mr-2 size-6" strokeWidth={2.75} aria-hidden />
  </span>
);

// ---------- starting one ----------

const WHENS: When[] = ["Before you watch", "While you watch", "After you’ve seen it", "All season"];
const Start = () => {
  const s = useShow();
  return (
    <Phone h={900} art={{ p: "back", h: 290, dim: 0.35 }}>
      <Bar back="Games" title="" end={<X className="size-5" aria-hidden />} />
      <div className="px-4 pt-12">
        <p className="type-kicker text-[13px]">
          {s.name} · {s.season}
        </p>
        <h1 className="type-title mt-1.5 text-[52px]">What’ll happen?</h1>
        <p className="mt-2.5 text-row font-semibold">Small games on one table. A minute an episode.</p>
      </div>
      <div className="mt-4 px-4">
        {WHENS.map((w) => (
          <div key={w}>
            <p className="pb-1.5 pt-3 text-body-small font-semibold text-muted-foreground">{w}</p>
            <div className="flex flex-col gap-1.5">
              {s.parts
                .filter((x) => x.when === w)
                .map((x) => (
                  <div key={x.name} className={`flex items-center gap-3 overflow-hidden rounded-[4px] ${x.on ? "bg-card" : "bg-card/50"}`}>
                    <Poster p={x.p} className={`h-[62px] w-[62px] flex-none ${x.on ? "" : "opacity-45 grayscale"}`} />
                    <span className={`min-w-0 flex-1 ${x.on ? "" : "text-muted-foreground"}`}>
                      <b className="type-section block text-[21px]">{x.name}</b>
                      <span className="mt-0.5 block type-small text-muted-foreground">{x.line}</span>
                    </span>
                    <span className={`mr-3 grid size-9 place-items-center rounded-[3px] ${x.on ? "chosen" : "outline-1 -outline-offset-1 outline-input"}`}>{x.on ? <Check className="size-5" strokeWidth={3} aria-hidden /> : <Plus className="size-5 text-muted-foreground" aria-hidden />}</span>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
      <div className="px-4 pb-4 pt-4">
        <Must end={`from Ep ${s.ep}`}>Start it</Must>
        {s.book && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="type-small text-muted-foreground">Asks about</span>
            <span className="flex items-center gap-2 text-row font-semibold">
              The show and the book <Book small />
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </span>
          </div>
        )}
      </div>
    </Phone>
  );
};
const BookAsk = () => (
  <Phone art={{ p: "back", h: 230, dim: 0.72 }}>
    <div className="absolute inset-x-0 bottom-0 rounded-t-[14px] bg-card px-4 pb-5 pt-2.5">
      <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-white/25" />
      <div className="mt-3 flex items-center justify-between">
        <h1 className="type-sheet-title">What can it ask about?</h1>
        <X className="size-5" aria-hidden />
      </div>
      {(
        [
          ["Only what’s been on screen", "Does Snape take points off Gryffindor?", "snape", false],
          ["The book too", "Does Peeves turn up?", "back", true],
        ] as [string, string, Pic, boolean][]
      ).map(([t, q, p, on]) => (
        <div key={t} className={`mt-3.5 overflow-hidden rounded-[4px] ${on ? "chosen" : "bg-secondary"}`}>
          <span className="relative isolate flex h-[104px] items-end px-3.5 pb-3">
            <Poster p={p} className="absolute inset-0 -z-10" zoom={1.05} />
            <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,10,16,.9),rgba(8,10,16,.2))]" />
            <b className="max-w-[240px] text-[19px] font-semibold leading-tight">{q}</b>
          </span>
          <span className="flex min-h-[56px] items-center justify-between gap-2 px-3.5 py-2">
            <b className="text-[17px]">{t}</b>
            {on && <Book />}
          </span>
        </div>
      ))}
      <p className="mt-3.5 text-body-small leading-snug text-muted-foreground">The label’s on the game wherever anybody sees it, and it asks before it shows them a question.</p>
      <Btn tone="must" wide className="mt-4">
        Done
      </Btn>
    </div>
  </Phone>
);
/** Somebody opens one that wears the label. */
const Door = () => (
  <Phone art={{ p: "back", h: 470, dim: 0.4 }}>
    <Bar back="Home" title="" />
    <div className="absolute inset-x-0 bottom-0 px-4 pb-6">
      <Book />
      <h1 className="type-title mt-3 text-[46px]">Have you read it?</h1>
      <p className="mt-3 max-w-[340px] text-[17px] leading-snug">Rose started this one with questions out of the book. They can give away what’s coming on the show.</p>
      <div className="mt-6 flex flex-col gap-2.5">
        <Btn tone="must" wide className="h-[56px]">
          I’ve read it, or I don’t mind
        </Btn>
        <Btn wide className="h-[56px]">
          Leave the book ones out for me
        </Btn>
      </div>
      <p className="mt-3 type-small text-muted-foreground">Left out, you play the rest, and those are never shown to you, answered or not.</p>
    </div>
  </Phone>
);

// ---------- I think… ----------

const ThinkHead = ({ line }: { line?: ReactNode }) => {
  const s = useShow();
  return (
    <div className="px-4 pt-6">
      <p className="type-kicker text-[13px]">
        Episode {s.ep} · {s.day}
      </p>
      <h1 className="type-title mt-1.5 text-[50px]">I think…</h1>
      {line && <p className="mt-2 text-row font-semibold">{line}</p>}
    </div>
  );
};
const Others = ({ n = 2 }: { n?: number }) => (
  <div className="flex items-center gap-2.5 px-4 pt-4">
    {(["rose", "mo"] as Who[]).slice(0, n).map((w) => (
      <Face key={w} who={w} size={30} />
    ))}
    <span className="text-body-small text-muted-foreground">
      <b className="font-semibold text-foreground">Rose and Mo’s are in.</b> They open once you’ve seen it
    </span>
  </div>
);
const ThinkEmpty = () => (
  <Phone art={{ p: "back", h: 330 }}>
    <Bar />
    <ThinkHead line="What happens next? Any words you like." />
    <div className="mx-4 mt-5 rounded-[6px] bg-card p-4 outline-2 -outline-offset-2 outline-foreground/70">
      <p className="text-[24px] font-semibold leading-tight text-muted-foreground">
        I think <span className="inline-block h-[26px] w-[2px] translate-y-1 bg-foreground" />
      </p>
      <p className="mt-10 type-small text-muted-foreground">The wilder it is, the more it pays</p>
    </div>
    <h2 className="type-section mt-7 px-4 text-[20px]">Or start from one</h2>
    <div className="mt-2.5 flex flex-col gap-2 px-4">
      {useShow().starters.map(([t, p, n]) => (
        <div key={t} className="flex min-h-[58px] items-center gap-3 overflow-hidden rounded-[4px] bg-card pr-3.5">
          <Poster p={p} className="h-[58px] w-[58px] flex-none" />
          <b className="min-w-0 flex-1 text-[16px] font-semibold leading-tight">{t}</b>
          <span className="flex-none text-right leading-none">
            <b className="type-num block text-[24px]">{n}</b>
            <span className="type-small text-muted-foreground">{BOLD[n]}</span>
          </span>
        </div>
      ))}
    </div>
    <Others />
  </Phone>
);
const ThinkPriced = () => (
  <Phone art={{ p: "neville", h: 420, dim: 0.55 }}>
    <Bar />
    <ThinkHead />
    <div className="mx-4 mt-6 rounded-[6px] bg-card/95 p-4">
      <Quote size={28}>{SHOWS.hp.thoughts[0].says}</Quote>
      <p className="mt-4 flex items-center gap-1.5 text-body-small font-semibold text-muted-foreground">
        <Pencil className="size-4" aria-hidden />
        Change the words, and what it pays changes
      </p>
    </div>
    <div className="px-4 pt-5">
      <h2 className="type-section mb-2.5 text-[20px]">If it happens</h2>
      <Pays n={4} />
      <p className="mt-3 flex items-center gap-2 text-body-small text-muted-foreground">
        <span className="type-num text-[18px] text-foreground">2</span> if only half of it does. Nothing lost if it doesn’t.
      </p>
    </div>
    <Others />
    <Foot>
      <Must>Lock it in</Must>
    </Foot>
  </Phone>
);
const ThinkAfter = () => {
  const SAY = { yes: "It happened", half: "Half of it", no: "It didn’t" } as const;
  return (
    <Phone h={860} art={{ p: "back", h: 300 }}>
      <Bar />
      <ThinkHead line="How Episode 3 went" />
      <div className="mt-5 flex flex-col gap-2.5 px-4">
        {SHOWS.hp.thoughts.map((t) => {
          const won = t.got === "yes" ? t.pays : t.got === "half" ? t.pays / 2 : 0;
          return (
            <div key={t.who} className="relative overflow-hidden rounded-[6px] bg-card">
              <span className={`relative isolate block px-4 pb-4 pt-3.5 ${t.got === "no" ? "text-white/70" : ""}`}>
                <Poster p={t.p} className={`absolute inset-y-0 right-0 -z-10 w-[150px] ${t.got === "no" ? "grayscale" : ""}`} zoom={1.05} style={{ maskImage: "linear-gradient(90deg, transparent, #000 85%)", opacity: t.got === "no" ? 0.35 : 0.75 }} />
                <span className="flex items-center gap-2">
                  <Face who={t.who} size={26} />
                  <b className="text-row font-semibold">{PEOPLE[t.who].name}</b>
                </span>
                <p className="mt-2.5 max-w-[262px] text-[20px] font-semibold leading-[1.18] [text-wrap:pretty]">{t.says}</p>
              </span>
              <span className="flex min-h-[62px] items-center gap-3 border-t border-border px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <b className={`block text-row font-bold ${t.got === "no" ? "text-muted-foreground" : "text-good"}`}>{SAY[t.got]}</b>
                  <span className="block type-small leading-snug text-muted-foreground">{t.why}</span>
                </span>
                <b className={`type-num text-[32px] ${won ? "" : "text-muted-foreground"}`}>{won ? `+${won}` : "0"}</b>
              </span>
            </div>
          );
        })}
      </div>
      <p className="px-4 pt-4 text-center text-body-small font-semibold text-muted-foreground underline underline-offset-[3px]">Something not right?</p>
    </Phone>
  );
};

// ---------- Will we see it? ----------

const Steps = ({ at, n = 5 }: { at: number; n?: number }) => (
  <span className="flex gap-1" aria-label={`${at + 1} of ${n}`}>
    {Array.from({ length: n }, (_, i) => (
      <i key={i} className={`h-[4px] flex-1 rounded-full ${i < at ? "bg-foreground" : i === at ? "bg-foreground/80" : "bg-foreground/25"}`} style={i === at ? { background: "linear-gradient(90deg,var(--foreground) 50%, color-mix(in oklab, var(--foreground) 25%, transparent) 50%)" } : undefined} />
    ))}
  </span>
);
/** One at a time: a picture, a question, two halves. */
const SeeCard = ({ i = 1, title = "Will we see it?", settle = false }: { i?: number; title?: string; settle?: boolean }) => {
  const s = useShow();
  const a = s.asks[i];
  return (
    <Phone className="flex flex-col">
      <div className="absolute inset-0 -z-10">
        <Poster p={a.p} className="absolute inset-x-0 top-0 h-[560px]" zoom={1.16} />
        <span className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,10,16,.72)_0%,rgba(8,10,16,.1)_24%,rgba(8,10,16,.2)_44%,var(--background)_74%)]" />
      </div>
      <div className="px-4 pt-3">
        <Steps at={i} />
        <div className="mt-3 flex items-center justify-between">
          <span className="text-row font-bold">
            {title} <span className="font-normal text-white/75">Ep {s.ep}</span>
          </span>
          <X className="size-6" aria-hidden />
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 px-4 pb-5">
        {a.book && <Book />}
        <h1 className="mt-3 text-[33px] font-bold leading-[1.06] tracking-[-.015em] [text-wrap:balance]">{settle ? a.q.replace("Does Snape take", "Did Snape take") : a.q}</h1>
        <div className="mt-6 flex gap-2">
          {["Yes", "No"].map((w) => (
            <span key={w} className="grid h-[92px] flex-1 place-items-center rounded-[4px] bg-white/[.13] text-[30px] font-extrabold backdrop-blur-sm">
              {w}
            </span>
          ))}
        </div>
        <div className="mt-3 flex h-11 items-center justify-between text-row font-semibold">
          {settle ? <span>Can’t remember</span> : <span className="text-white/75">Rose has done hers</span>}
          <span className="text-white/75">{i + 1} of 5</span>
        </div>
      </div>
    </Phone>
  );
};
const SeeList = () => (
  <Phone art={{ p: "back", h: 230 }}>
    <Bar />
    <div className="px-4 pt-6">
      <p className="type-kicker text-[13px]">
        Episode {useShow().ep} · {useShow().day}
      </p>
      <h1 className="type-title mt-1.5 text-[42px]">Will we see it?</h1>
    </div>
    <div className="mt-5 flex flex-col gap-2 px-4">
      {useShow().asks.map((a) => (
        <div key={a.q} className="flex min-h-[74px] items-center gap-3 overflow-hidden rounded-[4px] bg-card pr-3">
          <Poster p={a.p} className="w-[62px] flex-none self-stretch" />
          <b className="min-w-0 flex-1 py-2 text-[15.5px] font-semibold leading-[1.22] [text-wrap:pretty]">{a.q}</b>
          <YesNo on={a.said.you} />
        </div>
      ))}
    </div>
    <Foot note={`Yours to change till you watch Episode ${useShow().ep}`}>
      <span className="flex h-[52px] items-center justify-center gap-2 text-[17px] font-bold">
        <Check className="size-5 text-good" strokeWidth={3} aria-hidden />
        All five are in
      </span>
    </Foot>
  </Phone>
);
const SeeAfter = () => (
  <Phone h={800} art={{ p: "back", h: 230 }}>
    <Bar />
    <div className="flex items-end justify-between px-4 pt-6">
      <span>
        <p className="type-kicker text-[13px]">How Episode 3 went</p>
        <h1 className="type-title mt-1.5 text-[42px]">Will we see it?</h1>
      </span>
    </div>
    <div className="mt-4 flex gap-2 px-4">
      {(["you", "rose", "mo"] as Who[]).map((w) => {
        const n = SHOWS.hp.asks.filter((a) => a.said[w] === a.is).length;
        return (
          <span key={w} className="flex flex-1 items-center gap-2 rounded-[4px] bg-card px-2.5 py-2">
            <Face who={w} size={28} />
            <span className="leading-none">
              <b className="type-num text-[24px]">{n}</b>
              <span className="type-small text-muted-foreground"> of 5</span>
            </span>
          </span>
        );
      })}
    </div>
    <div className="mt-2.5 flex flex-col gap-2 px-4">
      {SHOWS.hp.asks.map((a) => (
        <div key={a.q} className="flex items-stretch gap-3 overflow-hidden rounded-[4px] bg-card pr-3">
          <Poster p={a.p} className="w-[62px] flex-none" />
          <span className="min-w-0 flex-1 py-2.5">
            <b className="block text-[15px] font-semibold leading-tight">{a.q}</b>
            <span className="mt-1 block type-small leading-snug text-muted-foreground">
              <b className="font-bold text-foreground">{a.is ? "Yes." : "No."}</b> {a.why}
            </span>
            <span className="mt-2 flex items-center gap-1.5">
              {(["you", "rose", "mo"] as Who[]).map((w) => (
                <span key={w} className="relative">
                  <Face who={w} size={26} dim={a.said[w] !== a.is} />
                  {a.said[w] === a.is && (
                    <span className="absolute -bottom-1 -right-1 grid size-[14px] place-items-center rounded-full bg-good text-background">
                      <Check className="size-2.5" strokeWidth={4} aria-hidden />
                    </span>
                  )}
                </span>
              ))}
            </span>
          </span>
        </div>
      ))}
    </div>
  </Phone>
);

// ---------- Season calls ----------

const SEASON: { q: string; pick: string; p: Pic; by: "ai" | "you all"; done?: { is: string; right: boolean } }[] = [
  { q: "Which house wins the cup?", pick: "Gryffindor", p: "ron", by: "ai" },
  { q: "Who’s in trouble the most?", pick: "Neville", p: "neville", by: "ai" },
  { q: "Who ends up your favorite?", pick: "Hagrid", p: "hagrid", by: "you all" },
  { q: "Who breaks a rule first?", pick: "Harry", p: "harry", by: "ai", done: { is: "Harry", right: true } },
  { q: "Best episode of them all?", pick: "Episode 7", p: "back", by: "you all" },
];
const Season = ({ later = false }: { later?: boolean }) => (
  <Phone h={800} art={{ p: "poster", h: 300, dim: 0.45 }}>
    <Bar />
    <div className="px-4 pt-10">
      <p className="type-kicker text-[13px]">Harry Potter · Season 1</p>
      <h1 className="type-title mt-1.5 text-[48px]">Season calls</h1>
      <p className="mt-2 text-row font-semibold">{later ? "One’s in. Four to go." : "Five big ones. The sooner, the more they pay."}</p>
    </div>
    <div className="mt-5 grid grid-cols-2 gap-2 px-4">
      {SEASON.map((s, i) => {
        const done = later && s.done;
        const open = !later && i > 2;
        return (
          <div key={s.q} className={`relative isolate flex h-[168px] flex-col justify-between overflow-hidden rounded-[4px] p-3 ${i === 0 ? "col-span-2 h-[150px]" : ""} ${open ? "bg-card" : "text-white"}`}>
            {!open && (
              <>
                <Poster p={s.p} className="absolute inset-0 -z-10" zoom={1} />
                <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(8,10,16,.78)_0%,rgba(8,10,16,.12)_42%,rgba(8,10,16,.86)_100%)]" />
              </>
            )}
            <b className="max-w-[230px] text-[16px] font-bold leading-[1.18] [text-wrap:balance]">{s.q}</b>
            {open ? (
              <span className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-[3px] bg-white/[.1]">
                  <Plus className="size-5" aria-hidden />
                </span>
                <b className="type-num text-[26px]">10</b>
              </span>
            ) : (
              <span className="flex items-end justify-between gap-2">
                <span className="min-w-0">
                  <b className="type-caption block truncate text-[23px]">{s.pick}</b>
                  {done && <span className="mt-1 block text-body-small font-bold text-good">Right</span>}
                </span>
                <b className={`type-num text-[26px] ${done ? "text-good" : ""}`}>{done ? "+10" : later && i === 1 ? "8" : "10"}</b>
              </span>
            )}
          </div>
        );
      })}
    </div>
  </Phone>
);

// ---------- Theories ----------

const PINNED: { who: Who; says: string; p: Pic; from: number; pays: number; got?: "yes" | "no" }[] = [
  { who: "mo", says: "The lab has done this before", p: "eleven", from: 2, pays: 9, got: "yes" },
  { who: "you", says: "The lights are somebody talking", p: "wall", from: 1, pays: 10 },
  { who: "rose", says: "Hopper’s been through this once already", p: "hopper", from: 3, pays: 8 },
  { who: "you", says: "Steve ends up on their side", p: "steve", from: 4, pays: 7 },
];
/** Pinned when you thought of it, and there till the show says. */
const Theories = () => (
  <Phone h={830} art={{ p: "wall", h: 280, dim: 0.35 }}>
    <Bar />
    <div className="px-4 pt-8">
      <p className="type-kicker text-[13px]">Stranger Things · Season 1</p>
      <h1 className="type-title mt-1.5 text-[52px]">Theories</h1>
      <p className="mt-2 text-row font-semibold">They stay up till the show says. Early pays most.</p>
    </div>
    <div className="mt-5 flex flex-col gap-2 px-4">
      {PINNED.map((t) => (
        <div key={t.says} className="relative isolate overflow-hidden rounded-[4px] bg-card">
          <Poster p={t.p} className="absolute inset-y-0 right-0 -z-10 w-[170px]" zoom={1} style={{ maskImage: "linear-gradient(90deg, transparent, #000 90%)", opacity: 0.55 }} />
          <span className="flex min-h-[104px] items-stretch gap-3 px-3.5 py-3">
            <Face who={t.who} size={32} />
            <span className="flex min-w-0 flex-1 flex-col justify-between">
              <b className="max-w-[220px] text-[18px] font-semibold leading-[1.18] [text-wrap:pretty]">{t.says}</b>
              <span className={`mt-2 block text-body-small ${t.got ? "font-bold text-good" : "text-white/75"}`}>{t.got ? "Right, in Episode 4" : `Pinned before Episode ${t.from}`}</span>
            </span>
            <b className={`type-num self-end text-[32px] ${t.got ? "text-good" : ""}`}>{t.got ? `+${t.pays}` : t.pays}</b>
          </span>
        </div>
      ))}
    </div>
    <Foot note="Pinned today, one pays 7">
      <Btn wide className="h-[54px]">
        <Pin className="size-5" aria-hidden />
        Pin a theory
      </Btn>
    </Foot>
  </Phone>
);

// ---------- Every time ----------

const HABITS: { t: string; p: Pic; pays: number; on: boolean; n: number }[] = [
  { t: "Dr. Cox uses a girl’s name", p: "cox", pays: 2, on: true, n: 3 },
  { t: "J.D. drifts off", p: "jd", pays: 1, on: true, n: 5 },
  { t: "The Janitor’s behind somebody", p: "janitor", pays: 3, on: true, n: 1 },
  { t: "Turk and J.D. do a bit", p: "turk", pays: 2, on: false, n: 0 },
  { t: "Kelso doesn’t care", p: "kelso", pays: 2, on: false, n: 0 },
  { t: "Elliot says too much", p: "elliot", pays: 2, on: false, n: 0 },
];
const EveryPick = () => (
  <Phone h={800} art={{ p: "back", h: 230 }}>
    <Bar />
    <div className="px-4 pt-6">
      <p className="type-kicker text-[13px]">Episode 6</p>
      <h1 className="type-title mt-1.5 text-[46px]">Every time</h1>
      <p className="mt-2 text-row font-semibold">Take three. Each pays you every time it happens.</p>
    </div>
    <div className="mt-5 grid grid-cols-2 gap-2 px-4">
      {HABITS.map((h) => (
        <div key={h.t} className={`relative isolate flex h-[164px] flex-col justify-between overflow-hidden rounded-[4px] p-3 text-white ${h.on ? "outline-2 -outline-offset-2 outline-foreground" : ""}`}>
          <Poster p={h.p} className={`absolute inset-0 -z-10 ${h.on ? "" : "opacity-55"}`} zoom={1} />
          <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(8,10,16,.05)_20%,rgba(8,10,16,.9)_100%)]" />
          <span className="flex justify-end">{h.on && <span className="grid size-7 place-items-center rounded-[3px] bg-foreground text-background"><Check className="size-[18px]" strokeWidth={3.5} aria-hidden /></span>}</span>
          <span className="flex items-end justify-between gap-2">
            <b className="text-[16px] font-bold leading-[1.15] [text-wrap:balance]">{h.t}</b>
            <b className="type-num flex-none text-[28px]">{h.pays}</b>
          </span>
        </div>
      ))}
    </div>
    <Foot>
      <Must end="Ep 6">Watch along</Must>
    </Foot>
  </Phone>
);
const EveryLive = () => (
  <Phone className="flex flex-col" art={{ p: "back", h: 150, dim: 0.62 }}>
    <Bar back="Leave" end={<span className="type-num text-[22px]">12:40</span>} />
    <div className="flex flex-col gap-3.5 px-4 pt-6">
      {(
        [
          ["rose", "he did the mop thing AGAIN"],
          ["mo", "Betsy. he called him Betsy"],
          ["you", "that’s three already"],
        ] as [Who, string][]
      ).map(([w, t]) => (
        <span key={t} className={`flex items-center gap-2.5 ${w === "you" ? "flex-row-reverse" : ""}`}>
          <Face who={w} size={30} />
          <span className={`rounded-[10px] px-3 py-2 text-[15px] ${w === "you" ? "bg-white/[.14]" : "bg-card"}`}>{t}</span>
        </span>
      ))}
      <span className="flex items-center justify-center gap-2 text-body-small text-muted-foreground">
        <Face who="rose" size={20} /> tapped <b className="font-semibold text-foreground">The Janitor’s behind somebody</b>
      </span>
    </div>
    <div className="absolute inset-x-0 bottom-0 border-t border-border bg-background px-4 pb-4 pt-3">
      <div className="mb-2.5 flex items-baseline justify-between">
        <h2 className="type-section text-[20px]">Tap it when it happens</h2>
        <span className="text-body-small text-muted-foreground">
          <b className="type-num text-[20px] text-foreground">14</b> to you
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {HABITS.filter((h) => h.on).map((h, i) => (
          <span key={h.t} className={`relative isolate flex h-[150px] flex-col justify-between overflow-hidden rounded-[4px] p-2.5 text-white ${i === 0 ? "outline-2 -outline-offset-2 outline-good" : ""}`}>
            <Poster p={h.p} className="absolute inset-0 -z-10" zoom={1} />
            <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(8,10,16,.15)_20%,rgba(8,10,16,.92)_100%)]" />
            <span className="flex items-start justify-between">
              <b className="type-num text-[38px] [text-shadow:0_2px_10px_#000]">{h.n}</b>
              {i === 0 && <b className="type-num rounded-[2px] bg-good px-1 text-[17px] leading-[1.3] text-background">+2</b>}
            </span>
            <b className="text-[13.5px] font-bold leading-[1.15]">{h.t}</b>
          </span>
        ))}
      </div>
      <span className="mt-3 flex h-[46px] items-center gap-2 rounded-[3px] bg-card px-3.5 text-row text-muted-foreground">
        <span className="flex-1">Say something</span>
        <Send className="size-5" aria-hidden />
      </span>
    </div>
  </Phone>
);

// ---------- The awards ----------

const AWARDS: { t: string; by: Record<Who, Pic> }[] = [
  { t: "Hero of the episode", by: { you: "dustin", rose: "dustin", mo: "eleven" } },
  { t: "Worst idea", by: { you: "hopper", rose: "hopper", mo: "hopper" } },
  { t: "Best line", by: { you: "steve", rose: "joyce", mo: "steve" } },
];
const NAME: Record<string, string> = { dustin: "Dustin", eleven: "Eleven", hopper: "Hopper", steve: "Steve", joyce: "Joyce", nancy: "Nancy", mike: "Mike", lucas: "Lucas" };
const Awards = () => (
  <Phone h={800} art={{ p: "back", h: 230 }}>
    <Bar />
    <div className="px-4 pt-6">
      <p className="type-kicker text-[13px]">You’ve seen Episode 4</p>
      <h1 className="type-title mt-1.5 text-[46px]">The awards</h1>
      <p className="mt-2 text-row font-semibold">Say the same as somebody and you both score.</p>
    </div>
    <div className="mt-4 flex flex-col gap-4">
      {AWARDS.map((a, k) => (
        <div key={a.t}>
          <h2 className="type-section px-4 text-[20px]">{a.t}</h2>
          <div className="flex gap-2 overflow-hidden pb-1 pl-4 pt-2.5">
            {[a.by.you, ...["dustin", "eleven", "hopper", "steve", "joyce", "nancy", "mike"].filter((x) => x !== a.by.you)].slice(0, 6).map((p, i) => {
              const on = i === 0 && k < 2;
              return (
                <span key={p} className="w-[76px] flex-none">
                  <Poster p={p} className={`h-[84px] w-full rounded-[3px] ${on ? "outline-2 outline-offset-2 outline-foreground" : k < 2 ? "opacity-60" : ""}`} zoom={1.05} />
                  <span className={`mt-1.5 block truncate text-center text-body-small ${on ? "font-bold" : "text-muted-foreground"}`}>{NAME[p]}</span>
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
    <Foot note="Nothing to look up: the answers are yours">
      <span className="flex h-[54px] items-center justify-center rounded-[3px] bg-secondary text-row font-bold text-muted-foreground">One more to pick</span>
    </Foot>
  </Phone>
);
const AwardsAfter = () => (
  <Phone h={760} art={{ p: "back", h: 230 }}>
    <Bar />
    <div className="px-4 pt-6">
      <p className="type-kicker text-[13px]">Episode 4</p>
      <h1 className="type-title mt-1.5 text-[46px]">The awards</h1>
    </div>
    <div className="mt-5 flex flex-col gap-2 px-4">
      {AWARDS.map((a) => {
        const said = (["you", "rose", "mo"] as Who[]).reduce((m, w) => m.set(a.by[w], [...(m.get(a.by[w]) ?? []), w]), new Map<Pic, Who[]>());
        const all = [...said].sort((x, y) => y[1].length - x[1].length);
        const got = all[0][1].length > 1 ? all[0][1].length * 2 - 2 : 0;
        return (
          <div key={a.t} className="relative isolate flex min-h-[132px] flex-col justify-between overflow-hidden rounded-[4px] bg-card p-3.5 text-white">
            <Poster p={all[0][0]} className="absolute inset-y-0 right-0 -z-10 w-[230px]" zoom={1} style={{ maskImage: "linear-gradient(90deg, transparent, #000 75%)" }} />
            <span>
              <span className="block text-body-small font-semibold text-white/80">{a.t}</span>
              <b className="type-caption mt-1 block text-[34px]">{NAME[all[0][0]]}</b>
            </span>
            <span className="flex items-center gap-1.5">
              {all[0][1].map((w) => (
                <Face key={w} who={w} size={30} />
              ))}
              {got > 0 && <b className="type-num ml-1.5 text-[24px] text-good">+{got}</b>}
              {all.slice(1).map(([p, ws]) => (
                <span key={p} className="ml-auto flex items-center gap-1.5 rounded-[3px] bg-black/55 px-2 py-1 text-body-small">
                  {ws.map((w) => (
                    <Face key={w} who={w} size={20} />
                  ))}
                  {NAME[p]}
                </span>
              ))}
            </span>
          </div>
        );
      })}
    </div>
    <p className="px-4 pt-4 text-center text-body-small text-muted-foreground">All season: Hopper’s had the worst idea four times</p>
  </Phone>
);

// ---------- one table ----------

const TABLE: { who: Who; see: number; think: number; season: number }[] = [
  { who: "you", see: 11, think: 6, season: 10 },
  { who: "mo", see: 8, think: 12, season: 0 },
  { who: "rose", see: 12, think: 3, season: 0 },
];
const Table = () => (
  <Phone art={{ p: "back", h: 280, dim: 0.4 }}>
    <Bar back="Games" />
    <div className="px-4 pt-12">
      <Book small />
      <h1 className="type-title mt-2.5 text-[50px]">What’ll happen?</h1>
    </div>
    <div className="mt-6 px-4">
      <div className="flex items-center gap-2 pb-1.5 text-detail text-muted-foreground">
        <span className="flex-1">After Episode 3</span>
        {["Yes/no", "I think", "Season"].map((x) => (
          <span key={x} className="w-[46px] whitespace-nowrap text-right leading-tight">
            {x}
          </span>
        ))}
        <span className="w-[40px]" />
      </div>
      {TABLE.map((r, i) => (
        <div key={r.who} className={`flex h-[66px] items-center gap-2 border-t border-border ${r.who === "you" ? "font-bold" : ""}`}>
          <b className="type-num w-4 text-[22px] text-muted-foreground">{i + 1}</b>
          <Face who={r.who} size={38} ring={r.who === "you"} />
          <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{PEOPLE[r.who].name}</span>
          {[r.see, r.think, r.season].map((n, k) => (
            <span key={k} className="type-num w-[46px] text-right text-[18px] text-muted-foreground">
              {n}
            </span>
          ))}
          <b className="type-num w-[40px] text-right text-[30px]">{r.see + r.think + r.season}</b>
        </div>
      ))}
    </div>
    <div className="mt-6 px-4">
      <h2 className="type-section mb-3">For Episode 4</h2>
      <Must end="1 minute">Five to answer</Must>
      <span className="mt-2 flex h-[56px] items-center gap-3 rounded-[4px] bg-card px-4 text-[16px] font-semibold">
        <Pencil className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1">I think…</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </span>
    </div>
  </Phone>
);

// ---------- the answers ----------

const AnswerRow = ({ p, q, on, why, open = false, by }: { p: Pic; q: string; on: string; why: string; open?: boolean; by?: string }) => (
  <div className={`overflow-hidden rounded-[4px] bg-card ${open ? "outline-1 -outline-offset-1 outline-foreground/40" : ""}`}>
    <div className="flex min-h-[70px] items-center gap-3 pr-3">
      <Poster p={p} className="w-[62px] flex-none self-stretch" />
      <span className="min-w-0 flex-1 py-2.5">
        <b className="block text-[15.5px] font-semibold leading-tight [text-wrap:pretty]">{q}</b>
        <span className="mt-1 block type-small leading-snug text-muted-foreground">{by ?? why}</span>
      </span>
      <b className={`text-[19px] font-extrabold ${on === "No" || on === "Didn’t" ? "text-muted-foreground" : ""}`}>{on}</b>
    </div>
    {open && (
      <div className="border-t border-border p-3">
        <YesNo on={on === "Yes"} wide h={54} />
        <div className="mt-2.5 flex items-center justify-between text-body-small">
          <span className="text-muted-foreground">Everybody’s points follow</span>
          <span className="flex items-center gap-1.5 font-bold">
            <RotateCcw className="size-4" aria-hidden />
            Undo
          </span>
        </div>
      </div>
    )}
  </div>
);
/** One our AI couldn't be sure of: whoever's seen it says. */
const Unsure = ({ p, q }: { p: Pic; q: string }) => (
  <div className="overflow-hidden rounded-[4px] bg-card outline-2 -outline-offset-2 outline-foreground/70">
    <div className="flex min-h-[70px] items-center gap-3 pr-3">
      <Poster p={p} className="w-[62px] flex-none self-stretch" />
      <span className="min-w-0 flex-1 py-2.5">
        <b className="block text-[15.5px] font-semibold leading-tight">{q}</b>
        <span className="mt-1 block type-small leading-snug text-muted-foreground">We couldn’t find out. Did you see it?</span>
      </span>
    </div>
    <div className="px-3 pb-3">
      <YesNo on={null} wide h={56} />
    </div>
  </div>
);
const Answers = ({ fixed = false }: { fixed?: boolean }) => (
  <Phone h={940} art={{ p: "back", h: 220 }}>
    <Bar />
    <div className="px-4 pt-6">
      <p className="type-kicker text-[13px]">Episode 3</p>
      <h1 className="type-title mt-1.5 text-[44px]">Did it happen?</h1>
      <p className="mt-2 text-row font-semibold">{fixed ? "All answered. Tap one that’s wrong." : "One’s left for you. Tap any that’s wrong."}</p>
    </div>
    <div className="mt-5 flex flex-col gap-2 px-4">
      {!fixed && <Unsure p="hagrid" q="Did Hagrid say too much?" />}
      {SHOWS.hp.asks.filter((_, i) => fixed || i < 4).map((a, i) => (
        <AnswerRow key={a.q} p={a.p} q={a.q.replace(/^Does (.*) (get|take|turn|say)\b/, (_, w, v) => `Did ${w} ${v}`)} on={(fixed && i === 3 ? !a.is : a.is) ? "Yes" : "No"} why={a.why} open={fixed && i === 3} by={fixed && i === 3 ? "You changed it, just now" : undefined} />
      ))}
    </div>
    <h2 className="type-section mt-6 px-4 text-[20px]">I think…</h2>
    <div className="mt-2.5 flex flex-col gap-2 px-4">
      {SHOWS.hp.thoughts.map((t) => (
        <AnswerRow key={t.who} p={t.p} q={`${PEOPLE[t.who].name}: ${t.says}`} on={{ yes: "Yes", half: "Half", no: "No" }[t.got]} why={t.why} />
      ))}
    </div>
  </Phone>
);
const Gpt = () => (
  <Phone art={{ p: "back", h: 230, dim: 0.72 }}>
    <div className="absolute inset-x-0 bottom-0 rounded-t-[14px] bg-card px-4 pb-5 pt-2.5">
      <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-white/25" />
      <div className="mt-3 flex items-center justify-between">
        <h1 className="type-sheet-title">Let ChatGPT answer them</h1>
        <X className="size-5" aria-hidden />
      </div>
      {(
        [
          ["1", "Open it", "All eight questions are already in there. Just send."],
          ["2", "Tap the link it gives you", "That’s it. It brings the answers back here."],
        ] as const
      ).map(([n, t, l]) => (
        <div key={n} className="mt-5 flex gap-3.5">
          <b className="type-num grid size-10 flex-none place-items-center rounded-[3px] bg-white/[.1] text-[22px]">{n}</b>
          <span className="min-w-0 flex-1">
            <b className="block text-[18px] leading-tight">{t}</b>
            <span className="mt-1 block text-body-small leading-snug text-muted-foreground">{l}</span>
            {n === "2" && (
              <span className="mt-3 block rounded-[12px] rounded-tl-[3px] bg-[#2b2f3a] p-3.5 text-[14px] leading-snug">
                Here are your answers for Episode 3.
                <span className="mt-2 flex items-center gap-2 font-semibold text-[#8ab8ff] underline underline-offset-[3px]">
                  <ExternalLink className="size-4 flex-none" aria-hidden />
                  Send them to Game Your Show
                </span>
              </span>
            )}
          </span>
        </div>
      ))}
      <Btn tone="must" wide className="mt-6 h-[56px]">
        Open ChatGPT
      </Btn>
      <p className="mt-3 text-center text-body-small font-semibold text-muted-foreground underline underline-offset-[3px]">I’ll tap yes or no myself</p>
    </div>
  </Phone>
);

// ---------- where it shows ----------

const GameCard = () => (
  <Phone h={620} art={{ p: "back", h: 150 }}>
    <Bar back="Home" />
    <h2 className="type-section px-4 pt-7">How we’re doing</h2>
    <div className="mx-4 mt-3 overflow-hidden rounded-[4px] bg-card">
      <span className="relative isolate block h-[118px]">
        <span className="absolute inset-0 -z-10 grid grid-cols-3">
          <Poster p="snape" className="h-full" zoom={1} />
          <Poster p="harry" className="h-full" zoom={1} />
          <Poster p="neville" className="h-full" zoom={1} />
        </span>
        <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(8,10,16,.1)_30%,var(--card)_100%)]" />
        <span className="absolute left-3 top-3">
          <Book />
        </span>
      </span>
      <span className="flex items-end justify-between px-3.5">
        <span>
          <b className="type-section block">What’ll happen?</b>
          <span className="mt-1 block text-body-small text-muted-foreground">27 points · 7 ahead of Mo</span>
        </span>
        <b className="type-num text-[34px]">1st</b>
      </span>
      <span className="relative mx-3.5 mt-5 block h-[34px]">
        <i className="absolute inset-x-0 top-1/2 h-[2px] bg-white/15" />
        {(
          [
            ["rose", 6],
            ["mo", 34],
            ["you", 86],
          ] as [Who, number][]
        ).map(([w, x]) => (
          <span key={w} className="absolute top-0" style={{ left: `${x}%` }}>
            <Face who={w} size={34} ring={w === "you"} />
          </span>
        ))}
      </span>
      <span className="mt-4 block">
        <Must end="before Sunday">Five to answer</Must>
      </span>
    </div>
    <div className="mt-6 flex items-center justify-between px-4">
      <h2 className="type-section">What’s on</h2>
      <span className="flex h-11 items-center gap-2 rounded-[3px] bg-card px-3.5 text-row font-bold outline-1 -outline-offset-1 outline-input">
        <Plus className="size-[18px]" aria-hidden />
        Start a game
      </span>
    </div>
  </Phone>
);
const Surprise = () => (
  <Phone h={720} art={{ p: "back", h: 330, dim: 0.35 }}>
    <div className="flex items-center justify-between px-4 pt-4">
      <b className="flex items-center gap-1 text-row">
        On Scrubs 3 <ChevronRight className="size-4" aria-hidden />
      </b>
      <span className="flex h-11 items-center gap-2 rounded-[3px] bg-[rgba(11,14,21,.7)] px-3.5 text-row font-bold outline-1 -outline-offset-1 outline-input">
        <Shuffle className="size-[18px]" aria-hidden />
        Surprise me
      </span>
    </div>
    <div className="px-4 pt-14">
      <h1 className="type-title text-[72px]">Every time</h1>
      <p className="mt-3 text-row font-semibold">Pick three things it always does. Each pays you every time it happens.</p>
      <p className="mt-4 text-row font-bold">
        If you three had played <span className="font-semibold text-white/75">· made up</span>
      </p>
    </div>
    <div className="mx-4 mt-2 rounded-[4px] bg-card p-3.5">
      <span className="flex items-baseline justify-between">
        <b className="type-section text-[21px]">Episode 5</b>
        <b className="type-num text-[22px]">1st</b>
      </span>
      {(
        [
          ["you", "J.D. drifts off", 6, 6],
          ["rose", "The Janitor’s behind somebody", 1, 3],
          ["mo", "Kelso doesn’t care", 1, 2],
        ] as [Who, string, number, number][]
      ).map(([w, t, n, got]) => (
        <span key={w} className="mt-3 flex items-center gap-3">
          <Face who={w} size={30} />
          <span className="min-w-0 flex-1 text-[15.5px] font-semibold leading-tight">
            {t} <span className="font-normal text-muted-foreground">×{n}</span>
          </span>
          <b className="type-num text-[22px] text-good">+{got}</b>
        </span>
      ))}
    </div>
    <div className="px-4 pt-5">
      <Must end="from Ep 6">Play it for real</Must>
    </div>
  </Phone>
);

const FRAMES: Record<string, () => ReactNode> = {
  start: () => <Start />,
  book: () => <BookAsk />,
  door: () => <Door />,
  "think-empty": () => <ThinkEmpty />,
  "think-priced": () => <ThinkPriced />,
  "think-after": () => <ThinkAfter />,
  "see-card": () => <SeeCard />,
  "see-list": () => <SeeList />,
  "see-after": () => <SeeAfter />,
  season: () => <Season />,
  "every-pick": () => <EveryPick />,
  "every-live": () => <EveryLive />,
  awards: () => <Awards />,
  "awards-after": () => <AwardsAfter />,
  theories: () => <Theories />,
  table: () => <Table />,
  answers: () => <Answers />,
  "answers-fixed": () => <Answers fixed />,
  "answers-hand": () => <SeeCard title="Did it happen?" settle />,
  gpt: () => <Gpt />,
  card: () => <GameCard />,
  surprise: () => <Surprise />,
};
const Draw = ({ f }: { f: () => ReactNode }) => <>{f()}</>;
export function Lab({ q }: { q: Record<string, string> }) {
  return <ShowCtx.Provider value={SHOWS[q.show] ?? SHOWS.hp}><Draw f={FRAMES[q.f] ?? FRAMES.start} /></ShowCtx.Provider>;
}
