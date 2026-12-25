"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { KeptNight } from "@/lib/server/nights";

export type { KeptNight };

const KEY = ["new-design", "parties"] as const;
async function call<T>(url: string, method = "GET"): Promise<T> {
  const res = await fetch(url, { method });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(out.error || `Couldn't do that (${res.status})`);
  return out as T;
}
/** The nights of yours that were kept, the newest first (GET /api/me/parties). */
export const useParties = () => useQuery({ queryKey: KEY, queryFn: () => call<{ nights: KeptNight[] }>("/api/me/parties"), staleTime: 15_000 });
export function useTakeOut() {
  const qc = useQueryClient();
  return async (id: string) => {
    await call(`/api/me/parties?id=${encodeURIComponent(id)}`, "DELETE");
    qc.setQueryData<{ nights: KeptNight[] }>(KEY, (was) => was && { nights: was.nights.filter((n) => n.id !== id) });
  };
}
