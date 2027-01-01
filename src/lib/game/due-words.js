// What a due move is called and when it stops being yours, in one place (docs/design-round/games-due-spec.md: "one answer, one wording";
// the walk, 2026-12-23, found five names for one pick). Home, Channels, the strip, the Games tab, the sheet and the push all say these.
// Plain CommonJS so the hourly job (db/reminders.js) can require it under bare node, as move-words.js is; types in due-words.d.ts.

// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { dayOnly, dayPoint } = require("./day-only.js");

/** What's asked, as what you do about it: "Who wins? · +3" is "Pick who wins" (what it's worth is the question's own page's), "It's your turn to draft"
 *  "Make your draft pick". Anything else as it is. */
function asDoing(text) {
  if (/^who wins\?( · \+\d+)?$/i.test(text)) return "Pick who wins";
  return /turn to draft$/i.test(text) ? "Make your draft pick" : text;
}

/** The move, as an action: "Set your episode 6 lineup (1 empty slot)" is "Set your lineup", "Answer 1 more (3 of 4 answered)" "Answer 1 more". */
function dueTitle(text) {
  return asDoing(String(text || "").replace(/ episode \d+/i, "").replace(/\s*\([^()]*\)$/, ""));
}

/** What's missing, for the quiet line: "1 place empty", "3 of 4 answered", "100 bonus bets"; null when the move says it all. */
function dueNote(text) {
  const m = /\(([^()]*)\)$/.exec(String(text || ""));
  if (!m) return null;
  const empty = /^(\d+) empty slots?$/.exec(m[1]);
  return empty ? `${empty[1]} ${empty[1] === "1" ? "place" : "places"} empty` : m[1];
}

/**
 * An episode closed with nothing of yours in it: what happened, and what's next. Never a blame, and nothing to tap that can't be done.
 * `name`: the game's, left out on its own page. `by`: what closed it ("air", or "watching": you said you'd started). `last`: no episode after it.
 */
function missedMove({ kind, ep, name, by = "air", last = false, guessed = false }) {
  const closed = `${name ? `${name} closed` : "Closed"} ${by === "watching" ? "when you started watching" : "at airtime"}`;
  // (A game that guesses for whoever forgets: extras.forgot. Whose guess, and that it's one.)
  return { title: guessed ? `We guessed your ${kind} for ${ep}` : `No ${kind} for ${ep}`, line: last ? closed : `${closed} · your next ${kind} opens after ${ep}'s results` };
}

/** A game that guesses for whoever leaves an episode (game-spec extras.forgot), before it's closed, where the move is; and after, where what went in is shown. */
const FORGET = "Forget, and we’ll guess for you.";
const WE_GUESSED = "We guessed for you";

const part = (parts, type) => (parts.find((p) => p.type === type) || {}).value || "";
function partsIn(t, tz) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz || undefined, weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(new Date(t));
}
const dayNumber = (p) => Date.parse(`${part(p, "month")} ${part(p, "day")}, ${part(p, "year")} 12:00 UTC`) / 864e5;

/**
 * A time as a sentence says it, in `tz` (the reader's own; left out, this machine's): "8 PM tonight", "2:30 PM today", "Wed 8 PM" within the
 * week, "Wed, Dec 30, 8 PM" past it. The app's own clock (src/new/clock.ts lockTime) says the same; tests/due-words.test.js holds the two
 * together.
 */
function sayTime(t, now, tz) {
  // Nobody has said its hour (day-only.js): its day alone, the same one everywhere.
  if (dayOnly(t)) {
    const q = partsIn(dayPoint(t), "UTC");
    const off = Math.round(dayNumber(q) - dayNumber(partsIn(now, tz)));
    return off === 0 ? "today" : off < 7 ? part(q, "weekday") : `${part(q, "weekday")}, ${part(q, "month")} ${part(q, "day")}`;
  }
  const p = partsIn(t, tz);
  // Midnight is the night it ends: "midnight tonight", "Saturday, midnight", never "Sun 12 AM".
  if (part(p, "hour") === "12" && part(p, "minute") === "00" && part(p, "dayPeriod") === "AM") {
    const q = partsIn(t - 1, tz);
    const off = Math.round(dayNumber(q) - dayNumber(partsIn(now, tz)));
    if (off === 0) return "midnight tonight";
    return off < 7 ? `${new Intl.DateTimeFormat("en-US", { timeZone: tz || undefined, weekday: "long" }).format(new Date(t - 1))}, midnight` : `${part(q, "weekday")}, ${part(q, "month")} ${part(q, "day")}, midnight`;
  }
  const hour = `${part(p, "hour")}${part(p, "minute") === "00" ? "" : `:${part(p, "minute")}`} ${part(p, "dayPeriod")}`;
  const days = Math.round(dayNumber(p) - dayNumber(partsIn(now, tz)));
  const h24 = (Number(part(p, "hour")) % 12) + (part(p, "dayPeriod") === "PM" ? 12 : 0);
  if (days === 0) return `${hour} ${h24 >= 17 ? "tonight" : "today"}`;
  if (days < 7) return `${part(p, "weekday")} ${hour}`;
  return `${part(p, "weekday")}, ${part(p, "month")} ${part(p, "day")}, ${hour}`;
}

module.exports = { asDoing, dueTitle, dueNote, missedMove, sayTime, FORGET, WE_GUESSED };
