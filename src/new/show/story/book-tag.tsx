import { BookOpen } from "lucide-react";
import type { GameView } from "../../data";

// "Book spoilers" (docs/PLAN-story-games.md; the user, 2026-12-26: "the book can spoil things so we need to label the game as such"): what a game that asks out of the book the show's from wears
// wherever it's shown, before anybody's in it and after.

/** Whether a game asks out of the book. */
export const isBookGame = (g: Pick<GameView, "page">): boolean => g.page.questions.some((q) => q.riders.some((r) => r.kind === "book"));

export const BookTag = ({ small = false, className = "" }: { small?: boolean; className?: string }) => (
  <span data-book className={`inline-flex w-fit flex-none items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-[#f4b860] px-2 font-body font-bold normal-case not-italic tracking-normal text-[#201303] ${small ? "h-5 text-badge" : "h-[26px] text-detail"} ${className}`}>
    <BookOpen className={small ? "size-3" : "size-[15px]"} strokeWidth={2.5} aria-hidden />
    Book spoilers
  </span>
);

/** At a door into one, before anybody's in: the label, and what it means for whoever's coming in. `said`: the label's already over it (the game's own page). */
export const BookDoor = ({ said = false, className = "" }: { said?: boolean; className?: string }) => (
  <div data-book-door className={`flex flex-col gap-2 ${className}`}>
    {!said && <BookTag />}
    <p className="text-pretty text-body leading-snug">Its questions can give away what’s ahead in the book.</p>
  </div>
);
