"use client";

// Tonight A 2.0's "Episode N on the couch" (docs/design-round/tonight-a2/spec.md, 7; body-shape.md, 4): the couch's newest lines, the
// GIF strip (Add your GIF), Talk about Episode N, and the night's bingo as one quiet row (EpisodeExtras' bingo half: who got bingo,
// the moments that hit, the couch's cards). The episode is the last one you've seen; nothing past your mark reaches it.
import { MessageCircle } from "lucide-react";
import { useCouchChat } from "../../data";
import { useMe } from "../../session";
import { Avatar, useNow } from "../../ui/bars";
import { NavLink } from "../../nav";
import { paths } from "../../routes";
import { EpisodeGifStrip, showLabel } from "../react";
import { EpisodeExtras } from "../night";
import type { ShowData } from "../../screens/show-space";
import { first, type Lab } from "./data";
import { Head } from "./parts";
import { agoWords } from "./words";

export function OnTheCouch({ show, lab, bingo = false }: { show: ShowData; lab: Lab; bingo?: boolean }) {
  const seasonId = show.header!.seasonId;
  const couchId = show.couch?.id ?? null;
  const me = useMe();
  const chat = useCouchChat(seasonId, couchId, null, null, false);
  const n = lab.last!.number;
  const now = useNow(false);
  // (A GIF's words are only "GIF"; the strip under these has the episode's.)
  const lines = (chat.data && "messages" in chat.data ? chat.data.messages : []).filter((m) => m.type === "message" && m.text && !m.gif && !m.folded).slice(-3);
  const target = { seasonId, couchId, episode: n, label: showLabel(show), solo: show.solo, name: show.words.names?.[n]?.short };
  return (
    <section className="mt-7 px-4" data-a2-on-couch={n}>
      <Head aside={lab.stage === "complete" ? "The finale" : agoWords(lab.last!.airAt, now)}>{`Episode ${n} on the couch`}</Head>
      {!lines.length && <p className="mt-2 type-small text-muted-foreground">{show.solo ? "Just you on this one so far." : "Nobody's said anything about it yet."}</p>}
      {lines.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {lines.map((m) => (
            <li key={m.id} className="flex items-start gap-2.5">
              {m.userId && <Avatar id={m.userId} name={m.name} size={28} />}
              <span className="min-w-0 rounded-[3px] bg-card px-3 py-2">
                <b className="block text-detail font-semibold text-muted-foreground">{m.userId === me.id ? "You" : first(m.name)}</b>
                <span className="block type-body leading-snug">{m.text}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3">
        <EpisodeGifStrip target={target} ep={show.words.ep} />
      </div>
      {!show.solo && couchId && (
        <NavLink href={paths.show(seasonId, "chat")} data-last-discuss className="nd-press mt-3 flex h-12 items-center justify-center gap-2 rounded-[4px] font-bold outline-1 -outline-offset-1 outline-edge">
          <MessageCircle className="size-[18px]" aria-hidden />
          Talk about Episode {n}
        </NavLink>
      )}
      {/* The night's bingo: the couch's results for the episode, one quiet row (your own card for the next one is the watch along's). */}
      {bingo && (
        <div className="mt-3">
          <EpisodeExtras show={show} n={n} part="bingo" />
        </div>
      )}
    </section>
  );
}
