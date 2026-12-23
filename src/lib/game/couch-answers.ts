// A couch's own moments, settled (docs/PLAN-new-design.md step 6b part 3; the mock's rulebook.js rbAddSheet: "anyone can
// tick who did it, and two agreeing settles it"). Each person's newest answer for one moment in one episode says who did
// it (and how many times, for a moment counted every time it happens). Whoever runs the couch's games settles it on
// their own: their newest answer is the result. Otherwise a name two people ticked is in, at the count most of them gave
// (the lower on a tie); a name one person ticked waits for a second. Pure: src/lib/server/couch-answers.ts reads and
// applies it; tests/couch-answers.test.js.
//
// Since 2026-12-23 our AI looks such a moment up first (the user: "We add it and ai researches it"; src/lib/server/own-looks.ts): what
// it found is the result until a person puts it right, and an episode it couldn't tell on waits for one. One person's word does either
// (`one`; "the AI settles; a person overrides after"), the newest, whoever runs the games over the rest: the two agreeing are for a moment
// our AI doesn't look for (a sport's).

export interface CouchPick {
  name: string;
  /** How many times, for a moment counted every time it happens (absent: once). */
  times?: number;
}

export interface CouchAnswer {
  userId: string;
  /** They run one of the couch's games on it. */
  runs: boolean;
  picks: CouchPick[];
  at: number;
}

export interface CouchSettled {
  /** Who's in, as the games will count it. */
  settled: CouchPick[];
  /** Settled by whoever runs the games, by two people agreeing, by one person over our AI, by our AI, or not yet (nobody, or nothing
   *  agreed). */
  by: "runner" | "agreed" | "person" | "ai" | null;
  /** Ticked by one person: waiting for a second. */
  waiting: { name: string; votes: number }[];
}

/** What our AI found for the moment in that episode: null while it hasn't answered, "unknown" where it couldn't tell. */
export interface CouchLook {
  happened: "yes" | "no" | "unknown" | null;
  picks: CouchPick[];
}

const clean = (picks: CouchPick[], counted: "yesNo" | "eachTime"): CouchPick[] =>
  picks.map((p) => (counted === "eachTime" && Number.isInteger(p.times) && (p.times as number) > 1 ? { name: p.name, times: p.times } : { name: p.name }));

export function settleCouchMoment(answers: CouchAnswer[], counted: "yesNo" | "eachTime", look: CouchLook | null = null, one = false): CouchSettled {
  const runner = answers.filter((a) => a.runs).sort((a, b) => b.at - a.at)[0];
  if (runner) return { settled: clean(runner.picks, counted).sort((a, b) => a.name.localeCompare(b.name)), by: "runner", waiting: [] };
  const newest = one ? [...answers].sort((a, b) => b.at - a.at)[0] : undefined;
  if (newest) return { settled: clean(newest.picks, counted).sort((a, b) => a.name.localeCompare(b.name)), by: "person", waiting: [] };
  const votes = new Map<string, number[]>();
  for (const a of answers) {
    for (const p of a.picks) {
      const list = votes.get(p.name) ?? [];
      list.push(counted === "eachTime" && Number.isInteger(p.times) && (p.times as number) > 0 ? (p.times as number) : 1);
      votes.set(p.name, list);
    }
  }
  const settled: CouchPick[] = [];
  const waiting: { name: string; votes: number }[] = [];
  for (const [name, list] of votes) {
    if (list.length < 2) {
      waiting.push({ name, votes: list.length });
      continue;
    }
    // The count most of them gave; the lower on a tie.
    const counts = new Map<number, number>();
    for (const t of list) counts.set(t, (counts.get(t) ?? 0) + 1);
    const times = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
    settled.push(counted === "eachTime" && times > 1 ? { name, times } : { name });
  }
  // Two people agreeing nobody did it settles it too.
  const nobody = answers.filter((a) => !a.picks.length).length;
  const by = settled.length || nobody >= 2 ? "agreed" : null;
  // Nobody has settled it: what our AI found, what one person ticked beside it still waiting for a second.
  if (!by && (look?.happened === "yes" || look?.happened === "no"))
    return { settled: clean(look.happened === "yes" ? look.picks : [], counted).sort((a, b) => a.name.localeCompare(b.name)), by: "ai", waiting: waiting.sort((a, b) => a.name.localeCompare(b.name)) };
  return { settled: settled.sort((a, b) => a.name.localeCompare(b.name)), by, waiting: waiting.sort((a, b) => a.name.localeCompare(b.name)) };
}
