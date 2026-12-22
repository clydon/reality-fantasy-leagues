import { notFound } from "next/navigation";
import { MidgameLab } from "@/new/dev/midgame-lab/lab";

// Dev only: the mid-game calls' mocks (docs/design-round/midgame-calls.md), drawn over the real sports watch along, which the app's
// frame opens from ?page=live&league=&event= on any page. Shot by scripts/dev-test/midgame-lab-shots.js. Never in a build.
export default function MidgameLabRoute() {
  if (process.env.NODE_ENV === "production") notFound();
  return <MidgameLab />;
}
