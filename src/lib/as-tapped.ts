// Your own move, made with no signal and still on the phone (src/lib/outbox.ts), over what the phone last had of the game: it's shown as yours till the server's said so. Only what you tapped:
// who's locked, what's due from anybody else and every score stay as they were. Pure: tests/as-tapped.test.js.
import type { GameView } from "@/lib/game/game-view";
import type { Errand } from "@/lib/outbox";
import { captainAmong } from "./game/captain";

/** What a waiting move is: whose game, which episode, and what's in it. Null: not one this knows how to draw. */
export type Tapped = { leagueId: string } & ({ kind: "pick"; epId: string; ids: string[]; second: boolean } | { kind: "lineup"; epId: string; ids: string[]; captain?: string | null } | { kind: "captain"; epId: string; captain: string | null } | { kind: "answers"; seasonId: string; answers: Record<string, unknown>; /** How many of the sheet's are answered with these in, where the phone has the sheet. */ answered?: number });

export function tappedOf(e: Pick<Errand, "kind" | "url" | "method" | "body">): Tapped | null {
  if (e.kind !== "pick") return null;
  const b = e.body ?? {};
  const move = /^\/api\/leagues\/([^/?]+)\/episodes\/([^/?]+)\/(lineups|picks|captain)(?:\/|\?|$)/.exec(e.url);
  if (move) {
    const [leagueId, epId] = [move[1], decodeURIComponent(move[2])];
    if (move[3] === "picks") return { leagueId, kind: "pick", epId, ids: e.method === "DELETE" ? [] : ((b.castawayIds as string[] | undefined) ?? [b.castawayId as string]), second: !!b.second };
    if (move[3] === "captain") return { leagueId, kind: "captain", epId, captain: (b.captainId as string | null) ?? null };
    return { leagueId, kind: "lineup", epId, ids: (b.castawayIds as string[]) ?? [], ...("captainId" in b ? { captain: b.captainId as string | null } : {}) };
  }
  const sheet = /^\/api\/seasons\/([^/]+)\/answers\?(.*)$/.exec(e.url);
  const leagueId = sheet && new URLSearchParams(sheet[2]).get("league");
  return leagueId && b.answers ? { leagueId, kind: "answers", seasonId: sheet[1], answers: b.answers as Record<string, unknown> } : null;
}

/** The game with it in. The same object where it changes nothing (another game's, an episode that isn't the one to play). */
export function asTapped(g: GameView, t: Tapped): GameView {
  if (g.leagueId !== t.leagueId) return g;
  if (t.kind === "pick" && g.pick?.epId === t.epId)
    return { ...g, pick: t.second ? { ...g.pick, second: g.pick.second && { ...g.pick.second, id: t.ids[0] ?? null } } : { ...g.pick, pick: t.ids[0] ?? null, picks: t.ids } };
  // Who it comes to, by the game's own rule: whoever was tapped while they're playing, else the first pick who is (game/captain.ts). `ids`: a new lineup's; left out, whoever could be it already.
  const captained = (x: GameView, tapped: string | null | undefined, ids?: string[]): GameView => {
    const cap = x.twists?.captain;
    if (!cap || !x.twists) return x;
    const named = tapped === undefined ? cap.named : tapped;
    return { ...x, twists: { ...x.twists, captain: { ...cap, named, castawayId: captainAmong(ids ?? cap.among, cap, named), ...(ids ? { among: ids } : {}) } } };
  };
  if (t.kind === "lineup" && g.lineup?.epId === t.epId) {
    return captained({ ...g, lineup: { ...g.lineup, starters: t.ids, carried: false, fromDraft: false, set: t.ids.length >= g.lineup.need } }, t.captain, t.ids);
  }
  if (t.kind === "captain") return captained(g, t.captain);
  if (t.kind === "answers" && g.sheet && t.answered != null) return { ...g, sheet: { ...g.sheet, answered: Math.min(g.sheet.of, t.answered) } };
  return g;
}

/** What each is called in the home's list of moves due (action-items.js, answers.ts sheetMoves). */
const DUE: Record<Tapped["kind"], string> = { pick: "pick", lineup: "lineup", captain: "lineup", answers: "questions" };

/** Whether a move that was due is done with it (the home's list of them, `moves`). */
export function doneWith(m: { leagueId: string; kind: string }, t: Tapped, g: GameView | null): boolean {
  if (m.leagueId !== t.leagueId || m.kind !== DUE[t.kind]) return false;
  if (t.kind === "pick") return t.ids.length > 0;
  if (t.kind === "lineup") return g?.lineup ? g.lineup.set : t.ids.length > 0;
  if (t.kind === "answers") return !!g?.sheet && g.sheet.answered >= g.sheet.of;
  return !!t.captain && !!g?.lineup?.set;
}
