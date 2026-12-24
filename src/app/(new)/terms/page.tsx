import type { Metadata } from "next";
import { Wordmark } from "@/new/ui/bars";

export const metadata: Metadata = {
  title: "Terms",
  robots: { index: false },
  alternates: { canonical: "/terms" },
};

/** Open to anyone, like About. A stand-in until the terms are written: it says so, and says nothing that would be one. */
export default function TermsPage() {
  return (
    <main className="mx-auto min-h-[100svh] w-full max-w-[672px] px-4 pb-[calc(40px+env(safe-area-inset-bottom,0px))] pt-[calc(14px+env(safe-area-inset-top,0px))]">
      {/* A plain link: "/" is another page altogether for a stranger (next.config.ts), so a whole load. */}
      <a href="/" aria-label="Game Your Show" className="nd-press inline-flex min-h-[52px] origin-left scale-[.86] items-center">
        <Wordmark />
      </a>
      <h1 className="type-title mb-3 mt-6 text-balance">Terms</h1>
      <p className="max-w-[60ch] text-body">
        We&rsquo;re still writing these. Until they&rsquo;re here,{" "}
        <a href="/about" className="font-semibold underline underline-offset-[3px]">
          About
        </a>{" "}
        says what this is, where the pictures and scores come from, and how a wrong result is put right.
      </p>
    </main>
  );
}
