// The Episodes lab's two reads from the page (its own dev-only route: record/route.ts). Development only.
import type { Change, SeasonRecord, WhatIf } from "./read";

const at = (seasonId: string, couchId: string | null) => `/show/${seasonId}/episodes-lab/record${couchId ? `?couch=${encodeURIComponent(couchId)}` : ""}`;
async function json<T>(res: Response): Promise<T> {
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || `The lab's read failed (${res.status})`);
  return out as T;
}
export const api = {
  record: (seasonId: string, couchId: string | null) => fetch(at(seasonId, couchId)).then((r) => json<SeasonRecord>(r)),
  whatIf: (seasonId: string, couchId: string | null, body: { ep: number; out: Change[]; in: Change[]; without?: Change[] }) => fetch(at(seasonId, couchId), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => json<WhatIf>(r)),
};
