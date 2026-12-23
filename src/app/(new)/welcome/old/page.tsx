import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
import { hasFrontPage } from "@/lib/server/front";
import { Landing } from "@/new/welcome/landing";

// The signed-out pages from before the front page (docs/PLAN-front-door.md), kept to look at beside it until the user has chosen: development
// only, or anywhere the front page has been taken away. /welcome/old is the new design's; ?live is the one gameyourshow.com showed.
export async function generateMetadata(): Promise<Metadata> {
  // With the front page beside it, a page to compare; without, it's what gameyourshow.com is, and says so in a tab and a link's words.
  if (await hasFrontPage()) return { title: "Before", robots: { index: false } };
  return {
    title: { absolute: "Game Your Show: turn any TV show into a game with friends" },
    description: "Free games for any TV show. Draft the cast, set a lineup, call who goes home and play along with your couch. Spoiler-safe, on any phone.",
    alternates: { canonical: "/" },
  };
}

export default async function OldWelcomePage({ searchParams }: PageProps<"/welcome/old">) {
  if (process.env.NODE_ENV === "production" && (await hasFrontPage())) notFound();
  return "live" in (await searchParams) ? <LandingPage /> : <Landing signedIn={false} />;
}
