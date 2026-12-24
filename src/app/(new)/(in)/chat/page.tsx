import type { Metadata } from "next";
import { Suspense } from "react";
import { CouchChat } from "@/new/screens/couch-chat";

export const metadata: Metadata = { title: "Chat" };

// The couch's one Chat (docs/PLAN-talk.md slice 4): every show in it. A show's Chat tab is the same page, on that show.
export default function Chat() {
  return (
    <Suspense fallback={null}>
      <CouchChat />
    </Suspense>
  );
}
