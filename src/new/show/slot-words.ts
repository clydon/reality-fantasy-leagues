// A sport's lineup words, one way everywhere (round e3n: the lineup sheet, the game page's faces, the matchup): a slot or a position as
// a fantasy lineup says it, a player's short name, and each of a lineup's starters labelled by the slot he fills.
import { matchSlots } from "@/lib/lineup-slots";

/** A slot's or a position's word: K for a kicker (ESPN's PK), DEF for a team defense (the game's own slot, the setup's and the draft
 *  chips' word, Yahoo's: ESPN's D/ST and DST read as it); anything else as it is. */
export function slotWord(s: string | null | undefined): string {
  if (!s) return "";
  return s === "PK" ? "K" : s === "DST" || s === "D/ST" ? "DEF" : s;
}

/** A player as a lineup names him: "J. Allen", "K. Walker III"; a team defense by its nickname ("Patriots D/ST"). */
export function shortName(name: string): string {
  const d = /^(.+?)\s+D\/ST$/i.exec(name);
  if (d) return `${d[1].split(" ").at(-1)} D/ST`;
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(" ")}` : name;
}

/** Starters in their lineup's slot order (the game's own: QB, WR, WR, RB, RB, TE, W/R/T, K, DEF), anyone without a slot after them
 *  as given: one order on the lineup sheet, the game page's faces and the matchup (round e3n's check). */
/** BACKLOG 469 (d): the honour window's hours as said ("a day", "2 days", "36 hours"). */
export function honourWords(hours: number): string {
  return hours === 24 ? "a day" : hours % 24 === 0 ? `${hours / 24} days` : `${hours} hours`;
}

export function bySlots(starters: string[], ls: { labels: string[]; widths: number[]; fits: Record<string, number[]> } | null | undefined): string[] {
  if (!ls) return starters;
  const placed = matchSlots(starters, ls.fits, ls.widths).filter((id): id is string => !!id);
  return [...placed, ...starters.filter((id) => !placed.includes(id))];
}

/** Each starter's slot word (the flex as W/R/T, never his own position), where the lineup has slots; else nothing. */
export function slotsFor(starters: string[], ls: { labels: string[]; widths: number[]; fits: Record<string, number[]> } | null | undefined): Map<string, string> {
  if (!ls) return new Map();
  const owner = matchSlots(starters, ls.fits, ls.widths);
  return new Map(owner.flatMap((id, i) => (id ? [[id, slotWord(ls.labels[i])] as const] : [])));
}
