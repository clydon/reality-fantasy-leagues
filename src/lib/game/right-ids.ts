/** Who or what was right, as it's said: a question about a team says its teams ("Toka and Dina"), never everybody who was on them, whom its verdict has as well. */
export function rightIds(q: { answer: string }, v: { state: string; right?: unknown; groups?: string[] } | null | undefined): string[] {
  if (v?.state !== "known") return [];
  if (q.answer === "group" && v.groups?.length) return v.groups;
  return Array.isArray(v.right) ? v.right.filter((x): x is string => typeof x === "string") : typeof v.right === "string" ? [v.right] : [];
}
