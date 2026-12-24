import type { QueryClient, QueryKey } from "@tanstack/query-core";

/**
 * Something's been said, and the read it belongs in is on this phone, or isn't yet. There, `put` adds it at once. Not there (it's slow, or couldn't
 * be read), nothing would show, and it would be said twice: it's asked for again, whatever was on its way, which may have been answered before the
 * line was written.
 */
export function afterSaying<T>(client: QueryClient, key: QueryKey, put: (had: T) => T): void {
  if (client.getQueryData(key) !== undefined) client.setQueryData<T>(key, (had) => (had === undefined ? had : put(had)));
  // (Stopped first: with nothing here yet, asking again would only wait for the one that's out.)
  else void client.cancelQueries({ queryKey: key, exact: true }).then(() => client.refetchQueries({ queryKey: key, exact: true }));
}
