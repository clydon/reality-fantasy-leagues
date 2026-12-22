// The watch along's row, its one line (lane 8 part 3; docs/design-round/l8-p3-wa-shape.md A3): what the game's own rule did tonight, then the
// standing while it fits. Pure, for tests/watch-line.test.js; src/new/show/watch-overview.tsx draws it.

/** The letters the line holds at 390 px (13 px, beside the door's arrow), and with a pinned cell beside it (a bench). */
export const LINE_ROOM = 44;
export const PINNED_ROOM = 35;

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** `standing`: the game's fact, or its lifecycle's line ("Finale · 4 points behind Jordan"); `news`: the rule's; `alone`: the news is the
 *  game's own standing tonight (its goals), so nothing follows it. */
export function watchLine({ standing, news, finale = false, alone = false, room = LINE_ROOM }: { room?: number; standing: string; news: string | null; finale?: boolean; alone?: boolean }): string {
  if (!news) return standing;
  const rest = standing.replace(/^Finale · /, "");
  // At the finale the episode is said once.
  const head = finale ? `Finale · ${lower(news).replace(/ tonight$/, "")}` : news;
  if (alone) return head;
  // The shorter forms in turn: the gap without its unit, then the rule without "tonight" (the row is tonight's).
  const gap = lower(rest).replace(/ points? (?=behind|ahead)/, " ");
  const short = head.replace(/ tonight$/, "");
  for (const [a, b] of [[head, lower(rest)], [head, gap], [short, gap], [short, gap.replace(/ (behind|ahead) .*$/, " $1")]]) if (`${a} · ${b}`.length <= room) return `${a} · ${b}`;
  return head;
}

/** An answer at your moment, before the sheet settles it (the watch along's row and its door): right or wrong once what it asks about is in
 *  (who left; a moment that came up), null while it's open. The sheet's own verdict wins once it's there. Who does a moment is right once
 *  they've done it, never wrong before the sheet says so: someone else doing it first doesn't stop them (the grader takes everyone who did). */
export function momentMark(
  q: { verdict?: { state: string } | null; settle: unknown; answer: string },
  answer: unknown,
  right: boolean | null | undefined,
  night: { left: Set<string>; happened: Set<string>; did: Map<string, Set<string>> },
  nameOf: (id: string) => string | null
): boolean | null {
  if (q.verdict && q.verdict.state !== "waiting") return q.verdict.state === "off" ? null : (right ?? null);
  const v = answer && typeof answer === "object" && !Array.isArray(answer) && "answer" in answer ? (answer as { answer: unknown }).answer : answer;
  const ids = (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === "string");
  const s = q.settle as { by?: string; take?: string; moment?: string };
  if (s.by === "results" && s.take === "out" && night.left.size) return ids.some((id) => night.left.has(nameOf(id) ?? ""));
  if (s.by !== "moment" || !s.moment || !night.happened.has(s.moment)) return null;
  if (s.take === "who") return ids.some((id) => night.did.get(s.moment!)?.has(nameOf(id) ?? "")) || null;
  return q.answer === "yesNo" ? v === "yes" : null;
}

/** What an answer pays beside who else gave it, in the row's few words: "only you", "Sam too" (so nobody's paid), "split with Sam",
 *  "3 of 4 said it"; before the lock what it hangs on. Null where a right answer simply pays. */
export function payWords(q: { share: "split" | "only" | null; byPlayers: boolean; pot: number | null; locked: boolean; same: string[]; answered: number }): string | null {
  const and = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
  if (q.byPlayers) return q.locked ? `${q.same.length + 1} of ${q.answered} said it` : "if most of us say it";
  if (q.share === "only") return !q.locked ? "if only you say it" : q.same.length ? `${and(q.same)} too` : "only you";
  const pot = q.pot ? `pot ${q.pot.toLocaleString("en-US")}` : null;
  if (q.share === "split") return q.locked ? [pot, q.same.length ? `split with ${and(q.same)}` : "only you"].filter(Boolean).join(", ") : pot;
  return pot;
}
