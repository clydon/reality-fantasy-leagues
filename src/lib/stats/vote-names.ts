// Who voted for whom, from an episode's results, where no page lists the ballots (docs/design-round/looks-show.md, 2). Pure: tests/episode-votes.test.js.
// The rulebooks' own rule settles it (rulebook-compile.js `votedForLeaver`): having voted with the majority is having voted for who went home. So
// with one person sent home by the vote, everybody who did voted for them; and with one other who got votes and stayed, everybody else voted for
// that one. Two sent home, or votes thrown out, and the results don't say: nothing is made up.

export interface VoteFact {
  ep: number;
  kind: string;
  name: string;
  type: string;
  method: string | null;
}
export interface NightVotes {
  ep: number;
  against: [name: string, votes: number][];
  wrote: [by: string, to: string][];
  out: string[];
  /** Got votes and stayed; how many, and whose, the results don't say. */
  got?: string[];
}

/** A vote's moment, whichever vote it's of: "votedWithMajority", "evictionVoteVotedWithMajority". */
const is = (type: string, what: string) => type.slice(-what.length).toLowerCase() === what.toLowerCase();

export function votesFromResults(ep: number, all: VoteFact[]): NightVotes | null {
  const facts = all.filter((f) => f.ep === ep);
  const who = (what: string) => [...new Set(facts.filter((f) => f.kind === "event" && is(f.type, what)).map((f) => f.name))];
  const withIt = who("VotedWithMajority");
  if (!withIt.length || who("votesNegated").length) return null;
  const left = facts.filter((f) => f.kind === "elimination");
  // One that night, or the one of them a vote sent.
  const sent = left.length === 1 ? left : left.filter((f) => /vote|evict|banish/i.test(f.method ?? ""));
  if (sent.length !== 1) return null;
  const out = sent[0].name;
  const other = who("VotedAgainstMajority");
  const got = who("SurvivedVotes").filter((n) => n !== out);
  const one = got.length === 1 && other.length > 0 ? got[0] : null;
  return {
    ep,
    against: [[out, withIt.length], ...(one ? [[one, other.length] as [string, number]] : [])],
    wrote: [...withIt.map((n) => [n, out] as [string, string]), ...(one ? other.map((n) => [n, one] as [string, string]) : [])],
    out: [out],
    ...(one || !got.length ? {} : { got }),
  };
}
