import { choiceOf, resolveFaces } from "@/lib/faces";
import { paletteColour, resolveColours } from "@/lib/people";
import { pool } from "./db";
import { facesNear } from "./own-face";

// Whoever's new takes nobody's face. An account that never made one is drawn as the one its id is dealt, and one that's made goes first
// (lib/faces.ts resolveFaces): so a stranger who'd made the same, or whose id sorts first and is dealt it, made somebody else of whoever had been
// on the couch all along (seen with the animals on Texans at Eagles, December 24, 2026). As somebody joins, everybody who's there keeps what
// they've been drawn as, written down as theirs, and a newcomer who's made none has the next one dealt. Their
// color the same way: a face is all one color, and somebody who joins in blue doesn't turn anybody purple.

/** At most this many have theirs written down as one person joins: the rest as the next one does. */
const AT_ONCE = 40;

/** Somebody has just joined a couch or a game, or made their face as they did. Never in the way of the join: what can't be read is left. */
export async function settleFaces(newcomer: string): Promise<void> {
  try {
    const { raw } = await facesNear(newcomer);
    const others = [...raw].filter(([id]) => id !== newcomer);
    if (!others.length) return;
    const never = others.filter(([, x]) => choiceOf(x.face) === null || paletteColour(x.colour) === null).slice(0, AT_ONCE);
    // As each was drawn to their own people before anybody came.
    const drawn = await Promise.all(
      never.map(async ([id]) => {
        const before = [...(await facesNear(id)).raw].flatMap(([x, r]) => (x === newcomer ? [] : [{ id: x, ...r }]));
        return { face: resolveFaces(before).get(id), colour: resolveColours(before).get(id) };
      })
    );
    for (const [i, [id, { face }]] of never.entries()) {
      const was = drawn[i];
      if (!was.face || !was.colour) continue;
      await pool.query(
        `INSERT INTO user_settings (user_id, face, colour) VALUES ($1, $2, $4)
         ON CONFLICT (user_id) DO UPDATE SET face = $2, colour = COALESCE(user_settings.colour, $4), updated_at = now() WHERE user_settings.face IS NOT DISTINCT FROM $3`,
        [id, was.face, face, was.colour]
      );
    }
  } catch (e) {
    console.error("[faces] settling a couch's faces:", e);
  }
}
