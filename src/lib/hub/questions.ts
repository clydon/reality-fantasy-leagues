// The questions Home has ready to ask someone about what they've just watched (docs/PLAN-hub.md, slice 2), as a button says them and as they're
// posted: the whole couch reads the show's chat, so what's posted says who's asked and about which episode. None of them says anything of
// what happened, which is why whoever's seen that episode may read one though a later one is out (couch-chat.ts askedAbout). Pure.

const SEEN = [
  { short: "What did you think?", ask: (ep: string) => `what did you think of ${ep}?` },
  { short: "Did you see that coming?", ask: (ep: string) => `did you see that coming in ${ep}?` },
  { short: "Tell me everything", ask: (ep: string) => `tell me everything about ${ep}` },
];
/** Of a show that isn't yours. */
const NEW = [
  { short: "Is it good?", ask: () => "is it good?" },
  { short: "Should I start it?", ask: () => "should I start it?" },
  { short: "What’s it about?", ask: () => "what’s it about?" },
];

/** `episode`: as the show says it, "Episode 14", "Leg 7". */
export const readyQuestions = (name: string, episode: string, yours: boolean) => (yours ? SEEN : NEW).map((q) => ({ short: q.short, text: `${name}, ${q.ask(episode)}` }));

/** Someone's name, a comma, one of the questions, and where it names an episode only its word and number. */
export function isReadyQuestion(text: string): boolean {
  const m = /^[^,\n]{1,40}, (.+)$/.exec(text.trim());
  if (!m) return false;
  return [...SEEN, ...NEW].some((q) => {
    const [before, after] = q.ask("|").split("|");
    if (after === undefined) return m[1] === before;
    const said = m[1].startsWith(before) && m[1].endsWith(after) ? m[1].slice(before.length, m[1].length - after.length) : "";
    return /^[\p{L}’']{1,20} \d{1,4}$/u.test(said);
  });
}
