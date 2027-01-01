"use client";

// The same screen on a football game (docs/design-round/watch-along-one-spec.md): the field where a show has its television, as it's drawn in docs/design-round/field-down-spec.md.
// A real drive; what the fans and friends say is made up.
import { useRef, useState } from "react";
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
import drive from "./drive.json";
import { Away, Ended, Fan, Foot, Head, Late, Night, Stopped, Talk, With, type Line } from "./parts";
import { artOf } from "./pictures";
import { BoardSet, GameTv, type Board } from "./sheets";
import { back, company, onBy, PEOPLE } from "./world";
import { startWord } from "@/lib/sports/make-game";

const D = drive as unknown as { sides: Side[]; from: number; plays: Play[] };
const [ARI, SF] = D.sides;
/** After these plays there were ads, this long. */
const ADS: Record<number, number> = { 5: 130, 11: 155 };
const HALF = 14 * 60;
const row = (who: string, name: string, bank: number, place: number): NightRow => ({ who, name, you: who === YOU, bank, place }) as unknown as NightRow;
const ROWS = [row(COMPUTERS[0].id, COMPUTERS[0].name, 260, 1), row(YOU, "You", 240, 2), ...COMPUTERS.slice(1, 4).map((c, i) => row(c.id, c.name, 200 - 20 * i, 3 + i))];
const FANS: Record<number, [who: 0 | 1, text: string, up: number][]> = { 4: [[0, "We can run on these guys", 31]], 5: [[1, "Good stop, now get off the field", 58]], 6: [[0, "Moving the chains", 24], [1, "Somebody cover the sideline", 77]], 7: [[0, "He was open too", 19]], 8: [[1, "Tackle him", 102], [0, "Love this drive", 64]], 9: [[0, "First down again, keep going", 40]], 10: [[1, "Deep ball every time", 88]] };
/** When each play really happened, in seconds from the first: what a game has that a show hasn't. The long gaps are the ads: after the kick, and after the timeout. (The drive came without its times; these stand in.) */
const HAPPENED = D.plays.reduce<number[]>((x, _, i) => [...x, i ? x[i - 1] + (ADS[i - 1] ?? 38) : 0], []);
/** The last play there'd been when their television's scoreboard says this. */
const playAt = (part: number, left: string) => {
  const secs = (x: string) => x.split(":").map(Number).reduce((t, y) => t * 60 + y, 0);
  return Math.max(1, D.plays.findLastIndex((p) => p.period < part + 1 || (p.period === part + 1 && secs(p.clock ?? "0:00") >= secs(left))));
};
/** Said as it ended. */
const LAST: [who: number | string, text: string, up: number][] = [[1, "We nearly gave that away", 310], [0, "Seven points. Seven", 188], ["rose", "he got me 14", 0], [1, "See everybody next week", 96], ["dev", "good game, good game", 0]];
const FRIENDS: Record<number, [who: string, text: string]> = { 6: ["dev", "they’re just walking down the field"], 8: ["rose", "I have him in everything"], 10: ["dev", "throw it to McBride, please"] };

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
function PlayRow({ p, side }: { p: Play; side: Side | undefined }) {
  const y = /for (-?\d+) yards?/.exec(p.text)?.[1];
  const who = p.text.replace(/^\([^)]*\) /, "").replace(/ (to|ran ob at|pushed ob at) [A-Z]{2,3} \d+.*$/, "").replace(/ pass (?:incomplete )?(short|deep) (left|middle|right) to /, " to ").replace(/\s*\(.*$/, "").replace(/ (punts|kicks).*$/, "").replace(/\.$/, "");
  const type = p.kind === "rush" ? "Run" : p.kind === "catch" ? "Pass" : p.kind === "incomplete" ? "No catch" : p.kind === "kickoff" ? "Kick" : "Play";
  const n = y == null || p.kind === "kickoff" ? null : Number(y);
  return (
    <span className="flex items-baseline gap-2 text-body-small text-muted-foreground">
      <span className={`type-num min-w-[34px] flex-none text-right text-num-row ${n && n > 0 ? "text-good" : n && n < 0 ? "text-live" : ""}`}>{n == null ? "" : n > 0 ? `+${n}` : n}</span>
      {side && <span className="min-w-8 flex-none font-bold">{side.abbr}</span>}
      <span className="min-w-0 leading-snug">{type}, {who}</span>
    </span>
  );
}
/** What you said about somebody's night, and how it's going: the public game's own line. */
function Counting({ plays }: { plays: Play[] }) {
  const yards = plays.filter((p) => p.kind === "rush" && /J\.Love/.test(p.text)).reduce((n, p) => n + Number(/for (-?\d+) yards?/.exec(p.text)?.[1] ?? 0), 0);
  return (
    <p data-riding className="mx-3 mt-1.5 flex h-[52px] flex-none items-center gap-3 rounded-[4px] bg-card px-3 text-row">
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2"><b className="font-bold">Love runs for 40 yards</b><span className="text-detail text-muted-foreground">You guessed <b className="text-foreground">Yes</b></span></span>
        <span className="mt-1.5 flex items-center gap-2"><span aria-hidden className="relative h-1.5 flex-1 rounded-[2px] bg-secondary"><i className="absolute inset-y-0 left-0 rounded-[2px] bg-foreground" style={{ width: `${Math.min(1, yards / 40) * 100}%` }} /></span><b className="type-num text-num-row">{yards}</b></span>
      </span>
    </p>
  );
}

/** `half`: the second quarter's over, and that's all there is to show. */
export type GameState = "on" | "paused" | "ended" | "half" | "away" | "put";
export function Sport({ open = false, asking = false, state: first = "on", upTo: from = 10, of = 3, skipped = false, copy = "live", late: behind = 0, moved: just = false, tv = false }: { /** The public one: nobody's signed in. */ open?: boolean; asking?: boolean; state?: GameState; /** The last play there's been. */ upTo?: number; /** How many of you. */ of?: number; /** They've just tapped Skipped ads. */ skipped?: boolean; copy?: "live" | "rec"; /** Put behind live by this much, and whether it's what they've just done. */ late?: number; moved?: boolean; /** What their television says, open. */ tv?: boolean }) {
  const [field, setField] = useState<(FieldState & { down?: string | null; ball?: string; left?: boolean }) | null>(null);
  const [state, setState] = useState(first);
  const [live1, setLive] = useState(copy === "live");
  const [late, setLate] = useState(behind);
  const [moved, setMoved] = useState(just);
  // On a recording: the last play it's shown, and what's just moved it.
  const [upTo, setUpTo] = useState(skipped ? 11 : from);
  const [on, setOn] = useState<{ by: number; was: number; state: GameState } | null>(skipped ? { by: 155, was: from, state: "on" } : null);
  const [jumps, setJumps] = useState(0);
  const tapped = useRef(-900);
  const ids = open ? [] : company(of).map((x) => x.who);
  const move = (to: number, by: number) => (setOn({ by, was: upTo, state }), setUpTo(to), setJumps((x) => x + 1));
  // Exact: their television's at the end of the next long gap, where the next play is.
  const skip = (e: { timeStamp: number }) => {
    if (e.timeStamp - tapped.current < 900) return;
    tapped.current = e.timeStamp;
    if (state === "half") return (setOn({ by: HALF, was: upTo, state }), setState("on"), setThird(true), setJumps((x) => x + 1));
    const next = Object.keys(ADS).map(Number).find((i) => i >= upTo);
    if (next !== undefined) move(next, HAPPENED[next] - HAPPENED[upTo] + ADS[next]);
  };
  /** Just back from the half: nothing's happened in it yet. */
  const [third, setThird] = useState(false);
  const [sheet, setSheet] = useState(tv);
  const [board, setBoard] = useState<Board>({ parts: ["1st", "2nd", "3rd", "4th"], part: 0, clock: D.plays[from].clock ?? "10:30" });
  const [fans, setFans] = useState<Fans>({ off: [], often: "every" } as Fans);
  const [faces, setFaces] = useState<ReadonlySet<string>>(new Set(open ? [] : ["f8-0"]));
  const [mine, setMine] = useState<string | null>(null);
  const [bet, setBet] = useState(20);
  const plays = D.plays.slice(0, upTo + 1);
  const lastPlay = plays[plays.length - 1];
  const clock = state === "half" ? "Q2 0:00" : third ? "Q3 15:00" : `Q${lastPlay.period} ${lastPlay.clock}`;
  const over = state === "ended";
  const score = over ? { [ARI.id]: 17, [SF.id]: 24 } : state === "half" || third ? { [ARI.id]: 10, [SF.id]: 7 } : (field?.hold ?? lastPlay.score ?? {}) as Record<string, number>;
  const mark = (s: Side) => (
    <NightMark side={s} />
  );
  // One team over the other, as a scoreboard has it: side by side, three figures each ran it into the clock.
  const title = (
    <span className="flex w-full items-center gap-3">
      <span data-score className="grid flex-none grid-cols-[auto_auto] items-center gap-x-2 gap-y-1">
        {[ARI, SF].map((x) => (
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
  const ball = D.sides.find((x) => x.id === field?.ball);
  const arrow = (left: boolean) => <svg width="9" height="11" viewBox="0 0 12 15" aria-hidden><path d={left ? "M12 0L0 7.5L12 15z" : "M0 0L12 7.5L0 15z"} fill="currentColor" /></svg>;
  /** The down, over the clock, in the colour of whoever has the ball. */
  const down = state === "half" ? <b className="wl-down bg-edge">Half</b> : third ? null : field?.down ? (
    <b data-down-clock className="wl-down" style={{ background: ball ? ground(ball) : undefined }}>
      {field.left && arrow(true)}
      {field.down}
      {!field.left && arrow(false)}
    </b>
  ) : null;
  const lines: Line[] = plays.flatMap((p, i) => (!p.text || i < 2 ? [] : [
    { id: `p${i}`, t: i, kind: "play" as const, node: <PlayRow p={p} side={D.sides.find((s) => s.id === p.team)} /> },
    ...(FANS[i] ?? []).map(([who, text, up], k) => ({ id: `f${i}-${k}`, t: i + 0.1 * k, kind: "play" as const, node: <Fan id={`f${i}-${k}`} mark={ground(D.sides[who])} edge text={text} up={up} theirs={!open && i === 8 && k === 0 ? ["dev"] : []} on={faces.has(`f${i}-${k}`)} hint={i === upTo} onFace={open ? null : () => setFaces((x) => ((n) => (n.has(`f${i}-${k}`) ? n.delete(`f${i}-${k}`) : n.add(`f${i}-${k}`), n))(new Set(x)))} /> })),
    ...(!open && FRIENDS[i] ? [{ id: `w${i}`, t: i + 0.5, kind: "friend" as const, who: FRIENDS[i][0], text: FRIENDS[i][1] }] : []),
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
        <div className="-mt-1.5 flex flex-none flex-col"><Night up={over ? 3 : 2} of={4} was={over ? 2 : 2} root={over ? null : { who: <Head4 />, name: "McBride 85", games: 2 }} onOpen={() => {}} /></div>
      )}
      {state === "on" && !third && (
        <div className="mt-1.5 flex-none [&>section]:mt-0">
          <SpotStrip league={LEAGUE} sides={D.sides} plays={plays} lines={{}} people={{}} onField={setField} rest={{ sport: "football", words: `${startWord("football")} 8:20` }} />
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
      {!asking && (state === "on" || state === "half") && <Counting plays={plays} />}
      {live1 && state === "on" && <Late words={late ? `${back(late)} behind live, like your TV` : "As it happens"} moved={moved ? `Moved back ${back(late)}` : null} onSoon={() => (setLate(late + 30), setMoved(true))} onUndo={() => (setLate(Math.max(0, late - 30)), setMoved(false))} />}
      {!live1 && (state === "on" || state === "half") && (
        <Late words={null} moved={on ? `Moved ${on.by < 0 ? "back" : "on"} ${onBy(Math.abs(on.by))}` : null} skip={{ words: state === "half" ? "Skipped halftime" : "Skipped ads", onTap: skip }}
          onSoon={() => upTo > 1 && move(upTo - 1, -30)} onUndo={() => on && (setUpTo(on.was), setState(on.state), setThird(false), setOn(null), setJumps((x) => x + 1))} />
      )}
      <Talk lines={lines} faces={faces} friends={!open} here={ids} last={null} onFace={() => {}} onUndo={() => {}} onToo={() => {}} onUnfold={() => {}} />
      <Foot says={open ? "Tell everybody here" : of > 3 ? "Tell everybody" : "Tell Rose and Dev"} typed="" onType={() => {}} onSend={() => {}} reddit={<FromFans subs={[{ team: ARI.id, sub: "AZCardinals", color: ARI.color! }, { team: SF.id, sub: "49ers", color: SF.color! }]} fans={fans} onFans={setFans} />} />
      {sheet && <GameTv live={live1} late={late} board={board} onBoard={(b) => (setBoard(b), b.clock && !live1 && ((to) => to !== upTo && move(to, HAPPENED[to] - HAPPENED[upTo]))(playAt(b.part, b.clock)))} onLive={setLive} onMove={(n) => setLate((x) => Math.max(0, x - n))} onClose={() => setSheet(false)} />}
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
function Head4() {
  const src = typeof window === "undefined" ? null : ((window as unknown as { __HEADS?: Record<string, string> }).__HEADS?.mcbride ?? null);
  // eslint-disable-next-line @next/next/no-img-element -- handed over by whoever takes the pictures
  return src ? <img src={src} alt="" className="size-11 flex-none rounded-full bg-secondary object-cover" /> : <Team side={ARI} size="sm" />;
}
