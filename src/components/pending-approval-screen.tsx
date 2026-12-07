"use client";

import { useEffect } from "react";
import { FrontDoor, FrontDoorTitle } from "@/components/auth/front-door";
import { paths, START_STEPS } from "@/new/routes";
import { Button } from "@/components/ui/button";

// Early access gate (db/migrations/0058_user_approval.sql): shown in place of the app shell for a
// signed-in account that hasn't been approved yet. Shares the front door's layout rather than its
// own look, since it's still a pre-app screen -- the signed-out and "signed in but pending" states
// read as two beats of the same cold open, not a dead end. It goes on to first run's last step at once, where a waiting
// account answers early access's two questions (src/lib/server/early-access.ts) before it's told it's on the list; this
// shows only for the moment that takes.
export function PendingApprovalScreen({ onSignOut }: { onSignOut: () => void }) {
  useEffect(() => {
    window.location.replace(paths.start(START_STEPS));
  }, []);
  return (
    <FrontDoor
      title={
        <FrontDoorTitle
          detail={
            <>
              This app is currently in early access. If your account is approved, you&rsquo;ll gain access on your
              next login.
            </>
          }
        >
          You&rsquo;re on the list
        </FrontDoorTitle>
      }
    >
      <Button variant="secondary" onClick={onSignOut} className="w-full">
        Sign out
      </Button>
    </FrontDoor>
  );
}
