// What a call's answer that didn't count is told, once (docs/PLAN-lost-signal.md, "What it looks like"): why, and that nothing was lost by it.

/** `why`: the server's words, or none. `waited`: it was held up by no signal, so it isn't news that the play went on. `stands`: this was a change of
 *  mind, and the answer before it is in. */
export function winBack(why: string | null, waited: boolean, bet: number | null, stands = false): string {
  const back = stands ? ". Your first answer counts" : bet ? `. Your ${bet} is back` : "";
  if (/too long ago/i.test(why ?? "")) return `Too long ago to count${back}`;
  if (/begun|closed|under way|decided|started/i.test(why ?? "")) return waited ? `It had closed by then${back}` : "Too late: it's under way";
  return why || "That didn't go through";
}

/** Whose answers came once the signal was back, the word beside the name: "Riley, late", "Riley and Sam, late", "3 late"; null with none. Never yours: you
 *  know. */
export function cameLate(answers: readonly { name: string; you?: boolean; late?: true }[]): string | null {
  const who = answers.filter((a) => a.late && !a.you).map((a) => a.name);
  return !who.length ? null : who.length > 2 ? `${who.length} late` : `${who.join(" and ")}, late`;
}
