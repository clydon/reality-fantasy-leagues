import type { Control, PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";

// The questions Describe's answer can ask back, designed once (docs/PLAN-describe-anything.md Decided 7, the user 2026-12-05: "the
// questions the ai can ask back are all about game design, so they can essentially live in a bank of how to present these
// questions ... each question can be well thought out and designed"). Every one is a setting of the game: a change's own control
// from the catalog (its options, range and words), asked in plain words, ranked by how much it changes how the game plays (1 first).
// Only these are asked, two at most, of the ones the person's words didn't set; every other setting is a row under the answer. Words
// in Survivor's nouns: say() puts them in the show's.

export type OpenQuestion = { key: string; row: string; change: string; control: Control; ask: string; rank: number };

export const OPEN_QUESTIONS: Record<string, { ask: string; rank: 1 | 2 }> = {
  // How the game plays: asked first.
  "size.each": { ask: "How many castaways does everyone pick?", rank: 1 },
  "size.plays": { ask: "Who scores each week?", rank: 1 },
  "bank.start": { ask: "How many points does everyone start with?", rank: 1 },
  "standing.lives": { ask: "How many lives does everyone get?", rank: 1 },
  "race.to": { ask: "First to how many points?", rank: 1 },
  "pickmeans.each": { ask: "How many picks an episode?", rank: 1 },
  "card.each": { ask: "How many lines on each episode's card?", rank: 1 },
  "teams.of": { ask: "How many teams?", rank: 1 },
  "traitors.count": { ask: "How many Traitors?", rank: 1 },
  "knockouts.out": { ask: "How many go out each time?", rank: 1 },
  "coop.lives": { ask: "How many lives do you share?", rank: 1 },
  "host.each": { ask: "How many questions does each host set?", rank: 1 },
  "draft.budget": { ask: "How much does everyone have to spend?", rank: 1 },
  "cap.total": { ask: "What's everyone's spending cap?", rank: 1 },
  "pot.pot": { ask: "What's in the pot?", rank: 1 },
  "matchups.playoffs": { ask: "How many make the final?", rank: 1 },
  // How it's shaped: asked when there's room.
  "size.n": { ask: "How many of them score?", rank: 2 },
  "draft.own": { ask: "Can two of you have the same castaway?", rank: 2 },
  "draft.order": { ask: "How do you draft?", rank: 2 },
  "repeat.repeat": { ask: "Can you pick the same castaway again?", rank: 2 },
  "pickmeans.means": { ask: "Do you pick who stays, or who goes?", rank: 2 },
  "standing.mulligans": { ask: "How many wrong picks are forgiven?", rank: 2 },
  "standing.buyback": { ask: "Can you buy back in?", rank: 2 },
  "knockouts.every": { ask: "How often does someone go out?", rank: 2 },
  "teams.made": { ask: "How are the teams made?", rank: 2 },
  "traitors.on": { ask: "When do the Traitors score?", rank: 2 },
  "bank.take": { ask: "How much can one guess win?", rank: 2 },
  "parlay.times": { ask: "What does a ticket pay?", rank: 2 },
  "bounty.points": { ask: "What's a bounty worth?", rank: 2 },
  "toptwist.who": { ask: "Who picks the twist?", rank: 2 },
};

/** The rows whose settings can be asked (the details and the scoring table stay rows). */
const ASKED_ROWS = ["who", "compete", "bets", "play", "twists"];

/**
 * What a game's settings leave open to ask, in the bank's order: each on change's main control with a bank question that the
 * person's words didn't give a value (`said`: `change.control` keys from the AI's order), two at most.
 */
export function openQuestions(gm: typeof GalleryModule, spec: Spec, pg: PageFacts, said: string[], most = 2): OpenQuestion[] {
  const out: OpenQuestion[] = [];
  for (const row of ASKED_ROWS) {
    let states: ReturnType<typeof gm.changeStates> = [];
    try {
      states = gm.changeStates(spec, row, pg).filter((s) => s.on);
    } catch {
      continue;
    }
    for (const c of states) {
      for (const k of c.controls.filter((x) => !x.more)) {
        if (said.includes(`${c.id}.${k.id}`)) continue;
        const q = OPEN_QUESTIONS[`${c.id}.${k.id}`];
        if (q) out.push({ key: `${c.id}.${k.id}`, row, change: c.id, control: k, ask: q.ask, rank: q.rank });
      }
    }
  }
  return out.sort((a, b) => a.rank - b.rank).slice(0, most);
}
