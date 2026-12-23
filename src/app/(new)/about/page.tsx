import type { Metadata } from "next";
import { Wordmark } from "@/new/ui/bars";
import { About } from "@/new/welcome/about";

export const metadata: Metadata = {
  title: "About",
  description: "What Game Your Show is, how a wrong result is put right, and where the pictures, scores and comments come from.",
  alternates: { canonical: "/about" },
};

/** Open to anyone, signed in or not, and asks nothing about who's reading: the same words are in the app behind your picture, Help. */
export default function AboutPage() {
  return (
    <main className="mx-auto min-h-[100svh] w-full max-w-[672px] px-4 pb-[calc(40px+env(safe-area-inset-bottom,0px))] pt-[calc(14px+env(safe-area-inset-top,0px))]">
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- "/" is another page altogether for a stranger (next.config.ts): a whole load */}
      <a href="/" aria-label="Game Your Show" className="nd-press inline-flex min-h-[52px] origin-left scale-[.86] items-center">
        <Wordmark />
      </a>
      <h1 className="type-title mb-3 mt-6 text-balance">Hi. Here’s what this is.</h1>
      <About />
    </main>
  );
}
