import type { Metadata } from "next";
import { Wordmark } from "@/new/ui/bars";
import { Privacy } from "@/new/welcome/privacy";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Game Your Show collects, uses, shares and retains personal information, and how to delete your account.",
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
      <h1 className="type-title mb-3 mt-6 text-balance">Privacy Policy</h1>
      <Privacy />
    </main>
  );
}
