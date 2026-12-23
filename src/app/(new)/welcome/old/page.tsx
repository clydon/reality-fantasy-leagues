import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
import { hasFrontPage } from "@/lib/server/front";
import { Landing } from "@/new/welcome/landing";

// The signed-out pages from before the front page (docs/PLAN-front-door.md), kept to look at beside it until the user has chosen: development
// only, or anywhere the front page has been taken away. /welcome/old is the new design's; ?live is the one gameyourshow.com showed.
export const metadata: Metadata = { title: "Before", robots: { index: false } };

export default async function OldWelcomePage({ searchParams }: PageProps<"/welcome/old">) {
  if (process.env.NODE_ENV === "production" && (await hasFrontPage())) notFound();
  return "live" in (await searchParams) ? <LandingPage /> : <Landing signedIn={false} />;
}
