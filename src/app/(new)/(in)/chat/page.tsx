import type { Metadata } from "next";
import { CouchChat } from "@/new/screens/couch-chat";

export const metadata: Metadata = { title: "Chat" };

// The couch's one Chat (docs/PLAN-talk.md slice 4): every show in it. A show's Chat tab is the same page, on that show. No Suspense round it: what a
// phone keeps (kept-reads.tsx) would be put back before it had taken up the server's page, and the two wouldn't agree.
export default function Chat() {
  return <CouchChat />;
}
