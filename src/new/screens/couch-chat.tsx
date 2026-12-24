"use client";

import { useSearchParams } from "next/navigation";
import { openCouchSheet } from "../couch/couch-sheets";
import { useCurrentCouch, useHome } from "../data";
import { paths } from "../routes";
import { ChatWaiting, OneChatPage } from "../show/one-chat";
import { PageHeader } from "../ui/bars";
import { Btn } from "../ui/parts";

// /chat: the couch you're on, or the one the link names (`?couch=`: from a show on another of yours, or a notification). A couch of one has nobody
// to say anything to, so it says how to have somebody.
export function CouchChat() {
  const home = useHome().data;
  const asked = useSearchParams().get("couch");
  const current = useCurrentCouch(home);
  const couch = home?.couches.find((c) => c.id === asked) ?? current;
  if (couch && couch.members.length > 1) return <OneChatPage key={couch.id} couch={couch} />;
  if (!home) return <ChatWaiting />;
  return (
    <div data-chat-alone className="pb-24">
      <PageHeader title="Chat" back={{ label: "Home", parent: paths.home }} />
      <section className="px-4 pt-6">
        <h2 className="type-section">It&rsquo;s only you here</h2>
        <p className="mt-2 text-row text-balance text-muted-foreground">Chat is for the people you watch with. What one of you says about an episode, the rest read once they&rsquo;ve seen it.</p>
        <Btn tone="must" wide className="mt-4" onClick={() => openCouchSheet(couch ? { kind: "invite", couchId: couch.id } : { kind: "new" })}>
          {couch ? "Invite somebody" : "Start a couch"}
        </Btn>
      </section>
    </div>
  );
}
