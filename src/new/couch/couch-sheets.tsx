"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChartColumn, Check, ChevronRight, Copy, Crown, KeyRound, LogOut, Medal, PenLine, Plus, RefreshCw, Repeat, Share2, Trophy, UserPlus } from "lucide-react";
import { couches, setCouch, useAfterCouch, useCouchTeams, useCouchHub, useCurrentCouch, useHome, useInviteCode, useLeagueNames, type LeaveCouch } from "../data";
import { useMe } from "../session";
import { useNav } from "../nav";
import { paths } from "../routes";
import { Avatar } from "../ui/bars";
import { HoldSheet } from "../ui/guards";
import { Btn, Row } from "../ui/parts";
import { Sheet } from "../ui/sheet";
import { toast } from "../ui/toast";
import { Ask } from "../settings/controls";
import { CouchChatRow } from "../settings/couch-chat";
import { Rows, Under, ValueRow } from "../settings/rows";
import { Tile, Tiles } from "../ui/options";
import { PersonSheet, TeamsFollowed } from "./person-sheet";
import { couchLine, followedHere, playedRows } from "./where";
import { WhereSheet } from "./where-sheet";

// Couches (docs/PLAN-new-design.md step 9; the mock's round2.js couchSwitch and newCouchSheet, index.html couchSheet and
// joinSheet): the switcher (the hub shows one couch at a time; your profile's couch line opens it), a couch's details
// (who's on it, your invite code, what you play together, leaving it), starting one, joining one with a code, and inviting
// people (Get the couch going, a show's ⋯ menu, Backstage's Members). Any screen opens them with openCouchSheet; the
// signed-in layout mounts the one host (CouchSheets). Step 15 part 1: whoever runs a couch (its owner) renames it and hands
// it on, and anyone on it gets a new code (their old one stops working).

export type CouchSheet =
  | { kind: "switch" }
  | { kind: "details"; couchId: string }
  | { kind: "invite"; couchId: string; show?: string }
  | { kind: "new" }
  | { kind: "join" }
  | { kind: "leave"; couchId: string }
  | { kind: "rename"; couchId: string }
  | { kind: "handOn"; couchId: string }
  /** Someone on the couch: what they watch and how far they are (person-sheet.tsx). `back`: the sheet it was opened from. */
  | { kind: "person"; couchId: string; userId: string; back?: { kind: "details"; couchId: string } | { kind: "where"; couchId: string; seasonId: string } }
  /** Who's seen what on a show (where-sheet.tsx): Tonight's line about the couch opens it, with the page's own way to a reveal. */
  | { kind: "where"; couchId: string; seasonId: string; openReveal?: (n: number, o?: { through?: number }) => void };

// The open sheet, and how many times each kind has opened: a sheet is keyed by its count, so each opening starts fresh
// (and a closing one keeps its key until it's gone).
type Store = { sheet: CouchSheet | null; opened: Partial<Record<CouchSheet["kind"], number>> };
let store: Store = { sheet: null, opened: {} };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const SERVER: Store = { sheet: null, opened: {} };

/** Open one of the couch sheets (closing whichever is open). */
export function openCouchSheet(sheet: CouchSheet) {
  store = { ...store, sheet: null };
  emit();
  // One frame later, so a sheet closing and the next opening are two moves, not one swap.
  setTimeout(() => {
    store = { sheet, opened: { ...store.opened, [sheet.kind]: (store.opened[sheet.kind] ?? 0) + 1 } };
    emit();
  }, 30);
}

export function closeCouchSheet() {
  store = { ...store, sheet: null };
  emit();
}

function useCouchSheet(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => store,
    () => SERVER
  );
}

/** Up to three faces, overlapping. */
export function FaceStack({ people, size = 26 }: { people: { userId: string; name: string }[]; size?: number }) {
  return (
    <span className="flex flex-none">
      {people.slice(0, 3).map((m, i) => (
        <span key={m.userId} className={`rounded-[3px] shadow-[0_0_0_2px_var(--card)] ${i ? "-ml-1.5" : ""}`}>
          <Avatar id={m.userId} name={m.name} size={size} />
        </span>
      ))}
    </span>
  );
}

/** The one host for the couch sheets (mounted once, by the signed-in layout). */
export function CouchSheets() {
  const { sheet, opened } = useCouchSheet();
  const close = (o: boolean) => !o && closeCouchSheet();
  return (
    <>
      <SwitchSheet open={sheet?.kind === "switch"} onOpenChange={close} />
      <DetailsSheet couchId={sheet?.kind === "details" ? sheet.couchId : null} onOpenChange={close} />
      <InviteSheet couchId={sheet?.kind === "invite" ? sheet.couchId : null} show={sheet?.kind === "invite" ? sheet.show : undefined} onOpenChange={close} />
      <NewCouchSheet key={`new-${opened.new ?? 0}`} open={sheet?.kind === "new"} onOpenChange={close} />
      <JoinCouchSheet key={`join-${opened.join ?? 0}`} open={sheet?.kind === "join"} onOpenChange={close} />
      <LeaveCouchSheet key={`leave-${opened.leave ?? 0}`} couchId={sheet?.kind === "leave" ? sheet.couchId : null} onOpenChange={close} />
      <RenameCouchSheet key={`rename-${opened.rename ?? 0}`} couchId={sheet?.kind === "rename" ? sheet.couchId : null} onOpenChange={close} />
      <HandOnSheet key={`handOn-${opened.handOn ?? 0}`} couchId={sheet?.kind === "handOn" ? sheet.couchId : null} onOpenChange={close} />
      <PersonSheet
        couchId={sheet?.kind === "person" ? sheet.couchId : null}
        userId={sheet?.kind === "person" ? sheet.userId : null}
        back={
          sheet?.kind === "person" && sheet.back
            ? { label: sheet.back.kind === "details" ? "Back to the couch" : "Back to who’s seen what", onClick: () => sheet.back && openCouchSheet(sheet.back) }
            : undefined
        }
        onOpenChange={close}
      />
      <WhereSheet couchId={sheet?.kind === "where" ? sheet.couchId : null} seasonId={sheet?.kind === "where" ? sheet.seasonId : null} openReveal={sheet?.kind === "where" ? sheet.openReveal : undefined} onOpenChange={close} />
    </>
  );
}

// ---------- the switcher ----------

function SwitchSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  const couch = useCurrentCouch(home);
  const nav = useNav();
  const list = home?.couches ?? [];
  const names = useLeagueNames(open ? [...new Set(list.flatMap((c) => c.seasons.flatMap((s) => s.league ?? [])))] : []);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Your couches" subtitle={list.length > 1 ? "Home shows one at a time, on every phone of yours" : undefined}>
      {/* The couch shown first, as a card with its settings (settings Round 2); the others switch with a tap; start and join last. */}
      <div className="flex flex-col" data-couch-switcher>
        {couch && (
          <div data-couch={couch.name} aria-current className="rounded-[6px] bg-secondary p-3">
            {/* The whole card opens it (the cold walk tapped the card, and only the button under it answered). */}
            <button type="button" data-couch-settings onClick={() => openCouchSheet({ kind: "details", couchId: couch.id })} className="nd-press flex w-full items-center gap-3 text-left">
              <FaceStack people={couch.members} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">{couch.name}</b>
                <small className="block truncate text-detail text-muted-foreground">
                  {couch.members.length} {couch.members.length === 1 ? "person" : "people"}
                  {couch.yourRole === "owner" ? " · you own it" : ""}
                </small>
              </span>
              {list.length > 1 && <Check className="size-5 flex-none" aria-label="On Home now" />}
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </button>
            <Btn wide className="mt-3 h-11" data-couch-invite onClick={() => openCouchSheet({ kind: "invite", couchId: couch.id })}>
              <UserPlus className="size-5" aria-hidden />
              Invite a friend
            </Btn>
          </div>
        )}
        {list.length > 1 && <p className="type-label mb-0.5 mt-4 text-muted-foreground">Switch Home to</p>}
        {list
          .filter((c) => c.id !== couch?.id)
          .map((c) => (
            <button
              key={c.id}
              type="button"
              data-couch={c.name}
              onClick={() => {
                closeCouchSheet();
                setCouch(c.id);
                toast(`Switched to ${c.name}`);
                nav.push(paths.home);
              }}
              className="nd-press flex min-h-[64px] items-center gap-3 border-b border-border px-1 text-left"
            >
              <FaceStack people={c.members} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-row font-semibold">{c.name}</b>
                <small className="block truncate text-detail text-muted-foreground">{couchLine(c, names)}</small>
              </span>
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </button>
          ))}
      </div>
      <div className="mt-2 flex flex-col">
        <Row icon={KeyRound} title="Join a couch" detail="Got a code from a friend? Pull up a seat" onClick={() => openCouchSheet({ kind: "join" })} />
      </div>
      <Btn wide className="mt-3" data-new-couch onClick={() => openCouchSheet({ kind: "new" })}>
        <Plus className="size-5" aria-hidden />
        Start a new couch
      </Btn>
    </Sheet>
  );
}

// ---------- your invite code ----------

const linkOf = (code: string) => (typeof window === "undefined" ? `/join/${code}` : `${window.location.origin}/join/${code}`);

/** Sends a couch's link: the phone's share sheet, else the link copied, and said. */
export async function sendInvite(code: string, couchName: string) {
  const url = linkOf(code);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: couchName, text: `Pull up a seat on ${couchName}: ${url}`, url });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Link copied. Paste it to your friends");
  } catch {
    toast.quiet(`Couldn't copy. The code is ${code}`);
  }
}

/** Send the link first (the phone's share sheet, else the link copied), then the code to read out, with Copy: the code led, and someone
 *  told to invite a friend thought they had to do something with the letters (the cold walk). */
export function InviteCode({ code, couchName }: { code: string | null; couchName: string }) {
  const copy = async (text: string, said: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(said);
    } catch {
      toast.quiet(`Couldn't copy. The code is ${code}`);
    }
  };
  return (
    <>
      <Btn
        tone="ink"
        wide
        data-share-invite
        disabled={!code}
        onClick={async () => {
          if (!code) return;
          await sendInvite(code, couchName);
        }}
      >
        <Share2 className="size-5" aria-hidden />
        Send the link
      </Btn>
      <p className="mb-1.5 mt-4 text-detail font-semibold text-muted-foreground">Or tell them the code</p>
      <div data-invite-code={code ?? ""} className="flex h-14 items-center justify-between rounded-[3px] bg-secondary pl-4 pr-1.5">
        {code ? <b className="type-num text-num-lead tracking-[0.14em]">{code}</b> : <span aria-busy className="h-7 w-32 animate-pulse rounded-[3px] bg-muted-foreground/20" />}
        <button type="button" disabled={!code} onClick={() => code && copy(code, "Invite code copied")} className="nd-press flex h-11 items-center gap-1.5 rounded-[3px] px-3 text-body-small font-semibold">
          <Copy className="size-4" aria-hidden />
          Copy
        </button>
      </div>
    </>
  );
}

function InviteSheet({ couchId, show, onOpenChange }: { couchId: string | null; show?: string; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  const couch = home?.couches.find((c) => c.id === couchId) ?? null;
  const code = useInviteCode(couchId, !!couchId).data?.code ?? null;
  return (
    <Sheet
      open={!!couchId}
      onOpenChange={onOpenChange}
      title={show ? `Invite to ${show}` : `Invite to ${couch?.name ?? "the couch"}`}
      subtitle={show ? `They join ${couch?.name ?? "the couch"} too` : "Anyone with the code joins the couch"}
    >
      <InviteCode code={code} couchName={couch?.name ?? "the couch"} />
      <p className="mt-3 text-detail leading-snug text-muted-foreground">
        {couch ? `${couch.members.length} on the couch so far. ` : ""}Each game decides who can play: open to everyone on the couch, or ask first.
      </p>
    </Sheet>
  );
}

// ---------- a couch's details ----------

function DetailsSheet({ couchId, onOpenChange }: { couchId: string | null; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  const couch = home?.couches.find((c) => c.id === couchId) ?? null;
  const code = useInviteCode(couchId, !!couchId).data?.code ?? null;
  // What they play (couch/where.ts): a row a show, then one a league with the teams somebody here follows, as a person's sheet has it.
  const plays = couch ? playedRows(couch) : [];
  const leagues = plays.flatMap((r) => r.league ?? []);
  const names = useLeagueNames(leagues);
  const follows = useCouchTeams(leagues.length ? couchId : null).data;
  const teams = home && couch && follows ? followedHere(home, couch, follows) : [];
  // The first show they had together, one of the rows below. Not said when a sport goes back further: a team's season is no way to say since when.
  const first = couch?.seasons.at(-1);
  const since = first && !first.league ? first.label : null;
  // Who joins in, the trophy shelf and By the numbers (docs/design-round/home-below.md, look-couch-spec.md): the couch's, so they're here, by the names their
  // pages have. The pages are Home's, and Home shows one couch.
  const here = useCurrentCouch(home)?.id === couchId;
  const hub = useCouchHub(here ? couchId : null).data;
  const top = (hub?.rankings?.all.length ?? 0) > 1 ? (hub?.rankings?.year ?? hub?.rankings?.all)?.[0] : null;
  // Whoever's won the most: somebody else, or you alone.
  const won = hub?.trophies?.leader ?? (hub?.trophies?.titles && home ? { who: { userId: home.user.id, name: "You" }, titles: hub.trophies.titles } : null);
  const nav = useNav();
  const openPage = (page: "rankings" | "trophies" | "numbers") => {
    closeCouchSheet();
    nav.push(`${paths.home}?page=${page}`);
  };
  const qc = useQueryClient();
  const [renewing, setRenewing] = useState<"ask" | "busy" | null>(null);
  const renew = async () => {
    if (!couch) return;
    setRenewing("busy");
    try {
      const made = await couches.newCode(couch.id);
      qc.setQueryData(["new-design", "couch", couch.id, "invite"], made);
      toast(`New code: ${made.code}. Your old one stopped working`);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setRenewing(null);
    }
  };
  return (
    <Sheet
      open={!!couchId && !!couch}
      onOpenChange={onOpenChange}
      title={couch?.name ?? "Couch"}
      subtitle={couch ? `${couch.members.length} on the couch${since ? ` · since ${since}` : ""}` : undefined}
    >
      {couch && (
        <div data-couch-details={couch.name}>
          {/* Its people first, each opening what they watch and how far they are (person-sheet.tsx), with a way back here. */}
          <div className="mb-3.5 grid grid-cols-4 gap-x-2 gap-y-3">
            {couch.members.map((m) => (
              <button
                key={m.userId}
                type="button"
                onClick={() => openCouchSheet({ kind: "person", couchId: couch.id, userId: m.userId, back: { kind: "details", couchId: couch.id } })}
                aria-label={`${m.name}: what they watch and how far they are`}
                className="nd-press flex min-w-0 flex-col items-center gap-1 text-center"
                data-member={m.name}
              >
                <Avatar id={m.userId} name={m.name} size={52} />
                <span className="w-full truncate text-detail">{m.name}</span>
                {m.role === "owner" && <small className="-mt-1 text-badge text-muted-foreground">Runs it</small>}
              </button>
            ))}
          </div>
          {/* What you'd do with it, then how it's set (docs/design-round/settings-one-door.md): the same sheet a show's ⋯ opens. */}
          <Tiles>
            <Tile data="invite" icon={UserPlus} label="Invite" onClick={() => openCouchSheet({ kind: "invite", couchId: couch.id })} />
            {couch.yourRole === "owner" && <Tile data="rename" icon={PenLine} label="Rename" onClick={() => openCouchSheet({ kind: "rename", couchId: couch.id })} />}
            <Tile data="switch" icon={(home?.couches.length ?? 1) > 1 ? Repeat : Plus} label={(home?.couches.length ?? 1) > 1 ? "Switch couch" : "Another couch"} onClick={() => openCouchSheet({ kind: "switch" })} />
          </Tiles>
          <Rows flat data="couch">
            <CouchChatRow couchId={couch.id} couchName={couch.name} />
            {couch.yourRole === "owner" && couch.members.length > 1 && <ValueRow data="owner" icon={Crown} title="Who runs it" value="You" onClick={() => openCouchSheet({ kind: "handOn", couchId: couch.id })} />}
            <ValueRow
              data="code"
              icon={RefreshCw}
              title={renewing === "busy" ? "Making one…" : "New invite code"}
              value={code}
              busy={!code || renewing === "busy"}
              onClick={() => setRenewing(renewing === "ask" ? null : "ask")}
            />
            {renewing === "ask" && (
              <Under data="new-code">
                <Ask data="new-code" title={`Stop ${code} working?`} line="Anyone you sent it to needs the new one." keep="Keep it" go="New code" onKeep={() => setRenewing(null)} onGo={() => void renew()} />
              </Under>
            )}
          </Rows>
          {/* What it's done together, once there's something: each opens its page over Home, which shows this couch. */}
          {here && (hub?.rankings || hub?.trophies) && (
            <Rows flat data="couch-pages" className="mt-3">
              {hub.rankings && <ValueRow data="points" icon={Medal} title="Who joins in" value={top?.total ? `${top.userId === home?.user.id ? "You" : top.name}, the most` : null} onClick={() => openPage("rankings")} />}
              {hub.trophies && <ValueRow data="trophies" icon={Trophy} title="Trophy shelf" value={won ? `${won.who.userId === home?.user.id ? "You’ve" : `${won.who.name} has`} won ${won.titles}` : null} onClick={() => openPage("trophies")} />}
              <ValueRow data="numbers" icon={ChartColumn} title="By the numbers" onClick={() => openPage("numbers")} />
            </Rows>
          )}
          {plays.length > 0 && (
            <>
              <p className="mb-2 mt-5 text-detail font-semibold text-muted-foreground">What you play together</p>
              <ol data-couch-plays className="relative ml-2 border-l-2 border-border pl-5">
                {plays.map((r) => {
                  const theirs = r.league ? teams.filter((t) => t.league === r.league) : [];
                  return (
                    <li key={r.id} data-couch-league={r.league ?? undefined} className="relative pb-3.5 last:pb-1">
                      <i className={`absolute -left-[29px] top-1 size-4 rounded-full border-2 ${r.over ? "border-input bg-card" : "border-foreground bg-foreground"}`} aria-hidden />
                      <b className="type-head block">{r.league ? (names[r.league] ?? "\u00a0") : r.name}</b>
                      {theirs.length > 0 && <TeamsFollowed teams={theirs} />}
                      <small className={`block text-detail text-muted-foreground ${theirs.length ? "mt-1" : ""}`}>{r.line}</small>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          <Rows flat data="leave" className="mt-3">
            <ValueRow leave data="leave-couch" icon={LogOut} title="Leave this couch" onClick={() => openCouchSheet({ kind: "leave", couchId: couch.id })} />
          </Rows>
        </div>
      )}
    </Sheet>
  );
}

// ---------- start one ----------

/** Start a couch: its name, then its code to send (also first run's last step). */
export function NewCouchSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ id: string; name: string; code: string } | null>(null);
  const after = useAfterCouch();
  const nav = useNav();
  const done = () => {
    closeCouchSheet();
    nav.push(paths.home);
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => (!o && made ? done() : onOpenChange(o))}
      title={made ? `${made.name} is ready` : "Start a couch"}
      subtitle={made ? "Send the code to your people" : "Your group, for every show you play together"}
    >
      {made ? (
        <div data-couch-made={made.name}>
          <InviteCode code={made.code} couchName={made.name} />
          <p className="mt-3 text-detail leading-snug text-muted-foreground">Anyone with the code joins the couch. Each game decides who can play: open to everyone, or ask first.</p>
          <Btn tone="ink" wide className="mt-4" onClick={done}>
            Go to {made.name}
          </Btn>
        </div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !name.trim()) return;
            setBusy(true);
            try {
              const c = await couches.start(name);
              setCouch(c.id);
              await after();
              setMade(c);
            } catch (err) {
              toast.quiet((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-body-small font-semibold">Name it</span>
            <input
              data-couch-name
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              placeholder="Couch Council"
              autoComplete="off"
              className="h-[52px] w-full rounded-[3px] bg-background px-3.5 text-body outline-1 -outline-offset-1 outline-input focus:outline-2 focus:outline-foreground"
            />
          </label>
          <p className="mt-3 text-detail leading-snug text-muted-foreground">You get a code to send. Anyone with it joins the couch; each game decides who can play.</p>
          <Btn type="submit" tone="must" wide className="mt-4" disabled={busy || !name.trim()}>
            {busy ? "Starting…" : "Start the couch"}
          </Btn>
        </form>
      )}
    </Sheet>
  );
}

// ---------- join one with a code ----------

const CODE_LEN = 6;

/** Join a couch with a code, then its invite page (also first run's last step, where a code can let a waiting account in). */
export function JoinCouchSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [chars, setChars] = useState<string[]>(Array(CODE_LEN).fill(""));
  const [state, setState] = useState<{ ok?: boolean; line: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const after = useAfterCouch();
  const nav = useNav();
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputs.current[0]?.focus(), 350);
    return () => clearTimeout(t);
  }, [open]);
  const code = chars.join("");
  const fill = (from: number, text: string) => {
    const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return;
    const next = [...chars];
    for (let i = 0; i < clean.length && from + i < CODE_LEN; i++) next[from + i] = clean[i];
    setChars(next);
    setState(null);
    inputs.current[Math.min(from + clean.length, CODE_LEN - 1)]?.focus();
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Join a couch" subtitle="Got a code from a friend? Type it in">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || code.length < CODE_LEN) return;
          setBusy(true);
          try {
            const r = await couches.join(code);
            setState({ ok: true, line: r.already ? `You're already on ${r.name}.` : `That's ${r.name}. Pulling up a seat.` });
            setCouch(r.couchId);
            await after();
            setTimeout(() => {
              closeCouchSheet();
              toast(r.already ? `You're on ${r.name}` : `You joined ${r.name}`);
              nav.push(paths.join(code));
            }, 700);
          } catch (err) {
            setState({ ok: false, line: (err as Error).message });
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="flex justify-between gap-2" data-code-boxes>
          {chars.map((c, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el;
              }}
              value={c}
              aria-label={`Character ${i + 1}`}
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={CODE_LEN}
              onChange={(e) => {
                const v = e.target.value;
                if (!v) {
                  const next = [...chars];
                  next[i] = "";
                  setChars(next);
                  return;
                }
                fill(i, v.slice(-1) === c ? v.slice(0, 1) : v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Backspace" && !chars[i] && i) inputs.current[i - 1]?.focus();
              }}
              onPaste={(e) => {
                e.preventDefault();
                fill(i, e.clipboardData.getData("text"));
              }}
              className={`type-num h-[60px] w-full min-w-0 rounded-[3px] bg-background text-center text-num-lead uppercase outline-1 -outline-offset-1 focus:outline-2 focus:outline-foreground ${
                state?.ok === false ? "outline-live" : state?.ok ? "outline-good" : "outline-input"
              }`}
            />
          ))}
        </div>
        <p role="status" className={`mt-3 min-h-5 text-center text-body-small ${state?.ok === false ? "text-live" : "text-muted-foreground"}`}>
          {state?.line ?? ""}
        </p>
        <Btn type="submit" tone="must" wide className="mt-2" disabled={busy || code.length < CODE_LEN}>
          {busy ? "Joining…" : "Join"}
        </Btn>
      </form>
    </Sheet>
  );
}

// ---------- leave one ----------

function LeaveCouchSheet({ couchId, onOpenChange }: { couchId: string | null; onOpenChange: (o: boolean) => void }) {
  const [what, setWhat] = useState<LeaveCouch | null>(null);
  const { data: home } = useHome();
  const after = useAfterCouch();
  const nav = useNav();
  useEffect(() => {
    if (!couchId) return;
    couches
      .leave(couchId, true)
      .then(setWhat)
      .catch((e) => {
        closeCouchSheet();
        toast.quiet((e as Error).message);
      });
  }, [couchId]);
  const sentence = what
    ? [
        `You leave ${what.name}${what.games.length ? ` and its games (${what.games.join(", ")})` : ""}.`,
        what.games.length ? (what.drafted ? "Your teams and points stay in the standings, but nobody plays them." : "Nothing's been drafted, so your seats just go.") : "",
        what.owner ? "Someone else on it takes it over." : "",
        "You can come back any time with a code.",
      ]
        .filter(Boolean)
        .join(" ")
    : null;
  return (
    <HoldSheet
      open={!!couchId}
      onOpenChange={onOpenChange}
      title="Leave this couch?"
      consequence={sentence}
      problem={what?.problem}
      cta="leave the couch"
      onConfirm={async () => {
        if (!couchId) return;
        const out = await couches.leave(couchId);
        const other = home?.couches.find((c) => c.id !== couchId);
        if (other) setCouch(other.id);
        await after();
        toast(`You left ${out.name}`);
        nav.push(paths.home);
      }}
    />
  );
}

// ---- run the couch (step 15 part 1): its name, and handing it on ----

/** Rename a couch (whoever runs it): everyone on it sees the new name. Undo puts the old one back. */
function RenameCouchSheet({ couchId, onOpenChange }: { couchId: string | null; onOpenChange: (o: boolean) => void }) {
  const { data: home } = useHome();
  const couch = home?.couches.find((c) => c.id === couchId) ?? null;
  const after = useAfterCouch();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const value = name ?? couch?.name ?? "";
  const save = async () => {
    if (!couch) return;
    const was = couch.name;
    setBusy(true);
    setError(null);
    try {
      const r = await couches.rename(couch.id, value);
      await after();
      closeCouchSheet();
      toast(`Renamed: ${r.name}`, {
        undo: async () => {
          await couches.rename(couch.id, was);
          await after();
        },
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={!!couchId && !!couch} onOpenChange={onOpenChange} title="Rename the couch" subtitle={couch ? `Everyone on ${couch.name} sees it` : undefined}>
      <form
        data-rename-couch
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-body-small font-semibold">Its name</span>
          <input
            data-couch-rename
            value={value}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            className="h-[52px] w-full rounded-[3px] bg-background px-3.5 text-body outline-1 -outline-offset-1 outline-input focus:outline-2 focus:outline-chyron-line"
          />
        </label>
        {error && (
          <p role="alert" className="text-detail font-semibold text-destructive">
            {error}
          </p>
        )}
        <Btn type="submit" tone="ink" wide disabled={busy || !value.trim() || value.trim() === couch?.name}>
          {busy ? "Saving…" : "Save the name"}
        </Btn>
      </form>
    </Sheet>
  );
}

/** Hand a couch on (whoever runs it): pick who runs it next. They can rename it and hand it on; you stay on it. */
function HandOnSheet({ couchId, onOpenChange }: { couchId: string | null; onOpenChange: (o: boolean) => void }) {
  const me = useMe();
  const { data: home } = useHome();
  const couch = home?.couches.find((c) => c.id === couchId) ?? null;
  const after = useAfterCouch();
  const [to, setTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Settings Round 2 (C28): a sentence saying what moves, then the confirm (it changes who controls the couch, so no Undo: the new
  // owner can hand it back).
  const [asking, setAsking] = useState(false);
  const others = couch?.members.filter((m) => m.userId !== me.id) ?? [];
  const pick = others.find((m) => m.userId === to) ?? null;
  const hand = async () => {
    if (!couch || !pick) return;
    setBusy(true);
    try {
      await couches.handOn(couch.id, pick.userId);
      await after();
      closeCouchSheet();
      toast(`${pick.name} is the owner of ${couch.name} now`);
    } catch (e) {
      toast.quiet((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={!!couchId && !!couch} onOpenChange={onOpenChange} title="Make someone else the owner" subtitle={couch ? `Who owns ${couch.name} next` : undefined}>
      <div data-hand-on className="flex flex-col">
        <div role="radiogroup" aria-label="Who runs it next">
          {others.map((m) => (
            <button
              key={m.userId}
              type="button"
              role="radio"
              aria-checked={to === m.userId}
              data-hand-to={m.name}
              onClick={() => (setTo(m.userId), setAsking(false))}
              className="nd-press flex min-h-[60px] w-full items-center gap-3 border-t border-border py-2 text-left first:border-t-0"
            >
              <Avatar id={m.userId} name={m.name} size={36} />
              <b className="min-w-0 flex-1 truncate text-row font-semibold">{m.name}</b>
              <i className={`grid size-5 flex-none place-items-center rounded-full border-2 ${to === m.userId ? "border-foreground" : "border-input"}`} aria-hidden>
                {to === m.userId && <i className="size-2.5 rounded-full bg-foreground" />}
              </i>
            </button>
          ))}
        </div>
        {asking && pick && couch ? (
          <div data-hand-on-ask className="mt-3 rounded-[3px] bg-background p-3 text-body-small leading-snug">
            <b className="font-semibold">Make {pick.name} the owner of {couch.name}?</b> {pick.name} can rename it, make new codes and hand it on. You stay on the
            couch, and whoever runs each game still does.
            <div className="mt-3 flex gap-2">
              <Btn tone="ink" className="h-12 flex-1" data-hand-on-keep onClick={() => setAsking(false)}>
                Keep it
              </Btn>
              <button
                type="button"
                data-hand-on-go
                disabled={busy}
                onClick={hand}
                className="nd-press flex h-12 flex-1 items-center justify-center rounded-[3px] bg-card px-2 text-center text-row font-bold leading-tight outline-1 -outline-offset-1 outline-edge disabled:opacity-60"
              >
                {busy ? "Making them owner…" : "Make them the owner"}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-3 text-detail leading-snug text-muted-foreground">
              The owner renames the couch, makes new codes and can hand it on. You stay on it, and nothing changes in its games.
            </p>
            <Btn tone="ink" wide className="mt-3" data-hand-on-next disabled={!pick} onClick={() => setAsking(true)}>
              {pick ? `Make ${pick.name} the owner` : "Pick someone"}
            </Btn>
          </>
        )}
      </div>
    </Sheet>
  );
}
