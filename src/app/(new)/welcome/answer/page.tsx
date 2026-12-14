import type { Metadata } from "next";

export const metadata: Metadata = { title: "Answer received", robots: { index: false } };

// Where an answer carried home from ChatGPT lands when the browser isn't signed in (src/app/r/route.ts): it says what
// happened to it in a line, and how to go on. Under /welcome because that path needs no sign-in (src/new/routes.ts).
const WORDS: Record<string, [string, string]> = {
  in: ["Got it", "The answer is in. Go back to Game Your Show: it's waiting where you asked."],
  already: ["That one's already in", "Go back to Game Your Show: it's waiting where you asked."],
  refused: ["That answer can't be used", "Part of it was missing or mixed up, so nothing was taken from it. Go back and ask again."],
  "not-found": ["Nothing found yet", "ChatGPT couldn't find the episode. Go back and try again later."],
  expired: ["That question has expired", "Get a fresh one from the app."],
};

export default async function AnswerPage({ searchParams }: PageProps<"/welcome/answer">) {
  const q = await searchParams;
  const s = typeof q.s === "string" && q.s in WORDS ? q.s : "expired";
  // Only ever back into this site.
  const to = typeof q.to === "string" && /^\/[a-z]/.test(q.to) ? q.to : "/";
  const [title, line] = WORDS[s];
  return (
    <main data-answer={s} className="mx-auto flex min-h-dvh max-w-[430px] flex-col justify-center bg-background px-6 text-foreground">
      <h1 className="type-caption text-[40px] leading-none">{title}</h1>
      <p className="mt-3 text-[17px] leading-6 text-muted-foreground">{line}</p>
      <a href={to} className="nd-press mt-8 flex h-[52px] items-center justify-center rounded-[3px] bg-foreground px-4 text-[15px] font-bold text-background">
        Back to Game Your Show
      </a>
    </main>
  );
}
