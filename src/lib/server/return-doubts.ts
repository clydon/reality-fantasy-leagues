import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { comebackFromLeft } from "@/lib/game/formats/rulebook-roster.js";
import type { RulebookAliases, RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { isReturn } from "@/lib/game/stints.js";
import { whoIsInOf } from "@db/who-is-in.js";
import { SEASON_NAME } from "./desk";
import { pool } from "./db";

// What a season's results say of somebody that can't be right, on a show that brings back people who've left (docs/PLAN-returns.md): they
// leave twice with no word they came back, they come back without having left, or they do something in the game after they've gone. Nothing's
// guessed: the games go by the results that fit, and whoever runs the desk is told of the one that doesn't, once an episode, on its page (who
// and what) and in the Inbox (never who: they may be watching).

export interface ReturnDoubt {
  episode: number;
  name: string;
  line: string;
}

interface Row {
  n: number;
  kind: string;
  name: string;
  method: string | null;
  type: string | null;
}

/** One season's, from its accepted results. */
export function doubtsIn(rows: Row[], book: { blocks: RulebookBlocks; aliases: RulebookAliases | null }, called: (name: string) => string = (n) => n): ReturnDoubt[] {
  if (!comebackFromLeft(book.blocks)) return [];
  const at = whoIsInOf(rows.filter((r) => r.kind === "elimination" || isReturn(r.type)).map((r) => ({ n: r.n, name: r.name, method: r.method, back: r.kind !== "elimination" })));
  // What people who've left do on their way back (a duel, a night on the Edge) is the comeback's own, or happens during it.
  const ways = new Set((book.blocks.twists ?? []).filter((t) => t.type === "comeback").map((t) => t.id));
  const theirs = new Set(momentsFor(book.blocks).filter((m) => m.from.twist && ways.has(m.from.twist)).map((m) => book.aliases?.events?.[m.id] ?? m.id));
  const nameOf = new Map(rows.map((r) => [r.name.trim().toLowerCase(), r.name]));
  const out: ReturnDoubt[] = at.doubts().map((d) => {
    const name = nameOf.get(d.name) ?? d.name;
    const was = at.exit(name, d.episode - 1);
    return { episode: d.episode, name, line: d.what === "exit" ? `${called(name)} leaves, having left in Episode ${was?.episode ?? "?"}, and nothing says they came back between` : `${called(name)} comes back, and nothing says they'd left` };
  });
  const after = new Set<string>();
  for (const r of rows) {
    if (r.kind !== "event" || !r.type || isReturn(r.type) || theirs.has(r.type) || at.playedIn(r.name, r.n)) continue;
    const key = `${r.n}|${r.name.toLowerCase()}`;
    if (after.has(key)) continue;
    after.add(key);
    out.push({ episode: r.n, name: r.name, line: `${called(r.name)} does something in it, having left in Episode ${at.exit(r.name, r.n - 1)!.episode}, and nothing says they came back` });
  }
  return out.sort((a, b) => a.episode - b.episode);
}

/** The doubts of the seasons whose rules bring people back: `seasonId`'s alone, or every season's with a result in the last three months. */
export async function returnDoubts(seasonId: string | null = null): Promise<{ seasonId: string; season: string; doubts: ReturnDoubt[] }[]> {
  const { rows: books } = await pool.query<{ id: string; season: string; blocks: RulebookBlocks; aliases: RulebookAliases | null }>(
    `SELECT ss.id, ${SEASON_NAME} AS season, r.blocks, r.aliases FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id JOIN shows s ON s.id = ss.show_id
      WHERE r.blocks->'twists' @> '[{"type": "comeback", "who": "peopleWhoLeft"}]' AND ($1::uuid IS NULL OR ss.id = $1)
        AND ($1::uuid IS NOT NULL OR EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.decided_at > now() - interval '90 days'))`,
    [seasonId]
  );
  if (!books.length) return [];
  const { rows } = await pool.query<Row & { season_id: string }>(
    `SELECT season_id, episode_number AS n, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method) AS method,
            COALESCE(applied->>'eventType', event_type) AS type
       FROM season_decisions WHERE season_id = ANY($1::uuid[]) AND status = 'accepted' AND kind IN ('elimination', 'event') ORDER BY episode_number, created_at`,
    [books.map((b) => b.id)]
  );
  return books.map((b) => ({ seasonId: b.id, season: b.season, doubts: doubtsIn(rows.filter((r) => r.season_id === b.id), b) })).filter((x) => x.doubts.length);
}
