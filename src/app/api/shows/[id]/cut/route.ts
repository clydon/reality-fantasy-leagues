import { apiRoute } from "@/lib/server/api-route";
import { isUuid } from "@/lib/server/auth-helpers";
import { cutPicture } from "@/lib/server/show-cuts";

// The person cut out of a show's header picture, and what's behind them (lib/server/show-cuts.ts): ?side=near|far&v=<version>. As public as the
// picture they're from (TMDB's, api/shows/art), and kept by a browser for good: another picture has another version.
export const GET = apiRoute(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const q = new URL(req.url).searchParams;
  const side = q.get("side");
  const picture = isUuid(id) && (side === "near" || side === "far") ? await cutPicture(id, side, q.get("v") ?? "") : null;
  if (!picture) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/webp", "Content-Length": String(picture.length), "Cache-Control": "public, max-age=31536000, immutable" } });
});
