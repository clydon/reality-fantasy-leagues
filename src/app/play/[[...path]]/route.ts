import { playFile } from "@/lib/server/front";

// gameyourshow.com/play and its files, where Caddy isn't in front to hand them out itself (a development PC).
export async function GET(_: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  return (await playFile(((await params).path ?? []).join("/"))) ?? new Response("Not here\n", { status: 404, headers: { "content-type": "text/plain" } });
}
