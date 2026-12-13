// The bot's run schedule: its kinds, our usual runs, and a schedule cleaned up (normalizeSchedule) or read (usualSchedule).
// Out of db/bot-research.js (which re-exports these) so a route that only reads the schedule (the hub's trivia key,
// src/lib/server/trivia-key.ts) doesn't load research, and with it the embedding model (db/embeddings.js): every function
// that reached it shipped the 34 MB model, a slow cold start (the hub's speed pass, 2026-12-13).

const KINDS = ["quick", "full", "schedule", "trivia", "bingo", "facts"];
// Our usual runs (the user, 2026-10-29: early results right after the episode, final ones at 12:00 noon the next day,
// src/lib/game/final-results.js). Who went home at its end (its retries catch it if it isn't out yet); full results an hour
// on, and again 12 hours after the end: for an evening episode (an 8 to 10 PM end) that's 8 to 10 AM, late enough for the
// morning's sources and early enough to finish, retries and all, before noon.
const DEFAULT_SCHEDULE = [
  { kind: "quick", after: 0, on: true },
  { kind: "full", after: 60, on: true },
  { kind: "full", after: 720, on: true },
  { kind: "facts", after: 750, on: true },
  { kind: "trivia", after: 1440, on: true },
  { kind: "bingo", after: 1440, on: true },
];
// Our usual's slots before 2026-10-29 live in bot-research.js (SLOT_WAS).
// Our usual as the desk set it (app_settings), and how many earlier slots a moved run remembers.
const USUAL_KEY = "bot_usual";
const MAX_WAS = 6;
const SLOT_RE = new RegExp(`^(${KINDS.join("|")})@\\d{1,5}$`);
const MAX_RUNS = 8;
// Two weeks: a run after that is about an episode nobody is waiting on.
const MAX_AFTER = 14 * 24 * 60;

const slotOf = (run) => `${run.kind}@${run.after}`;

/**
 * A schedule from a request body or the column, cleaned up; throws on anything malformed. Null is our usual (`usual`, the
 * desk's when it's set: usualSchedule; DEFAULT_SCHEDULE by default). A run's `was` (the slots it moved from) is kept.
 */
function normalizeSchedule(input, usual = DEFAULT_SCHEDULE) {
  if (input == null) return usual.map((r) => ({ ...r, ...(r.was ? { was: [...r.was] } : {}) }));
  if (!Array.isArray(input)) throw new Error("schedule must be a list of runs");
  if (input.length > MAX_RUNS) throw new Error(`At most ${MAX_RUNS} runs`);
  const out = input.map((r) => {
    const kind = r && r.kind;
    const after = Number(r && r.after);
    if (!KINDS.includes(kind)) throw new Error(`A run's kind must be ${KINDS.join(" or ")}`);
    if (!Number.isInteger(after) || after < 0 || after > MAX_AFTER) throw new Error(`"after" must be 0 to ${MAX_AFTER} minutes`);
    const was = Array.isArray(r.was) ? [...new Set(r.was.filter((s) => typeof s === "string" && SLOT_RE.test(s) && s !== `${kind}@${after}`))].slice(-MAX_WAS) : [];
    return { kind, after, on: r.on !== false, ...(was.length ? { was } : {}) };
  });
  // A slot a run moved from that another run holds now isn't its to remember: that run's tries are its own.
  const held = new Set(out.map(slotOf));
  for (const r of out) {
    if (!r.was) continue;
    r.was = r.was.filter((s) => !held.has(s));
    if (!r.was.length) delete r.was;
  }
  // Two entries for the same slot would share their run history, so the second could never run.
  const seen = new Set();
  for (const r of out) {
    const when = r.kind === "trivia" ? "before the next episode" : r.kind === "bingo" ? "before it airs" : "after airing";
    if (seen.has(slotOf(r))) throw new Error(`Two ${r.kind} runs ${r.after} minutes ${when}`);
    seen.add(slotOf(r));
  }
  return out.sort((a, b) => a.after - b.after);
}

/** Our usual runs: the desk's (app_settings 'bot_usual', "Make this our usual") when set and sound, else DEFAULT_SCHEDULE. */
async function usualSchedule(pool) {
  const { rows } = await pool.query("SELECT value FROM app_settings WHERE key = $1", [USUAL_KEY]);
  if (!rows[0] || !Array.isArray(rows[0].value)) return normalizeSchedule(null);
  try {
    return normalizeSchedule(rows[0].value);
  } catch {
    return normalizeSchedule(null);
  }
}

module.exports = { KINDS, DEFAULT_SCHEDULE, USUAL_KEY, MAX_WAS, SLOT_RE, MAX_RUNS, MAX_AFTER, slotOf, normalizeSchedule, usualSchedule };
