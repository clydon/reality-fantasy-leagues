import type { Control, PageFacts, Spec } from "@/lib/game/start-gallery/index.js";
import type * as GalleryModule from "@/lib/game/start-gallery/index.js";

// The questions Describe's answer can ask back, designed once (docs/PLAN-describe-anything.md Decided 7, the user 2026-12-05: "the
// questions the ai can ask back are all about game design, so they can essentially live in a bank of how to present these
// questions ... each question can be well thought out and designed"). Every one is a setting of the game: a change's own control
// from the catalog (its options, range and words), asked in plain words, ranked by how much it changes how the game plays (1 first).
// Every main setting has one (scripts/dev-test/check-open-questions.js holds it to that); the ranking decides what's asked, two at
// most, of the ones the person's words didn't set; the rest are rows under the answer. Words in Survivor's nouns: say() puts them in
// the show's.

/** A question's family: what the person decides, and the control its design round gives it (PLAN-describe-anything.md D4b):
 *  how many (a count), how much (an amount), how it scores, who can be picked, and when. */
export type Family = "count" | "amount" | "scoring" | "picking" | "timing";

export type OpenQuestion = { key: string; row: string; change: string; control: Control; ask: string; rank: number; family: Family };

export const OPEN_QUESTIONS: Record<string, { ask: string; rank: 1 | 2; family: Family }> = {
  // How the game plays: asked first.
  "size.each": { ask: "How many castaways does everyone pick?", rank: 1, family: "count" },
  "size.plays": { ask: "Who scores each week?", rank: 1, family: "scoring" },
  "bank.start": { ask: "How many points does everyone start with?", rank: 1, family: "amount" },
  "standing.lives": { ask: "How many lives does everyone get?", rank: 1, family: "count" },
  "race.to": { ask: "First to how many points?", rank: 1, family: "amount" },
  "pickmeans.each": { ask: "How many picks an episode?", rank: 1, family: "count" },
  "card.each": { ask: "How many lines on each episode's card?", rank: 1, family: "count" },
  "teams.of": { ask: "How many teams?", rank: 1, family: "count" },
  "traitors.count": { ask: "How many Traitors?", rank: 1, family: "count" },
  "knockouts.out": { ask: "How many go out each time?", rank: 1, family: "count" },
  "coop.lives": { ask: "How many lives do you share?", rank: 1, family: "count" },
  "host.each": { ask: "How many questions does each host set?", rank: 1, family: "count" },
  "draft.budget": { ask: "How much does everyone have to spend?", rank: 1, family: "amount" },
  "cap.total": { ask: "What's everyone's spending cap?", rank: 1, family: "amount" },
  "pot.pot": { ask: "What's in the pot?", rank: 1, family: "amount" },
  "matchups.playoffs": { ask: "How many make the final?", rank: 1, family: "count" },
  // How it's shaped: asked when there's room.
  "size.n": { ask: "How many of them score?", rank: 2, family: "count" },
  "draft.own": { ask: "Can two of you have the same castaway?", rank: 2, family: "picking" },
  "draft.order": { ask: "How do you draft?", rank: 2, family: "picking" },
  "repeat.repeat": { ask: "Can you pick the same castaway again?", rank: 2, family: "picking" },
  "pickmeans.means": { ask: "Do you pick who stays, or who goes?", rank: 2, family: "picking" },
  "standing.mulligans": { ask: "How many wrong picks are forgiven?", rank: 2, family: "count" },
  "standing.buyback": { ask: "Can you buy back in?", rank: 2, family: "count" },
  "knockouts.every": { ask: "How often does someone go out?", rank: 2, family: "count" },
  "teams.made": { ask: "How are the teams made?", rank: 2, family: "picking" },
  "traitors.on": { ask: "When do the Traitors score?", rank: 2, family: "scoring" },
  "bank.take": { ask: "How much can one guess win?", rank: 2, family: "amount" },
  "parlay.times": { ask: "What does a ticket pay?", rank: 2, family: "amount" },
  "bounty.points": { ask: "What's a bounty worth?", rank: 2, family: "amount" },
  "toptwist.who": { ask: "Who picks the twist?", rank: 2, family: "picking" },
  "shakeup.kinds": { ask: "What sets off a new draft?", rank: 1, family: "timing" },
  "what.by": { ask: "What earns points?", rank: 2, family: "scoring" },
  "pool.where": { ask: "Who can everyone pick from?", rank: 2, family: "picking" },
  "replacements.replace": { ask: "When can you replace someone who goes home?", rank: 2, family: "picking" },
  "market.left": { ask: "What happens to money you don't spend?", rank: 2, family: "picking" },
  "knockouts.at": { ask: "When do the knockouts happen?", rank: 2, family: "timing" },
  "spread.of": { ask: "What should everyone's picks spread across?", rank: 2, family: "picking" },
  "weeks.ties": { ask: "What happens when a week is tied?", rank: 2, family: "scoring" },
  "early.per": { ask: "What makes a call worth less?", rank: 2, family: "scoring" },
  "ticket.min": { ask: "How many guesses make a ticket?", rank: 2, family: "count" },
  "card.from": { ask: "Who writes each episode's card?", rank: 2, family: "picking" },
  "teams.score": { ask: "How does a team score?", rank: 2, family: "scoring" },
  "coop.saves": { ask: "What saves a night?", rank: 2, family: "scoring" },
  "traitors.points": { ask: "What's a Traitor's hit worth?", rank: 2, family: "amount" },
  "majority.tie": { ask: "What if the most-picked answer is a tie?", rank: 2, family: "scoring" },
  "beatbot.none": { ask: "What if the bot makes no guess?", rank: 2, family: "scoring" },
  "redraft.overall": { ask: "How does the whole season add up?", rank: 2, family: "scoring" },
  "shakeup.ok": { ask: "Who decides a change has happened?", rank: 2, family: "timing" },
  // The settings a change brings when it's on (the AI's order can turn them on: a captain, keepers, a stake).
  "share.people": { ask: "How many people share a team?", rank: 1, family: "count" },
  "stake.most": { ask: "How much can one guess stake?", rank: 1, family: "amount" },
  "keepers.each": { ask: "How many does everyone keep?", rank: 1, family: "count" },
  "captain.times": { ask: "How much does your captain score?", rank: 1, family: "amount" },
  "times.when": { ask: "When do points multiply?", rank: 1, family: "timing" },
  "times.x": { ask: "How much do they multiply by?", rank: 2, family: "amount" },
  "handicap.points": { ask: "How big a head start do newcomers get each episode?", rank: 2, family: "amount" },
  "handicap.newTo": { ask: "Who counts as a newcomer?", rank: 2, family: "picking" },
  "side.points": { ask: "What's each side bet worth?", rank: 2, family: "amount" },
  "stake.odds": { ask: "What does a right bet pay?", rank: 2, family: "scoring" },
  "slots.slots": { ask: "How many slots for a pair?", rank: 2, family: "count" },
  "keepers.cost": { ask: "What does a keeper cost?", rank: 2, family: "picking" },
  "second.fallback": { ask: "What if only one goes home that night?", rank: 2, family: "scoring" },
  "joined.joined": { ask: "Which players does it count for?", rank: 2, family: "scoring" },
};

/** The changes asked as one question, answered by their own control (D4b's rounds): the question's key, its words and its family. */
const ONE_QUESTION: Record<string, { key: string; ask: string; family: Family }> = {
  size: { key: "team", ask: "How many each, and who scores?", family: "count" },
  draft: { key: "draft", ask: "How does everyone get their castaways?", family: "picking" },
};

/** The rows whose settings can be asked: every row but the details (joining, a clock on each pick). Every main setting of every
 *  row here has a question in the bank: scripts/dev-test/check-open-questions.js fails on one without. */
export const ASKED_ROWS = ["who", "compete", "bets", "play", "scoring", "twists", "season"];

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
        if (q) out.push({ key: `${c.id}.${k.id}`, row, change: c.id, control: k, ask: q.ask, rank: q.rank, family: q.family });
      }
    }
  }
  // A change asked as one question, where its own control answers it whole (D4b): your team (round 1, team-control.tsx: how many
  // each, who scores, how many of them) and how everyone gets their castaways (round 2, draft-control.tsx: the way, its sharing, an
  // auction's budget). Each takes its first question's place, at its most telling rank.
  const asked: OpenQuestion[] = [];
  for (const q of out) {
    const one = ONE_QUESTION[q.change];
    if (!one) asked.push(q);
    else if (!asked.some((x) => x.key === one.key)) {
      const parts = out.filter((x) => x.change === q.change);
      asked.push({ ...q, key: one.key, ask: one.ask, rank: Math.min(...parts.map((x) => x.rank)) as 1 | 2, family: one.family });
    }
  }
  return asked.sort((a, b) => a.rank - b.rank).slice(0, most);
}
