"use client";

// The two games the lab reads out, as their rules, and as every setting they have (docs/design-round/replacements-shape.md, 6 and 7). Each choice says what it
// would do with this couch's own people: the server would work that out from the game as it stands; here it's worked out from the made-up one.
import { Lock, Tv } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Drawing } from "../../manage/rules/drawn";
import type { SettingGroup } from "../../manage/rules/every";
import { AllAtOnce, Both, HowMany, InOrder, JustOut, NewOne, SoMany, Trade, Ways, type Way } from "../../manage/rules/lever";
import type { Rule } from "../../manage/rules/sentences";
import { num } from "../../show/replace/types";
import { Avatar } from "../../ui/bars";
import { castOf, COUCH, CUP, cupPoints, friend, LEAGUE, type World } from "./couch";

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

const OUT: Record<Set["out"], string> = { new: "Pick someone new", short: "Pick someone new if you’re short", merge: "Nobody new till the merge", out: "Out is out" };
const MERGE = "Nobody new till the merge, then everybody fills up";
const TWO: Record<Set["two"], string> = { behind: "Whoever’s behind goes first", ahead: "Whoever’s ahead goes first", turns: "You take turns going first", both: "You both get them" };
const SWAP: Record<Set["swap"], string> = { no: "No", one: "1 an episode", third: "1 every 3 episodes", any: "As many as you like" };
const DUE: Record<Set["due"], string> = { watch: "Before you watch", airs: "When it airs" };

/** What each choice opens to, with its state kept here so a tap shows. */
export function useGame(w: World, game: GameKey, at: At, start: Partial<Set> = {}) {
  const [s, setS] = useState<Set>({ ...(game === "league" ? LEAGUE_SET : CUP_SET), ...start });
  const put = <K extends keyof Set>(k: K, v: Set[K]) => setS((x) => ({ ...x, [k]: v }));
  const c = castOf(w);
  const early = at === "start";
  const ep = game === "league" ? 7 : 3;
  const a = (call: string) => c.at(call, ep);
  const five = LEAGUE.sam.map(a);
  const points = cupPoints(w, 3);
  const order = [...COUCH].sort((x, y) => points[x] - points[y]);
  const line = (ids: string[]) => <InOrder who={ids.map((id) => friend(id, "sam"))} of={points} />;

  const outWays: Way[] =
    game === "league"
      ? [
          { id: "new", title: OUT.new, does: early ? "Your team’s always whole" : "This week Rose and Kim each pick somebody for Brady", draw: <NewOne out={a("Brady")} now={a("Mike")} /> },
          { id: "short", title: OUT.short, does: early ? "Once you can’t play 3" : "Rose and Kim can still play 3, so nobody picks yet", draw: <JustOut out={[a("Brady")]} /> },
          ...(early ? [{ id: "merge", title: MERGE, does: "Out is out until then", draw: <AllAtOnce out={[a("Patt"), a("Jenna")]} now={[a("Mike"), a("Lewis")]} /> }] : []),
          { id: "out", title: OUT.out, does: early ? "What you draft is what you’ve got" : "Rose and Kim play on with 4", draw: <JustOut out={[a("Brady")]} /> },
        ]
      : [
          { id: "new", title: OUT.new, does: "This week: Rose for Patt, Mo for Rob", draw: <NewOne out={a("Patt")} now={a("Kilby")} /> },
          { id: "merge", title: MERGE, does: "Rose and Mo play on with 2 till Episode 7", draw: <AllAtOnce out={[a("Patt"), a("Rob")]} now={[a("Kilby"), a("Mike")]} /> },
          { id: "out", title: OUT.out, does: "Rose and Mo play on with 2", draw: <JustOut out={[a("Patt"), a("Rob")]} /> },
        ];
  const twoWays: Way[] = [
    { id: "behind", title: TWO.behind, does: line(order) },
    { id: "ahead", title: TWO.ahead, does: line([...order].reverse()) },
    { id: "turns", title: TWO.turns, does: <>Whoever got somebody last goes to the back{line(["sam", "kim", "dev", "rose", "mo"].map((x) => x))}</> },
    { id: "both", title: TWO.both, does: "Rose and Mo would both have Kilby", draw: <Both one={a("Kilby")} who={[friend("rose"), friend("mo")]} /> },
  ];
  // The best trade there is this week, for whoever's looking: their lowest still in for the best free.
  const mine = (game === "league" ? LEAGUE.sam : CUP.sam).map(a).sort((x, y) => (x.points ?? 0) - (y.points ?? 0))[0];
  const best = c.free(ep, game === "league" ? LEAGUE.sam : [...Object.values(CUP).flat()])[0];
  const trade = `This week you could have swapped ${mine.name}, ${num(mine.points!)} points, for ${best.name}, ${num(best.points!)}`;
  const swapWays: Way[] = [
    { id: "no", title: SWAP.no, does: "You keep who you picked" },
    { id: "one", title: SWAP.one, does: trade, draw: <Trade go={mine} come={best} /> },
    { id: "third", title: SWAP.third, does: "After Episodes 9 and 12 from here" },
    { id: "any", title: SWAP.any, does: "Everybody starts over every week" },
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
    out: <Ways label="Somebody’s out?" value={s.out} usual="new" onPick={(v) => put("out", v as Set["out"])} ways={outWays} />,
    two: <Ways label="Two of you want the same person" value={s.two} usual="behind" onPick={(v) => put("two", v as Set["two"])} ways={twoWays} />,
    swap: <Ways label="Swap somebody who’s still in" value={s.swap} usual="no" onPick={(v) => put("swap", v as Set["swap"])} ways={swapWays} />,
    win: (
      <Ways
        label="How it’s won"
        value={s.win}
        usual="week"
        onPick={(v) => put("win", v as Set["win"])}
        ways={[
          { id: "week", title: "Each week you play one of the others", does: "Most weeks won wins it" },
          { id: "total", title: "Most points at the end wins" },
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
  const points_ = `Winning immunity is worth ${num(top.get("immunityChallengeWon") ?? 0)}, an idol ${num(top.get("advantagesGot") ?? 0)}, being voted out ${num(top.get("votedOut") ?? 0)}.`;
  const can = (node: ReactNode, when: At[]) => (when.includes(at) ? node : undefined);
  const outAnswer = OUT[s.out];
  const outAfter = s.out === "merge" ? ", then everybody fills up." : ".";
  const rules: Rule[] =
    game === "outlast"
      ? [
          { id: "people", before: "You each have", answer: "4 people", after: "." },
          { id: "score", answer: "The longer they last, the more you score." },
          { id: "out", before: "Somebody’s out?", answer: outAnswer, after: outAfter, change: can(change.out, ["start", "mid"]) },
          { id: "win", answer: "Most points at the end wins." },
        ]
      : game === "league"
        ? [
            { id: "people", before: early ? "You each pick" : "You each have", answer: `${s.people} people`, after: ".", change: can(change.people, ["start"]) },
            { id: "same", before: "Two of you", answer: s.same === "can" ? "can have the same person" : "can’t have the same person", after: ".", change: can(change.same, ["start"]) },
            { id: "play", before: "Play", answer: `${s.play} of your ${s.people}`, after: "each episode.", change: can(change.play, ["start", "mid"]) },
            { id: "due", before: "Choose them", answer: DUE[s.due].toLowerCase(), after: ".", change: can(change.due, ["start", "mid"]) },
            { id: "out", before: "Somebody’s out?", answer: outAnswer, after: outAfter, usually: s.out !== "new" ? "you pick someone new" : null, change: can(change.out, ["start", "mid"]) },
            { id: "win", before: s.win === "week" ? "Each week you play" : "", answer: s.win === "week" ? "one of the others" : "Most points at the end wins", after: ".", change: can(change.win, ["start"]) },
            { id: "long", before: "It runs", answer: s.long === "finale" ? "to the finale" : s.long === "merge" ? "to the merge" : "to Episode 10", after: ".", change: can(change.long, ["start", "mid"]) },
            { id: "points", answer: points_, href: "#scoring" },
          ]
        : [
            { id: "people", before: "You each have", answer: "3 people", after: ", and nobody else can have yours." },
            { id: "out", before: "Somebody’s out?", answer: outAnswer, after: outAfter, usually: s.out !== "new" ? "you pick someone new" : null, change: can(change.out, ["start", "mid"]) },
            { id: "win", answer: "Most points at the end wins." },
            { id: "long", before: "It runs", answer: s.long === "finale" ? "to the finale" : "to the merge", after: ".", change: can(change.long, ["start", "mid"]) },
            { id: "points", answer: points_, href: "#scoring" },
          ];

  const open = (node: ReactNode, when: At[]) => (when.includes(at) ? node : undefined);
  const shared = s.same === "can";
  const groups: SettingGroup[] = [
    {
      name: "Your team",
      settings: [
        { id: "people", name: "People each", value: String(s.people), usually: game === "league" && s.people !== 5 ? "5" : null, change: open(change.people, ["start"]) },
        ...(game === "league" ? [{ id: "play", name: "How many play", value: `${s.play} of ${s.people}`, usually: s.play !== 3 ? "3" : null, change: open(change.play, ["start", "mid"]) }] : []),
        { id: "draft", name: "How you draft", value: shared ? "In private" : "Taking turns", page: at === "start" },
        { id: "same", name: "Two of you with the same person", value: shared ? "Yes" : "No", usually: shared ? null : "yes", change: open(change.same, ["start"]) },
        ...(game === "league"
          ? [
              { id: "due", name: "Choose them by", value: DUE[s.due], usually: s.due !== "watch" ? "before you watch" : null, change: open(change.due, ["start", "mid"]) },
              { id: "hide", name: "Your friends see who’s playing", value: "Once it starts", page: at !== "text" },
              { id: "captain", name: "A captain, who counts double", value: "None", page: at === "start" },
            ]
          : []),
      ],
    },
    {
      name: "When somebody’s out",
      settings: [
        { id: "out", name: "Somebody’s out", value: outAnswer, usually: s.out !== "new" ? "pick someone new" : null, change: open(change.out, ["start", "mid"]) },
        { id: "two", name: "Two want the same person", value: shared ? TWO.both : { behind: "Whoever’s behind", ahead: "Whoever’s ahead", turns: "You take turns", both: TWO.both }[s.two], usually: !shared && s.two !== "behind" ? "whoever’s behind" : null, change: shared ? undefined : open(change.two, ["start", "mid"]) },
        { id: "swap", name: "Swap somebody who’s still in", value: SWAP[s.swap], usually: s.swap !== "no" ? "no" : null, change: open(change.swap, ["start", "mid"]) },
        { id: "came", name: "Who came in so far", value: game === "league" ? "9 people" : "4 people", page: true },
      ].filter((x) => at !== "start" || x.id !== "came"),
    },
    {
      name: "Points",
      settings: [
        { id: "scoring", name: "What’s worth points", value: `${w.things} things`, page: true },
        { id: "extra", name: "Episodes that count extra", value: "The finale, double", usually: "none", page: at !== "text" },
        { id: "win", name: "How it’s won", value: s.win === "week" ? "Most weeks won" : "Most points", change: open(change.win, ["start"]) },
        ...(game === "league" ? [{ id: "playoffs", name: "Playoffs", value: "Top 2, last episode", page: at === "start" }] : []),
      ],
    },
    {
      name: "When, and who’s in it",
      settings: [
        { id: "from", name: "It starts", value: "Episode 1", page: at === "start" },
        { id: "long", name: "It runs", value: s.long === "finale" ? "To the finale" : "To the merge", usually: s.long !== "finale" ? "to the finale" : null, change: open(change.long, ["start", "mid"]) },
        { id: "pace", name: "Everybody watches", value: "When they like", page: at === "start" },
        { id: "join", name: "Who can join", value: at === "start" ? "Anyone here" : "They ask first", usually: at === "start" ? null : "anyone here", page: at !== "text" },
        { id: "bots", name: "Computer players", value: "None", page: at !== "text" },
        { id: "twist", name: "When the show adds a twist", value: "It counts, and says so", page: at !== "text" },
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
    { id: "out", picture: <span className="origin-left scale-[1.45]"><NewOne out={a("Brady")} now={a("Mike")} /></span>, words: `Somebody’s out: ${outAnswer.toLowerCase()}`, change: can(change.out, ["start", "mid"]) },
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
      words: "You play one of the others each week",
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
    { id: "out", title: "When somebody’s out", value: outAnswer },
    { id: "win", title: "How it’s won", value: "Weekly matchups" },
    { id: "long", title: "How long", value: s.long === "finale" ? "To the finale" : "To the merge" },
  ].map((x) => ({ ...x, change: by.get(x.id)?.change }));
  return { s, put, rules, groups, change, drawn, list, ep, cast: c, from: at === "mid" ? `Episode ${ep + 1}` : null };
}
