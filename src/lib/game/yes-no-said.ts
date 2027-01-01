// A yes-or-no question's answer said as what would happen, from the question's own words: "Is an idol found?" is "An idol is found", or "No idol is found"; "Does somebody cry?" is "Somebody
// cries", or "Nobody cries". In the present even once it's been, as a guess is said (askDoes in new/show/questions.tsx). Null for one it can't turn round: the question and its answer say that.

const ONE = new Set(["somebody", "someone", "anybody", "anyone"]), THING = new Set(["something", "anything"]), MANY = /^(they|we|you|people|two people|both|both of them|all of them)$/;
const DONE = /^(found|won|lost|given|taken|stolen|sent|made|broken|shown|seen|told|put|cut|left|caught|thrown|brought|bought|sold|chosen|drawn|[a-z]+ed)$/;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "cry": "cries"; "go": "goes". */
const does = (v: string) => (v === "have" ? "has" : v === "be" ? "is" : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ies` : /(s|x|z|ch|sh|o)$/.test(v) ? `${v}es` : `${v}s`);

export function yesNoSaid(ask: string, yes: boolean): string | null {
  const q = ask.trim().replace(/\?$/, "").replace(/,?\s+(in (the )?episode( \d+)?|this episode|tonight)$/i, "");
  const there = /^(?:(is|are|was|were) there|will there be) (.+)$/i.exec(q);
  if (there) {
    const are = /^(are|were)$/i.test(there[1] ?? ""), any = /^(an?|any) (.+)$/i.exec(there[2]);
    if (yes) return `There${are ? " are" : "’s"} ${any?.[1].toLowerCase() === "any" ? any[2] : there[2]}`;
    return any || are ? `There${are ? " are" : "’s"} no ${any ? any[2] : there[2]}` : `There isn’t ${there[2]}`;
  }
  // "Is an idol found", "Will a Traitor be exposed at the table": whatever it is, then what's done to it.
  const be = /^(?:is|was) (an?|any|the) (.+)$/i.exec(q), will = /^will (an?|any|the) (.+?) be (.+)$/i.exec(q);
  const words = be?.[2].split(" ") ?? [], at = words.findIndex((w, i) => i > 0 && DONE.test(w));
  const [kind, what, done] = will ? [will[1], will[2], will[3]] : at > 0 ? [be![1], words.slice(0, at).join(" "), words.slice(at).join(" ")] : [];
  if (kind && what && done) {
    const the = kind.toLowerCase() === "the";
    return yes ? `${cap(kind.toLowerCase() === "any" ? (/^[aeiou]/i.test(what) ? "an" : "a") : kind.toLowerCase())} ${what} is ${done}` : the ? `The ${what} isn’t ${done}` : `No ${what} is ${done}`;
  }
  // "Does somebody cry", "Will it rain", "Do two people kiss", "Does the Janitor play a prank".
  const act = /^(?:does|do|did|will) (two people|both of them|all of them|[a-z]+|(?:the )?(?:[A-Z][\w.’'-]*)(?: [A-Z][\w.’'-]*)*) ([a-z]+)( .+)?$/.exec(q.charAt(0).toLowerCase() + q.slice(1));
  if (!act) return null;
  const [, who, verb, rest = ""] = act, w = who.toLowerCase();
  if (ONE.has(w)) return `${yes ? "Somebody" : "Nobody"} ${does(verb)}${rest}`;
  if (THING.has(w)) return `${yes ? "Something" : "Nothing"} ${does(verb)}${rest}`;
  if (MANY.test(w)) return yes ? `${cap(who)} ${verb}${rest}` : `${cap(who)} don’t ${verb}${rest}`;
  if (w === "it" || /[A-Z]/.test(who)) return yes ? `${cap(who)} ${does(verb)}${rest}` : `${cap(who)} doesn’t ${verb}${rest}`;
  return null;
}
