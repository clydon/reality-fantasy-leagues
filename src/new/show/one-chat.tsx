"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import { sameRun, standOpen, whoWasIn } from "@/lib/game/one-chat";
import { epName, epTitle } from "@/lib/game/show-words";
import { minutesIn } from "@/lib/game/told-night";
import { openCouchSheet } from "../couch/couch-sheets";
import { knownMark } from "../couch/where";
import { useOneChat, useOneChatActions, type ChatLeague, type ChatShow, type Couch, type GameCard, type HeldRow, type LooseLine, type NightCard, type OneChat } from "../data";
import { NavLink, useNav } from "../nav";
import { paths } from "../routes";
import type { ShowData } from "../screens/show-space";
import { useMe } from "../session";
import { useShowColour } from "../tune-in";
import { Avatar } from "../ui/bars";
import { GifSheet } from "../ui/gif-sheet";
import { useAction } from "../ui/busy";
import { useShown } from "../ui/loaded";
import { Btn, EmptyState } from "../ui/parts";
import { ShowArt } from "../ui/show-bar";
import { toast } from "../ui/toast";
import { CardLine } from "./card-line";
import { Composer, Line, MessageSheet } from "./chat";

// The one Chat (docs/PLAN-talk.md slice 4; the shape: docs/design-round/talk/shape.md; server/one-chat.ts): everything the couch says to each other,
// at /chat, or one show's, its Chat tab, the same page with that show's poster picked. An episode you've all talked about is a card that opens
// its page; one you haven't seen is a row that says whose words wait, and never changes; the rest are lines. Oldest first, opening at the
// newest. Polled every 5 s while it's open. One box at the foot; on the couch's own it asks one thing, and only when somebody's behind you.

const DAY = 86_400_000;
/** A day as you'd say it: "Wed Dec 9", and its year once that's not this one. */
const dayOf = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString([], { weekday: "short" });
  return d.getFullYear() === new Date().getFullYear() ? `${day} ${d.toLocaleDateString([], { month: "short", day: "numeric" })}` : d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
};
/** When a line was said: "9:12 AM", "Thu 9:12 AM", then its date. */
const whenOf = (iso: string) => {
  const d = new Date(iso);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return time;
  return Date.now() - d.getTime() < 6 * DAY ? `${d.toLocaleDateString([], { weekday: "short" })} ${time}` : dayOf(iso);
};
/** The page's own ground and gutters under a bar of 66px, the show's tabs. */
const TABS = 66;
/** The box, empty and with nothing over it. */
const BOX = 72;

/** The couch's Chat, or a show's (`show`: its tab). */
export function OneChatPage({ couch, show, readOnly }: { couch: Couch; show?: ShowData; readOnly?: boolean }) {
  const seasonId = show?.header?.seasonId ?? null;
  const me = useMe();
  const [from, setFrom] = useState<string | null>(null);
  const read = useOneChat(couch.id, seasonId, from);
  const actions = useOneChatActions(couch.id, seasonId);
  const [open, setOpen] = useState<LooseLine | null>(null);
  const [gifOpen, setGifOpen] = useState(false);
  // Held for whoever's still to see it, unless you say it's nothing to do with the show: asked afresh each time.
  const [wait, setWait] = useState(true);
  const [foot, setFoot] = useState(BOX);
  const data = read.data && "items" in read.data ? read.data : null;
  const items = data?.items ?? [];
  const under = show ? TABS : 0;

  // Reading back keeps your place: the page grows above you.
  const keep = useRef<number | null>(null);
  const first = items[0]?.key;
  useLayoutEffect(() => {
    if (keep.current == null || read.isPlaceholderData) return;
    window.scrollTo({ top: document.documentElement.scrollHeight - keep.current, behavior: "instant" });
    keep.current = null;
  }, [first, read.isPlaceholderData]);
  const reading = !!from && read.isPlaceholderData;

  // Opens at the newest and keeps up with it, unless you've scrolled up to read back.
  const atBottom = useRef(true);
  const placed = useRef(false);
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      atBottom.current = el.scrollHeight - window.scrollY - window.innerHeight < 140;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const shown = useShown();
  const last = items[items.length - 1];
  useLayoutEffect(() => {
    if (!data || !shown || keep.current != null) return;
    if (!placed.current || atBottom.current) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: placed.current ? "smooth" : "instant" });
    placed.current = true;
  }, [data, last?.key, last?.at, shown, foot]);

  // What's on screen has been looked at: the dots clear. Never by a row that waits, whose place is its episode's airing.
  const newest = items.reduce((at, x) => (x.kind !== "held" && x.at > at ? x.at : at), "");
  const looked = useRef("");
  // Coming back, what was looked at has no dot: they stay while this is open, saying what's new since last time.
  const seen = useRef(actions.seen);
  useEffect(() => {
    seen.current = actions.seen;
  });
  useEffect(() => () => void (looked.current && seen.current()), []);
  useEffect(() => {
    if (!newest || readOnly || !data?.you.canPost || looked.current === newest || document.visibilityState !== "visible") return;
    looked.current = newest;
    actions.read(`${newest.slice(0, 23)}Z`).catch(() => {});
  }, [newest, data?.you.canPost]); // eslint-disable-line react-hooks/exhaustive-deps

  const showOf = (id: string | null) => data?.shows.find((s) => s.seasonId === id);
  const standing = standOpen(items);
  const box = !show && data?.box?.behind.length ? data.box : null;
  const boxShow = box ? showOf(box.seasonId) : null;
  const send = async (text: string, gif?: Parameters<typeof actions.post>[1]) => {
    atBottom.current = true;
    await actions.post(text, gif, wait || !box ? (data?.box?.seasonId ?? null) : null);
    setWait(true);
  };
  const name = showOf(seasonId)?.name ?? null;

  return (
    <div data-chat data-one-chat={seasonId ?? "all"} className="flex min-h-[calc(100dvh-var(--nd-top,0px))] flex-col" style={{ paddingBottom: `calc(${under + (!data || data.you.canPost ? foot : 0) + 12}px + env(safe-area-inset-bottom, 0px))` }}>
      <Top couch={couch} data={data} seasonId={seasonId} show={show} />
      {data ? (
        <div className="flex flex-1 flex-col justify-end gap-3 px-4 pt-3">
          {data.back && (
            <Btn
              data-earlier
              className="mb-auto h-11 self-center px-4"
              disabled={reading}
              onClick={() => {
                keep.current = document.documentElement.scrollHeight - window.scrollY;
                setFrom(data.back);
              }}
            >
              {reading ? "Loading…" : "Earlier"}
            </Btn>
          )}
          {items.map((x, i) => {
            if (x.kind === "held") return <Held key={x.key} x={x} show={showOf(x.seasonId)} league={data.leagues.find((l) => l.league === x.league)} named={!show} />;
            if (x.kind === "night" || x.kind === "game") return <Night key={x.key} x={x} show={x.kind === "night" ? showOf(x.seasonId) : undefined} league={x.kind === "game" ? data.leagues.find((l) => l.league === x.league) : undefined} couch={couch} open={standing.has(x.key)} />;
            const [p, n] = [items[i - 1], items[i + 1]];
            const spoken = (y: typeof x) => ({ userId: y.userId, at: y.sent, season: y.seasonId ?? y.league });
            const starts = !(p?.kind === "line" && sameRun(spoken(p), spoken(x)));
            const about = show ? null : x.league ? (data.leagues.find((l) => l.league === x.league)?.name ?? null) : (showOf(x.seasonId)?.name ?? null);
            return (
              <div key={x.key} className={starts ? "-mt-2.5" : "-mt-3"}>
                <Line
                  item={{ m: { ...x, at: x.sent }, starts, ends: !(n?.kind === "line" && sameRun(spoken(x), spoken(n))) }}
                  me={data.you.userId}
                  couchId={couch.id}
                  when={whenOf(x.sent)}
                  tag={about ? <span className="min-w-0 truncate font-medium">on {about}</span> : undefined}
                  onOpen={() => setOpen(x)}
                  foot={x.waits && <Waits x={x} show={showOf(x.waits.seasonId)} onOpen={() => actions.open(x.id)} />}
                  onReact={(e) => actions.react(x.id, e).catch((err) => toast.quiet(`Not sent: ${(err as Error).message}`))}
                />
              </div>
            );
          })}
          {!items.length && (show ? <NothingYet show={show} poster={showOf(seasonId)} me={me.id} /> : <Quiet couch={couch} />)}
        </div>
      ) : read.data ? (
        <div className="px-4 pt-6" data-chat-out>
          <h2 className="type-section">Chat opens once you&rsquo;ve caught up</h2>
          <p className="mt-2 text-row text-muted-foreground">Your couch is talking about episodes you haven&rsquo;t seen. It&rsquo;s here as soon as you&rsquo;re in the game with them.</p>
        </div>
      ) : read.error ? (
        <EmptyState icon={MessageCircle} title="Chat didn't load" line={(read.error as Error).message} />
      ) : (
        <Waiting />
      )}
      {data?.you.canPost && (
        <Composer
          key={seasonId ?? "all"}
          keep={`chat:${couch.id}:${seasonId ?? ""}`}
          under={under}
          onHeight={setFoot}
          placeholder={show && name ? [`Say something about ${name}`, `About ${name}`, "Say something"] : "Say something"}
          onGif={data.gifs ? () => setGifOpen(true) : undefined}
          onSend={(text) => send(text)}
          asks={box && boxShow ? <Wait box={box} show={boxShow} wait={wait} onWait={setWait} /> : undefined}
          above={
            show?.watchingPrivately ? (
              // Everywhere else what's said watching privately stays yours; here it's said to the couch, by name.
              <p data-chat-private className="pb-2 text-body-small text-muted-foreground">
                <b className="font-semibold text-foreground">The couch sees what you say here.</b> You watch {name ?? "this"} privately
              </p>
            ) : undefined
          }
        />
      )}
      <MessageSheet m={open ? { ...open, at: open.sent } : null} chat={{ you: { userId: me.id, moderator: !!open?.can } }} onClose={() => setOpen(null)} actions={actions} />
      {data?.gifs && (
        <GifSheet
          open={gifOpen}
          subtitle={name ? `To the couch, on ${name}` : "To the couch"}
          onOpenChange={setGifOpen}
          onPick={(g) => {
            setGifOpen(false);
            send("", g).catch((e) => toast.quiet(`Not sent: ${(e as Error).message}`));
          }}
        />
      )}
    </div>
  );
}

/** The couch's Chat before its couch is known: the page as it'll stand, so nothing moves as it comes. */
export const ChatWaiting = () => (
  <div className="flex min-h-[calc(100dvh-var(--nd-top,0px))] flex-col" style={{ paddingBottom: `calc(${BOX + 12}px + env(safe-area-inset-bottom, 0px))` }}>
    <Top couch={null} data={null} seasonId={null} />
    <Waiting />
  </div>
);

// ---------- the top ----------

/** Whose Chat it is, and the row of posters: everything, or one show. */
function Top({ couch, data, seasonId, show }: { /** Null while it isn't known. */ couch: Couch | null; data: OneChat | null; seasonId: string | null; show?: ShowData }) {
  const nav = useNav();
  const row = useRef<HTMLDivElement>(null);
  const has = !!data;
  const name = seasonId ? data?.shows.find((s) => s.seasonId === seasonId)?.name : null;
  // The one that's picked, brought into view where the row's longer than the phone.
  useLayoutEffect(() => {
    const [r, on] = [row.current, row.current?.querySelector<HTMLElement>("[aria-current]")];
    if (r && on) r.scrollLeft = Math.max(0, on.offsetLeft - r.clientWidth / 2 + on.offsetWidth / 2);
  }, [has, seasonId]);
  const back = () => nav.back(paths.home, (p) => p.startsWith("/home"));
  // Four of you, or all five; two where the phone's narrow, so what the page is has its room.
  const people = couch?.members ?? [];
  const faces = people.length === 5 ? 5 : 4;
  return (
    <header data-chat-bar className="nd-showbar sticky top-[var(--nd-top,0px)] z-20 border-b border-border bg-panel-menu pt-[env(safe-area-inset-top,0px)]">
      <div className="flex h-14 items-center gap-2 pl-2 pr-4">
        <button type="button" aria-label="Back" onClick={back} className="nd-press grid size-11 flex-none place-items-center">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="min-w-0 flex-1">
          <h1 className="type-bar-title truncate">Chat</h1>
          {/* What it is, for somebody who's been handed the phone. */}
          <span data-chat-says className="type-small block truncate text-muted-foreground">
            {name ? `About ${name}` : "Every show, no spoilers"}
          </span>
        </span>
        {couch && (
          <button type="button" data-chat-people aria-label={`${couch.name}: who's on it`} onClick={() => openCouchSheet({ kind: "details", couchId: couch.id })} className="nd-press flex h-11 min-w-11 flex-none items-center justify-end">
            {people.slice(0, faces).map((m, i) => (
              <span key={m.userId} className={`rounded-[3px] shadow-[0_0_0_2px_var(--panel-menu)] ${i ? "-ml-1" : ""} ${i > 1 && people.length > 3 ? "max-[374px]:hidden" : ""}`}>
                <Avatar id={m.userId} name={m.name} size={26} />
              </span>
            ))}
            {people.length > faces && <span className="type-num ml-1.5 text-body-small text-muted-foreground max-[374px]:hidden">+{people.length - faces}</span>}
            {people.length > 3 && <span className="type-num ml-1.5 hidden text-body-small text-muted-foreground max-[374px]:inline">+{people.length - 2}</span>}
          </button>
        )}
      </div>
      <nav aria-label="Shows" ref={row} data-chat-shows className="flex gap-2 overflow-x-auto px-4 pb-3 pt-1 [scrollbar-width:none]">
        <NavLink href={paths.chat(couch?.id)} replace data-chat-all aria-current={seasonId ? undefined : "page"} className={`nd-press type-row relative grid h-14 min-w-11 flex-none place-items-center rounded-[3px] px-3 text-body-small ${seasonId ? "bg-card" : "chosen"}`}>
          All
          {seasonId && data?.unread && <Dot />}
        </NavLink>
        {data ? (
          <>
            {data.shows.map((s) => (
              <PosterLink key={s.seasonId} s={s} on={s.seasonId === seasonId} dim={!!seasonId && s.seasonId !== seasonId} />
            ))}
            {data.leagues.map((l) => (
              <NavLink key={l.league} href={paths.league(l.league, "chat")} data-chat-league={l.league} aria-label={`${l.name}'s chat${l.unread ? ", something new" : ""}`} className={`nd-press relative flex-none ${seasonId ? "opacity-50" : ""}`}>
                <LeagueTile l={l} w={56} h={56} />
                {l.unread && <Dot />}
              </NavLink>
            ))}
          </>
        ) : (
          show?.header && <span aria-hidden className="h-14 w-10 flex-none animate-pulse rounded-[3px] bg-card" />
        )}
      </nav>
    </header>
  );
}

/** Something's been said there since you last looked. */
const Dot = () => <i data-dot aria-hidden className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-panel-menu bg-foreground" />;

const PosterLink = ({ s, on, dim }: { s: ChatShow; on: boolean; dim: boolean }) => (
  <NavLink
    href={paths.show(s.seasonId, "chat")}
    replace
    data-chat-show={s.seasonId}
    aria-current={on ? "page" : undefined}
    aria-label={`${s.name}${s.unread && !on ? ", something new" : ""}`}
    className={`nd-press relative flex-none rounded-[3px] ${on ? "outline-2 outline-foreground" : dim ? "opacity-50" : ""}`}
  >
    <Poster s={s} w={40} h={56} />
    {s.unread && !on && <Dot />}
  </NavLink>
);

const Poster = ({ s, w, h, dim }: { s: ChatShow; w: number; h: number; dim?: boolean }) => (
  <span className={`relative block flex-none overflow-hidden rounded-[3px] ${dim ? "opacity-55" : ""}`} style={{ width: w, height: h }}>
    <ShowArt seasonId={`chat-${s.seasonId}`} artUrl={s.artUrl} name={s.name.split(/\s+/).map((x) => x[0]).join("").slice(0, 3).toUpperCase()} bare={!!s.artUrl} className="size-full !p-0.5 !text-body-small" />
  </span>
);

/** A league by its letters over its sport's photo: the app draws nobody's logo. */
const LeagueTile = ({ l, w, h, dim }: { l: ChatLeague; w: number; h: number; dim?: boolean }) => (
  <span className={`relative isolate grid flex-none place-items-center overflow-hidden rounded-[3px] text-white ${dim ? "opacity-55" : ""}`} style={{ width: w, height: h }}>
    {/* eslint-disable-next-line @next/next/no-img-element -- the app's own art */}
    <img src={l.art} alt="" className="absolute inset-0 -z-10 size-full object-cover brightness-[.45]" />
    <span className="type-caption px-0.5 text-center text-body-small leading-none">{l.name.length > 6 ? l.league.split("/").pop()!.toUpperCase() : l.name}</span>
  </span>
);

// ---------- a night ----------

/** An episode you've all talked about, or a sport's game: the lines that stand for it, and the way to the rest. The last two stand open; the ones
 *  before them are a row each. */
function Night({ x, show, league, couch, open }: { x: NightCard | GameCard; show?: ChatShow; league?: ChatLeague; couch: Couch; open: boolean }) {
  const me = useMe();
  const names = x.who.filter((id) => id !== me.id).flatMap((id) => couch.members.find((m) => m.userId === id)?.name ?? []);
  const who = whoWasIn(names, x.who.includes(me.id), couch.members.length);
  const href = x.kind === "night" ? paths.episode(x.seasonId, x.episode) : `${paths.league(x.league, "chat")}?thread=${encodeURIComponent(x.event)}`;
  const at = x.kind === "night" ? x.airedAt : x.beganAt;
  const art = show?.backdropUrl || show?.artUrl || league?.art || null;
  if (!open)
    return (
      <NavLink href={href} data-night={x.key} data-night-row className="nd-press flex min-h-14 items-center gap-3 rounded-[4px] bg-card px-3 py-1.5">
        {show ? <Poster s={show} w={30} h={42} /> : league && <LeagueTile l={league} w={30} h={42} />}
        <span className="min-w-0 flex-1">
          <span className="type-row block truncate">{x.kind === "night" ? `${show?.name ?? ""}, ${epName(show?.words ?? { episode: "Episode" }, x.episode)}` : x.name}</span>
          <span className="type-small block truncate text-muted-foreground">
            {x.lines[0].userId === me.id ? "You" : x.lines[0].name}: {x.lines[0].text}
          </span>
        </span>
        <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
      </NavLink>
    );
  return (
    <NavLink href={href} data-night={x.key} className="nd-press block overflow-hidden rounded-[4px] bg-card">
      <NightTop id={show?.seasonId ?? x.key} art={art} title={x.kind === "night" ? `${show?.name ?? ""} · ${epTitle(show?.words ?? { episode: "Episode" }, x.episode, "tag")}` : x.name} under={[at ? dayOf(at) : null, who].filter(Boolean).join(" · ")} />
      <span className="block px-3">
        {x.lines.map((l, i) => (
          <CardLine
            key={l.id}
            line={l}
            when={`${l.minute != null ? minutesIn(l.minute) : x.kind === "game" ? whenOf(l.sent) : "afterwards"}${l.moment ? ` · ${l.moment.name}` : ""}`}
            photo={l.moment}
            last={i === x.lines.length - 1}
          />
        ))}
      </span>
      {x.more > 0 && (
        <span data-night-more={x.more} className="block px-3 pb-3 text-body-small font-bold underline underline-offset-4">
          {x.more} more{x.kind === "night" ? ` on ${epName(show?.words ?? { episode: "Episode" }, x.episode)}’s page` : ""}
        </span>
      )}
    </NavLink>
  );
}

/** A card's top: the show's picture, dark to the left where the words are. */
function NightTop({ id, art, title, under }: { id: string; art: string | null; title: string; under: string }) {
  const light = useShowColour(id, art);
  return (
    <span className="relative isolate flex h-[84px] items-end gap-2 overflow-hidden px-3 pb-2.5 text-white" style={{ background: light }}>
      {art && <ShowArt seasonId={`chat-${id}`} artUrl={art} name="" bare position="50% 26%" className="absolute inset-0 -z-10 size-full" />}
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(6,8,12,.86),rgba(6,8,12,.42)_62%,rgba(6,8,12,.2))]" />
      <span className="min-w-0 flex-1">
        <span className="type-caption block truncate text-num">{title}</span>
        <span className="mt-1 block truncate text-body-small font-medium text-white/85">{under}</span>
      </span>
      <ChevronRight className="mb-1 size-5 flex-none" aria-hidden />
    </span>
  );
}

/** One you haven't seen: whose words wait, and where they open. */
function Held({ x, show, league, named }: { x: HeldRow; show?: ChatShow; league?: ChatLeague; /** Off the show's own page it says which show. */ named: boolean }) {
  const ep = x.episode != null ? epName(show?.words ?? { episode: "Episode" }, x.episode) : null;
  return (
    <NavLink href={ep ? paths.episode(x.seasonId!, x.episode!) : `${paths.league(x.league!, "chat")}?thread=${encodeURIComponent(x.event!)}`} data-held={x.key} className="nd-press flex min-h-14 items-center gap-3 px-1 py-1">
      {show ? <Poster s={show} w={36} h={50} dim /> : league && <LeagueTile l={league} w={36} h={50} dim />}
      <span className="min-w-0 flex-1">
        <span className="type-row block text-balance">
          {x.held} talked about {ep ? (named && show ? `${show.name}, ${ep}` : ep) : (x.name ?? "a game")}
        </span>
        <span className="type-small block text-balance text-muted-foreground">{ep ? "To read it, watch it or say you’ve seen it" : "To read it, show the score"}</span>
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

// ---------- the box's one question ----------

/** Somebody's still to see the show it's held to: whether it waits for them. */
function Wait({ box, show, wait, onWait }: { box: NonNullable<OneChat["box"]>; show: ChatShow; wait: boolean; onWait: (w: boolean) => void }) {
  const who = box.behind;
  return (
    <div data-wait={box.episode} className="pb-2.5">
      <p id="chat-wait" className="flex items-center gap-2 text-body-small">
        <span className="flex flex-none">
          {who.slice(0, 3).map((p, i) => (
            <span key={p.id} className={`rounded-[3px] shadow-[0_0_0_2px_var(--background)] ${i ? "-ml-1" : ""}`}>
              <Avatar id={p.id} name={p.name} size={22} />
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1 text-muted-foreground">
          <b className="block font-semibold text-foreground">
            Could it spoil {show.name}, {epName(show.words, box.episode)}?
          </b>
          {whoWasIn(who.map((p) => p.name), false, Infinity)} {who.length > 1 ? "haven’t" : "hasn’t"} seen it
        </span>
      </p>
      <div role="radiogroup" aria-labelledby="chat-wait" className="mt-2 grid grid-cols-2 overflow-hidden rounded-[3px] bg-card">
        {([[true, who.length > 1 ? "Yes, they wait" : `Yes, ${who[0].name} waits`], [false, "No, everybody now"]] as const).map(([k, word]) => (
          <button key={word} type="button" role="radio" aria-checked={wait === k} data-wait-pick={k ? "wait" : "now"} onClick={() => onWait(k)} className={`h-11 truncate px-2 text-body-small font-semibold ${wait === k ? "chosen" : "text-muted-foreground"}`}>
            {word}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Under one of yours that somebody's still to get to: who, when they will, and the way to let them read it now. */
function Waits({ x, show, onOpen }: { x: LooseLine; show?: ChatShow; onOpen: () => Promise<unknown> }) {
  const act = useAction();
  const w = x.waits!;
  const who = whoWasIn(w.who, false, Infinity);
  return (
    <span data-waits={w.episode} className="flex flex-wrap items-center justify-end gap-x-2 text-detail text-muted-foreground">
      <span>
        {who} {w.who.length > 1 ? "see" : "sees"} this after {show ? `${show.name}, ` : ""}
        {epTitle(show?.words ?? { episode: "Episode" }, w.episode)}
      </span>
      <button type="button" data-waits-now disabled={act.state !== "idle"} onClick={() => void act.run(onOpen, { fail: "It still waits. Try again" })} className="nd-press -my-1.5 h-11 font-bold text-foreground underline underline-offset-4">
        Show it now
      </button>
    </span>
  );
}

// ---------- nothing said ----------

/** A show nobody's said a word about: the last episode you've seen, who else has, and the way to its page. */
function NothingYet({ show, poster, me }: { show: ShowData; poster?: ChatShow; me: string }) {
  const n = Math.min(knownMark(show) ?? 0, show.latestAired);
  const others = (show.people ?? []).filter((p) => p.userId !== me && p.seen != null && p.seen >= n).map((p) => p.name);
  if (!n)
    return (
      <div data-chat-empty className="pb-2">
        <p className="type-row">Nobody&rsquo;s said a word about it yet</p>
      </div>
    );
  return (
    <NavLink href={paths.episode(show.header!.seasonId, n)} data-chat-empty={n} className="nd-press flex items-center gap-3 rounded-[4px] bg-card p-3">
      {poster && <Poster s={poster} w={40} h={56} />}
      <span className="min-w-0 flex-1">
        <span className="type-row block">{epTitle(show.words, n)}</span>
        <span className="type-small block text-balance text-muted-foreground">{others.length ? `${whoWasIn(others, true, Infinity).replace(/^./, (c) => c.toUpperCase())} have seen it. ` : ""}Nobody&rsquo;s said a word yet</span>
      </span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" aria-hidden />
    </NavLink>
  );
}

/** Nobody on the couch has said anything at all. */
const Quiet = ({ couch }: { couch: Couch }) => (
  <div data-chat-empty className="pb-2">
    <h2 className="type-section">Nobody&rsquo;s said a word yet</h2>
    <p className="mt-2 text-row text-balance text-muted-foreground">It&rsquo;s for everyone on {couch.name}, about any show or none. What could spoil an episode waits for whoever hasn&rsquo;t seen it.</p>
  </div>
);

/** While it's read the first time: the places of a card and two lines, at the foot where they'll stand. */
const Waiting = () => (
  <div aria-busy data-chat-loading className="flex flex-1 animate-pulse flex-col justify-end gap-3 px-4 motion-reduce:animate-none">
    <div className="h-[248px] rounded-[4px] bg-card" />
    <div className="h-14 w-3/5 rounded-[4px] bg-card" />
    <div className="h-14 w-1/2 self-end rounded-[4px] bg-card" />
  </div>
);
