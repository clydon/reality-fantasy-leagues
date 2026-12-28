import { HttpError } from "./http-error";

// What a page sends a lobby's routes (docs/PLAN-lobbies.md, "How it's built"): who a phone with no account is, and a body that's something.

/** The header a phone with no account says who it is by: 36 of 0-9 and a-f it made up. In a header and never in an address, which is written down on its way here: whoever has it in the two minutes after they
 *  join is signed in as them (lobby-guest.ts). */
export const ONCE_HEADER = "x-gys-once";
export const onceOf = (req: Request, body?: { once?: unknown }): unknown => req.headers.get(ONCE_HEADER) ?? body?.once;

/** A write's own body: a thing with names in it, or it's a 400. (`null` is JSON too.) */
export async function bodyOf<T extends object>(req: Request): Promise<Partial<T>> {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Say what, in JSON");
  return body as Partial<T>;
}
