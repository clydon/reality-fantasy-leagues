import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { onACouch, wayIn } from "@/lib/server/way-in";
import { paths, START_GAME, START_STEPS } from "@/new/routes";
import { StartScreen } from "@/new/welcome/first-run";
import { Whereabouts } from "@/new/whereabouts";

export const metadata: Metadata = { title: "Get started", robots: { index: false } };

// First run: what you watch, who you are, who with, a first game (docs/PLAN-front-door.md part 2). Open signed out too. ?error= back from
// Google without a session; ?search opens the search on step 1. ?asked: a friend asked what they watch (hub/watch-ask.tsx), so it's step 1 alone, back to Home.
export default async function StartPage({ params, searchParams }: PageProps<"/start/[step]">) {
  const step = Number((await params).step);
  if (!Number.isInteger(step) || step < 1 || step > START_GAME) notFound();
  const { error, asked } = await searchParams;
  const way = await wayIn();
  // Who with is asked of somebody with nobody yet; and of nobody at all till there's an account.
  if (step === START_STEPS && !way.me) redirect(paths.start(2));
  if (step === START_STEPS && way.me?.approved && (await onACouch(way.me.id))) redirect(paths.home);
  // A first game is asked of somebody whose couch is made.
  if (step === START_GAME && !(way.me?.approved && (await onACouch(way.me.id)))) redirect(way.me ? paths.home : paths.start(1));
  return (
    <>
      <Whereabouts id={way.me?.id ?? null} rooms={way.rooms} />
      <StartScreen step={step} way={way} asked={step === 1 && !!way.me?.approved && !!asked} error={typeof error === "string" ? error : null} />
    </>
  );
}
