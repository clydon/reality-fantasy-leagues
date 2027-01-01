"use client";

// The salary cap, to play: three people for $100, change one each episode. Pick (the first three, somebody new, or a change), the night after an episode, the end.
// Every sum is rules.ts's. One thing to do on each, always in the same place at the foot; what happened is above it. Back undoes what's been done since the last
// episode; the page keeps its place where the phone lets it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronDown, ChevronLeft } from "lucide-react";
import { FitName } from "../../ui/fit-line";
import { Bar, BOTS, cash, Count, Face, Foot, Look, nameOf, num, Plate, Play, type Share, still, Tag, useCarried } from "./parts";
import { atTheEnd, back, begin, bestBuy, type Bought, buy, canChange, canTakeOut, changed, EACH, fill, type Game, goneHome, type Held, type Line, nightTotal, over, person, play, prices, ready, type Season, shop as shopNow, since, standing, START, sum, takeOut, total, type Who, YOU } from "./rules";
import { reason } from "./words";

type At = "pick" | "night" | "end";
interface Was {
  at: At;
  game: Game;
}
interface Kept extends Was {
  v: 4;
  /** The game there was before this one was begun, till its first episode's watched: Back on the first page goes to it. */
  prev: Was | null;
}
const KEY = "salary-cap-to-play";
type Hot = { data?: unknown; snapshot?: (f: () => unknown) => void };
const hot = () => (globalThis as { claude?: { hot?: Hot } }).claude?.hot;
function read(s: Season, fresh: () => Game): Kept {
  const who = fresh().who.join(), game = (g: Game) => g.who.join() === who && g.who.every((w) => g.teams[w].every((h) => s.cast.some((c) => c.id === h.id)));
  const good = (x: unknown): x is Kept => {
    const k = x as Kept;
    return !!k && k.v === 4 && ["pick", "night", "end"].includes(k.at) && game(k.game) && (!k.prev || game(k.prev.game));
  };
  try {
    if (good(hot()?.data)) return hot()!.data as Kept;
    const k: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (good(k)) return k;
  } catch {
    // No storage in this frame: it starts from the start.
  }
  return { v: 4, at: "pick", game: fresh(), prev: null };
}
/** (Never broken between the two.) */
const th = (n: number) => `Episode\u00a0${n}`;
const list = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** `people`: how many are playing, you among them. */
export function CapPlay({ season, from = START, people = 3 }: { season: Season; from?: number; people?: number }) {
  const fresh = () => begin(Math.floor(Math.random() * 2 ** 31), BOTS.slice(0, people - 1), from);
  const [k, setK] = useState<Kept>(() => read(season, fresh));
  /** What's just happened, so it's seen once and never again on the way back: an episode played, money handed back. */
  const [live, setLive] = useState<"played" | "handing" | null>(null);
  const kept = useRef(k);
  useEffect(() => {
    kept.current = k;
    try {
      localStorage.setItem(KEY, JSON.stringify(k));
    } catch {
      // (Above.)
    }
  }, [k]);
  useEffect(() => {
    try {
      hot()?.snapshot?.(() => kept.current);
    } catch {
      // Not in that frame.
    }
  }, []);
  const g = k.game;
  const go = (at: At, game = g, what: typeof live = null, prev = k.prev) => {
    setLive(what);
    setK({ v: 4, at, game, prev });
  };
  const again = () => go("pick", fresh(), null, { at: k.at, game: g });
  useLayoutEffect(() => {
    // (In braces: in a new enough Chrome it answers a promise, and an effect may only answer a function. Pick finds its own place, below.)
    if (k.at !== "pick") window.scrollTo(0, 0);
  }, [k.at, g.next]);
  const played = (game: Game) => {
    const on = play(season, game);
    if (on !== game) go("night", on, "played", null);
  };
  const before = k.prev;
  return (
    <main data-at={k.at} data-next={g.next} className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col bg-background text-foreground">
      {k.at === "pick" ? (
        <PickPage key={`${g.seed}.${g.next}`} season={season} g={g} handing={live === "handing"} set={(game) => go("pick", game)} play={() => played(g)} leave={g.nights.length ? () => go("night") : before ? () => go(before.at, before.game, null, null) : null} restart={g.nights.length ? again : null} />
      ) : k.at === "night" ? (
        <NightPage key={`${g.seed}.${g.next}`} season={season} g={g} live={live === "played"} play={() => played(g)} pick={() => go("pick", g, "handing")} end={() => go("end", g, "played")} restart={again} />
      ) : (
        <EndPage season={season} g={g} live={live === "played"} again={again} />
      )}
    </main>
  );
}

function Top({ title, onBack, restart }: { title: string; onBack: (() => void) | null; restart: (() => void) | null }) {
  return (
    <header className="grid h-12 flex-none grid-cols-[104px_1fr_104px] items-center px-1.5">
      {onBack ? <button type="button" onClick={onBack} className="nd-press flex h-11 items-center gap-0.5 justify-self-start pr-3 text-body font-semibold"><ChevronLeft className="size-6" aria-hidden />Back</button> : <span />}
      <h1 className="type-bar-title whitespace-nowrap text-center">{title}</h1>
      {restart ? <button type="button" onClick={restart} className="nd-press h-11 justify-self-end px-2.5 text-body-small font-semibold text-muted-foreground">Start over</button> : <span />}
    </header>
  );
}

// ---------- Pick ----------

const share = (season: Season, h: Held): Share => ({ id: h.id, cost: h.paid, name: person(season, h.id).name, photo: person(season, h.id).photo });

/** Who's out and who's in, once every place is filled. */
function Swap({ season, out, into }: { season: Season; out: string[]; into: string[] }) {
  const names = (l: string[]) => list(l.map((id) => person(season, id).name));
  const faces = (l: string[], gone: boolean, size: string) => <span className="flex flex-none gap-1">{l.map((id) => <Face key={id} src={person(season, id).photo} out={gone} className={`${size} rounded-[3px]`} />)}</span>;
  if (out.length === 1 && into.length === 1)
    return (
      <p data-swap className="cap-land mb-3 flex items-center gap-2 text-body font-semibold leading-tight">
        {faces(out, true, "size-10")}
        <ArrowRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        {faces(into, false, "size-10")}
        <span className="pl-1"><span className="text-muted-foreground">{`${names(out)} out, `}</span><span className="inline-block">{`${names(into)} in`}</span></span>
      </p>
    );
  return (
    <div data-swap className="cap-land mb-3 grid gap-1.5 text-body font-semibold leading-tight">
      {out.length > 0 && <p className="flex items-center gap-2.5 text-muted-foreground">{faces(out, true, "size-8")}<span className="min-w-0 flex-1"><FitName px={16} least={12}>{`${names(out)} out`}</FitName></span></p>}
      <p className="flex items-center gap-2.5">{faces(into, false, "size-8")}<span className="min-w-0 flex-1"><FitName px={16} least={12}>{`${names(into)} in`}</FitName></span></p>
    </div>
  );
}

function PickPage({ season, g, handing, set, play, leave, restart }: { season: Season; g: Game; handing: boolean; set: (g: Game) => void; play: () => void; leave: (() => void) | null; restart: (() => void) | null }) {
  const you = g.teams[YOU], after = g.next - 1, had = since(g), shop = shopNow(season, g), gone = goneHome(season, g), out = changed(g);
  const [nudge, setNudge] = useState(0);
  // Whoever's gone home is still in the bar for a moment, then they're the money they were.
  const [paying, setPaying] = useState(() => handing && !still() && gone.length > 0);
  useEffect(() => {
    if (!paying) return;
    const t = setTimeout(() => setPaying(false), 740);
    return () => clearTimeout(t);
  }, [paying]);
  // A second tap in the same place does nothing: as the page comes, and as somebody's picked or taken out.
  const more = shop.need, full = more === 0;
  const [held, setHeld] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setHeld(false), 380);
    return () => clearTimeout(t);
  }, [held]);
  const change = (to: Game) => {
    if (held) return;
    setHeld(true);
    set(to);
  };
  // Everybody in sight costs too much? It goes down to the first who doesn't: never a screen of gray faces and nobody to tap.
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) window.scrollTo(0, 0);
    const top = document.querySelector("[data-plate]")?.getBoundingClientRect().bottom ?? 0, foot = document.querySelector("[data-foot]")?.getBoundingClientRect().top ?? innerHeight;
    const can = [...document.querySelectorAll("[data-buy]:not([data-off]):not([aria-pressed=true])")].map((e) => e.getBoundingClientRect());
    const seen = can.some((b) => b.top + b.height / 3 > top && b.bottom <= foot);
    if (more && can.length && !seen) window.scrollBy({ top: can[0].top - top - 12, behavior: first.current || still() ? "instant" : "smooth" });
    first.current = false;
  }, [more, you]);
  const all = useMemo(() => {
    const p = prices(season, after), yours = new Set(had.map((h) => h.id));
    return season.cast.filter((c) => p.has(c.id) && !yours.has(c.id)).map((c) => ({ c, price: p.get(c.id)!, points: sum(c.points.slice(0, after)) })).sort((a, b) => b.price - a.price || b.points - a.points || a.c.name.localeCompare(b.c.name));
  }, [season, after, had]);
  const mine = new Map(you.map((h) => [h.id, h]));
  const shares: Share[] = [
    ...you.map((h) => ({ ...share(season, h), onDrop: canTakeOut(season, g, h.id) ? () => change(takeOut(season, g, h.id)) : undefined })),
    ...(paying ? gone.map((l) => ({ ...share(season, l), gone: true })) : []),
  ];
  // Somebody just taken out, and nothing done since: one tap and they stay.
  const was = g.undo.at(-1), stay = was && was.length > you.length ? out.find((h) => was.some((x) => x.id === h.id)) : undefined;
  const fresh = you.filter((h) => h.from === g.next);
  return (
    <>
      <div className="sticky top-0 z-10 bg-background">
        <Top title={!g.nights.length ? "Salary cap" : gone.length ? th(g.next) : "Change one"} onBack={g.undo.length ? () => set(back(g)) : leave} restart={restart} />
        <Plate of={shares} open={paying ? 0 : more} nudge={nudge} turn={paying ? 0 : 1} say={more && !paying ? `for ${more} ${more === 1 ? "person" : "people"}` : "left"} />
      </div>
      <div className={`grid grid-cols-4 gap-x-1.5 gap-y-2.5 px-3 pb-5 pt-3 ${paying || held ? "pointer-events-none" : ""}`} data-shop>
        {all.map(({ c, price, points }) => {
          const on = mine.get(c.id), can = shop.can(c.id), cost = on?.paid ?? shop.offer.get(c.id) ?? price;
          const dear = !on && !can && more > 0;
          return (
            <button
              key={c.id}
              type="button"
              data-buy={c.name}
              data-off={(!on && !can) || undefined}
              aria-pressed={!!on}
              aria-label={`${c.name}, ${cash(cost)}, ${points} points${dear ? ", costs too much" : ""}`}
              onClick={() => (on ? change(takeOut(season, g, c.id)) : can ? change(buy(season, g, c.id)) : setNudge((x) => x + 1))}
              className={`min-w-0 rounded-[3px] p-1 pb-1.5 text-left ${on ? "chosen" : ""}`}
            >
              <span className="relative block">
                <Face src={c.photo} className={`aspect-square w-full rounded-[2px] ${dear ? "opacity-30 grayscale" : !on && !can ? "opacity-60" : ""}`} />
                <Tag n={cost} off={dear} className={`absolute -bottom-1 -right-1 ${!on && !can && !dear ? "opacity-70" : ""}`} />
              </span>
              <b className={`mt-2 block text-body font-semibold leading-tight ${on || can ? "" : "text-muted-foreground"}`}><FitName px={16} least={12}>{c.name}</FitName></b>
              <span className="block text-body-small leading-tight text-muted-foreground">{`${num(points)} ${Math.abs(points) === 1 ? "point" : "points"}`}</span>
            </button>
          );
        })}
      </div>
      <Foot still={held || paying}>
        {full ? (
          <>
            {had.length + gone.length > 0 && fresh.length > 0 && <Swap season={season} out={[...gone, ...out].map((h) => h.id)} into={fresh.map((h) => h.id)} />}
            <Play onClick={play}>{`Watch ${th(g.next)}`}</Play>
          </>
        ) : (
          <div className={`grid gap-2 ${stay ? "grid-cols-2" : ""}`}>
            {stay && <Play tone="quiet" onClick={() => change(back(g))}>{`Keep ${person(season, stay.id).name}`}</Play>}
            <Play tone="quiet" onClick={() => change(fill(season, g))}>Pick for me</Play>
          </div>
        )}
      </Foot>
    </>
  );
}

// ---------- the night ----------

const BEATS = [160, 340, 520, 800];

function Card({ season, l, n, shown, handed }: { season: Season; l: Line; n: number; shown: boolean; handed: boolean }) {
  const c = person(season, l.id);
  const gone = n < season.episodes && c.out === n;
  const why = [...c.why[n - 1]].slice(0, 2).map(reason);
  return (
    <div data-card={c.name} data-made={l.points} data-gone={gone || undefined} className="min-w-0 overflow-hidden rounded-[4px] bg-card">
      <span className="relative block">
        <Face src={c.photo} out={gone && shown} className="aspect-square w-full" />
        <span data-paid={l.id} className={`absolute bottom-1.5 right-1.5 ${handed ? "invisible" : ""}`}><Tag n={l.paid} size="s" /></span>
        {gone && shown && <b className="type-caption cap-land absolute left-0 top-0 bg-[rgba(8,10,16,.86)] px-2 py-1.5 text-body text-live">Went home</b>}
      </span>
      <span className="block px-2 pb-2.5 pt-2">
        <b className="block text-body font-semibold leading-tight"><FitName px={16} least={12}>{c.name}</FitName></b>
        <b className={`type-num mt-1.5 flex h-8 items-center text-headline-card ${shown ? "cap-land" : "invisible"}`} aria-label={`${l.points} points`}>{num(l.points)}</b>
        <span className={`mt-1 block min-h-[54px] text-body-small leading-[1.28] text-plate-muted ${shown ? "" : "invisible"}`}>{(why.length ? why : ["A quiet night"]).map((w) => <span key={w} className="block">{w}</span>)}</span>
      </span>
    </div>
  );
}

/** Everybody playing, a bar each as long as their points, you first and the rest by where they stand; a bot's opens to who they had. */
function Table({ season, g, now, n, shut = false }: { season: Season; g: Game; now: boolean; n: number; shut?: boolean }) {
  const [open, setOpen] = useState<Who | null>(null);
  const through = now ? n : n - 1;
  const top = Math.max(1, ...g.who.map((w) => total(g, w, shut ? through : n)));
  const night = g.nights.find((x) => x.n === n)!;
  const s = standing(g, shut ? through : n), rows = [...s.filter((x) => x.who === YOU), ...s.filter((x) => x.who !== YOU)], many = g.who.length > 3;
  // Who they had is never left behind the button.
  const theirs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) theirs.current?.scrollIntoView({ block: "nearest", behavior: still() ? "instant" : "smooth" });
  }, [open]);
  return (
    <div data-table className="rounded-[4px] bg-card">
      {rows.map(({ who: w, place }) => {
        const t = total(g, w, through);
        const row = (
          <>
            {many && <b className={`type-num w-5 flex-none text-right text-row ${w === YOU ? "" : "text-muted-foreground"}`}>{place}</b>}
            <Look who={w} size={32} />
            <span className={`${many ? "w-11" : "w-[62px]"} flex-none text-left leading-tight`}><b className={`block text-body ${w === YOU ? "font-extrabold" : "font-semibold"}`}>{nameOf(w)}</b>{w !== YOU && <small className="block text-detail text-muted-foreground">bot</small>}</span>
            <span className="h-4 min-w-0 flex-1"><i className={`cap-grow block h-full min-w-[3px] rounded-[1px] ${w === YOU ? "bg-foreground" : "bg-edge"}`} style={{ width: `${(Math.max(0, t) / top) * 100}%` }} /></span>
            <b data-total={w} className="type-num w-11 flex-none text-right text-num"><Count to={t} ms={500} /></b>
            <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground transition-transform ${w === YOU || shut ? "invisible" : ""} ${open === w ? "rotate-180" : ""}`} />
          </>
        );
        const cls = "flex min-h-[48px] w-full items-center gap-2.5 px-3 py-1.5";
        return (
          <div key={w} className="border-t border-border first:border-t-0">
            {w === YOU || shut ? <div className={cls}>{row}</div> : <button type="button" data-who={w} aria-expanded={open === w} onClick={() => setOpen(open === w ? null : w)} className={cls}>{row}</button>}
            {open === w && (
              <div ref={theirs} className="scroll-mb-[176px] px-3 pb-3" data-theirs={w}>
                <Bar
                  of={night.of[w].map((l) => share(season, l))}
                  height={72}
                  least={20}
                  set
                  under={(x) => <span className="block pt-2 text-body-small leading-tight"><FitName px={14} least={10}>{x.name}</FitName><b className="type-num block pt-1 text-num">{num(night.of[w].find((l) => l.id === x.id)!.points)}</b></span>}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
/** You against the best of them. */
function gap(g: Game, through: number, before = false): string {
  const s = standing(g, through), you = s.find((x) => x.who === YOU)!, most = Math.max(...s.filter((x) => x.who !== YOU).map((x) => x.total));
  const best = s.filter((x) => x.who !== YOU && x.total === most), by = you.total - most, names = best.length > 2 ? `${best.length} others` : list(best.map((x) => nameOf(x.who)));
  if (g.who.length > 3 && you.place > 1) return `${before ? "Going in, " : ""}${nth(you.place)}, ${-by} behind ${names}`;
  if (before) return by > 0 ? `Going in, you led by ${by}` : by === 0 ? `Going in, level with ${names}` : `Going in, ${names} led by ${-by}`;
  return by > 0 ? `You lead by ${by}` : by === 0 ? `Level with ${names}` : `${names} ${best.length > 1 ? "lead" : "leads"} you by ${-by}`;
}

function NightPage({ season, g, live, play, pick, end, restart }: { season: Season; g: Game; live: boolean; play: () => void; pick: () => void; end: () => void; restart: () => void }) {
  const night = g.nights[g.nights.length - 1], n = night.n;
  const [beat, setBeat] = useState(() => (live && !still() ? 0 : BEATS.length));
  useEffect(() => {
    if (beat >= BEATS.length) return;
    const t = setTimeout(() => setBeat(beat + 1), BEATS[beat] - (BEATS[beat - 1] ?? 0));
    return () => clearTimeout(t);
  }, [beat]);
  const lines = night.of[YOU], done = beat >= BEATS.length;
  const shown = sum(lines.map((l, i) => (beat > i ? l.points : 0)));
  const last = over(season, g), gone = goneHome(season, g), need = last ? 0 : shopNow(season, g).need;
  const box = useRef<HTMLDivElement>(null);
  const watch = <Play onClick={play}>{`Watch ${th(g.next)}`}</Play>;
  return (
    <>
      <Top title={th(n)} onBack={null} restart={restart} />
      <div className="px-4 pb-4" ref={box}>
        <p className="type-caption mb-3 text-headline italic tabular-nums" data-night={nightTotal(night, YOU)}>
          You made <Count to={shown} from={live ? 0 : undefined} ms={260} />
        </p>
        <div className="grid grid-cols-3 gap-2">{lines.map((l, i) => <Card key={l.id} season={season} l={l} n={n} shown={beat > i} handed={done && gone.some((x) => x.id === l.id)} />)}</div>
        {/* At the finale it's how things stood before it: who won is the next tap. */}
        <section className="pt-5">
          <h2 className={`type-section mb-2.5 transition-opacity ${done ? "" : "opacity-0"}`}>{last ? gap(g, n - 1, true) : gap(g, n)}</h2>
          <Table season={season} g={g} now={!last && beat > 2} n={n} shut={last} />
        </section>
      </div>
      <Foot wait={!done}>
        {last ? (
          <Play onClick={end}>Who won?</Play>
        ) : (
          <>
            {gone.length > 0 && (
              <div data-back-to-you className="mb-3 flex min-h-[52px] items-center gap-3">
                {/* (All three: their cards say it, and the money takes the room.) */}
                {gone.length < EACH && <span className="flex flex-none gap-1">{gone.map((l) => <Face key={l.id} src={person(season, l.id).photo} out className="size-12 rounded-[3px]" />)}</span>}
                <span className="min-w-0">
                  <b className="block text-balance text-body font-semibold leading-tight">{`${list(gone.map((l) => person(season, l.id).name))} went home`}</b>
                  <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-body">{gone.map((l) => <Handed key={l.id} l={l} go={done} box={box} />)}back to you</span>
                </span>
              </div>
            )}
            {need > 0 ? (
              <Play onClick={pick}>{need > 1 ? `Pick ${need} new people` : "Pick somebody new"}</Play>
            ) : ready(season, g) && canChange(season, g) ? (
              <div className="grid grid-cols-[2fr_3fr] gap-2"><Play tone="quiet" onClick={pick}>Change one</Play>{watch}</div>
            ) : (
              watch
            )}
          </>
        )}
      </Foot>
    </>
  );
}
/** What you paid, off their face and into your hand. */
function Handed({ l, go, box }: { l: Line; go: boolean; box: React.RefObject<HTMLDivElement | null> }) {
  const ref = useCarried(go, () => box.current?.querySelector(`[data-card] [data-paid="${l.id}"]`));
  return <span ref={ref} className={`relative z-20 inline-flex ${go ? "" : "invisible"}`}><Tag n={l.paid} /></span>;
}

// ---------- the end ----------

function Best({ season, b }: { season: Season; b: Bought }) {
  const c = person(season, b.id), then = b.from < season.episodes ? atTheEnd(season, b.id) : null;
  return (
    <div data-best={c.name} className="flex items-stretch gap-4 overflow-hidden rounded-[4px] bg-card">
      <Face src={c.photo} className="w-[116px] flex-none self-stretch" />
      <div className="min-w-0 flex-1 py-3.5 pr-3">
        <b className="type-caption block text-headline-card"><FitName px={30} least={20}>{c.name}</FitName></b>
        <p className="mt-2.5 flex items-center gap-2 text-body"><Tag n={b.paid} size="l" />made<b className="type-num text-headline-card">{num(b.made)}</b></p>
        {then !== null && then > b.paid && <p className="mt-2 flex items-center gap-2 text-body">By the finale<Tag n={then} /></p>}
        <p className="mt-2.5 flex items-center gap-2 text-body"><Look who={b.who} size={26} />{`${nameOf(b.who)}, ${b.nights > 1 ? `from ${th(b.from)}` : th(b.from)}`}</p>
      </div>
    </div>
  );
}

function EndPage({ season, g, live, again }: { season: Season; g: Game; live: boolean; again: () => void }) {
  const [now, setNow] = useState(!live || still());
  useEffect(() => {
    if (now) return;
    const t = setTimeout(() => setNow(true), 250);
    return () => clearTimeout(t);
  }, [now]);
  const [held, setHeld] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setHeld(false), 700);
    return () => clearTimeout(t);
  }, []);
  const s = standing(g), top = s.filter((x) => x.place === 1), by = s[0].total - (s.find((x) => x.place > 1)?.total ?? s[0].total), place = s.find((x) => x.who === YOU)!.place;
  const best = bestBuy(g)!;
  return (
    <>
      <div className="h-6" />
      <div className="px-4 pb-5">
        <h1 className="type-title mb-4" data-won={top.map((x) => x.who).join(" ")}>{top.length > 1 ? `${list(top.map((x) => nameOf(x.who)))} tied` : `${nameOf(s[0].who)} won by ${by}`}</h1>
        {g.who.length > 3 && place > 1 && <h2 className="type-section mb-2.5">{`You came ${nth(place)}`}</h2>}
        <Table season={season} g={g} now={now} n={season.episodes} />
        <h2 className="type-section mb-2.5 mt-6">Buy of the season</h2>
        <Best season={season} b={best} />
        {best.who !== YOU && (
          <>
            <h2 className="type-section mb-2.5 mt-5">Your best buy</h2>
            <Best season={season} b={bestBuy(g, YOU)!} />
          </>
        )}
      </div>
      <Foot still={held}>
        <Play onClick={again}>Play again</Play>
      </Foot>
    </>
  );
}
