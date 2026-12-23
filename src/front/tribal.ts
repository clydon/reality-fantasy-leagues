// One real night of a show that's long over (docs/design-round/front-door-spec.md, "Never a spoiler"): Survivor 49, Episode 4, October 15,
// 2025. Who got votes at Tribal Council and how many, as our own research has it (seven voted: Matt 4, Jason 2, Nate 1).
export interface Got {
  id: string;
  name: string;
  votes: number;
}
export const NIGHT = { show: "Survivor 49", year: 2025, episode: 4, colour: "#d9704a", out: "matt-williams" };
/** By name, so their order gives nothing away. */
export const GOT: Got[] = [
  { id: "jason-treul", name: "Jason", votes: 2 },
  { id: "matt-williams", name: "Matt", votes: 4 },
  { id: "nate-moore", name: "Nate", votes: 1 },
];
/** The count after each vote's read, whoever has fewest next: nobody's ahead till they have to be. */
export function countsAt(read: number): Record<string, number> {
  const out = Object.fromEntries(GOT.map((g) => [g.id, 0]));
  for (let n = 0; n < read; n++) {
    const next = GOT.filter((g) => out[g.id] < g.votes).sort((a, b) => out[a.id] - out[b.id] || a.votes - b.votes)[0];
    if (next) out[next.id]++;
  }
  return out;
}
export const VOTES = GOT.reduce((n, g) => n + g.votes, 0);
/** The week after (October 22, 2025): what one friend's seen and the other hasn't. */
export const NEXT = { episode: 5, out: "jason-treul", name: "Jason" };
