import type { Desk } from "../../../rooms/src/protocol";
import { HttpError } from "./http-error";
import { roomsAddress } from "./lobbies";

// The public lobbies on the desk (docs/PLAN-guests.md, "The public lobby"): the switch, the ones open now, and trouble. They're all at Cloudflare
// (rooms/src/lobbies.ts `desk`), and this machine has the one key to them: LOBBIES_KEY here, DESK_KEY there. Read only while somebody has the page open.

export type LobbiesDesk = Omit<Desk, "day"> & {
  /** How much of what public lobbies may have of the day is gone, in hundredths: of requests, rows written or time, whichever is furthest. */
  used: number;
};
type Ask = { do: "look" } | { do: "switch"; on: boolean } | { do: "shut" | "undo"; id: string };

export async function lobbiesDesk(m: Ask): Promise<LobbiesDesk> {
  const [base, key] = [roomsAddress(), process.env.LOBBIES_KEY];
  if (!base || !key) throw new HttpError(503, "The lobbies aren't set up here: it needs LOBBIES_KEY (docs/RELEASE-ROOMS.md)");
  const r = await fetch(`${base}/desk`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(m), cache: "no-store", signal: AbortSignal.timeout(8_000) }).catch(() => null);
  if (r?.status === 403 || r?.status === 404) throw new HttpError(503, "The rooms didn't take this site's key");
  if (!r?.ok) throw new HttpError(502, "The rooms aren't answering. Today's allowance could be gone: it's back at midnight UTC");
  const { day, ...x } = (await r.json()) as Desk;
  return { ...x, used: Math.min(100, Math.round(Math.max(day.spent.req / day.share.req, day.spent.rows / day.share.rows, day.spent.ms / day.share.ms) * 100)) };
}
/** What a page may ask for, or null. */
export function askOf(b: unknown): Ask | null {
  const m = b as { do?: unknown; on?: unknown; id?: unknown };
  if (m?.do === "switch" && typeof m.on === "boolean") return { do: "switch", on: m.on };
  if ((m?.do === "shut" || m?.do === "undo") && typeof m.id === "string" && /^[a-z0-9]{3,40}$/i.test(m.id)) return { do: m.do, id: m.id };
  return null;
}
