import { bare, type AskSide, type BreakAsk, type BreakSport, type Called } from "./ask-breaks";
import { BASKETBALL } from "./ask-basketball";
import { HOCKEY } from "./ask-hockey";
import type { QuickAsk, QuickSport } from "./quick";

// The sports whose questions are all their own (ask-breaks.ts), as every screen, a room and our server read a question: each is a line of quick.ts's QUICKS. Nothing of any one sport is here. When each of them
// asks, and what: pace-breaks.ts. Pure; tests/quick-breaks.test.js.
//
// Every one of theirs is a quick one in how it's kept and sent, the long ones too: what's asked and never its words, so each settles in its own sport's file and nowhere else.

/** Their kinds, each with its sport in front. */
export type BreakKind = `${"basketball" | "hockey" | "baseball"}-${string}`;

/** A call carries one name (make-game.ts ofName). Where it's about two people, it's both, with this between. */
const AND = " and ";
export const namesOf = (who: string[]): string => who.join(AND);
/** How a question says whoever's in it, from the name it came with. */
const calledIn = (a: QuickAsk, name: string): Called => {
  const [one, two] = a.and ? name.split(AND) : [name];
  return (id) => (id === bare(a.who) ? one : id === bare(a.and) ? (two ?? "") : "");
};

export function quickSport(sport: BreakSport): QuickSport {
  const whole = (a: QuickAsk): BreakAsk => ((({ kind: _, ...rest }) => ({ ...rest, of: `${sport.name}-${a.of}` }))(a));
  const two = (sides: { id: string; short: string }[]) => [sides[0] ?? { id: "", short: "" }, sides[1] ?? { id: "", short: "" }] as [AskSide, AskSide];
  return {
    name: sport.name,
    of: sport.of,
    fine: (a, sides) => sport.fine(whole(a), sides),
    text: (a, name) => (a.who || a.team ? (name ? (sport.text?.(whole(a), calledIn(a, name), name) ?? null) : null) : (sport.text?.(whole(a), () => "", "") ?? null)),
    // (Our server hasn't the two teams till there's a play: the one before it begins has no answers of theirs to check it by, as football's.)
    says: (a, name, seen, sides) => ((v) => ({ ...v, answers: v.answers.filter((x) => x.value) }))(sport.says(whole(a), calledIn(a, name), seen, two(sides))),
    when: (a, seen) => sport.when(whole(a), seen),
    near(a, plays) {
      const s = sport.standing(whole(a), plays);
      const left = s ? s.to - s.now : 0;
      return s && left > 0 ? `${left} ${left === 1 ? s.unit.replace(/s$/, "") : s.unit} to go` : null;
    },
    standing: (a, plays) => sport.standing(whole(a), plays),
    swings: sport.swings,
    result: (a, name, answer, sides) => sport.result(whole(a), calledIn(a, name), answer, two(sides)),
    came: (a, plays, i, over) => (({ answer, at }) => ({ answer, at }))(sport.came(whole(a), plays, i, over)),
    about: (a) => ((x) => (x === "play" ? "drive" : x))(sport.about(whole(a))),
    far: (a) => sport.far(whole(a)),
    // Whose ball it turns out to be is the question's own to settle: it's off where it was never theirs.
    next: () => false,
    snap: sport.snap,
    touch: "any",
    breaks: (plays, i) => sport.stops(plays, null).some((s) => s.i === i),
    fact: sport.fact,
  };
}

export const BASKETBALL_QUICK = quickSport(BASKETBALL);
export const HOCKEY_QUICK = quickSport(HOCKEY);
