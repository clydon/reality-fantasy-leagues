import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TalkLab } from "@/new/dev/talk-lab/lab";

// The talk round's lab (docs/design-round/talk/, 2026-12-23): local development only; nothing said in it is kept or sent.
export default async function TalkLabPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const host = (await headers()).get("host") || "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) notFound();
  return (
    <Suspense fallback={null}>
      <TalkLab />
    </Suspense>
  );
}
