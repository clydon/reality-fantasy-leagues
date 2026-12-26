// What a line means, however it's spelled (docs/PLAN-guests.md, "Talk, and trouble"): OpenAI's moderation check, asked once filter.ts has let a line by. The rooms and the
// app both ask it here. It's free (5,000 asks a day with nothing paid), and what it's sent is neither kept nor trained on (developers.openai.com/api/docs/guides/your-data,
// "/v1/moderations", read 2026-12-26). It's only ever a second look: with no key, no answer in time or the day's asks gone, filter.ts's word stands, so nobody waits on it
// for longer than `ms`.
const AT = "https://api.openai.com/v1/moderations";
const MODEL = "omni-moderation-latest";
/** An answer's kept this many lines back: "TOUCHDOWN!!!" is asked about once. */
const KEPT = 600;
const kept = new Map<string, Meant>();
/** Told no (over the minute's asks, or a key it doesn't know): left alone this long. */
let restsTill = 0;

export interface Meant {
  /** It's hate, a threat to somebody, or about children. */
  hate: boolean;
  /** And it's hardly anything else: somebody's three of these are three on purpose (room.ts). */
  sure: boolean;
}
interface Told {
  categories: Record<string, boolean>;
  category_scores: Record<string, number>;
}
/** Nothing in it but marks, faces and figures: there's nothing to mean. */
const words = (x: string) => /\p{L}{2}/u.test(x);
const THREAT = 0.75;
const SURE = 0.85;
/** Which of what it looks for counts here. Not swearing, insults or "kill the clock": it's a football night. */
export function meant({ categories: is, category_scores: n }: Told): Meant {
  const hate = !!is.hate || !!is["hate/threatening"] || !!is["sexual/minors"] || (!!is["harassment/threatening"] && n["harassment/threatening"] >= THREAT);
  return { hate, sure: hate && Math.max(n.hate ?? 0, n["hate/threatening"] ?? 0, n["sexual/minors"] ?? 0, n["harassment/threatening"] ?? 0) >= SURE };
}

/** What each of these means, in order; null where it isn't known. Never throws. */
export async function meaningOf(lines: string[], key: string | undefined, { ms = 1_200, ask = (u: string, o: RequestInit) => fetch(u, o) }: { ms?: number; ask?: (url: string, o: RequestInit) => Promise<Response> } = {}): Promise<(Meant | null)[]> {
  const of = (x: string) => (words(x) ? (kept.get(x) ?? null) : { hate: false, sure: false });
  const asked = [...new Set(lines.filter((x) => words(x) && !kept.has(x)))];
  if (!key || !asked.length || Date.now() < restsTill) return lines.map(of);
  try {
    const r = await ask(AT, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, input: asked }), signal: AbortSignal.timeout(ms) });
    if (!r.ok) {
      restsTill = Date.now() + (r.status === 401 || r.status === 403 ? 600_000 : 30_000);
      console.warn(`[meaning] OpenAI said ${r.status}`);
      return lines.map(of);
    }
    const { results } = (await r.json()) as { results: Told[] };
    if (results.length === asked.length) asked.forEach((x, i) => kept.set(x, meant(results[i])));
    while (kept.size > KEPT) kept.delete(kept.keys().next().value!);
  } catch {
    // Not in time.
  }
  return lines.map(of);
}
/** For a check: as if nothing had been asked. */
export const forget = () => (kept.clear(), (restsTill = 0));
