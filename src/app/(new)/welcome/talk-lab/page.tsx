import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { TalkLab } from "@/new/dev/talk-lab/lab";

// The talk round's lab (docs/design-round/talk/, 2026-12-23): local development only; nothing said in it is kept or sent.
// With no server: scripts/dev-test/talk-lab-static.js.
export default async function TalkLabPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  return <TalkLab q={await searchParams} />;
}
