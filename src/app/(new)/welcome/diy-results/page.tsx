import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DiyResultsStory } from "@/new/show/results-story";

export const metadata: Metadata = { title: "Results, by anyone" };

// TEMP, development only (docs/PLAN-diy.md round 1; docs/design-round/diy-results-shape.md): every state of the results card,
// each beat of Get the results and the return page, on made-up states, so the round's story can be shot at 390 before the
// server says what's true. ?only=<state> shows one card; ?sheet=<beat>-<layer> opens the sheet (&problem= for a refused
// answer); ?return=<state> shows the page a link lands on. Under /welcome because that path needs no sign-in (src/new/routes.ts).
// Not linked from anywhere; it goes when the card is on Tonight.
export default async function DiyResultsStoryPage({ searchParams }: PageProps<"/welcome/diy-results">) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);
  return <DiyResultsStory sheet={one(q.sheet)} back={one(q.return)} only={one(q.only)} problem={one(q.problem)} />;
}
