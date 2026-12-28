import { stat } from "node:fs/promises";
import { HttpError } from "./db";

// The lobbies shut for a moment (docs/RELEASE-LOBBIES.md): a file on the machine, so it's one command and no release. Nobody comes into one or makes one while it's there; everything else stands, and whoever's in one
// plays on. (Football's are rooms, with a switch of their own: front.ts roomsOn.)
const OFF = process.env.LOBBIES_OFF_FILE || "/opt/gys/lobbies-off";
export async function notShut(): Promise<void> {
  if (await stat(/* turbopackIgnore: true */ OFF).then(() => true, () => false)) throw new HttpError(409, "Lobbies are shut for a moment. Try again soon.", { why: "shut" });
}
