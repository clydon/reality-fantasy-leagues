// Which shows lead, and what's said of when they're on (docs/FRONT-SHOWS.md): by the list's own dates and today's, so nothing on the page goes stale by itself.
const DAYS = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const said = (d) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8))}`;

/** On now, back after a break, starting soon, just finished, or only a show: by its regular episodes' own dates, never by when a guide says a season ends (a
 *  holiday special isn't an episode, and a guide says "running" a week after the finale). */
export function standing(show, today) {
  const seasons = show.seasons ?? [];
  const on = seasons.find((s) => s.from <= today && !(s.to && s.to < today));
  if (on) {
    const dates = on.dates ?? [on.from];
    if (dates.some((d) => Math.abs(DAYS(d, today)) <= 8)) return { is: "on", n: on.n, from: on.from, says: "On now" };
    const next = dates.find((d) => d > today);
    if (next && DAYS(today, next) <= 45) return { is: "on", n: on.n, from: on.from, says: `Back ${said(next)}` };
  }
  const soon = seasons.find((s) => s.from > today && DAYS(today, s.from) <= 70);
  if (soon) return { is: "soon", n: soon.n, from: soon.from, days: DAYS(today, soon.from), date: said(soon.from), says: `Starts ${said(soon.from)}` };
  if (seasons.some((s) => s.to && s.to < today && DAYS(s.to, today) < 60)) return { is: "fresh", says: "Just finished" };
  return { is: "any", says: "" };
}

/** Who's in it: the latest season's that we have a whole cast's photos of, never an older one's. */
export const castOf = (show) => [...(show.seasons ?? [])].sort((a, b) => (a.from < b.from ? 1 : -1)).find((s) => s.cast?.length >= 12)?.cast ?? null;

/** The shows with a picture that fills a screen, in the order the page meets them: on now and starting soon by turns, one with no season every fourth, and
 *  never two of a kind together where that can be helped. */
export function lineup(shows, today) {
  const full = shows.filter((s) => s.art?.near || s.kind === "sport");
  const left = { on: [], soon: [], fresh: [], any: [] };
  full.forEach((s) => left[standing(s, today).is].push(s));
  // Whoever made the list may say which matter most (`front`, 1 first); else the soonest.
  const rank = (s) => s.front ?? 99;
  for (const k of ["fresh", "any"]) left[k].sort((a, b) => rank(a) - rank(b));
  left.soon.sort((a, b) => rank(a) - rank(b) || (standing(a, today).from < standing(b, today).from ? -1 : 1));
  // On this week before back after a break; and the first thing anybody sees is a show, not a game.
  left.on.sort((a, b) => (standing(a, today).says === "On now" ? 0 : 1) - (standing(b, today).says === "On now" ? 0 : 1) || (a.kind === "sport") - (b.kind === "sport") || rank(a) - rank(b));
  const turns = ["soon", "on", "any", "soon", "on", "fresh"];
  const out = [];
  for (let i = 0; out.length < full.length; i++) {
    const want = [turns[i % turns.length], "on", "soon", "any", "fresh"].find((k) => left[k].length);
    const near = out.slice(-2).map((s) => s.kind);
    const at = Math.max(0, left[want].findIndex((s) => !near.includes(s.kind)));
    out.push(...left[want].splice(at, 1));
  }
  // One that has to be early is (`turn`: 3 is third), whatever's on.
  for (const s of out.filter((x) => x.turn).sort((a, b) => a.turn - b.turn)) {
    out.splice(out.indexOf(s), 1);
    out.splice(s.turn - 1, 0, s);
  }
  return woven(out, 8, 4);
}

/** Somebody wrote what happens in it. */
export const scripted = (s) => s.kind === "drama" || s.kind === "comedy";
/** Where the app's at its best first (the user, 2026-12-26: "most people who organically find our app would rather see competition shows and reality shows in the examples ... make sure
 *  the first examples they see are more in line with where our app shines"): each list keeps its own order, and one that's scripted is after the `first` of the rest, one in every
 *  `each` from there. */
export function woven(list, first, each) {
  const [real, written] = [list.filter((s) => !scripted(s)), list.filter(scripted)];
  const out = real.splice(0, first);
  while (real.length && written.length) out.push(written.shift(), ...real.splice(0, each - 1));
  return [...out, ...real, ...written];
}
