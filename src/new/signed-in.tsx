import { Suspense, type ReactNode } from "react";
import { SessionProvider, type Me } from "./session";
import { ReadOnlyLayer } from "./read-only";
import { CouchSheets } from "./couch/couch-sheets";
import { StartGameSheets } from "./couch/start-game";
import { SipSheets } from "./sip/host";
import { PlanSheets } from "./couch/watch-plans";
import { BingoSheets } from "./show/bingo";
import { CallSheets } from "./show/calls";
import { QuestionSheets } from "./show/questions";
import { StoryHost } from "./show/story/page";
import { PollSheets } from "./show/polls";
import { EpisodeGifSheets } from "./show/react";
import { TriviaSheets } from "./show/trivia";
import { ShowOptionsHost } from "./settings/show-options";
import { WatchingSheets } from "./watching/sheets";
import { SportsSheets } from "./sports/sheets";
import { SportLivePage } from "./sports/live-open";
import { PassReturn } from "./sports/pass-return";
import { RememberPage } from "./last-page";
import { KeptReads } from "./kept-reads";
import { OutboxHost } from "./outbox";
import { PicksSending } from "./ui/sending";
import { PartyWord } from "./party/left-word";
import { Whereabouts } from "./whereabouts";
import { PhoneSignUp } from "./phone-sign-up";
import { KeepApp } from "./kept-app/keep";

// Everything round a signed-in page: the signed-in layout's (app/(new)/(in)/layout.tsx), which asks the server who it is, and the kept app's (kept-app/app.tsx), which has it from the phone. Not a
// "use client" file: the layout draws it on the server, and each part is sent as its own, as it was when they were all named there.

export function SignedIn({ me, who, hidden, rooms, children }: { me: Me; /** Whose the kept reads are; null: nobody's to keep. */ who: string | null; hidden: number | null; /** Left out by the kept app, which says nothing of where it is. */ rooms?: string | null; children: ReactNode }) {
  // The couch sheets (switch, details, invite, start, join, leave: step 9), the watching ones (Add a show, where you are:
  // step 10), Start a game (step 10 part 2b), planned nights (step 11 part 3), React with a GIF (docs/PLAN-gif-reactions.md), Call it and the couch's
  // polls (part 2), bingo and trivia (part 3), and a game's questions (step A4 part 2 of docs/PLAN-start-a-game-gpt.md: a
  // Prediction Sheet, finale predictions) open from anywhere signed in.
  // The Read-only plate over a game a site admin opened from the desk (part 6c of docs/PLAN-desk-parity.md), first.
  return (
    <SessionProvider me={me}>
      <ReadOnlyLayer />
      {/* What was tapped with no signal, kept on this phone and sent as it can be (new/outbox.ts). */}
      <OutboxHost who={me.id} />
      <PicksSending />
      {/* No signal: said in one line, and the app itself kept on this phone, so it opens without one (docs/RELEASE-OFFLINE.md). */}
      <KeepApp who={who} me={me} hidden={hidden} />
      {/* Who you are, left on this phone for the party at /play, and any night of yours that's still on it. */}
      <PartyWord />
      {/* Roughly where this phone is and what it's set to, once a visit, for the site's admins (lib/say-where.ts). */}
      <Whereabouts id={me.impersonating || rooms === undefined ? null : me.id} rooms={rooms ?? null} />
      {/* This phone's notifications, signed up again if its sign-up is from before our keys changed (lib/push-client.ts). */}
      <PhoneSignUp id={me.impersonating || me.viewingAs ? null : me.id} />
      {/* Home's and a show's reads kept on this phone between visits, put back as it opens (new/kept-reads.tsx); the sheets inside, so
          one that can't draw something kept draws again too. An admin's hour as someone keeps and shows nothing. */}
      <KeptReads who={who} hidden={hidden}>
      {children}
      <CouchSheets />
      <WatchingSheets />
      <ShowOptionsHost />
      <SportsSheets />
      {/* A sport's live view over any page (docs/PLAN-live-view.md slice 1). */}
      <Suspense fallback={null}>
        <SportLivePage />
        {/* The way back into one that's somebody else's, come to by its letters. */}
        <PassReturn />
      </Suspense>
      <StartGameSheets />
      <SipSheets />
      <PlanSheets />
      <EpisodeGifSheets />
      <CallSheets />
      <QuestionSheets />
      <Suspense fallback={null}>
        <StoryHost />
      </Suspense>
      <PollSheets />
      <BingoSheets />
      <TriviaSheets />
      {/* Where a relaunch of the installed app picks up (lib/resume-page.ts). */}
      <Suspense fallback={null}>
        <RememberPage />
      </Suspense>
      </KeptReads>
    </SessionProvider>
  );
}
