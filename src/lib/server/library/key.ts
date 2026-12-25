import { timingSafeEqual } from "node:crypto";
import { HttpError } from "../http-error";

// Who may import into the show library (docs/PLAN-show-library.md, "The key"). Two things, both of them:
//
//   from the server itself   Caddy says who a request is from (X-Forwarded-For, which it sets itself and never takes from the caller), and Next says
//                            the connection's own address when nobody has. So one that came in from outside is never this machine's
//   the key                  LIBRARY_KEY in the server's own settings, made there by scripts/server/library.sh the first time and never seen anywhere
//                            else. None set: nobody may
//
// So a stolen key is no use from outside: whoever has it needs to be on the server too, and somebody there has the database already. With both,
// all they could do is add shows and seasons nobody plays, fill blanks on ones nobody plays, and take back an import nobody has used: never a
// game, an account, a result that's in, or anything a person put right (library/import.ts).

const HERE = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);
/** Shorter than this isn't a key somebody made with openssl. */
const LEAST = 32;

export function requireLibrary(req: Request): void {
  const from = (req.headers.get("x-forwarded-for") ?? "").split(",").map((a) => a.trim()).filter(Boolean);
  // Not here, as far as anyone outside is told.
  if (!from.length || !from.every((a) => HERE.has(a))) throw new HttpError(404, "Not found");
  const key = process.env.LIBRARY_KEY ?? "";
  if (key.length < LEAST) throw new HttpError(503, "LIBRARY_KEY isn't set");
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${key}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) throw new HttpError(401, "Not the library's key");
}
