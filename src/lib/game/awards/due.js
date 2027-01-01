// When a ceremony's nominees are next asked about (docs/PLAN-award-shows.md, section 3). They're announced weeks before, on a day that's known: asking before is asking for nothing, and asking late is a
// ballot nobody's had time to fill. Its own page is read once a day whatever this says (server/awards.ts): that's free, and when it has the list, our question goes out the same day.
//
// Plain CommonJS, pure; times are ms. tests/award-show-kind.test.js.

const DAY = 86_400_000;
/** Nobody's asked before this many days out: the earliest any of the big ones names its nominees is a little over ninety (the Grammys). */
const ASKED_FROM = 100;
/** On the day itself they're read out in the morning in Los Angeles or New York: asked again once that's sure to be over (noon in New York in winter). */
const OUT_BY = 17 * 3_600_000;
const AGAIN = 3 * DAY;

/**
 * @param {{ now: number, airs: number | null, asked: number | null, listed: number | null, due: string | null }} o
 *   airs    when the show starts; null with no day yet
 *   asked   when anybody was last asked; null never
 *   listed  when its own page first had the list; null while it hasn't
 *   due     the day they're announced, as whoever was asked said ('2027-01-21')
 * @returns {number | null} when to ask (now, or a time gone by, is now); null for never
 */
function nextAsk({ now, airs, asked, listed, due }) {
  if (airs === null || airs <= now) return null;
  const from = airs - ASKED_FROM * DAY;
  if (from > now) return from;
  if (asked === null) return now;
  if (listed !== null && listed > asked) return now;
  const out = due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? Date.parse(`${due}T00:00:00Z`) + OUT_BY : null;
  return out !== null && out > asked ? out : asked + AGAIN;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** What a show says that's here before its nominees are. `today`: '2027-01-02'. The day's only said while it's still to come.
 * @param {string | null} due
 * @param {string} today */
function waitsLine(due, today) {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(due || '');
  if (!d || due < today) return 'We’ll add the nominees when they’re announced.';
  return due === today ? 'The nominees come out today. We’ll add them then.' : `The nominees come out ${MONTHS[d[2] - 1]} ${Number(d[3])}. We’ll add them then.`;
}

module.exports = { ASKED_FROM, nextAsk, waitsLine };
