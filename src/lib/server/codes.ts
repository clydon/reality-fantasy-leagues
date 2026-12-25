import type { PoolClient } from "pg";
import { HttpError } from "./db";
import { genJoinCode } from "./league-codes";

// The six letters somebody's asked in by, read out or in a link (/join/CODE). A couch's leads onto the couch (couch_invites, couch-joins.ts), a game's own
// to that game alone (game_invites, game-invites.ts), and the one every game's made with still opens its couch (leagues.join_code: nobody's shown one any
// more). So no code is ever two of them.

type Queryable = Pick<PoolClient, "query">;

/** A code as typed: upper case, letters and digits only. */
export function normalizeCode(code: unknown): string {
  return typeof code === "string" ? code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
}

/** A new one, nobody's yet, for `keep` to write down. It answers whether it did: somebody can have made the same one that moment. */
export async function makeCode(db: Queryable, keep: (code: string) => Promise<boolean>): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const code = genJoinCode();
    const { rows } = await db.query(
      "SELECT EXISTS (SELECT 1 FROM couch_invites WHERE code = $1) OR EXISTS (SELECT 1 FROM game_invites WHERE code = $1) OR EXISTS (SELECT 1 FROM leagues WHERE join_code = $1) AS taken",
      [code]
    );
    if (!rows[0].taken && (await keep(code))) return code;
  }
  throw new HttpError(500, "Couldn't make a code. Try again.");
}
