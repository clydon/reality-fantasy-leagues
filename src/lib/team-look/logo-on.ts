// A couch's logo for a team by itself, with nothing behind it (src/lib/server/couch-pictures.ts logoKey): one for each of its team's two colours, as the team draws it on that one. Which a mark takes is said here,
// once, for the app's marks and the party's page (their team-pictures.tsx).
import { nearest } from "./colours";

/** Of these keys, the picture of this team's logo that's drawn for the colour nearest `on`; null with none. */
export function logoOn(key: string, on: string, keys: string[], at: (key: string) => string | null): string | null {
  const own = keys.filter((k) => k.startsWith(`${key}-on-`));
  const best = nearest(on, own, (k) => `#${k.slice(-6)}`);
  return best && at(best);
}
