"use client";

import type { FormatData, ScoringRule } from "@/lib/game/formats/index.js";
import { describeRule, BUILT_INS } from "@/lib/game/formats/rules.js";

export function awardsOf(rule: ScoringRule): string[] {
  const out: string[] = [];
  if (typeof rule.award === "string") out.push(rule.award);
  const b = rule.builtIn && (BUILT_INS as Record<string, { params: Record<string, { type: string }> }>)[rule.builtIn];
  if (b) {
    for (const [k, spec] of Object.entries(b.params)) {
      if (spec.type === "event" && typeof rule[k] === "string" && k !== "award") out.push(rule[k] as string);
    }
  }
  return out;
}

/** Every rule that awards an event, as its sentence -- "when" it scores. Shared with League Settings > Scoring & rules. */
export function ruleSentencesFor(data: FormatData, eventId: string): string[] {
  return [...(data.rules.research ?? []), ...(data.rules.implied ?? [])].filter((r) => awardsOf(r).includes(eventId)).map((r) => describeRule(r, data));
}
