"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, X } from "lucide-react";
import { isOver, type Night } from "@/lib/party";
import type { NightRow } from "@/lib/sports/call-points";
import { YOU } from "@/play/alone";
import type { Me } from "@/play/keep";
import { Halves, ordinal } from "@/play/parts";
import { Face, FacesContext, MeContext } from "@/play/pet";
import { LongShot, Podium } from "@/play/podium";
import { Table } from "@/play/table";
import { DidntLoad } from "../couch/people-table";
import { paths } from "../routes";
import { Ask } from "../settings/controls";
import { Rows, Under, ValueRow } from "../settings/rows";
import { PageHeader } from "../ui/bars";
import { PushedPage, usePushedPage } from "../ui/page";
import { toast } from "../ui/toast";
import { useParties, useTakeOut, type KeptNight } from "./data";
import "@/play/motion.css";

// Your parties (/parties; docs/PLAN-guests.md, "A night kept"): the nights you've watched along at gameyourshow.com/play, one row each, the newest first, and
// yours alone. A tap has the night as its last page had it, drawn with that page's own parts (src/play). Nothing here counts for anything.

/** "Sun, Dec 20", with the year where it isn't this one. */
const dayOf = (t: number) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: "numeric" }) }).format(t);
const youIn = (n: Night) => n.people.find((p) => p.you)!;
const ranked = (n: Night) => n.people.filter((p) => p.place != null).length;
const tied = (n: Night) => ((y) => y.place != null && n.people.some((p) => !p.you && p.place === y.place))(youIn(n));
const teamsOf = (n: Night) => n.teams.map((t) => t[0]).join(" at ");

export function PartiesPage() {
  const { data, isError, refetch } = useParties();
  const page = usePushedPage("night", ["night"]);
  const id = useSearchParams().get("night");
  const open = data?.nights.find((n) => n.id === id) ?? null;
  // Shut, it's still there while it slides away.
  const [last, setLast] = useState<KeptNight | null>(null);
  if (open && open !== last) setLast(open);
  return (
    <div className="pb-16" data-parties={data?.nights.length ?? ""}>
      <PageHeader title="Your parties" back={{ label: "You", parent: paths.settings }} />
      {!data && isError ? (
        <DidntLoad again={refetch} />
      ) : !data ? (
        <div aria-busy className="flex flex-col gap-1.5 px-4 pt-4">
          {[0, 1, 2].map((i) => (
            <i key={i} className="block h-[84px] animate-pulse rounded-[3px] bg-card motion-reduce:animate-none" />
          ))}
        </div>
      ) : data.nights.length ? (
        <ul className="flex flex-col gap-1.5 px-4 pt-4">
          {data.nights.map((n) => (
            <li key={n.id}>
              <Row n={n} onOpen={() => page.showWith({ night: n.id })} />
            </li>
          ))}
        </ul>
      ) : (
        <div data-no-parties className="px-4 pt-6">
          <h2 className="type-section">No parties yet</h2>
          <p className="type-body mt-2 text-muted-foreground">Watch a game with friends, a phone each, and the night’s kept here.</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the party is files of its own at that address (scripts/server/Caddyfile), never a page of the app's */}
          <a href="/play" className="nd-press mt-4 flex h-12 items-center justify-between rounded-[3px] bg-secondary px-3.5 text-row font-bold">
            Start one
            <ChevronRight className="size-5" aria-hidden />
          </a>
        </div>
      )}
      <PushedPage open={page.open && !!open} onClose={page.close} title={last ? teamsOf(last) : ""} back="Your parties" head={last && <Won n={last} />}>
        {last && <Rest n={last} onGone={page.close} />}
      </PushedPage>
    </div>
  );
}

function Row({ n, onOpen }: { n: KeptNight; onOpen: () => void }) {
  const y = youIn(n);
  const won = n.people[0];
  const how = y.place == null ? (n.people.every((p) => p.place == null) ? "All level" : "Watched") : y.place === 1 ? (tied(n) ? "Tied" : "You won") : ordinal(y.place);
  return (
    <button type="button" data-night={n.id} onClick={onOpen} className="nd-press relative isolate flex min-h-[84px] w-full items-center gap-3 overflow-hidden rounded-[3px] px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
      <Halves teams={n.teams.map(([name, color]) => ({ name, color }))} />
      <Face animal={won.animal} colour={won.colour} size={48} />
      <span className="min-w-0 flex-1 [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">
        <b className="type-caption gl-20 line-clamp-2 leading-none">{teamsOf(n)}</b>
        <span className="mt-1.5 block text-body-small font-semibold">
          {dayOf(n.started)}, {n.people.length} of you
        </span>
      </span>
      <b className="type-num flex-none text-num-lead leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{how}</b>
      <ChevronRight className="size-4 flex-none" aria-hidden />
    </button>
  );
}

/** Its people as the party's own parts have them: you as you, everybody else by where they are in the list. */
function useCast(n: Night) {
  const y = youIn(n);
  const me: Me = { name: y.name, animal: y.animal, colour: y.colour };
  const faces = new Map(n.people.map((p, i) => [`p${i}`, { animal: p.animal, colour: p.colour }]));
  const rows = n.people.map((p, i): NightRow => ({ who: p.you ? YOU : `p${i}`, name: p.name, you: !!p.you, bank: p.points, place: p.place, right: p.you ? n.right : 0, of: p.you ? n.of : 0 }));
  return { me, faces, rows };
}
const HOW = { final: "Final", early: "Ended early", off: "Called off", left: "As you left" };
function Won({ n }: { n: Night }) {
  const { me, faces, rows } = useCast(n);
  return (
    <MeContext value={me}>
      <FacesContext value={faces}>
        <div data-night-open={n.letters} className="dark text-white [&_[data-podium]]:pt-[calc(68px+env(safe-area-inset-top,0px))]">
          <Podium rows={rows} me={me} colour={n.people[0].colour} what={n.mode === "live" ? "the night" : "this one"} left={!isOver(n)} game={{ how: HOW[n.end], teams: [n.teams[0][0], n.teams[1][0]], score: n.score }} played={n.of > 0} room />
        </div>
      </FacesContext>
    </MeContext>
  );
}
function Rest({ n, onGone }: { n: KeptNight; onGone: () => void }) {
  const { me, faces, rows } = useCast(n);
  const [asking, setAsking] = useState(false);
  const takeOut = useTakeOut();
  const level = rows[0].place == null;
  return (
    <MeContext value={me}>
      <FacesContext value={faces}>
        <div className="px-4 pb-12 pt-6">
          <p className="type-body font-semibold" data-night-day>
            {dayOf(n.started)}
            {n.mode === "back" && `, ${dayOf(n.starts).replace(/^\w+, /, "")}’s game played back`}
          </p>
          {n.best && (
            <div className="text-white">
              <LongShot best={n.best} />
            </div>
          )}
          <h2 className="type-section mb-2 mt-8">Everyone</h2>
          <Table rows={rows} me={me} room notes={new Map(rows.filter((r) => r.place == null && !level).map((r) => [r.who, "watched"]))} />
          <Rows data="take-out" className="mt-8">
            <ValueRow leave data="take-out" icon={X} title="Take it out" onClick={() => setAsking(true)} />
            {asking && (
              <Under data="take-out">
                <Ask
                  data="take-out"
                  title="Take this night out?"
                  line="It’s gone for good."
                  keep="Keep it"
                  go="Take it out"
                  danger
                  onKeep={() => setAsking(false)}
                  action={async () => {
                    await takeOut(n.id);
                    toast("Taken out");
                    onGone();
                  }}
                />
              </Under>
            )}
          </Rows>
          <p className="type-small mt-4 text-muted-foreground">Only you see your parties, {ranked(n) ? "and nothing here counts in your couch’s games" : "and nothing here counts anywhere"}.</p>
        </div>
      </FacesContext>
    </MeContext>
  );
}
