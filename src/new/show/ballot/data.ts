"use client";

// A ballot's read and its taps (src/app/api/seasons/[seasonId]/ballot). A pick's on the page with the tap and kept till it's in (outbox.ts): with no signal it goes when there's one again.
import { useCallback, useMemo, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { BallotAward, BallotBeside, BallotPage, Night } from "@/lib/server/ballot";
import { ask, keepPick, takenOut } from "../../outbox";
import { toast } from "../../ui/toast";
import { ballotFrom, withNight, withPick, withSaid, type Ballot } from "./model";

export const ballotKey = (seasonId: string, leagueId: string, seat: string | null = null) => ["new-design", "ballot", seasonId, leagueId, ...(seat ? ["for", seat] : [])] as const;
const urlOf = (seasonId: string, leagueId: string) => `/api/seasons/${seasonId}/ballot?league=${leagueId}`;
export async function readJson<T>(url: string): Promise<T> {
  const res = await ask(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || "That didn’t load"), { status: res.status });
  return body as T;
}

/** The whole of it (`seat`: as somebody typed in on this phone has it), read again every so often: friends fill theirs in, and on the night winners come in. (Sooner while everybody's waiting for somebody to deal.) */
export function useBallot(seasonId: string, leagueId: string, seat: string | null = null): { b: Ballot | null; failed: boolean; again: () => void } {
  const r = useQuery({ queryKey: ballotKey(seasonId, leagueId, seat), queryFn: () => readJson<BallotPage>(`${urlOf(seasonId, leagueId)}${seat ? `&for=${encodeURIComponent(seat)}` : ""}`), staleTime: 15_000, refetchInterval: (x) => (x.state.data?.films?.dealt === false ? 6_000 : x.state.data?.night.begun && !x.state.data.ended ? 20_000 : 90_000) });
  const b = useMemo(() => (r.data ? ballotFrom(r.data) : null), [r.data]);
  const { refetch } = r;
  return { b, failed: r.isError && !r.data, again: useCallback(() => void refetch(), [refetch]) };
}

/** One pick, drawn with the tap. The last one tapped on an award is the one that stands, whatever order they're heard back in. */
export function usePick(seasonId: string, leagueId: string, seat: string | null = null): (award: string, pick: string) => void {
  const client = useQueryClient();
  const turn = useRef(new Map<string, number>());
  return useCallback((award: string, pick: string) => {
    const key = ballotKey(seasonId, leagueId, seat), whose = `${seat ?? ""}:${award}`, now = (turn.current.get(whose) ?? 0) + 1;
    turn.current.set(whose, now);
    const last = () => turn.current.get(whose) === now;
    void client.cancelQueries({ queryKey: key });
    client.setQueryData<BallotPage>(key, (p) => p && withPick(p, award, pick));
    const url = `/api/seasons/${seasonId}/ballot`;
    keepPick<Pick<BallotAward, "key" | "pick" | "picked" | "on"> & { guesses: Record<string, string> }>(`${leagueId}:ballot:${seat ? `${seat}:` : ""}${award}`, "POST", url, { do: "pick", league: leagueId, award, pick, ...(seat && { seat }) })
      .then((r) => { if (r !== "waiting" && last()) client.setQueryData<BallotPage>(key, (p) => p && withSaid(p, r.body)); })
      .catch((e: Error) => {
        if (takenOut(e) || !last()) return;
        void client.invalidateQueries({ queryKey: key });
        toast.quiet(e.message);
      });
  }, [client, seasonId, leagueId, seat]);
}

/** Somebody in the room with no phone: in by name, or off again. Each waits to hear back. */
export function useHere(seasonId: string, leagueId: string) {
  const client = useQueryClient();
  return useMemo(() => {
    const send = async <T,>(method: "POST" | "DELETE", body: Record<string, unknown>): Promise<T> => {
      const res = await ask(`/api/seasons/${seasonId}/ballot/people`, { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ league: leagueId, ...body }) });
      const said = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(said.error || "That didn’t go through");
      // (Somebody taken off has no page to ask for again.)
      await client.invalidateQueries({ queryKey: ballotKey(seasonId, leagueId), predicate: (q) => method !== "DELETE" || q.queryKey.at(-1) !== body.seat });
      return said as T;
    };
    return { add: (name: string) => send<{ id: string; name: string }>("POST", { name }), drop: (seat: string) => send<{ ok: true }>("DELETE", { seat }) };
  }, [client, seasonId, leagueId]);
}

/** You and one friend, over every award: which of theirs are covered till you've picked yours is in here and nowhere else. */
export const useBeside = (seasonId: string, leagueId: string, seat: string) =>
  useQuery({ queryKey: [...ballotKey(seasonId, leagueId), "with", seat], queryFn: () => readJson<BallotBeside>(`${urlOf(seasonId, leagueId)}&with=${encodeURIComponent(seat)}`), staleTime: 15_000 }).data ?? null;

/** What's said on the night: who won one (none: that was wrong), one uncovered (or all there are), who should have won it. It waits to hear back: nothing's shown till it has. */
export function useNight(seasonId: string, leagueId: string) {
  const client = useQueryClient();
  return useMemo(() => {
    const key = ballotKey(seasonId, leagueId);
    const post = async <T,>(body: Record<string, unknown>): Promise<T> => {
      const res = await ask(`/api/seasons/${seasonId}/ballot`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ league: leagueId, ...body }) });
      const said = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(said.error || "That didn’t go through");
      return said as T;
    };
    const put = (n: Night) => {
      void client.cancelQueries({ queryKey: key });
      client.setQueryData<BallotPage>(key, (p) => p && withNight(p, n));
      // (At your own pace picks close with the winner, so whoever's on whom comes with the next read.)
      void client.invalidateQueries({ queryKey: key });
    };
    return {
      /** Out of a hat: everybody's, and then the page with them on it. */
      deal: async () => {
        await post<{ dealt: number }>({ do: "deal" });
        await client.invalidateQueries({ queryKey: key });
      },
      won: async (award: string, winners: string[]) => put(await post<Night>({ do: "won", award, winners })),
      open: async (award: string) => put(await post<Night>({ do: "open", award })),
      deserved: async (award: string, pick: string | null) => {
        const said = await post<Pick<BallotAward, "key" | "deserved">>({ do: "deserved", award, pick });
        client.setQueryData<BallotPage>(key, (p) => p && { ...p, awards: p.awards.map((a) => (a.key === award ? { ...a, deserved: said.deserved } : a)) });
        void client.invalidateQueries({ queryKey: key });
      },
    };
  }, [client, seasonId, leagueId]);
}
