"use client";

import { ChevronRight, Grid3x3, KeyRound, Medal, Settings, Star, Zap } from "lucide-react";
import { couchLine, FaceStack, openCouchSheet } from "../couch/couch-sheets";
import type { Couch, CouchHub } from "../data";
import { useDesk, type Inbox } from "../desk/data";
import { ordinal } from "../games";
import { NavLink } from "../nav";
import { paths } from "../routes";
import { useMe } from "../session";
import { BackToAdminRow } from "../desk/view-as";
import { usePushedPage } from "../ui/page";
import { Row } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { Sheet } from "../ui/sheet";

// Your profile, from the hub's avatar (the mock's index.html profileSheet): your couch at the top (moved off the hub
// on 2026-10-23; it opens the couch switcher, step 9: couch-sheets.tsx), your numbers on this couch (step 8: titles, your Couch
// points and place (since 2026-10-31; this year's once the couch has a year before it), seasons played, your best show,
// predictions called, your best finish; couch-hub.ts, as far as you've seen),
// Site admin for site admins (the desk, step 6b part 2, with what needs them), then a quiet Your settings row (the hub's gear is
// its door since settings Round 1; this stays for anyone who learned the way in here). Take the tour moved to Your settings' Help
// (C13: one place). (Step 12 part 1's Agree with the couch and taste twin went with Rate
// it's stars on 2026-11-01.) (A site admin's test couch switches went 2026-10-31 with the test couch, the user's call.)

/** Your numbers on the couch, or a line saying they fill in as it plays. Each row opens where it's compared (the drill pass,
 *  2026-11-17): your place, the Power rankings; your best finish, that game; your calls, By the numbers (who called it most). A
 *  page can't open over this sheet, so the sheet closes in the same tap and back lands on Home. */
function YourNumbers({ hub, close }: { hub: CouchHub | undefined; close: () => void }) {
  const rankings = usePushedPage("rankings");
  const numbers = usePushedPage("numbers");
  if (!hub) return <div aria-busy className="h-[180px] animate-pulse rounded-[4px] bg-card" />;
  const y = hub.you;
  const stats: [string, string][] = [
    [String(y.titles), y.titles === 1 ? "Title" : "Titles"],
    [String(y.points), "Couch points"],
    [String(y.seasons), y.seasons === 1 ? "Season played" : "Seasons played"],
  ];
  return (
    <div data-your-numbers>
      <div className="grid grid-cols-3 gap-2">
        {stats.map(([n, label]) => (
          <div key={label} className="rounded-[3px] bg-secondary px-2.5 py-2">
            <b className="type-num block text-num-lead">{n}</b>
            <small className="block text-xs leading-snug text-muted-foreground">{label}</small>
          </div>
        ))}
      </div>
      {y.bestShow ? (
        <>
          <p className="type-label mb-2 mt-4 text-muted-foreground">Your best show</p>
          <NavLink href={paths.show(y.bestShow.seasonId)} channel data-art-scope className="relative block h-24 overflow-hidden rounded-[4px]">
            <ShowArt seasonId={y.bestShow.seasonId} artUrl={y.bestShow.artUrl} name={y.bestShow.name} className="size-full" />
            <b className="type-caption absolute bottom-2 left-3 text-[28px] text-white [text-shadow:0_2px_12px_rgba(0,0,0,.6)]">{y.bestShow.name}</b>
          </NavLink>
        </>
      ) : (
        <p className="mt-3 text-detail leading-snug text-muted-foreground">Your numbers fill in as the couch plays: every game you play counts, as far as you&apos;ve seen.</p>
      )}
      <div className="mt-2 flex flex-col">
        {y.place && (
          <span data-your-place className="contents">
            <Row
              icon={Star}
              title={`${y.place.startsWith("T") ? `Tied ${ordinal(Number(y.place.slice(1)))}` : ordinal(Number(y.place))} on the couch${y.thisYear ? " this year" : ""}`}
              detail={`${y.points} Couch points`}
              onClick={() => {
                close();
                rankings.show();
              }}
            />
          </span>
        )}
        {y.bestFinish && (
          <span data-your-finish className="contents">
            <Row icon={Medal} title={`Best finish: ${ordinal(Number(y.bestFinish.rank))}`} detail={`${y.bestFinish.name || y.bestFinish.gameName} · ${y.bestFinish.label}`} href={paths.gamePage(y.bestFinish.seasonId, y.bestFinish.leagueId)} />
          </span>
        )}
        {(y.bingos ?? 0) > 0 && (
          <span data-your-bingos={y.bingos} className="contents">
            <Row icon={Grid3x3} title={`Bingo: ${y.bingos} ${y.bingos === 1 ? "line" : "lines"} called`} detail="On every show's card, from the watch along" />
          </span>
        )}
        {y.called > 0 && (
          <span data-your-called className="contents">
            <Row
              icon={Zap}
              title={`Called it: ${y.called} ${y.called === 1 ? "prediction" : "predictions"} right`}
              detail="In every game on the couch, as far as you've seen"
              onClick={() => {
                close();
                numbers.show();
              }}
            />
          </span>
        )}
      </div>
    </div>
  );
}

export function ProfileSheet({ open, onOpenChange, me, couch, hub }: { open: boolean; onOpenChange: (open: boolean) => void; me: { name: string }; couch: Couch | null; hub: CouchHub | undefined }) {
  const { isSuperAdmin: admin, viewingAs } = useMe();
  const inbox = useDesk<Inbox>(admin && open ? "/inbox" : null);
  const needs = inbox.data?.items.length ?? 0;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={me.name} subtitle={couch?.name}>
      {couch && (
        <button
          type="button"
          data-couch-line
          onClick={() => {
            onOpenChange(false);
            openCouchSheet({ kind: "switch" });
          }}
          className="nd-press mb-3.5 flex min-h-12 w-full items-center gap-2.5 rounded-[3px] bg-secondary py-2 pl-2 pr-3 text-left"
        >
          <FaceStack people={couch.members} size={24} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-row font-semibold">{couch.name}</b>
            <small className="block truncate text-detail text-muted-foreground">{couchLine(couch)}</small>
          </span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
      {!couch && (
        <button
          type="button"
          data-couch-line
          onClick={() => {
            onOpenChange(false);
            openCouchSheet({ kind: "switch" });
          }}
          className="nd-press mb-3.5 flex min-h-12 w-full items-center gap-2.5 rounded-[3px] bg-secondary px-3 py-2 text-left"
        >
          <span className="min-w-0 flex-1">
            <b className="block text-row font-semibold">No couch yet</b>
            <small className="block text-detail text-muted-foreground">Start one for your people, or join one with a code</small>
          </span>
          <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
        </button>
      )}
      {couch && <YourNumbers hub={hub} close={() => onOpenChange(false)} />}
      {admin && (
        <NavLink href={paths.desk()} data-admin-row className="nd-press mt-3.5 flex min-h-[60px] items-center gap-3 rounded-[3px] bg-card px-3">
          <span className="grid size-9 flex-none place-items-center rounded-[3px] bg-foreground text-background">
            <KeyRound className="size-[18px]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-row">Site admin</b>
            <small className="block text-detail text-muted-foreground">{inbox.data ? (needs ? `${needs} need${needs === 1 ? "s" : ""} you` : "Nothing needs you") : "To do, search and the site's settings"}</small>
          </span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </NavLink>
      )}
      {viewingAs && <BackToAdminRow as={viewingAs} />}
      <div className="mt-3.5 flex flex-col">
        <Row icon={Settings} title="Your settings" detail="Notifications, spoilers, your couch, your account" href={paths.settings} />
      </div>
    </Sheet>
  );
}
