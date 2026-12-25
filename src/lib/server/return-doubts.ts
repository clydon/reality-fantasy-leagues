import { momentsFor } from "@/lib/game/formats/rulebook-moments.js";
import { blocksAt } from "@/lib/game/formats/rulebook-patch.js";
import { comebackFromLeft } from "@/lib/game/formats/rulebook-roster.js";
import type { RulebookAliases, RulebookBlocks } from "@/lib/game/formats/rulebook-schema";
import { isReturn, outOfTurn } from "@/lib/game/stints.js";
import { inForceEdits } from "@db/rulebooks.js";
import { whoIsInOf } from "@db/who-is-in.js";
import { SEASON_NAME } from "./desk";
import { pool } from "./db";

// What a season's results say of somebody that can't be right (docs/PLAN-returns.md). On any show: they leave twice with no word they came back
// (the earlier one stands and the later waits: community-results.ts exitsInTurn). On one that brings back people who've left, as well: they come
// back without having left, or do something in the game after they've gone. Nothing's guessed: the games go by the results that fit, and whoever
// runs the desk is told of the one that doesn't, once an episode, on its page (who and what) and in the Inbox (never who: they may be watching).

export interface ReturnDoubt {
  episode: number;
  name: string;
  line: string;
  /** An exit that's waiting, not in the games: the episode of the one of theirs that stands instead. */
  held?: number;
}

interface Row {
  n: number;
  kind: string;
  name: string;
  method: string | null;
  type: string | null;
  /** Reported and waiting, not accepted (an exit only). */
  waits?: boolean;
}

/** One season's, from its accepted results and the exits waiting. */
export function doubtsIn(all: Row[], book: { blocks: RulebookBlocks; aliases: RulebookAliases | null }, called: (name: string) => string = (n) => n): ReturnDoubt[] {
  const comes = comebackFromLeft(book.blocks);
  const rows = all.filter((r) => !r.waits);
  const at = whoIsInOf(rows.filter((r) => r.kind === "elimination" || isReturn(r.type)).map((r) => ({ n: r.n, name: r.name, method: r.method, back: r.kind !== "elimination" })));
  // What people who've left do on their way back (a duel, a night on the Edge) is the comeback's own, or happens during it.
  const ways = new Set((book.blocks.twists ?? []).filter((t) => t.type === "comeback").map((t) => t.id));
  const theirs = new Set(momentsFor(book.blocks).filter((m) => m.from.twist && ways.has(m.from.twist)).map((m) => book.aliases?.events?.[m.id] ?? m.id));
  const nameOf = new Map(rows.map((r) => [r.name.trim().toLowerCase(), r.name]));
  // One waiting because another of theirs stands: the first, or the one somebody decided.
  const held = all.filter((r) => r.waits).flatMap((r): ReturnDoubt[] => {
    const theirs = rows.filter((x) => x.name.trim().toLowerCase() === r.name.trim().toLowerCase() && (x.kind === "elimination" || isReturn(x.type)));
    const nights = [...new Set([...theirs.map((x) => x.n), r.n])].sort((a, b) => a - b).map((n) => {
      const out = theirs.some((x) => x.n === n && x.kind === "elimination");
      return { n, out: out || n === r.n || null, back: theirs.some((x) => x.n === n && x.kind !== "elimination"), firm: out };
    });
    if (!outOfTurn(nights).includes(r.n)) return [];
    const outs = theirs.filter((x) => x.kind === "elimination").map((x) => x.n);
    const other = Math.max(...outs.filter((n) => n < r.n), 0) || Math.min(...outs);
    return [{ episode: r.n, name: r.name, held: other, line: `${called(r.name)} leaves, and Episode ${other} has them leaving too, with nothing to say they came back between. Episode ${other}'s stands` }];
  });
  const out: ReturnDoubt[] = at.doubts().filter((d) => comes || d.what === "exit").map((d) => {
    const name = nameOf.get(d.name) ?? d.name;
    const was = at.exit(name, d.episode - 1);
    return { episode: d.episode, name, line: d.what === "exit" ? `${called(name)} leaves, having left in Episode ${was?.episode ?? "?"}, and nothing says they came back between` : `${called(name)} comes back, and nothing says they'd left` };
  });
  out.push(...held);
  if (!comes) return out.sort((a, b) => a.episode - b.episode);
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

/** The doubts of `seasonId` alone, or of every season with a result in the last three months. `comesBack`: whether its rules bring people back. */
export async function returnDoubts(seasonId: string | null = null): Promise<{ seasonId: string; season: string; comesBack: boolean; doubts: ReturnDoubt[] }[]> {
  const { rows: books } = await pool.query<{ id: string; book: string; season: string; blocks: RulebookBlocks; aliases: RulebookAliases | null }>(
    `SELECT ss.id, r.id AS book, ${SEASON_NAME} AS season, r.blocks, r.aliases FROM rulebooks r JOIN show_seasons ss ON ss.rulebook_id = r.id JOIN shows s ON s.id = ss.show_id
      WHERE ($1::uuid IS NULL OR ss.id = $1)
        AND ($1::uuid IS NOT NULL OR EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.decided_at > now() - interval '90 days'))
        AND (r.blocks->'twists' @> '[{"type": "comeback", "who": "peopleWhoLeft"}]'
             OR EXISTS (SELECT 1 FROM rulebook_edits e WHERE e.rulebook_id = r.id AND e.status = 'in_force' AND e.kind = 'show_changed' AND e.ops::text LIKE '%peopleWhoLeft%')
             OR EXISTS (SELECT 1 FROM season_decisions d WHERE d.season_id = ss.id AND d.kind = 'elimination' AND d.status <> 'rejected'
                         GROUP BY lower(COALESCE(d.applied->>'castawayName', d.castaway_name)) HAVING count(*) > 1))`,
    [seasonId]
  );
  if (!books.length) return [];
  // By its rules as they came to be: a way back the show sprang partway through is a change to them.
  for (const b of books) b.blocks = blocksAt(b.blocks, await inForceEdits(pool, b.book), Infinity);
  const { rows } = await pool.query<Row & { season_id: string }>(
    `SELECT season_id, episode_number AS n, kind, COALESCE(applied->>'castawayName', castaway_name) AS name, COALESCE(applied->>'method', method) AS method,
            COALESCE(applied->>'eventType', event_type) AS type, status = 'pending' AS waits
       FROM season_decisions
      WHERE season_id = ANY($1::uuid[]) AND kind IN ('elimination', 'event')
        AND (status = 'accepted' OR (status = 'pending' AND kind = 'elimination' AND fact_status IS NOT NULL AND locked_at IS NULL))
      ORDER BY episode_number, created_at`,
    [books.map((b) => b.id)]
  );
  return books.map((b) => ({ seasonId: b.id, season: b.season, comesBack: comebackFromLeft(b.blocks), doubts: doubtsIn(rows.filter((r) => r.season_id === b.id), b) })).filter((x) => x.doubts.length);
}
