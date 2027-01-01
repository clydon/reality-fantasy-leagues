"use client";

// The salary cap, to play: Start, Buy, the night after an episode, the end. Every sum is rules.ts's. One thing to do on each, always in the same place at the foot;
// what happened is above it. Back undoes what's been done since the last episode; the page keeps its place where the phone lets it.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronDown, ChevronLeft } from "lucide-react";
import { FitName } from "../../ui/fit-line";
import { Bar, cash, Count, Double, Face, Foot, Look, NAMES, num, Plate, Play, type Share, still, Tag, useCarried } from "./parts";
import { back, begin, bestBuy, type Bought, buy, canPutBack, double, type Game, goneHome, type Line, made, nightTotal, over, person, play, prices, putBack, ready, type Season, shopOf, standing, START, sum, total, type Way, type Who, WHO } from "./rules";
import { reason } from "./words";

export const WAYS: Record<Way, { name: string; line: string }> = {
  keep: { name: "Keep your team", line: "Somebody goes home? Their money comes back, and you buy somebody else." },
  fresh: { name: "New team every episode", line: "$100 again each time, for whoever you like." },
};
type At = "start" | "buy" | "night" | "end";
interface Kept {
  v: 1;
  at: At;
  game: Game | null;
  /** How each way ended last time. */
  last: Partial<Record<Way, Record<Who, number>>>;
}
const KEY = "salary-cap-to-play";
const NEW: Kept = { v: 1, at: "start", game: null, last: {} };
type Hot = { data?: unknown; snapshot?: (f: () => unknown) => void };
const hot = () => (globalThis as { claude?: { hot?: Hot } }).claude?.hot;
function read(s: Season): Kept {
  const good = (x: unknown): x is Kept => {
    const k = x as Kept;
    return !!k && k.v === 1 && ["start", "buy", "night", "end"].includes(k.at) && (k.at === "start" || !!k.game) && (!k.game || WHO.every((w) => k.game!.sides[w].team.every((h) => s.cast.some((c) => c.id === h.id))));
  };
  try {
    if (good(hot()?.data)) return hot()!.data as Kept;
    const k: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (good(k)) return k;
  } catch {
    // No storage in this frame: it starts from the start.
  }
  return NEW;
}
/** (Never broken between the two.) */
const th = (n: number) => `Episode\u00a0${n}`;
const list = (l: string[]) => (l.length < 2 ? (l[0] ?? "") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);

export function CapPlay({ season, from = START }: { season: Season; from?: number }) {
  const [k, setK] = useState<Kept>(() => read(season));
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
  const go = (at: At, game: Game | null = g, what: typeof live = null, last = k.last) => {
    setLive(what);
    setK({ v: 1, at, game, last });
  };
  const start = (way: Way) => go("buy", begin(way, Math.floor(Math.random() * 2 ** 31), from));
  useLayoutEffect(() => {
    // (In braces: in a new enough Chrome it answers a promise, and an effect may only answer a function. Buy finds its own place, below.)
    if (k.at !== "buy") window.scrollTo(0, 0);
  }, [k.at, g?.next]);
  const played = (game: Game) => {
    const on = play(season, game);
    if (on !== game) go("night", on, "played", over(season, on) ? { ...k.last, [on.way]: Object.fromEntries(WHO.map((w) => [w, total(on, w)])) as Record<Who, number> } : k.last);
  };
  const going = g && !over(season, g);
  return (
    <main data-at={k.at} data-way={g?.way} data-next={g?.next} className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col bg-background text-foreground">
      {k.at === "start" || !g ? (
        <StartPage season={season} from={from} last={k.last} start={start} resume={going ? () => go(g.nights.length && !g.undo.length ? "night" : "buy") : null} />
      ) : k.at === "buy" ? (
        <BuyPage key={g.next} season={season} g={g} handing={live === "handing"} set={(game) => go("buy", game)} play={() => played(g)} leave={() => go(g.nights.length ? "night" : "start")} restart={g.nights.length ? () => go("start") : null} />
      ) : k.at === "night" ? (
        <NightPage key={g.nights.length} season={season} g={g} live={live === "played"} set={(game) => go("night", game)} play={() => played(g)} buy={() => go("buy", g, "handing")} end={() => go("end", g, "played")} restart={() => go("start")} />
      ) : (
        <EndPage season={season} g={g} last={k.last} live={live === "played"} start={start} />
      )}
    </main>
  );
}

function Top({ title, onBack, restart }: { title: string; onBack: (() => void) | null; restart: (() => void) | null }) {
  return (
    <header className="grid h-12 flex-none grid-cols-[104px_1fr_104px] items-center px-1.5">
      {onBack ? <button type="button" onClick={onBack} className="nd-press flex h-11 items-center gap-0.5 justify-self-start pr-3 text-body font-semibold"><ChevronLeft className="size-6" aria-hidden />Back</button> : <span />}
      <h1 className="type-bar-title text-center">{title}</h1>
      {restart ? <button type="button" onClick={restart} className="nd-press h-11 justify-self-end px-2.5 text-body-small font-semibold text-muted-foreground">Start over</button> : <span />}
    </header>
  );
}

// ---------- Start ----------

/** Three people bought in front of you, once: the money goes as they come. */
function Demo({ season, from }: { season: Season; from: number }) {
  const after = Math.max(from - 1, 1);
  const three = useMemo(() => {
    const p = [...prices(season, after)].sort((a, b) => b[1] - a[1]);
    const near = (want: number, not: string[]) => p.filter(([id]) => !not.includes(id)).sort((a, b) => Math.abs(a[1] - want) - Math.abs(b[1] - want))[0];
    const a = near(53, []), b = near(28, [a[0]]), c = near(9, [a[0], b[0]]);
    return [a, b, c].map(([id, cost]) => ({ id, cost, name: person(season, id).name, photo: person(season, id).photo }));
  }, [season, after]);
  const [n, setN] = useState(() => (still() ? 3 : 0));
  useEffect(() => {
    if (n >= 3) return;
    const t = setTimeout(() => setN(n + 1), n ? 480 : 620);
    return () => clearTimeout(t);
  }, [n]);
  return <Plate of={three.slice(0, n)} open={3 - n || 1} say={n < 3 ? `for ${3 - n} ${n === 2 ? "person" : "people"}` : "left"} height={112} />;
}
function StartPage({ season, from, last, start, resume }: { season: Season; from: number; last: Kept["last"]; start: (w: Way) => void; resume: (() => void) | null }) {
  const six = useMemo(() => [...prices(season, 1)].sort((a, b) => b[1] - a[1]).filter((_, i) => i % 3 === 1).slice(0, 6).map(([id, cost]) => ({ ...person(season, id), cost })), [season]);
  const Three = ({ of, out = [], tags }: { of: number[]; out?: number[]; tags: number[] }) => (
    <span className="flex gap-1">
      {of.map((i) => (
        <span key={i} className="relative block">
          <Face src={six[i].photo} out={out.includes(i)} className="size-[46px] rounded-[3px]" />
          {tags.includes(i) && <Tag n={six[i].cost} size="s" className="absolute -bottom-1 -right-0.5" />}
        </span>
      ))}
    </span>
  );
  return (
    <>
      {resume ? <Top title="" onBack={resume} restart={null} /> : <div className="h-5" />}
      <h1 className="type-title px-4 pb-4">Salary cap</h1>
      <Demo season={season} from={from} />
      <p className="flex items-center gap-2.5 px-4 pb-1 pt-4 text-body font-semibold leading-snug">
        <span className="flex gap-1.5"><Look who="kim" size={34} /><Look who="dev" size={34} /></span>
        <span className="text-balance">You against Kim and Dev, two bots. Most points wins.</span>
      </p>
      <div className="grid gap-3 px-4 pb-6 pt-3">
        {(["keep", "fresh"] as const).map((w) => (
          <button key={w} type="button" data-way={w} onClick={() => start(w)} className="nd-press rounded-[4px] bg-card p-3.5 text-left outline-1 -outline-offset-1 outline-input">
            <span className="flex items-center justify-between gap-2">
              <b className="type-section">{WAYS[w].name}</b>
              <ArrowRight className="size-6 flex-none" aria-hidden />
            </span>
            <span aria-hidden className="mb-3 mt-3 flex items-center gap-2.5">
              {w === "keep" ? <Three of={[0, 1, 2]} out={[2]} tags={[]} /> : <Three of={[0, 1, 2]} tags={[]} />}
              <ArrowRight className="size-5 flex-none text-muted-foreground" />
              {w === "keep" ? <Three of={[0, 1, 3]} tags={[3]} /> : <Three of={[3, 4, 5]} tags={[3, 4, 5]} />}
            </span>
            <span className="block text-body leading-snug">{WAYS[w].line}</span>
            {last[w] && <span className="mt-2 block text-body-small text-muted-foreground">{`Last time: ${WHO.map((x) => `${NAMES[x]} ${num(last[w]![x])}`).join(", ")}`}</span>}
          </button>
        ))}
      </div>
    </>
  );
}

// ---------- Buy ----------

const share = (season: Season, h: { id: string; paid: number }): Share => ({ id: h.id, cost: h.paid, name: person(season, h.id).name, photo: person(season, h.id).photo });

function BuyPage({ season, g, handing, set, play, leave, restart }: { season: Season; g: Game; handing: boolean; set: (g: Game) => void; play: () => void; leave: () => void; restart: (() => void) | null }) {
  const you = g.sides.you, after = g.next - 1;
  const shop = shopOf(season, you, g.next);
  const [nudge, setNudge] = useState(0);
  // Whoever's gone home is still in the bar for a moment, then they're the money they cost.
  const gone = g.way === "keep" ? goneHome(season, g) : [];
  const [paying, setPaying] = useState(handing && gone.length > 0 && !still());
  useEffect(() => {
    if (!paying) return;
    const t = setTimeout(() => setPaying(false), 740);
    return () => clearTimeout(t);
  }, [paying]);
  // A new team: $100 again, and last episode's people go into it one by one, at what they cost now.
  const [came, setCame] = useState(() => (handing && g.way === "fresh" && !still() ? 0 : 3));
  useEffect(() => {
    if (came >= 3) return;
    const t = setTimeout(() => setCame(came + 1), came ? 170 : 260);
    return () => clearTimeout(t);
  }, [came]);
  // A second tap in the same place does nothing: as the page comes, and as somebody's bought or put back.
  const more = shop.need, full = more === 0;
  const [held, setHeld] = useState(true);
  const [arrived] = useState(full);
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
    const seen = can.some((b) => b.top + b.height / 3 > top && b.top + b.height * 0.7 < foot);
    if (more && can.length && !seen) window.scrollBy({ top: can[0].top - top - 12, behavior: first.current || still() ? "instant" : "smooth" });
    first.current = false;
  }, [more, g.sides.you.team]);
  const all = useMemo(() => {
    const p = prices(season, after);
    return season.cast.filter((c) => p.has(c.id)).map((c) => ({ c, price: p.get(c.id)!, points: sum(c.points.slice(0, after)) })).sort((a, b) => b.price - a.price || b.points - a.points || a.c.name.localeCompare(b.c.name));
  }, [season, after]);
  const mine = new Map(you.team.map((h) => [h.id, h]));
  const shares = [...you.team.slice(0, came).map((h) => ({ ...share(season, h), onDrop: canPutBack(g, h.id) ? () => change(putBack(g, h.id)) : undefined })), ...(paying ? gone.map((l) => ({ ...share(season, l), gone: true })) : [])];
  return (
    <>
      <div className="sticky top-0 z-10 bg-background">
        <Top title={th(g.next)} onBack={() => (g.undo.length ? set(back(g)) : leave())} restart={restart} />
        <Plate of={shares} open={more + Math.max(0, you.team.length - came) || 1} nudge={nudge} turn={paying ? 0 : 1} say={came < you.team.length ? "again" : more && !paying ? `for ${more} ${more === 1 ? "person" : "people"}` : "left"} />
      </div>
      <div className={`grid grid-cols-4 gap-x-1.5 gap-y-2.5 px-3 pb-5 pt-3 ${paying || held || came < you.team.length ? "pointer-events-none" : ""}`} data-shop>
        {all.filter(({ c }) => !mine.has(c.id) || canPutBack(g, c.id)).map(({ c, price, points }) => {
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
              onClick={() => (on ? change(putBack(g, c.id)) : can ? change(buy(season, g, c.id)) : setNudge((x) => x + 1))}
              className={`min-w-0 rounded-[3px] p-1 pb-1.5 text-left ${on ? "chosen" : ""}`}
            >
              <span className="relative block">
                <Face src={c.photo} className={`aspect-square w-full rounded-[2px] ${dear ? "opacity-30 grayscale" : !on && !can ? "opacity-45" : ""}`} />
                <Tag n={cost} off={dear} className={`absolute -bottom-1 -right-1 ${!on && !can && !dear ? "opacity-60" : ""}`} />
              </span>
              <b className={`mt-2 block text-body font-semibold leading-tight ${on || can ? "" : "text-muted-foreground"}`}><FitName px={16} least={12}>{c.name}</FitName></b>
              <span className="block text-body-small leading-tight text-muted-foreground">{`${num(points)} ${Math.abs(points) === 1 ? "point" : "points"}`}</span>
            </button>
          );
        })}
      </div>
      <Foot still={held || came < you.team.length}>
        {full && <div className={arrived ? "" : "cap-rise"}><Double title="Counts double" of={you.team.map((h) => ({ id: h.id, name: person(season, h.id).name }))} on={you.double} pick={(id) => set(double(g, id))} /></div>}
        <Play off={!full} onClick={play}>{full ? `Play ${th(g.next)}` : you.team.some((h) => h.from === g.next) ? `Pick ${more} more` : more === 1 ? "Pick somebody" : `Pick ${more} people`}</Play>
      </Foot>
    </>
  );
}

// ---------- the night ----------

const BEATS = [160, 340, 520, 820, 1080];

function Card({ season, l, n, shown, twice, handed }: { season: Season; l: Line; n: number; shown: boolean; twice: boolean; handed: boolean }) {
  const c = person(season, l.id);
  const gone = n < season.episodes && c.out === n;
  const why = [...c.why[n - 1]].slice(0, 2).map(reason);
  return (
    <div data-card={c.name} data-made={made(l)} className="min-w-0 overflow-hidden rounded-[4px] bg-card">
      <span className="relative block">
        <Face src={c.photo} out={gone && shown} className="aspect-square w-full" />
        <span data-paid={l.id} className={`absolute bottom-1.5 right-1.5 ${handed ? "invisible" : ""}`}><Tag n={l.paid} size="s" /></span>
        {gone && shown && <b className="type-caption cap-land absolute left-0 top-0 bg-[rgba(8,10,16,.86)] px-2 py-1.5 text-body text-live">Went home</b>}
      </span>
      <span className="block px-2 pb-2.5 pt-2">
        <b className="block text-body font-semibold leading-tight"><FitName px={16} least={12}>{c.name}</FitName></b>
        <span className={`mt-1.5 flex h-8 items-center gap-1 whitespace-nowrap ${shown ? "" : "invisible"}`} aria-label={`${made(l)} points${l.twice ? ", counted twice" : ""}`}>
          <b className={`type-num ${l.twice && Math.abs(l.points) > 9 ? "text-num-lead" : "text-headline-card"} ${shown ? "cap-land" : ""}`}>{num(l.points)}</b>
          {l.twice && <b className={`type-num ${Math.abs(l.points) > 9 ? "text-num-lead" : "text-headline-card"} ${twice ? "cap-land" : "invisible"}`}>{l.points < 0 ? num(l.points) : `+${l.points}`}</b>}
        </span>
        <span className={`mt-1 block min-h-[54px] text-body-small leading-[1.28] text-plate-muted ${shown ? "" : "invisible"}`}>{(why.length ? why : ["A quiet night"]).map((w) => <span key={w} className="block">{w}</span>)}</span>
      </span>
    </div>
  );
}

/** The three of you, a bar each as long as your points; a bot's opens to who they had. */
function Table({ season, g, now, n, shut = false }: { season: Season; g: Game; now: boolean; n: number; shut?: boolean }) {
  const [open, setOpen] = useState<Who | null>(null);
  const through = now ? n : n - 1;
  const top = Math.max(1, ...WHO.map((w) => total(g, w, shut ? through : n)));
  const night = g.nights.find((x) => x.n === n)!;
  return (
    <div className="rounded-[4px] bg-card">
      {WHO.map((w) => {
        const t = total(g, w, through);
        const row = (
          <>
            <Look who={w} size={32} />
            <span className="w-[62px] flex-none text-left leading-tight"><b className={`block text-body ${w === "you" ? "font-extrabold" : "font-semibold"}`}>{NAMES[w]}</b>{w !== "you" && <small className="block text-detail text-muted-foreground">bot</small>}</span>
            <span className="h-4 min-w-0 flex-1"><i className={`cap-grow block h-full min-w-[3px] rounded-[1px] ${w === "you" ? "bg-foreground" : "bg-edge"}`} style={{ width: `${(Math.max(0, t) / top) * 100}%` }} /></span>
            <b data-total={w} className="type-num w-11 flex-none text-right text-num"><Count to={t} ms={500} /></b>
            <ChevronDown aria-hidden className={`size-5 flex-none text-muted-foreground transition-transform ${w === "you" || shut ? "invisible" : ""} ${open === w ? "rotate-180" : ""}`} />
          </>
        );
        const cls = "flex min-h-[48px] w-full items-center gap-2.5 px-3 py-1.5";
        return (
          <div key={w} className="border-t border-border first:border-t-0">
            {w === "you" || shut ? <div className={cls}>{row}</div> : <button type="button" data-who={w} aria-expanded={open === w} onClick={() => setOpen(open === w ? null : w)} className={cls}>{row}</button>}
            {open === w && (
              <div className="px-3 pb-3" data-theirs={w}>
                <Bar of={night.of[w].map((l) => share(season, l))} height={72} />
                <p className="mt-2 grid grid-cols-3 gap-2">
                  {night.of[w].map((l) => (
                    <span key={l.id} className="min-w-0 text-body-small leading-tight"><FitName px={14}>{person(season, l.id).name}</FitName><b className="type-num block pt-0.5 text-num">{l.twice ? `${num(l.points)}${l.points < 0 ? num(l.points) : `+${l.points}`}` : num(l.points)}</b></span>
                  ))}
                </p>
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
  const s = standing(g, through), you = s.find((x) => x.who === "you")!.total;
  const best = s.filter((x) => x.who !== "you" && x.total === Math.max(...s.filter((y) => y.who !== "you").map((y) => y.total)));
  const names = list(best.map((x) => NAMES[x.who])), by = you - best[0].total;
  if (before) return by > 0 ? `Going in, you led by ${by}` : by === 0 ? `Going in, level with ${names}` : `Going in, ${names} led by ${-by}`;
  return by > 0 ? `You lead by ${by}` : by === 0 ? `Level with ${names}` : `${names} ${best.length > 1 ? "lead" : "leads"} you by ${-by}`;
}

function NightPage({ season, g, live, set, play, buy, end, restart }: { season: Season; g: Game; live: boolean; set: (g: Game) => void; play: () => void; buy: () => void; end: () => void; restart: () => void }) {
  const night = g.nights[g.nights.length - 1], n = night.n;
  const [beat, setBeat] = useState(() => (live && !still() ? 0 : BEATS.length));
  useEffect(() => {
    if (beat >= BEATS.length) return;
    const t = setTimeout(() => setBeat(beat + 1), BEATS[beat] - (BEATS[beat - 1] ?? 0));
    return () => clearTimeout(t);
  }, [beat]);
  const lines = night.of.you, done = beat >= BEATS.length;
  const shown = sum(lines.map((l, i) => (beat > i ? l.points : 0) + (l.twice && beat > 3 ? l.points : 0)));
  const last = over(season, g), you = g.sides.you;
  const gone = g.way === "keep" ? goneHome(season, g) : [];
  const box = useRef<HTMLDivElement>(null);
  return (
    <>
      <Top title={th(n)} onBack={g.undo.length ? () => set(back(g)) : null} restart={restart} />
      <div className="px-4 pb-4" ref={box}>
        <p className="mb-3 flex items-baseline gap-3" data-night={nightTotal(night, "you")}>
          <span className="type-caption text-headline-card italic">You made</span>
          <b className="type-score text-headline"><Count to={shown} from={live ? 0 : undefined} ms={260} /></b>
        </p>
        <div className="grid grid-cols-3 gap-2">{lines.map((l, i) => <Card key={l.id} season={season} l={l} n={n} shown={beat > i} twice={beat > 3} handed={done && gone.some((x) => x.id === l.id)} />)}</div>
        {/* At the finale it's how things stood before it: who won is the next tap. */}
        <section className="pt-5">
          <h2 className={`type-section mb-2.5 transition-opacity ${done ? "" : "opacity-0"}`}>{last ? gap(g, n - 1, true) : gap(g, n)}</h2>
          <Table season={season} g={g} now={!last && beat > 3} n={n} shut={last} />
        </section>
      </div>
      <Foot wait={!done}>
        {last ? (
          <Play onClick={end}>Who won?</Play>
        ) : g.way === "fresh" ? (
          <Play onClick={buy}>{`Buy for ${th(g.next)}`}</Play>
        ) : ready(season, g) ? (
          <>
            <Double title={`Counts double in ${th(g.next)}`} of={you.team.map((h) => ({ id: h.id, name: person(season, h.id).name }))} on={you.double} pick={(id) => set(double(g, id))} />
            <Play onClick={play}>{`Play ${th(g.next)}`}</Play>
          </>
        ) : (
          <>
            <div data-back-to-you className="mb-3 flex min-h-[52px] items-center gap-3">
              <span className="flex gap-1">{gone.map((l) => <Face key={l.id} src={person(season, l.id).photo} out className="size-12 rounded-[3px]" />)}</span>
              <span>
                <b className="block text-body font-semibold leading-tight">{`${list(gone.map((l) => person(season, l.id).name))} went home`}</b>
                <span className="mt-1.5 flex items-center gap-1.5 text-body">{gone.map((l) => <Handed key={l.id} l={l} go={done} box={box} />)}back to you</span>
              </span>
            </div>
            <Play onClick={buy}>{gone.length > 1 ? `Buy ${gone.length} new people` : "Buy somebody new"}</Play>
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
  const c = person(season, b.id);
  return (
    <div data-best={c.name} className="flex items-stretch gap-4 overflow-hidden rounded-[4px] bg-card">
      <Face src={c.photo} className="w-[116px] flex-none self-stretch" />
      <div className="min-w-0 flex-1 py-3.5 pr-3">
        <b className="type-caption block text-headline-card"><FitName px={30} least={20}>{c.name}</FitName></b>
        <p className="mt-2.5 flex flex-wrap items-center gap-2 text-body"><Tag n={b.paid} size="l" />made<b className="type-num text-headline-card">{num(b.made)}</b></p>
        <p className="mt-2.5 flex items-center gap-2 text-body"><Look who={b.who} size={26} />{`${NAMES[b.who]}, ${b.nights > 1 ? `from ${th(b.from)}` : th(b.from)}`}</p>
      </div>
    </div>
  );
}

function EndPage({ season, g, last, live, start }: { season: Season; g: Game; last: Kept["last"]; live: boolean; start: (w: Way) => void }) {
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
  const s = standing(g), top = s.filter((x) => x.total === s[0].total), by = s[0].total - (s.find((x) => x.total < s[0].total)?.total ?? s[0].total);
  const best = bestBuy(g)!, other: Way = g.way === "keep" ? "fresh" : "keep";
  return (
    <>
      <div className="h-6" />
      <div className="px-4 pb-5">
        <h1 className="type-title mb-4" data-won={top.map((x) => x.who).join(" ")}>{top.length > 1 ? `${list(top.map((x) => NAMES[x.who]))} tied` : `${NAMES[s[0].who]} won by ${by}`}</h1>
        <Table season={season} g={g} now={now} n={season.episodes} />
        <h2 className="type-section mb-2.5 mt-6">Buy of the season</h2>
        <Best season={season} b={best} />
        {best.who !== "you" && (
          <>
            <h2 className="type-section mb-2.5 mt-5">Your best buy</h2>
            <Best season={season} b={bestBuy(g, "you")!} />
          </>
        )}
      </div>
      <Foot still={held}>
        <p className="mb-2 text-row font-semibold">{last[other] ? "Play again" : "Now the other way"}</p>
        <div className="grid gap-2">
          <Play onClick={() => start(other)}>{WAYS[other].name}</Play>
          <Play tone="quiet" onClick={() => start(g.way)}>This way again</Play>
        </div>
      </Foot>
    </>
  );
}
