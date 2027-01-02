"use client";

// The other two ways to watch this game, under who's here in a room (the app's own are under who's here in the couch's watch along: src/new/ui/here.tsx). For
// somebody signed in, who came by the sheet that asks who with; whoever came by the letters, or has no account, sees the room and nothing else.
import { ChevronRight, KeyRound, Sofa, Users, type LucideIcon } from "lucide-react";
import { askRoom, chooseWith, keptCouch, keptOpen, roomHref, type With } from "../../lib/sports/lobbies";
import { useHere } from "../here";
import { useLeague } from "../league";

export function Elsewhere({ event, at, onGo }: { event: string; /** Which this one is. */ at: "room" | "all"; /** Out of this one, before the other's opened. */ onGo: () => void }) {
  const [here, league] = [useHere(), useLeague()];
  if (!here) return null;
  const ways: [With, LucideIcon, string, string, string, boolean][] = [
    ["couch", Sofa, "Your couch", "Your watch along together", `/league/${league}/schedule?page=live&league=${encodeURIComponent(league)}&event=${event}`, keptCouch()],
    ["room", KeyRound, "Private room", "Only who you invite", roomHref(event), at !== "room"],
    ["all", Users, "Public", "Anybody can come in", `/play#join-${event}`, at !== "all" && keptOpen()],
  ];
  const go = (who: With, href: string) => {
    chooseWith(event, who);
    if (who === "room") askRoom(event);
    onGo();
    // Come back to as the browser kept it, this page's line to its room is shut: it's opened again.
    addEventListener("pageshow", (e) => e.persisted && location.reload(), { once: true });
    location.assign(href);
  };
  return (
    <section data-elsewhere className="mt-6">
      <h3 className="type-head mb-1">Watch with somebody else</h3>
      {ways
        .filter((w) => w[5])
        .map(([who, Icon, name, line, href]) => (
          <button key={who} type="button" data-elsewhere-to={who} onClick={() => go(who, href)} className="nd-press flex min-h-[60px] w-full items-center gap-3.5 border-t border-border py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground">
            <Icon className="size-6 flex-none text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <b className="block text-body font-bold">{name}</b>
              <span className="block text-body-small text-muted-foreground">{line}</span>
            </span>
            <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
          </button>
        ))}
    </section>
  );
}
