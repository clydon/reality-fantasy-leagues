"use client";

// The two games the lab reads out, as their rules, and as every setting they have (docs/design-round/replacements-shape.md, 6 and 7). Each choice says what it
// would do with this couch's own people: the server would work that out from the game as it stands; here it's worked out from the made-up one.
import { Lock, Tv } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Drawing } from "../../manage/rules/drawn";
import type { SettingGroup } from "../../manage/rules/every";
import { AllAtOnce, Both, HowMany, InOrder, JustOut, NewOne, SoMany, Trade, Ways, WhenShort, type Way } from "../../manage/rules/lever";
import { DueMark, LongMark, OutMark, PlayMark, PointsMark, ShareMark, TeamMark_, WinMark } from "../../manage/rules/marks";
import type { Rule } from "../../manage/rules/sentences";
import { num } from "../../show/replace/types";
import { Avatar } from "../../ui/bars";
import { toast } from "../../ui/toast";
import { castOf, COUCH, CUP, cupPoints, friend, LEAGUE, type World } from "./couch";
import { useGo } from "./go";

export type GameKey = "league" | "cup" | "outlast";
/** Where the game is: nothing's begun, partway, or partway with nothing left to change (over, or not yours to). */
export type At = "start" | "mid" | "text";

export interface Set {
  people: number;
  play: number;
  same: "can" | "cant";
  due: "watch" | "airs";
  out: "new" | "short" | "merge" | "out";
  two: "behind" | "ahead" | "turns" | "both";
  swap: "no" | "one" | "third" | "any";
  win: "week" | "total";
  long: "finale" | "merge" | "pick";
}
export const LEAGUE_SET: Set = { people: 5, play: 3, same: "can", due: "watch", out: "new", two: "both", swap: "no", win: "week", long: "finale" };
export const CUP_SET: Set = { people: 3, play: 3, same: "cant", due: "watch", out: "new", two: "behind", swap: "no", win: "total", long: "finale" };

// Every answer finishes "When somebody's out, you ...".
const OUT: Record<Set["out"], string> = { new: "pick someone new", short: "pick someone new once you can’t play 3", merge: "wait for the merge", out: "play on without them" };
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const TWO: Record<Set["two"], string> = { behind: "Whoever’s behind goes first", ahead: "Whoever’s ahead goes first", turns: "You take turns going first", both: "You both get them" };
const SWAP: Record<Set["swap"], string> = { no: "No", one: "One each, every episode", third: "One each, every 3 episodes", any: "As many as you like" };
const DUE: Record<Set["due"], string> = { watch: "Before you watch", airs: "When it airs" };

/** What's been changed on the page to tap through, from screen to screen. */
const KEPT = new Map<string, Set>();
/** What each choice opens to, with its state kept here so a tap shows. */
export function useGame(w: World, game: GameKey, at: At, start: Partial<Set> = {}) {
  const { live } = useGo();
  const id = `${game}:${at}`;
  const [s, setS] = useState<Set>(() => (live ? KEPT.get(id) : undefined) ?? { ...(game === "league" ? LEAGUE_SET : CUP_SET), ...start });
  const keep = (to: Set) => {
    if (live) KEPT.set(id, to);
    setS(to);
  };
  const put = <K extends keyof Set>(k: K, v: Set[K]) => {
    const was = s;
    keep({ ...s, [k]: v });
    toast(at === "mid" ? `Saved, from Episode ${game === "league" ? 8 : 4}` : "Saved", { undo: () => keep(was), ms: 4000 });
  };
  const c = castOf(w);
  const early = at === "start";
  const ep = game === "league" ? 7 : 3;
  const a = (call: string) => c.at(call, ep);
  const five = LEAGUE.sam.map(a);
  const points = cupPoints(w, 3);
  const order = [...COUCH].sort((x, y) => points[x] - points[y]);
  const line = (ids: string[]) => <InOrder who={ids.map((id) => friend(id, "sam"))} of={points} />;

  const stillFree = c.free(ep, Object.values(CUP).flat()).length;
  const outWays: Way[] =
    game === "league"
      ? [
          { id: "new", title: "Pick someone new", does: early ? "Your team’s always whole" : "This week Rose and Kim each get somebody new for Brady", draw: <NewOne out={a("Brady")} now={a("Kilby")} /> },
          { id: "short", title: cap(OUT.short), does: early ? "Losing two costs you nothing yet" : "Rose and Kim can still play 3, so nobody picks yet", draw: <WhenShort left={[a("Maggie"), a("Carter")]} out={a("Brady")} now={a("Kilby")} /> },
          ...(early ? [{ id: "merge", title: "Wait for the merge, then fill your team up", does: "Everybody at once, one time", draw: <AllAtOnce out={[a("Patt"), a("Jenna")]} now={[a("Mike"), a("Lewis")]} /> }] : []),
          { id: "out", title: "Play on without them", does: early ? "Out is out" : "Out is out. Rose and Kim have 4 left", draw: <JustOut out={[a("Brady")]} /> },
        ]
      : [
          { id: "new", title: "Pick someone new", does: `This week Rose for Patt, and Mo for Rob. ${stillFree} people are free`, draw: <NewOne out={a("Patt")} now={a("Kilby")} /> },
          { id: "merge", title: "Wait for the merge, then fill your team up", does: "Rose and Mo play on with 2 till Episode 7", draw: <AllAtOnce out={[a("Patt"), a("Rob")]} now={[a("Kilby"), a("Mike")]} /> },
          { id: "out", title: "Play on without them", does: "Out is out. Rose and Mo have 2 left", draw: <JustOut out={[a("Patt")]} /> },
        ];
  const twoWays: Way[] = [
    { id: "behind", title: TWO.behind, does: line(order) },
    { id: "ahead", title: TWO.ahead, does: line([...order].reverse()) },
    { id: "turns", title: TWO.turns, does: <>Get somebody, and you go to the back{line(["sam", "kim", "dev", "rose", "mo"])}</> },
    { id: "both", title: TWO.both, does: "Nobody waits. Each of you scores with them in full", draw: <Both one={a("Kilby")} who={[friend("rose"), friend("mo")]} /> },
  ];
  // The best trade there is this week, for whoever's looking: their lowest still in for the best free.
  const mine = (game === "league" ? LEAGUE.sam : CUP.sam).map(a).sort((x, y) => (x.points ?? 0) - (y.points ?? 0))[0];
  const best = c.free(ep, game === "league" ? LEAGUE.sam : [...Object.values(CUP).flat()])[0];
  const trade = `This week you could have swapped ${mine.name}, ${num(mine.points!)} points, for ${best.name}, ${num(best.points!)}`;
  const swapWays: Way[] = [
    { id: "no", title: SWAP.no, does: "You keep who you picked" },
    { id: "one", title: SWAP.one, does: trade, draw: <Trade go={mine} come={best} /> },
    { id: "third", title: SWAP.third, does: game === "league" ? "After Episodes 9 and 12" : "After Episodes 3, 6, 9 and 12" },
    { id: "any", title: SWAP.any, does: "Change your whole team in any week" },
  ];

  const change = {
    people: <HowMany label="How many people each" from={2} to={6} value={s.people} usual={5} onPick={(n) => put("people", n)} />,
    play: (
      <div className="flex flex-col gap-3">
        <SoMany of={five} play={s.play} size={52} />
        <HowMany label="How many play" from={1} to={5} value={s.play} usual={3} onPick={(n) => put("play", n)} />
      </div>
    ),
    same: (
      <Ways
        label="Can two of you have the same person?"
        value={s.same}
        usual="can"
        onPick={(v) => put("same", v as Set["same"])}
        ways={[
          { id: "can", title: "Can have the same person", does: "You each pick in private, whenever you like", draw: <Both one={a("Maggie")} who={[friend("rose"), friend("mo")]} /> },
          { id: "cant", title: "Can’t have the same person", does: "You take turns picking. What’s yours is only yours" },
        ]}
      />
    ),
    due: (
      <Ways
        label="When you choose them by"
        value={s.due}
        usual="watch"
        onPick={(v) => put("due", v as Set["due"])}
        ways={[
          { id: "watch", title: DUE.watch, does: "Whenever that is for you" },
          { id: "airs", title: DUE.airs, does: "Wednesday 8 PM, for everybody" },
        ]}
      />
    ),
    out: <Ways label="When somebody’s out" value={s.out} usual="new" onPick={(v) => put("out", v as Set["out"])} ways={outWays} />,
    two: <Ways label="Two of you want the same person" value={s.two} usual="behind" onPick={(v) => put("two", v as Set["two"])} ways={twoWays} />,
    swap: <Ways label="Swap somebody who’s still in" value={s.swap} usual="no" onPick={(v) => put("swap", v as Set["swap"])} ways={swapWays} />,
    win: (
      <Ways
        label="How it’s won"
        value={s.win}
        usual="week"
        onPick={(v) => put("win", v as Set["win"])}
        ways={[
          { id: "week", title: "Up against one of your friends each week", does: "Whoever wins the most weeks wins" },
          { id: "total", title: "All of you together", does: "Most points at the end wins" },
        ]}
      />
    ),
    long: (
      <Ways
        label="How long it runs"
        value={s.long}
        usual="finale"
        onPick={(v) => put("long", v as Set["long"])}
        ways={[
          { id: "finale", title: "To the finale", does: "13 episodes" },
          { id: "merge", title: "To the merge", does: "7 episodes" },
          { id: "pick", title: "To an episode you choose" },
        ]}
      />
    ),
  } satisfies Record<string, ReactNode>;

  const top = new Map(w.top.map((x) => [x.id, x.points]));
  const points_ = `Winning immunity is ${num(top.get("immunityChallengeWon") ?? 0)} points, finding an idol ${num(top.get("advantagesGot") ?? 0)}.`;
  const can = (node: ReactNode, when: At[]) => (when.includes(at) ? node : undefined);
  const outAnswer = OUT[s.out];
  const outAfter = s.out === "merge" ? "then fill your team up." : ".";
  const cup = CUP.sam.map(a);
  const mark = {
    people: <TeamMark_ of={game === "league" ? five : [...cup, a("Maggie")]} />,
    same: <ShareMark one={a(game === "league" ? "Maggie" : "Carter")} who={game === "league" && s.same === "can" ? [friend("rose"), friend("sam")] : [friend("sam")]} />,
    play: <PlayMark of={five} play={s.play} />,
    due: <DueMark when={s.due} />,
    out: <OutMark out={a(game === "league" ? "Brady" : "Patt")} now={s.out === "out" ? null : a("Kilby")} />,
    win: <WinMark who={[friend("sam"), friend("mo")]} />,
    long: <LongMark done={ep} all={s.long === "merge" ? 7 : 13} />,
    points: <PointsMark n={top.get("immunityChallengeWon") ?? 0} />,
  };
  const outRule: Rule = { id: "out", mark: mark.out, before: "When somebody’s out, you", answer: outAnswer, after: outAfter, usually: s.out !== "new" && game !== "outlast" ? "you pick someone new" : null, change: can(change.out, ["start", "mid"]) };
  const rules: Rule[] =
    game === "outlast"
      ? [
          { id: "people", mark: mark.people, answer: "You each have 4 people. The longer they last, the more you score." },
          outRule,
          { id: "win", mark: mark.win, answer: "Most points at the end wins." },
        ]
      : game === "league"
        ? [
            ...(early
              ? [
                  { id: "people", mark: mark.people, before: "You each pick", answer: `${s.people} people`, after: ".", change: change.people },
                  { id: "same", mark: mark.same, before: "Two of you", answer: s.same === "can" ? "can have the same person" : "can’t have the same person", after: ".", change: change.same },
                ]
              : [{ id: "people", mark: mark.people, answer: "You each have 5 people. Two of you can have the same one." }]),
            { id: "play", mark: mark.play, before: "Play", answer: `${s.play} of your ${s.people}`, after: "each episode. Only they score.", change: can(change.play, ["start", "mid"]) },
            { id: "due", mark: mark.due, before: "Choose them", answer: DUE[s.due].toLowerCase(), after: ".", change: can(change.due, ["start", "mid"]) },
            outRule,
            s.win === "week"
              ? { id: "win", mark: mark.win, before: "Each week you’re up against", answer: "one of your friends", after: early ? "Most wins takes it." : ". Most wins takes it.", change: can(change.win, ["start"]) }
              : { id: "win", mark: mark.win, answer: "Most points at the end wins", after: ".", change: can(change.win, ["start"]) },
            { id: "long", mark: mark.long, before: "It runs", answer: s.long === "finale" ? "to the finale" : s.long === "merge" ? "to the merge" : "to Episode 10", after: ".", change: can(change.long, ["start", "mid"]) },
            { id: "points", mark: mark.points, answer: points_, href: "#scoring" },
          ]
        : [
            { id: "people", mark: mark.people, answer: "You each have 3 people, and nobody else can have yours." },
            outRule,
            { id: "win", mark: mark.win, answer: "Most points at the end wins." },
            { id: "long", mark: mark.long, before: "It runs", answer: s.long === "finale" ? "to the finale" : "to the merge", after: ".", change: can(change.long, ["start", "mid"]) },
            { id: "points", mark: mark.points, answer: points_, href: "#scoring" },
          ];

  const open = (node: ReactNode, when: At[]) => (when.includes(at) ? node : undefined);
  const shared = s.same === "can";
  const groups: SettingGroup[] = [
    {
      name: "Your team",
      settings: [
        { id: "people", name: "People each", value: String(s.people), usually: game === "league" && s.people !== 5 ? "5" : null, change: open(change.people, ["start"]) },
        { id: "draft", name: "The draft", value: shared ? "In secret, all at once" : "Turns, there and back", page: at === "start" },
        { id: "same", name: "Two teams can share a person", value: shared ? "Yes" : "No", usually: shared ? null : "yes", change: open(change.same, ["start"]) },
        ...(game === "league"
          ? [
              { id: "play", name: "Play each episode", value: `${s.play} of your ${s.people}`, usually: s.play !== 3 ? "3" : null, change: open(change.play, ["start", "mid"]) },
              { id: "due", name: "Your 3 are due", value: DUE[s.due], usually: s.due !== "watch" ? "before you watch" : null, change: open(change.due, ["start", "mid"]) },
              { id: "forgot", name: "Forget your 3", value: "Last time’s play again" },
              { id: "hide", name: "The others see your 3", value: at === "start" ? "Once it starts" : "Straight away", usually: at === "start" ? null : "once it starts", page: at !== "text" },
              { id: "captain", name: "A captain, who counts double", value: "None", page: at === "start" },
            ]
          : [{ id: "play", name: "Play each episode", value: "All 3" }]),
      ],
    },
    {
      name: "When somebody’s out",
      settings: [
        { id: "out", name: "When somebody’s out", value: cap(outAnswer), usually: s.out !== "new" ? "pick someone new" : null, change: open(change.out, ["start", "mid"]) },
        { id: "outdue", name: "New people are due", value: "Before the next episode" },
        { id: "forgot2", name: "Forget to pick", value: "The best one free comes in" },
        { id: "two", name: "If two of you want the same one", value: shared ? "You both get them" : { behind: "Whoever’s behind", ahead: "Whoever’s ahead", turns: "Take turns", both: "You both get them" }[s.two], usually: !shared && s.two !== "behind" ? "whoever’s behind" : null, change: shared ? undefined : open(change.two, ["start", "mid"]) },
        { id: "old", name: "A new person’s points", value: "From the next episode" },
        { id: "swap", name: "Swap somebody who’s still in", value: SWAP[s.swap], usually: s.swap !== "no" ? "no" : null, change: open(change.swap, ["start", "mid"]) },
        { id: "trade", name: "Trades between you", value: "No" },
      ],
    },
    {
      name: "Points, and how it’s won",
      settings: [
        { id: "scoring", name: "What’s worth points", value: `${w.things} things`, page: true },
        ...(game === "league" ? [] : [{ id: "extra", name: "Episodes that count extra", value: "The finale, double", usually: "none", page: at !== "text" }]),
        { id: "win", name: "How it’s won", value: s.win === "week" ? "Most weeks won" : "Most points", change: open(change.win, ["start"]) },
        ...(game === "league" && s.win === "week"
          ? [
              { id: "odd", name: "With five of you", value: "One plays the middle score" },
              { id: "tie", name: "A tied week", value: "Half a win each" },
              { id: "playoffs", name: "Playoffs", value: "Top 2, last episode", page: at === "start" },
            ]
          : [{ id: "tie", name: "A tie at the end", value: "You share it" }]),
      ],
    },
    {
      name: "When, and who’s in it",
      settings: [
        { id: "from", name: "It starts", value: "Episode 1", page: at === "start" },
        { id: "long", name: "It runs", value: s.long === "finale" ? "To the finale" : "To the merge", usually: s.long !== "finale" ? "to the finale" : null, change: open(change.long, ["start", "mid"]) },
        { id: "pace", name: "You watch", value: "When you like", page: at === "start" },
        { id: "join", name: "Who can join", value: at === "start" ? "Anyone here" : "They ask first", usually: at === "start" ? null : "anyone here", page: at !== "text" },
        { id: "help", name: "Who helps run it", value: "Dev", page: at !== "text" },
        { id: "bots", name: "Computer players", value: "None", page: at !== "text" },
        { id: "twist", name: "If the show adds something new", value: "It scores, and you’re told", page: at !== "text" },
        { id: "freeze", name: "Freeze every setting", value: "No", page: at !== "text" },
      ],
    },
  ];

  // The same facts as pictures (direction B).
  const drawn: Drawing[] = [
    { id: "play", picture: <SoMany of={five} play={s.play} size={50} />, words: `${s.play} of your ${s.people} play each episode`, change: can(change.play, ["start", "mid"]) },
    {
      id: "due",
      picture: (
        <span className="flex w-full items-center" aria-hidden>
          <span className="h-1 flex-1 rounded-full bg-foreground/70" />
          <span className="mx-1.5 grid size-8 place-items-center rounded-[3px] bg-secondary">
            <Lock className="size-4" />
          </span>
          <span className="h-0.5 w-5 bg-border" />
          <span className="ml-1.5 grid size-11 place-items-center rounded-[3px] bg-secondary">
            <Tv className="size-6" />
          </span>
          <span className="h-0.5 w-16 bg-border" />
        </span>
      ),
      words: s.due === "watch" ? "Chosen before you watch" : "Chosen before it airs",
      change: can(change.due, ["start", "mid"]),
    },
    { id: "out", picture: <span className="origin-left scale-[1.45]"><NewOne out={a("Brady")} now={a("Kilby")} /></span>, words: `When somebody’s out, you ${outAnswer}`, change: can(change.out, ["start", "mid"]) },
    {
      id: "win",
      picture: (
        <span className="flex w-full items-center gap-2.5" aria-hidden>
          <Avatar id="sam" name="Sam" size={36} />
          <b className="type-num text-num">14.5</b>
          <span className="flex h-2 flex-1 gap-[3px]">
            <i className="flex-[14.5] bg-foreground" />
            <i className="flex-[11] bg-muted-foreground/50" />
          </span>
          <b className="type-num text-num text-muted-foreground">11</b>
          <Avatar id="mo" name="Mo" size={36} />
        </span>
      ),
      words: "Each week you’re up against one of your friends",
    },
    {
      id: "long",
      picture: (
        <span className="flex w-full items-end gap-[5px]" aria-hidden>
          {Array.from({ length: 13 }, (_, i) => (
            <i key={i} className={`flex-1 rounded-[2px] ${i < ep ? "h-3 bg-foreground/70" : i === 12 ? "h-7 bg-foreground/25" : "h-3 bg-foreground/15"}`} />
          ))}
        </span>
      ),
      words: s.long === "finale" ? "To the finale, 13 episodes" : "To the merge, 7 episodes",
      change: can(change.long, ["start", "mid"]),
    },
  ];
  // And as a list, by the names a list would give them (direction C).
  const by = new Map(groups.flatMap((x) => x.settings).map((x) => [x.id, x]));
  const list = [
    { id: "people", title: "People each", value: String(s.people) },
    { id: "same", title: "Same person on two teams", value: shared ? "Yes" : "No" },
    { id: "play", title: "Play each episode", value: `${s.play} of ${s.people}` },
    { id: "due", title: "Choose by", value: DUE[s.due] },
    { id: "out", title: "When somebody’s out", value: cap(outAnswer) },
    { id: "win", title: "How it’s won", value: "Most weeks won" },
    { id: "long", title: "How long", value: s.long === "finale" ? "To the finale" : "To the merge" },
  ].map((x) => ({ ...x, change: by.get(x.id)?.change }));
  return { s, put, rules, groups, change, drawn, list, ep, cast: c, from: at === "mid" ? `Episode ${ep + 1}` : null };
}
