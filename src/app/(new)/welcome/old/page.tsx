import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
import { Landing } from "@/new/welcome/landing";

// The signed-out pages from before the front page (docs/PLAN-front-door.md), kept to look at beside it until the user has chosen. Development
// only. /welcome/old is the new design's; ?live is the one gameyourshow.com showed until then.
export const metadata: Metadata = { title: "Before", robots: { index: false } };

export default async function OldWelcomePage({ searchParams }: PageProps<"/welcome/old">) {
  if (process.env.NODE_ENV === "production") notFound();
  return "live" in (await searchParams) ? <LandingPage /> : <Landing signedIn={false} />;
}
