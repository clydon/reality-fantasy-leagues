import { choiceOf, freeFace, resolveFaces } from "@/lib/faces";
import { pool } from "./db";
import { facesNear } from "./own-face";

// Whoever's new takes nobody's animal. An account that never picked one is drawn as the animal its id gives it, and one that's picked goes first
// (lib/faces.ts resolveFaces): so a stranger given the dog on the page a link opens, which is kept as their pick, made somebody else of the dog
// who'd been on the couch all along (seen on Texans at Eagles, December 24, 2026; nobody on the user's own couch had ever picked one). As somebody
// joins, everybody who's there keeps what they've been drawn as, written down as theirs, and the newcomer has the next one that's free.

/** At most this many have theirs written down as one person joins: the rest as the next one does. */
const AT_ONCE = 40;

/** Somebody has just joined a couch or a game, or picked their animal as they did. Never in the way of the join: what can't be read is left. */
export async function settleFaces(newcomer: string): Promise<void> {
  try {
    const { raw } = await facesNear(newcomer);
    const others = [...raw].filter(([id]) => id !== newcomer);
    if (!others.length) return;
    const worn = new Set(others.flatMap(([, face]) => choiceOf(face) ?? []));
    const never = others.filter(([, face]) => choiceOf(face) === null).slice(0, AT_ONCE);
    // As each was drawn to their own people before anybody came.
    const drawn = await Promise.all(never.map(async ([id]) => resolveFaces([...(await facesNear(id)).raw].flatMap(([x, face]) => (x === newcomer ? [] : [{ id: x, face }]))).get(id)));
    for (const [i, [id, face]] of never.entries()) {
      const was = drawn[i];
      if (!was || was === "initial") continue;
      worn.add(was);
      await pool.query(
        `INSERT INTO user_settings (user_id, face) VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET face = $2, updated_at = now() WHERE user_settings.face IS NOT DISTINCT FROM $3`,
        [id, was, face]
      );
    }
    const own = choiceOf(raw.get(newcomer));
    if (own && own !== "initial" && worn.has(own))
      await pool.query("UPDATE user_settings SET face = $2, updated_at = now() WHERE user_id = $1 AND face = $3", [newcomer, freeFace(own.slice(own.indexOf(":") + 1), worn), own]);
  } catch (e) {
    console.error("[faces] settling a couch's animals:", e);
  }
}
