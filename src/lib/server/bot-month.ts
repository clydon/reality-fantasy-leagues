import { botAllowance, type Allowance } from "./ask-bot";

// The last of the bot's allowance (docs/HOSTING.md). ChatGPT's website, where it asks first, has none we've met; its backup (Codex: bot-door.ts) has a month's, one for everybody, and what the
// clock looks up by itself (api/cron/bot-research) can use all of it while nobody's waiting. So while it's on its backup, from SAVE_FROM percent used till it starts again, what's left is for people who are:
//
//   goes on    anything somebody tapped; a show somebody's just added; results, a write-up and a couch's own moments from an episode in the last three days, on a show that's being
//              watched; a tie between two answers; a game's card or our bot's own call
//   waits      everything else, by itself, till the allowance starts again: write-ups and results of old episodes, trivia, bingo squares, when the next one's on, what people go by, what's fun to
//              count, the hour an episode's out, the catch-up, and who's in a season that's coming
//
// Gone altogether, the clock asks nothing till then (`spentTill`), rather than have each thing refused, and given up on after its few tries.
//
// A bot that hasn't said how much is used, or isn't answering, holds nothing back.

/** From this much of it used, in a hundred. */
export const SAVE_FROM = 88;
/** An episode this recent is last night's. (Three days: on a season somebody plays, one with nothing from anybody is looked up two days on: watched-results.ts HOLE_MS.) */
export const LATELY_MS = 72 * 3_600_000;
/** The runs of a season's schedule that wait. */
export const RUNS_WAIT = new Set(["trivia", "bingo", "schedule"]);

/** Whether what's left is being kept for people who are waiting. */
export const isSaving = (a: Pick<Allowance, "used" | "resetsAt" | "backup"> | null, now = Date.now()): boolean => !!a && a.backup && a.used >= SAVE_FROM && (!a.resetsAt || Date.parse(a.resetsAt) > now);

/** Till when it's kept so (null: it isn't). One that doesn't say when it starts again is asked about in an hour. */
export async function savingTill(bot?: string, now = Date.now()): Promise<Date | null> {
  const a = await botAllowance({ bot });
  return isSaving(a, now) ? new Date(a!.resetsAt ?? now + 3_600_000) : null;
}

/** Till when there's nothing left to ask with (null: there is). */
export async function spentTill(bot?: string, now = Date.now()): Promise<Date | null> {
  const a = await botAllowance({ bot });
  return a?.spent ? new Date(a.resetsAt ?? now + 3_600_000) : null;
}
