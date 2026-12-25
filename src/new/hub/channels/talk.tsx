"use client";

// Channels' talk (docs/design-round/hub-channels.md; docs/PLAN-hub.md, slice 2): asking someone about what they just watched, a GIF beside
// the words that go with it, and On the couch under the first view. What each says is lib/hub/channels.ts's (questionsFor, lifeOf).
import { memo, useCallback, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Lock, Send } from "lucide-react";
import { canWrite, leftYou, lifeOf, questionsFor, SAID_SOMETHING, type Asked, type Hub, type Person, type Said } from "@/lib/hub/channels";
import { agoOf, names } from "@/lib/hub/words";
import { postToCouch } from "../../data";
import { NavLink, useNav } from "../../nav";
import { paths } from "../../routes";
import { Btn } from "../../ui/parts";
import { Sheet } from "../../ui/sheet";
import { toast } from "../../ui/toast";
import { Face } from "./parts";

const askKey = (a: Asked) => `${a.p.id}|${a.w.id}|${a.n}`;
/** What's asked here, whoever of it shows it: the fifth line, On the couch, Who's seen what. */
export interface Asking {
  ask: (a: Asked) => void;
  /** Asked already, while the app's open: the way in is the answer's now. */
  asked: ReadonlySet<string>;
}

/** Who's been asked about what, while the app's open. */
let askedNow: ReadonlySet<string> = new Set();
/** Asking, for a page: what its parts are handed, and the sheet they open. */
export function useAsking(couchId: string | null) {
  const [a, ask] = useState<Asked | null>(null);
  const [asked, setAsked] = useState(askedNow);
  const onAsked = useCallback((x: Asked) => setAsked((askedNow = new Set([...askedNow, askKey(x)]))), []);
  const onClose = useCallback(() => ask(null), []);
  const asking = useMemo<Asking>(() => ({ ask, asked }), [asked]);
  return { asking, sheet: <AskSheet a={a} couchId={couchId} onClose={onClose} onAsked={onAsked} /> };
}

/** The one way from someone's news into talking about it; asked already, where they'll answer. */
export function AskPill({ a, asking, className, short }: { a: Asked; asking: Asking; className: string; /** Their name's the row's own. */ short?: boolean }) {
  if (asking.asked.has(askKey(a)))
    return (
      <NavLink href={paths.show(a.w.id, "chat")} data-asked={a.p.id} className={className}>
        Open chat
      </NavLink>
    );
  return (
    <button type="button" data-ask={a.p.id} aria-label={`Ask ${a.p.name} about ${a.w.name}, ${a.w.word} ${a.n}`} onClick={() => asking.ask({ p: a.p, w: a.w, n: a.n })} className={className}>
      {/* A long name's in the line beside it already. */}
      {short || a.p.name.length > 8 ? "Ask" : `Ask ${a.p.name}`}
    </button>
  );
}

const AskSheet = memo(function AskSheet({ a, couchId, onClose, onAsked }: { a: Asked | null; couchId: string | null; onClose: () => void; onAsked: (a: Asked) => void }) {
  // Who it was opened on stays in it as it goes.
  const [last, setLast] = useState(a);
  if (a && a !== last) setLast(a);
  const x = a ?? last;
  return (
    <Sheet open={!!a} onOpenChange={(o) => !o && onClose()} title={x ? `Ask ${x.p.name}` : ""} subtitle={x ? `${x.w.name}, ${x.w.word} ${x.n}` : ""}>
      {x && couchId && <Ask key={askKey(x)} a={x} couchId={couchId} onClose={onClose} onAsked={onAsked} />}
    </Sheet>
  );
});

/** The question's written already; Send posts it to the show's chat as any words there are, so it keeps from whoever's behind what the chat
 *  keeps from them. */
function Ask({ a, couchId, onClose, onAsked }: { a: Asked; couchId: string; onClose: () => void; onAsked: (a: Asked) => void }) {
  const client = useQueryClient();
  const nav = useNav();
  const ready = questionsFor(a);
  const [text, setText] = useState(ready[0].text);
  const chat = chatName(a.w.name);
  const send = async () => {
    await postToCouch(a.w.id, couchId, text.trim(), undefined, a.n);
    onAsked(a);
    onClose();
    toast(`Asked in the ${chat}`, { label: "Open chat", undo: () => nav.push(paths.show(a.w.id, "chat")) });
    void client.invalidateQueries({ queryKey: ["new-design", "chat", a.w.id] });
  };
  return (
    <div>
      {/* Said before the question: it looks like a message to one person, and it isn't. */}
      <p data-ask-where className="-mt-1 mb-4 text-row leading-snug text-pretty">
        It goes in the {chat}, where the couch can read it, and {a.p.name}&rsquo;s answer.{!a.w.yours && " The chat hides the answer until you ask to see it: you haven’t watched this one."}
      </p>
      <div role="group" aria-label="Ready to send" className="flex flex-wrap gap-2">
        {ready.map((q) => (
          <button
            key={q.short}
            type="button"
            data-ask-ready
            aria-pressed={q.text === text}
            onClick={() => setText(q.text)}
            className={`nd-press min-h-11 rounded-full px-4 text-row font-semibold ${q.text === text ? "bg-foreground/20 shadow-[inset_0_0_0_1.5px_var(--foreground)]" : "bg-foreground/[.08]"}`}
          >
            {q.short}
          </button>
        ))}
      </div>
      {canWrite(a) ? (
        <textarea
          value={text}
          rows={2}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          aria-label={`Your question for ${a.p.name}`}
          data-ask-text
          className="mt-4 block w-full resize-none rounded-[3px] border border-input bg-background px-3 py-3 text-body leading-snug outline-0 focus:border-chyron-line"
        />
      ) : (
        // I'm further on than they are: what I'd write could be what they haven't seen, so it's one of these.
        <p data-ask-text className="mt-4 text-body font-semibold leading-snug">{text}</p>
      )}
      <Btn tone="must" wide className="mt-3" data-ask-send disabled={!text.trim()} action={send} fail="It didn’t send. Try again">
        Send to the chat
        <Send className="size-4" aria-hidden />
      </Btn>
    </div>
  );
}

/** "Challenge chat". */
const chatName = (show: string) => `${show.replace(/^The /, "")} chat`;

/** How wide a GIF is for its height: whole, since its words are often at its edge. Never a sliver, nor a strip. */
const wideOf = (x: Said) => Math.min(2.2, Math.max(0.7, x.gif!.w / x.gif!.h));

/** A GIF somebody sent, small. Not where motion's turned down: the words beside it say it's there, and a tap goes to it. */
export const SmallGif = ({ x }: { x: Said }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a GIF from KLIPY's own hosts (gifs.ts)
  <img src={x.gif!.url} alt={x.gif!.title || "Their GIF"} draggable={false} onError={(e) => (e.currentTarget.style.display = "none")} style={{ width: Math.min(96, Math.round(52 * wideOf(x))) }} className="h-[52px] flex-none rounded-[3px] object-cover motion-reduce:hidden" />
);

/** Where something said is read: an episode's own GIF on its episode, everything else in the show's chat. */
export const placeOf = (x: Said) => paths.show(x.w.id, x.react ? "episodes" : "chat");

const epOf = (x: Said, now: number) => (x.n ? `${x.w.word} ${x.n}` : agoOf(x.at, now));

/** A face with a lock on it: something of theirs waits. */
export const LockedFace = ({ p, page }: { p: Person; /** On the page under the picture, in its own colours; else over the picture. */ page?: boolean }) => (
  <span className="relative flex-none">
    <Face p={p} size={40} ring="none" />
    <span className={`absolute -bottom-1 -right-1.5 grid size-[22px] place-items-center rounded-full ${page ? "bg-foreground text-background" : "bg-white text-[#0b0e15]"}`}>
      <Lock className="size-3" strokeWidth={2.75} aria-hidden />
    </span>
  </span>
);

/** What the others are up to past the first thing: each of us and what we're on (below.tsx), then the faces they pulled at the last one we've both
 *  seen, what they said about it, and what waits for me further on (whose, never what). */
export function Life({ h, people }: { h: Hub; people: ReactNode }) {
  const life = lifeOf(h);
  if (!life && !people) return null;
  const { gifs, said, ahead } = life ?? { gifs: null, said: [], ahead: [] };
  const chat = (said[0] ?? gifs?.who[0])?.w;
  return (
    <section data-life data-feed-list className="pt-14">
      <div className="flex items-baseline justify-between px-4">
        <h2 className="type-section ch-head">On the couch</h2>
        {chat && (
          <NavLink href={paths.show(chat.id, "chat")} aria-label={`Open the ${chatName(chat.name)}`} className="nd-press -my-2 flex h-11 flex-none items-center whitespace-nowrap text-body-small font-bold">
            {chatName(chat.name)}
            <ChevronRight className="ml-0.5 size-4" aria-hidden />
          </NavLink>
        )}
      </div>
      {people}
      {gifs && (
        // (One alone is half as wide, its words beside it: blown up, it's only its dots.)
        <NavLink href={placeOf(gifs.who[0])} data-gifs={gifs.who.length} className={`nd-press mt-4 min-h-11 ${gifs.who.length > 1 ? "block" : "flex items-center"}`}>
          {/* Side by side at one height, each as wide as its own shape asks: nothing of a joke is cut off. */}
          {/* (Not where motion's turned down, as every GIF here: the words say whose and of what, and a tap goes to them.) */}
          <span className={`flex gap-1 motion-reduce:hidden ${gifs.who.length > 1 ? "" : "w-1/2 flex-none"}`}>
            {gifs.who.map((x) => (
              <span key={x.p.id} className="relative block overflow-hidden bg-card" style={{ flex: `${wideOf(x)} 1 0`, aspectRatio: String(wideOf(x)) }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a GIF from KLIPY's own hosts (gifs.ts) */}
                <img src={x.gif!.url} alt={x.gif!.title || "A GIF"} loading="lazy" draggable={false} className="size-full object-cover" />
                <Face p={x.p} size={36} className="!absolute bottom-2.5 left-3" />
              </span>
            ))}
          </span>
          <span className={`block px-4 text-row font-semibold ${gifs.who.length > 1 ? "mt-3" : ""}`}>
            {gifs.who.length > 1 ? "GIFs" : "A GIF"} from {names([...gifs.who].sort((a, b) => Number(b.p.you) - Number(a.p.you)).map((x) => (x.p.you ? { name: "you" } : x.p)))}{" "}
            <span className="font-normal text-muted-foreground">
              on {gifs.w.name}, {gifs.w.word} {gifs.n}
            </span>
          </span>
        </NavLink>
      )}
      {said.map((x) => (
        <NavLink key={x.key} href={placeOf(x)} data-said={x.p.id} className="nd-press mt-7 flex items-start gap-3.5 px-4">
          <Face p={x.p} size={40} ring="none" className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="ch-quote line-clamp-4 text-pretty [overflow-wrap:anywhere]">{x.text}</span>
            <span className="mt-1.5 block text-body-small text-muted-foreground">
              {x.p.name}, {x.w.name}, {epOf(x, h.now)}
            </span>
          </span>
        </NavLink>
      ))}
      {ahead.length > 0 && (
        <div className="mt-7">
          {ahead.map((x) => (
            <NavLink key={x.key} href={paths.watch(x.w.id, x.w.mine! + 1)} data-ahead={x.p.id} className="nd-press flex min-h-[72px] items-center gap-3.5 px-4 py-2">
              <LockedFace p={x.p} page />
              <Two title={<><b className="font-bold">{x.p.name}</b> {x.note ? leftYou(x.count ?? 1) : SAID_SOMETHING}</>} line={`Watch ${x.w.name}, ${x.w.word} ${x.n} to ${x.note ? "read" : "see"} ${(x.count ?? 1) > 1 ? "them" : "it"}`} />
              <ChevronRight className="size-5 flex-none text-muted-foreground" aria-hidden />
            </NavLink>
          ))}
        </div>
      )}
    </section>
  );
}

const Two = ({ title, line }: { title: ReactNode; line: string }) => (
  <span className="min-w-0 flex-1 text-row leading-snug">
    <span className="block">{title}</span>
    <small className="mt-0.5 block text-detail text-muted-foreground">{line}</small>
  </span>
);
