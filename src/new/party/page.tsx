"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, X } from "lucide-react";
import type { Night } from "@/lib/party";
import { dayOf, PastRest, PastWon, teamsOf, youIn } from "@/play/past-night";
import { Halves, ordinal } from "@/play/parts";
import { Face } from "@/play/pet";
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

const tied = (n: Night) => ((y) => y.place != null && n.people.some((p) => !p.you && p.place === y.place))(youIn(n));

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
  const how = y.place == null ? (n.people.every((p) => p.place == null) ? "All level" : "Watched") : y.place === 1 && !tied(n) ? "You won" : `${tied(n) ? "Tied " : ""}${ordinal(y.place)}`;
  return (
    <button type="button" data-night={n.id} onClick={onOpen} className="nd-press relative isolate flex min-h-[84px] w-full items-center gap-3 overflow-hidden rounded-[3px] px-3 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">
      <Halves teams={n.teams.map(([name, color]) => ({ name, color }))} />
      <Face animal={won.animal} colour={won.colour} size={48} />
      <span className="min-w-0 flex-1 [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">
        <b className="type-caption gl-20 line-clamp-2 leading-none">{teamsOf(n)}</b>
        <span className="mt-1.5 block text-body-small font-semibold">
          {/* (The day of the week goes first where there's no room.) */}
          <span className="max-[359px]:hidden">{dayOf(n.started).split(", ")[0]}, </span>
          {dayOf(n.started).split(", ").slice(1).join(", ")}, {n.people.length} of you
        </span>
      </span>
      <b className="type-num flex-none text-num-lead leading-none [text-shadow:0_1px_6px_rgba(0,0,0,.5)]">{how}</b>
      <ChevronRight className="size-4 flex-none" aria-hidden />
    </button>
  );
}

function Won({ n }: { n: Night }) {
  return (
    <div data-night-open={n.letters} className="dark text-white [&_[data-podium]]:pt-[calc(68px+env(safe-area-inset-top,0px))]">
      <PastWon n={n} />
    </div>
  );
}
function Rest({ n, onGone }: { n: KeptNight; onGone: () => void }) {
  const [asking, setAsking] = useState(false);
  const takeOut = useTakeOut();
  return (
    <div className="px-4 pb-12 pt-6">
      <PastRest n={n} />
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
      <p className="type-small mt-4 text-muted-foreground">Only you see your parties, and nothing here counts in your couch’s games.</p>
    </div>
  );
}
