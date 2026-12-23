"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CircleHelp, GalleryHorizontalEnd, KeyRound, LogOut, MessagesSquare, Pencil, ShieldCheck, Sofa, Tv, UserPlus, Users } from "lucide-react";
import { logOutTo } from "@/lib/auth-client";
import { SHARE_DEFAULT } from "@/lib/sharing";
import { profileApi, useAfterHub, useAfterProfile, useCouchHub, useCurrentCouch, useHome, useProfile, type CouchHub } from "../data";
import { openCouchSheet } from "../couch/couch-sheets";
import { useDesk, type Inbox } from "../desk/data";
import { BackToAdminRow } from "../desk/view-as";
import { ordinal } from "../games";
import { useNav } from "../nav";
import { paths } from "../routes";
import { useMe } from "../session";
import { Avatar, PageHeader, useNow } from "../ui/bars";
import { usePushedPage } from "../ui/page";
import { toast } from "../ui/toast";
import { Ask } from "./controls";
import { usePhone } from "./notify";
import { BellMark, BoardMark, EyeMark, Rows, ToggleRow, Under, ValueRow } from "./rows";
import { ProfileSheet } from "./sheets";
import { AccountPage } from "./you-account";
import { HelpPage } from "./you-help";
import { NotifyPage, notifyValue } from "./you-notify";
import { RecordPage } from "./you-record";
import { SeesPage } from "./you-sees";
import { mineOf } from "./you-page";
import { ShowsPage } from "./you-shows";
import { WatchPage } from "./you-watch";

// Your page (/settings), behind your picture (docs/design-round/settings-one-door.md; before it, the picture opened your numbers in a
// sheet and a gear beside it opened Your settings, a page of the controls themselves). What anyone finds behind their picture in any
// app: who you are, what you've done, then short rows, each with how it's set now, and Sign out last, red. Everything about you and
// nothing about one show, game or couch, which have their own ⋯ (ui/options.tsx).
//
// Most rows open one page and nothing opens a second: `?page=notifications|privacy|yours|account|help|record`, so links keep working
// (`results`, `appearance` and `phones`, from before: this page, and Account). The two that hide things are switches here, the thing
// people most come to check; turning one off asks first, since nobody can unsee a score.

/** Links from before to where it is now. */
const MOVED: Record<string, string> = { phones: "account" };

export function YouScreen() {
  const me = useMe();
  const nav = useNav();
  const params = useSearchParams();
  const { data: home } = useHome();
  const { data: p } = useProfile();
  const couch = useCurrentCouch(home);
  const { data: hub } = useCouchHub(couch?.id ?? null);
  const after = useAfterProfile();
  const now = useNow(false);
  const [phone, setPhone] = usePhone();
  const [edit, setEdit] = useState(false);
  const [asking, setAsking] = useState<"results" | "scores" | "out" | null>(null);
  const page = {
    notify: usePushedPage("notifications"),
    sees: usePushedPage("privacy"),
    shows: usePushedPage("yours"),
    account: usePushedPage("account"),
    watch: usePushedPage("watch-along"),
    help: usePushedPage("help"),
    record: usePushedPage("record"),
  };
  const inbox = useDesk<Inbox>(me.isSuperAdmin ? "/inbox" : null).data?.items.length ?? 0;

  // An address from before this page: its place now, in the same entry.
  const asked = params.get("page");
  useEffect(() => {
    if (!asked || !MOVED[asked]) return;
    const url = new URL(window.location.href);
    url.searchParams.set("page", MOVED[asked]);
    window.history.replaceState(null, "", url);
  }, [asked]);

  const save = async (body: Parameters<typeof profileApi.save>[0], said: string, undo?: Parameters<typeof profileApi.save>[0]) => {
    try {
      await after(await profileApi.save(body));
      toast(said, undo ? { undo: async () => void (await after(await profileApi.save(undo))) } : {});
    } catch (e) {
      toast.quiet((e as Error).message);
    }
  };

  const solo = !!home && !home.couches.length;
  const couches = home?.couches ?? [];
  const name = home?.user.name ?? me.name;
  const hide = p?.hideScores ?? true;
  const held = p?.hideSportsScores ?? true;
  const shared = p?.sharing.on.where ?? SHARE_DEFAULT.where;
  const googleOnly = !!p && !p.account.password && p.account.google.linked;
  const quiet = !!p && notifyValue(p, phone, now) !== "On";

  return (
    <div className="pb-16" data-settings data-you>
      <PageHeader title="" back={{ label: "Home", parent: paths.home }} />

      {/* You: there from the first frame (the layout read your face with your session), so your picture grows into its place. */}
      <button type="button" data-me-card onClick={() => setEdit(true)} aria-label={`${name}: change your picture or name`} className="nd-press flex w-full items-center gap-4 px-4 pb-4 pt-3 text-left">
        <span className="relative flex-none">
          <span data-me-face className="block">
            <Avatar id={me.id} name={name} size={84} />
          </span>
          <span className="absolute -bottom-1.5 -right-1.5 grid size-8 place-items-center rounded-full bg-foreground text-background ring-[3px] ring-background" data-edit-profile aria-hidden>
            <Pencil className="size-4" />
          </span>
        </span>
        <h1 className="type-caption normal-case min-w-0 flex-1 text-headline leading-[.95] [overflow-wrap:anywhere]" data-me-name>
          {name}
        </h1>
      </button>

      <div className="flex flex-col gap-3.5 px-4">
        {!solo && <Did hub={hub} onOpen={() => page.record.show()} />}

        <Rows data="you">
          <ValueRow data="notifications" mark={<BellMark off={quiet} />} title="Notifications" value={!p || phone === "loading" ? "…" : notifyValue(p, phone, now)} onClick={() => page.notify.show()} />
          <ToggleRow
            data="hide-results"
            mark={<EyeMark shut={hide} />}
            title="Hide episode results"
            on={hide}
            disabled={!p}
            onChange={(on) => {
              if (!on) return setAsking("results");
              void save({ hideScores: true }, "Results wait until you've watched", { hideScores: false });
            }}
          />
          {asking === "results" && hide && (
            <Under data="results">
              <Ask
                data="hide-warn"
                title="Show results before you've watched?"
                keep="Keep them hidden"
                go="Show them"
                onKeep={() => setAsking(null)}
                onGo={() => {
                  setAsking(null);
                  void save({ hideScores: false }, "Results show straight away", { hideScores: true });
                }}
              />
            </Under>
          )}
          {/* There whatever you follow: someone looking for it finds it (the cold walk: "the word sports isn't in settings"). */}
          <ToggleRow
            data="hide-scores"
            mark={<BoardMark covered={held} />}
            title="Hide sports scores"
            on={held}
            disabled={!p}
            onChange={(on) => {
              if (!on) return setAsking("scores");
              void save({ hideSportsScores: true }, "Scores wait until you've watched", { hideSportsScores: false });
            }}
          />
          {asking === "scores" && held && (
            <Under data="scores">
              <Ask
                data="sports-warn"
                title="Show scores of games you haven't watched?"
                keep="Keep them hidden"
                go="Show them"
                onKeep={() => setAsking(null)}
                onGo={() => {
                  setAsking(null);
                  void save({ hideSportsScores: false }, "Scores show straight away", { hideSportsScores: true });
                }}
              />
            </Under>
          )}
          {!solo && <ValueRow data="sees" icon={Users} title="Who sees what I watch" value={!p ? "…" : shared ? (couches.length > 1 ? "Your couches" : "Your couch") : "Nobody"} onClick={() => page.sees.show()} />}
        </Rows>

        <Rows data="yours">
          {solo ? (
            <ValueRow data="couch" icon={Sofa} title="Start or join a couch" onClick={() => openCouchSheet({ kind: "switch" })} />
          ) : (
            <>
              {/* One couch is Your couch; on more, each by its name, opening its own sheet whichever Home shows. */}
              {couches.length > 1 ? (
                couches.map((c) => <ValueRow key={c.id} data={`couch-${c.id}`} icon={Sofa} title={c.name} value={`${c.members.length} ${c.members.length === 1 ? "person" : "people"}`} onClick={() => openCouchSheet({ kind: "details", couchId: c.id })} />)
              ) : (
                <ValueRow data="couch" icon={Sofa} title="Your couch" value={couch?.name ?? "…"} onClick={() => couch && openCouchSheet({ kind: "details", couchId: couch.id })} />
              )}
              <ValueRow data="invite" icon={UserPlus} title="Invite a friend" onClick={() => couch && openCouchSheet({ kind: "invite", couchId: couch.id })} />
            </>
          )}
          <ValueRow data="shows" icon={Tv} title="Your shows" value={home ? String(mineOf(home).length) : "…"} onClick={() => page.shows.show()} />
        </Rows>

        <Rows data="app">
          <NewHub />
          <ValueRow data="account" icon={KeyRound} title="Account" value={p ? (p.account.username ?? "Google") : "…"} onClick={() => page.account.show()} />
          <ValueRow data="watch" icon={MessagesSquare} title="Watch along" onClick={() => page.watch.show()} />
          <ValueRow data="help" icon={CircleHelp} title="Help" onClick={() => page.help.show()} />
          {me.isSuperAdmin && <ValueRow data="desk" icon={ShieldCheck} title="Site admin" value={inbox ? `${inbox} to do` : null} href={paths.desk()} />}
        </Rows>
        {me.viewingAs && <BackToAdminRow as={me.viewingAs} />}

        {/* Last, on its own, red; it asks, since getting back in needs the password people forget (and this phone goes quiet: BACKLOG 237). */}
        <Rows data="out">
          <ValueRow leave data="sign-out" icon={LogOut} title={<span data-sign-out>Sign out</span>} onClick={() => setAsking("out")} />
          {asking === "out" && (
            <Under data="out">
              <Ask
                data="sign-out"
                title="Sign out of this phone?"
                line={googleOnly ? "You'll sign back in with Google." : "You'll need your name and password to get back in."}
                keep="Stay signed in"
                go="Sign out"
                danger
                onKeep={() => setAsking(null)}
                onGo={() => logOutTo(paths.welcome)}
              />
            </Under>
          )}
        </Rows>
      </div>

      <NotifyPage page={page.notify} p={p} home={home} save={save} solo={solo} phone={phone} setPhone={setPhone} />
      {!solo && <SeesPage page={page.sees} p={p} home={home} me={me.id} save={save} />}
      <ShowsPage page={page.shows} home={home} p={p} />
      <AccountPage page={page.account} p={p} onEdit={() => setEdit(true)} />
      <WatchPage page={page.watch} p={p} save={save} />
      <HelpPage page={page.help} onTour={() => nav.back(paths.home)} />
      {home && <RecordPage page={page.record} hub={hub} me={me.id} />}

      <ProfileSheet open={edit} onOpenChange={setEdit} />
    </div>
  );
}

/** What you've done: three numbers in the score's italics on one plate, which opens the whole record. */
function Did({ hub, onOpen }: { hub: CouchHub | undefined; onOpen: () => void }) {
  if (!hub) return <div aria-busy className="h-[74px] animate-pulse rounded-[6px] bg-card motion-reduce:animate-none" />;
  const y = hub.you;
  // Wins and finishes are the games'; points are for joining in, so they come last and never read as a rank (the cold walk).
  // Nothing finished yet: how the best of the games you're in stands.
  const now = hub.games.filter((g) => !g.ended && g.rank).sort((a, b) => Number(a.rank!.replace("T", "")) - Number(b.rank!.replace("T", "")))[0]?.rank ?? null;
  const cells: [string, string][] = [
    [String(y.titles), y.titles === 1 ? "Win" : "Wins"],
    y.bestFinish || !now ? [y.bestFinish ? ordinal(Number(y.bestFinish.rank)) : "–", "Best finish"] : [now.startsWith("T") ? now : ordinal(Number(now)), "Right now"],
    [String(y.points), "Couch points"],
  ];
  return (
    <button type="button" data-your-record onClick={onOpen} className="nd-press flex w-full items-stretch rounded-[6px] bg-card text-left" aria-label={`Your record: ${cells.map(([n, l]) => `${n} ${l.toLowerCase()}`).join(", ")}`}>
      <span className="grid min-w-0 flex-1 grid-cols-3">
        {cells.map(([n, label], i) => (
          <span key={label} className={`min-w-0 px-3 py-3 ${i ? "border-l border-border" : ""}`}>
            <b className="type-num block text-num-lead italic leading-none">{n}</b>
            <small className="mt-1.5 block truncate text-detail text-muted-foreground">{label}</small>
          </span>
        ))}
      </span>
      <span className="flex items-center pr-3 text-muted-foreground" aria-hidden>
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </span>
    </button>
  );
}

/** Channels, the new hub (docs/PLAN-hub.md), by the name it was offered under: each person's own switch while it's being lived with, in the
 *  first view for as long as it's here; it goes with today's Home. */
function NewHub() {
  const home = useHome().data;
  const me = useMe();
  const on = (home ? home.user.hub : me.hub) === "channels";
  const afterHub = useAfterHub();
  const pick = async (next: boolean, undo = true) => {
    const to = next ? ("channels" as const) : null;
    afterHub(to);
    try {
      await profileApi.save({ hub: to });
      // Again, once it's saved: a home read that was on its way when it was tapped has come back since with the one before.
      afterHub(to, true);
      toast(next ? "Home shows one show at a time" : "Home is back as it was", undo ? { undo: () => pick(!next, false) } : {});
    } catch (e) {
      afterHub(next ? null : "channels");
      toast.quiet((e as Error).message);
    }
  };
  return <ToggleRow data="hub" icon={GalleryHorizontalEnd} title="The new hub" line="Switch back any time" on={on} disabled={!home} onChange={(next) => void pick(next)} />;
}
