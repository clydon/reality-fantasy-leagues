// What's different from the night a stage of a season begins, in one line under its name (docs/design-round/every-show.md, 9): out of the rulebook's
// own fields where they say it ("From here everybody's in a pair"), else the first of its summary that stands alone. A stage nobody could say in a line
// isn't announced anywhere: a crew's "Charter Season" changes nothing for whoever's watching. Pure; tests/stage-line.test.js.
import { phaseGroups } from "./formats/rulebook-compile.js";
import type { RulebookPhase } from "./formats/rulebook-schema";

/** About three short lines of a phone. */
const LONG = 110;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function fromHere(phase: Pick<RulebookPhase, "changes" | "groups" | "summary"> | null | undefined): string | null {
  if (!phase) return null;
  const groups = phaseGroups(phase);
  const jury = (phase.changes ?? []).includes("juryStarts") ? "whoever goes home joins the jury" : null;
  if (groups === null) return `From here everybody’s on their own${jury ? `, and ${jury}` : ""}`;
  if (groups) return groups.type === "couples" ? `From here everybody’s in ${/^[aeiou]/i.test(groups.singular) ? "an" : "a"} ${groups.singular}` : `From here everybody’s on a new ${groups.singular}`;
  return jury ? `From here ${jury}` : firstThing(phase.summary);
}

/** The first thing a summary says that's whole without the rest ("Ramsay moves a chef to the other kitchen to even up the teams", before ", and the two
 *  teams go on competing"), with no "Once the finalists are set," before it. */
function firstThing(summary: string | undefined): string | null {
  const whole = (summary ?? "").trim().split(/(?<=[.!?])\s/)[0].replace(/[.!?]$/, "").replace(/^(?:once|as|when|after|while|if) [^,]*, /i, "");
  const cut = /(?:[;:]|, (?:and|but|so|with|while|where)\b)/.exec(whole);
  const said = cut && cut.index >= 20 ? whole.slice(0, cut.index) : whole;
  return said && said.length <= LONG ? upper(said) : null;
}
