/** How a finished game was won, after who won it ("Riley won", "by 6 points"): modules.ts endHowOf's words without the "won" that's been
 *  said. Null where nothing but the winner's name says it. */
export function byWords(how: string | null): string | null {
  if (!how) return null;
  const by = how.replace(/^won\s*·\s*/, "").replace(/^won\s+/, "");
  // "won the final": Riley won, in the final.
  return by.replace(/^the /, "in the ") || null;
}

/** Whether it runs on from what's before it ("by 6 points"), where the rest need a pause ("last one standing"). */
export const joins = (by: string) => /^(by|with|in) /.test(by);
/** The two on one line: "Riley won by 6 points", "Riley won, last one standing". */
export const wonLine = (said: string, by: string | null) => (!by ? said : `${said}${joins(by) ? " " : ", "}${by}`);
