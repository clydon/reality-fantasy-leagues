"use client";

// The night: where everybody stands, one tap to say who won, and the moment you see it. Nobody's told anything here but by a tap of their own.
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronRight, Undo2 } from "lucide-react";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { BusyBits, useAction } from "../../ui/busy";
import { useApp } from "./app";
import { Art, LineUp } from "./award";
import { useOwners } from "./films/award";
import { before as beforeThem, filmsIn, ownersFor } from "./films/films";
import { calledIt, hasIn, isUpset, listed, nomineeOf, ord, paidTo, winnersOf, type Award, type Ballot, type Friend, type Nominee } from "./model";
import { Face, Faces, FitLine, Lettering, Press, Small, Thumb, Top } from "./parts";

/** Where everybody stands: each of them on a column as tall as what they've got. One that's just grown says by how much. */
export function Places({ people, was, h = 124, most, ink }: { people: Friend[]; was?: Record<string, number>; h?: number; most: number; /** how much of each was our guesses, and not theirs: the foot of it, in the guesses' own ink */ ink?: (f: Friend) => number }) {
  const box = useRef<HTMLDivElement>(null), at = useRef<Record<string, number>>({});
  const many = people.length > 6, key = people.map((p) => p.id).join();
  // Somebody who's gone past somebody else slides there.
  useLayoutEffect(() => {
    for (const el of box.current?.querySelectorAll<HTMLElement>("[data-who]") ?? []) {
      const id = el.dataset.who!, x = el.offsetLeft, old = at.current[id];
      if (old !== undefined && old !== x) el.animate([{ transform: `translateX(${old - x}px)` }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.16,1,.3,1)" });
      at.current[id] = x;
    }
  }, [key]);
  const tall = (n: number) => 35 + (h - 35) * (n / Math.max(most, 1));
  return (
    <div ref={box} data-places className={`flex items-end gap-1.5 px-4 pt-1 ${many ? "bal-swipe overflow-x-auto" : ""}`}>
      {people.map((f) => {
        const before = was?.[f.id] ?? f.points, up = f.points - before, now = tall(f.points), ours = ink?.(f) ?? 0;
        return (
          <div key={f.id} data-who={f.id} className={`relative text-center ${many ? "w-[58px] flex-none" : "min-w-0 flex-1"}`}>
            <div className="relative flex flex-col items-center justify-end" style={{ height: h + 46 }}>
              <div className={up ? "bal-ride" : ""} style={{ "--up": `${now - tall(before)}px` } as CSSProperties}><Face f={f} size={many ? 36 : 40} className="relative z-10 translate-y-[4px]" /></div>
              <div className="relative w-full overflow-hidden" style={{ height: now }}>
                <i aria-hidden className={`absolute inset-0 block ${f.you ? "bg-[#37445f] shadow-[inset_0_3px_0_var(--foreground)]" : "bg-[#222a3b] shadow-[inset_0_3px_0_#46536e]"} ${up ? "bal-riser" : ""}`} style={{ "--up": `${now - tall(before)}px` } as CSSProperties}>{!!up && <b className="absolute inset-x-0 top-0 block bg-good" style={{ height: now - tall(before) }} />}</i>
                {!!ours && <i aria-hidden data-guessed={ours} className="bal-ink absolute inset-x-0 bottom-0 block" style={{ height: now * (ours / f.points) }} />}
                <b className={`type-num absolute inset-x-0 bottom-1.5 text-num-lead ${f.points ? "" : "text-muted-foreground"}`}>{f.points}</b>
              </div>
            </div>
            <span className={`type-small mt-1.5 block truncate font-semibold ${f.you ? "" : "text-[#c9d1e0]"}`}>{f.name}</span>
            <span className={`type-small block font-bold ${up ? "text-good" : "text-muted-foreground"}`}>{up ? `+${up}` : f.place ? ord(f.place) : ""}</span>
          </div>
        );
      })}
    </div>
  );
}
export const mostOf = (people: Friend[], least = 12) => Math.max(least, ...people.map((p) => p.points));
/** You for yourself, and everybody else by name. */
export const named = (who: Friend[]) => listed(who.map((f) => (f.you ? "You" : f.name)));

/** Who won: the same card you picked on, and one tap. */
export function Tell({ a }: { a: Award }) {
  const { b, up, instead, night, homeName } = useApp(), owners = useOwners();
  const [tie, setTie] = useState<string[] | null>(null), { state, id, run } = useAction();
  const say = (keys: string[]) => run(async () => {
    await night.won(a.key, keys);
    fresh.add(a.key);
    instead("winner", a.key);
  });
  const tap = (n: Nominee) => {
    if (!tie) return void say([n.key]);
    const now = tie.includes(n.key) ? tie.filter((k) => k !== n.key) : [...tie, n.key];
    setTie(now);
    if (now.length === 2) void say(now);
  };
  const tag = "type-caption text-body-small bg-foreground py-[4px] pl-2 pr-3 text-background [clip-path:polygon(0_0,100%_0,calc(100%_-_6px)_100%,0_100%)]";
  return (
    <main data-at="tell" aria-busy={state !== "idle"} className="bal-page relative mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background">
      <BusyBits state={state} id={id} />
      <Top back={homeName} onBack={() => up("your-ballot")} />
      <div className="flex-none px-4 pb-3"><h1 className="type-title">{tie ? "Which two?" : "Who won?"}</h1><p className="type-body mt-1.5 font-semibold">{a.called}</p></div>
      <div className="min-h-0 flex-1"><LineUp a={a} pays={false} onTap={tap} top={(n, at) => b.page.films && !tie?.includes(n.key) ? owners(n, at) : <span className={`absolute z-10 ${at === "band" ? "right-3 top-1/2 -translate-y-1/2" : "left-2.5 top-2.5"}`}>{tie?.includes(n.key) ? <b className={`${tag} !bg-good !text-good-foreground`}>Won</b> : a.pick === n.key ? <b className={tag}>Your pick</b> : null}</span>} /></div>
      <div className="flex min-h-[60px] flex-none items-center justify-between gap-2 pb-[env(safe-area-inset-bottom,0px)] pl-4 pr-1.5">
        <p className="type-small text-balance text-muted-foreground">{b.page.guest ? "Only you see this." : b.page.people.length > 1 ? "Everybody else sees it covered till they tap it." : "You can take it back after."}</p>
        <Press tone="plain" className="flex-none !px-2.5 text-[#c9d1e0]" onClick={() => setTie(tie ? null : [])}>{tie ? "Just one" : "It was a tie"}</Press>
      </div>
    </main>
  );
}

/** Uncovered with this tap, so its picture opens and everybody's column grows: looked at again, it's simply there. */
export const fresh = new Set<string>();

/** One that's in, covered till it's tapped. */
export function IsIn({ a, more, onClick }: { a: Award; more: number; onClick: () => void }) {
  return (
    <button type="button" data-is-in={a.key} onClick={onClick} className="nd-press flex min-h-[52px] w-full items-stretch overflow-hidden rounded-[3px] bg-[#2f3a52] text-left">
      <span className="held-hatch grid w-[54px] flex-none place-items-center"><b className="type-section">?</b></span>
      <span className="flex min-w-0 flex-1 flex-col justify-center py-1.5 pl-3"><b className="type-row truncate leading-[1.15]">{a.short} is in{more ? `, and ${more} more` : ""}</b><span className="type-small leading-[1.2] text-[#c9d1e0]">Tap to see who won</span></span>
      <ChevronRight className="mr-3 size-5 flex-none self-center" aria-hidden />
    </button>
  );
}

/** What each of them had before this one. */
const before = (b: Ballot, a: Award) => Object.fromEntries(b.page.people.map((p) => [p.id, p.points - paidTo(b, a, p)]));
const Slant = ({ children, big }: { children: string; big?: boolean }) => <b className={`${big ? "type-title" : "type-caption"} bal-stamp block bg-foreground py-[7px] pl-2.5 pr-5 text-background [clip-path:polygon(0_0,100%_0,calc(100%_-_9px)_100%,0_100%)]`}><FitLine sizes={[26]}>{children}</FitLine></b>;

/** The moment: who won, were you right, and where that leaves everybody. */
export function Winner({ a }: { a: Award }) {
  const { b, go, up, instead, night, open, homeName } = useApp(), { page } = b, x = filmsIn(b);
  const [isNew] = useState(() => fresh.delete(a.key));
  const [ask, setAsk] = useState(false);
  const won = a.won!, w = winnersOf(a), me = b.you;
  const mine = me?.playing ? hasIn(b, a, me) : null, had = nomineeOf(a, mine?.key), right = !!won.right, left = !!mine?.left;
  const people = page.people.filter((p) => p.playing);
  const next = b.awards.find((x) => x.covered && x.key !== a.key);
  const n = w.find((x) => x.key === had?.key) ?? w[0];
  // Who was expected, said only now. Nobody at 40 in 100: nobody was, and nothing's said. Whoever picked an upset for themselves has the moment.
  // (Played with films it was said from the start: whose it is, is what there is to say.)
  const fav = x ? undefined : nomineeOf(a, won.favorite), upset = !!fav && isUpset(a), calm = !!fav && !upset;
  const called = calledIt(b, a), yours = right && !left, expected = upset && !!had && fav.key === had.key;
  const say = !had ? (me?.playing ? "You didn’t have one" : "") : `${left ? "We guessed" : "You had"} ${had.name}${expected ? ", the favorite" : ""}`;
  const theirs = (k: Nominee) => (k.kind === "person" && x && k.films?.length ? `${called[0].name} has ${x.by.get(k.films[0])?.n.name ?? k.for}` : `It’s ${called[0].name}’s`);
  // One of theirs, given out before they came into it: nobody's told it was nobody's.
  const late = !!x && !!me && !right && beforeThem(x, a, me) && w.some((k) => ownersFor(b, x, k).some((p) => p.you));
  const canUndo = won.ours || won.mine, canSay = !canUndo && !won.final;
  const undo = async () => {
    if (canUndo) await night.won(a.key, []);
    instead("tell", a.key);
  };
  const lettered = n.kind === "work" && !!n.lettering;
  const was = isNew ? before(b, a) : undefined;
  return (
    <main data-at="winner" data-award={a.key} className={`bal-page relative mx-auto flex max-w-[480px] flex-col overflow-hidden bg-background ${isNew ? "" : "bal-still"}`}>
      <div className="absolute inset-x-0 top-0 h-[74%] overflow-hidden">
        <div className="bal-open absolute inset-0">{w.length > 1 ? w.slice(0, 2).map((x, i) => <span key={x.key} className={`absolute inset-y-0 block w-[55%] overflow-hidden ${i ? "right-0 [clip-path:polygon(40px_0,100%_0,100%_100%,0_100%)]" : "left-0 [clip-path:polygon(0_0,100%_0,calc(100%_-_40px)_100%,0_100%)]"}`}>{x.kind === "person" ? <Thumb n={x} size="w342" named={false} className="absolute inset-0" /> : <Art n={x} named={false} />}</span>) : <Art n={n} named={false} />}</div>
        <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,9,14,.66),transparent_22%,transparent_38%,rgba(6,9,14,.75)_66%,var(--background)_94%)]" />
      </div>
      <div className="relative z-10 flex min-h-[58px] flex-none items-center justify-between gap-2 pl-4 pr-2">
        <h2 className="type-bar-title min-w-0 flex-1"><FitLine two sizes={[20, 19, 18, 17]} least={15} leading={1}>{a.called}</FitLine></h2>
        {(canUndo || canSay) && <Btn small className="flex-none !bg-transparent" action={undo}><Undo2 className="size-[18px]" aria-hidden />That&rsquo;s wrong</Btn>}
      </div>
      <div className="relative z-10 mt-auto px-4">
        {(w.length > 1 || fav) && <span className="bal-name mb-2.5 flex items-center gap-3">{upset && <span data-upset><Slant big>An upset</Slant></span>}{w.length > 1 && <span className="type-caption text-row">Two winners</span>}{calm && <span data-favorite className="type-sub font-semibold text-[#f3f6fb] [text-shadow:0_0_2px_rgba(6,9,14,.7),0_1px_10px_rgba(6,9,14,.95)]">The favorite</span>}</span>}
        <div className="bal-name">{w.length > 1 ? <h1 className="type-title"><FitLine two="first" sizes={[38, 34, 30]} least={24} leading={0.92}>{listed(w.map((x) => x.name))}</FitLine></h1> : lettered ? <h1><Lettering n={n} w={320} h={104} left /></h1> : <h1 className="type-title"><FitLine two lines={3} leading={0.86} sizes={[68, 62, 56, 51, 47, 44]} least={28}>{n.name}</FitLine></h1>}</div>
        {w.length === 1 && n.kind === "person" && n.for && <p className="bal-name type-body mt-2">{n.as ? <>{n.as} in <b className="font-bold">{n.for}</b></> : <>For <b className="font-bold">{n.for}</b></>}</p>}
        {x && right ? (
          <div data-verdict="right" className="bal-verdict mt-3.5 inline-flex h-[46px] items-center gap-3 bg-good pl-3.5 pr-7 text-good-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)]"><b className="type-num"><FitLine sizes={[32]}>+1</FitLine></b><b className="type-head">{called.length === 1 ? "It’s yours" : called.length < 4 ? `${named(called)} had it` : `${called.length} of you had it`}</b></div>
        ) : x ? (
          <div data-verdict={called.length ? "theirs" : "nobody"} className="bal-verdict mt-3.5 flex min-h-[46px] items-center gap-3">{!!called.length && <Faces who={called} size={44} max={4} lap={10} />}<span className="type-row">{!called.length ? "Nobody here had it" : called.length === 1 ? theirs(n) : called.length < 4 ? `${named(called)} had it` : `${called.length} of you had it`}{me?.playing && <span className="type-small block text-[#c9d1e0]">{late ? "Given out before you came in" : had ? `You had ${had.name}` : "None of yours was up for it"}</span>}</span></div>
        ) : right ? (
          <div data-verdict="right" className={`bal-verdict mt-3.5 inline-flex items-center gap-3 bg-good pl-3.5 text-good-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_14px)_100%,0_100%)] ${upset && yours ? "h-[58px] pr-9" : "h-[46px] pr-7"}`}><b className="type-num" ><FitLine sizes={[upset && yours ? 40 : 32]}>{`+${won.paid || 1}`}</FitLine></b><b className={upset && yours ? "type-title" : "type-head"}>{upset && yours ? <FitLine sizes={[28]}>{called.length === 1 && people.length > 1 ? "Only you had it" : "You had it"}</FitLine> : left ? "We guessed it" : called.length === 1 && people.length > 1 ? "Only you had it" : "You had it"}</b></div>
        ) : upset && called.length ? (
          <div data-verdict="theirs" className="bal-verdict mt-3.5 flex min-h-[58px] items-center gap-3.5"><Faces who={called} size={called.length > 2 ? 44 : 58} max={3} lap={12} /><b className="type-title min-w-0 flex-1"><FitLine two sizes={[30, 27, 24, 22, 20]} least={20} leading={0.92}>{called.length === 1 ? `Only ${called[0].name} had it` : called.length < 4 ? `${named(called)} had it` : `${called.length} of you had it`}</FitLine></b></div>
        ) : (
          <div data-verdict="wrong" className="bal-verdict mt-3.5 flex min-h-[46px] items-center gap-3">{had && <Thumb n={had} size="w185" named={false} className="size-[46px] flex-none rounded-[2px] opacity-80 grayscale" />}<span className="type-row">{say}{people.length > 1 && called.length < 2 && <span className={`${say ? "type-small block" : ""} text-[#c9d1e0]`}>{called.length ? `Only ${called[0].name} had it` : "Nobody here had it"}</span>}{called.length > 1 && <span className={`${say ? "type-small block" : ""} text-[#c9d1e0]`}>{called.length < 4 ? named(called) : `${called.length} of you`} had it</span>}</span></div>
        )}
        {upset && (!expected || !!called.length) && <p data-expected className="bal-after2 type-sub mt-2.5 text-[#c9d1e0] [text-wrap:balance]">{right || !called.length || !say ? `${fav.name} was the favorite.` : expected ? `${say}.` : `${say}. ${fav.name} was the favorite.`}</p>}
      </div>
      {people.length > 1 ? <div className="bal-after2 relative z-10 mt-2"><Places people={people} was={was} h={84} most={mostOf(people, x ? 5 : 12)} /></div> : <div className="h-5" />}
      <div className="relative z-10 flex flex-none gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom,0px))] pt-3.5">
        {me && <Press onClick={() => setAsk(true)} className="flex-1 !px-2">Who deserved it?</Press>}
        {next ? <Btn action={() => open(next)} className="flex-1 !bg-[#2f3a52]">Next one</Btn> : page.ended ? <Press onClick={() => go("end")} className="flex-1 !bg-[#2f3a52]">How it ended</Press> : <Press onClick={() => up("your-ballot")} className="flex-1 !bg-[#2f3a52]">{homeName}</Press>}
      </div>
      <Deserved a={a} open={ask} onOpenChange={setAsk} />
    </main>
  );
}

/** Who should have won it: no points in it. What the others said comes once you have. */
function Deserved({ a, open, onOpenChange }: { a: Award; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { b, night, couch } = useApp(), d = a.deserved;
  const [tapped, setTapped] = useState<string | null>(null), { run } = useAction();
  const mine = tapped ?? d?.mine ?? null, others = (d?.said ?? 0) - (d?.mine ? 1 : 0);
  const tap = (k: string) => {
    setTapped(k);
    void run(() => night.deserved(a.key, k), { lock: false }).then(() => setTapped(null));
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Who deserved it?" subtitle={`${a.called}. No points in it: it’s for ${couch && b.page.people.length > 1 ? "your couch’s" : "your"} own awards.`}>
      <div className="-mx-4 grid grid-cols-3 gap-[3px]">
        {a.nominees.map((n) => {
          const on = mine === n.key, who = (d?.on?.[n.key] ?? []).flatMap((id) => b.page.people.find((p) => p.id === id) ?? []);
          return (
            <button key={n.key} type="button" aria-pressed={on} data-deserved={n.key} onClick={() => tap(n.key)} className="relative block h-[172px] overflow-hidden text-left">
              <Thumb n={n} named={false} className="absolute inset-0" />
              <i aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgba(6,9,14,.94))]" />
              {on && <i aria-hidden className="absolute inset-0 shadow-[inset_0_0_0_3px_var(--foreground)]" />}
              {!!who.length && <span className="absolute left-2 top-2.5"><Faces who={who} size={26} max={4} /></span>}
              <b className="type-caption absolute inset-x-2 bottom-2 block"><FitLine two="first" least={10} leading={0.94} className="name-gap" sizes={[19, 17, 15]}>{n.name}</FitLine></b>
            </button>
          );
        })}
      </div>
      {!mine && others > 0 && <p className="type-small mt-4 text-muted-foreground">{others === 1 ? "One of you has" : `${others} of you have`} said. You see who once you have.</p>}
    </Sheet>
  );
}

/** For somebody who hasn't watched: every one that's in, covered. */
export function Covered() {
  const { b, go, leave, night, open, reveal, homeName } = useApp();
  const left = b.awards.filter((a) => a.covered);
  return (
    <main data-at="covered" className="mx-auto min-h-full max-w-[480px] bg-background pb-8">
      <Top back="Back" onBack={leave}><Press tone="plain" className="!px-2" onClick={() => go("your-ballot", "all")}>{homeName}</Press></Top>
      <div className="px-4 pb-4 pt-1"><h1 className="type-title"><FitLine sizes={[56, 50, 44, 40]}>Don’t look yet</FitLine></h1><p className="type-body mt-2.5 text-balance">{left.length === b.awards.length ? `All ${left.length} are in` : `${left.length} are in`}, and every one&rsquo;s covered till you tap it.</p></div>
      <div className="grid grid-cols-2 gap-2 px-4 pb-5"><Btn className="!bg-[#2f3a52]" action={() => open(left[0])}>One at a time</Btn><Btn action={async () => { await night.open("all"); go(left.length === b.awards.length ? "end" : "your-ballot"); }}>Show me all of it</Btn></div>
      <div className="grid grid-cols-4 gap-[3px]">
        {left.map((a, i) => (
          <span key={a.key} className="relative block h-[140px]">
            <Small a={a} n={nomineeOf(a, b.whole[a.key])} i={i} lit="wrong" covered className="h-full w-full" onClick={() => reveal(a)} />
            <b aria-hidden className="type-title pointer-events-none absolute inset-x-0 top-7 text-center"><FitLine sizes={[52]}>?</FitLine></b>
          </span>
        ))}
      </div>
    </main>
  );
}
