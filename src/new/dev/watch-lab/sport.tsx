"use client";

// The same screen on a game (docs/design-round/watch-along-one-spec.md): the field where a show has its television, as it's drawn in docs/design-round/field-down-spec.md; and baseball's diamond.
// Two real games with their real times (a half of one, three innings of the other, cut from tests/fixtures/espn); what the fans and friends say is made up.
import { useEffect, useState } from "react";
import type { Play } from "@/lib/sports/sport";
import type { NightRow } from "@/lib/sports/call-points";
import { apart, ground } from "@/lib/team-look/colours";
import { YOU } from "../../../play/alone";
import { COMPUTERS } from "../../../play/computers";
import { MeContext } from "../../../play/pet";
import { FromFans } from "../../../play/room/foot";
import type { Fans } from "../../../play/room/fans";
import { LEAGUE } from "../../../play/sports";
import { Team } from "../../../play/team";
import { YouRow } from "../../../play/you-row";
import { SpotStrip, type FieldState, type Side } from "../../sports/live-strip";
import { Table } from "../../sports/midgame/table";
import baseball from "./baseball.json";
import football from "./football.json";
import { before, ifSkipped, next, nextWords, stopped, toBoard, tvSays, when, WIDEST, type At, type Kind } from "./game";
import { Away, Ended, Fan, Foot, Head, Late, Night, Stopped, Talk, With, type Line } from "./parts";
import { artOf } from "./pictures";
import { BoardSet, GameTv, type Board } from "./sheets";
import { company, PEOPLE, span, type Copy } from "./world";
import { startWord } from "@/lib/sports/make-game";

type Told = Play & { line?: Record<string, Record<string, number>> };
const D = football as unknown as { sides: Side[]; plays: Told[] };
const B = baseball as unknown as { sides: Side[]; plays: Told[]; people: Record<string, string> };
const [ARI, SF] = D.sides;
const PEOPLE_B = Object.fromEntries(Object.entries(B.people).map(([id, name]) => [id, { id, name }])) as unknown as Parameters<typeof SpotStrip>[0]["people"];
type Talked = Record<number, [who: 0 | 1, text: string, up: number][]>;
const row = (who: string, name: string, bank: number, place: number): NightRow => ({ who, name, you: who === YOU, bank, place }) as unknown as NightRow;
const ROWS = [row(COMPUTERS[0].id, COMPUTERS[0].name, 260, 1), row(YOU, "You", 240, 2), ...COMPUTERS.slice(1, 4).map((c, i) => row(c.id, c.name, 200 - 20 * i, 3 + i))];
const FANS: Talked = {
  4: [[0, "We can run on these guys", 31]], 5: [[1, "Good stop, now get off the field", 58]], 6: [[0, "Moving the chains", 24], [1, "Somebody cover the sideline", 77]], 7: [[0, "He was open too", 19]], 8: [[1, "Tackle him", 102], [0, "Love this drive", 64]], 9: [[0, "First down again, keep going", 40]], 10: [[1, "Deep ball every time", 88]],
  13: [[0, "Just get the first down", 21]], 14: [[1, "Finally, a stop", 66]], 15: [[0, "All that and no points", 140]], 16: [[1, "Our turn", 29]],
  40: [[1, "Right down the middle", 97]], 42: [[1, "Nobody can cover him", 51]], 50: [[0, "Punting again", 38]], 52: [[1, "Get moving", 12]],
  95: [[0, "I’ll take three", 71]], 98: [[1, "WHAT a throw", 260]], 101: [[1, "From fifty seven?!", 412], [0, "I’m going to lie on the floor", 205]], 102: [[1, "I need a snack after that", 88]],
};
const FANS_B: Talked = { 35: [[1, "One is one", 55]], 37: [[1, "Should have been three", 84]], 40: [[1, "He’s got everything tonight", 190]], 42: [[0, "Somebody just get on", 22]], 44: [[1, "Six strikeouts and it’s only the third", 301], [0, "We can’t touch him", 120]], 47: [[0, "There we go", 47]] };
const FRIENDS_B: Record<number, [who: string, text: string]> = { 40: ["dev", "he makes it look easy"], 44: ["rose", "is it always this quick"] };
/** Said as it ended. */
const LAST: [who: number | string, text: string, up: number][] = [[1, "We nearly gave that away", 310], [0, "Seven points. Seven", 188], ["rose", "he got me 14", 0], [1, "See everybody next week", 96], ["dev", "good game, good game", 0]];
const FRIENDS: Record<number, [who: string, text: string]> = { 6: ["dev", "they’re just walking down the field"], 8: ["rose", "I have him in everything"], 10: ["dev", "throw it to McBride, please"], 15: ["rose", "so close"], 42: ["dev", "here they come"], 98: ["dev", "how is he that open"], 101: ["rose", "fifty seven yards"], 102: ["dev", "back in ten"] };

/** A team's logo on the colour it has tonight (the field's own drawing, handed over by whoever takes the pictures); its letters without. */
function NightMark({ side }: { side: Side }) {
  const art = artOf(side.id);
  if (!art) return <Team side={side} size="sm" />;
  const on = ground(side);
  return (
    <span aria-hidden className="fl-mark" style={{ background: on }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- handed over by whoever builds the page */}
      <img src={apart(on, `#${art.main}`) <= apart(on, `#${art.alt}`) ? art.onMain : art.onAlt} alt="" />
    </span>
  );
}
/** A play, in a few words: what it was, and who. */
function PlayRow({ p, side }: { p: Play; side: Side | undefined }) {
  const flag = /PENALTY on [A-Z]+-([^,]+), ([^,]+)/.exec(p.text), y = p.kind === "no-play" ? null : (/for (-?\d+) yards?/.exec(p.text)?.[1] ?? null);
  const who = p.text.replace(/^\([^)]*\) /, "").replace(/ (to|ran ob at|pushed ob at) [A-Z]{2,3} \d+.*$/, "").replace(/ pass (?:incomplete )?(short|deep) (left|middle|right) to /, " to ").replace(/\s*\(.*$/, "").replace(/ (punts|kicks).*$/, "").replace(/\.$/, "");
  const type = p.kind === "rush" ? "Run" : p.kind === "catch" ? "Pass" : p.kind === "incomplete" ? "No catch" : p.kind === "kickoff" ? "Kick" : p.kind === "punt" ? "Punt" : "Play";
  const n = y == null || p.kind === "kickoff" ? null : Number(y), goal = /^(\S+) (\d+) yard field goal is (GOOD|No Good)/i.exec(p.text);
  const words = p.kind === "end-of-half" ? "Halftime" : /^end/.test(p.kind) ? "End of the quarter" : /timeout/.test(p.kind) ? "Timeout" : p.kind === "no-play" && flag ? `Flag, ${flag[2].toLowerCase()}, ${flag[1]}` : goal ? `Field goal${/good/i.test(goal[3]) && !/no/i.test(goal[3]) ? "" : " missed"}, ${goal[1]}, ${goal[2]} yards` : `${type}, ${who}`;
  return (
    <span className="flex items-baseline gap-2 text-body-small text-muted-foreground">
      <span className={`type-num min-w-[34px] flex-none text-right text-num-row ${n && n > 0 ? "text-good" : n && n < 0 ? "text-live" : ""}`}>{n == null ? "" : n > 0 ? `+${n}` : n}</span>
      {side && !/^end|timeout/.test(p.kind) && <span className="min-w-8 flex-none font-bold">{side.abbr}</span>}
      <span className="min-w-0 leading-snug">{words}</span>
    </span>
  );
}
/** Baseball's: what became of a batter, and each half as it starts. */
function BatRow({ p, side }: { p: Play; side: Side | undefined }) {
  return (
    <span className="flex items-baseline gap-2 pl-[42px] text-body-small text-muted-foreground">
      {p.kind === "inning" ? <b className="font-bold">{p.text.replace(" inning", "")}</b> : <>{side && <span className="min-w-8 flex-none font-bold">{side.abbr}</span>}<span className="min-w-0 leading-snug">{p.text.replace(/\.( .*)?$/, "")}</span></>}
    </span>
  );
}
/** What you said about somebody's night, and how it's going: the public game's own line. Known, it's gone. */
function Counting({ kind, plays }: { kind: Kind; plays: Play[] }) {
  const [words, most] = kind === "baseball" ? ["Schlittler strikes out 8", 8] as const : ["Love runs for 40 yards", 40] as const;
  const got = kind === "baseball" ? plays.filter((p) => p.kind === "strikeout" && p.half === "top").length : plays.filter((p) => p.kind === "rush" && /J\.Love/.test(p.text)).reduce((n, p) => n + Number(/for (-?\d+) yards?/.exec(p.text)?.[1] ?? 0), 0);
  if (got >= most) return null;
  return (
    <p data-riding className="mx-3 mt-1.5 flex h-[52px] flex-none items-center gap-3 rounded-[4px] bg-card px-3 text-row">
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2"><b className="font-bold">{words}</b><span className="text-detail text-muted-foreground">You guessed <b className="text-foreground">Yes</b></span></span>
        <span className="mt-1.5 flex items-center gap-2"><span aria-hidden className="relative h-1.5 flex-1 rounded-[2px] bg-secondary"><i className="absolute inset-y-0 left-0 rounded-[2px] bg-foreground" style={{ width: `${(got / most) * 100}%` }} /></span><b className="type-num text-num-row">{got}</b></span>
      </span>
    </p>
  );
}

export type GameState = "on" | "paused" | "ended" | "away" | "put";
/** What's just moved a clock that isn't live: which way, and where it was. */
interface Move { way: number; was: At; told: number }
export function Sport({ kind = "football", open = false, asking = false, state: first = "on", upTo: from = 10, of = 3, taps = 0, copy: first1 = "live", late: behind = 0, moved: just = false, tv = false, still = false }: { kind?: Kind; /** The public one: nobody's signed in. */ open?: boolean; asking?: boolean; state?: GameState; /** The last play there's been. */ upTo?: number; /** How many of you. */ of?: number; /** How often they've just tapped what's next. */ taps?: number; copy?: Copy; /** Put behind live by this much, and whether it's what they've just done. */ late?: number; moved?: boolean; /** What their television says, open. */ tv?: boolean; still?: boolean }) {
  const G = kind === "baseball" ? B : D, home = G.sides.find((x) => x.home)!.id, league = kind === "baseball" ? "baseball/mlb" : LEAGUE;
  const [field, setField] = useState<(FieldState & { down?: string | null; ball?: string; left?: boolean }) | null>(null);
  const [state, setState] = useState(first);
  const [copy, setCopy] = useState<Copy>(first1), live1 = copy === "live";
  const [late, setLate] = useState(behind);
  const [moved, setMoved] = useState(just);
  // Not live: where our clock is, what's just moved it, and where it was when they last told us anything.
  const [[now, moves], setNow] = useState<[At, Move[]]>(() => {
    let a: At = { i: from, go: null };
    const all: Move[] = [];
    for (let n = 0; n < taps; n++) {
      all.push({ way: 1, was: a, told: 0 });
      a = next(kind, G.plays, a) ?? a;
    }
    return [a, all];
  });
  const ids = open ? [] : company(of).map((x) => x.who);
  const [told, setTold] = useState(0);
  const [jumps, setJumps] = useState(0);
  const upTo = now.i, here = now.go ?? now.i;
  const go = (to: At | null, way: number) => {
    if (!to) return;
    setNow([to, [...moves, { way, was: now, told }]]);
    setTold(to.go ?? to.i);
    setJumps((x) => x + 1);
  };
  const undo = () => {
    const was = moves.at(-1);
    if (!was) return;
    setNow([was.was, moves.slice(0, -1)]);
    setTold(was.told);
    setJumps((x) => x + 1);
  };
  useEffect(() => {
    if (still || !moves.length) return;
    const id = window.setTimeout(() => setNow(([a]) => [a, []]), 15000);
    return () => window.clearTimeout(id);
  }, [still, moves]);
  const [sheet, setSheet] = useState(tv);
  // What their television most likely says: where they'd be if they'd skipped every break since they last told us.
  const guess = copy !== "rec" ? here : ifSkipped(kind, G.plays, told, when(G.plays[here]) - when(G.plays[told]));
  const board = ((p: Play): Board => (kind === "baseball" ? { parts: ["1", "2", "3", "4", "5", "6", "7", "8", "9"], part: p.period - 1, clock: null, half: p.half ?? "top", outs: p.spot?.sport === "baseball" ? p.spot.outs % 3 : 0 } : { parts: ["1st", "2nd", "3rd", "4th"], part: p.period - 1, clock: p.clock }))(G.plays[guess]);
  const [fans, setFans] = useState<Fans>({ off: [], often: "every" } as Fans);
  const [faces, setFaces] = useState<ReadonlySet<string>>(new Set(open || kind === "baseball" ? [] : ["f8-0"]));
  const [mine, setMine] = useState<string | null>(null);
  const [bet, setBet] = useState(20);
  const plays = G.plays.slice(0, upTo + 1);
  const lastPlay = plays[plays.length - 1], on = G.plays[here];
  const clock = tvSays(kind, on), half = lastPlay.kind === "end-of-half" && now.go === null;
  // About to start: whatever stopped it is over, so the field's as the last real play left it.
  const shown = now.go === null ? plays : plays.slice(0, plays.findLastIndex((p) => !stopped(p)) + 1);
  const over = state === "ended";
  const score = over ? { [ARI.id]: 17, [SF.id]: 24 } : (field?.hold ?? lastPlay.score ?? {}) as Record<string, number>;
  const mark = (s: Side) => (
    <NightMark side={s} />
  );
  // One team over the other, as a scoreboard has it: side by side, three figures each ran it into the clock.
  const title = (
    <span className="flex w-full items-center gap-3">
      <span data-score className="grid flex-none grid-cols-[auto_auto] items-center gap-x-2 gap-y-1">
        {G.sides.map((x) => (
          <span key={x.id} className="contents">
            <NightMark side={x} />
            <b className="type-num text-right text-num !leading-none">{score[x.id] ?? 0}</b>
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        {over ? <b className="type-caption block text-num-lead">Final</b> : state === "on" && live1 ? (
          <span className="flex h-5 items-center gap-1.5 text-detail font-bold"><i aria-hidden className="size-2 flex-none rounded-full bg-live" />Live</span>
        ) : null}
        <With who={ids} words={open ? "31 watching" : ""} />
      </span>
    </span>
  );
  const ball = G.sides.find((x) => x.id === field?.ball), outs = on.spot?.sport === "baseball" ? on.spot.outs : null;
  const arrow = (left: boolean) => <svg width="9" height="11" viewBox="0 0 12 15" aria-hidden><path d={left ? "M12 0L0 7.5L12 15z" : "M0 0L12 7.5L0 15z"} fill="currentColor" /></svg>;
  /** The down, over the clock, in the colour of whoever has the ball; baseball's outs, in the colour of whoever's batting. None for a kickoff. */
  const down = outs !== null ? <b className="wl-down" style={{ background: ground(G.sides.find((x) => x.id === on.team) ?? G.sides[0]) }}>{outs === 1 ? "1 out" : outs ? `${outs} outs` : "No outs"}</b> : half ? <b className="wl-down bg-edge">Half</b> : on.kind === "kickoff" && now.go !== null ? null : field?.down ? (
    <b data-down-clock className="wl-down" style={{ background: ball ? ground(ball) : undefined }}>
      {field.left && arrow(true)}
      {field.down}
      {!field.left && arrow(false)}
    </b>
  ) : null;
  const [said, pals] = kind === "baseball" ? [FANS_B, FRIENDS_B] : [FANS, FRIENDS];
  const lines: Line[] = plays.flatMap((p, i) => (!p.text || i < 2 || i < upTo - 30 || p.kind === "at-bat" ? [] : [
    { id: `p${i}`, t: i, kind: "play" as const, node: kind === "baseball" ? <BatRow p={p} side={G.sides.find((s) => s.id === p.team)} /> : <PlayRow p={p} side={D.sides.find((s) => s.id === p.team)} /> },
    ...(said[i] ?? []).map(([who, text, up], k) => ({ id: `f${i}-${k}`, t: i + 0.1 * k, kind: "play" as const, node: <Fan id={`f${i}-${k}`} mark={ground(G.sides[who])} edge text={text} up={up} theirs={!open && kind === "football" && i === 8 && k === 0 ? ["dev"] : []} on={faces.has(`f${i}-${k}`)} hint={i === upTo} onFace={open ? null : () => setFaces((x) => ((n) => (n.has(`f${i}-${k}`) ? n.delete(`f${i}-${k}`) : n.add(`f${i}-${k}`), n))(new Set(x)))} /> })),
    ...(!open && pals[i] ? [{ id: `w${i}`, t: i + 0.5, kind: "friend" as const, who: pals[i][0], text: pals[i][1] }] : []),
  ]));
  // Once it's over the last thing said is about all of it.
  if (over) lines.push(...LAST.map(([who, text, up], i): Line => (typeof who === "string" ? { id: `z${i}`, t: 900 + i, kind: "friend", who, text } : { id: `z${i}`, t: 900 + i, kind: "play", node: <Fan id={`z${i}`} mark={ground(D.sides[who])} edge text={text} up={up} theirs={[]} on={faces.has(`z${i}`)} hint={false} onFace={open ? null : () => setFaces((x) => ((n) => (n.has(`z${i}`) ? n.delete(`z${i}`) : n.add(`z${i}`), n))(new Set(x)))} /> })).filter((x) => !open || x.kind !== "friend"));
  const head = state === "put" ? (
    <Stopped title={title} by={null} time={clock} word="Put your TV at" under="No catch, Brissett to Wilson" done={null} onGo={() => setState("on")} onDone={() => {}} onLeave={() => {}} />
  ) : state === "paused" ? (
    <Stopped title={title} by={null} time={clock} under="No catch, Brissett to Wilson" done="finish watching" onGo={() => setState("on")} onDone={() => setState("ended")} onLeave={() => {}} />
  ) : over ? (
    <Ended title={title} by={null} results={open ? "Back to the lobby" : "See the results"} over="" onResults={() => {}} onOver={() => {}} onLeave={() => {}} />
  ) : (
    <Head title={title} by={null} time={clock} over={down} far={null} onWho={() => {}} onTime={() => setSheet(true)} jumps={jumps} onPause={() => setState("paused")} onLeave={() => {}} />
  );
  if (state === "away")
    return (
      <div data-screen="sport" data-state="away" className="absolute inset-0">
        <Away title={<span className="flex items-center gap-1.5">{mark(ARI)}{mark(SF)}</span>} by={<span className="mt-1 block text-detail text-muted-foreground">The score’s covered too</span>} at={clock} now="Go to live" onBack={() => setState("put")} onNow={() => setState("on")} onAll={() => setState("ended")} onOther={() => setSheet(true)} onLeave={() => {}} />
      </div>
    );
  return (
    <div data-screen="sport" data-down="clock" data-state={state} className="dark absolute inset-0 flex flex-col overflow-hidden bg-background text-foreground">
      {head}
      {open ? (
        <div className="mx-3 mt-1 flex-none">
          <MeContext value={{ face: PEOPLE.jo.face, colour: "#5089c9", name: "You" }}>
            <YouRow rows={ROWS} words="points" clock={over ? null : { words: asking ? "To answer" : "Next question", big: asking ? "0:24" : "At a break", runs: asking }} onOpen={() => {}} />
          </MeContext>
        </div>
      ) : (
        <div className="-mt-1.5 flex flex-none flex-col"><Night up={over ? 3 : 2} of={4} was={over ? 2 : 2} root={over ? null : kind === "baseball" ? { who: <HeadOf id="rice" side={B.sides[1]} />, name: "Rice 22", games: 2 } : { who: <HeadOf id="mcbride" side={ARI} />, name: "McBride 85", games: 2 }} onOpen={() => {}} /></div>
      )}
      {state === "on" && (
        <div className="mt-1.5 flex-none [&>section]:mt-0">
          <SpotStrip league={league} sides={G.sides} plays={shown} lines={(lastPlay as Told).line ?? {}} people={kind === "baseball" ? PEOPLE_B : {}} onField={setField} rest={{ sport: kind, words: `${startWord(kind)} 8:20` }} />
        </div>
      )}
      {asking && mine && state === "on" && (
        <p data-riding className="mx-3 mt-1.5 flex h-[52px] flex-none items-center justify-between gap-3 rounded-[4px] bg-card px-3 text-row">
          <b className="font-bold">Do they score?</b>
          <span className="text-muted-foreground">You guessed <b className="text-foreground">{mine === "yes" ? "Yes" : "No"}</b>, {bet} on it</span>
        </p>
      )}
      {asking && !mine && !over && state === "on" && (
        <div data-ask="down" className="mt-1.5 flex-none">
          <Table id="down" lead="Cardinals’ ball" ask="Do they score on this drive?" mark={null} league={LEAGUE} bet={bet} left={240} phase="ask" me={{ who: "jo", name: "You" }} tight
            answers={[{ value: "yes", label: "Yes", pc: 46, team: ARI }, { value: "no", label: "No", pc: 54 }]}
            on={open ? [] : [{ who: "dev", name: "Dev", you: false, answer: "yes", bet: 20 }]}
            onAnswer={(v, n) => (n != null && setBet(n), setMine(v))} onSize={setBet} onSkip={() => {}} />
        </div>
      )}
      {!asking && state === "on" && <Counting kind={kind} plays={plays} />}
      {live1 && state === "on" && <Late words={late ? `${span(late)} behind live, like your TV` : "As it happens"} moved={moved ? { words: `Moved back ${span(late)}`, way: -1 } : null} onSet={() => setSheet(true)} onSoon={() => (setLate(late + 30), setMoved(true))} onUndo={() => (setLate(Math.max(0, late - 30)), setMoved(false))} />}
      {!live1 && state === "on" && (
        <Late words="Talk is a minute late, on purpose" moved={moves.length ? { words: `Now ${clock.replace(/^[TB]/, (x) => (kind === "baseball" ? x.toLowerCase() : x))}`, way: moves.at(-1)!.way } : null}
          skip={copy !== "rec" ? null : ((words) => (words === null ? null : { words, widest: WIDEST[kind], onTap: () => go(next(kind, G.plays, now) ?? now, 1) }))(nextWords(kind, G.plays, now, home))}
          onSet={() => setSheet(true)} onSoon={() => go(before(kind, G.plays, now), -1)} onUndo={undo} />
      )}
      <Talk lines={lines} faces={faces} friends={!open} here={ids} last={null} onFace={() => {}} onUndo={() => {}} onToo={() => {}} onUnfold={() => {}} />
      <Foot says={open ? "Tell everybody here" : of > 3 ? "Tell everybody" : "Tell Rose and Dev"} typed="" onType={() => {}} onSend={() => {}} reddit={<FromFans subs={(kind === "baseball" ? ["redsox", "NYYankees"] : ["AZCardinals", "49ers"]).map((sub, i) => ({ team: G.sides[i].id, sub, color: G.sides[i].color! }))} fans={fans} onFans={setFans} />} />
      {sheet && <GameTv copy={copy} airing={first1 === "live"} late={late} board={board} guess={guess !== here} onDone={(x) => (setCopy(x.copy), setLate(x.late), x.board && (x.board !== board || guess !== here) && go(toBoard(kind, G.plays, x.board), 1))} onClose={() => setSheet(false)} />}
    </div>
  );
}
const OTHERS: [sport: string, board: Board][] = [
  ["Basketball", { parts: ["1st", "2nd", "3rd", "4th"], part: 1, clock: "6:48" }],
  ["Hockey", { parts: ["1st", "2nd", "3rd"], part: 2, clock: "12:05" }],
  ["Baseball", { parts: ["1", "2", "3", "4", "5", "6", "7", "8", "9"], part: 4, clock: null, half: "top", outs: 1 }],
];
/** What a television says in the other three: each sport's own corner of the screen. */
export function Boards() {
  const [all, setAll] = useState(OTHERS);
  return (
    <div data-screen="boards" className="absolute inset-0 flex flex-col gap-6 overflow-hidden bg-card px-4 pt-5 text-foreground">
      {all.map(([name, b], i) => (
        <section key={name}>
          <b className="type-caption mb-2 block text-num">{name}</b>
          <BoardSet b={b} onBoard={(n) => setAll(all.map((x, j) => (j === i ? [x[0], n] : x)))} />
        </section>
      ))}
    </div>
  );
}
/** A player's picture, handed over with the logos; his team's mark without. */
function HeadOf({ id, side }: { id: string; side: Side }) {
  const src = typeof window === "undefined" ? null : ((window as unknown as { __HEADS?: Record<string, string> }).__HEADS?.[id] ?? null);
  // eslint-disable-next-line @next/next/no-img-element -- handed over by whoever takes the pictures
  return src ? <img src={src} alt="" className="size-11 flex-none rounded-full bg-secondary object-cover" /> : <Team side={side} size="sm" />;
}
