// What a reminder about someone's open moves says: the hourly job's (db/reminders.js: a day and two hours before an episode airs) and a
// friend's Nudge (move-nudge.ts). Pure, and plain CommonJS like waiver-pushes.js, so a unit test can require it under bare node; types in
// remind-moves.d.ts. (A commissioner's "Remind everyone" was the third, off every screen since 2026-11-21 and gone since 2026-12-23.)
//
// What counts as "open" is the app's own to-do (due-moves.ts, the same read as Up next and the classic action bar),
// so a reminder never says something the app doesn't. One push per person listing every game's moves, never one per
// game: someone with a lineup in one game and a pick in another hears once.

// eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS on purpose, see above
const { dueTitle, dueNote, sayTime } = require("../game/due-words.js");
// eslint-disable-next-line @typescript-eslint/no-require-imports -- the same
const { dayOnly, dayOf } = require("../game/day-only.js");

const HOUR = 60 * 60 * 1000;

/** The hourly job's words for how far off an airing is: "in about 3 hours". */
function whenText(airAt, now) {
  const hours = Math.max(1, Math.round((airAt.getTime() - now.getTime()) / HOUR));
  return hours === 1 ? "in about an hour" : `in about ${hours} hours`;
}

/**
 * A season's short word for one of its episodes, from shows.episode_term ("Week" → "Wk"): show-words.ts epShort's map, kept here
 * because the hourly job is plain CommonJS. A show's is "Ep".
 */
const SHORT = { Episode: "Ep", Week: "Wk", Game: "G", Round: "Rd", Matchday: "MD", Gameweek: "GW", Race: "Race", Day: "Day", Night: "Night" };
function shortEp(term) {
  const t = String(term || "").trim();
  const word = t ? t[0].toUpperCase() + t.slice(1) : "Episode";
  return SHORT[word] || word;
}

/** The Your moves sheet's tab for a move (src/new/show/moves.ts MovesTab), so a push opens on it. */
const TAB = { lineup: "lineup", pick: "pool", questions: "ask", calls: "ask", pickup: "replace" };

/** How many days off one with no hour is, by the reader's own calendar. */
function dayAlone(airAt, now, tz) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return Math.round((Date.parse(dayOf(airAt.getTime())) - Date.parse(today)) / 864e5);
}

/**
 * One person's push about their open moves on one show, for the hourly job and a friend's Nudge alike (docs/design-round/games-due-spec.md,
 * "The push"). The title is the first screen's own words, so what she reads on the lock screen is what she sees when it opens: the move and
 * when it stops being hers ("Pick who stays by 8 PM tonight"); several, how many ("2 things to do by 8 PM tonight"). One that only locks as
 * she watches says "before you watch", never a clock (round e3p). The body says where: the season, who sent it when someone did, the game and
 * what's missing, or each move in turn. A tap opens the first move's sheet and the rest follow (src/new/show/dock.tsx reads `?moves=`).
 *
 * `moves` are their open items (each with leagueId, leagueName, text, kind, episode, and ownPace when it locks only as they
 * watch); `season` { id, label, ep?, tz? } (ep: the season's short word, shortEp; "Ep" when not given); `next` { number, airAt } the episode
 * they're for, or null; `out`, where its moves close before it's out: its own start, a day with no hour (day-only.js); `byName` whoever sent it, or null for the hourly job's own; `verb` what they did, "sent a reminder" unless said (a
 * friend's Nudge: "nudged you", BACKLOG 321); `tz` the reader's own time zone, else the season's.
 *
 * A move somebody behind can't make yet carries `after`, the episode to watch first: it's only said when nothing else is open, and the tap
 * opens Tonight, never a sheet (the walk, 2026-12-23: "Ep 6: pick who stays" opened Episode 5's picks). One they can make from there though
 * their own week has locked carries `page`: its game's page, which asks before it shows who's still in.
 */
function remindMessage(moves, season, next, byName, now = new Date(), verb = "sent a reminder", tz = null) {
  if (!moves.length) return null;
  const theirs = moves.filter((m) => !m.after);
  if (theirs.length && theirs.length < moves.length) return remindMessage(theirs, season, next, byName, now, verb, tz);
  const airAt = next && next.airAt ? new Date(next.airAt) : null;
  const ahead = airAt && airAt.getTime() > now.getTime();
  const n = (next && next.number) || moves[0].episode || null;
  const paced = moves.every((m) => m.ownPace);
  const ep = season.ep || "Ep";
  // (An award show's one night has no number: show-words.ts.)
  const the = (k) => (ep === "Show" ? "the show" : `${ep} ${k}`);
  const lower = (t) => t.replace(/^./, (c) => c.toLowerCase());
  const first = moves[0];
  const many = moves.length > 1;
  const say = (...rest) => [season.label, byName ? `${byName} ${verb}` : null, ...rest].filter(Boolean).join(" · ");
  const tag = `reminder-${season.id}`;
  if (first.after)
    return {
      title: `Watch ${the(first.after)}, then ${many ? "make your moves" : lower(dueTitle(first.text))}`,
      body: say(many ? null : first.leagueName, n ? `${many ? "They're" : "It's"} yours until you start ${the(n)}` : null),
      next: `/show/${season.id}/tonight`,
      tag,
    };
  const zone = tz || season.tz || "America/New_York";
  // Out that day at an hour nobody has said (day-only.js): by its eve it's tonight's to do, and the line under it says when it's out.
  // Played live it closes at midnight as that day begins, which is what the title says (air-schedule.js dayLock).
  const day = next && next.out ? new Date(next.out) : airAt;
  const bare = !!day && !paced && dayOnly(day.getTime());
  const days = bare ? dayAlone(day, now, zone) : null;
  const shut = bare && dayOnly(airAt.getTime());
  const when = paced ? " before you watch" : ahead && shut && days <= 1 ? (days === 1 ? " tonight" : " now") : ahead ? ` by ${sayTime(airAt.getTime(), now.getTime(), zone)}` : "";
  // Each move once, however many games ask it: "Pick who stays, set your lineup and 2 more".
  const asks = [...new Set(moves.map((m) => dueTitle(m.text)))].map((t, i) => (i ? lower(t) : t));
  const left = moves.length - Math.min(2, asks.length);
  const list = left > 0 ? `${asks.slice(0, 2).join(", ")} and ${left} more` : asks.join(", then ");
  const tab = TAB[first.kind];
  return {
    title: `${many ? `${moves.length} things to do` : dueTitle(first.text)}${when}`,
    // Already out, or with no time to give: said here, since the title can't.
    body: say(many ? list : first.leagueName, many ? null : dueNote(first.text), n && bare && (days === 0 || days === 1) ? `${ep === "Show" ? "The show" : the(n)} is out ${days === 1 ? "tomorrow" : "today"}` : n && airAt && !ahead ? `${ep === "Show" ? "The show" : the(n)} is out` : !when ? "Still open" : null),
    next: first.page ? `/show/${season.id}/game/${first.leagueId}` : tab ? `/show/${season.id}/tonight?moves=${tab}&game=${first.leagueId}` : `/show/${season.id}/tonight`,
    tag,
  };
}

module.exports = { TAB, shortEp, whenText, remindMessage };
