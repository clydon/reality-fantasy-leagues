"use client";

// The played-out card on the Games page, and at the top of a show's own Games tab while nothing's going there (show/us/play-here.tsx: `tight`). (docs/PLAN-play.md, "One picker"; the user, 2026-12-26, of the page before this one: "I love this surprise me section".) One kind of game at a time, already
// played out by the engine on the show picked over it (new-game.tsx), with your couch in it, never past your own mark, on the show's picture. Surprise me deals another: none twice till they've
// all been round. Play it for real is Start a game's own page of it. Which kinds there are: lib/game/wall-kinds.ts; made ahead by server/what-ifs.ts.
//
// Nothing stands grey for long: its place is held only while what there is to draw is on its way. With nothing to draw, or nothing that comes, there's no card and the wall is next. (The same
// day, of a grey block left under a show nobody had played one on yet: "Then it suddenly stopped loading images.")
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronRight, RotateCcw } from "lucide-react";
import { m, AnimatePresence } from "@/new/ui/motion";
import * as Gallery from "@/lib/game/start-gallery/index.js";
import { wayName } from "@/lib/game/start-gallery/menu.js";
import { epName } from "@/lib/game/show-words";
import { openStartGame } from "../couch/start-game";
import { byEpisode, LONG_KINDS, whyWords } from "../couch/ready/ready";
import { useWhatIf, useWhatIfs, useWizardOptions, type CouchHub, type GameView, type HomeShow } from "../data";
import { useShow, type ShowData } from "../show/use-show";
import { useOn } from "../start/use-on";
import { FitLine } from "../ui/fit-line";
import { ShowArt } from "../ui/show-bar";
import { EASE, first, isBot, outAt, RunCard, useRun, type Run, type Seat } from "./run-card";

type Kind = { id: string; name: string; line: string };
const BASES = new Map(Gallery.BASES.map((b) => [b.id, b]));
const kindOf = (id: string): Kind | null => {
  const b = BASES.get(id);
  // One name end to end: what Start a game calls it, and what the game will be called.
  return b ? { id, name: wayName(id) ?? b.name, line: b.line ?? b.plain } : null;
};
/** How many episodes you've left on it, where its season's length is known. */
const leftOf = (s: HomeShow) => (s.episodeCount ? s.episodeCount - seen(s) : null);
/** How far you've seen. */
const seen = (s: HomeShow) => Math.min(s.seenThrough ?? s.latestAired, s.latestAired);
/** A show there's something to look back on, and something left to play it for: two episodes seen, on one that's a game, and not the last. */
export const canDeal = (s: HomeShow) => s.show.kind !== "sport" && s.ready !== false && (s.following || s.games.length > 0) && seen(s) >= 2 && leftOf(s) !== 0;

// ---------- one show ----------

/** Why this one, one line at 390: how it feels to play, then that it's new to you all where there's room to say it. A game whose own line has
 *  said how often already ("once an episode") doesn't say it again. */
const whyLine = (feel: string, fresh: string | null, line: string) => {
  if (/ an? \S+$/.test(feel) && line.includes(feel.match(/ an? \S+$/)![0])) return fresh ? `${fresh}.` : "";
  const one = /[?!.]$/.test(feel) ? feel : `${feel}.`;
  return fresh && one.length + fresh.length < 52 ? `${one} ${fresh}.` : one;
};
/** The ones about who goes home and who's still in, by the catalogue's own word (aboutLeaving). Where nobody's voted out this card has nothing to say of them: everybody right every episode, and
 *  "went home" with nobody over it. */
const GOING = new Set(Gallery.BASES.filter((b) => !b.stays && Gallery.aboutLeaving(b.spec)).map((b) => b.id));
/** What Start a game leads with where somebody goes home (start-gallery's goneHere): the card deals no other. */
const LEADS = new Set(Gallery.BASES.filter((b) => !b.gone).map((b) => b.id));
/** Of those, the ones you're out of when you miss. */
const STAYING = new Set(["outlast"]);
/** The kinds this phone has seen played on a show, oldest first: a visit opens on another one. A convenience of this browser's; with none
 *  kept, the wall's own order. */
const seenKey = (seasonId: string) => `gys_wall:${seasonId}`;
const readSeen = (seasonId: string): string[] => {
  try {
    const was: unknown = JSON.parse(window.localStorage.getItem(seenKey(seasonId)) ?? "[]");
    return Array.isArray(was) ? was.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const keepSeen = (seasonId: string, id: string) => {
  try {
    window.localStorage.setItem(seenKey(seasonId), JSON.stringify([...readSeen(seasonId).filter((x) => x !== id), id]));
  } catch {
    // Storage off: the wall's own order each time.
  }
};

/** What to deal next: a kind nobody on the couch has played first, never the one just seen, and none again till they've all been: then whichever was longest ago. Of the equals, what the show leads with in
 *  its order (`leads`); past those it's chance: it's a surprise. */
function dealFrom(ids: string[], o: { last: string | null; dealt: string[]; played: Set<string>; leads: string[] }): string | null {
  const pool = ids.filter((id) => id !== o.last);
  if (!pool.length) return ids.find((id) => id !== o.last) ?? ids[0] ?? null;
  const rank = (id: string) => (o.dealt.includes(id) ? 2 + o.dealt.lastIndexOf(id) / 100 : 0) + (o.played.has(id) ? 1 : 0);
  const best = Math.min(...pool.map(rank));
  const top = pool.filter((id) => rank(id) === best);
  return o.leads.find((id) => top.includes(id)) ?? top[Math.floor(Math.random() * top.length)];
}

/** Longer than this for its first card, and there isn't one: a phone with no signal gets the wall and not a grey block. */
const WAIT_MS = 9000;

/** `mine`: the couch's games, null till they're read. `hear`: told how to deal another while there's another to deal, for the buttons that do; what it gives back is called once there isn't. */
export function Surprise({ show, couchId, couch, mine, hear, onKnown, door = "games", tight = false }: { /** There's a card, or there's none to come: what stands under it can be drawn, where it'll stay. */ onKnown?: () => void; show: HomeShow; couchId: string; couch: number; mine: CouchHub["games"] | null; hear: (deal: () => void) => () => void; /** Where it stands, kept with a game it leads to. */ door?: string | null; /** Under a page's own head and over its tabs: its name smaller and its button straight under it, so both are in the first view. */ tight?: boolean }) {
  const seasonId = show.seasonId;
  const { data: list, isLoadingError: noList } = useWhatIfs(seasonId, couchId);
  const data = useShow(seasonId);
  const left = leftOf(show);
  // With two episodes to go or fewer, only what's a game in one or two.
  // (Not known yet is as if somebody leaves: a card's never dealt till the show's in.)
  const nobodyGoes = !!data.header && data.header.show.kind !== "competition";
  // One that wouldn't load isn't dealt again; two of them, with none up yet, and there's no card.
  const [failed, setFailed] = useState<string[]>([]);
  // What the show leads with, as Start a game's wall under it has it (the same read): dealt first, in its order. With no word of it, the kinds' own order.
  const wiz = useWizardOptions(seasonId, couchId, true, false, "here", null);
  const start = useOn(wiz.data, couchId);
  const said = !!start || !!wiz.error;
  const all = useMemo(() => (list?.kinds ?? []).map((k) => k.id).filter((id) => !(nobodyGoes ? GOING.has(id) : !LEADS.has(id)) && !failed.includes(id) && (left === null || left > 2 || !LONG_KINDS.has(id))), [list, left, nobodyGoes, failed]);
  const leads = useMemo(() => {
    const top: { id: string; why: string }[] = [];
    for (const place of start ? start.gm.leadsHere(start.input.pg, { from: start.input.from, to: null }, start.input.ep)?.leads ?? [] : []) {
      const x = place.find((y) => all.includes(y.id) && !top.some((t) => t.id === y.id));
      if (x) top.push(x);
    }
    return top;
  }, [start, all]);
  const ids = useMemo(() => [...leads.map((x) => x.id), ...all.filter((id) => !leads.some((x) => x.id === id))], [leads, all]);
  // Kinds the couch has played on this phone's read of its games: by name, as a game carries its kind's.
  const played = useMemo(() => new Set(Gallery.BASES.filter((b) => (mine ?? []).some((g) => g.name.toLowerCase().startsWith(b.name.toLowerCase()))).map((b) => b.id)), [mine]);
  // What earlier visits saw, and what this one's been dealt.
  const [was] = useState(() => readSeen(seasonId));
  const [dealt, setDealt] = useState<string[]>([]);
  const at = dealt[dealt.length - 1] ?? null;
  // The first card: one nobody here has played and this phone hasn't seen, in the wall's own order; once they've all been seen, the one seen
  // longest ago. Never the last visit's.
  // (Your games are read first: what you play already decides it, so nothing's dealt and then swapped.)
  const first = useMemo(() => (mine && said ? [...ids] : []).sort((a, b) => was.indexOf(a) - was.indexOf(b) || Number(played.has(a)) - Number(played.has(b)))[0] ?? null, [ids, was, played, mine, said]);
  // (Below: it has given up on a card here, so it asks for no more of them.)
  const [none, setNone] = useState(false);
  const id = data.header && !none ? (at ?? first) : null;
  const { data: got, isLoadingError: wont } = useWhatIf(seasonId, couchId, id);
  // What's on the screen: the one that's up stands till the one dealt after it is here.
  const [up, setUp] = useState<{ id: string; run: Run } | null>(null);
  const run = got ? (got as Run) : (up?.run ?? null);
  const on = got ? id : (up?.id ?? null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- held once it's here
    if (got && id) setUp({ id, run: got as Run });
  }, [got, id]);
  useEffect(() => {
    if (!wont || !id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the one that's up stays, or the next is tried for the first
    setFailed((f) => [...f, id]);
    setDealt((d) => d.filter((x) => x !== id));
  }, [wont, id]);
  // The one after, read while this one plays, so a deal is there at once.
  const [ahead, setAhead] = useState<string | null>(null);
  // It's this visit's from when it's up: a kind that comes in after it never takes its place.
  useEffect(() => {
    if (!got || !id) return;
    keepSeen(seasonId, id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- held once it's on the screen
    if (!dealt.length) setDealt([id]);
  }, [got, id, seasonId, dealt.length]);
  const next = ahead && ids.includes(ahead) && ahead !== id ? ahead : null;
  useWhatIf(seasonId, couchId, next);
  const pick = useCallback((last: string | null, was: string[]) => dealFrom(ids, { last, dealt: was, played, leads: leads.map((x) => x.id) }), [ids, played, leads]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chance: dealt after the card's up, never while drawing
    if (id && ids.length > 1) setAhead(pick(id, [...was, ...(dealt.length ? dealt : [id])]));
  }, [id, ids, dealt, pick, was]);
  const deal = () => {
    const to = next ?? pick(id, [...was, ...dealt]);
    if (to && id && to !== id) setDealt((d) => [...(d.length ? d : [id]), to]);
  };
  const now = useRef(deal);
  useEffect(() => {
    now.current = deal;
  });
  const kind = on ? kindOf(on) : null;
  const from = epName(data.words, (list?.through ?? seen(show)) + 1, "short");
  const play = () => openStartGame({ seasonId, couchId, ready: on, door });
  const card = !!kind && !!run && !!data.header && !!data.space;
  const another = card && ids.length > 1;
  useEffect(() => (another ? hear(() => now.current()) : undefined), [another, hear]);
  // Nothing to draw, or nothing that comes: no card for as long as this show's up, so one made a minute later doesn't push the wall along from under a thumb. It's there the next time.
  const nothing = !card && (noList || failed.length > 1 || (!!list && !ids.length));
  useEffect(() => {
    if (card || none) return;
    const t = setTimeout(() => setNone(true), nothing ? 0 : WAIT_MS);
    return () => clearTimeout(t);
  }, [card, none, nothing]);
  const known = card || nothing || none;
  useLayoutEffect(() => {
    if (known) onKnown?.();
  }, [known, onKnown]);
  if (nothing || none) return null;
  const art = (
    <>
      <ShowArt seasonId={`wall-b-${seasonId}`} artUrl={show.show.backdropUrl || show.show.artUrl} name={show.show.name} bare className="absolute inset-0 size-full opacity-60 blur-2xl" />
      <ShowArt seasonId={`wall-${seasonId}`} artUrl={show.show.backdropUrl || show.show.artUrl} name={show.show.name} bare className="absolute inset-x-0 top-0 h-[300px] w-full object-cover [mask-image:linear-gradient(180deg,#000_58%,transparent)]" />
    </>
  );
  return (
    <section aria-label="Played out for you" data-surprise-section={on ?? "none"} data-dealt={dealt.length} className={`relative ${tight ? "" : "mb-8 mt-3"}`}>
      {card ? (
        <div key={on} className={dealt.length > 1 ? "nd-dealt" : ""}>
          <Dealt run={{ ...run, name: kind.name, line: byEpisode(kind.line, data.words.episode.toLowerCase()) }} show={data} art={art} from={from} why={whyLine(leads.find((x) => x.id === kind.id)?.why ?? whyWords(kind.id, couch, data.words.episode.toLowerCase()), played.has(kind.id) || couch < 2 ? null : "Nobody here has played it", byEpisode(kind.line, data.words.episode.toLowerCase()))} onPlay={play} tight={tight} />
        </div>
      ) : (
        <div aria-busy data-surprise-waiting className={`mx-4 ${tight ? "h-[500px]" : "h-[620px]"} animate-pulse rounded-[4px] bg-card motion-reduce:animate-none`} />
      )}
    </section>
  );
}

// ---------- the card ----------

/** What it leaves open, in a few words: who goes next, who's on top. */
function endWords(run: Run): string {
  const g = run.weeks[run.weeks.length - 1], still = g.table.filter((x) => outAt(x) === null);
  const call = (x: Seat) => (x.you ? "You" : first(x.name));
  if (run.base === "guillotine" && still.length <= 2) {
    const who = [...still].sort((a, b) => +!!b.you - +!!a.you || +isBot(a) - +isBot(b)).map(call);
    return who.length === 2 ? `${who.join(" or ")} goes next` : who[0] === "You" ? "You're the last one in" : `${who[0]} outlasts everyone`;
  }
  if (run.base === "guillotine") {
    const low = still.reduce((a, b) => ((b.week ?? 0) < (a.week ?? 0) ? b : a));
    return low.you ? "You're next to go" : `${call(low)}'s closest to the blade`;
  }
  const ranked = [...g.table].sort((a, b) => (a.place ?? 99) - (b.place ?? 99)), lead = ranked[0], you = g.table.find((x) => x.you), tied = g.table.filter((x) => x.place === 1);
  const match = g.matchups?.last as { result?: string; points?: number; against?: number } | null | undefined;
  if (g.categories && match) return match.result === "win" ? "Again on Monday?" : `${first(g.table.find((x) => !x.you)?.name ?? "They")} takes it, ${match.against} to ${match.points}`;
  if (g.coop) return (g.coop as { lives: number }).lives ? `${(g.coop as { lives: number }).lives} lives left` : "Three misses. The show wins";
  if (tied.length > 1) {
    const who = tied.map(call).sort((a, b) => Number(b === "You") - Number(a === "You"));
    const them = `${who.slice(0, -1).join(", ")} and ${who[who.length - 1]}`;
    // A team's its place together; then a game somebody goes out of, by who hasn't; else it's a tie, which is all it is.
    if (tied[0].side && tied.every((x) => x.side?.id === tied[0].side!.id)) return `${them} are ahead`;
    if (tied.length === g.table.length) return STAYING.has(run.base) ? "Nobody's cracked" : "Everybody's tied";
    return STAYING.has(run.base) ? `${them} are still in` : `${them} are tied`;
  }
  // What's open: how far you are from whoever's just above you, or they from you.
  const unit = (n: number) => (g.season?.worth ? `$${Math.max(1, Math.round(n))}` : `${Math.round(n * 10) / 10}`);
  if (!you) return `${call(lead)}'s ahead`;
  if (lead.you) return ranked[1] ? `${call(ranked[1])} needs ${unit(you.total - ranked[1].total)} to catch you` : "";
  const above = ranked.filter((x) => (x.place ?? 99) < (you.place ?? 99)).at(-1) ?? lead;
  return `${unit(above.total - you.total)} to catch ${call(above)}`;
}

/** Who played it: the couch by how many they are, never a computer player. */
const names = (g: GameView) => {
  const others = g.table.filter((x) => !x.you && !isBot(x)).map((x) => first(x.name));
  return !others.length ? "you" : others.length === 1 ? `you and ${others[0]}` : others.length === 2 ? "you three" : `all ${others.length + 1} of you`;
};

/** A long name on two lines, split where it balances. */
const linesOf = (name: string) => {
  const w = name.split(" ");
  if (name.length < 14 || w.length < 2) return [name];
  const cut = w.map((_, i) => i).slice(1).sort((a, b) => Math.abs(w.slice(0, a).join(" ").length - name.length / 2) - Math.abs(w.slice(0, b).join(" ").length - name.length / 2))[0];
  return [w.slice(0, cut).join(" "), w.slice(cut).join(" ")];
};

/** One kind of game, played out. */
function Dealt({ run, show, art, from, why, onPlay, tight }: { run: Run; show: ShowData; art: ReactNode; /** "Ep 10", "Monday": where it would start for real. */ from: string; /** Why this one. */ why: string; onPlay: () => void; tight: boolean }) {
  const card = useRef<HTMLDivElement>(null);
  // It starts once its card is truly in sight.
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!card.current) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.55 });
    io.observe(card.current);
    return () => io.disconnect();
  }, []);
  const r = useRun(run, seen);
  const last = run.weeks[run.weeks.length - 1];
  const lines = linesOf(run.name);
  const sizes = lines.length > 1 ? [62, 56, 50, 45, 40] : [108, 100, 92, 84, 76, 70, 64, 58, 52, 47, 42];
  const play = (
    <button type="button" data-play-it onClick={onPlay} className={`nd-press mt-1 flex h-[58px] w-full items-center gap-3 px-4 bg-chyron text-chyron-foreground [clip-path:polygon(0_0,100%_0,calc(100%_-_13px)_100%,0_100%)]`}>
      <b className="type-tab flex-1 text-left" style={{ fontSize: 23 }}>
        Play it for real
      </b>
      <span className="type-row font-bold">from {from}</span>
      <ChevronRight className="mr-2 size-6" strokeWidth={2.75} aria-hidden />
    </button>
  );
  return (
    <section data-what-if={run.key} data-at={r.at} data-done={r.done || undefined} className="dark relative isolate text-white">
      <span aria-hidden className={`absolute inset-x-0 -z-10 top-0 block h-[372px] overflow-hidden [mask-image:linear-gradient(180deg,#000_56%,transparent)]`}>{art}</span>
      <span aria-hidden className={`absolute inset-x-0 -z-10 top-0 h-[372px] ${tight ? "bg-[linear-gradient(180deg,rgba(6,8,12,.2)_0%,rgba(11,14,21,.62)_26%,rgba(11,14,21,.86)_62%,var(--background)_100%)]" : "bg-[linear-gradient(180deg,rgba(6,8,12,.12)_0%,transparent_24%,rgba(11,14,21,.82)_62%,var(--background)_100%)]"}`} />
      <div className={`px-4 ${tight || lines.length > 1 ? "pt-[14px]" : "pt-[44px]"}`}>
        <h1 className="block w-full">
          {(tight ? [run.name] : lines).map((l) => (
            <span key={l} className="block w-full">
              <FitLine sizes={tight ? [64, 58, 52, 47, 42, 38, 34, 30] : sizes} className="type-title leading-[.86] [text-shadow:0_6px_30px_rgba(0,0,0,.45)]">
                {l}
              </FitLine>
            </span>
          ))}
        </h1>
        <p className="mt-2 type-row text-pretty [text-shadow:0_1px_10px_rgba(0,0,0,.8)]">
          {run.line ?? run.plain}
          {!tight && <span data-why className="mt-0.5 block type-small text-white/85">{why}</span>}
        </p>
      </div>
      <div ref={card}>
        {/* What the picture under it is, before anyone reads a place off it: never a game that's going on. */}
        <p data-made-up className={`${tight ? "mt-1.5" : "mt-3"} px-4 type-row font-bold`}>
          If {names(last)} had played <span className="font-semibold text-white/75">· made up</span>
        </p>
        <RunCard run={run} show={show} r={r} className="mt-2 px-4" />
      </div>
      <div className={`relative px-4 ${tight ? "mt-1.5" : "mt-2.5"}`}>
        {tight && play}
        <p className="flex min-h-[34px] items-center justify-between">
          <AnimatePresence mode="wait" initial={false}>
            <m.b key={r.done ? "end" : "run"} className="type-tab" style={{ fontSize: 22 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.24, ease: EASE }}>
              {r.done ? endWords(run) : ""}
            </m.b>
          </AnimatePresence>
          {r.done && (
            <button type="button" aria-label="Play it again" onClick={r.again} className="nd-press -my-2 -mr-2 grid size-11 place-items-center text-white/75">
              <RotateCcw className="size-5" aria-hidden />
            </button>
          )}
        </p>
        {!tight && play}
        <p className="mt-2 type-small text-white/75">
          {last.table.some((x) => x.team.length) ? "Teams dealt at random." : "A bot picked for you."}
          {run.bots ? ` ${run.bots} ${run.bots === 1 ? "bot" : "bots"}.` : ""}
        </p>
      </div>
    </section>
  );
}
