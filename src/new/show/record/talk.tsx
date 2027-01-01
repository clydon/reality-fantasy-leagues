"use client";

// What was said on an episode, on its page (docs/PLAN-talk.md slice 3; the shape: docs/design-round/talk/shape.md; which line goes where is
// lib/game/told-night.ts). A moment with talk holds it where it stands; what was said away from any of them comes under the news, by its minute;
// how it was, in GIFs and words, at the end; and one box over the tab bar, which says who's still behind you before you give anything away.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CornerDownRight, MessageCircle, Plus } from "lucide-react";
import type { EpisodeRow } from "@/lib/server/season-episodes";
import { behindYou, bestOf, gifGoes, giveAwayWords, minutesIn, minuteOf, tell, threeOf, whoHears, type Said, type Told } from "@/lib/game/told-night";
import { colourAsText } from "@/lib/people";
import { namesLine } from "../../couch/where";
import { useEpisodeGifs, type EpisodeLine, type EpisodeTalk } from "../../data";
import type { ShowData } from "../../screens/show-space";
import { useMe } from "../../session";
import { Avatar, usePersonColour } from "../../ui/bars";
import { useOnScreen } from "../../ui/swipe-pages";
import { Btn } from "../../ui/parts";
import { Composer } from "../chat";
import { GifTile, openGif, showLabel, type GifTarget } from "../react";
import type { Moment } from "./moments";
import { Line, type Ctx } from "./pieces";
import { spoken, type SpokenLine } from "./spoken";
import { useSay } from "../say";

type SaidHere = Said<SpokenLine>;
export type ToldTalk = Told<SpokenLine>;
type Unsay = (id: string) => Promise<unknown>;

/** The page's lines in their places, and the minute each moment happened at, where that's known. `moments`: of two at one minute, the later in
 *  the list has what was said. */
export function useTold(moments: Moment[], talk: EpisodeTalk | undefined): { told: ToldTalk; at: (mo: Moment) => number | null } {
  return useMemo(() => {
    const { lines, minutes } = talk && "lines" in talk ? talk : { lines: [], minutes: [] };
    const at = new Map(moments.map((mo) => [mo.key, minuteOf(mo, minutes)]));
    return { told: tell(moments.map((mo) => ({ key: mo.key, at: at.get(mo.key) ?? null })), spoken(lines)), at: (mo) => at.get(mo.key) ?? null };
  }, [moments, talk]);
}

// ---------- a line ----------

/** Somebody's words, their name in their own colour on the same run, so three people fit where one bubble did. A tap on your own offers to
 *  take it back. `lit`: just said. */
function SaidLine({ l, small, lit, unsay }: { l: EpisodeLine; small?: boolean; lit?: boolean; unsay?: Unsay }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  const mine = l.userId === me.id;
  const colour = usePersonColour(l.userId ?? l.name);
  const emoji = Object.entries(l.emoji);
  const line = (
    <>
      <span className={`flex-none ${mine ? "rounded-[3px] outline-2 outline-offset-1 outline-foreground" : ""}`}>
        <Avatar id={l.userId ?? l.name} name={l.name} size={small ? 20 : 24} />
      </span>
      <span className="min-w-0 flex-1 text-row leading-[1.35] [overflow-wrap:anywhere]">
        <b className="mr-1.5 text-body-small" style={{ color: mine ? "var(--foreground)" : colourAsText(colour) }}>
          {mine ? "You" : l.name}
        </b>
        {l.gif ? (
          // eslint-disable-next-line @next/next/no-img-element -- a GIF from KLIPY's own hosts (0156)
          <img src={l.gif.url} alt={l.gif.title || "GIF"} loading="lazy" className="mt-1 block max-h-[150px] w-[200px] max-w-full rounded-[3px] object-cover" style={{ aspectRatio: `${l.gif.w} / ${l.gif.h}` }} />
        ) : (
          <span className="whitespace-pre-wrap font-medium">{l.text}</span>
        )}
      </span>
    </>
  );
  const row = "flex min-h-9 w-full items-start gap-2.5 py-1.5 text-left";
  return (
    <div data-said={l.id} className={lit ? "motion-safe:animate-[chat-in_.24s_cubic-bezier(.16,1,.3,1)_both]" : undefined}>
      {mine && unsay ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={row}>
          {line}
        </button>
      ) : (
        <div className={row}>{line}</div>
      )}
      {emoji.length > 0 && (
        <span className={`flex flex-wrap gap-1 pb-1 ${small ? "pl-[30px]" : "pl-[34px]"}`}>
          {emoji.map(([e, who]) => (
            <span key={e} className={`inline-flex h-6 items-center gap-1 rounded-[3px] px-1.5 text-body-small ${who.includes(me.id) ? "chosen" : "bg-secondary"}`}>
              {e}
              {who.length > 1 && <span className="type-num text-detail">{who.length}</span>}
            </span>
          ))}
        </span>
      )}
      {open && unsay && (
        <span className={`block pb-2 ${small ? "pl-[30px]" : "pl-[34px]"}`}>
          <Btn data-unsay action={() => unsay(l.id)}>
            Take it back
          </Btn>
        </span>
      )}
    </div>
  );
}

/** Lines, and what each was answered with tucked under it: `few` that stand for the rest, and the rest a tap away. `all`: none of them folded. */
function Lines({ said, lit, unsay, all, few = 3 }: { said: SaidHere[]; lit?: string | null; unsay?: Unsay; all?: boolean; few?: number }) {
  const me = useMe();
  const [opened, setOpened] = useState(false);
  const shown = opened || all ? said : threeOf(said, me.id, few);
  const more = said.length - shown.length;
  return (
    <>
      {shown.map((s) => (
        <div key={s.line.id}>
          <SaidLine l={s.line} lit={lit === s.line.id} unsay={unsay} />
          {s.answers.map((a) => (
            <div key={a.id} className="flex items-start gap-1 pl-2.5">
              <CornerDownRight className="mt-2 size-4 flex-none text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <SaidLine l={a} small lit={lit === a.id} unsay={unsay} />
              </div>
            </div>
          ))}
        </div>
      ))}
      {more > 0 && (
        <button type="button" data-said-more={more} onClick={() => setOpened(true)} className="nd-press flex h-11 items-center text-body-small font-bold underline underline-offset-4">
          {more} more
        </button>
      )}
    </>
  );
}

/** What happened and, in one piece with it, what was said as it did. */
export function WithTalk({ said, unsay, children }: { said: SaidHere[] | undefined; unsay?: Unsay; children: ReactNode }) {
  if (!said?.length) return children;
  return (
    <div data-talk-at={said.length}>
      {children}
      <div className="bg-card px-4 pb-2 pt-1.5">
        {/* Two, so what else happened stays on the first screen of a busy night. */}
        <Lines said={said} unsay={unsay} few={2} />
      </div>
    </div>
  );
}

// ---------- away from the news ----------

/** The most of a busy night that stands open over your team. */
const STAND = 3;

/** What was said on the way, by its minute: at something the page has no row of its own for (`moments`), under that; else under the minute. */
export function OnTheWay({ told, moments, at, ctx, onOpen, unsay }: { told: ToldTalk; moments: Moment[]; at: (mo: Moment) => number | null; ctx: Ctx; onOpen: (mo: Moment) => void; unsay?: Unsay }) {
  const [opened, setOpened] = useState(false);
  const groups: { key: string; at: number; mo: Moment | null; said: SaidHere[] }[] = [
    ...told.loose.map((b) => ({ ...b, mo: null })),
    ...moments.flatMap((mo) => {
      const said = told.at.get(mo.key);
      return said ? [{ key: mo.key, at: at(mo) ?? 0, mo, said }] : [];
    }),
  ].sort((a, b) => a.at - b.at);
  if (!groups.length) return null;
  const shown = opened ? groups : bestOf(groups, STAND);
  const more = groups.length - shown.length;
  return (
    <section data-on-the-way={groups.length} className="px-4 pt-8">
      <h2 className="type-section mb-3">Said while watching</h2>
      <div className="flex flex-col gap-2">
        {shown.map((g) => (
          <div key={g.key} data-burst={g.key} className="rounded-[4px] bg-card px-3.5 pb-2">
            <p className="type-small pb-0.5 pt-3 text-muted-foreground">{minutesIn(g.at)}</p>
            {g.mo && <Line mo={g.mo} ctx={ctx} onOpen={() => onOpen(g.mo!)} first />}
            <Lines said={g.said} unsay={unsay} />
          </div>
        ))}
      </div>
      {more > 0 && (
        <button type="button" data-way-more={more} onClick={() => setOpened(true)} className="nd-press flex h-12 items-center text-body-small font-bold underline underline-offset-4">
          {more} more
        </button>
      )}
    </section>
  );
}

// ---------- how it was ----------

const gifTarget = (show: ShowData, n: number): GifTarget => ({ seasonId: show.header!.seasonId, couchId: show.couch?.id ?? null, episode: n, label: showLabel(show), solo: show.solo, goes: gifGoes(show) });

/** The end of the episode: everyone's GIF for it, yours first, and what's been said since. `lit`: what you've just said, which lands here. */
export function HowWasIt({ ctx, e, told, lit, unsay }: { ctx: Ctx; e: EpisodeRow; told: ToldTalk; lit: string | null; unsay: Unsay }) {
  const here = useOnScreen();
  const n = e.gifs?.n ?? 0;
  const gifs = useEpisodeGifs(ctx.seasonId, ctx.couchId, ctx.ep, here && n > 0).data;
  const open = () => openGif(gifTarget(ctx.show, ctx.ep));
  const box = useRef<HTMLElement>(null);
  // Down the page from the box it was said in: brought into view.
  useEffect(() => {
    if (!lit) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.querySelector(`[data-said="${lit}"]`)?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }, [lit]);
  return (
    <section ref={box} data-how-was-it={n + told.after.length} className="px-4 pt-8">
      <h2 className="type-section mb-3">How was it?</h2>
      {n === 0 ? (
        <button type="button" data-gif-row={ctx.ep} data-gif-add data-reacted="no" onClick={open} className="nd-press flex min-h-[56px] w-full items-center gap-3 rounded-[4px] bg-card px-3.5 text-left">
          <Plus className="size-5 flex-none" aria-hidden />
          <span className="type-row">Add a GIF</span>
        </button>
      ) : (
        <div data-gif-row={ctx.ep} data-reacted={e.gifs?.mine ? "yes" : "no"} className="grid grid-cols-3 gap-1.5">
          {!gifs ? (
            Array.from({ length: n + (e.gifs?.mine ? 0 : 1) }, (_, i) => <span key={i} aria-hidden className="h-[108px] animate-pulse rounded-[4px] bg-card" />)
          ) : (
            <>
              {gifs.mine ? (
                <button type="button" aria-label="Your GIF: change it" onClick={open} className="nd-press block text-left">
                  <GifTile gif={gifs.mine} you />
                </button>
              ) : (
                <button type="button" data-gif-add onClick={open} className="nd-press flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-[4px] bg-card text-body-small font-bold">
                  <Plus className="size-5" aria-hidden />
                  Your GIF
                </button>
              )}
              {gifs.people.map((p) => (
                <button key={p.userId} type="button" aria-label={`${p.name}'s GIF: see everyone's`} onClick={open} className="nd-press block text-left">
                  <GifTile gif={p.gif} name={p.name} />
                </button>
              ))}
            </>
          )}
        </div>
      )}
      {told.after.length > 0 && (
        <div className="mt-2 rounded-[4px] bg-card px-3.5 py-2">
          <Lines said={told.after} lit={lit} unsay={unsay} all={!!lit} />
        </div>
      )}
    </section>
  );
}

// ---------- the box ----------

/** Over a box about an episode: that nobody hears it, or nobody yet; or, where somebody may read it who hasn't seen what you have, that. The episode's
 *  page and its watch along say it in the same words. Nothing where there's nothing to say. */
export function WhoItReaches({ show, n, mark, className = "pb-2" }: { show: ShowData; n: number; mark: number; className?: string }) {
  const me = useMe();
  const hears = whoHears(show);
  const behind = hears || !show.people ? null : behindYou(show.people.filter((p) => p.userId !== me.id).map((p) => ({ name: p.name, seen: p.seen ?? null })), n, mark);
  if (hears)
    return (
      <p data-who-hears className={`${className} text-body-small text-muted-foreground`}>
        {hears}
      </p>
    );
  if (!behind) return null;
  const [loud, why] = giveAwayWords(behind, namesLine(behind.names));
  return (
    <p data-behind={behind.names.length ? behind.episode : "some"} className={`${className} text-body-small text-muted-foreground`}>
      <b className="text-foreground">{loud}</b> {why}
    </p>
  );
}

/** Say something about the episode: over the tab bar, on every one you've seen. Where a friend may read it who hasn't seen what you have, it
 *  says so first; and where nobody hears it, or nobody yet, that. */
export function EpisodeBox({ show, n, mark, say, onHeight }: { show: ShowData; n: number; mark: number; say: (text: string) => Promise<unknown>; onHeight: (px: number) => void }) {
  const named = useSay();
  return (
    <Composer
      // What it says lands under "How was it?"; and it fits beside GIF and Send on the smallest phone.
      placeholder={`How was ${named.ep(n)}?`}
      onSend={async (text) => void (await say(text))}
      onGif={() => openGif(gifTarget(show, n))}
      keep={`${show.couch?.id ?? ""}:${show.header!.seasonId}:${n}`}
      onHeight={onHeight}
      above={
        <WhoItReaches show={show} n={n} mark={mark} />
      }
    />
  );
}

// ---------- one you haven't seen ----------

/** Whose words wait on it, and nothing else: never how many, when, or that more has been said since. */
export function HeldTalk({ held, n }: { held: string; n: number }) {
  const named = useSay();
  return (
    <div data-held-talk={n} className="mx-4 mt-6 flex min-h-[60px] items-center gap-3 rounded-[4px] bg-card px-3.5 py-2">
      <MessageCircle className="size-5 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="type-row block text-balance">
          {held} talked about {named.ep(n)}
        </span>
        <span className="type-small block text-muted-foreground">It&rsquo;s here when you&rsquo;ve seen it</span>
      </span>
    </div>
  );
}
