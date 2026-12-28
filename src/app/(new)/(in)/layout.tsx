import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SessionProvider } from "@/new/session";
import { ReadOnlyLayer } from "@/new/read-only";
import { CouchSheets } from "@/new/couch/couch-sheets";
import { StartGameSheets } from "@/new/couch/start-game";
import { SipSheets } from "@/new/sip/host";
import { PlanSheets } from "@/new/couch/watch-plans";
import { BingoSheets } from "@/new/show/bingo";
import { CallSheets } from "@/new/show/calls";
import { QuestionSheets } from "@/new/show/questions";
import { StoryHost } from "@/new/show/story/page";
import { PollSheets } from "@/new/show/polls";
import { EpisodeGifSheets } from "@/new/show/react";
import { TriviaSheets } from "@/new/show/trivia";
import { ShowOptionsHost } from "@/new/settings/show-options";
import { WatchingSheets } from "@/new/watching/sheets";
import { SportsSheets } from "@/new/sports/sheets";
import { SportLivePage } from "@/new/sports/live-open";
import { PassReturn } from "@/new/sports/pass-return";
import { RememberPage } from "@/new/last-page";
import { KeptReads } from "@/new/kept-reads";
import { OutboxHost } from "@/new/outbox";
import { PicksSending } from "@/new/ui/sending";
import { PartyWord } from "@/new/party/left-word";
import { Whereabouts } from "@/new/whereabouts";
import { Suspense } from "react";
import { paths, START_STEPS } from "@/new/routes";
import { viewAsFor } from "@/lib/server/view-as";
import { roomsAddress } from "@/lib/server/lobbies";
import { lookStarted } from "@/lib/server/looks";
import { readOwnFace, type OwnFaceRead } from "@/lib/server/own-face";

// The new design's signed-in routes: the hub, show spaces, settings. No session: the new design's sign-in (step 9 part
// 2), which comes back to the hub. Not let in yet (early access): first run's last step, which says you're on the list.
// The endpoints these screens read check the session themselves; this is the door.
export default async function SignedInLayout({ children }: { children: React.ReactNode }) {
  // Its reads counted as a request (looks.ts): background work waits for them.
  const ended = lookStarted();
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  let viewingAs: Awaited<ReturnType<typeof viewAsFor>> | null = null;
  let face: OwnFaceRead | null = null;
  try {
    session = await auth.api.getSession({ headers: await headers() });
    // A site admin viewing as a player or a commissioner (view-as.ts) is drawn as one; the profile menu's Admin row goes back. And
    // your own face (release 1.3), so your avatar is right in the first paint, before the home read (own-face.ts).
    if (session)
      [viewingAs, face] = await Promise.all([(session.user as { role?: string | null }).role === "admin" ? viewAsFor(session.user.id) : null, readOwnFace(session.user.id)]);
  } finally {
    ended();
  }
  if (!session) redirect(paths.signin());
  const user = session.user as typeof session.user & { username?: string | null; role?: string | null; approved?: boolean };
  if (user.approved === false && user.role !== "admin") redirect(paths.start(START_STEPS));
  const me = {
    id: user.id,
    // By first name, as the couch sees you (27cc4571: people by display name); the username only where there's none (round e3r §8:
    // your own tile read "Z", the username's initial, on the draft wall, Tonight's ruler and the standings grid).
    name: user.name || user.username || "",
    isSuperAdmin: user.role === "admin" && !viewingAs,
    viewingAs,
    impersonating: !!(session.session as { impersonatedBy?: unknown }).impersonatedBy,
    impersonatingUntil: (session.session as { impersonatedBy?: unknown }).impersonatedBy ? new Date(session.session.expiresAt).toISOString() : null,
    face,
  };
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
      {/* Who you are, left on this phone for the party at /play, and any night of yours that's still on it. */}
      <PartyWord />
      {/* Roughly where this phone is and what it's set to, once a visit, for the site's admins (lib/say-where.ts). */}
      <Whereabouts id={me.impersonating ? null : me.id} rooms={roomsAddress()} />
      {/* Home's and a show's reads kept on this phone between visits, put back as it opens (new/kept-reads.tsx); the sheets inside, so
          one that can't draw something kept draws again too. An admin's hour as someone keeps and shows nothing. */}
      <KeptReads who={me.impersonating ? null : viewingAs ? `${me.id}>${JSON.stringify(viewingAs).slice(0, 200)}` : me.id} hidden={face?.hidden ?? null}>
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
