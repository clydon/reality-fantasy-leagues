"use client";

// The drawing's own way through its pages (the app's are src/new/show/night), and the end under them.
import { Plus } from "lucide-react";
import { useLayoutEffect, useState, type ReactNode } from "react";
import type { Night } from "@/lib/game/reveal-cards";
import { Btn } from "../../ui/parts";
import { NightPages } from "../../show/night/night";
import { RevealEnd } from "../../show/reveal-end";

/** The end: what you can do from here. Watch is the one yellow button when there's an episode to watch; a move that's due comes first. Back is the quiet way
 *  out, in plain words, and a button only when there's nothing else to go on to. */
export function End({ name, watch, move, onBack }: { name: string; watch: string | null; move?: string | null; onBack?: () => void }) {
  const none = () => {};
  return (
    <div className={`flex flex-none flex-col gap-2.5 bg-background px-4 pt-3 ${watch || move ? "pb-2" : "pb-4"}`} data-end>
      <RevealEnd
        move={move ? { label: move, go: none } : null}
        watch={watch ? { label: `Watch ${watch}`, go: none, data: { "data-watch": "" } } : null}
        gif={<Btn wide className="px-2" data-gif><Plus className="size-[18px] flex-none" aria-hidden />Your GIF</Btn>}
        onShare={none}
        back={{ label: `Back to ${name}`, go: onBack ?? none, data: { "data-leave": "" } }}
      />
    </div>
  );
}

/** The whole of it, moving. Its place is in the history entry, so a page loaded again opens where you were, and the first Back is the list. */
export function Reveal({ night, end }: { night: Night; end: ReactNode }) {
  const news = night.cards.filter((c) => c.news);
  const [at, setAt] = useState<string>(() => (typeof window === "undefined" ? "list" : ((history.state as { card?: string } | null)?.card ?? "list")));
  const go = (to: string, how: "open" | "on") => {
    (how === "open" || at === "list" ? history.pushState.bind(history) : history.replaceState.bind(history))({ ...history.state, card: to }, "");
    setAt(to);
  };
  useLayoutEffect(() => {
    const pop = () => setAt((history.state as { card?: string } | null)?.card ?? "list");
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, []);
  const i = news.findIndex((c) => c.id === at);
  return (
    <div className="h-dvh">
      <NightPages night={night} at={at} next={(p) => (p === "list" ? (news[0]?.game ?? "Your guesses") : p === "guesses" ? null : (news[news.findIndex((c) => c.id === p) + 1]?.game ?? "Your guesses"))} end={at === "guesses" ? end : null} onOpen={(id) => go(id, "open")} onNext={() => (at !== "list" && i < 0 ? history.back() : go(news[i + 1]?.id ?? "guesses", "on"))} onBack={() => history.back()} onSkip={() => go("guesses", "on")} />
    </div>
  );
}
