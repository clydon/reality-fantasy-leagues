import type { Spec } from "./game-board";
import { SAY } from "./game-levers";
import { outWay } from "./game-taps";

// What somebody changed in a game's settings, as Recent changes says it: each thing in the few words its page has for it, whatever was tapped on the way there. Read off the fields that
// ended up different, so a sheet that went from 3 to 5 and back to 4 says 4 once.

const cap = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const WAIVERS = ["replaceRule", "waiverStartPhase", "waiverStartEpisode", "waiverWindows", "waiverFeel", "autoFill", "freeAgencyEnabled", "waiverProcessHours", "replenishOrderBy"];

/** `fields`: the settings that are different now, each as it stands; `was`: as each was. `spec`: the game as it stands. */
export function settingsSaid(fields: Record<string, unknown>, was: Record<string, unknown>, spec: Spec, o: { part: string; phase: (id: string) => string; sport: boolean }): string {
  const out: string[] = [];
  const has = (k: string) => k in fields;
  const each: number = spec.get?.each ?? 0;
  // (An award show's one night is the show, whichever number it has.)
  const nth = (n: unknown) => (o.part === "show" ? "the show" : `${o.part} ${n}`);
  if (has("activeSlots")) out.push(`${fields.activeSlots} play${fields.activeSlots === 1 ? "s" : ""} each ${o.part}`);
  // (More who play come off the bench of a team that's no bigger for it: only a team of another size says its size.)
  const start: number = spec.count?.start ?? 0;
  const wasEach = Number(was.activeSlots ?? start) + Number(was.benchSlots ?? each - start);
  if (has("teamSize") || ((has("activeSlots") || has("benchSlots")) && wasEach !== each)) out.push(`${each} on each team`);
  if (has("lockAtAir")) out.push(fields.lockAtAir ? "due when it airs" : "due when you watch");
  if (has("hideStartersUntilLock")) out.push(fields.hideStartersUntilLock ? "lineups hidden till they’re due" : "lineups shown as they’re set");
  if (has("joinMode")) out.push({ open: "anybody can join", ask: "new people ask first", locked: "nobody new" }[String(fields.joinMode)] ?? "who can join");
  const edge = (v: unknown, at: string) => (v && typeof v === "object" && "phase" in v ? `${at} ${o.phase(String(v.phase))}` : null);
  if (has("startPhase") || has("startEpisode")) out.push(edge(spec.span?.from, "starts at") ?? `starts with ${nth(fields.startEpisode ?? spec.span?.from ?? 1)}`);
  if (has("endPhase") || has("endEpisode")) out.push(edge(spec.span?.to, "runs to") ?? (typeof spec.span?.to === "number" ? `runs to ${nth(spec.span.to)}` : "runs to the end"));
  if (WAIVERS.some(has)) out.push(o.sport ? waiversSaid(fields) : replacedSaid(fields, was, spec, o));
  return cap(out.join(", ")) || "Settings";
}
const outSaid = (spec: Spec, phase: (id: string) => string, part: string): string => {
  const way = outWay(spec);
  return way === "refill" ? `everybody fills up ${typeof spec.extras.waivers.from.episode === "number" ? `after ${part} ${spec.extras.waivers.from.episode}` : `at ${phase(String(spec.extras.waivers.from.phase))}`}` : { always: "pick new", whenShort: "pick new when short", windows: "pick new at set times", none: "out is out" }[way];
};
/** A show's: when somebody's replaced, its swaps, and who goes first where two of them want the same person; whichever of them it is that's different. */
function replacedSaid(f: Record<string, unknown>, was: Record<string, unknown>, spec: Spec, o: { part: string; phase: (id: string) => string }): string {
  const w = spec.extras?.waivers;
  const n = (v: unknown) => { const x = v as { swaps?: number; schedule?: string } | null | undefined; return x && x.schedule !== "manual" ? (x.swaps ?? 0) : 0; };
  const swaps = "waiverWindows" in f && (n(f.waiverWindows) !== n(was.waiverWindows) || n(f.waiverWindows) > 0);
  const first = SAY["replacements.first"][1]?.[String(f.replenishOrderBy)];
  const parts = [
    "replaceRule" in f || "waiverStartPhase" in f || "waiverStartEpisode" in f ? `somebody’s out: ${outSaid(spec, o.phase, o.part)}` : null,
    swaps && w ? (n(w.windows) ? `${n(w.windows)} ${n(w.windows) === 1 ? "swap" : "swaps"} ${w.windows.schedule === "everyEpisode" ? `each ${o.part}` : `every ${w.windows.every ?? 3} ${o.part}s`}` : "no swaps") : null,
    first ? (f.replenishOrderBy === "rolling" ? "you take turns choosing first" : `${first.toLowerCase()} chooses first`) : null,
  ].filter(Boolean);
  return parts.join(", ") || `somebody’s out: ${outSaid(spec, o.phase, o.part)}`;
}
function waiversSaid(f: Record<string, unknown>): string {
  const say = (k: string, v: unknown) => SAY[`waivers.${k}`]?.[1]?.[String(v)]?.toLowerCase();
  if ("waiverFeel" in f) return `waivers ${say("feel", f.waiverFeel) ?? "changed"}`;
  const parts = [f.replenishOrderBy ? `${say("order", f.replenishOrderBy)} on waivers` : null, f.waiverProcessHours ? `waivers close ${f.waiverProcessHours} hours before` : null].filter(Boolean);
  return parts.join(", ") || "how waivers work";
}
