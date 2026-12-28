import type { Metadata } from "next";
import { Wordmark } from "@/new/ui/bars";
import { Privacy } from "@/new/welcome/privacy";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Game Your Show keeps about you, who can see it, who helps us run it, and how to have your account deleted.",
  alternates: { canonical: "/privacy" },
};

/** Open to anyone, like About, and asks nothing about who's reading. */
export default function PrivacyPage() {
  return (
    <main className="mx-auto min-h-[100svh] w-full max-w-[672px] px-4 pb-[calc(40px+env(safe-area-inset-bottom,0px))] pt-[calc(14px+env(safe-area-inset-top,0px))]">
      {/* A plain link: "/" is another page altogether for a stranger (next.config.ts), so a whole load. */}
      <a href="/" aria-label="Game Your Show" className="nd-press inline-flex min-h-[52px] origin-left scale-[.86] items-center">
        <Wordmark />
      </a>
      <h1 className="type-title mb-3 mt-6 text-balance">Your privacy, in plain words</h1>
      <Privacy />
    </main>
  );
}
