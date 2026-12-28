import type { MetadataRoute } from "next";
import { lobbyPaths } from "@/lib/lobbies";
import { frontLobbies } from "@/lib/server/show-lobbies";

// The pages somebody can read without an account, for a search engine to come to: the front page, the party game, About and Privacy. Everything else asks you to sign in, or is
// somebody's own (an invitation, a room's four letters) and says it isn't to be listed. Terms joins them once it's written (app/(new)/terms: it's a stand-in, and says
// noindex). `changed` is the day what the page says last changed, put right by hand with it: a search engine that finds the date true comes back by it, and one that's
// always today is a date it learns to ignore.
const PAGES = [
  { at: "/", changed: "2026-12-28" },
  { at: "/play", changed: "2026-12-26" },
  { at: "/about", changed: "2026-12-26" },
  { at: "/privacy", changed: "2026-12-28" },
];

const SITE = "https://www.gameyourshow.com";
/** Read as it's asked for: which shows are on the front page is today's. */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // And each show there's something open on (docs/PLAN-lobbies.md). Never a lobby itself, nor a private one's letters: those say they aren't to be listed.
  const open = await frontLobbies().catch(() => []);
  return [...PAGES.map((p) => ({ url: `${SITE}${p.at}`, lastModified: p.changed })), ...open.map((t) => ({ url: `${SITE}${lobbyPaths.show(t.season.id)}` }))];
}
