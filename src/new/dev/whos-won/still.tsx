"use client";

// One of Who's won's pages by itself, not pushed over anything (lab.tsx has the real thing, which only a browser draws): for tests/whos-won-page.test.js,
// which draws every made-up couch (world.ts) with no browser. `at`: all, you, a season (`s51`), or somebody.
import { LookProvider, usePeopleLook } from "../../show/people-look";
import { SessionProvider } from "../../session";
import { seasonIn } from "@/lib/game/whos-won";
import { Everybody, Season, Together, Yours } from "../../won/people";
import { WonRead } from "../../won/pieces";
import { world } from "./world";

export function Still({ c, at }: { c: string; at: string }) {
  const w = world(c);
  const look = usePeopleLook(w.home.couches[0].members.map((m) => ({ id: m.userId, name: m.name })));
  const season = w.seasons.includes(at);
  const won = season ? seasonIn(w.hub.won, at) : w.hub.won;
  const none = () => {};
  return (
    <SessionProvider me={{ ...w.me, isSuperAdmin: false, impersonating: false }}>
      <LookProvider look={look}>
        <WonRead won={won} all={w.hub.won} me={w.me.id} couchId="couch" again={w.hub.again}>
          {at === "all" ? <Everybody onPerson={none} onSeason={none} /> : at === "you" ? <Yours onPerson={none} whole={none} /> : season ? <Season whole={none} /> : <Together them={won.people.findIndex((p) => p.id === at)} />}
        </WonRead>
      </LookProvider>
    </SessionProvider>
  );
}
