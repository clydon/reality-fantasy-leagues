// What a call's answer that didn't count is told, once (docs/PLAN-lost-signal.md, "What it looks like"): why, and that nothing was lost by it.

/** `why`: the server's words, or none. `waited`: it was held up by no signal, so it isn't news that the play went on. */
export function winBack(why: string | null, waited: boolean, bet: number | null): string {
  const back = bet ? `. Your ${bet} is back` : "";
  if (/too long ago/i.test(why ?? "")) return `Too long ago to count${back}`;
  if (/begun|closed|under way|decided|started/i.test(why ?? "")) return waited ? `It had closed by then${back}` : "Too late: it's under way";
  return why || "That didn't go through";
}

/** "Riley's came in late"; null with none. */
export const cameLate = (names: string[]): string | null => (!names.length ? null : names.length === 1 ? `${names[0]}’s came in late` : `${names.length} came in late`);
