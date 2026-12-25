"use client";

// The lobby (docs/design-round/guests-shape.md, "The door"): one page for everyone in a room before it starts, the host's and a guest's. The
// letters, whoever's come standing on the two teams' fields, the warm-up, and something to do while they wait: climb on each other. When the
// host starts it the fields part on the game. Local development only.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, ChevronsUpDown, DoorClosed, Eye, EyeOff, Layers2, MessageSquare, RefreshCw, Send, Settings2, Users } from "lucide-react";
import { Sheet } from "../../ui/sheet";
import { Crowned, Pet } from "./pet";
import { Bar, Crowd, Fields, Fit, heightOf, tallest, topOfPile, useFilm, type Piles } from "./room";
import { SAID, TILE, whoCan, type GameId } from "./games";
import { LobbyPeople, Person } from "./people";
import { How, JOIN, Playing } from "./playing";
import { LobbyTalk, talkOf, type Spoken } from "./lobby-talk";
import { crownsOf, roomSays, runsOf, sideOf, tableOf, type Question } from "./trivia";
import { Asked, Floors, Front1, RootFace, RootFor, SidesLine, type Rooting } from "./trivia-parts";
import type { Guest, Night } from "./night";

export const LETTERS = "KQRM";
/** A question's time, and how long its answer's up. (Twelve seconds in a real lobby; the films have half.) */
const ASK_MS = 5600;
const OVER_MS = 4300;
/** What it really is, so what's said of how long somebody took is true of a real one. */
const REAL_S = 12;
/** Nobody sees where anybody's going till the time's up, only who's still thinking. Then they run, first to tap first, and then the floor goes. */
const SETTLE_MS = 350;
const NONE: ReadonlySet<string> = new Set();
type SetId = "watching" | "door";
const SETS: { id: SetId; label: string; values: string[]; /** Only a show's: a live game is watched live. */ show?: boolean }[] = [
  { id: "watching", label: "Watching", values: ["Live", "Press play", "Any time"], show: true },
  { id: "door", label: "New people", values: JOIN.map((x) => x[1]) },
];

/** A show's warm-up has two answers, where a game's has two teams. */
const YESNO = ["Yes", "No"].map((x, i) => ({ id: x, name: x, short: x, abbr: x, color: "3c4043", home: !!i }));
/** The toy, as the films play it: who gets onto whom, and when. */
const CLIMBS: [ms: number, who: number, onto: number][] = [[2600, 4, 2], [3300, 6, 4], [3900, 3, 8], [4600, 9, 3], [5400, 7, 6], [6100, 5, 7], [6900, 10, 9], [7600, 11, 10]];

export function Lobby({ night, room, name = "Sam", film = false, host = false, n, tools = false, changed = false, far = false, show = false, pre = false, answered = false, counting = false, joining = false, under, game: first = "calls", picking = null, people = false, keys = false, onStart, out: outs = [], who = false, quiz = null, quizAt = 0, quizOver = false, root: rooted = null, rootFace = null, onCrown, talk: chatty = false, chatOpen = false, about = null, typed = "" }: { /** Trivia while you wait; a still is on one question, before or after it's over. */ quiz?: Question[] | null; quizAt?: number; quizOver?: boolean; /** Whose side you're on, said on the way in. */ root?: Rooting | null; /** On a show, a person. */ rootFace?: { name: string | null; photo: string | null } | null; /** Whoever has the crown as it starts. */ onCrown?: (ids: string[]) => void; /** They're talking: by the clock in a film, all of it in a still. */ talk?: boolean; chatOpen?: boolean; /** Opened on somebody. */ about?: string | null; /** What's half typed. */ typed?: string; /** Left out of the draft; and the host's list opened on it. */ out?: string[]; who?: boolean; /** What the host's added to the calls. */ game?: GameId; /** Opened on what to play, or on making a season of it. */ picking?: "game" | "season" | "how" | null; /** Opened on who's here. */ people?: boolean; /** The host's gone and it's yours to start. */ keys?: boolean; /** What starts, once it's counted down. */ onStart?: (g: GameId) => void;  /** Somebody who's just put the letters in: the rest are here already. */ joining?: boolean; /** Before kickoff. */ pre?: boolean; /** Nearly everyone's said a side. */ answered?: boolean; /** The host's just started it. */ counting?: boolean; /** The game, under the fields: what they part on. */ under?: ReactNode; night: Night; room: Guest[]; name?: string; film?: boolean; host?: boolean; /** How many are here, where it isn't filmed. */ n?: number; tools?: boolean; changed?: boolean; /** A game nobody's asking who'll win. */ far?: boolean; /** Survivor, that Wednesday, for a game. */ show?: boolean }) {
  const t = useFilm(film, 60);
  const you = room.find((g) => g.you)!;
  const [taken, setTaken] = useState<string[]>(keys ? ["g:sam"] : []);
  const all = useMemo(() => [you, ...room.filter((g) => !g.you)], [room, you]);
  // In the films people come in over four seconds, however many; a guest walks into a room that has some already.
  const crowd = all.length > 12;
  const here = useMemo(() => all.slice(0, film && !pre && !joining ? Math.min(all.length, (host ? 1 : 5) + Math.max(0, Math.floor((t - (host ? 1500 : 500)) / Math.min(330, 4200 / all.length)))) : (n ?? all.length)).filter((g) => !taken.includes(g.id)), [all, film, pre, joining, host, t, n, taken]);
  const [on, setOn] = useState<Piles>({});
  const [hops, setHops] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<0 | 1 | null>(answered ? you.side : null);
  // The others say who wins in their own time.
  const said = useMemo(() => {
    const piled = new Set(Object.entries(on).flat());
    if (answered) return new Set(here.filter((g, i) => g.you || i % 9 !== 4).map((g) => g.id));
    const some = film ? here.filter((g, i) => !g.you && t > (crowd ? 2400 : 5200) + i * Math.min(420, 4200 / all.length)) : mine != null ? here.filter((g, i) => !g.you && i % 3 !== 1) : [];
    return some.length || mine != null ? new Set([...some.map((g) => g.id).filter((id) => !piled.has(id)), ...(mine != null ? [you.id] : [])]) : null;
  }, [answered, film, crowd, all.length, here, t, mine, you.id, on]);
  const placed = useMemo(() => here.map((g) => (g.you && mine != null ? { ...g, side: mine } : g)), [here, mine]);
  const [set, setSet] = useState<Partial<Record<SetId, number>>>(changed ? { watching: 2 } : {});
  const [open, setOpen] = useState(tools);
  const [big, setBig] = useState(false);
  const [game, setGame] = useState<GameId>(first);
  const [sheet, setSheet] = useState<"game" | "season" | "how" | "people" | null>(people ? "people" : picking);
  const [one, setOne] = useState<Guest | null>(null);
  const [out, setOut] = useState(outs);
  const [short] = useState(() => typeof window !== "undefined" && window.innerHeight < 740);
  // Trivia: a question, a few seconds to stand on an answer, a few to see. Nobody starts it and nobody has to play.
  const [side, setSide] = useState<Rooting | null>(rooted);
  const [answers, setAnswers] = useState<Record<number, { a: 0 | 1; ms: number }>>(() => (quiz && !film ? Object.fromEntries(quiz.slice(0, quizAt + 1).map((q, i) => [i, { a: (i % 4 === 2 ? 1 - q.right : q.right) as 0 | 1, ms: 2600 }])) : {}));
  const says = useMemo(() => (quiz ? roomSays(all, quiz, ASK_MS) : null), [quiz, all]);
  const RUN_MS = runsOf(all.map((g, i) => [g.id, i])).whole + SETTLE_MS;
  const each = ASK_MS + RUN_MS + OVER_MS;
  const qi = quiz ? Math.min(quiz.length - 1, film ? Math.floor(t / each) : quizAt) : 0;
  const into = film ? t % each : quizOver ? ASK_MS + RUN_MS : ASK_MS * 0.55;
  const run = into >= ASK_MS;
  const over = into >= ASK_MS + RUN_MS;
  const playing = !!quiz && (side != null || show);
  const went = useMemo(() => {
    if (!says || !quiz) return null;
    const m = new Map(says);
    m.set(you.id, quiz.map((_, i) => answers[i] ?? null));
    return m;
  }, [says, quiz, answers, you.id]);
  const tapped = useMemo(() => (playing && went ? [...went].flatMap(([id, xs]): [string, number][] => (xs[qi] ? [[id, xs[qi]!.ms]] : [])) : []), [playing, went, qi]);
  const runs = useMemo(() => runsOf(tapped), [tapped]);
  const goneBy = run ? [...runs.at].filter(([, at]) => into - ASK_MS >= at).map(([id]) => id) : [];
  const goneKey = goneBy.length;
  const running = useMemo(() => (playing && run ? { order: [...runs.at].sort((a, b) => a[1] - b[1]).map(([id]) => id), gone: new Set([...runs.at].sort((a, b) => a[1] - b[1]).slice(0, goneKey).map(([id]) => id)) } : null), [playing, run, runs, goneKey]);
  const stood = useMemo(() => {
    const m = new Map<string, 0 | 1>();
    if (playing && went && run) for (const [id, xs] of went) if (xs[qi]) m.set(id, xs[qi]!.a);
    return m;
  }, [playing, went, qi, run]);
  // Grey till they've tapped, and all the way through for whoever never does.
  const inBy = tapped.filter(([, ms]) => run || ms <= into).length;
  const grey = useMemo(() => (playing ? new Set(all.map((g) => g.id).filter((id) => !tapped.some(([x, ms]) => x === id && (run || ms <= into)))) : null), [playing, all, tapped, inBy, run]); // eslint-disable-line react-hooks/exhaustive-deps -- `into` only by who it's let in
  const still = playing && !run ? tapped.filter(([, ms]) => ms > into).map(([id]) => all.find((g) => g.id === id)!) : [];
  const nameOf = (g: Guest) => (g.you ? "you" : g.name);
  const slow = runs.last && running?.gone.has(runs.last) ? { id: runs.last, text: `${all.find((g) => g.id === runs.last)!.you ? "You" : all.find((g) => g.id === runs.last)!.name}, ${Math.max(1, Math.round((tapped.find(([id]) => id === runs.last)![1] / ASK_MS) * REAL_S))} seconds` } : null;
  // Whoever's answered hops, where they are.
  const inOnes = playing && went && !run ? [...went].filter(([id, xs]) => xs[qi] && (id === you.id || xs[qi]!.ms <= into)).map(([id]) => id) : [];
  const score = useMemo(() => (went && quiz ? tableOf(went, quiz, qi + (over ? 1 : 0)) : []), [went, quiz, qi, over]);
  const crowns = useMemo(() => new Set(crownsOf(score)), [score]);
  const falls = useMemo(() => Object.fromEntries([...(went ?? [])].map(([id, xs]) => [id, xs.slice(0, qi).filter((x, i) => x && x.a !== quiz![i].right).length])), [went, qi, quiz]);
  const share = (k: Rooting) => sideOf(score, (id) => (id === you.id ? side === k : (all.findIndex((g) => g.id === id) % 6 === 4 ? -1 : all.find((g) => g.id === id)?.side) === k));
  // What's been said: everybody's by the film's clock, and yours.
  const script = useMemo(() => (chatty ? talkOf(all, show) : []), [chatty, all, show]);
  const [yours, setYours] = useState<Spoken[]>([]);
  const lines = useMemo(() => [...script.filter((x) => (film ? x.ms <= t : true)), ...yours].filter((x) => here.some((g) => g.id === x.who)).sort((a, b) => a.ms - b.ms), [script, film, t, yours, here]);
  const [list, setList] = useState(chatOpen);
  const [read, setRead] = useState(0);
  // In a bubble for five seconds; a still has the last two.
  const up = lines.filter((x) => (film ? t - x.ms < 5000 : true)).slice(-2);
  const [text, setText] = useState(typed);
  const say = () => {
    if (!text.trim()) return;
    setYours((y) => [...y, { ms: film ? t : 1e6 + y.length, who: you.id, text: text.trim(), at: "Now" }]);
    setText("");
  };
  // Whoever you hopped on last: named where the hint was, and one tap from who they are.
  const [last, setLast] = useState<string | null>(null);
  const near1 = last ? here.find((g) => g.id === last) : null;
  const [first1] = useState(() => (about ? (all.find((g) => g.name === about) ?? null) : null));
  const [asked, setAsked] = useState<Guest | null>(first1);
  const saidBy = (id: string) => lines.filter((x) => x.who === id).map((x) => ({ at: x.at, text: x.text }));
  const done = useRef(0);
  // The others at play (the film's): each climbs whoever's on top of the pile they tapped.
  useEffect(() => {
    if (!film || crowd || pre) return;
    while (done.current < CLIMBS.length && t > CLIMBS[done.current][0]) {
      const [, w, o] = CLIMBS[done.current++];
      const [a, b] = [all[w], all[o]];
      if (!quiz && a && b && here.includes(a) && here.includes(b)) setOn((m) => climb(m, a.id, b.id));
    }
  }, [film, crowd, pre, quiz, t, all, here]);
  // The host's yellow: three, two, one, and the two fields part on the game.
  const [going, setGoing] = useState(counting);
  const s = useFilm(going && film, 50);
  const tick = going ? (film ? 3 - Math.floor(s / 1000) : 3) : null;
  const parted = tick != null && tick <= 0;
  useEffect(() => {
    if (!parted || !onStart) return;
    onCrown?.([...crowns]);
    const id = setTimeout(() => onStart(game), 700);
    return () => clearTimeout(id);
  }, [parted, onStart, onCrown, crowns, game]);
  const hide = going ? "invisible" : "";
  // Once you've said a side, only that side's people: where someone stands is what they said.
  const near = (id: string) => mine == null || (!!said?.has(id) && placed.find((g) => g.id === id)?.side === mine);
  const tap = (id: string) => (id === you.id || !near(id) ? (setHops((h) => ({ ...h, [you.id]: (h[you.id] ?? 0) + 1 })), setOn((m) => off(m, you.id)), setLast(id === you.id ? null : id)) : (setOn((m) => climb(m, you.id, id)), setLast(id)));
  const pick = (k: 0 | 1) => (setMine(k), setOn((m) => off(m, you.id)));
  const high = tallest(on);
  const [away, home] = night.sides;
  const at = night.plays[night.drop?.i ?? 0];
  const own = set.watching === 2;
  const scores = far ? [38, 3] : [away, home].map((s) => at.score[s.id] ?? 0);
  // Who wins is a question while it's within two touchdowns; past that, who scores next still is.
  const ask = Math.abs(scores[0] - scores[1]) <= 16 ? "Who wins? Just a warm-up" : "Who scores next? Just a warm-up";
  const strip = <Strip sets={SETS.filter((x) => show || !x.show)} set={set} onSet={(id, of) => setSet({ ...set, [id]: ((set[id] ?? 0) + 1) % of })} game={game} onGame={() => setSheet("game")} />;
  const hosting = host || keys;
  const tight = !!quiz && !big;
  const everybody = (
    <Crowned.Provider value={quiz ? crowns : NONE}>
      <Crowd grey={grey} run={running} tag={slow} people={quiz ? here.map((g) => ({ ...g, side: stood.get(g.id) ?? g.side })) : placed} all={all} said={quiz ? (stood.size ? new Set(stood.keys()) : null) : said} fate={quiz && playing && over ? new Map([...stood].map(([id, a]) => [id, a === quiz[qi].right ? "up" : "down"])) : null} falls={quiz ? falls : undefined} named={!crowd && !(quiz && short)} on={on} hops={quiz ? Object.fromEntries(all.map((g) => [g.id, (hops[g.id] ?? 0) + qi * 2 + (inOnes.includes(g.id) ? 1 : 0)])) : hops} onTap={tap} bubbles={up.map((x) => ({ id: `${x.who}${x.ms}`, who: x.who, text: x.text }))} onBubble={(id) => setAsked(here.find((g) => g.id === id) ?? null)} className={`mx-4 min-h-0 flex-1 ${quiz ? "" : "mt-1"}`} />
    </Crowned.Provider>
  );
  const asking = quiz ? (playing ? <Asked id={quiz[qi].id} text={quiz[qi].ask} left={run ? 0 : 1 - into / ASK_MS} small={short} /> : <Asked id="root" text="Who are you rooting for?" left={null} small={short} />) : null;
  return (
    <main data-mine={here.length} className="dark relative isolate flex h-[100svh] min-h-[600px] flex-col overflow-hidden bg-[#06080c] text-white">
      {under && going && <div className="absolute inset-0 -z-20">{under}</div>}
      <span className="absolute inset-0 -z-10">
        {show ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the lab's local pictures */}
            <img src="/test-art/guests/survivor-back.jpg" alt="" className="size-full object-cover object-[52%_0%]" />
            <span className="absolute inset-0 block bg-[linear-gradient(180deg,rgba(6,8,12,.62),rgba(6,8,12,.34)_40%,rgba(6,8,12,.86)_84%)]" />
          </>
        ) : (
          <Fields sides={night.sides} lit={mine} parted={parted} />
        )}
      </span>
      {tick != null && tick > 0 && (
        <span className="pointer-events-none absolute inset-x-0 top-8 grid h-[232px] place-items-center" aria-live="assertive">
          <b key={tick} className={`type-score gl-240 ${film ? "gl-count" : ""}`}>
            {tick}
          </b>
        </span>
      )}
      <div className={`flex min-h-0 flex-1 flex-col transition-opacity duration-200 ${parted ? "pointer-events-none opacity-0" : ""}`}>
      {/* While there's a question up, where you are and how to get in are one line: a tap makes the letters big again, to hold up. */}
      <div className={`flex items-center justify-between gap-2 px-4 pt-3 ${hide}`}>
        <span className="flex h-11 min-w-0 flex-1 items-center gap-2.5 text-body font-bold">
          <Pet id={host ? you.id : "g:sam"} size={30} />
          <span className="min-w-0 truncate">{host ? `${name}’s room` : "Sam’s room"}</span>
        </span>
        {tight && (
          <button type="button" data-letters-small onClick={() => setBig(true)} aria-label={`The letters are ${(show ? "TKHP" : LETTERS).split("").join(" ")}. Tap to make them big`} className="nd-press flex h-11 flex-none flex-col items-end justify-center">
            <b className="type-score gl-26 leading-none tracking-[.02em]">{show ? "TKHP" : LETTERS}</b>
            <span className="mt-0.5 text-detail font-semibold leading-tight text-white/85">gameyourshow.com/play</span>
          </button>
        )}
        {host && (
          <button type="button" data-tools onClick={() => setOpen(true)} aria-label="Your room" className="nd-press grid size-11 place-items-center rounded-full bg-[#06080c]/55">
            <Settings2 className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {!tight && <><p className={`px-4 text-body font-semibold ${hide}`}>
        {pre ? `${away.short} at ${home.short}, 4:25 PM${hosting ? "" : ". Sam starts it"}` : show ? (own ? "Survivor, Episode 12, each at your own pace" : set.watching === 1 ? "Survivor, Episode 12, all pressing play together" : `Survivor, Episode 12, on at 8${hosting ? "" : ". Sam starts it"}`) : `${away.short} at ${home.short}, ${far ? "4th" : "3rd"} quarter`}
      </p>
      <div className={`px-4 pt-3 ${hide}`}>
        <Letters code={show ? "TKHP" : LETTERS} />
      </div></>}
      {host ? (
        <div className={`mx-4 mt-2 ${hide}`}>{strip}</div>
      ) : (
        <button type="button" data-tonight-is={game} onClick={() => setSheet("how")} className={`nd-press mx-4 mt-1.5 flex h-11 items-center justify-between gap-3 border-y border-white/25 text-left ${hide}`}>
          <b key={game} className="gl-roll text-body font-bold">{out.length && (game === "blind" || game === "turns") ? `${game === "blind" ? "A blind draft" : "A draft in turns"}, ${whoCan(night, out, "no ").replace(/^Only/, "only")}` : tight && game === "calls" ? (show ? "Survivor, Episode 12, at 8" : `${away.short} at ${home.short}, 4:25 PM`) : show && game === "calls" ? "Tonight’s guesses" : SAID[game]}</b>
          {show && game === "calls" ? <span className="-my-px flex h-9 flex-none items-center rounded-[2px] bg-chyron px-3 text-body-small font-bold text-chyron-foreground">Make your guesses</span> : <span className="flex-none text-body-small font-bold underline underline-offset-4">How it works</span>}
        </button>
      )}
      <div className={`mt-3 flex items-baseline justify-between px-4 text-body font-bold ${hide}`}>
        <button type="button" data-people-open onClick={() => setSheet("people")} className="nd-press relative flex items-baseline gap-1.5 after:absolute after:-inset-x-2 after:-inset-y-2.5 after:content-['']">
          <b className="type-num gl-26">{here.length}</b> here
          <ChevronDown className="size-4 self-center" strokeWidth={2.75} aria-hidden />
        </button>
        {quiz && !near1 && still.length > 0 && still.length <= 2 && inBy > 1 && (
          <span key={still.length} data-waiting-for={still.length} className="gl-roll text-body-small font-bold">Waiting for {still.map(nameOf).join(" and ")}</span>
        )}
        {quiz && !near1 && !(still.length > 0 && still.length <= 2 && inBy > 1) && score[0] && score[0].right >= 3 && <Front1 id={score[0].id} name={all.find((g) => g.id === score[0].id)!.name} right={score[0].right} you={score[0].id === you.id} />}
        {high > 2 && !near1 && !quiz && (
          <span key={high} className="gl-roll" data-high={high}>
            <b className="type-num gl-26">{high}</b> high{high >= TALL && ", all the way up"}
          </span>
        )}
        {near1 ? (
          <button type="button" data-whos={near1.name} onClick={() => setAsked(near1)} className="nd-press relative text-body-small font-bold after:absolute after:-inset-y-3 after:inset-x-0 after:content-['']">
            {near1.name}. <span className="underline underline-offset-4">Who&rsquo;s that?</span>
          </button>
        ) : (
          high <= 2 && here.length > 1 && !(quiz && (score[0]?.right >= 3 || (still.length > 0 && still.length <= 2 && inBy > 1))) && <span className="text-body-small font-semibold text-white/85">{quiz ? "Get the most right, get a crown" : host ? "Tap anyone to see who they are" : "Waiting? Tap an animal to stand on it"}</span>
        )}
      </div>
      {/* The wrong floor opens and whoever's on it goes: nothing's seen of them below it. */}
      <div className={`flex min-h-0 flex-1 flex-col ${quiz ? "[clip-path:inset(-300px_-16px_0)]" : ""}`}>
        {everybody}
        <div className={`relative z-[31] flex-none ${quiz ? `px-3 ${hide}` : "px-4"}`}>
          {asking}
          {!quiz ? (
            <Sides night={show ? { ...night, sides: YESNO } : night} ask={show ? "Anyone play an idol tonight?" : ask} mine={mine} counts={mine != null ? [0, 1].map((k) => placed.filter((g) => g.side === k && said?.has(g.id)).length) : null} quiet={going} onPick={pick} small={short} />
          ) : playing ? (
            <Floors q={quiz[qi]} mine={answers[qi]?.a ?? null} shut={run} over={over ? ([0, 1].map((k) => [...stood.values()].filter((a) => a === k).length) as [number, number]) : null} onPick={(a) => setAnswers((x) => ({ ...x, [qi]: { a, ms: film ? into : 2600 } }))} small={short} />
          ) : (
            <RootFor sides={night.sides} onPick={setSide} small={short} />
          )}
        </div>
      </div>
      {quiz && (
        <div className={`flex-none px-4 pt-1 ${hide}`}>
          {show ? <RootFace name={rootFace?.name ?? null} photo={rootFace?.photo ?? null} /> : <SidesLine mine={side} labels={[{ k: 0, name: `${away.short} fans`, share: share(0) }, { k: -1, name: "Neutral", share: share(-1) }, { k: 1, name: `${home.short} fans`, share: share(1) }]} onChange={() => setSide(null)} />}
        </div>
      )}
      {going && <p className="absolute inset-x-0 bottom-8 text-center text-body font-bold">{game === "blind" ? "Pick 3 in secret. You get two minutes" : game === "turns" ? "One at a time. Twenty seconds each" : "Everyone starts with 200 points"}</p>}
      <div className={`flex-none px-4 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3 ${hide}`}>
        {keys && (
          <p role="status" className="mb-2.5 text-center text-body font-bold">
            Sam&rsquo;s lost connection, so you can start it
          </p>
        )}
        {hosting ? (
          // Both keep their places: the yellow goes to Start it once somebody's come.
          <div className="flex gap-1.5">
            <div className="w-[132px] flex-none">
              <Bar title="Send it" line="To friends" tone={here.length > 1 ? "glass" : "must"} data="send" />
            </div>
            <div className="min-w-0 flex-1">
              <Bar title="Start it" line={show ? "When it’s on" : here.length > 1 ? (game === "calls" ? `All ${here.length} go in together` : `${TILE[game]}, all ${here.length}`) : "Just you so far"} onClick={() => setGoing(true)} tone={here.length > 1 ? "must" : "glass"} end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start" />
            </div>
          </div>
        ) : own ? (
          <Bar title="Start" line="Whenever you like" end={<ChevronRight className="size-7" strokeWidth={2.75} aria-hidden />} data="start" />
        ) : null}
        {/* The night's own talk, from the first of them in: the box stays where it is when it starts. */}
        <form
          data-lobby-say
          onSubmit={(e) => {
            e.preventDefault();
            say();
          }}
          className={`flex items-center gap-1.5 ${hosting || own ? "mt-2.5" : ""}`}
        >
          <label className="flex h-12 min-w-0 flex-1 items-center rounded-full bg-[#06080c]/65 pl-4 pr-1 outline-1 -outline-offset-1 outline-white/45 focus-within:outline-2 focus-within:outline-white">
            <input data-say value={text} onChange={(e) => setText(e.target.value)} maxLength={140} placeholder="Say something" aria-label="Say something" autoComplete="off" enterKeyHint="send" className="min-w-0 flex-1 bg-transparent text-body text-white outline-none placeholder:text-white/80" />
            {text.trim() && (
              <button type="submit" data-send aria-label="Send" className="grid size-10 flex-none place-items-center rounded-full bg-white/20">
                <Send className="size-5" aria-hidden />
              </button>
            )}
          </label>
          <button type="button" data-lobby-list={lines.length} onClick={() => (setList(true), setRead(lines.length))} aria-label={`Everything said, ${lines.length}`} className="nd-press relative grid size-12 flex-none place-items-center rounded-full bg-[#06080c]/65">
            <MessageSquare className="size-5" aria-hidden />
            {lines.length > read && <span className="type-num absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-detail leading-none text-[#06080c]">{lines.length - read}</span>}
          </button>
        </form>
      </div>
      </div>
      <Tools open={open} onClose={() => setOpen(false)} n={here.length} onPeople={() => (setOpen(false), setSheet("people"))} />
      {host && <Playing open={sheet === "game" || sheet === "season"} season={sheet === "season"} onClose={() => setSheet(null)} night={night} n={here.length} value={game} onPick={setGame} begun={!pre && !show} show={show} out={out} onOut={setOut} who={who} />}
      <How open={sheet === "how"} onClose={() => setSheet(null)} night={night} n={here.length} game={game} out={out} />
      <LobbyPeople open={sheet === "people"} onClose={() => setSheet(null)} room={here} host={host} onOne={(g) => (setSheet(null), setOne(g))} />
      <LobbyTalk open={list} onClose={() => setList(false)} lines={lines} room={here} onOne={(g) => (setList(false), setAsked(g))} />
      {asked && <Person g={asked} line={cameOf(asked)} said={saidBy(asked.id)} here={here.length} host={host} onClose={() => setAsked(null)} onOut={() => (setTaken((x) => [...x, asked.id]), setLast(null), setAsked(null))} />}
      {one && <Person g={one} said={saidBy(one.id)} line={cameOf(one)} here={here.length} host={host} onClose={() => setOne(null)} onOut={() => (setTaken((x) => [...x, one.id]), setOne(null))} />}
    </main>
  );
}

/** When somebody came, and how: what you'd want to know about one you don't. */
const cameOf = (g: Guest) => (g.id === "g:sam" ? "The host" : g.name === "BigTuna" ? "Came 2 min ago, with the code" : "Came 6 min ago, with the code");

/** How it's set: the host's alone. What's played opens its list, the rest turn over. What a guest needs of it is in the line under the room's name. */
function Strip({ sets, set, onSet, game, onGame }: { game: GameId; onGame: () => void; sets: typeof SETS; set: Partial<Record<SetId, number>>; onSet: (id: SetId, of: number) => void }) {
  return (
    <div className="flex gap-1.5">
      <button type="button" data-set="game" onClick={onGame} className={`nd-press flex h-[52px] min-w-0 items-center justify-between gap-1 rounded-[3px] bg-white/[.16] pl-3 pr-2 text-left ${sets.length > 1 ? "flex-[1.15]" : "flex-[1.35]"}`}>
        <span className="min-w-0">
          <span className="block text-detail text-white/80">Playing</span>
          <b key={game} className="gl-roll block truncate text-body-small font-bold leading-tight">
            {TILE[game]}
          </b>
        </span>
        <ChevronDown className="size-4 flex-none text-white/80" aria-hidden />
      </button>
      {sets.map((s) => {
        const v = s.values[set[s.id] ?? 0];
        return (
          <button key={s.id} type="button" data-set={s.id} onClick={() => onSet(s.id, s.values.length)} className="nd-press flex h-[52px] min-w-0 flex-1 items-center justify-between gap-1 rounded-[3px] bg-white/[.16] pl-3 pr-2 text-left">
            <span className="min-w-0">
              <span className="block text-detail text-white/80">{s.label}</span>
              <b key={v} className="gl-roll block text-body-small font-bold leading-tight">
                {v}
              </b>
            </span>
            <ChevronsUpDown className="size-4 flex-none text-white/80" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

/** Off whoever you're on; whoever's on you comes down to where you were. */
function off(m: Piles, id: string): Piles {
  const under = m[id];
  const next = { ...m };
  delete next[id];
  for (const k of Object.keys(next)) 
    if (next[k] === id) {
      if (under) next[k] = under;
      else delete next[k];
    }
  return next;
}
/** As tall as a pile gets. */
const TALL = 5;
/** Up onto the top of the pile somebody's in, while there's room on it. */
function climb(m: Piles, id: string, onto: string): Piles {
  const free = off(m, id);
  const top = topOfPile(free, onto);
  return top === id || heightOf(free, top) >= TALL - 1 ? free : { ...free, [id]: top };
}

/** Where to go and what to put in, in the words you'd say it in; the letters as large as the phone is wide. A tap covers them. */
function Letters({ code }: { code: string }) {
  const [hid, setHid] = useState(false);
  return (
    <button type="button" data-letters={hid ? "hidden" : code} onClick={() => setHid(!hid)} aria-label={hid ? "Show the letters" : `${code.split("").join(" ")}. Tap to hide them`} className="nd-press block w-full text-left">
      <span className="flex items-center justify-between text-body font-bold text-white/90">
        Go to gameyourshow.com/play and enter
        {hid ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </span>
      <b className="type-score block tracking-[.02em] [text-shadow:0_6px_26px_rgba(0,0,0,.4)]" style={{ lineHeight: 0.92 }}>
        <Fit max={typeof window !== "undefined" && window.innerHeight < 740 ? 82 : 112}>{hid ? "••••" : code}</Fit>
      </b>
    </button>
  );
}

/** What a host with no account can do, and what waits for one. */
function Tools({ open, onClose, n, onPeople }: { open: boolean; onClose: () => void; n: number; onPeople: () => void }) {
  const row = "flex min-h-[60px] w-full items-center gap-3.5 border-t border-border py-2 text-left first:border-t-0";
  const mine = [
    { i: Users, t: `Who’s here, ${n}`, s: "Tap someone to remove them", go: onPeople },
    { i: Layers2, t: "Climbing’s on", s: "Tap to stop it" },
    { i: DoorClosed, t: "Close the room", s: "For everyone", red: true },
  ];
  const later = [
    { i: Users, t: "More than 25 people" },
  ];
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} title="Your room" subtitle="Yours till tonight’s over">
      <div data-tools-sheet>
        {mine.map(({ i: I, t, s, red, go }) => (
          <button key={t} type="button" onClick={go} className={`nd-press ${row}`}>
            <I className={`size-6 flex-none ${red ? "text-live" : "text-muted-foreground"}`} aria-hidden />
            <span className="min-w-0 flex-1">
              <b className={`block text-body font-bold ${red ? "text-live" : ""}`}>{t}</b>
              <span className="block text-body-small text-muted-foreground">{s}</span>
            </span>
          </button>
        ))}
        <div className="mt-3 rounded-[4px] bg-background px-3.5 pb-3.5 pt-3">
          <b className="block text-body font-bold">Sign in for these</b>
          <ul className="mt-2 flex flex-col gap-2 text-body text-muted-foreground">
            {later.map(({ i: I, t }) => (
              <li key={t} className="flex items-center gap-3">
                <I className="size-5" aria-hidden />
                {t}
              </li>
            ))}
            <li className="flex items-center gap-3">
              <RefreshCw className="size-5" aria-hidden />
              Keeping {LETTERS} for next week
            </li>
          </ul>
          <button type="button" className="nd-press mt-3 h-12 w-full rounded-[3px] text-row font-bold outline-1 -outline-offset-1 outline-edge">
            Sign in
          </button>
        </div>
      </div>
    </Sheet>
  );
}

/** The warm-up: the two halves of the page are the two answers. Once you've said, how many are on each. */
export function Sides({ small = false, night, mine, counts, quiet, onPick, ask = "Who wins? Just a warm-up" }: { /** A short phone's. */ small?: boolean; ask?: string; night: Night; mine: 0 | 1 | null; counts: number[] | null; quiet: boolean; onPick: (k: 0 | 1) => void }) {
  return (
    <section aria-label="Who wins? Only a warm-up" className="flex-none">
      <b data-warm-up className={`block text-center transition-opacity duration-200 ${small ? "mt-1.5 text-body" : "gl-20 mt-3"} ${quiet ? "opacity-0" : ""}`}>{mine == null ? ask : "Tonight’s questions work like that"}</b>
      <div role="group" className={`flex ${small ? "mt-1.5" : "mt-2.5"}`}>
        {night.sides.map((s, i) => {
          const on = mine === i;
          const cut = i ? "polygon(14px 0,100% 0,100% 100%,0 100%)" : "polygon(0 0,100% 0,calc(100% - 14px) 100%,0 100%)";
          return (
            <button key={s.id} type="button" data-side={s.abbr} aria-pressed={on} onClick={() => onPick(i as 0 | 1)} style={{ clipPath: cut, background: on ? "rgba(255,255,255,.2)" : "rgba(6,8,12,.56)" }} className={`nd-press relative flex ${small ? "h-[54px]" : "h-[70px]"} min-w-0 flex-1 items-center gap-2 focus-visible:outline-none ${i ? "-ml-[11px] justify-end pl-7 pr-4" : "pl-4 pr-6"}`}>
              <span aria-hidden className={`absolute inset-x-0 top-0 block ${on ? "h-[3px] bg-white" : "h-px bg-white/45"}`} />
              {i === 1 && counts && <b className="type-num gl-26 gl-roll mr-auto">{counts[i]}</b>}
              <span className="type-caption gl-26 truncate">{s.short}</span>
              {i === 0 && counts && <b className="type-num gl-26 gl-roll ml-auto">{counts[i]}</b>}
            </button>
          );
        })}
      </div>
    </section>
  );
}
