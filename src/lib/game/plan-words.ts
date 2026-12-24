// What somebody asked to a watch along is told, on their phone and in the bell (server/push-events.ts notifyPlanned), and what whoever's asking sees
// before it goes (src/new/couch/watch-plans.tsx): the one wording, so what's shown is what's sent. Pure, for the tests.

export interface PlanAsk {
  /** Who's asking. */
  host: string;
  /** "Survivor 51". */
  show: string;
  /** "Episode 7". */
  ep: string;
  /** As it airs, or a time of their own, everybody starting together. */
  live: boolean;
  /** The reader's own clock: "Sun 8 PM", "8 PM tonight", past a week "Sun, Jan 3, 8 PM" (due-words.js sayTime). */
  when: string;
  /** It's starting now, not planned. */
  now?: boolean;
}

export function planAsk(p: PlanAsk): { title: string; body: string } {
  if (p.now) return { title: `${p.host} is starting ${p.ep} now`, body: `${p.show} · Join the watch along: you start at the same moment, anyone can pause.` };
  return { title: `${p.host} planned a watch along`, body: `${p.show} · ${p.ep}, ${p.live ? "as it airs" : "starting together"}, ${p.when}. Are you in?` };
}

/** "As it airs", "Starting together". */
export const planHow = (live: boolean) => (live ? "As it airs" : "Starting together");
