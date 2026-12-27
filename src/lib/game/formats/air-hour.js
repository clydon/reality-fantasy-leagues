// What time of day a season's episodes come out, asked by itself (src/lib/server/air-hour-ask.ts asks it, on the bot's clock, of a season whose listing gives
// a day and no hour; docs/BACKLOG.md 1097). One short question about the next one to come, and one about the rest: a streamer can put its first two out at
// three in the morning and the others at eight in the evening, so how the ones before came out answers neither.
//
// It's believed only where it shows its work: the page, and the words on it that say a time. An answer with no page, or none that says it, is no answer, and
// the evening stands (day-only.js). Pure. Plain CommonJS, as the questions beside it.
/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose, see ../game-spec/schema.js */
const { objectIn } = require('../game-words/read.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const text = (v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');
const DAY = 86_400_000;
const longDay = (day) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${day}T12:00:00Z`));

/** The question. `show` as an AI's asked about it (show-asked.js), `season` ("season 1"), `where` its network and year, `episode` the next to come and `day` ("2027-01-03") the day its listing gives. */
function airHourPrompt({ show, season, where = null, episode, day }) {
  return [
    `Search the web: at what time of day does Episode ${episode} of ${show} ${season}${where ? ` (${where})` : ''} come out, in US Eastern time?`,
    '',
    `TV listings have it on ${longDay(day)}, and give no time. Look for the network's or the streaming service's own page or press release first, then a news story about when this season's episodes come out.`,
    `Go by Episode ${episode} itself: earlier ones may have come out at another hour. Where a page gives the time in another zone, turn it into US Eastern. Where it comes out the evening before that day by US Eastern time, give that date.`,
    `Then: does every episode after it this season come out at that same time of day? Say yes only where a page says so of them all, or gives each one's.`,
    '',
    "Never answer from how the network or the service usually does it. If no page says a time for this one, time is null: that's a good answer.",
    '',
    'Answer with ONE JSON object and nothing else. "time" is on the 24-hour clock ("20:00"); "page" is the address of the page that says it; "says" is its own words that give the time, copied.',
    '{"date": "YYYY-MM-DD", "time": "HH:MM", "every": true, "page": "https://…", "says": "…"}',
  ].join('\n');
}

/** Words that give a time of day: "8 p.m. ET", "at 20:00", "midnight PT", "3am". */
const SAYS_TIME = /\b\d{1,2}(:\d{2})?\s*([ap]\.?\s?m\b|o['’]clock)|\b([01]?\d|2[0-3]):[0-5]\d\b|\b(midnight|noon)\b/i;

/**
 * An answer read: { time, shift, every, page, says }, or { why } where it has no time we can stand behind. `shift`: 0, or -1 where that's the evening before the
 * day we asked about. Throws where there's no JSON in it.
 */
function readAirHour(answer, day) {
  const raw = objectIn(answer).value;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('No answer in that');
  const time = text(raw.time);
  if (!time) return { why: 'no page gives a time' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { why: `"${time.slice(0, 40)}" isn't a time` };
  let page = null;
  try {
    const u = new URL(text(raw.page));
    if (/^https?:$/.test(u.protocol) && u.hostname.includes('.')) page = u.href.slice(0, 500);
  } catch {
    /* no page: said below */
  }
  if (!page) return { why: `${time}, with no page that says it` };
  const says = text(raw.says).slice(0, 300);
  if (!SAYS_TIME.test(says)) return { why: `${time}, and the words given for it have no time in them` };
  const date = text(raw.date);
  const shift = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Math.round((Date.parse(date) - Date.parse(day)) / DAY) : NaN;
  if (shift !== 0 && shift !== -1) return { why: `${time} on ${date || 'no day'}, which isn't the day asked about` };
  return { time, shift, every: raw.every === true, page, says };
}

module.exports = { airHourPrompt, readAirHour };
