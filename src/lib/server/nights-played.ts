import { inflateRawSync } from "node:zlib";
import type { About, Night } from "../../../rooms/src/night";
import { standingOf } from "@/lib/sports/call-view";
import { keptPlays } from "@/lib/sports/final";
import type { MakeAsk } from "@/lib/sports/make-game";
import { playOf } from "@/lib/sports/call-fair";
import type { Play } from "@/lib/sports/sport";
import { HttpError } from "./http-error";
import { roomsAddress } from "./lobbies";

// How football rooms' nights were played (rooms/src/night.ts: no names, nobody's words, nothing that says whose), read back from the rooms at Cloudflare by this server alone, with the key it has for the desk
// (LOBBIES_KEY). For seats that play as real people did (docs/PLAN-lobbies.md, "Later: seats with real picks in them"); nothing asks for them yet.

const opened = (x: string) => JSON.parse(inflateRawSync(Buffer.from(x, "base64")).toString("utf8")) as Night;

/** Every one there is. */
export async function nightsPlayed(): Promise<Night[]> {
  const [base, key] = [roomsAddress(), process.env.LOBBIES_KEY];
  if (!base || !key) throw new HttpError(503, "The rooms aren't set up here: it needs LOBBIES_KEY (docs/RELEASE-ROOMS.md)");
  const all: Night[] = [];
  for (let after: string | null = null; ; ) {
    const r: Response = await fetch(`${base}/nights`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ after }), cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new HttpError(502, `The rooms didn't answer (${r.status})`);
    const { nights, next } = (await r.json()) as { nights: string[]; next: string | null };
    all.push(...nights.map(opened));
    if (!next) return all;
    after = next;
  }
}

/** A question of a night's as the app asks one, from its break's play. */
function makeOf(a: About, upTo: Play[], play: Play): MakeAsk {
  const of = a.of?.map((id) => ({ id: `espn:${id}`, name: id }));
  const [from, to] = [
    a.from[0] === "start" ? { kind: "start" } : a.from[0] === "period" ? { kind: "period", period: a.from[1]! } : a.from[0] === "next-unit" ? { kind: "next-unit", after: keptPlays(upTo).at(-1)?.id ?? play.id } : { kind: "moment", at: Date.parse(play.at ?? "") + 1, after: play.id },
    a.to[0] === "period" ? { kind: "period", period: a.to[1]! } : { kind: a.to[0] },
  ];
  const quick = a.asks === "quick" && { kind: "quick", of: a.kind, ...(a.side && { team: a.side }), ...(of && { who: of[0].id }), ...(a.line !== undefined && { line: a.line }), ...(a.home && { home: a.home }) };
  const asks = quick || a.asks && { kind: a.asks, ...(a.side && { team: a.side }), ...(a.stat && { stat: a.stat }), ...(a.reach !== undefined && { to: a.reach }), ...(a.least !== undefined && { least: a.least }), ...(of && { of: a.asks === "more" ? of : of[0].id }) };
  return { kind: "call", stat: "", call: a.call, part: { from, to, ...(asks && { asks }) } as MakeAsk["part"], words: { label: "", in: "", the: "", closes: "" } };
}
/** What the room never knew of a question, from the whole game's own plays: the score and the clock it came at, and which of its two choices came of it (null: neither, and everybody's chips went back). */
export function wentOf(q: Night["asked"][number], plays: Play[]): { period: number; clock: string | null; score: Record<string, number>; came: 0 | 1 | null } | null {
  // (The one before the kickoff has no play of its own.)
  const i = q.about.from[0] === "start" ? 0 : plays.findIndex((p) => p.id === playOf(q.play));
  if (i < 0) return null;
  const { period, clock, score } = plays[i];
  const answer = q.off ? null : standingOf(makeOf(q.about, plays.slice(0, i + 1), plays[i]), plays, true).answer;
  const came = q.choices.indexOf(answer ?? "");
  return { period, clock, score, came: came < 0 ? null : (came as 0 | 1) };
}
