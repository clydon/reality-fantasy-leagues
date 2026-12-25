// Where a slow read's time goes, said once in the function's log (BACKLOG 475: the hub's reads take seconds on a real account and
// a fraction of one on test data, so production has to say which step it is). "[timing] home auth=12 couches=40 ... total=1830",
// only for a read that took `over` ms or more; read with `vercel logs`. Names and ids only: never a person's data.

/** GitHub's jobs run this code too, and a public repository's logs are public (db/job-log.js): these name a game by its id. */
const PUBLIC = process.env.GITHUB_ACTIONS === "true";

export function stopwatch(name: string, over = 300) {
  const t0 = performance.now();
  let last = t0;
  const parts: string[] = [];
  return {
    /** The time since the last mark (or the start), under `step`. */
    mark(step: string) {
      const now = performance.now();
      parts.push(`${step}=${Math.round(now - last)}`);
      last = now;
    },
    /** `p`'s own time under `step`, for work side by side (it doesn't move the last mark). */
    async time<T>(step: string, p: Promise<T>): Promise<T> {
      const from = performance.now();
      try {
        return await p;
      } finally {
        parts.push(`${step}=${Math.round(performance.now() - from)}`);
      }
    },
    done() {
      const total = Math.round(performance.now() - t0);
      if (total >= over && !PUBLIC) console.log(`[timing] ${name} ${parts.join(" ")} total=${total}`);
    },
  };
}
