/** How a finished game was won, after who won it ("Riley won", "by 6 points"): modules.ts endHowOf's words without the "won" that's been
 *  said. Null where nothing but the winner's name says it. */
export function byWords(how: string | null): string | null {
  if (!how) return null;
  const by = how.replace(/^won\s*·\s*/, "").replace(/^won\s+/, "");
  // "won the final": Riley won, in the final.
  return by.replace(/^the /, "in the ") || null;
}

/** The two on one line: "Riley won by 6 points", "Riley won · last one standing". */
export const wonLine = (said: string, by: string | null) => (!by ? said : /^(by|with|in) /.test(by) ? `${said} ${by}` : `${said} · ${by}`);
