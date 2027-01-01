"use client";

// The watch along on an episode, working (docs/design-round/watch-along-one-spec.md): alone, with friends, and for anybody in a public lobby.
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Image as Picture, Play, X } from "lucide-react";
import { Table } from "../../sports/midgame/table";
import { FromFans } from "../../../play/room/foot";
import { colourField } from "../../sports/team-field";
import type { Fans } from "../../../play/room/fans";
import { asked, AskCast, CastRow, Ended, farOf, Foot, Head, Moments, Night, Photo, Riding, Stopped, Talk, With, type Line } from "./parts";
import { Card, Games, Lengths, Where, WithYou } from "./sheets";
import { ASKS, at, CAST, castOf, clock, firsts, gamesOf, GUESS, LENGTH, momentOf, MOMENTS, nameOf, rootFor, saidBy, signed, type Call, type Moment } from "./world";

const RING = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground";
export type Company = "alone" | "friends" | "public";
/** What had been called and said by then, in the evening as it's told. */
const NIGHT: Call[] = [
  { id: 1, who: "maggie-nestor", moment: "idol", t: at(14, 5) },
  { id: 2, who: "mike-pinsky", moment: "reward", t: at(24, 10) },
  { id: 3, who: "jelly-loblack", moment: "immunity", t: at(38, 12) },
];
export interface Begin {
  t: number;
  company: Company;
  /** Nothing called after this. */
  called?: number;
  open?: "games" | "where" | "who" | "fans" | "any" | "them" | `card:${string}`;
  /** The question that's up isn't answered yet. */
  asking?: boolean;
  typed?: string;
  keys?: boolean;
  state?: "on" | "paused" | "ended";
  hold?: number;
  /** Your face on these. */
  on?: string[];
  you?: [number, string][];
  /** Just called: its line has the way back. */
  fresh?: boolean;
  still?: boolean;
  /** The talk, read back this far. */
  from?: number;
}
const SAFE = /[^a-z ]/g;
/** What's typed, if it starts with somebody's name: them, and what they did if that's there too. */
function read(typed: string): { who: string; moment: string | null } | null {
  const w = typed.toLowerCase().replace(SAFE, "").trim();
  if (w.length < 3) return null;
  const c = CAST.find((x) => w === x.name.toLowerCase().slice(0, w.length) || w.startsWith(`${x.name.toLowerCase()} `));
  if (!c) return null;
  const rest = w.slice(c.name.length).trim();
  const m = rest ? MOMENTS.find((x) => x.said.includes(rest) || rest.split(" ").every((y) => x.said.includes(y))) : null;
  return rest && !m ? null : { who: c.id, moment: m?.id ?? null };
}

export function Show({ begin: b }: { begin: Begin }) {
  const friends = b.company === "friends", open = b.company === "public";
  const [t, setT] = useState(b.t);
  const [state, setState] = useState(b.state ?? "on");
  const [every, setCalls] = useState<Call[]>(() => (open ? [] : NIGHT.filter((x) => x.t <= (b.called ?? b.t))));
  const [last, setLast] = useState<number | null>(() => (b.fresh ? (NIGHT.filter((x) => x.t <= (b.called ?? b.t)).at(-1)?.id ?? null) : null));
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const now = asked(b.t)?.id;
    const all: Record<string, string> = { tell: "no", imm: GUESS.immunity };
    return Object.fromEntries(Object.entries(all).filter(([id]) => ASKS.find((a) => a.id === id)!.t <= b.t && !(b.asking && id === now)));
  });
  const [skipped, setSkipped] = useState<string[]>([]);
  const [sheet, setSheet] = useState(b.open && b.open !== "fans" ? b.open : null);
  const [tapped, setTapped] = useState(b.t);
  const [typed, setTyped] = useState(b.typed ?? "");
  const [typing, setTyping] = useState(!!b.keys);
  const [faces, setFaces] = useState<ReadonlySet<string>>(new Set(b.on ?? []));
  const [said, setSaid] = useState<Line[]>(() => (b.you ?? []).map(([s, text]) => ({ id: `y${s}`, t: s, kind: "you", text })));
  const [fans, setFans] = useState<Fans>({ off: [], often: "every" } as Fans);
  const [unfolded, setUnfolded] = useState(false);
  const [length, setLength] = useState(LENGTH);
  const [can, setCan] = useState(true);
  const [rated, setRated] = useState(false);

  useEffect(() => {
    if (b.still || state !== "on") return;
    const id = window.setInterval(() => setT((x) => (x + 1 >= LENGTH ? (setState("ended"), LENGTH) : x + 1)), 1000);
    return () => window.clearInterval(id);
  }, [b.still, state]);

  // Gone back: what was scored after here waits till you're there again.
  const calls = useMemo(() => every.filter((x) => x.t <= t), [every, t]);
  const rows = useMemo(() => gamesOf(calls, friends), [calls, friends]);
  const was = useMemo(() => firsts(gamesOf([], friends)), [friends]);
  const root = rootFor(calls);
  const ask = open || state === "ended" ? null : asked(t);
  const up = ask && !answers[ask.id] && !skipped.includes(ask.id) ? ask : null;
  const settled = calls.find((x) => x.moment === "immunity");
  const riding = answers.imm && !settled ? answers.imm : null;
  const typedFor = open ? null : read(typed);
  const hears = !(fans as Fans & { none?: true }).none && !fans.off.includes("survivor");

  const lines = useMemo(() => {
    const all: Line[] = saidBy(t, friends, friends || fans.often === "all").filter((x) => x.kind !== "reddit" || (hears && (fans.often !== "best" || x.best || x.faces)));
    const mine: Line[] = calls.map((x) => {
      const theirs = all.find((y) => y.kind === "theirs" && y.cast === x.who && y.moment === x.moment);
      const g = answers.imm;
      return { id: `c${x.id}`, t: x.t, kind: "call", call: x, also: theirs?.kind === "theirs" ? theirs.who : null, settles: x.moment === "immunity" && g ? (g === x.who ? `You guessed ${castOf(g).name}. You were right.` : `You guessed ${castOf(g).name}.`) : null };
    });
    const had: Line[] = answers.tell ? [{ id: "a-tell", t: ASKS[0].t, kind: "asked", ask: ASKS[0], mine: answers.tell }] : [];
    const out = [...all.filter((x) => x.kind !== "theirs" || !calls.some((y) => y.who === x.cast && y.moment === x.moment)), ...mine, ...had, ...said.filter((x) => x.t <= t)].sort((a, z) => a.t - z.t);
    if (!friends || unfolded) return out;
    // With a friend talking: a stretch of Reddit is its best few, and any somebody here put their face on.
    // What's left out is counted once there's enough of it, so the count isn't a line between every two things said.
    const done: Line[] = [];
    let left = 0;
    for (let i = 0; i < out.length; ) {
      let j = i;
      while (j < out.length && out[j].kind === "reddit") j++;
      if (j === i) {
        done.push(out[i++]);
        continue;
      }
      const run = out.slice(i, j) as Extract<Line, { kind: "reddit" }>[];
      const keep = new Set([...run.filter((x) => x.faces || faces.has(x.id)), ...run.filter((x) => x.best).slice(0, 3)].map((x) => x.id));
      if (run.length - keep.size <= 2) done.push(...run);
      else {
        done.push(...run.filter((x) => keep.has(x.id)));
        left += run.length - keep.size;
        if (left > 8) {
          done.push({ id: `fold-${run[0].id}`, t: run[0].t, kind: "fold", n: left, alone: !keep.size });
          left = 0;
        }
      }
      i = j;
    }
    return done;
  }, [t, friends, calls, answers, said, fans, hears, unfolded, faces]);

  const score = (m: Moment, whose: string[], when = tapped) => {
    const id = Date.now();
    setCalls((x) => [...x, ...whose.map((who, i) => ({ id: id + i, who, moment: m.id, t: when }))].sort((a, z) => a.t - z.t));
    setLast(id + whose.length - 1);
    setSheet(null);
    setTyped("");
  };
  const pick = (who: string | null) => {
    setTapped(t);
    setSheet(who ? `card:${who}` : "any");
  };
  const send = () => {
    if (!typed.trim()) return;
    setSaid((x) => [...x, { id: `y${Date.now()}`, t, kind: "you", text: typed.trim() }]);
    setTyped("");
  };
  const here = friends ? [{ who: "dev", t }, { who: "rose", t: t - 251 }] : [];
  const by = open ? <With who={[]} words="31 watching" /> : friends ? <With who={["dev", "rose"]} words="Rose is 4 min behind" short="4 min behind" /> : <With who={[]} words="Just you" />;
  const title = <b className="type-caption block whitespace-nowrap text-num">Episode 9</b>;
  const reddit = <FromFans subs={[{ team: "survivor", sub: "survivor", color: "ff4500" }]} fans={fans} onFans={setFans} />;
  const leave = () => {};

  return (
    <div data-screen="show" data-state={state} className="absolute inset-0 flex flex-col overflow-hidden bg-background text-foreground">
      {state === "paused" ? (
        <Stopped title="Episode 9" by={by} time={clock(t)} done="finish Episode 9" onGo={() => setState("on")} onDone={() => setState("ended")} onLeave={leave} />
      ) : state === "ended" ? (
        <Ended title="Episode 9 ended" by={by} results={open ? "Back to the lobby" : "See the results"} over="Not over yet?" onResults={() => {}} onOver={() => setState("on")} onLeave={leave} />
      ) : (
        <Head title={title} by={by} time={clock(t)} far={farOf(t)} marks={calls.map((x) => farOf(x.t))} ground={colourField("#8c1118", "rest")} onWho={() => setSheet("who")} onTime={() => setSheet("where")} onPause={() => setState("paused")} onLeave={leave} />
      )}
      {!typing && (open ? (
        <Night lead="Your 3 guesses" up={null} of={0} was={0} root={state === "ended" ? null : { who: <Photo c={castOf("sharonda-cox")} className="size-11" />, name: "Sharonda", games: 3 }} onOpen={() => setSheet("games")} />
      ) : (
        <Night up={firsts(rows)} of={rows.length} was={was} ring={!!last} root={state !== "ended" && root && { who: <Photo c={castOf(root.who)} className="size-11" />, name: castOf(root.who).name, games: root.games }} onOpen={() => setSheet("games")} />
      ))}
      {state === "ended" && !rated && !open && (
        <button type="button" data-rate onClick={() => setRated(true)} className={`nd-press mx-3 mt-2.5 flex h-14 flex-none items-center gap-3 rounded-[4px] bg-plate px-3.5 text-left text-plate-foreground ${RING}`}>
          <b className="type-caption min-w-0 flex-1 text-num">How was it?</b>
          <span className="flex items-center gap-2 text-row font-bold"><Picture className="size-5" aria-hidden />Pick a GIF</span>
        </button>
      )}
      {up?.kind === "pair" && (
        <div data-ask={up.id} className="mt-2.5 flex-none">
          <Table
            id={up.id} lead={up.lead} ask={up.ask} mark={null} league="" bet={null} phase="ask" me={{ who: "jo", name: "You" }}
            answers={up.answers!.map(([value, label], i) => ({ value, label, pc: null, tint: i ? "5089c9" : "a76bb0" }))}
            on={[]} waiting={friends ? Object.keys(up.said).map((w) => ({ who: w, name: nameOf(w) })) : []}
            onAnswer={(v) => setAnswers((x) => ({ ...x, [up.id]: v }))} onSkip={() => setSkipped((x) => [...x, up.id])}
          />
        </div>
      )}
      {up?.kind === "cast" && <AskCast a={up} mine={null} onSay={(who) => setAnswers((x) => ({ ...x, [up.id]: who }))} onSkip={() => setSkipped((x) => [...x, up.id])} />}
      {riding && !up && state !== "ended" && !typing && <Riding c={castOf(riding)} words="for immunity" others={friends ? Object.entries(ASKS[1].said).filter(([, v]) => v === riding).map(([w]) => w) : []} />}
      <Talk from={b.from} lines={lines} faces={faces} friends={friends} last={last} onUnfold={() => setUnfolded(true)}
        onFace={(id) => setFaces((x) => ((n) => (n.has(id) ? n.delete(id) : n.add(id), n))(new Set(x)))}
        onUndo={() => (setCalls((x) => x.filter((y) => y.id !== last)), setLast(null))}
        onToo={(x) => score(momentOf(x.moment), [x.cast], x.t)} />
      {open ? null : typedFor ? (
        <Typed t={t} calls={calls} who={typedFor.who} moment={typedFor.moment} onScore={(m) => score(m, [typedFor.who], t)} onMore={() => pick(typedFor.who)} />
      ) : (
        <CastRow asking={up?.kind === "cast"} tonight={(id) => (calls.some((x) => x.who === id) ? calls.filter((x) => x.who === id).reduce((n, x) => n + momentOf(x.moment).points, 0) : null)} out={calls.find((x) => x.moment === "out")?.who ?? null} onPick={pick} onAny={() => pick(null)} />
      )}
      <Foot says={friends ? "Tell Rose and Dev" : "Say something"} typed={typed} onType={setTyped} onSend={send} reddit={reddit} emoji={open ? ["😂", "😱", "👏", "🔥", "💀"] : null} />
      {b.keys && typing && <Keys onShut={() => setTyping(false)} />}
      {sheet === "games" && <Games rows={rows} sips={open ? null : 3} onClose={() => setSheet(null)} />}
      {sheet === "where" && <Where t={t} length={length} onMove={(n) => setT((x) => Math.max(0, Math.min(LENGTH, x + n)))} onLength={setLength} onClose={() => setSheet(null)} />}
      {sheet === "who" && <WithYou t={t} here={here} can={can} onCan={() => setCan(!can)} onGo={(x) => (setT(x), setSheet(null))} onClose={() => setSheet(null)} />}
      {sheet === "any" && <Card who={null} t={tapped} calls={calls} onScore={score} onClose={() => setSheet(null)} />}
      {sheet === "them" && <Card who={null} t={tapped} calls={calls} start={{ what: "reward", whose: ["mike-pinsky", "eric-macksoud", "lewis-kelly"] }} onScore={score} onClose={() => setSheet(null)} />}
      {sheet?.startsWith("card:") && <Card who={sheet.slice(5)} t={tapped} calls={calls} onScore={score} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** What's typed is somebody: their card, over the keys. */
function Typed({ t, calls, who, moment, onScore, onMore }: { t: number; calls: Call[]; who: string; moment: string | null; onScore: (m: Moment) => void; onMore: () => void }) {
  const c = castOf(who), m = moment ? momentOf(moment) : null;
  return (
    <div data-typed={who} className="flex-none border-t border-border px-3 pb-1 pt-2.5">
      {m ? (
        <button type="button" data-moment={m.id} onClick={() => onScore(m)} className={`nd-press flex h-[62px] w-full items-center gap-3 rounded-[4px] bg-secondary pl-2 pr-4 text-left ${RING}`}>
          <Photo c={c} className="size-[46px]" />
          <b className="min-w-0 flex-1 text-body font-bold leading-tight">{c.name} {m.said}</b>
          <span className="text-row font-bold">Score it</span>
          <span className="type-num text-num">{signed(m.points)}</span>
        </button>
      ) : (
        <span className="grid grid-cols-[62px_1fr] gap-2.5">
          <span className="text-center">
            <Photo c={c} className="h-[74px] w-full" />
            <b className="mt-1 block text-detail font-bold leading-4">{c.name}</b>
          </span>
          <Moments t={t} calls={calls} who={who} few={3} onScore={onScore} onMore={onMore} />
        </span>
      )}
    </div>
  );
}
/** A phone's keys, for a picture. */
function Keys({ onShut }: { onShut: () => void }) {
  return (
    <button type="button" aria-label="Keys" onClick={onShut} className="block w-full flex-none bg-[#14171f] px-1 pb-3 pt-2 text-left">
      {["qwertyuiop", "asdfghjkl", "zxcvbnm"].map((row) => (
        <span key={row} className="mb-1.5 flex justify-center gap-1">
          {[...row].map((k) => <i key={k} className="grid h-[44px] w-[8.8%] place-items-center rounded-[5px] bg-[#2a2f3b] text-body not-italic">{k}</i>)}
        </span>
      ))}
      <span className="flex justify-center gap-1"><i className="h-[44px] w-[16%] rounded-[5px] bg-[#20242e]" /><i className="h-[44px] w-[56%] rounded-[5px] bg-[#2a2f3b]" /><i className="h-[44px] w-[20%] rounded-[5px] bg-[#20242e]" /></span>
    </button>
  );
}

/* ---- Before, and after ---- */
const SETS: [string, string[] | string | null][] = [
  ["Fantasy league", ["jelly-loblack", "maggie-nestor", "devin-way"]], ["Head to head", ["jelly-loblack", "maggie-nestor", "thien-an-nguyen"]],
  ["Survival pool", ["sharonda-cox"]], ["Who’s going home", ["carter-krull"]],
  ["Betting pool", "100 on Carter"], ["Outlast", ["jelly-loblack", "sharonda-cox", "mike-pinsky"]],
  ["Pick a few", ["jelly-loblack", "sharonda-cox", "mike-pinsky"]], ["Three guesses", ["carter-krull", "devin-way", "mike-pinsky"]],
  ["Bingo", "Your 9 squares"], ["Season guesses", ["jelly-loblack"]],
];
/** Ten games, how long it is, and go. One phone. */
export function Start({ unset = null, friends = false, onGo }: { unset?: string | null; friends?: boolean; onGo?: () => void }) {
  const [length, setLength] = useState(LENGTH);
  const sets = [...SETS].sort((a, z) => Number(z[0] === unset) - Number(a[0] === unset));
  return (
    <div data-screen="start" className="absolute inset-0 flex flex-col overflow-hidden bg-background text-foreground">
      <div className="flex h-[76px] flex-none items-center gap-3 px-3">
        <span className="grid size-11 flex-none place-items-center rounded-full bg-card"><X className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <b className="type-title block text-headline-card leading-none">Episode 9</b>
          <With who={friends ? ["dev", "rose"] : []} words={friends ? "Friends can join you" : "Just you"} />
        </span>
      </div>
      <b className="flex-none px-3 pb-2 pt-1 text-row font-bold">Your picks lock when you start</b>
      <div data-locks className="mx-3 grid max-h-[372px] min-h-[310px] flex-1 auto-rows-fr grid-cols-2 gap-px overflow-hidden rounded-[4px] bg-border">
        {sets.map(([name, what]) => (
          <button key={name} type="button" data-lock={name} className={`nd-press flex min-h-[62px] min-w-0 flex-col justify-center bg-card pl-3 pr-2 text-left ${RING}`}>
            <b className={`text-body-small font-bold leading-tight ${name === unset ? "" : "text-muted-foreground"}`}>{name}</b>
            <span className="mt-1.5 flex h-6 items-center gap-1 text-row font-semibold">
              {name === unset ? <><i aria-hidden className="size-2 rounded-full bg-foreground" /><b className="ml-0.5 font-bold">Pick now</b><ChevronRight className="size-4" aria-hidden /></> : typeof what === "string" ? what : what!.map((x) => <Photo key={x} c={castOf(x)} className="size-6" />)}
            </span>
          </button>
        ))}
      </div>
      <b className="flex-none px-3 pb-2 pt-4 text-row font-bold">How long is it?</b>
      <div role="radiogroup" aria-label="How long is it?" className="mx-3 flex-none"><Lengths length={length} onLength={setLength} /></div>
      <div className="mt-auto flex-none px-3 pb-3 pt-3">
        <button type="button" data-start onClick={onGo} className="nd-press flex h-[62px] w-full items-center justify-center gap-3 rounded-[3px] bg-chyron type-caption text-num text-chyron-foreground focus-visible:outline-2 focus-visible:outline-foreground">
          <Play className="size-6 fill-current" strokeWidth={0} aria-hidden />
          Start with your TV
        </button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {["I’m part way through", "I’ve seen it"].map((x) => <button key={x} type="button" className={`nd-press h-12 rounded-[3px] bg-card text-row font-bold ${RING}`}>{x}</button>)}
        </div>
      </div>
    </div>
  );
}

/** The way back in, wherever the app has the episode: part way through it's Watch; finished, the results. */
export function Doors() {
  return (
    <div data-screen="doors" className="absolute inset-0 flex flex-col gap-8 bg-background px-4 pt-8 text-foreground">
      <section>
        <b className="block text-row text-muted-foreground">You paused at 41:20</b>
        <button type="button" className="nd-press mt-2 flex h-16 w-full items-center gap-3 rounded-[3px] bg-chyron px-4 text-left text-chyron-foreground">
          <Play className="size-7 fill-current" strokeWidth={0} aria-hidden />
          <b className="type-caption flex-1 text-num">Watch Episode 9</b>
          <b className="type-num text-num-lead">41:20</b>
        </button>
      </section>
      <section>
        <b className="block text-row text-muted-foreground">You finished it</b>
        <button type="button" className={`nd-press mt-2 flex h-16 w-full items-center gap-3 rounded-[3px] bg-secondary px-4 text-left outline-1 -outline-offset-1 outline-edge ${RING}`}>
          <b className="type-caption flex-1 text-num">See Episode 9’s results</b>
          <ChevronRight className="size-6" aria-hidden />
        </button>
      </section>
    </div>
  );
}
