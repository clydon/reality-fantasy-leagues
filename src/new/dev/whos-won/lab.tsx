"use client";

// Who's won (docs/design-round/whos-won.md) on made-up couches (world.ts): the page itself (src/new/won/), its real parts and its real addresses, over an empty
// screen, so every case can be looked at and tapped through with no server and no database. Pictures and taps: scripts/dev-test/whos-won-looks.js; the still
// page: scripts/dev-test/lab-static.js whos-won.
//
//   ?case=five|two|three|six|eight|none|sports|weeks|tie|level|left|guest|bots|behind|team|one|all|long|empty
//   &page=won                       Home's way in: everybody (`&won=riley` stands Riley's over it)
//   &on=you&page=record             your own page's: your record
//   &on=show&season=s51&page=archive     a show's Games tab's: that season (`&couch=no`: somebody on no couch, from the tab's own read)
//   ?doors                          every row that opens it, as each says it
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Crown, Trophy } from "lucide-react";
import { SessionProvider } from "../../session";
import { Rows } from "../../settings/rows";
import { Row } from "../../ui/parts";
import { WonHere, wonDoor, WonRow, wonSentence, winsFor } from "../../won/door";
import { SeasonWon, WhosWon } from "../../won/page";
import { seasonIn } from "@/lib/game/whos-won";
import { CASES, world } from "./world";

export type Q = Record<string, string | undefined>;

export function Lab({ q }: { q: Q }) {
  const w = world(q.case);
  const [client] = useState(() => {
    const c = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    c.setQueryData(["new-design", "home"], w.home);
    c.setQueryData(["new-design", "couch-hub", "couch"], w.hub);
    return c;
  });
  return (
    <QueryClientProvider client={client}>
      <SessionProvider me={{ ...w.me, isSuperAdmin: false, impersonating: false }}>
        <main data-lab={w.key} className="mx-auto min-h-screen w-full bg-background">
          {"doors" in q ? (
            <Doors />
          ) : q.on === "show" ? (
            <SeasonWon seasonId={q.season ?? "s51"} couchId={q.couch === "no" ? null : "couch"} own={seasonIn(w.hub.won, q.season ?? "s51")} />
          ) : (
            <WhosWon hub={w.hub} couchId="couch" me={w.me.id} on={q.on === "you" ? "you" : "home"} />
          )}
        </main>
      </SessionProvider>
    </QueryClientProvider>
  );
}

/** Every row that opens it, on every couch: what each would say. */
function Doors() {
  return (
    <div data-doors className="flex flex-col gap-6 px-4 py-6">
      {CASES.map((c) => {
        const w = world(c);
        const mine = winsFor(w.hub, w.me.id);
        return (
          <section key={c}>
            <h2 className="type-label mb-2 text-muted-foreground">{c}</h2>
            <Row icon={Crown} title="Who’s won" detail={wonSentence(w.hub, w.me.id)} onClick={() => {}} />
            <Rows>
              <WonRow data="won" icon={Trophy} title="Who’s won" said={wonDoor(w.hub, w.me.id)} onClick={() => {}} />
            </Rows>
            <p className="type-small pt-2">{mine ? `${mine.won} of ${mine.of}, best ${mine.best ?? "–"}` : "None finished"}</p>
            {w.seasons.slice(0, 2).map((s) => (
              <WonHere key={s} won={seasonIn(w.hub.won, s)} me={w.me.id} onClick={() => {}} />
            ))}
          </section>
        );
      })}
    </div>
  );
}
