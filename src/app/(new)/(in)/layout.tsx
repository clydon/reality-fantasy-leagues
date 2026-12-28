import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SignedIn } from "@/new/signed-in";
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
  // Whose this phone's kept reads are: nobody's in an admin's hour as somebody.
  const who = me.impersonating ? null : viewingAs ? `${me.id}>${JSON.stringify(viewingAs).slice(0, 200)}` : me.id;
  return (
    <SignedIn me={me} who={who} hidden={face?.hidden ?? null} rooms={roomsAddress()}>
      {children}
    </SignedIn>
  );
}
