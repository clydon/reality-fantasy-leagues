// The bell's row, off a notice's own words (docs/design-round/look-couch-spec.md): your place after a night as its picture, and the word on its
// button. The words come from what sends them (server/push-events.ts, bell-night.ts); nothing here says anything new. Pure, for the tests.

/** Your place in a game, drawn in place of an icon: "2nd", and whether the night moved you. */
export interface BellPlace {
  rank: string;
  moved: "up" | "down" | null;
  /** Of how many: a place says little without it ("5th" of five is last). Left out where it's a team's. */
  of?: number;
}

/** What a row offers, on the row itself: done where it stands (letting somebody in, saying you're in), or the way to it. */
export type BellAct = { do: "letIn"; couchId: string; requestId: string; name: string } | { do: "imIn"; planId: string } | { do: "go"; label: string; href: string };

const RANK = "(\\d+(?:st|nd|rd|th))\\b";
const MOVED = new RegExp(`: (?:your team's )?(up|down) to (?:tied )?${RANK}`, "i");
const STANDS = new RegExp(`^(?:(Finale next) · )?(?:(still|up to|down to|you were) )?(tied )?${RANK}( with [^·]+)?(?: · (.+))?$`, "i");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A matchup's score as you'd say it: "You 1, Riley 3" is "1 point to Riley’s 3" (one what, it never said). */
const scoreSaid = (s: string) => s.replace(/\bYou ([\d.]+), ([^,·]+?) ([\d.]+)$/, (_, mine: string, who: string, theirs: string) => `${mine} ${mine === "1" ? "point" : "points"} to ${who}’s ${theirs}`);

/**
 * A game's night, its finale's eve or its end: where it left you, and the line without saying it again ("Down to 5th · You 1, Riley 3" is 5th,
 * gone down, over "1 point to Riley’s 3"). Null where the line has no place in it (lives, a bank, a call that went home).
 */
export function nightPlace(title: string, body: string): { place: BellPlace; body: string } | null {
  const t = MOVED.exec(title);
  if (t) return { place: { rank: t[2], moved: t[1].toLowerCase() as "up" | "down" }, body: scoreSaid(body) };
  const m = STANDS.exec(body);
  if (!m) return null;
  const [, eve, how = "", tied, rank, mate = "", rest] = m;
  const way = how.toLowerCase();
  return {
    place: { rank, moved: way === "up to" ? "up" : way === "down to" ? "down" : null },
    body: [eve, tied || mate ? `Tied${mate}` : null, rest && scoreSaid(cap(rest))].filter(Boolean).join(" · "),
  };
}

/** The word on a reminder's button, off its title ("Pick who stays by 8 PM tonight" is Pick; "2 things to do by 8 PM" is Do them). */
export function askWord(title: string): string {
  if (/^\d+ things? to do\b/.test(title)) return "Do them";
  if (/\bpicks? left\b|^Who wins\b/i.test(title)) return "Pick";
  const first = /^\w+/.exec(title)?.[0].toLowerCase() ?? "";
  return ({ pick: "Pick", set: "Set it", choose: "Choose", replace: "Choose", answer: "Answer", fill: "Fill it", bet: "Bet", watch: "Watch it", finish: "Finish it" } as Record<string, string>)[first] ?? "Do it";
}

/** How long ago, as a row's last word: "now", "5m", "3h", "2d", then the date. */
export function agoWord(iso: string, now: number): string {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 24 * 60) return `${Math.round(m / 60)}h`;
  if (m < 7 * 24 * 60) return `${Math.round(m / (24 * 60))}d`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}
